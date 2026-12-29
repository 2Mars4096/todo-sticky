"""Dockit's optional account service. Local tasks never depend on this service."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import threading
from copy import deepcopy
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field

KEY = re.compile(r"^(?:day:\d{4}-\d{2}-\d{2}|goals|focus:[A-Za-z0-9_-]{1,128})$")
ID = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
SESSION = re.compile(r"^[A-Za-z0-9_-]{43}$")
STATUS = {"todo", "done", "partial", "question", "stopped"}


class BodyLimitMiddleware:
    """Bound buffering before Starlette/FastAPI decode a chunked JSON body."""
    def __init__(self, app, limit: int = 700_000):
        self.app, self.limit = app, limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in ("POST", "PUT"):
            return await self.app(scope, receive, send)
        parts = []
        size = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            part = message.get("body", b"")
            size += len(part)
            if size > self.limit:
                return await JSONResponse({"detail": "Request too large"}, status_code=413)(scope, receive, send)
            parts.append(part)
            if not message.get("more_body", False):
                break
        consumed = False

        async def bounded_receive():
            nonlocal consumed
            if consumed:
                return await receive()
            consumed = True
            return {"type": "http.request", "body": b"".join(parts), "more_body": False}

        return await self.app(scope, bounded_receive, send)


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Mutation(StrictModel):
    expectedRevision: int = Field(ge=0)
    mutationId: str = Field(min_length=16, max_length=128, pattern=r"^[A-Za-z0-9_-]+$")
    deleted: bool = False
    payload: dict[str, Any] | None = None
    schemaVersion: int = Field(default=1, ge=1, le=2)
    focusDetails: bool = False


class Completion(StrictModel):
    sessionId: str = Field(pattern=SESSION.pattern)
    challenge: str = Field(pattern=SESSION.pattern)


class Exchange(StrictModel):
    sessionId: str = Field(pattern=SESSION.pattern)
    verifier: str = Field(pattern=SESSION.pattern)


def fail(message: str) -> None:
    raise HTTPException(422, message)


def fields(value: Any, allowed: set[str], required: set[str]) -> dict:
    if not isinstance(value, dict) or not required.issubset(value) or set(value) - allowed:
        fail("Unexpected or missing record fields")
    return value


def text(value: Any, maximum: int = 5000, *, multiline: bool = False, allow_blank: bool = False) -> None:
    if not isinstance(value, str) or (not allow_blank and not value.strip()) or len(value) > maximum:
        fail("Invalid text")
    if not multiline and ("\n" in value or "\r" in value):
        fail("Text must fit on one line")


def iso_date(value: Any) -> None:
    try:
        if not isinstance(value, str) or date.fromisoformat(value).isoformat() != value:
            fail("Invalid date")
    except (ValueError, TypeError):
        fail("Invalid date")


def brief(value: Any) -> None:
    """Task brief (plan 32), the same contract as the Shiprite plugin: keys a client does not know are kept."""
    if not isinstance(value, dict):
        fail("Invalid task brief")
    for name in ("outcome", "deliverable"):
        if name in value and (not isinstance(value[name], str) or len(value[name]) > 5000):
            fail("Invalid task brief text")
    inputs = value.get("inputs", [])
    if not isinstance(inputs, list) or len(inputs) > 200:
        fail("Invalid task brief inputs")
    for item in inputs:
        if (not isinstance(item, dict) or not isinstance(item.get("id"), str) or not 0 < len(item["id"]) <= 128
                or not isinstance(item.get("text"), str) or len(item["text"]) > 5000 or not isinstance(item.get("done"), bool)):
            fail("Invalid task brief input")
    depends = value.get("dependsOn", [])
    if not isinstance(depends, list) or len(depends) > 200 or any(not isinstance(item, str) or not 0 < len(item) <= 128 for item in depends):
        fail("Invalid task dependencies")


def validate_payload(key: str, mutation: Mutation) -> None:
    if not KEY.fullmatch(key):
        fail("Invalid record key")
    if key.startswith("day:"):
        iso_date(key[4:])
    if mutation.deleted:
        if mutation.payload is not None:
            fail("A tombstone cannot contain a payload")
        return
    value = mutation.payload
    if not isinstance(value, dict) or len(json.dumps(value).encode()) > 600_000:
        fail("Payload must be an object under 600 KB")
    if key.startswith("day:"):
        fields(value, {"date", "tasks"}, {"date", "tasks"})
        if value["date"] != key[4:]:
            fail("Date does not match record key")
        ids: set[str] = set()
        count = [0]

        def tasks(items: Any, depth: int = 0) -> None:
            if not isinstance(items, list) or depth > 12:
                fail("Invalid task tree")
            for item in items:
                fields(item, {"id", "text", "status", "subtasks", "finish", "goalId", "goalStepId"}, {"id", "text", "status", "subtasks"})
                if not isinstance(item["id"], str) or not ID.fullmatch(item["id"]) or item["id"] in ids:
                    fail("Task IDs must be unique within a date")
                ids.add(item["id"])
                count[0] += 1
                if count[0] > 2000 or not isinstance(item["status"], str) or item["status"] not in STATUS:
                    fail("Invalid task count or status")
                text(item["text"], allow_blank=True, multiline=True)
                for name in ("goalId", "goalStepId"):
                    if name in item and (not isinstance(item[name], str) or not ID.fullmatch(item[name])):
                        fail("Invalid goal link")
                if "goalStepId" in item and "goalId" not in item:
                    fail("A goal step must name its goal")
                if mutation.schemaVersion < 2 and ("goalId" in item or "goalStepId" in item):
                    fail("Goal links require payload schema version 2")
                finish = item.get("finish")
                if finish is not None:
                    fields(finish, {"doneWhen", "by", "originalBy", "deadlineChanges", "reviewReady", "brief"}, set())
                    if "brief" in finish:
                        brief(finish["brief"])
                    if "doneWhen" in finish:
                        if not isinstance(finish["doneWhen"], str) or len(finish["doneWhen"]) > 5000:
                            fail("Invalid outcome text")
                    for name in ("by", "originalBy"):
                        if name in finish:
                            if not isinstance(finish[name], str):
                                fail("Invalid deadline")
                            if finish[name]:
                                iso_date(finish[name])
                    if "reviewReady" in finish and not isinstance(finish["reviewReady"], bool):
                        fail("Invalid outcome review state")
                    changes = finish.get("deadlineChanges", [])
                    if not isinstance(changes, list) or len(changes) > 500:
                        fail("Invalid deadline history")
                    for change in changes:
                        fields(change, {"from", "to", "at"}, {"from", "to", "at"})
                        for name in ("from", "to"):
                            if change[name] is not None:
                                iso_date(change[name])
                        text(change["at"], 100)
                tasks(item["subtasks"], depth + 1)

        tasks(value["tasks"])
    elif key == "goals":
        fields(value, {"targets", "recurring"}, {"targets", "recurring"})
        for group in value.values():
            if not isinstance(group, list) or len(group) > 2000:
                fail("Invalid goals")
            ids = set()
            for item in group:
                fields(item, {"id", "text", "done", "plan"}, {"id", "text", "done"})
                if not isinstance(item["id"], str) or not ID.fullmatch(item["id"]) or item["id"] in ids or not isinstance(item["done"], bool):
                    fail("Invalid goal")
                ids.add(item["id"])
                text(item["text"], multiline=True)
                if "plan" in item:
                    if mutation.schemaVersion < 2:
                        fail("Goal plans require payload schema version 2")
                    if not isinstance(item["plan"], list) or len(item["plan"]) > 200:
                        fail("Invalid goal plan")
                    steps: set[str] = set()
                    for step in item["plan"]:
                        fields(step, {"id", "text"}, {"id", "text"})
                        if not isinstance(step["id"], str) or not ID.fullmatch(step["id"]) or step["id"] in steps:
                            fail("Invalid goal plan step")
                        steps.add(step["id"])
                        text(step["text"], multiline=True)
    else:
        required = {"id", "taskId", "taskText", "durationMinutes", "completedAt", "vehicleCode", "orbitIndex", "orbitLabel"}
        details = mutation.schemaVersion == 2 and mutation.focusDetails
        fields(value, required | {"goalId", "focusedMs"} if details else required, required)
        if value["id"] != key[6:]:
            fail("Mission ID does not match record key")
        for name in ("taskId", "taskText", "vehicleCode", "orbitLabel"):
            text(value[name])
        for name in ("durationMinutes", "completedAt", "orbitIndex"):
            if type(value[name]) not in (int, float) or not 0 <= value[name] <= 10**15:
                fail("Invalid focus record")
        if "goalId" in value and (not isinstance(value["goalId"], str) or not ID.fullmatch(value["goalId"])):
            fail("Invalid focus project")
        if "focusedMs" in value and (type(value["focusedMs"]) is not int
                or not 0 <= value["focusedMs"] <= min(10**15, value["durationMinutes"] * 60_000)):
            fail("Invalid measured focus time")


def project_record(record: dict | None, schema_version: int, focus_details: bool = False) -> dict | None:
    """Keep older clients' strict readers compatible without changing storage."""
    if record is None or record["payload"] is None:
        return record
    if record["key"].startswith("focus:") and not (schema_version == 2 and focus_details):
        return {**record, "payload": {k: v for k, v in record["payload"].items() if k not in ("goalId", "focusedMs")}}
    if schema_version >= 2:
        return record
    result = deepcopy(record)
    payload = result["payload"]
    if record["key"].startswith("day:"):
        def strip(tasks: list[dict]) -> None:
            for task in tasks:
                task.pop("goalId", None)
                task.pop("goalStepId", None)
                strip(task["subtasks"])
        strip(payload["tasks"])
    elif record["key"] == "goals":
        for group in ("targets", "recurring"):
            for goal in payload[group]:
                goal.pop("plan", None)
    return result


def legacy_payload(key: str, payload: dict, previous: dict) -> dict:
    """An older client cannot erase metadata it was never able to read."""
    result = deepcopy(payload)
    if key.startswith("focus:"):
        for field in ("goalId", "focusedMs"):
            if field in previous:
                result[field] = previous[field]
    elif key.startswith("day:"):
        existing = {}
        def index(tasks: list[dict]) -> None:
            for task in tasks:
                existing[task["id"]] = task
                index(task["subtasks"])
        def restore(tasks: list[dict]) -> None:
            for task in tasks:
                old = existing.get(task["id"], {})
                for name in ("goalId", "goalStepId"):
                    if name in old and name not in task:
                        task[name] = old[name]
                restore(task["subtasks"])
        index(previous["tasks"])
        restore(result["tasks"])
    elif key == "goals":
        for group in ("targets", "recurring"):
            existing = {goal["id"]: goal for goal in previous[group]}
            for goal in result[group]:
                old = existing.get(goal["id"], {})
                if "plan" in old and "plan" not in goal:
                    goal["plan"] = deepcopy(old["plan"])
    return result


def make_record(key: str, request: Mutation, current: dict | None) -> dict:
    payload = request.payload
    legacy = request.schemaVersion < 2 or (key.startswith("focus:") and not request.focusDetails)
    if legacy and payload is not None and current and current["payload"] is not None:
        payload = legacy_payload(key, payload, current["payload"])
        # Restored metadata still counts toward the same size/tree limits.
        validate_payload(key, request.model_copy(update={"payload": payload, "schemaVersion": 2, "focusDetails": True}))
    if current and current["mutationId"] == request.mutationId:
        # A reused mutation ID with different contents is not an idempotent retry.
        if current["payload"] != payload or current["deleted"] != request.deleted:
            raise HTTPException(409, "Mutation ID was reused with different contents")
        return current
    if request.expectedRevision != (current["revision"] if current else 0):
        raise HTTPException(409, {"error": "conflict", "current": project_record(current, request.schemaVersion, request.focusDetails),
                                  "briefs": True, "focusDetails": request.focusDetails and request.schemaVersion == 2})
    return {
        "key": key, "revision": request.expectedRevision + 1,
        "deleted": request.deleted, "payload": payload,
        "updatedAt": datetime.now(timezone.utc).isoformat(), "mutationId": request.mutationId,
    }


class FirestoreStore:
    def __init__(self):
        from firebase_admin import firestore
        self.db = firestore.client()

    def records(self, uid: str, after: str, limit: int) -> tuple[list[dict], str | None]:
        from google.cloud.firestore_v1.field_path import FieldPath
        collection = self.db.collection("stickyUsers").document(uid).collection("records")
        query = collection.order_by(FieldPath.document_id())
        if after:
            query = query.start_after({"__name__": collection.document(after)})
        docs = list(query.limit(limit + 1).stream())
        return [doc.to_dict() for doc in docs[:limit]], docs[limit - 1].id if len(docs) > limit else None

    def mutate(self, uid: str, key: str, request: Mutation) -> dict:
        from google.cloud.firestore_v1 import transactional
        ref = self.db.collection("stickyUsers").document(uid).collection("records").document(key)

        @transactional
        def write(transaction):
            snapshot = ref.get(transaction=transaction)
            current = snapshot.to_dict() if snapshot.exists else None
            result = make_record(key, request, current)
            if result != current:
                transaction.set(ref, result)
            return result

        return write(self.db.transaction())

    def complete(self, session: Completion, uid: str) -> None:
        from google.api_core.exceptions import AlreadyExists
        try:
            self.db.collection("stickyLoginSessions").document(session.sessionId).create({
                "uid": uid, "challenge": session.challenge,
                "expiresAt": datetime.now(timezone.utc) + timedelta(minutes=5), "consumed": False,
            })
        except AlreadyExists:
            raise HTTPException(409, "This sign-in link has already been used. Start again in the app.")

    def exchange(self, request: Exchange) -> str | None:
        from google.cloud.firestore_v1 import transactional
        ref = self.db.collection("stickyLoginSessions").document(request.sessionId)

        @transactional
        def consume(transaction):
            snapshot = ref.get(transaction=transaction)
            if not snapshot.exists:
                return None
            value = snapshot.to_dict()
            if value["expiresAt"] <= datetime.now(timezone.utc) or value["consumed"]:
                raise HTTPException(410, "Sign-in expired or was already completed")
            challenge = base64.urlsafe_b64encode(hashlib.sha256(request.verifier.encode()).digest()).decode().rstrip("=")
            if not hmac.compare_digest(challenge, value["challenge"]):
                raise HTTPException(403, "Invalid sign-in proof")
            transaction.update(ref, {"consumed": True})
            return value["uid"]

        return consume(self.db.transaction())


def create_app(store=None, verifier: Callable | None = None, mint: Callable | None = None) -> FastAPI:
    app = FastAPI(title="Dockit sync", docs_url=None, redoc_url=None)
    initialization_lock = threading.RLock()
    app.add_middleware(BodyLimitMiddleware)
    app.add_middleware(CORSMiddleware,
        allow_origins=os.getenv("ALLOWED_ORIGINS", "tauri://localhost,http://tauri.localhost,https://tauri.localhost,http://localhost:5173").split(","),
        allow_methods=["GET", "POST", "PUT"], allow_headers=["Authorization", "Content-Type"],
    )

    def services():
        nonlocal store, verifier, mint
        with initialization_lock:
            if store is None:
                import firebase_admin
                from firebase_admin import auth
                if not firebase_admin._apps:
                    options = {"projectId": os.environ["GOOGLE_CLOUD_PROJECT"]}
                    if os.getenv("FIREBASE_SERVICE_ACCOUNT_ID"):
                        options["serviceAccountId"] = os.environ["FIREBASE_SERVICE_ACCOUNT_ID"]
                    firebase_admin.initialize_app(options=options)
                store = FirestoreStore()
                verifier = lambda token: auth.verify_id_token(token, check_revoked=True)
                mint = lambda uid: auth.create_custom_token(uid).decode()
        return store, verifier, mint

    @app.exception_handler(HTTPException)
    async def api_error(_request, error):
        return JSONResponse(error.detail if isinstance(error.detail, dict) else {"detail": error.detail}, status_code=error.status_code)

    def identity(authorization: str | None = Header(default=None)) -> dict:
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(401, "Sign in to sync")
        _, verify, _ = services()
        try:
            claims = verify(authorization[7:])
        except Exception:
            raise HTTPException(401, "Your session expired. Sign in again.")
        uid = claims.get("uid", "")
        if not isinstance(uid, str) or not ID.fullmatch(uid) or claims.get("email_verified") is not True:
            raise HTTPException(403, "A verified Google account is required")
        allowed = {v.strip().lower() for v in os.getenv("ALLOWED_EMAILS", "").split(",") if v.strip()}
        if allowed and str(claims.get("email", "")).lower() not in allowed:
            raise HTTPException(403, "This account is not enabled for this service")
        return claims

    @app.middleware("http")
    async def secure_responses(request: Request, call_next):
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        return response

    @app.get("/v1/health")
    @app.get("/healthz")
    def health():
        return {"ok": True, "briefs": True}

    @app.get("/v1/config")
    def config():
        # Firebase client configuration is public. Never return Admin credentials.
        return {"firebase": {
            "apiKey": os.getenv("FIREBASE_WEB_API_KEY", ""),
            "authDomain": os.getenv("FIREBASE_AUTH_DOMAIN", ""),
            "projectId": os.getenv("GOOGLE_CLOUD_PROJECT", ""),
            "appId": os.getenv("FIREBASE_WEB_APP_ID", ""),
        }, "schemaVersion": 1, "payloadSchemaVersions": [1, 2], "goalPlanning": True, "briefs": True}

    @app.get("/signin")
    def signin():
        return FileResponse(Path(__file__).with_name("signin.html"))

    @app.get("/dockit-32.png")
    def signin_icon():
        return FileResponse(Path(__file__).parent / "brand" / "dockit-32.png", media_type="image/png")

    @app.get("/signin-interface.js")
    def signin_interface():
        return FileResponse(Path(__file__).with_name("signin-interface.js"), media_type="text/javascript")

    @app.get("/signin.js")
    def signin_script():
        return FileResponse(Path(__file__).with_name("signin.js"), media_type="text/javascript")

    @app.post("/v1/auth/complete")
    def complete(body: Completion, user: dict = Depends(identity)):
        if user.get("firebase", {}).get("sign_in_provider") != "google.com":
            raise HTTPException(403, "Use Google to confirm this connection")
        services()[0].complete(body, user["uid"])
        return {"ok": True}

    @app.post("/v1/auth/exchange")
    def exchange(body: Exchange):
        db, _, mint_token = services()
        uid = db.exchange(body)
        if uid is None:
            return JSONResponse({"pending": True}, status_code=202)
        return {"customToken": mint_token(uid)}

    @app.get("/v1/sync")
    def records(after: str = "", pageSize: int = Query(default=200, ge=1, le=250), schemaVersion: int = Query(default=1, ge=1, le=2),
                focusDetails: bool = False, user: dict = Depends(identity)):
        if after and not KEY.fullmatch(after):
            fail("Invalid cursor")
        records, cursor = services()[0].records(user["uid"], after, pageSize)
        return {"records": [project_record(record, schemaVersion, focusDetails) for record in records], "nextCursor": cursor,
                "schemaVersion": 1, "payloadSchemaVersion": schemaVersion, "briefs": True, "focusDetails": focusDetails and schemaVersion == 2}

    @app.put("/v1/sync/{key}")
    def mutate(key: str, body: Mutation, user: dict = Depends(identity)):
        validate_payload(key, body)
        return {**project_record(services()[0].mutate(user["uid"], key, body), body.schemaVersion, body.focusDetails),
                "briefs": True, "focusDetails": body.focusDetails and body.schemaVersion == 2}

    return app


app = create_app()
