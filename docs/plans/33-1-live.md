# 33-1: Local execution evidence

**Parent:** [33](33-tasks-projects-focus.md)
**Status:** in-progress
**Goal:** Confirm that a real Shiprite agent returns a verifiable result to Dockit.

## Tasks

- [x] Dispatch one synthetic task into an isolated local project. Verify native execution, project identity, result content and producer settlement.
- [x] Replay the identical request, check that one run exists and reject a changed payload with HTTP 409.
- [x] Decode the actual status and saved receipt with Dockit's TypeScript client.
- [ ] Verify the installed Mac pair, including opening the linked session and handling an actual approval request.

## Decisions

Use a fresh temporary project and profile. Ask the signed-in Codex CLI to reorder two random strings without tools or file access. The test uses the Shiprite HTTP router in-process, with its real scheduler, stores and native backend. The status response replaces the Tauri transport only in the decoder check. It never targets installed projects.

## Notes

2026-12-29, macOS, Shiprite `204ca030c`, isolated checkout. The installed listener on port 45173 was offline. The opt-in test observed running, then ready, an exact transformed answer, a native session ID and confirmed producer settlement. Replay, conflict and both Dockit decoders passed. The initial run reached ready but the comparison failed across Node VM prototypes. Comparing serialized JSON fixed that assertion. No hosted, installed UI, permission or physical-device behavior is inferred.

Run from Dockit with Node dependencies installed and a current Shiprite checkout. This uses a real signed-in CLI turn. Keep it out of CI.

```sh
PYTHONPATH=../shiprite ../shiprite/.venv/bin/python -B scripts/check-live-handoff.py --native
```
