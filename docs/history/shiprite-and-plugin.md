# Shiprite, plugin and agent access

Finished plans, kept in full. Paths and commands are as they were when each plan was written.

- [4-10: Agent Task API](#4-10-agent-task-api)
- [18: Hosted task execution controls](#18-hosted-task-execution-controls)
- [20: Document-like plugin editing](#20-document-like-plugin-editing)
- [21: KB Markdown document editor](#21-kb-markdown-document-editor)
- [21: Meeting follow-ups in Todo](#21-meeting-follow-ups-in-todo)
- [21: Plugin settings and task spacing](#21-plugin-settings-and-task-spacing)
- [22: Plugin continuous editing and task details](#22-plugin-continuous-editing-and-task-details)
- [23: Dockit transfer naming review](#23-dockit-transfer-naming-review)

## 4-10: Agent Task API

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Make task reading and safe CRUD available to reusable agent skills without UI automation.

### Tasks

- [x] 1. Add a shared native task API for date extraction and nested task creation, editing, and deletion.
- [x] 2. Give parsed tasks deterministic fallback IDs and persist IDs as Markdown metadata on mutation.
- [x] 3. Expose the API through Tauri commands and a JSON CLI with knowledge-base path discovery.
- [x] 4. Add optional revision preconditions so agent edits fail cleanly when archive content changed.
- [x] 5. Document the callable contract and reusable-skill workflow.
- [x] 6. Verify the native lifecycle, CLI extraction, and frontend build.

### Decisions

- Keep Markdown under `content/to-do/` as the source of truth; the API is an operation layer, not another database.
- Use a local JSON CLI as the cross-session surface because it works without launching or automating the desktop window.
- Default extraction to local today; require `--all` for a complete archive read.
- Return and accept file revisions so skills can use extract-before-mutate optimistic concurrency.
- Persist task IDs in trailing `sticky-todo:id` HTML comments, which remain invisible in rendered Markdown.

### Notes

- CLI aliases support `input` for `create`, `list` for `extract`, and `update` for `edit`.
- The detailed contract and examples live in [llm-api-guide.md](../llm-api-guide.md).

### 4-10-1: Local application MCP access

- [x] Isolate implementation on `feat/task-mcp`; preserve the dirty main checkout.
- [x] Expose existing native task CRUD via bounded stdio MCP with read-only mode.
- [x] Require revision preconditions for MCP edits/deletes and creation in existing archives.
- [x] Document client configuration, meeting-summary workflow and local/concurrency limits.
- [x] Verify native regressions and real CLI/MCP process interoperability on disposable data: 45 Rust tests and `tests/mcp-smoke.py` pass; native debug CLI builds.

Decisions: reuse the native CLI binary and Markdown task API without new dependencies or a second store. Target initialize-based MCP 2025-11-25. This slice exposes task text/status/steps only; project/focus/UI-only commands and remote hosting remain outside scope. No install, release or personal-data mutation.

- [x] Merge into `main` at user request, retain newer main work and remove the feature branch/worktree after verification.

### 4-10-2: Push and local Mac delivery

- [x] Push merged `main` to the explicitly approved `2Mars4096/todo-sticky` origin.
- [x] Rebuild and reinstall the Mac bundle, including CLI/MCP, preserving existing shared-backend settings and task/profile data.
- [x] Verify signed installed bundle, CLI/MCP interoperability and app launch; record rollback location.

Delivery: installed/reopened `/Applications/Sticky Todo.app` 2.1.16 with bundled `Contents/MacOS/sticky-todo-api`; ad-hoc signature and bundle hashes verified, installed CLI/MCP smoke passes on disposable data. All 56 task-store files and native config unchanged; shared backend retained. Rollback: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-mcp-install-20261110-205420`. Receipt: `output/mcp-install/macos-verification.json`. No public release.

## 18: Hosted task execution controls

**Status:** completed
**Goal:** Keep the hosted Todo task concise while making explicit Diane execution and saved sessions easy to find.

### Tasks
- [x] Inspect the recovered pinned plugin source and current Diane SDK contracts.
- [x] Replace the selected-task handoff stack with state-dependent Run, Open and Review controls.
- [x] Retain scoped automatic preparation, manual project corrections and idempotent execution retries.
- [x] Retrieve current and previous session links from existing workflow records; keep Run inside Todo.
- [x] Preserve saved task/step editing and explicit versioned result acceptance/revision.
- [x] Verify component behavior, package typechecking/build and unchanged task interactions.

### Decisions
- This slice changes `plugin/src/`; the standalone Tauri/phone source is unchanged.
- The pinned plugin source is recovered from Diane's exact UI 0.1.6 archive and backend 0.1.4 wheel. Their recorded producer commits were unavailable on GitHub; `plugin/RECOVERY.json` records checksums and member hashes. The backend modules rebuild unchanged; candidate UI is 0.1.7. Recovery provenance is separate from the following product edits.
- Existing host APIs remain the execution boundary. No branch/worktree, code diff, Merge, shared binding or new history service is claimed.
- Run never opens a session automatically. Open uses the workflow's returned session/project identity.
- Automatic preparation requires a matching task revision and account scope. An explicit project choice wins; an unavailable remembered root never silently falls back.
- Manual binding preferences and retry identities are device-local. Session/history retrieval uses the server's existing workflow records. The active workflow contains at most five prior attempts; validate attempt numbers and dispatch/session identity, inherit its authoritative scope/task/project, and offer only Open for historical entries. There is no complete historical-workflow API.
- Accept & complete uses the existing result-version review contract. Ordinary Todo completion and runtime approvals remain unchanged; no code merge is implied.

### Verification

- Focused source behavior: 23 tests pass across TaskExecution, TaskDianeAction, TaskItem and retainedBehavior. They cover no automatic navigation, explicit Open, returned-session remounts, bounded inline history, project/account/revision guards, interrupted retry identity, exact-result review snapshots, draft identity, save failure/retry, stop-only behavior, status-poll coalescing and existing paragraph/step interactions.
- Final clean `npm ci` and `npm --prefix plugin run check` pass: strict TypeScript, **8 suites / 34 tests**, production build, actual generated-module render without a global React or live network, and package/peer/import ownership checks. The production bundle/package gate was regenerated after the final CSS edit. The real current Diane SDK export assignment check also passes; `git diff --check` is clean.
- Rebuilt backend wheel contains the exact same three module bytes as the pinned 0.1.4 wheel and compiles successfully. No backend feature or version change.
- Live Diane execution, production browser visual review and whole-run Git behavior have not been claimed by these source tests. Parent integration will pin and check the generated package against Diane separately.

### Remaining host contracts

- Shared, authoritative task/project/workspace binding across devices.
- Complete historical workflow listing beyond the active pointer and its last five prior attempts.
- Whole-run branch/worktree isolation, reviewable Git diff/check receipts and an explicit merge operation. Result acceptance must not stand in for merge.

### Local integration — November 10
- Merge the GitHub workflow review with the original product-owned release history and canonical app folders. Retain backend adapter tests; consolidate identical backend modules into the reviewed src package layout.
- Product type/test/build/package and actual Diane SDK checks pass; combined adapter suite26 passes. Plugin runtime matches the artifacts integrated in Diane.

### Result recovery — November 10

- [x] Expose versioned Discard result directly in Review only when the host advertises `can_discard_result: true`, using workflow-only `stop` semantics while preserving task text, status and steps. Older hosts show an update explanation.
- [x] Show `review_conflict` from current host reads and disable accept/revise, including already-open revision drafts. Keep the exact displayed result version pinned for every review mutation.
- [x] Place Run again directly in the compact row for failed/stopped workflows; retain session Open and keep completed tasks closed.
- [x] Keep Stop run available for attention workflows, including interrupted revisions without a run ID. Preserve the host acknowledgment: a still-pending stop does not enable Run again or claim completion.
- [x] Cover edited-task discard→rerun, changed-step feedback guards, interrupted discard request identity, stale-result discard, visible retry and closed-task behavior.
- [x] Complete UI 0.1.8 production package and real-host contract validation; record results below.

Verification: `npm --prefix plugin run check` passes strict TypeScript, **8 suites / 43 tests**, the production build, generated-module render without global React/network, and package/import ownership checks. `npm --prefix plugin run check:host -- /workspace/scratch/04cd7aca8bcd/dear-diane/editor` passes against the current host exports. `git diff --check` passes. The saved-subtree regression reloads a same-revision root record and confirms an open feedback draft is blocked when the host reports changed steps.

Rendered-browser acceptance was attempted but not completed: the local Browser extension was unavailable in this session and the cloud browser could not reach the executor's loopback fixture (`ERR_CONNECTION_REFUSED`). The generated-module render gate is a separate automated result, not a visual or installed-app check.

The host integration must ship the corresponding workflow-only discard contract. These product checks do not constitute a real agent run or installation of Dear Diane on macOS.

### November 11 — Embedded visual consistency
- [x] Use shared host gutter/control/radius tokens, tighten task groups, and map the textarea border alias to the selected host palette.
- [x]53 plugin checks pass and source-host layout inspected; production pins remain unchanged until a future coordinated package release.

- [x] Subsequent user-requested delivery: package UI0.1.10 and consume in the verified local Diane reinstall. No standalone/cloud release.

## 20: Document-like plugin editing

**Status:** completed
**Goal:** Make embedded task and step text directly editable with predictable cancellation and stable controls.

### Tasks
- [x] Review existing editor behavior and document/task editor references.
- [x] Open task and step text with one click, preserving the pointed character where browser caret APIs are available.
- [x] Preserve drag-selection for copying and keyboard Enter/Space entry.
- [x] Add visible Save/Cancel; keep blur inside the editor from saving before Cancel.
- [x] Retain selected-task controls during editing, paragraph newlines, IME handling and empty-text protection.
- [x] Run plugin gate and real-browser save/cancel and narrow/wide layout checks.

### Decisions
- Use Notion as a reference for direct text editing and Todoist for keyboard task access; this is a feature-specific design judgment, not an overall product ranking.
- Keep existing plain-text task schema and revision-guarded persistence. Enter inserts a newline; Cmd/Ctrl+Enter saves; Escape cancels. Leaving the editor commits through the existing save path.
- Essential action labels and accessible field names stay visible/available; no explanatory panel or new editor library.
- Historical steps remain read-only. This pass changes embedded task/step editing, not standalone apps, rich text or collaborative cursors.

### Validation
- All 56 tests in 10 suites, strict types, build, generated-module render and package checks pass. Existing stale revision/save-failure tests remain passing.
- Synthetic browser fixture exercises real one-click editing, Save/Cancel and six-paragraph drafts at 360/800px; no horizontal overflow. Screenshots visually reviewed in `output/playwright/doc-edit/`.
- Fixture uses production source/styles with test SDK adapters; it does not establish installed Diane or live backend acceptance. Package version/install unchanged; coordinated host delivery remains follow-up.

### References
- https://www.notion.com/help/writing-and-editing-basics
- https://www.notion.com/help/keyboard-shortcuts
- https://www.todoist.com/help/todoist/features/use-keyboard-shortcuts-in-todoist-Wyovn2

### Requested Diane installation
- [x] Rebuilt/reinstalled Diane0.1.9 with Todo UI0.1.16, preserving newer shared-document features. All65 product tests, actual-host SDK, production build/budgets and release-pin checks pass; signature/installed ASAR match, backend health passes and all13,461 stored JSON records unchanged. Rollback: `/Applications/.Diane-previous-f9657284-95b5-41ac-ba93-4fd54289f104.app`.
- Integrated product source: `/private/tmp/diane-unified-workspace-20261113/todo-product`; host: sibling `integration`. Release archive and checksum are pinned in the host. Receipt: `output/diane-plugin-install/receipt.json`.

## 21: KB Markdown document editor

**Status:** completed
**Goal:** Edit actual KB Todo documents with the shared notebook engine while preserving canonical task execution identities.

### Tasks
- [x] Confirm product ownership and existing standalone Markdown/sync format.
- [x] Implement byte-preserving document parsing/patching and task-span identities.
- [x] Reuse canonical sync identity projection with revision-guarded explicit reconciliation.
- [x] Connect configured KB document read/write through a narrow revision-checked host capability.
- [x] Add whole-document editor with task-linked actions/status and optional review adapter.
- [x] Reconcile initial linkage, stale edits, duplicate/missing IDs and interrupted sync safely.
- [x] Validate synthetic Markdown/record round trips, source composition and package gates.

### Decisions
- Product logic belongs in todo-sticky/plugin, host file access/editor implementation stays in Diane.
- Existing format is content/to-do/<week>/index.md with dated sections and sticky-todo:id/finish/goal/text metadata.
- Preserve unrelated Markdown and front matter; do not regenerate documents from task arrays.
- Original Markdown ID is not necessarily canonical record ID. Existing todo_sync projection preserves source ID/date/namespace; reuse it rather than passing original IDs directly into compat/save_day.
- Markdown controls editable content/order/status; records retain execution/session/results. Deletion does not authorize cancellation.
- Missing/colliding identities require preview or explicit conflict; never title-only merge.
- Use only synthetic KB fixtures in implementation/tests; do not mutate user's KB or deploy/install.

### Integration
- Producer checkout: /private/tmp/diane-unified-workspace-20261113/todo-product.
- Host adapter checkout: /private/tmp/diane-unified-workspace-20261113/todo-editor.
- Shared notebook/review source is in the editor-review branch; consume through its exported contracts during aggregation.
- Plan20 per-row editor is a starting point, not completion of this document workflow.

### Bounded implementation contract
- Parse full source with exact line endings, fenced-code/frontmatter exclusion and dated task spans. ID assignment is a preview; copied IDs block until explicitly removed/reassigned.
- Hosted document reconciliation reuses CanonicalTodoSync projection/apply in one owner transaction, preserving cross-date canonical IDs and unrelated records.
- Local host uses only explicit DIANE_TODO_KB_ROOT, fixed content/to-do/<week>/index.md paths and note_files revision/history guards. No project inference.
- File-first writes retain a durable local journal before replacement. Record conflict leaves an explicit pending recovery state; retry never blindly replays changed text.
- Shared notebook and review are injected components; no notebook implementation copied. Existing task execution controls attach to canonical IDs.

### Verification and bounded delivery
- 59 product UI tests; 36 product backend tests (including real host temp-file coordinator and canonical service); strict product types/build/dist/package/host-SDK checks.
- Host: 24 notebook/adapter tests, two source-composition tests using actual shared MarkdownDocumentEditor and DocumentChangeReview, strict types and Vite build. Browser visual acceptance is not claimed; build reports an existing-style manual chunk cycle requiring combined bundle review.
- UI0.1.11 and backend0.1.6 are new local artifacts under release/todo-document. No vendor archives, real KB data, installation, deployment, main merge or push touched.
- Origins: product f7e7a1f5dcac9b0433476a6982cfc30367a879de; host 516013e4; shared editor-review e13aac874afc234d4f8a0f312b586319766c283c (read only).
- Explicit bounded behavior: existing weekly files only; 500 KB document and canonical 180-change transaction bound; duplicate IDs/repeated dates and cross-document moves require manual identity review. No automatic title merge or background write loop. Canonical pull patches existing task text/status/finish/goal fields; Markdown owns date/order/hierarchy. New canonical rows are not silently inserted into a chosen document.
- File replacement and record commit are not one transaction. The local journal survives failure; Retry uses the same exact content/token. Review again archives the pending operation and requires a new explicit preview. External-editor races retain the existing note_files cooperative-lock/final-digest limitation.
- Aggregation gates: pin new UI and backend artifacts, wire shared editor/review exports via host injection, configure explicit KB root and owner connection scope, run combined synthetic visual/bundle checks. Legacy standalone whole-date serialization has not been converted to this document API; do not claim end-to-end prose preservation for concurrent writes by that older client.

- [x] Preserve mixed chunk decisions through optional reviewed-content callback and require fresh reconciliation for partial acceptance.

- [x] Account/document draft recovery across remount and unload protection;61 UI tests pass.

## 21: Meeting follow-ups in Todo

**Status:** completed (standalone Mac and shared backend live)
**Goal:** Monitor analyzed meetings from Today in both desktop Todo surfaces.

### Tasks
- [x] Checkpoint reviews and catch up older analyses through the shared account.
- [x] Show suggestions, evidence, review dates and empty reviews in Todo.
- [x] Verify account isolation, retries, transcript edits, catch-up and task creation.

### Decisions
- Generate suggestions automatically and add a daily task when selected.
- Use Todo-scoped backend routes and the existing canonical push receipt.

### Notes
- Installed and reopened standalone Sticky Todo 2.1.16 with the shared backend flags and stable Rust 1.100.0. Signature, exact bundle contents and 56 task files verified. Previous app: `/Applications/.sticky-todo-install-08lo4igi/previous/Sticky Todo.app`. The embedded Diane client remains a separate release.
- Shared API `diane-api-00031-pet` and worker `diane-worker-00020-zat` each serve 100% of production traffic. Cloud Build `b7881a5c-9c93-46b7-ae6f-4a46ff905dbf` layered the review changes onto each serving image and tested them with synthetic records. The worker keeps its deployed analyzer and records the review when analysis completes. Existing-account catch-up, counts and source citations were verified on the live service.

### Project steps

- [x] In Today, accepting meeting follow-ups for the same project and list date creates one parent task with ordered steps. Matching ignores case and repeated spaces in the saved meeting project label. Meetings without a project use their own title and meeting ID. Each step keeps its own source evidence, assignee and deadline.
- [x] Verify two meetings share one parent, distinct projects/dates and unlabeled meetings stay separate, and retries preserve step identity.

### Meeting list presentation

- [x] Meeting follow-ups use full-width disclosure rows, aligned suggestion counts and one date label per run of same-day reviews. The expanded list scrolls within the note. Checked long Chinese and English titles at 340, 460 and 800 pixels, keyboard expansion and transcript disclosure.

### Review dismissal

- [x] Meeting reviews expand independently. Clear this meeting and Clear all suggestions dismiss the reviewed suggestions after confirmation. The account retains meeting history and existing tasks. Reviews generated after the selected cutoff remain available.
- [x] Check simultaneous expansion, cancellation, individual and bulk clearing at 340, 430 and 800 px.
- [x] Reuse the DeleteAction control from task rows. Put the bulk action on the review-date line and align expanded text and actions with the meeting title. Final browser checks passed at all three widths.

### Meeting selection

- [x] Select one or more suggestions in a meeting, then use the single Add to today action. Its label shows the selection count. A lone remaining suggestion supports one-click addition. Collapsing and reopening a meeting retains its selection while the list stays mounted.
- [x] Verify submitted indices, preserved choices, keyboard use and the final single-action shortcut at three widths.

- [x] Append older reviews in place and preserve expanded panels and selections. Use 10px top and bottom suggestion padding and a 2px gap before the transcript control.

### Android delivery

- [x] Android 2.1.16+26 (version code 2026) adds signed-in shared-account meeting follow-ups to Today. Open multiple meetings, inspect transcript citations, select project steps, append older reviews and clear suggestions per meeting or across reviews.
- [x] The ARM64 release replaced the root `todo-sticky-latest.apk` after ZIP, package, version, embedded feature and signer-continuity checks. SHA-256 `fdf7331223cb1d140bacec4d615708877687b03324bf41910a02c3013bd3f08d`. Isolated Flutter 3.41.9 build used the same Kotlin and reorder compatibility adjustments as +25. 140 Flutter tests passed with one skip. No physical device was connected.

### One-tap dismissal

- [x] The trash icon on each meeting row directly dismisses its follow-ups. Successful dismissals disappear from the dashboard, including previously cleared reviews. Bulk clearing retains its confirmation. Source meetings and accepted tasks remain available.

## 21: Plugin settings and task spacing

**Status:** completed
**Goal:** Clarify weekly notes, consolidate settings and remove wasted/clipped task space.

### Tasks
- [x] Rename KB document to Weekly notes with a precise accessible tooltip.
- [x] Consolidate Machines/Backups/AI under Settings; preserve drafts across sections and keep machine actions visible while scrolling.
- [x] Remove doubled task gutter; label carried dates explicitly.
- [x] Host: replace clipped8px paragraph input with selected-row32px input.
- [x] Verify product checks and synthetic browser narrow/wide rendering and draft retention.
- [x] Commit/push product and host changes; rebuild/reinstall and verify.

### Decisions
- Keep existing persistence, backup review/warnings and AI settings routing.
- Both settings sections stay mounted to retain drafts and pending backup review.
- Host shared document editor remains authoritative; no data/schema migration.

### Delivery
- Installed Todo UI0.1.17 in Diane0.1.9; exact ASAR/signature and backend health verified. Task/chat records unchanged; one preparation cache record updated at startup. Rollback: `/Applications/.Diane-previous-84cc4c40-39bf-4599-a183-97c570084876.app`. Product66 and host5 tests pass.

## 22: Plugin continuous editing and task details

**Status:** completed
**Goal:** Keep writing continuous and reveal management only through one task disclosure.

### Tasks
- [x] Keep selected rows flat; text focus does not open metadata/actions or step capture.
- [x] Add one accessible ellipsis disclosure, one open at a time, with Escape/focus return.
- [x] Move Outcome, Due, Todo project and task actions into retained detail content.
- [x] Keep Diane connection/status/Run/Open/Review on the row; portal workspace and secondary controls into the same task panel.
- [x] Preserve guarded persistence, dispatch identity, result-version checks and explicit run authority.
- [x] Verify interaction regressions, actual compact dispatch and narrow/wide synthetic browser states.
- [x] Publish and install the matching plugin package in Diane.

### Decisions
- Plugin only; no standalone/phone or right-click changes.
- The task panel opens inline deliberately; ordinary text editing never expands it. Hidden detail components stay mounted to retain local state.
- No second Diane ellipsis in the compact row. The existing TaskExecution instance supplies both row and detail controls through a portal, retaining one workflow/polling authority.
- Shared paragraph append appears only during text focus; opening metadata does not reveal it.
- Historical steps remain read-only. Batch status remains visible when a task is not selected; detailed execution remains scoped to selection.

### Validation
- Browser fixture uses actual shared Markdown editor plus explicit offline service mocks.360/800px: no overflow, no second menu, metadata stays closed while typing, workspace selection preserved.
- Product gate and actual-host contract checked before packaging; installed/live-provider results recorded separately below.

- [x] Reproduce/fix shared-editor blur moving the ellipsis target; browser verifies first-click opening from an active paragraph. Final candidate0.1.19 supersedes staged0.1.18.

### Installed delivery
- Installed Todo UI0.1.19 in Diane0.1.9; signature, exact ASAR and backend health pass. All13,461 stored JSON records unchanged. Rollback: `/Applications/.Diane-previous-e266f838-9fa0-4092-bb7c-86287186a9e4.app`.70 product tests, host SDK and360/800px browser checks pass.
- Host delivery branch: `fix/todo-continuous-delivery`, isolated from the concurrent source-control merge. Product branch: `feat/unified-todo-editor`. Standalone apps unchanged.

## 23: Dockit transfer naming review

**Status:** completed

**Goal:** Verify current product labels, handoff destinations and distributions against checkpoint `5d6a8ff`.

### Tasks

- [x] Review the transfer diff, native and browser labels, backend responses, current instructions and test expectations.
- [x] Verify that account, storage, package and session identifiers retain their checkpoint values.
- [x] Build the Vite distribution, Shiprite plugin archive and compatibility wheel. Exercise editing, project selection, proposal application and session navigation with fixtures.
- [x] Verify the rebuilt Mac app and its bundled CLI.
- [x] Check phone sources and record Android and iPhone build limits separately.

### Decisions

Use Dockit for the task planner, Shiprite for its execution host and pipedreams for the shared account. Current setup instructions use the labels shown in the clients. Existing filenames, package and record IDs, auth scopes, URL schemes, Firebase origin, historical release names and source attribution retain their original spelling.

### Verification

| Client | Build | Workflow |
| --- | --- | --- |
| Web | Vite production build, plugin archive, TypeScript and production-module rendering passed. | The built frontend generated a plan for a selected machine and saved it as a task step using the synthetic native bridge. The embedded tests exercised proposal review, project choice and opening the returned Shiprite session. Live browser acceptance is pending. |
| Mac | Rebuilt Dockit.app. Ad-hoc app and helper signatures, bundle ID and return scheme passed. | All 45 Rust tests and the bundled CLI/MCP task workflow passed on a disposable notebook. Hardware capture and live Shiprite handoff were not exercised. |
| Android | The installed Flutter 3.41.9 bundles Dart 3.11.5. Dependency resolution requires Flutter 3.47 or newer and Dart 3.13 or newer. | The changed Dart strings parsed with standalone Dart 3.13.5. Phone workflow tests and an updated APK await the project toolchain. |
| iPhone | The transfer checkout has no `phone/ios` runner. | Device workflow acceptance awaits an iOS target. |

The 31 Node suites, 60 embedded-plugin tests, 19 standalone backend tests and 26 host compatibility tests passed. The package archives match their rebuilt sources. No embedded credentials or personal records were found in the reviewed diff.

The standalone backend and compatibility adapter use the existing return, meeting and session protocols. The Dockit sign-in page returns to `todo-sticky://account-return`. The embedded Open action uses the host workspace and returned session and project IDs. Native handoff uses the existing Shiprite loopback API.
