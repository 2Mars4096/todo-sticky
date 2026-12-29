# Architecture

## Mac storage

Dockit uses the operating system account home and a private `Library/Application Support/Dockit` root. The GUI and CLI share the same folder resolver. The managed notebook lives at `notebooks/default`, native settings at `settings/config.json`, Focus at `focus/star_focus.json` and managed sync preimages at `backups/sync`. Custom folders keep their existing backup location. Existing native state files remain readable until moved. Development overrides remain isolated.

`sync/notebook-scope.json` holds the previous identity of a deliberately relocated notebook. This is an opaque local key, never a path to read or write. `notebookLocation.ts` separates the physical folder used for task files, watchers and project writes from the namespace used for sync, routines, album history, legacy drafts and Shiprite receipts. A new notebook at the vacated location cannot inherit the moved account baseline. Keep WebKit storage and the bundle identifier unchanged. A successful authenticated comparison can store a single local verification timestamp and counts. No note text or credentials enter this receipt.

## Tasks, Projects and Focus

Web and Mac share one workspace above a persistent footer. The Dockit menu occupies the first 48 px. Three equal tabs fill the remaining width. Settings mounts outside the pages so it can open above any tab. App.tsx selects Tasks, Projects or Focus. Inactive task and project views use hidden containers to preserve drafts. The Focus page mounts only when selected, so its renderer stops on exit. The app-level timer keeps running. The action bar sits below capture and remains mounted across archive and project navigation. Day progress counts the whole selected date even with closed tasks hidden. The visibility preference is device-local. Opening a hidden archive result reveals it. DateHeader hosts the Search and Progress controls on task days. The toolbar reuses them in archives and projects. NotebookMenu uses a native dialog with an explicit focus return before opening other views.

Projects retain target IDs and task `goalId` links. Web/Mac `projectSummary.ts` and Flutter `models/project_overview.dart` count dated project roots separately from plan steps. Quick capture links a unique open project by normalized first line when given an explicit project prefix. It keeps the original text.

Web/Mac `ExecutionSummary` uses local Shiprite receipts and hosted assignments. Flutter `AssignmentActivity` uses hosted assignments. Bounded reads refresh existing receipts without dispatching. A hosted Ready assignment has yet to start. A local ready result awaits review. Only Shiprite handles replies and approvals.

Focus snapshots the effective project at launch. Clients request optional Focus details with v2 reads. An affirmative response enables measured uploads. On older hosts they keep the original wire shape and retain local measurements. Compare the legacy session before combining compatible details. Reset conditional caches on capability changes.

Tasks and Projects share AddTask and ParagraphInput. The Projects composer stays outside the list scroller. Its selector chooses targets or recurring items with separate drafts. New ideas follow the task path. The former local-only store is read only for recovery in Settings. Web/Mac retain scoped keys, stable IDs and date reservations. Flutter keeps prior local rows outside sync until explicit promotion. Shared matching fixtures cover both implementations. Hosted assignment discovery verifies membership, creator, workspace, task, original date and recipient. A partial or ambiguous list cannot attach new links. Locally confirmed receipts remain usable when offline. Old records contribute no inferred minutes. See [Plan 33](plans/33-tasks-projects-focus.md).

## Task nesting, checklists and diagrams

`web/src/taskNesting.ts` holds pure nest/move-out operations used by `useTasks.nestTask` and `moveTaskOut`; `StickyStore.nestTask`, `indentTask` and `outdentTask` do the same on the phone with cycle and depth checks. `formatChecklist` (web `taskTransfer.ts`, phone `services/files.dart`) writes the importer's checklist marks. `MermaidDiagram.tsx` lazy-loads the bundled `mermaid` package (separate chunk); `splitMermaid` exists on both clients. Background sync failures classified by `connectionProblem` (web) and `_transient` (phone) back off instead of raising errors.

## Local-first account startup and notebook saves

Phone `FilePersistence` loads and saves on a background isolate (`Isolate.run`); `StickyStore.changed()` encodes one snapshot and notifies again only when the save state changes. `StickyStore.syncFingerprint` memoizes canonical sync records per `revision`; `CloudSyncController` ignores notifications without a new revision. Web/Mac `connectAccount` opens Firebase Auth from the configuration remembered under `todo-sticky-account-config-v1:<origin>` and refreshes it in the background; `useCloudSync.knownAccount` (`todo-sticky-known-account-v1:<origin>`) keeps the account shown until Firebase confirms signed out. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)

## Phone notebook motion and limits

`phone/lib/widgets/notebook_motion.dart` holds the phone motion vocabulary: durations, ease-out curves, haptics, paper grain, ink strike, fresh-ink wash and the Undo receipt. Every effect checks `MediaQuery.disableAnimations`. `phone/lib/date_labels.dart` formats stored `yyyy-MM-dd` keys with locale skeletons; storage and sync keep ISO keys. `maxTaskTextLength` (5,000) and `maxStepDepth` (12) in `models.dart` mirror the sync validator and are enforced by `StickyStore` at input and import. `StickyStore.changed()` never persists before a successful load. Status changes register a tree-wide Undo. [Plan 27](plans/27-phone-release-polish.md)

## Task brief (phone)

`FinishPromise` keeps unknown keys (`extra`) and reads `finish.brief` into `TaskBrief` (outcome, deliverable, `BriefInput` rows, `dependsOn` ids); an unreadable brief stays in `extra`, an empty one is not stored. `briefGap` computes readiness in the shared order (destination, deliverable, done when, open inputs, unfinished dependency; an unknown id counts as finished). `widgets/task_brief.dart` holds the editor's `BriefSection` on a 24 px control column and 44 px content column shared with the due-date row and `EditorAction`, plus `BriefFields`, which lets untouched fields follow a draft that lands while editing. `StickyStore.draftBrief` fills only empty fields with Undo, like `suggestSteps`; `AiService.draftBrief` asks a direct provider for the brief JSON, or the shared agent's `breakdown` with `suggestBrief: true` (reply `brief` plus `finishSuggestion`); `editTaskDetails` takes a `BriefEdit` whose null fields keep what is stored. `validBrief` (models) is the shared brief shape used by the model and `validateSyncPayload`. `CloudSyncController.hostBriefs` comes from `briefs` on sync replies; `briefsAllowed` (sync off, or host stores briefs) gates the editor's brief and the ready line. `WorkspaceAssignments` shows the first missing item for a task with a brief, advisory only; `WorkspaceAssignment.fromTask` adds `brief` to the body without changing the id. [Plan 32](plans/32-proposal-to-run.md)

## Selected-day planning

The web and Mac planner groups open tasks by selected date and checks coverage both in preview and immediately before mutating tasks. Earlier work uses unclaimed resources or follows selected-day work on the same resource. Existing time budgets, unavailable periods, stale-context checks and Undo still apply.

## Signed-out account layout

The signed-out React Account panel has one bounded stack for sign-in and account management. On phones the equivalent actions use full-width 48 px controls. The Sync service disclosure follows the actions for a configured service; a fresh independent service opens setup first. Signed-in notebook controls lead with personal Sync/recovery; optional Shiprite assignments follow. Membership discovery runs only on explicit expansion. A sole local task can be implicit, but shared destination selection remains explicit because it scopes both assignments and AI usage.

## Shared account settings

For the production broker, use the suite account name in sign-in prompts and the verified email requirement after exchange. The short-lived app sign-in proof remains tied to the opening client. The separate Manage sign-in methods action opens the exact standalone HTTPS account page in a new browser tab or system browser, passing no account data. The Tauri permitted-URL check admits the single canonical manager URL. On the shared service the client sign-in button reads "Continue with pipedreams" with the one-account line under it. Self-hosted Google-only services, including their standalone sign-in page, keep "Continue with Google", no line, and their existing authorization.

## Footer navigation

One outer safe area positions the entire Flutter drawer-and-destinations row. The drawer occupies the leading 48 × 48 logical-pixel square. All four control centers sit 24 logical pixels above the system safe area. Its transparent folder-tray mark and the three evenly divided destinations sit on the same notebook material. The full-color brand asset is still used in the existing content and settings screens. The navigation bar hides its labels while retaining them for long presses and screen readers. On web and Mac, the bottom action buttons use accessible, localized names and tooltips. The active archive page and open panels expose their selected or expanded state; the timer and provider selector keep their existing content.

## Web and Mac language catalogs

The shared React client starts with English strings embedded in the source. Vite emits one chunk per additional supported language. Only the selected language is loaded, and a completed request applies only if the preference still selects it. Existing drafts stay in the mounted notebook.

## Browser approval and phone return

The production shared account opens `https://pipedreams.work/signin`. Discovery and verifier exchange continue at the selected broker. The phone saves the request ID, verifier and deadline in the secure credential store before opening the browser. The URL `todo-sticky://account-return` brings the app forward. A restarted app resumes only an existing request within its original five-minute window. Cancellation and completion clear the pending record. Separate service installations use their configured sign-in origin.

## Phone notebook navigation

Notes and archive routes share an inherited refresh callback. Connected notebooks invoke the existing opt-in account synchronization. A device-only refresh flushes accepted edits, reads the original private file and discards the read if a newer edit advanced the revision. Search is excluded from the draft-editing gate. Other active text drafts retain its protection.

The app mark beside the bottom destinations opens the Flutter drawer on all three notebook tabs. Settings and Account & sync push routes above the notebook. The existing account controller supplies Settings with the active email or signed-out state and the signed-in sync action. Display language and material use the existing notebook preferences.

The [backend operations guide](backend-operations.md) lists the active shared host, independent sync source, inspection commands and retirement status.

## Interface languages

`taskStatusLabel` in each existing interface-locale module maps the typed task status vocabulary to current-locale labels. Display/a11y consumers use it instead of raw enum strings. Counts and context-bearing summaries use complete parameterized messages, and numeric/date arguments are formatted at their display boundary. Styling uses stable classes rather than translated accessibility text.

The translation gate also fingerprints all production UI/native source files, including files with no wrapped translation calls. New or changed raw text requires explicit inspection. The context ledger is separate from this coverage baseline; only reviewed messages receive meaning/translation evidence. Reconciliation counts use a whole sentence with two numbered slots instead of separately translated fragments.

The source English keys and nine translated catalogs live under `phone/assets/interface/`. React reads them at build time. `scripts/translations/sync-interface.py` generates synchronous Flutter, embedded-plugin and standalone sign-in lookups. `node scripts/translations/audit-interface.cjs` checks the source inventory, language parity and numbered placeholders. Interpolation arguments are inserted after translation. The runtime never submits notebook data for translation.

The standalone browser and Mac shell use `pipedreams.displayLanguage`. Flutter stores `interfaceLanguage` in its existing local preferences and supplies Material localization delegates. The embedded plugin follows the host without writing its preference. Cantonese application text uses a separate catalog; Flutter's system-provided Material labels and date formatting use Hong Kong Chinese where a Cantonese library delegate is unavailable.

## Dockit notebooks and assignments

Flutter’s top-level and nested capture fields share `NotebookCaptureField`. The owning screen or row keeps the controller, focus node and storage operation, so closing a step field can retain its draft.

The daily React header anchors the calendar to its complete date navigation row. The Flutter Notes and Progress views share `showNotebookDatePicker` so archived notebook years stay selectable in both places.

The live React notebook is served from `https://dockit.pipedreams.work/app/`. A shared task URL under `/tasks/` loads the same app while preserving its original identifier. The product landing and public Firebase initialization assets share this Hosting site.

Web and macOS share the React task and account UI. The browser adapter stores each dated tree in IndexedDB and compares the caller’s observed revision inside a write transaction. macOS uses the Tauri Markdown store. Android and iPhone use the same Flutter app-private notebook with platform document channels. Assignment sends one selected tree after checking shared-account ownership. The workspace selector lists editor memberships and also scopes shared AI usage. Confirmation requires the assignment ID and workspace ID in the service receipt. See [client verification](plans/23-dockit-transfer.md).

On the configured Mac, scripts/release/tauri-build.js unlocks the dedicated signing keychain using its login-Keychain item, signs a staged capture helper and passes the certificate fingerprint to Tauri. CI and explicitly configured distribution identities use their own signing path.

On Mac, only the helper inside Sticky Todo’s Contents/Helpers is launched. It owns the global capture shortcut, suppresses its tray icon and exits after the host quits. Camera and settings requests use LaunchServices. If permanent screen access is unavailable the helper uses the user-selected ScreenCaptureKit display filter to start a screen-only SCStream, copy its first complete frame and stop capture. An explicit toolbar action writes a private temporary PNG and opens Todo with its generated basename. The receiver validates the name, owner, file type, permissions and size, unlinks the file and queues the local Vision result for editable review. Add task uses the existing dated task bundle operation.

OpenRouter requests use the signed-in Diane account, including legacy provider profiles and custom endpoints pointing to openrouter.ai. Missing sign-in or account setup blocks the request.

Album recommendations use the existing provider transports. Every client sends the newest 120 artist/title pairs from its saved album history as `excludeAlbums`, says in `curation` that they were already given, and filters replies against the whole history; editions of one album count as the same album. A reply with nothing new is requested once more. `albumCuration.ts` and `AlbumRecommendations.tsx` are identical in web and plugin; the phone's equivalent is `services/album_history.dart`.

## Project steps from meetings

The dashboard push transaction maintains an owner-scoped group receipt for the project and list date. The receipt stores the active parent and next step position. Completed, deleted or moved parents retain their prior work. The next accepted step starts a new group.

## Task brief (web/Mac)

`finish.brief` holds outcome, deliverable, inputs and dependsOn; done when stays in `finish.doneWhen`. `taskBrief.ts` owns reading, cleaning (empty fields omitted, unknown keys kept), the ready check, the dispatch snapshot and draft fill/undo; `patchFinish` is the one place finish edits are built. `briefContext.ts` gives only the selected task's brief and run controls the listed tasks, drafts and the host capability, so editing a brief re-renders one row and drag does no new work. `components/TaskBrief.tsx` renders the section; motion is a grid-rows transition for open/close and WAAPI for input rows, both off under reduced motion. `useCloudSync` records `briefs` from sync responses per host; while synced to a host without it, no brief UI and no brief writes.

## Meeting follow-ups

Saving a shared meeting analysis records the analysis ID, transcript revision, review time, eligible action indices and count in the same owner transaction. An account-scoped cursor reconciles earlier or separately saved analyses. Dockit polls in the foreground and fetches quotes on expansion. Generation checks cited claims against source segments and scans for uncovered explicit commitments. Review metadata contains no transcript text. Accepting a meeting follow-up writes the canonical Dockit task and its receipt. Each action's short `title` is the suggested to-do (`todo_text`); its fuller text is shown with the transcript. Skips are queued like adds and clears and stored per meeting analysis on the account (`POST /todo-reviews/skip`), so every client hides them; the host stops listing reviews older than 14 days.

## Actions artifact storage

Routine CI builds and tests do not upload retained build artifacts. A default-branch cleanup workflow deletes artifacts from the listed completed workflows, including runs on older branches. It reads only GitHub metadata, never checks out triggering code, and deletes only artifacts for the completed run. Source code, workflow run logs, dependency caches and GitHub Releases are unaffected. Release jobs still exchange temporary installers until the complete release workflow finishes; cleanup then deletes them. New release artifacts also have a one-day expiry fallback. Re-running a publish-only job after cleanup requires rebuilding its artifacts.

## Local application task access

`desktop/src-tauri/src/mcp.rs` serves initialize-based MCP 2025-11-25 over bounded newline-delimited stdio through `sticky-todo-api mcp`. It wraps `task_api` directly, validates narrow tool schemas and serializes requests per process. Read-only mode advertises and permits only listing. There is no listener, alternate store or Shiprite dependency. MCP requires weekly revisions for edits/deletes and creates into existing archives; existing native persistence is optimistic, not cross-process atomic. See [agent contract](llm-api-guide.md#mcp-for-other-applications).


## Shared pipedreams backend (staged cutover)
- `todo_context.py` specializes shared AI material without owning an agent loop. Optional canonical source references bind selected task/project revisions; bounded trees and frozen meeting excerpts become untrusted `context_sources` for Shiprite's shared Universal Cell profiles. Admission and delivery recheck relevant source revisions and task-tree membership; failed delivery retains provider usage.
- Hosted breakdown uses `StepProposalContext` and `stepProposal.ts` for editable proposals, guarded application and operation-specific Undo. `useTaskWorkflowStatuses.ts` owns one active-surface batch-polling lifetime, supplying quiet row badges and explicit unavailable state. Selected-task execution controls retain their existing session/review authority.
- Embedded Dockit preparation uses `hooks/useTaskPreparation.ts`: active/enabled saved task changes debounce to a scoped preparation-only refresh, then quiet60s repeats. Account/unmount cancellation prevents stale requests; backend owns canonical unfinished-task selection, deduplication and Universal Cell preparation.
- Standalone clients negotiate central broker configuration, sign in with app-scoped custom Firebase tokens, and copy pending/baseline state only from a server-verified original issuer+UID. Shared AI uses the compatibility endpoint; explicit direct provider mode is retained.
- Optional sync generations permit quiet polling through five point reads. A complete immutable client snapshot remains necessary for offline three-way merge; upload/account/error invalidates the cache.
- Android native links and macOS URL events retain canonical task IDs until authenticated lookup/sync can reveal their exact dated original task. Links never execute tasks.
- Vite roots directly at `web/` and outputs root `dist/index.html`; compatibility symlinks do not determine bundler entry identity.
- Product-owned Python source is `plugin/backend/src/diane/plugins/`. `todo_sync.py` projects the original standalone sync envelope from the same canonical records used by the embedded plugin; `todo_sync_protocol.py` preserves original validation and schema-1 metadata protection.
- Revision/hash/container-shape metadata and hash-only mutation receipts live in the existing owner-scoped settings/receipt namespaces. No duplicate live day payload database is introduced. Canonical plugin edits are reflected in legacy sync revisions.
- Offline/admin `CanonicalTodoSync.seed_records` seeds immutable original envelopes/revisions with a stable source namespace; divergent existing data refuses. Central identity, quota, migration execution and deployment belong to Diane.
- `backend/` retains the self-hosted sync implementation and legacy protocol tests. The original personal cloud project is pending deletion. See [backend operations](backend-operations.md).

- Product release layout: `desktop/`, `web/`, `phone/` (Flutter), `plugin/`. Legacy paths are compatibility symlinks for existing scripts. `plugin/` owns embedded UI and backend adapter releases; standalone interfaces remain unchanged.

## Flutter Android

- Daily phone rows expose a `ReorderableDragStartListener` grip; the sliver contains visible rows only and maps reorder positions back to the stored list so hidden completed tasks remain intact. Task actions use named icon buttons, with editing and secondary actions under horizontal dots.
- Earlier rows expose a separate handle-only `Draggable`. Today provides header, empty-list and row insertion targets; edge scrolling keeps the source row alive until drop/cancel. `StickyStore.moveTask(beforeId:)` performs the full-tree date move, preserving IDs and hidden completed rows.

- `phone/` is the native phone client. `models/` preserves Task/FinishPromise/Goal/Mission JSON contracts; `state/sticky_store.dart` owns independently usable local state and `services/persistence.dart` serializes atomic app-private saves with readable backups. API credentials use Android secure storage and never enter notebook exports or sync records.
- `services/ai_service.dart` provides explicit HTTPS provider operations with real error diagnostics and strict plan validation; phone `screens/` and `widgets/` keep capture, proposals, completion review and recovery close to their task.
- Android Kotlin handles user-chosen file imports/exports through the Storage Access Framework and validated task deep-link delivery. No broad external storage permission or local desktop bridge is introduced. The native Focus painter is a mobile visual adaptation, retaining lifecycle/history behavior.
- `StickyStore.syncRecords()`, `applySyncRecord()`, per-account `syncMetadata`, and `StickyApp.accountBuilder` are the integration seam for the separate Google account/sync branch. Active timers, provider keys and device settings remain local.
- `.github/workflows/flutter-android.yml` runs format/analyze/tests and builds an ARM64 debug review APK; release signing requires a locally supplied keystore.
- Remote Shiprite handoff is not part of the phone implementation: Shiprite's companion router enforces `local_only` even behind remote bearer authentication. Its generic run API does not provide the companion defaults/receipt contract. See [7-1](history/phone.md#7-1-dear-diane-remote-companion-feasibility); no agent links or bearer tokens enter notebook/sync records.

## Linked goal plans

- `GoalItem.plan` holds bounded `{id, text}` steps. `Task.goalId` and optional `goalStepId` connect actual daily work to its goal. Plan steps have no copied dates/statuses; scheduling uses the step ID as the task ID and scans all dates to prevent duplicate scheduling.
- `GoalPlanScreen` provides manual steps, editable AI proposals and selected scheduling to Today or a chosen date. `GoalProgress` derives completion from every dated fragment of a step; all must be done. The goal's own completion remains manual. `ArchiveScreen` filters dated task statistics by goal while displaying lifetime plan progress separately.
- `StickyStore` validates the whole schedule batch before a single atomic notebook save, and checks the goal fingerprint before accepting an AI proposal. Removing a plan step retains its existing daily work and goal association. Nested additions, daily plans and moves preserve provenance; text-based history/parent matching cannot merge separate goals.
- JSON exports retain plans and links. Dart and Rust Markdown codecs place escaped `sticky-todo:goal` metadata after optional text metadata and before finish/ID markers. Pasting new tasks keeps the goal link but drops plan-step identity. Desktop task transforms and goal normalization preserve the shared fields.
- The backend advertises `goalPlanning:true` and payload schemas `[1,2]` under protocol 1. Updated clients request/write schema 2; legacy readers receive a projection, and matching legacy edits retain stored metadata. Same-revision v1 baselines recover hidden metadata before acknowledging the upgrade. Clients with linked data stop sync safely against an old service. See [account-sync.md](account-sync.md).
- An explicit Gradle `stickyReviewBuild=true` creates a separate optimized preview application ID and debug signature. `STICKY_PREVIEW=true` uses manual browser return. Default release builds still require the original production keystore; preview data is isolated from the installed production application.

## Hosted Dockit plugin

- `plugin/` is the product-owned React 19 UI package consumed by Shiprite. It has an independent lockfile, strict TypeScript/Vitest checks, an external-SDK production build, package audit and generated-module render smoke. The standalone React 18/Tauri and Flutter trees retain their own builds and storage paths.
- The initial source was recovered from the checksum-verified UI 0.1.6 archive and backend 0.1.4 wheel already shipped by Diane; the recorded producer commits were unavailable on GitHub. `plugin/RECOVERY.json` records that historical baseline. UI 0.1.8 adds result recovery; candidate UI 0.1.9 and backend 0.1.5 add contextual proposals, visible workflow progress and the bounded context adapter.
- `plugin/src/TaskDianeAction.tsx` flushes canonical task saves before enabling execution. Identity is account/task scoped, so record revision refreshes preserve the open review input; pending or failed saves disable mutation and expose local Retry. Ordinary task/step editing keeps its existing handlers.
- `TaskExecution.tsx` owns one compact state-dependent Run/Open/Review row over the existing host APIs. Preparation is quiet, revision/account checked and separate from dispatch. Manual project selection takes precedence over late preparation. Task/account changes fence late reads and actions; in-flight mutation locks prevent duplicate clicks. Status polling coalesces focus/visibility events and pauses when the pane is inactive or the document hidden.
- `taskExecutionState.ts` retains account/task-scoped project corrections and dispatch request identities locally, including interrupted retry identity. Workflow/session truth comes from the host. Existing inline history contains at most five prior attempts on the current workflow; only validated session/dispatch references become read-only Open links. The current host does not expose a complete historical workflow listing or shared task-to-project binding.
- Review pins the displayed result version until the user chooses Review latest. Accept & complete, Request changes and Discard result send that exact version; requested-change drafts survive task revision refreshes. The optional host `review_conflict` explains changed task/step scope and blocks acceptance/revision, including an open feedback form. Discard result is exposed only with the host `can_discard_result: true` capability and sends review `stop`; the paired host ends only the workflow and preserves the task. Older hosts show an update explanation. Stop run calls the active execution-stop endpoint. Failed/stopped workflows show Run again in the primary row for unfinished tasks. Ordinary completion, runtime approvals and Git integration remain separate responsibilities.
- `plugin/src/briefModel.ts` owns the shared `finish.brief` contract (normalize, keep unknown keys, ready-check order, fill-empty drafts with Undo); `TaskBrief.tsx` renders it inside `TaskFinish` for the opened task only and runs one draft per task. The context is provided only when the backend reports `briefs`, so an older Shiprite shows no brief and no brief ready items. `styles/task-brief.css` puts the finish fields on one label/value grid. `plugin/dev/preview` is an unpackaged visual harness: the real `TodoPort` over an in-memory compat service.
- `plugin/src/paneLayout.css` owns shared page/disclosure alignment, while `styles/task-execution.css` keeps selected-task controls compact. Shiprite supplies palette and toolbar-height tokens. The package exposes no branch/worktree, diff/checks or Merge capability.

## Standalone Shiprite Handoff

- `connectDiane` is a native-persisted, default-off handoff preference. The provider mounts only when enabled; disabling retains stored receipts and hides controls. Settings identifies local Shiprite and its selected project/folder. File-backed credential preference is separate.

- Standalone operation is invariant: core task/UI/storage paths do not await Shiprite readiness. Missing credentials affect only the AI operation that needs them. Response validation and receipt parsing contain malformed integration data; failed parsing preserves the original localStorage value and suspends integration polling.

- `web/src/diane.ts` defines the companion protocol; `web/src/components/DianeAction.tsx` owns one app-level receipt store, polling, icon controls and portalled details. WebView-local receipts retain immutable request UUIDs keyed by knowledge-base/date/task identity before network writes.
- `src-tauri/src/diane.rs` exposes projects/dispatch/status/stop/open and the narrow account-scoped Dockit preparation routes through fixed loopback endpoints, with no arbitrary URLs, redirects or credentials. Only `prepare` allows 390 seconds for staged inference; connection, record and receipt reads retain a 20-second bound. `dianePreparation.ts` stores preparation identity before sending and retrieves the same receipt after an uncertain result.
- `dianeWorkspace.ts` conservatively suggests a unique known name/path from task context. The native directory chooser registers an explicit folder through local-only POST /api/sticky-todo/projects; canonical selected_project_id handles symlinks. Registration never executes work.
- Shiprite owns durable sessions, project roots, execution profiles and runtime state; the companion API and desktop open route are required. The task handoff transfers no credentials. Separately, the optional native credential fallback below can read matching Shiprite file-backed keys without requiring its process.
- Debug-only `STICKY_TODO_DEV_DATA_DIR` bypasses legacy settings and forces task/state storage below an absolute test root. Pair with `src-tauri/tauri.diane-dev.conf.json` to isolate WebView storage too.

## Tech Stack

- [ ] Languages: TypeScript/TSX for the frontend, Rust for the Tauri native layer, Markdown for task storage.
- [ ] Frameworks: React 18, Vite 6, Tauri 2, Three.js, date-fns, react-day-picker.
- [ ] Build and test tools: TypeScript, Vite, Tauri, `npm test` for 31 Node regression suites, and isolated Playwright browser fixtures for full-shell interactions.
- [ ] Runtime or deployment targets: desktop app for macOS, Windows, and Linux.

## Repository Layout

See [folder guide](folder-guide.md) for hidden directories, script purposes and safe cleanup boundaries. Local `.worktrees/` checkouts are ignored but must be managed through Git.

- [ ] `web/src/`: React application shell, task UI components, hooks, API bridge, and global sticky-note styling.
- [ ] `desktop/src-tauri/` (`src-tauri/` compatibility alias): Rust commands, config, markdown/file-sync logic, tray/window behavior, and native app packaging.
- [ ] `plugin/`: separately packaged Dockit UI and compatibility backend for Shiprite; see the hosted plugin architecture above.
- [ ] `docs/`: project tracking. `plans/` holds open plans, `history/` finished plans by topic, `reviews/` cited evidence.
- [ ] `content/`: markdown-backed task data under `content/to-do/`.
- [ ] `tests/`: `unit/` (Node and Python), `browser/` (Playwright checks and their pages), `fixtures/` and `helpers/`.
- [ ] `scripts/`: test runners and demo recorder, `release/`, `translations/` and `interface-review/`.
- [ ] `assets/`: `brand/` source artwork and `demo/` README recordings. `dist/` holds the built frontend.
- [ ] `PRODUCT.md` and `DESIGN.md`: strategic product context and the reusable visual-system contract for future frontend work.

## Task Completion And Daily Rollover

- Carry-forward uses a ref containing the latest accepted task state so async destination completion cannot replay an old list over new captures. Navigation and external reloads drain an active move. Source removal occurs after destination success and only if the moved task is unchanged; conflicting local edits remain available. Native moved-step insertion reopens closed parents for new unfinished work.
- `useGoals` preserves malformed saved data in a separate WebView recovery key before replacing it, retains valid items from partially invalid arrays, and reports recovery/write errors in Goals. If storage cannot be read, it is not assumed empty or overwritten.
- `api.onFileChanged` disposes registrations that resolve after cleanup and suppresses callbacks for disposed date views.

- `web/src/taskRollover.ts` completes task trees and projects unfinished archived roots into Today with composite UI IDs and original date/ID metadata. Markdown remains authoritative; no daily copies or migration are created.
- `useTasks` renders the selected date first, then loads earlier sections in the background only for Today, preserving edits during the scan. Reads time out after eight seconds; archive retries share a pending native request. Saves merge visible carried rows into their original sections while preserving hidden completed tasks; today-only rows remain in the selected date. Saves are serialized and flushed before reload, and stale load results are discarded. `load({ quiet: true })` reloads the day already shown without the loading state, so rows stay mounted; native file events debounce into one quiet reload. A sync pull uses `history: 'background'`, which resolves once today is loaded and scans earlier days behind it. Only days with carried rows are kept for saving. The phone row's double tap is timed by hand (`tapTitle`) so single taps are never held. `useTasks.moving` hides rows being carried forward until the move settles. Step suggestions are tracked per task in `App` (`breakdowns`) and add a structure Undo. `GoalsSidebar` deletes with an Undo receipt: with `onRestoreGoal` (web/Mac) the delete is saved at once; without it (plugin) it is held until the receipt or page closes. The plugin's `useGoals` keeps an ordered queue of pending writes (`pending-goal-write` now stores an array; a single saved object from earlier versions is read as a queue of one). `useCloudSync` answers an unchanged notebook and cloud with one conditional request and no local history read, with a full pass after 20 quick checks. `readTaskArchive` keeps the last result per folder for instant history pages. On Mac, `llm::chat_completion_with` streams OpenAI-compatible and Anthropic replies and `llm_breakdown` with a `streamId` emits `llm-stream` events (`{id, text}`); `api.llmBreakdown(data, onSteps)` listens and reads finished steps with `partialSteps` (`aiStream.ts`). `llm_schedule` streams the same way; `api.llmSchedule(data, onBlocks)` reads finished blocks with `partialObjects` for the plan preview. The signed-in shared agent still answers whole. On the phone, `AiService` streams OpenAI-compatible and Anthropic replies (server-sent events) when a caller passes `onText`; `partialSteps` reads finished step texts from the partial JSON, and `StickyStore.breakdownDrafts` holds them for the row until `suggestSteps` adds the final steps.
- Native range extraction accepts optional `skipUnavailable` and reports `unavailableFiles`; optional `canonicalDates` retains only the first date section from the file selected by calendar navigation (newest existing week on/before the date, or earliest existing week). Unreadable owners do not revive stale copies from other files. Default agent/CLI extraction remains raw and strict. The UI surfaces a retry notice while showing readable tasks.
- TaskList uses one flat horizontal disclosure bar, with ordinary TaskItem rows at identical indentation. It initially renders 40 carried roots and offers Show more in batches of 40. Reordering stays within each original date, with an explicit earlier-root-to-Today drop across the disclosure boundary; Shiprite receipt keys retain the original date and task ID.
- The calendar follows midnight/resume when viewing Today, preserving an explicitly browsed historical/future date.

## Ready Shell Modules

- [ ] `web/src/hooks/useCalendar.ts`: keeps selected-date navigation separate from a live local-today key; refreshes at local midnight, within one minute of clock changes while timers run, and on focus/visibility/page restoration, with effect cleanup and automatic advance when the selected date was Today.

- [ ] `web/src/App.tsx`: coordinates the 760px compact breakpoint, named compact Goals/Focus entries, active-session timer, overlay-panel dismissal, persistent top composer, optional setup, save/Undo feedback, plan preview and task-context handoff for album recommendations. The provider selector appears only in wide layouts.
- [ ] `web/src/components/AlbumRecommendations.tsx`: presents the configured AI provider's four-album work soundtrack in a dismissible paper-toned sheet above the action bar, with paging through earlier batches, loading, regenerate, Escape, and compact-layout states.
- [ ] `web/src/components/WindowResizeHandles.tsx`: maps generous edge/corner pointer zones to Tauri native resize dragging for the frameless window.
- [ ] `web/src/components/AddTask.tsx` and `web/src/components/TaskList.tsx`: keep task capture at the top, expose hierarchy-aware copy and task/subtask Focus handoff, provide a date-aware empty state, collapse Earlier tasks with a persisted preference, and scope drag-reordering to top-level tasks within a source date or subtasks within one parent.
- [ ] `web/src/taskTransfer.ts` and `web/src/clipboard.ts`: generate local execution-agent prompts and write them through the official Tauri clipboard plugin; ordinary text copy/paste stays with the native focused-field behavior.
- [ ] `web/src/taskCarryForward.ts`: resolves the local-date destination and user-facing action label for past, current, and future task dates.
- [ ] `web/src/llmProviders.ts`: centralizes provider labels, presets, configured-state checks, and safe switching between API-backed profiles and the keyless local Codex profile.
- [ ] `web/src/hooks/useTasks.ts` and `web/src/components/TaskItem.tsx`: expose selected-row Focus / Add step / Suggest steps with AI / Move / Delete actions, visible manual step entry, collapsible step groups, destination-aware carry-forward, parent-preserving moves, and Markdown-persisted pointer/keyboard reordering. Pointer-driven selection changes settle after the click to avoid moving its target; keyboard selection remains immediate. TaskList uses captured pointer gestures with a movement threshold and scoped row geometry.
- [ ] `web/src/hooks/useDialogFocus.ts`: contains Tab/Shift+Tab in the topmost dialog, respects editor Escape/IME handling, and restores the opener or a stable caller-supplied fallback. Settings, day planning and Focus share it.
- [ ] `web/src/styles/*-refinements.css`, `task-interactions.css`, `settings-navigation.css` and `day-planning.css`: scoped refinements over the established sticky-note theme; shell overrides load after the base stylesheet.
- [ ] `src-tauri/src/commands.rs` and `src-tauri/src/file_sync.rs`: persist task changes and merge individually carried subtasks under a normalized matching parent in the destination date section.
- [ ] `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and `src-tauri/capabilities/default.json`: define the `todo-sticky` default desktop target and bundle name, the `460x640` default, the `340x440` minimum, and native resize-drag permission so the sibling task API CLI cannot become the bundled executable.
- [ ] `src-tauri/src/lib.rs`: positions a fresh window at the top-right of the current monitor work area, reveals it once after `frontend_ready` (or the bounded native fallback), preserves later user placement, and installs native macOS Copy/Paste menu responders for focused editable text.

## Star Focus Modules

- [ ] `web/src/App.tsx`: page selection, keyboard return, persistent bottom navigation and restoring Focus once for recovered sessions.
- [ ] `web/src/hooks/useStarFocus.ts`: Star Focus state, pause/resume lifecycle, reload-safe active sessions, configurable local archive-retention presets, dev-only mission time-scale simulation, mission numbering, migration from legacy localStorage, and native-backed persistence saves.
- [ ] `web/src/starFocusJourney.ts`: deterministic Earth/Moon/Venus/Mars/Saturn route projection derived from retained mission orbit indexes without adding persisted state.
- [ ] `web/src/components/MissionControlSidebar.tsx`: legacy sidebar implementation. The current shell uses the Focus page instead.
- [ ] `web/src/components/TrackingStationOverlay.tsx`: full-width FocusPage with a task picker, timer controls, interactive 3D map, route progress, travel log, archive limits and SVG fallback.
- [ ] `web/src/components/StarFocusOrbitalMap.tsx`: lighter SVG/CSS orbital-scene renderer retained for Mission Control and as the Tracking Station fallback, with projected celestial bodies, fine-grained surface textures and microtextures, scene-aware lighting, restrained body motion, moon/ring detail, layered atmosphere shells and scattering, phase-responsive material tuning, locked weather-layer motion, stronger spherical limb falloff, live trajectory, archive markers, telemetry HUD readouts, and local orbit-camera zoom/tilt controls.
- [ ] `web/src/components/StarFocusOrbitalMap3D.tsx`: true WebGL/Three.js orbital scene for Tracking Station with real meshes, camera orbit controls, layered procedural surface/bump/roughness materials, shader-driven front atmosphere haze, Earth/Venus cloud-shadow coupling beneath shader-driven cloud shells, alpha-aware solar shadow interaction for cloud shells and rings, color-separated atmosphere scattering, shadow-enabled lighting, richer sun flare and solar scatter structure, inner-body phase rims, Earth dark-side lights, Earth ocean glint, Earth-Moon eclipse/transit cues, Moon Earthshine, Saturn ring-shadow detail, Saturn ring scattering, textured rings, layered starfield depth, nebula veils and dust-haze background depth, archive markers, and a live mission craft path.
- [ ] `web/src/components/TaskList.tsx` and `web/src/components/TaskItem.tsx`: explicit task-to-Mission-Control handoff plus active-session selection locking.
- [ ] `web/src/components/DevToolsPanel.tsx`: development-only debug tray for seeding tasks, reloading task state, clearing the current day, and changing Star Focus mission speed during local testing.
- [ ] `web/src/api.ts`: Tauri bridge for Star Focus load/save, task operations, and structured LLM requests including task-aware album recommendations.
- [ ] `web/src/components/SettingsPanel.tsx` and `src-tauri/src/llm.rs`: AI provider settings and native LLM calls for task breakdown, scheduling, and task-aware album recommendations. API adapters include Moonshot Kimi, OpenRouter, OpenAI, Anthropic, Gemini, and custom OpenAI-compatible endpoints; the Codex adapter instead launches the locally authenticated CLI with provider-specific executable/model controls.
- [ ] `src-tauri/src/config.rs` and `src-tauri/src/commands.rs`: native app-data persistence for Star Focus state plus general settings, including archive-cap sanitization, backward-compatible per-provider AI profiles, and macOS account-home resolution that keeps task/config roots independent of launcher-provided environment overrides.
- [ ] `src-tauri/src/task_api.rs` and `src-tauri/src/bin/sticky-todo-api.rs`: shared Markdown-backed task extraction and CRUD, stable task IDs, optimistic revision checks, Tauri command reuse, and the cross-session JSON CLI.

## Conventions

- Keep tracking docs in `docs/`
- Keep plans in `docs/plans/` with hierarchical numbering
- Keep changelog entries in descending order
- Record failed approaches in `docs/bugs.md`
- Update `README.md` when setup or user-facing behavior changes
- Keep the sticky todo workflow primary; Star Focus should layer onto it rather than replace it.
- Lock product/design decisions in plan docs before implementing major UI concepts like the starmap sidebar or cinematic mission sequences.
- Gate local debug affordances behind `import.meta.env.DEV` so they do not leak into production UX.
- Start Star Focus with a frontend-only integration slice before adding Rust commands or markdown schema changes.
- Keep task content as the existing markdown-backed source of truth even as Star Focus mission/session state moves into native local persistence.
- Keep agent task automation behind the shared native task API; use extract-before-mutate revisions and persistent Markdown ID comments instead of UI automation or a second task store.
- Keep Star Focus mission history native-local only; do not sync mission/session rewards into the markdown task files.
- Keep the sidebar and fallback path lightweight, but Tracking Station can now use an on-demand true 3D/WebGL renderer where the realism gain is worth the heavier runtime.
- Keep Star Focus copy terse; prefer labels, metrics, and direct actions over explanatory paragraphs.
- Prefer one strong Star Focus readout over duplicated secondary labels when the context is already obvious.
- Keep wide Mission Control as a quick-control entry surface; compact windows use the named Focus action and keep an active timer visible in the footer.
- Default side tools to collapsed. Compact collapsed rails take no width; wide windows retain their rail entries.
- In compact window widths, expanding one side rail should collapse the other and overlay the center instead of crushing the task column.
- Keep task capture immediately below the date header; secondary actions such as AI day planning stay in the lower action bar.
- Keep date navigation on a fixed three-column frame: equal-width arrow columns flank a flexible center slot, and decorative calendar affordances must not offset the date label's visual center.
- Keep frameless resizing discoverable through generous edge/corner hit zones and a visible bottom-right grip.
- Keep the macOS frameless window opaque with an explicit sticky-paper window/WebView background; transparent Tauri windows require private macOS APIs and can fail at the compositor even after WebKit reports a successful paint.
- Position and show the app only once after frontend shell readiness or its bounded fallback; do not snap it back after the user moves it and later toggles visibility.
- On macOS, resolve default task and bundle app-data roots from the signed-in account record; do not let an inherited `HOME` create a parallel empty store.
- Run startup archive reads on Tauri's blocking worker pool so File Provider hydration cannot freeze native window painting; keep task creation disabled while the initial archive load is pending.
- On macOS, reject `SF_DATALESS` task archives before every content read or read-before-write operation; surface cloud availability separately from an empty task list and require an explicit retry after Finder/Dropbox materializes the file.
- Single-click selects a task; double-click or Enter on its title edits. Enter/blur commits, Escape cancels, and composing Enter never submits an IME draft.
- Keep Focus, Add step, Suggest steps with AI and Move directly available as selected-task icons with hover titles and accessible names, followed by Delete. There is no More menu.
- Treat task-array order as the reorder source of truth: top-level moves carry their subtask group, while subtask moves stay inside the current parent and exclude read-only other-date steps.
- Treat the task arrow as carry-forward: past dates catch up directly to local today, today moves to tomorrow, and future dates move to their following day.
- Preserve hierarchy when carrying one subtask: create its parent on the destination date when absent, then merge later sibling moves into that same parent without duplicate steps.
- Keep general copy/paste on the platform-standard focused-field path with no dedicated task-row or composer controls.
- Keep agent-prompt export local and deterministic; copying a prompt must not invoke the configured AI provider.
- Keep the first archive-retention control pass inside Tracking Station with a small preset range instead of adding another global settings surface.
- Keep Star Focus map upgrades grounded in mission telemetry and accumulated-orbit feedback instead of drifting into descriptive filler or a separate vehicle-construction mechanic.
- Keep the first true 3D/WebGL rollout overlay-first: Tracking Station can own the heavier renderer while Mission Control keeps the lighter projected camera model.
- Keep Star Focus solar-system visuals compressed and readable; the scene should suggest astronomy without becoming a literal-to-scale simulator.
- Keep the Mission Control sidebar visually lighter than Tracking Station; the shared scene can scale density by surface instead of rendering everything everywhere.
- Keep explicit map chrome overlay-first: Tracking Station can own the camera HUD and controls while the sidebar map stays mostly atmospheric.
- Prefer realism gains from better materials, lighting, and atmosphere before adding more scene objects or UI chrome.
- Prefer cinematic polish from framing, contrast, and surface detail before expanding the Star Focus control surface or reintroducing helper copy.
- Prefer higher-fidelity planet reads from layered materials, terminators, and ring/moon treatment before considering heavier rendering technology.
- Keep any planetary motion restrained and ambient so it supports realism and inspection instead of making the orbital scene feel gamey.
- Keep planetary lighting cues tied to the projected scene geometry so highlight, rim, and night-side shading move coherently with the sun/camera relationship.
- Prefer local depth gains from atmospheric falloff and ring structure before expanding the scene scope or jumping to heavier rendering systems.
- Let mission phase shift the shared scene through material balance, atmosphere, and motion pacing before adding new UI chrome or narration.
- Keep atmospheric/weather motion visually attached to the planet disc; subtle shimmer is fine, but detached layer sliding breaks the realism immediately.
- Let close-up planet detail fade and compress toward the limb so the bodies read as spheres, not flat decals with full edge contrast.
- Keep the smallest planetary linework and microtextures quieter in Mission Control than in Tracking Station so detail improves inspection without making the sidebar busy.
- Keep Star Focus debug controls dev-only, non-persistent, and compact enough to stay in the bottom debug tray instead of expanding the production settings/UI surface.
- Treat completed focus sessions as Solar Route legs, but derive the route from existing mission orbit indexes so destination UI does not create another persistence source of truth.
- At compact widths, show the task, timer, and primary focus action before the orbital scene; on wider surfaces, pair one dominant map with one focused control column.
- Keep Moonshot Kimi as the default AI provider preset unless product direction changes; existing saved settings remain user-controlled and should not be silently overwritten by defaults.
- Route OpenRouter through the existing OpenAI-compatible adapter at `https://openrouter.ai/api/v1`; keep model slugs user-editable and add provider-specific behavior by provider or canonical base URL so legacy custom settings continue to work.
- Keep each AI provider's API base, key, and model in its own local profile; quick switching may activate configured profiles directly, while unconfigured providers must open Settings before activation.
- Treat Codex as a local execution provider, not an OpenAI-compatible endpoint: reuse `codex login`, never request or copy its credential, and keep the executable path in the existing provider profile's endpoint slot for backward-compatible settings persistence.
- Isolate every Codex generation in a new empty temporary directory with an ephemeral session, ignored user configuration and execution rules, a read-only sandbox, approval policy `never`, closed stdin, no web-search flag, and a hard timeout; delete the temporary directory after completion.
- Album selection infers attention and atmosphere needs from tasks, then selects by audible musical qualities; explanations and mood labels avoid task-word matching.
- Keep album recommendations task-adjacent: send only the visible date's task text, status, and current-day steps plus the albums already suggested, and page through earlier batches in the same panel. The history (60 batches) stays on the device and does not sync: `localStorage` per notebook folder on web and Mac, per account in the plugin, and `album-history.json` beside the phone notebook.
- Keep Cargo `default-run` and Tauri `mainBinaryName` pinned to `todo-sticky`; this package also produces `sticky-todo-api`, and the desktop bundler must never infer or rename the CLI as the application executable.

## Star Focus V1 Integration

- Product shell: left goals sidebar, center sticky todo list, right Star Focus Mission Control.
- Mission Control should support empty, task-selected, active-session, and mission-complete states.
- Completed focus sessions can update persistent Star Focus mission history without automatically mutating task completion state.
- The first implementation slice is [1-1-star-focus-mission-control-shell](history/star-focus-and-music.md#1-1-star-focus-implementation-history).
- Active sessions support pause/resume, survive reloads, and now persist through a native app-data file with migration from the earlier browser-local store.
- Tracking Station is now available as an in-window overlay for a larger starmap, deeper mission archive, and mirrored session controls without leaving the sticky-note app shell.
- Restored active sessions auto-open Tracking Station once when the right rail is collapsed, while mission completion remains user-invoked.
- Star Focus mission history remains native-local only; completed missions do not sync into the markdown-backed task/project files.
- Star Focus now uses a configurable local archive cap with `6`, `12`, and `24` mission presets, a simple `Recent` vs `Full` archive view, and native-side sanitization of unsupported values.
- Star Focus copy now stays intentionally terse across Mission Control and Tracking Station so the surfaces read as controls first, explanation second.
- The latest polish pass further reduces Star Focus to labels, metrics, and direct actions instead of descriptive helper text.
- The latest hierarchy pass removes duplicate secondary labels and keeps the Star Focus surfaces visually quieter without changing the overall layout model.
- The latest orbital-map pass replaces the placeholder-looking ring/dot scene with a shared telemetry-style map that shows live trajectory, labeled archive markers, and a more instrument-like mission display.
- The latest camera-control pass lets users drag, zoom, and tilt the shared orbital map above or below while keeping the implementation in SVG/CSS rather than moving to a full 3D renderer.
- The latest solar-system pass adds distinct planets, a moon, an asteroid belt, and a ringed outer body so the map feels closer to a real astronomical scene while still serving the mission UI.
- The latest declutter pass reduces simultaneous labels, bodies, and guide intensity so the map stays atmospheric without feeling visually crowded.
- The latest sidebar-simplification pass removes the sidebar map HUD and control dock so Tracking Station remains the richer orbital surface.
- The latest materials pass improves planet rendering and deep-space atmosphere so the orbital scene feels more premium without expanding the control surface.
- The latest cinematic polish pass adds stronger atmospheric framing and richer body textures so Tracking Station feels more like a premium mission-display surface without adding more chrome.
- The latest projected-3D pass replaces the old flat tilted layout with depth-sorted orbital rendering and orbit-camera interaction while staying inside SVG/CSS instead of switching to WebGL.
- The latest planet-detail pass adds finer-grained surface layers, stronger light/shadow cues, richer moon treatment, and more refined Saturn rings so the projected scene holds up better under close inspection.
- The latest motion-and-atmosphere pass adds subtle body rotation, drifting weather/band motion, outer planet shells, and clearer ring shadowing so the planets feel less static.
- The latest lighting-and-occlusion pass makes surface gradients, highlight placement, night-side shading, and Saturn ring overlap follow the actual projected scene geometry more closely.
- The latest ring-and-scattering pass adds more granular Saturn ring breakup and stronger layered atmosphere falloff so local depth reads better when you zoom in.
- The latest disc-microtexture pass adds finer currents, swirls, dune traces, crater ridges, and gas-giant micro-bands so the planets keep character under close inspection without expanding the scene chrome.
- The latest phase-responsive material pass lets ignition, ascent, heating, staging, orbit, and idle states steer atmosphere strength, rim/gloss balance, ring intensity, and subtle ambient motion pacing in the shared orbital scene.
- The latest weather-layer lock pass reduces cloud/band translation and reshapes the shared drift animation so close-up planetary weather reads as attached atmosphere instead of a drifting decal.
- The latest spherical-falloff pass removes the last weather slip, darkens detail toward the limb, and lowers cloud/band contrast so the projected bodies feel less like painted discs.
- The latest true-3D Tracking Station pass adds a lazy-loaded Three.js orbital scene in the overlay while preserving the lighter SVG map in the sidebar and as fallback.
- The latest 3D material-realism pass deepens the overlay renderer with layered body materials, separate cloud and atmosphere shells, textured Saturn rings, and cleaner phase-tuned scene behavior.
- The latest 3D atmosphere-and-shadow pass replaces the flat outer glow with fresnel-style atmosphere shells, enables local shadow cues, and makes Saturn's ring brightness and occlusion react more like a lit 3D object.
- The latest 3D solar-lighting-and-depth pass biases atmosphere and ring glow more directly to the sun angle and replaces the single flat star cloud with layered background depth.
- The latest 3D occultation-and-night-detail pass adds restrained Earth dark-side lights and a dedicated Saturn ring-shadow layer so the planets gain more local realism without adding more UI chrome.
- The latest 3D reflected-light pass adds Earth ocean glint and a subtle Moon Earthshine fill so the Earth-Moon pair feels more optically connected to the scene lighting.
- The latest 3D eclipse-and-transit pass adds a moon-shadow cue on Earth and lunar-eclipse shading on the Moon so the Earth-Moon pair responds more like interacting bodies.
- The latest 3D phase-rim pass adds restrained crescent/rim overlays to Venus, the inner bodies, and the Moon so phase separation reads more clearly under inspection.
- The latest 3D scattering pass separates atmosphere day/terminator/night color and makes Saturn's glow respond more like a thin scattering ring instead of a constant additive band.
- The latest 3D cloud-shadow pass projects the Earth and Venus cloud masks back onto the lit surface so the visible cloud shells feel more physically tied to the body lighting.
- The latest 3D cloud-shell scattering pass gives the Earth and Venus cloud layers their own darker night-side response, warmer/cooler terminator lift, and restrained silver-lining behavior.
- The latest 3D atmosphere-shell depth pass replaces the flat front atmosphere overlay with a shader-driven haze shell so day, twilight, night, and limb behavior read more like a volumetric atmosphere.
- The latest 3D background-depth pass adds layered nebula sprites and broad dust veils behind and through the system plane so the scene feels more embedded in space instead of floating in empty black.
- The latest 3D solar-scatter pass gives the sun a more structured flare read and adds a restrained illuminated scatter band through the inner system so the star feels more like a live light source.
- The latest 3D shadow-interaction pass gives cloud shells and Saturn's rings masked shadow materials and tightens the main solar shadow-map settings so thin transparent geometry participates more believably in local shadowing.
- The latest Solar Route layout pass reframes Tracking Station as Focus Mode, advances completed sessions through an Earth/Moon/Venus/Mars/Saturn loop, and puts task/timer controls ahead of the map on compact windows.
- Local development now has a dev-only debug tray for seeding tasks, clearing the current day, reloading task state, and slowing/fast-forwarding the Star Focus mission track.
- The latest data-home recovery pass keeps macOS task and app-state paths anchored to the signed-in account even when an installer or launcher overrides `HOME`.
- Task handoff keeps deterministic local execution-prompt export, while ordinary clipboard use follows native Command-C and Command-V behavior without visible controls.
- The latest ready-shell utility adds task-aware album recommendations through the existing configured AI provider while keeping results visually attached to the action bar.

## Quality Checks

- [ ] Frontend verification: `npx tsc --noEmit`, `npm test`, `npm run build:frontend`.
- [ ] Browser interaction checks: every `tests/browser/check-*.cjs`, run by `npm run test:browser` against the Vite dev server and by the `Browser checks` workflow. The shared fixture (`tests/helpers/browser-fixture.cjs`) mocks the Tauri bridge with synthetic data, serves `tests/browser/*.html` harness pages through `openHarness`, and supports `TODO_TEST_URL`, `PLAYWRIGHT_MODULE`, `CHROME_EXECUTABLE`, optional browser arguments/library/font paths, optional `TODO_TEST_OUTPUT`, and `launch({ webgl: true })` for the 3D Focus map.
- [ ] Default local app run command: `npm run dev`
- [ ] Native verification when touching Rust: `cargo check --manifest-path src-tauri/Cargo.toml` and `cargo test --manifest-path src-tauri/Cargo.toml` where platform libraries/toolchain are installed.
- [ ] Release workflow runs TypeScript and the same `npm test` suite before packaging. Browser fixtures do not establish native drag, physical IME, GPU or installed-app acceptance.

## Recoverable Edits And Day Planning

- `web/src/aiErrors.ts` preserves native string and JavaScript error messages at the planning boundary. Provider adapters collect final text blocks, reject empty/truncated output, and use bounded HTTP timeouts. Connection tests use the form draft; actual requests use saved settings. Tests with edited settings explicitly prompt Save.

- `useTasks` retains the latest pending snapshot on write failure, exposes persistent `saveError` / `saving` / `retrySave`, and drains writes before reload, date navigation, settings-store changes and updates. A failed older write cannot prevent a newer snapshot from being attempted. Writes use the successfully loaded date, not a newly requested date that failed to load.
- A synchronous selected-day loading guard rejects plan application, Undo and delayed AI breakdown during a replacement read. The guard ends before background archive discovery, preserving capture while history loads. Breakdown results additionally require the original open target's fingerprint and date; unrelated task edits do not invalidate them.
- Carried archive templates retain original positions, including hidden completed roots; a separate saved-content map suppresses unchanged writes. This permits deletion Undo after persistence without losing the original hierarchy, metadata, source date or order.
- `web/src/taskHistory.ts` owns one-level deletion and plan Undo. It reverses the affected change while preserving later unrelated edits. Restoring an unfinished deleted step reopens a closed parent. Plan Undo retains subsequently completed, stopped or edited generated blocks. Undo expires on another undoable action, dismissal, successful reload, moving work or changing the task store; it is not a persistent cross-session history.
- `web/src/taskPlanning.ts` validates provider output before mutation: known open task IDs, explicit time bounds, chronological blocks, selected machines and non-overlap per assignee. `ScheduleView` captures date, task fingerprint, time window and machine choices. Generation is a preview; Apply / Discard are explicit, and changed context invalidates the proposal.
- New generated steps use `plan_<date>_<batch>_<sequence>_h<text-hash>` IDs in existing Markdown ID comments. Replanning replaces only unchanged todo suggestions with a matching original-text hash for that planning date; edited/started, legacy, manual, completed/stopped and other-date steps remain. Applying a plan records a targeted Undo.
- Native `llm_schedule` accepts optional date/window/machine context for older callers, while the current frontend always sends it explicitly. No occupation, hardware inventory or work hours are invented. See `llm-api-guide.md` for the request/response contract.
- Focus keeps session controls usable after construction, shader or WebGL context errors through projected SVG fallback and an explicit retry. Renderer resources/listeners/frames are cleaned up on exit; reduced motion redraws on relevant changes instead of continuously when idle. Finishing a focus session does not complete the task outcome.

## In-App Updates

- `web/src/appUpdates.ts` owns the check/download/install/restart lifecycle and native resource cleanup. `web/src/hooks/useAppUpdates.ts` keeps it alive across Settings openings and schedules native-only startup/15-minute checks plus throttled focus, visibility, and online catch-up. The controller prevents overlapping checks, preserves available update resources, and suppresses background errors.
- `web/src/components/AppUpdates.tsx` adds manual update controls and an action dot inside Settings; the main Settings button shares the same available/installed attention state. Unsaved settings and active focus sessions block installation; busy updates lock the Settings form.
- `useTasks.flushPendingSave()` drains queued task edits, and `waitForPendingWrites()` in `web/src/api.ts` waits for native writes before installation or restart.
- Official Tauri updater/process plugins verify signed packages from the public GitHub release `latest.json`. The app carries the public key only; the private key lives outside the repo and in an approved Actions secret.
- Tagged releases build platform artifacts independently, then `scripts/release/prepare-update-release.cjs` creates one complete manifest. `scripts/release/validate-release-assets.cjs` checks uploaded names while the release is a draft (temporary URLs), and exact public URLs after publication. Upload names are normalized before manifest generation; publication follows `scripts/release/validate-update-manifest.cjs` checks and exact URL matching against GitHub’s uploaded assets. Universal macOS archives serve both Mac architectures.

## Linked Shiprite credentials

- `src-tauri/src/diane_credentials.rs` reads `~/.dan/linked-credentials.json` (absolute saved-key/.env paths only), or the existing `~/.dan/graphs_dir` marker for older Shiprite installs. No writes or Keychain APIs. Reads are bounded and re-evaluated per request.
- `preferDianeCredentials` defaults to true in existing/new settings; only matching standard provider endpoints may use Shiprite keys. Dockit’s stored keys remain the fallback. Keys never enter the new status command; it returns only availability. Process-only Shiprite environment credentials are not shared.
- `dotenvy` parses file-backed credentials without modifying Dockit’s environment. `tempfile` is test-only.

- Three.js development types track the installed 0.184 renderer; full `npx tsc --noEmit` passes after the 4-40 reliability fixes.

## Finish Promises

- Optional `finish` metadata travels with Task/AggregatedTask and is serialized as escaped JSON in `sticky-todo:finish` HTML comments before the existing stable-ID comment. No second store or migration is required for old tasks.
- `doneWhen`, `by`, `originalBy`, `deadlineChanges` and `reviewReady` describe finish criteria, date commitments, date-change history and review state. Work dates and deadlines are independent.
- `TaskFinish` provides inline controls; deadline badges refresh on focus/resume/visibility and a 30-second timer. Date differences use local calendar days.
- `useTasks` intercepts completion of promised tasks for explicit review. `stopped` serializes as `[-]`, remains distinct from done, and is excluded from automatic carry-over. Normal tasks retain existing completion behavior.
- Carry-forward accepts full task/parent snapshots to retain metadata, status, nested steps and stable IDs. Existing text-only command callers remain supported.
- AI breakdown receives the promise/deadline within task context; the system prompt requests a bounded, nonduplicated plan with closing evidence.

- Finish editor suggestions use `llm_breakdown` with optional `suggestFinish: true` and a validated `finishSuggestion` response. They require an explicit Suggest action inside an empty editor, cache per task text/component and never overwrite a draft. Use suggestion (or Tab in that empty editor only) stages the result; Enter/blur saves. Ordinary Tab navigation never writes an outcome.

- Outcome/Due use a subordinate two-column grid. Optional empty fields appear only on selection. Unchanged edits and cancelled Revise preserve review readiness; clear is explicit. Dates are staged with Save / Cancel / Clear, so abandoning a date draft adds no deadline-history entry.

- Goals uses one-line composers and flat editable rows, retaining its browser-local storage. The Routines label describes manually reset reminders; the stored `recurring` category is unchanged. Enter submission ignores IME composition; empty title edits preserve the goal.

## Initial window visibility

- `frontend_ready` is an internal no-argument launch signal after React shell commit (two animation frames, or a 120ms hidden-WebKit frame fallback). An atomic native guard positions/reveals the window once on the UI thread; repeated signals never reopen or reposition it.
- Native readiness starts a 1.5-second fallback reveal for frontend failures. This never waits for task archives, AI settings, Star Focus or Shiprite. Existing startup error/reload UI remains available.

Settings uses one navigation row (Storage, Style, AI, Integrations, Updates) and a stable viewport-bounded dialog height. Longer sections scroll internally while the header and Save/Cancel controls stay in place.

## Note Materials And Promotion

- `web/src/noteMaterial.ts` owns the validated, default-Paper `todo-sticky-note-material-v1` WebView-local preference. Settings → Style applies independently of native settings/AI services; failed local persistence is reported. `web/src/styles/note-materials.css` paints frosted and liquid surfaces within the existing opaque window, without render loops, native transparency or dependencies.
- TaskList routes earlier-root drops above the Earlier tasks divider to `useTasks.moveToToday`, with an empty-Today target, Escape cancellation, a direct Move to today action and first-in-source-date Arrow Up support. Steps retain their parent/date reorder bounds and existing move destination.
- `moveCarriedToToday` transfers full trees and finish metadata, retaining original IDs unless they collide with Today. The hook rejects unloaded/stale date contexts, clears stale Undo, and uses the existing serialized save/retry pipeline. Today saves before archive removals. A partial failure can leave both on disk until Retry; source data is never removed before the destination write succeeds. Writes remain section-based, not a cross-file transaction.
- Browser coverage: `tests/browser/check-materials-and-promotion.cjs` uses synthetic bridge data for pointer, empty target, Escape, keyboard, direct move, reload and three material choices at 340/460/1000px. Hook tests exercise partial writes/retry and metadata/ID collisions. No physical native drag acceptance is inferred from browser tests.

## Optional cloud account boundary

`backend/app.py` hosts Firebase-token-verified Cloud Run routes and transactional per-UID Firestore records. `web/src/cloudAccount.ts` owns the browser/PKCE Firebase handoff; `web/src/cloudSync.ts` holds deterministic three-way reconciliation; `useCloudSync` connects local snapshots, explicit account binding, retry metadata and conflict review. `AccountPanel` is the Settings surface. `src-tauri/src/cloud_sync.rs` applies downloaded dates only after task-content comparison and a local Markdown backup. The Android adapter uses the same schema. Existing local capture and AI never await cloud availability. Completed focus records may sync only after user opt-in; prior native-local defaults and active timers remain local. Credentials/paths are never payload fields. See [account-sync.md](account-sync.md).

## Documentation recordings

- `scripts/record-demos.cjs` drives the production frontend through disposable Playwright contexts using the synthetic test bridge. Fictional tasks and fixed AI responses stay browser-local. FFmpeg exports README GIF/MP4 assets to `assets/demo/`; temporary recordings/screenshots live in ignored `output/playwright/`. See `assets/demo/README.md` for reproduction and environment overrides.

## Account service deployment

- The personal backend runs in project `sticky-todo-20261028`, Cloud Run service `sticky-todo-sync` in `asia-southeast1`, backed by the same-region Firestore database. A dedicated billed project and `sticky-sync` runtime identity keep it separate from user-review and Drive operations.
- The public service uses application-level Firebase authentication, an owner email allowlist, direct-client-denying Firestore rules and active login-handoff expiry. `/v1/health` avoids the observed Google frontend interception of `/healthz`. Firebase Hosting also rewrites to the same service; clients use the canonical Cloud Run origin for stable account bindings. See [deployment and connection steps](account-sync.md#personal-deployment).

- The signed ARM64 release APK is delivered as `Dockit.apk` in the adjacent pipedreams folder. Original download and verification evidence remain under `output/account-sync/`.

- Android local distribution uses an ARM64 release APK (AOT, R8/resource shrinking and icon tree shaking), with the sync-service origin supplied by `SYNC_SERVER_URL`. The private persistent signing key is outside the repo; ignored `phone/android/key.properties` references it. CI debug artifacts remain review-only. See [release build instructions](../phone/README.md).

- Android screen copy prioritizes actions and current state over static explanations. `AccountScreen` renders a status region only when a message exists; signed-in identity, explicit upload scope and conflict recovery remain visible. The copy pass leaves the sync protocol and persistence unchanged.

## Native account return

- macOS registers `todo-sticky` in `src-tauri/Info.plist`; `RunEvent::Opened` accepts only the token-free `account-return` URI to show/focus the existing window. The native sign-in launcher adds `returnTo=app` to the fragment only on macOS.
- Android registers the same host on its single-task activity, with Flutter route handling disabled so returning preserves the existing Account screen and pending controller. Handoff polling waits while backgrounded.
- The browser confirms with the existing protected endpoint, then attempts native return and exposes a visible fallback link. It never accepts an arbitrary redirect destination or includes credentials in the return URI. Older clients keep manual-return instructions.

- Browser Google sign-in now completes the handoff in the original button action after the account chooser resolves, matching user-review’s immediate success callback. There is no second account-confirmation gate. A new app fragment in a reused tab reloads the page to discard stale challenge state. Login never starts on page load, and cloud sync still requires app-side opt-in.

## Sync progress and conflict workspace

- `web/src/syncProgress.ts` and `SyncProgressView` provide indeterminate preparation stages, acknowledged record counts, elapsed/waiting time and a bounded UI-frame yield; the apply overlay shares the same display. Android uses `CloudSyncProgress` and `widgets/sync_progress.dart`. Neither progress model is persisted or treated as a write acknowledgement.
- `web/src/syncConflicts.ts` owns detached, deduplicated local recovery snapshots, reviewed-version fingerprints and readable nested comparisons. `ConflictReview` provides a dedicated in-place workspace; Account keeps connection/export details secondary. Both clients persist both sides at detection and revalidate the displayed snapshot/revision before a chosen replacement. Recovery remains local; exports preserve full original records.
- The task sync schema permits legacy blank string titles already supported by Markdown; type/size/tree/status checks remain. Empty goals and non-string titles remain invalid.


## Desktop workflow additions

- `taskArchive.ts` provides recursive date/root-aware search and honest list-date summaries; `taskArchiveReader.ts` shares only in-flight canonical native archive reads with bounded waits. `ArchivePage` mounts on demand for Search/Progress, reports partial coverage, renders batches and returns to the original task/step through save-gated App navigation.
- `routines.ts` owns calendar cadence, strict schedule parsing and stable occurrence IDs (always 128 characters or fewer). Deleting today's occurrence stores it as an untouched stopped task (`skippedRoutine`), hidden from the day list, so other devices treat it as handled; the shared merge lets an untouched routine task yield to an edited or finished copy. `useRoutines` persists folder-scoped schedules in device-local WebView storage, separate from synced GoalItem records. `useTasks.ensureRoutineTask` uses the ordinary pending-save/retry path; handled markers are committed only after task persistence. Schedules generate when Today and its archive are loaded, using the device local calendar, without missed-day backfill.
- `ScheduleView` remembers device work-window/machine choices and collects optional task time budgets/unavailable periods together. Per-task `planning` data reaches the native prompt; `validateDayPlan` enforces budgets and excluded periods. New generated step IDs append `_h<original-text-hash>`; only unchanged todo suggestions without nested work/metadata are replaceable. Legacy IDs are conservatively retained.
- App's compact Account indicator uses `useCloudSync.upToDate`, tied to the acknowledged context and editor change fingerprint. Concurrent/new edits invalidate it; conflicts/errors retain precedence. Task text never implies finer per-task sync precision.
- `workflow.css` keeps secondary pages flat and bounded; minimum-window footer spacing preserves a single normal-text row and allows enlarged-text wrapping. Progress uses list-date states and retained planned focus minutes, never invented completion timestamps or actual work duration.


## Android workflow parity (2026-10-30)

- `phone/lib/models/workflow.dart` shares desktop-compatible UTF-16 plan fingerprints and routine occurrence IDs, plus recursive archive rows/search. `ArchiveScreen` provides Search and day/week Progress; `TaskReviewScreen` edits the original dated tree and expands the matching step path. Both listen to the notebook rather than keeping a second task store.
- `StickyStore` saves device-local `routineSchedules` alongside ordinary tasks in one atomic notebook snapshot. Initialization, local changes and day rollover generate only current due occurrences; Pause/Skip/Manual retain handled dates. Invalid schedules preserve their raw data and disable only scheduling. Generated tasks use existing sync; schedules remain excluded from sync records.
- Preferences retain planning window/machines. `AiService` carries optional composite-ID budgets/unavailable periods and validates every response. Replanning replaces only matching untouched todo fingerprints, including steps received from desktop; legacy, edited, started and nested work remains.
- `CloudSyncController.upToDate` compares the current sync payload against acknowledged content/owner and clears it on changes. An optional app-level indicator builder keeps account presentation outside standalone core startup. Phone Focus places controls before the route graphic and returns to the original task after finishing.
- `phone/lib/widgets/cloud_sync_button.dart` owns the phone cloud command/status control. It calls the existing manual synchronize operation directly, stays on Notes, prevents unavailable/overlapping requests and briefly displays the controller's result. Configuration and conflict details remain under Settings → Account & sync; no account navigation or implicit enablement occurs from the cloud control.


## Shared note material surface

`ink-and-paper.css` loads last and carries the shared notebook language on web and Mac: paper grain on the Paper material, the date stamp, the progress ring, ink strike, fresh-ink rows and receipts. Its motion runs only for a change the person just made and is removed by reduced motion.

`note-materials.css` defines `--note-material-surface` for Frosted/Liquid and uses it for the shell and swatches. Base and compact Goals backgrounds consume the same inherited token with their established Paper fallback. Material effects therefore remain consistent across the note, Goals and Routines without changing the saved preference, layout or native opacity.


## Paragraph task text

- `ParagraphInput` shares auto-growing, width-aware desktop textareas with bounded internal scrolling. Enter inserts newlines; explicit Add/Save or Cmd/Ctrl+Enter commits. Existing blur save and Escape cancellation remain. Paragraph task text uses preserved whitespace and quieter body weight.
- Desktop and Android Markdown codecs preserve multiline or comment-containing task text in escaped JSON `sticky-todo:text` metadata before finish/ID markers, with a first-line preview. This prevents embedded headings/checklists from becoming new dates/tasks. Existing single-line serialization is unchanged. API and sync Task shapes retain their original string `text`; all three sync validators accept multiline strings within the existing 5,000-character limit.
- Phone capture/steps use newline keyboards, six visible lines at most, and three while the keyboard is open to preserve space at enlarged text. The task editor remains scrollable.


## Deployed goal payload capability

As of 2026-11-01 the personal Cloud Run service runs `sticky-todo-sync-00012-z9w` with payload schemas 1/2 and goal planning enabled. Existing environment, IAM runtime identity and resource/scaling configuration are retained. The installed Mac build preserves the shared metadata contract; Android production +9 provides goal-plan UI and Earlier-to-Today dragging. Deployment/package evidence is in plan 13-1.


## Task control geometry

`phone/lib/widgets/task_grip.dart` owns the six-dot visual, 44px drag slot and text-scaled first-line control height, shared by daily reorder and Earlier drag. TaskTile derives action/history insets from whether a grip exists. Desktop task controls retain fixed 24px flex sizing and text has zero decorative horizontal padding/margin, keeping paragraph and short-title geometry consistent.


The compact phone correction in plan 14-1 narrows TaskGrip to 24px and TaskTile's checkbox slot to 40px, removes the root handle-row outer inset and derives its content inset as 66px. Child leading inset is 36px when the parent has a handle, preserving a 12px text indentation. Daily/Earlier share this geometry. Since 3.0.4 a step's `leadingInset` is its grip position: each level moves the grip and checkbox 20px right together, so the grip-to-checkbox gap matches the task row; a step without a grip keeps the 24px slot. Web steps do the same (grip from `padding-left: 30px`, gripless steps at 49px) and the step rule sits left of the grips. Since 3.0.5 both clients render every step level and share one tree drag: phone `widgets/tree_drag.dart` (`TreeDrag`, `TreeDragScope` for edge auto-scroll and dimming, `TreeDropTarget` on each title line) resolved by `StickyStore.dropPlace`/`placeTask`; web `taskNesting.ts` (`dropPlace`, `placeTask`, `canPlace`, id-based tree helpers) with the drag in `TaskList.tsx` and `--step-depth`/`--step-indent` in `task-interactions.css`. Since 3.0.6 a top-level phone row with a grip starts `backSwipeClearance` (12px) in, clear of Android's back-swipe edge; the Today progress row shares that inset.


## Android project scheduling

`models/project_plan.dart` validates local proposal windows and actions without extending persisted task/goal schemas. `ProjectScheduleScreen` lives under the existing goal editor, requests AiService.planProject, captures a goal-and-notebook fingerprint and permits text/date/minute edits before applying. StickyStore validates the entire batch before atomically saving goal steps plus dated tasks. Save failure exposes Retry instead of applying again. Assign to project uses the existing task menu and goal links; explicit different descendant projects are preserved. Existing linked work opens through the goal-filtered archive.


## Sync efficiency

Both clients batch equal-record acknowledgements before transfers and avoid saving unchanged metadata. Pending upload identities, successful transfer acknowledgements and conflict copies retain their original durability ordering. Desktop targeted snapshots use native date extraction and goals/focus in-memory snapshots; downloaded dates reload once per batch, including partial failures. Android's syncRecord getter serializes only the compared record. Progress counts transfers/conflicts, not equal records. Debounce is 900ms; focus completion reschedules deferred work, and empty focused capture does not count as an active draft. Backend protocol and bounded Android pages are unchanged.

Both clients poll remote history every 15 seconds while visible/foregrounded, also providing automatic failure retries. Desktop handles visibility/focus/online and coalesces overlapping work; Android's `syncInterval` is separate from the browser sign-in `pollInterval` and a background-to-foreground transition starts sync immediately. Nonempty drafts and unsafe local operations still defer sync. Mac active Focus defers incoming `focus:` history only; task/goal sync and history uploads continue, and ending Focus schedules another pass. Deferred history is not reported as fully acknowledged. Android has no closed-app/background sync worker. Polling still downloads the existing paginated history; this changes frequency, not the protocol or network cost per check.

`web/src/syncMerge.ts` and `phone/lib/services/sync_merge.dart` implement the same JSON-only three-way merge, tested with shared `tests/fixtures/sync-merge.json`. ID collections merge additions/deletions and individual fields against the acknowledged ancestor; no-ancestor absence never proves deletion. Ordering uses ancestral order plus insertion constraints with stable-ID tie breaking. Incompatible fields, edit/delete and order constraints produce individually keyed issues. Project/step identity stays atomic; newly unfinished children reopen completed parents. Invalid cross-parent tree combinations fall back to root-task issues and must pass schema validation before persistence. Combined records beyond limits require local editing.

Controllers preserve both original versions before applying a merged local record durably, then upload with the existing expected revision and persisted mutation identity. An already-matching cloud result is acknowledged without an unnecessary PUT. Conflict choices recompute the merged result and retain all independent edits; fingerprints protect stale review. Mac `ItemInspector` and Android `ConflictItems` preserve unchanged per-issue selections, invalidate changed issues and suppress background progress panels. Desktop radio/button blur never triggers editing retries. Public builds can recover a unique enabled service origin already bound to the owner/folder; defaults are persisted on successful account setup. Flutter CI falls back to the exact official 3.47.8 Git commit if its release archive is unavailable.

Canonical single-date task extraction returns only actual first-owned sections, matching the full canonical snapshot. Default agent extraction still supplies a synthetic empty date when needed for editing. Both clients treat genuine concurrent local changes as neutral deferred work: preserve the current record, schedule one prompt follow-up, then use normal periodic checks if changes continue. Native compare-before-write remains the last guard. Footer buttons explicitly disable native appearance and use one 4px rounded rectangle, retaining keyboard focus outlines.

Written-content typography uses shared regular (400) and heading/emphasis (600) roles. Task length, first line, wrapping and selection do not classify emphasis. Project text is displayed in full as regular content under a fixed page heading. Desktop CSS tokens and resolved Flutter content/emphasis styles own the defaults, including list-tile text; they preserve font-family inheritance instead of adding per-widget exceptions. Pending conflict review and read-only recovery snapshots are separate inspectors, with historical snapshot labels and no apply controls in backups.


## Mac project editor

- `ProjectPage` is an on-demand center page opened from long-term goal titles. It renders full shared GoalItem text/plan, manual edits, linked work, explicit step suggestions and multi-day proposal editing. `projectPlanning.ts` resolves inherited attribution, progress across dated fragments, constraints, fingerprints and immutable operations; `useTasks.assignProject` preserves differently assigned child branches.
- `useGoals.saveProject` validates/fingerprints a synchronous local-storage commit before updating React state. `projectStorage.ts` keeps folder-scoped `todo-sticky-project-write-v1` journals, saves goals before dates and reuses native `cloud_apply_day` comparison/backups. Retry recognizes already-applied date contents; conflicts stop remaining writes. This is recoverable sequential persistence, not an atomic transaction across Markdown and WebView stores.
- `llm_project_plan` uses the existing native provider boundary for step or multi-day suggestions. Frontend validation and a fresh archive check precede explicit Apply. Only project/range context is sent, bounded to 500 rows; proposals and minute estimates are not new persisted task fields.
- Task rows expose assignment via a compact selected-row Project control; linked badges open the project. `ArchivePage` resolves inherited project links, filters dated work and separately reports all-date plan completion, without attributing global focus totals to a project.


### Project editing and review

ProjectPage uses one draft editor for project text, unscheduled steps and actual scheduled tasks, retaining an original snapshot for stale-edit checks. Scheduled root work-date moves use destination-first `ProjectOperation` date changes and reject destination subtree ID collisions. The existing journal/compare/backups handle retries; plan templates are not duplicated. Draft navigation guards keep changed text in place until Save/Cancel, and editor focus restores after save/cancel. App retains a transient project return target when opening linked daily work; DateHeader exposes that return beside existing date controls.


## Repository maintenance

The root package.json owns desktop/web dependencies and commands. Vite and TypeScript address web/src directly; phone source/CI uses phone/. Only the src-tauri root alias and desktop package/dist aliases remain. Plugin builds use plugin/build.mjs directly. Finished plans are kept in full in `docs/history/`, one file per topic; new implementation work should extend an existing record when its scope fits.

Showcase recording uses scripts/record-demos.cjs with isolated browser fixtures. The legacy knowledge-base-writing seed-demo script has been retired. Review screenshots, UI dumps and intermediate recordings under output/ are disposable after verification; preserve notebook snapshots and delivery manifests.

- AccountPanel exposes one Sync action. A manual request first enables the existing owner-bound folder metadata if paused; a failed binding/storage check blocks synchronization. Background sync still requires enabled metadata.

## Original-app Shiprite setup
The local bridge exposes only connection, scoped task records, preparation and receipt endpoints in addition to the existing handoff operations. `dianePreparation.ts` matches canonical source IDs/date to local tasks, verifies synced text and the server execution-contract hash, and persists model request identities before sending. Universal Cell suggestions never execute work. `DianeAction` provides editable setup and direct explicit immutable session dispatch, fences late suggestions against task/user edits, and disables outbound controls on local disconnect.

Shiprite setup placement measures the rendered panel in a layout effect and observes resizing, scrolling and visual-viewport changes. The panel flips/clamps within12px edges, scrolls excess content, and keeps its action row sticky.

`dianeReceiptKey` resolves carried display IDs and legacy prefixed receipt keys within one notebook. Same-date matches take priority; unique cross-date matches survive moves. Original receipt/request keys remain immutable for status/open/retry. Ambiguous cross-date matches are not guessed.

Shiprite setup and linked-session details share one compact flex header for heading/close, with28px controls and the existing4px radius/field spacing. Heading/close remain in normal flow rather than absolute offsets.

- Product-owned paneLayout CSS consumes optional host geometry tokens with standalone fallbacks; the host does not patch the published bundle. Source review can alias this plugin into Shiprite without releasing it.

Review dismissal stores monotonic per-account and per-meeting sequence cutoffs in the review index. Source meetings and canonical tasks keep their independent lifecycle.

Android Today mounts the optional meeting widget for the active shared owner. Requests reuse CloudSyncController token refresh and account guards. Review state is independent of local task loading. Since 3.0.7 (phone) and the matching web/Mac build, `MeetingFollowups` / `MeetingMonitor` render one line only while suggestions wait and open a review sheet (phone, `showModalBottomSheet`) or side panel (web, `useDialogFocus`). Each client caches one preview per meeting/analysis to count only loaded meetings, keeps skipped indices per owner on the device (`FileMeetingSkipStore` JSON in app support; localStorage `dockit.meeting-skips.v1.<owner>`), and clears a meeting with `todo-reviews/clear {through: sequence, meeting_id}` once every suggestion is added or skipped (after the 6 s Undo window for a skip). Add all sends chunks of 40. Since 3.0.8 both clients start from a saved copy (`MeetingFollowupStore` on the phone, `web/src/meetingFollowups.ts` on web) holding reviews, previews with `fetchedAt`, skips and a queue of pending `add`/`clear`/`clearAll` operations; changes apply locally, flush in order and retry on network-type failures. Since plan 32 each review may carry `project` (the meeting's project, spaces collapsed, `""` when none; missing on older hosts) and is kept in the saved copy; `groupByProject` in `web/src/meetingFollowups.ts` (and a copy in `plugin/src/MeetingMonitor.tsx`) groups by it ignoring case and repeated spaces, as the host's push does. The embedded `plugin/` MeetingMonitor keeps its own simpler list; its previews are now fetched by the list (per opened meeting or project) and kept while it is mounted.

## Selected icon assets

The pipedreams icon source and prepared platform inputs live in [assets/brand/pipedreams-ink](../assets/brand/pipedreams-ink/HANDOFF.md). Staged web files live in web/public/brand/pipedreams-ink. The package is a handoff input; the existing runtime icon configuration determines what builds display.

The web and Flutter notebook resolve source metadata under the signed-in owner's canonical record. Both construct the same dated Shiprite assignment ID. The receiver validates optional Dockit origin metadata and serves a minimal creator-scoped receipt. Desktop links use the native product URL handler. [Integration checks](plans/23-dockit-transfer.md#suite-ui-and-record-handoffs)

## Translation maintenance

`phone/assets/interface` owns shared source-key catalogs. `scripts/translations/sync-interface.py` generates Flutter, standalone sign-in and embedded lookups; `--check` rejects stale generated files without writing. `npm run check:translations` runs source/placeholder/artifact checks and validates explicit context evidence in `scripts/translations/translation-contexts.json`. Review fingerprints include every consuming source file and all nine translations. Changed consumers or wording require a new key-scoped review. Pending contexts remain counted separately from catalog coverage.

The contextual translation gate also checks a checked-in Dart analyzer inventory (`scripts/translations/dart-translation-ast.json`). Every phone source and the extractor are hashed; newly added files, changed sources, unresolved dynamic/raw candidates and omitted literal keys fail ordinary CI. Regeneration requires contextual inspection; it does not approve catalog values.

- Shiprite assignment receipts are remembered per account and task: `dockit-assignments-v1:…` in web storage and `dockit-assignment:<owner>:<task>` in phone sync metadata. They keep the original date for the assignment id and give the task row its status. They are device-local; the sync schema has no field for them.
