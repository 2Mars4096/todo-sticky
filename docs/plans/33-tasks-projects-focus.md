# 33: Tasks, Projects and Focus

**Status:** in-progress
**Goal:** Show the work needing attention, the next project action and the path into focused work.

## Tasks
- [x] 1. Keep the notebook layout. Surface Tasks, Projects and Focus at compact and wide widths. Retain date controls, keyboard access and the active timer.
- [x] 2. Link explicit project prefixes at capture. Keep task text. Ignore ambiguous, closed and invalid project matches. Preserve inherited step links.
- [x] 3. Summarize execution from real receipts. Prioritize blockers and reviews. Open the linked Shiprite destination. Read pending assignments only for the current owner and workspace.
- [x] 4. Show progress and one next action. Count dated project roots separately from milestones. Prioritize review, then available work. Keep details reachable.
- [x] 5. Apply a validated plan and focus on a human task. Preserve active sessions. Count actual time excluding pauses. Keep completion manual.
- [ ] 6. Prove the local and hosted execution paths in [Plan 32](32-proposal-to-run.md). Exercise a clarification, permission decision, disconnect, reconnect, result review and independent task completion. Confirm no duplicate dispatch.
- [ ] 7. Extend capture to standalone ideas and meeting proposals. Carry the source and project ID through acceptance. Match unique explicit labels first. Keep uncertain matches unassigned. Offer correction and Undo. Promote an idea once without duplicating evidence.
- [ ] 8. Add a negotiated sync capability for measured time and project identity. Verify legacy clients, reassignment, clock changes, duplicate receipts and two-device reconciliation before enabling writes.
- [ ] 9. Build a short project activity history using verified completions and results. Keep human time separate from agent duration. Surface a concrete blocker only with supporting evidence.

## Decisions

- Show a short status and action. Keep logs and approval context in Shiprite per [Plan 6](6-diane-handoff.md). Local attention may mean several things. A hosted receipt supplies state and revision, with no permission details.
- Web and Mac summarize the selected task list. Phones show pending assignments in Today. Existing receipt caches are device-local. Cached status may lag until refresh. No AI or network call gates the notebook.
- Keep the existing task, project and sync schemas. Do not estimate historical project time from planned durations.

## Verification

| Client | Build | Workflow |
|---|---|---|
| Web | TypeScript and Vite production build passed | Synthetic browser checks cover navigation, project work, planning, Focus and Shiprite. |
| Mac | Debug binary built offline | 50 Rust tests passed. Browser fixtures cover Mac controls. Native interaction and live dispatch pending. |
| iPhone | Debug simulator app built | iOS widget variants passed. Physical-device and live account checks pending. |
| Android | ARM64 debug APK built | Android widget variants passed. Physical-device and live account checks pending. |

Shared checks include Flutter analysis, 296 passing Flutter tests with 11 skipped, 43 Node suites and ten interface languages. All 26 browser checks passed across the initial run and targeted reruns of nested steps and Focus. The first Android CI run flagged two files. Formatting all 96 Dart files with the pinned SDK now reports zero changes. No release or live agent job.
