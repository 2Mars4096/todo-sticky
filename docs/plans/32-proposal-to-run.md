# 32: From proposal to finished run

**Status:** in-progress
**Goal:** A meeting follow-up can go from the inbox to a finished, reviewed Shiprite run without leaving Dockit, and the brief stays useful when Shiprite is absent.

Roadmap item "Dockit — 25%": project-grouped inbox, bulk approve/dismiss, executable specs, deliverables and acceptance criteria, dependencies and missing inputs, readiness, batch dispatch, progress and review. This plan merges them into four milestones and orders them by risk.

## Starting point (2026-12-20)

| Roadmap item | Already in Dockit |
|---|---|
| Project-grouped inbox | Meeting follow-ups grouped by meeting; accepting merges them into one project task with steps ([21](21-meeting-monitor.md#project-steps)). |
| Bulk approve and dismiss | Multi-select "Add to today", clear one meeting or all, synced skips ([21](21-meeting-monitor.md), [31](31-meeting-followups-and-smoothness.md)). |
| Executable spec | Dispatch snapshot (text, parent, current steps, project) and AI-suggested workspace/context on Mac ([6](6-diane-handoff.md)). |
| Deliverables, acceptance, inputs | None. |
| Readiness | Run is greyed when the destination is unknown or Shiprite is off; no reason shown. |
| Batch dispatch | None; one dispatch per task by design ([6](6-diane-handoff.md#decisions)). |
| Progress and review | Mac: local session status marks and "Finished · Review". Phone/web: hosted workspace assignments with Ready, In progress, Awaiting review, Approved (`phone/lib/services/workspace_assignment.dart`, `web/src/suiteWorkspace.ts`). |

## Tasks
- [ ] 0. Prove one live run before building on it
  - [ ] 0-1. Mac: dispatch one real task to local Shiprite and follow it to "Finished · Review" (closes the last task in [6](6-diane-handoff.md#tasks)).
  - [ ] 0-2. Phone and web: create one real hosted workspace assignment and follow it to Approved.
  - [ ] 0-3. Record what the agent lacked (missing context, unclear end, wrong folder); it sets the brief's fields in 2.
  - [ ] 0-4. Decide whether the local session path and the hosted assignment path stay separate or converge.
- [ ] 1. Inbox by project
  - [x] 1-1. Group pending follow-ups by project across meetings; each item keeps its meeting, date and transcript evidence.
    - [x] Web/Mac and the Shiprite plugin.
    - [x] iPhone and Android.
  - [x] 1-2. Bulk accept and skip work per project group as well as per meeting.
    - [x] Web/Mac (project row Add and Skip with Undo) and the plugin (Add {n} to today, dismiss per meeting).
    - [x] iPhone and Android (project header Add and Skip with Undo).
  - [ ] 1-3. Name the proposal sources the inbox will take (meetings now; others only when decided) so grouping does not assume meetings.
- [ ] 2. Brief and readiness (one feature)
  - [ ] 2-1. A task can carry a brief: outcome, deliverable, "done when", needed inputs, depends-on tasks. All optional, stored with the task, synced on every client.
    - [x] Phone (iPhone, Android): Brief section in the task editor; unknown `finish` keys kept through parse, edit, carry, Markdown, backup and sync.
  - [ ] 2-2. AI drafts the brief from the task, its steps and its meeting evidence; the user edits; edits win over late drafts (same rule as [6](6-diane-handoff.md#2026-11-10--original-app-setup-and-session-handoff)).
    - [x] Phone: "Draft brief" runs from the store, fills only empty fields, "Brief drafted · Undo".
  - [ ] 2-3. Readiness is computed, not set: destination known, deliverable and "done when" filled, no open input, dependencies finished. Show the first missing item in place of a silent grey button.
    - [x] Phone: Assign in Shiprite is disabled with the first missing item under it.
  - [ ] 2-4. Works with Shiprite off: the brief and its checklist still show; only Run is unavailable.
    - [x] Phone: signed out, the brief and its line still show.
  - [ ] 2-5. The dispatch snapshot includes the brief.
    - [x] Phone: the assignment body gains `brief`; id and receipt unchanged.
  - [x] 2-p. Shiprite plugin: Brief section in the opened task, Draft brief through the step-suggestion request, an advisory ready line for tasks with a brief (Run unchanged), brief stored as `extensions.brief` by the plugin backend. Needs the paired Shiprite host change before it shows (see Notes).
  - [x] Web/Mac: 2-1 to 2-5 (synced notebooks only on hosts that report `briefs: true`; ready line advisory).
- [ ] 3. Run and review in batches (after 0)
  - [ ] 3-1. Select several ready tasks and run them; tasks that are not ready are listed with their first missing item and skipped.
  - [ ] 3-2. Dependencies set the order; a dependent task waits until its prerequisite is approved or finished.
  - [ ] 3-3. Each task keeps its own immutable dispatch ID; a partial failure leaves the others running and is retryable per task.
  - [ ] 3-4. A limit on concurrent runs, shown before Run.
  - [ ] 3-5. One progress view for a batch, reusing the existing status marks and labels.
  - [ ] 3-6. Deliberate rerun of a finished or failed task as a new dispatch ID (future work noted in [6](6-diane-handoff.md#decisions)).
- [ ] 4. Verification, recorded per client (web, iPhone, Android, Mac)
  - [ ] 4-1. Build and workflow checks for 1–3 on each client, with Shiprite absent, stalled, malformed and present.
  - [ ] 4-2. Core task work (capture, edit, complete, delete, dates, goals, Focus) never waits on the brief's AI draft or Shiprite.

## Decisions
- Proposed, to confirm with the owner:
  - Order is 0 → 1 → 2 → 3; batch dispatch waits for a proven single run.
  - Deliverables, acceptance criteria, inputs, dependencies and readiness are one "brief" with a computed readiness check, not separate features.
  - Dockit collects missing inputs before dispatch; questions raised during a run are answered in Shiprite.
  - Dockit shows status, a result summary and Open in Shiprite; approval happens in Shiprite. The Dockit checkbox stays manual.
- Fixed by AGENTS.md: Dockit stays fully usable without Shiprite; integration errors stay on its own controls.
- 2026-12-20, owner: build 1 and 2 now on every client, one parallel branch and PR per piece; no live run yet (0 stays open).
- Project label: the todo review list from meeting-summary adds `project` to each review (the meeting's `extensions.project`, spaces collapsed, `""` when none). Clients group by it ignoring case, the same rule the push already uses, and fall back to one group per meeting when the field is missing (older host).
- Brief storage: `finish.brief = { outcome?, deliverable?, inputs?: [{ id, text, done }], dependsOn?: [taskId] }`, with "done when" kept in the existing `finish.doneWhen`. The native markdown layer already stores `finish` as opaque JSON, so it needs no change. Every client must keep `finish` keys it does not know, so an older or newer brief survives an edit elsewhere.
- Ready check, in this order: destination chosen, deliverable, done when, every input done, every dependency finished. The first missing item is shown in words where Run or Assign sits.

## Open questions
- Is "25%" progress so far or a share of effort?
- Does this go before or after the public-release gates in [29](29-release-review-december.md#p0-before-public-release)?
- Which proposal sources come after meetings, if any?
- Concurrent-run limit and cost ceiling for a batch.

## Notes
- 2026-12-20, web/Mac and plugin: projects come first, each where its newest meeting is; meetings without a project follow in list order. Web keeps per-meeting clearing automatic, so a project's Skip is a reversible skip of its waiting suggestions (Undo), not a confirmed clear; the plugin dismisses a project with one request per meeting, as its per-meeting trash does (no confirmation). No new strings.
- 2026-12-20, phone (iPhone and Android): 1-1 and 1-2 done in `phone/lib/widgets/meeting_followups.dart`. Project headers fold, show the open count, and add (one request per meeting) or skip (one step, one Undo, as on web) everything waiting in the project; reviews without `project` stay on their own after the groups.
- 2026-12-20, plugin: Shiprite's own task schema (`src/diane/plugins/builtin.py`, `TASK`) rejects unknown extension keys, so no client can store a brief through Shiprite until it adds `brief` there. The plugin backend asks the host and reports `briefs` (on `get_tasks`, and top-level on `GET /v1/health`, `GET /v1/sync`, `PUT /v1/sync/{key}`; missing means false) and refuses a brief with "Update Shiprite to save task briefs" otherwise; the plugin hides the brief and its ready items on an older host, and Run behaves as before. A brief draft reuses the declared `intelligence.steps` action (`breakdown` with `suggestBrief`), so no new host action is needed; an older backend fills only "done when". Shiprite already copies the whole record into the dispatch snapshot, but its agent prompt shows only `extensions.outcome`.
- 2026-12-20 phone (branch `task-brief-phone`): brief, draft and ready check built and tested in widget tests on both platforms' shared Flutter code; `flutter build apk --debug` and `flutter build ios --simulator` checked. Not run on a simulator, emulator or device. The shared sync hosts (`backend/app.py`, `plugin/backend/.../todo_sync_protocol.py`) still reject unknown `finish` keys, so a task with a brief cannot sync until they accept `finish.brief`. Reworked: the phone shows the brief on a synced notebook only when the host reports `briefs: true`, the ready line is advisory (Assign enables as before), and the brief shape matches the plugin's `validBrief` and the host's `brief_problem`.
- 2026-12-20, web/Mac brief: the Brief sits under Due in the selected task, closed by default. Done when stays where it was and is labelled "Done when". The ready line is advisory and only shows for a task with a brief; Run and Assign keep today's rules. On synced notebooks the brief shows only when the host reports `briefs: true`; `backend/app.py` now does, but needs a deploy. Draft brief rides native `llm_breakdown` (`draftBrief: true`) or the shared agent's `breakdown` (`suggestBrief: true`, `finishSuggestion` read as done when).
