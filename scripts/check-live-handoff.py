"""Opt-in Dockit handoff test. Uses one real signed-in Codex CLI turn.

From Dockit with a sibling Shiprite checkout:
  PYTHONPATH=../shiprite ../shiprite/.venv/bin/python -B scripts/check-live-handoff.py --native

Uses the local HTTP contract in-process. No installed app settings, registered
projects, or live notebooks. Never run this test as part of automated CI.
"""
import argparse
import json
import os
from pathlib import Path
import secrets
import subprocess
import tempfile
import time
from uuid import uuid4


def check(condition, reason):
    if not condition:
        raise RuntimeError(reason)


def run(root, timeout):
    workspace = root / "workspace"
    workspace.mkdir()
    left, right = secrets.token_hex(6), secrets.token_hex(6)
    marker = f"{right}-{left}"
    os.environ.update(DIANE_GRAPHS_DIR=str(root / "graphs"),
                      DIANE_WORKSPACE_ROOT=str(workspace), DIANE_NOTES_DIR=str(root / "notes"))
    os.chdir(workspace)
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from diane.chat.thread_store import ChatStore
    from diane.runs.store import ChatV2Store
    from diane.todo.routes import router

    app = FastAPI()
    app.state.chat_store = ChatStore(root / "graphs")
    app.state.chat_v2_store = ChatV2Store(root / "v2")
    app.include_router(router)
    base = "/api/sticky-todo"
    project = {"id": "fixture", "name": "Fixture", "root": str(workspace)}
    task = {
        "request_id": str(uuid4()), "task_key": "synthetic-day-task",
        "text": f"Synthetic test. Given A={left} and B={right}, reply with only B followed by a hyphen and A. "
                "Use no tools, files, external services, data sources or delegation. No other text.",
        "parent": "", "steps": [], "project_id": project["id"],
    }
    path = "/requests/" + task["request_id"]
    with TestClient(app, base_url="http://127.0.0.1") as client:
        def call(method, route, body=None):
            response = client.request(method, base + route, json=body)
            check(response.status_code == 200, f"{method} {route}: HTTP {response.status_code}")
            return response.json()

        call("PUT", "/defaults", {
            "projects": [project], "active_project_id": project["id"],
            "execute": {"backend": "native_codex", "auto_execute_continuations": False,
                        "profile_policy": {"lead_profile": {"account": "default"},
                                           "permission_mode": "plan", "codex_sandbox": "read-only"}},
        })
        check(call("GET", "/projects")["projects"] == [project], "Unexpected project")
        receipt = call("POST", "/requests", task)
        deadline = time.monotonic() + timeout
        last = None
        while True:
            result = call("GET", path)
            for key in ("request_id", "task_key", "workflow_id", "session_id", "run_id"):
                check(result.get(key) and result[key] == receipt[key], f"Changed {key}")
            status = result["status"]
            if status != last:
                print(status, flush=True)
                last = status
            if status == "ready":
                break
            if status not in {"running", "queued"} or time.monotonic() > deadline:
                if status in {"running", "queued", "attention"}:
                    call("POST", path + "/stop", {})
                raise RuntimeError("No verified result. Last state: " + status)
            time.sleep(1)
        check(result["summary"].strip() == marker, "Result did not match the expected marker")
        settlement = result.get("producer_settlement") or {}
        check(settlement.get("confirmed") is True and settlement.get("runtime_status") == "completed"
              and settlement.get("run_id") == result["run_id"], "Native producer has not settled")
        replay = call("POST", "/requests", task)
        check(replay["run_id"] == result["run_id"] and replay["session_id"] == result["session_id"],
              "Dispatch retry changed execution")
        check(len(app.state.chat_v2_store.list_run_records(thread_id=result["session_id"])) == 1,
              "Duplicate execution")
        check(client.post(base + "/requests", json={**task, "text": "Different"}).status_code == 409,
              "Changed request accepted")
        record = app.state.chat_v2_store.get_run(result["run_id"])
        check(record.workspace_root == str(workspace) and record.workspace_id == project["id"],
              "Wrong workspace")
        check(record.metadata["backend_result"]["raw_result"].get("native_session_id"),
              "No native session evidence")
        # Exercise the client decoder on the real response. Only the transport
        # is substituted, so this test does not need an installed Tauri window.
        subprocess.run(["node", "-e", """
const load = require('./tests/helpers/load-typescript.cjs')
const data = require("fs").readFileSync(0, "utf8")
const bridge = load('web/src/diane.ts', {'@tauri-apps/api/core': {invoke: async () => JSON.parse(data).one.result}})
const {request,result} = bridge.readDianeReceipts(data).one
// The saved receipt is decoded inside the VM. Compare JSON, not realm-specific prototypes.
bridge.dianeRequest("status",request.request_id).then(value=>require("node:assert").strictEqual(
    JSON.stringify(value), JSON.stringify(result)))
"""], cwd=REPO, input=json.dumps({"one": {"request": task, "result": result}}), text=True, check=True)
        print("PASS native result, project binding, deduplicated retry, conflict and Dockit receipt validation")


REPO = Path(__file__).resolve().parents[1]
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--native", action="store_true", required=True,
                        help="Use one real turn on the signed-in Codex account")
    parser.add_argument("--timeout", type=int, default=180)
    args = parser.parse_args()
    if not 30 <= args.timeout <= 600:
        parser.error("Timeout must be 30–600 seconds")
    with tempfile.TemporaryDirectory(prefix="dockit-handoff-") as directory:
        try:
            run(Path(directory).resolve(), args.timeout)
        finally:
            os.chdir(REPO)
