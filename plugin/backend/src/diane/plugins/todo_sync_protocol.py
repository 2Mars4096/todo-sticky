"""Frozen Sticky Todo v1/v2 wire validation, copied from backend/app.py at 909afeb.

Canonical product sync uses this contract. The old backend remains rollback-only.
"""
from __future__ import annotations
import json
import re
from copy import deepcopy
from datetime import date
from typing import Any
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field
KEY = re.compile(r"^(?:day:\d{4}-\d{2}-\d{2}|goals|focus:[A-Za-z0-9_-]{1,128})$")
ID = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
STATUS = {"todo", "done", "partial", "question", "stopped"}


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

class Mutation(StrictModel):
    expectedRevision: int = Field(ge=0)
    mutationId: str = Field(min_length=16, max_length=128, pattern=r"^[A-Za-z0-9_-]+$")
    deleted: bool = False
    payload: dict[str, Any] | None = None
    schemaVersion: int = Field(default=1, ge=1, le=2)
    focusDetails: bool = False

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

def focus_details_stored(registry: Any) -> bool:
    schema = getattr(registry, "schemas", {}).get(("todo", "focus_session", 1), {})
    return {"source_goal_id", "focused_ms"}.issubset(schema.get("properties", {}))


def briefs_stored(registry: Any) -> bool:
    """Whether this Shiprite host's task schema can hold `extensions.brief` (added with plan 32)."""
    return any(key[:2] == ("todo", "task") and "brief" in (schema.get("properties") or {})
               for key, schema in getattr(registry, "schemas", {}).items())


BRIEF_HOST_MISSING = "Update Shiprite to save task briefs"


def brief_problem(value: Any) -> str | None:
    """Shared task-brief shape. Keys a client does not know are kept, not rejected."""
    if not isinstance(value, dict):
        return "Invalid task brief"
    for name in ("outcome", "deliverable"):
        if name in value and (not isinstance(value[name], str) or len(value[name]) > 5000):
            return "Invalid task brief text"
    inputs = value.get("inputs", [])
    if not isinstance(inputs, list) or len(inputs) > 200:
        return "Invalid task brief inputs"
    for item in inputs:
        if (not isinstance(item, dict) or not isinstance(item.get("id"), str) or not 0 < len(item["id"]) <= 128
                or not isinstance(item.get("text"), str) or len(item["text"]) > 5000 or not isinstance(item.get("done"), bool)):
            return "Invalid task brief input"
    depends = value.get("dependsOn", [])
    if not isinstance(depends, list) or len(depends) > 200 or any(not isinstance(item, str) or not 0 < len(item) <= 128 for item in depends):
        return "Invalid task dependencies"
    return None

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
                    if "brief" in finish and (problem := brief_problem(finish["brief"])):
                        fail(problem)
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
