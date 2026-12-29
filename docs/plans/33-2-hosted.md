# 33-2: Hosted assignment verification

**Parent:** [Tasks, Projects and Focus](33-tasks-projects-focus.md)
**Status:** in-progress
**Goal:** Verify a Dockit assignment reaches Shiprite, retains its brief and returns a reviewable result.

## Tasks

- [x] 1. Create the request with Dockit's production Web/Mac assignment code. Use synthetic editor and reviewer accounts in Shiprite's HTTP app and a temporary SQLite database.
- [x] 2. Reject unauthenticated requests and guard owner-only receipts. Retry creation, restart the service and retry execution. Confirm one report, one claim and authorized delivery of the task, steps and brief.
- [x] 3. Simulate worker progress and completion. Keep the result private until returned. Reject worker self-approval, accept independent review and verify all four states in the Dockit receipt reader.
- [x] 4. Exercise clarification, permission, replay and stale-answer controls in Shiprite's separate synthetic report tests.
- [ ] 5. Verify a deployed service and live connector with two authorized test identities, a dedicated workspace and a real result.

## Decisions

The hosted assignment API rejected Dockit's optional brief. Shiprite commit `edb317c7b` accepts a bounded brief on Dockit-sourced work. It includes the same brief in initial execution and recovery. Deploy that change before testing briefed assignments against a live host.

## Evidence — 2026-12-29

One [cross-repository test](../../tests/integration/hosted_assignment.py) passed. Shiprite passed 113 assignment, result, source and brief tests plus 32 report-control tests. The HTTP app used fixture authentication and connector observations. No model ran in this check. No deployed workspace was changed. The documented synthetic acceptance account alone cannot exercise independent review. No isolated live workspace with two approved test identities was confirmed.

Run from the Dockit root with Node dependencies installed and a sibling Shiprite checkout containing the fix and its Python test environment.

```sh
dockit_root="$PWD"
cd ../shiprite
.venv/bin/python -B -m pytest -p no:cacheprovider -q -p tests.conftest "$dockit_root/tests/integration/hosted_assignment.py"
.venv/bin/python -B -m pytest -p no:cacheprovider -q tests/test_assignment_brief.py tests/test_assignment_execution.py tests/test_assignment_results.py tests/test_assignment_sources.py tests/test_assignment_report_controls.py
```

This exercises the shared Web/Mac client contract only. It does not verify installed clients or account sign-in.
