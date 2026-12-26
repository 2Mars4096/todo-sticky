# Goals, projects and day planning

Finished plans, kept in full. Paths and commands are as they were when each plan was written.

- [4-3: Goals Rail And Data-Path Clarity](#4-3-goals-rail-and-data-path-clarity)
- [4-42: Compact Goals](#4-42-compact-goals)
- [4-50: Planning Diagnostics And Provider Responses](#4-50-planning-diagnostics-and-provider-responses)
- [4-50: Today-First Planning](#4-50-today-first-planning)
- [13: Goal planning and mobile drag](#13-goal-planning-and-mobile-drag)
- [15: Project Goals And Multi-Day Planning](#15-project-goals-and-multi-day-planning)

## 4-3: Goals Rail And Data-Path Clarity

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Keep the collapsed Goals metrics aligned and make an empty non-current date clearly distinguishable from missing stored data.

### Tasks

- [x] 1. Verify the active knowledge-base path and existing task/Goals stores without modifying user data.
- [x] 2. Fit the `REPEAT` label cleanly inside the collapsed Goals metric.
- [x] 3. Give empty past/future dates a direct path back to today's tasks.
- [x] 4. Add a native parser regression check for a multi-date file with current-day tasks and subtasks.
- [x] 5. Run frontend/native verification and update tracking documentation.

### Decisions

- Keep `REPEAT` as the visible label; solve the fit with metric width and restrained tracking rather than abbreviating it.
- Preserve the existing working-note empty state for today, but use date-aware copy and a `Go to today` action when viewing another empty date.
- Do not move, rewrite, or restore task data during diagnosis because the markdown archive is intact.

### Notes

- The active default store is `/Users/lizhi/Documents/Sticky Todo/content/to-do`.
- Its existing markdown file contains five top-level tasks and five subtasks for `2026-08-10`.
- Both known WebKit Goals payloads contain zero long-term and zero repeat items.
- The screenshot's `Go to today` action confirms that the empty view was on a non-current date; no task-data repair was required.
- Verification: `npm run build:frontend` and `cargo test --manifest-path src-tauri/Cargo.toml` (10 passing tests).

## 4-42: Compact Goals

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Make long-term and recurring goals use the same compact inline interaction as daily tasks.

### Tasks
- [x] Replace large composer boxes and Add buttons with one-line entries and a focus-only Enter hint.
- [x] Simplify section labels/empty states and use flat rows, square checkboxes, and consistent delete icons.
- [x] Support keyboard title editing, composition-safe Enter, Escape cancellation, and preserve existing goal storage.
- [x] Verify add/edit/cancel/complete/delete/reload in an isolated 350px browser fixture; inspect empty/filled screenshots.

### Decisions
- Keep Long-term and Recurring separate; no new planning fields or scheduling behavior.
- Empty edits preserve the existing goal; deletion remains an explicit action.
- Included with the Outcome editor edge refinement in v2.1.11.

## 4-50: Planning Diagnostics And Provider Responses

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Make failed AI planning actionable while preserving the existing preview and task-safety contract.

### Tasks

- [x] Trace generation from ScheduleView through the native provider and validation.
- [x] Preserve native string errors instead of replacing them with a settings warning.
- [x] Clarify that testing a settings draft does not save it; prevent editing that draft during its test.
- [x] Reject empty/truncated responses, extract final text after reasoning blocks, and report invalid JSON clearly.
- [x] Bound HTTP requests and avoid putting Gemini keys in error URLs.
- [x] Make connection-test previews safe for multibyte text.
- [x] Run frontend, browser and native regression checks.

### Decisions

- Keep the selected provider, endpoint and model unchanged. Do not auto-fallback to a different paid provider.
- A successful connection probe establishes basic reachability/login, not validity of a longer structured plan.
- Generation remains a proposal. Failed requests never write tasks; validation, stale-context guards, Apply/Discard and Undo remain intact.
- No live user credentials or task archive were available in this checkout. The exact upstream failure behind the installed app's generic warning cannot be inferred from that warning alone.

### Notes

- Tauri serializes a Rust `Err(String)` as a string rejection. ScheduleView previously only displayed `Error.message`, so every native failure appeared as an AI settings problem.
- Settings tests the unsaved form; `llm_schedule` reloads persisted settings. The test result now explicitly requests Save when the form is dirty.
- Anthropic/Gemini replies may contain reasoning before answer text. Reading block zero could turn a successful request into an empty reply.
- HTTP requests have a 15-second connect and 180-second overall timeout. No retries incur unrequested extra calls.
- Validation: existing 12 Node suites plus the new AI-error regression, TypeScript, production frontend build, `check-plan-errors.cjs` against production assets, and all 30 Rust library tests pass. Browser/native tests use synthetic inputs; no live AI request or installed desktop update was performed.

## 4-50: Today-First Planning

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Plan every unfinished task on the selected day before allocating spare capacity to Earlier tasks.

### Tasks
- [x] 1. Separate selected-day commitments from earlier backlog in scheduling requests and native prompts.
- [x] 2. Show coverage prominently and block applying proposals that omit selected-day work or displace it with earlier work.
- [x] 3. Test priority, incomplete/short-window proposals, empty Today, dates, persistence and stale results.
- [x] 4. Build and install the branch locally with backup and task-integrity verification.

### Decisions
- The original implementation used `fix/today-first-planning` at base `66eb469`. The 2026-11-27 consolidation ported it to the current web and Mac paths and kept the existing time constraints, localization and Undo behavior.
- Every unfinished selected-day root needs at least one concrete, realistic block. Budget across those tasks before adding extra steps or earlier work. Completed/stopped roots are excluded; tasks moved into Today receive the same priority.
- Earlier work may use spare capacity only after selected-day work on the same person/machine. Never invent short blocks to pretend an impossible workload fits. Incomplete proposals remain reviewable with missing task names visible and Apply disabled.
- Guard coverage again at task mutation time, in addition to the preview. Retain date/fingerprint/loading checks, preview, Discard and Undo.

### Original branch verification
- TypeScript, all 12 Node suites (including new grouping/coverage/priority cases), and all 29 native tests pass. Cargo check and optimized macOS build pass.
- Production browser checks pass at 340/460px: current-only priority, early-backlog rejection, visible omissions, insufficient-time Apply blocking, complete plans, Apply/Undo and empty-Today fallback. Full shell suite still passes (stale plans, planning details, date navigation, recovery and 200% text).
- Installed and launched the branch as local 2.1.15. Strict deep signature and exact built/installed bundle checks pass; all 56 task-file hashes remain unchanged after launch. Prior app, native state and tasks: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-today-first-gmop4w_c`.
- The original branch exercised deterministic model responses without calling a live provider.

### 2026-11-27 merge verification

| Client | Build | Workflow |
| --- | --- | --- |
| Web | Production Vite bundle passed. | All 34 Node suites passed. Chromium at 340 and 460 px verified missing tasks, short-window blocking, priority, Apply and Undo, and planning from earlier tasks when the selected date is empty. |
| Mac | Native Rust test build passed. | All 46 Rust tests passed. The shared notebook planner also passed the Node regression suite. |
| Android | Installable build was outside this branch cleanup. | Android-targeted cases passed in the combined 176-test Flutter run. |
| iPhone | Installable build was outside this branch cleanup. | iPhone-targeted cases passed in the combined Flutter run. One unrelated case was skipped by the suite. |
| Embedded editor | Typecheck, production package and dist checks passed. | 75 client tests and 36 backend tests passed against the local Shiprite runtime. |

## 13: Goal planning and mobile drag

**Status:** completed
**Goal:** Move Earlier work into Today from its grip, and turn long-term goals into linked daily work with truthful progress.

### Tasks

- [x] 1. Review the current Android workflow, persistence, Markdown and sync contracts.
- [x] 2. Add a handle before Earlier-task checkboxes, Today drop targets and edge scrolling while preserving existing daily reordering.
- [x] 3. Add manual and explicitly requested AI goal plans; review suggestions before adding them.
- [x] 4. Schedule selected steps for Today or a chosen date with stable task identities and goal provenance.
- [x] 5. Derive plan completion from the actual linked daily tasks; expose goal filters in Progress.
- [x] 6. Preserve metadata in JSON, Markdown, native desktop transforms and cloud protocol validation.
- [x] 7. Verify persistence, moves, goal identity collisions, legacy sync upgrades and the phone workflow at normal/enlarged text.
- [x] 8. Review the phone screens and build/sign a separately installable preview APK.
- [x] 9. Commit and push the verified source to main, and deliver the APK in Dropbox.
- [x] 10. Deploy the compatible Cloud Run backend; completed in [13-1](#13-1-production-deployment).
- [x] 11. Build and verify the original-key production update, rebuild/install Mac; completed in [13-1](#13-1-production-deployment).

### Decisions

- The user's 2026-10-31 request explicitly activates goal linking previously held in plan 10, authorizes implementation/publication on main, and requests Dropbox APK delivery.
- Keep the phone UI flat: clear goal titles, an editable step list, selected scheduling and one main scheduling action. Use accessible icon controls/tooltips; retain consequential deletion warnings. No introductory paragraphs, slogans or stacked explanatory cards.
- `GoalItem.plan` stores up to 200 `{id, text}` entries. Daily `Task.goalId` and `goalStepId` carry provenance. Scheduling uses the plan step ID as the stable task ID; repeated scheduling finds work on any date instead of creating duplicates.
- Plan entries do not store copied completion or dates. A step is complete only if all of its dated instances are done; stopped work is separate. The goal's own completion remains deliberate.
- Adding nested work, moving tasks and day planning retain goal association. Same-titled tasks belonging to different goals never merge by title. Removing a plan entry keeps already scheduled work and its goal association.
- Updated clients negotiate payload schema 2. The service projects schema 1 for old readers and preserves hidden metadata on matching legacy writes. A client refuses to sync goal-bearing records to an old service rather than dropping metadata. Unchanged-revision legacy baselines migrate metadata without replacing local edits.
- Android is the requested interaction surface. Desktop changes preserve the shared data contract; no desktop app installation is part of this delivery.

### Original preview environment constraints

- This execution environment has no original Android release keystore. The existing signed APK remains untouched. An explicit `stickyReviewBuild` opt-in creates optimized `io.github.twomars4096.sticky_todo.preview` with a separate label and signing identity; ordinary production release builds still fail without the real key.
- The preview's browser sign-in uses manual return, preventing the production app from receiving the preview handoff.
- The existing live sync service currently advertises only protocol schema 1 without the new payload capability. Authenticated Google Cloud deployment credentials are not available here. Source and tests will be prepared; new goal data stays local until the backend update is deployed.
- Widget/codec/protocol verification is distinct from physical-phone, live-provider and real Google account acceptance.

### Verification

- Flutter: formatting clean, analyzer reports no issues, 86 tests passed with one existing opt-in screenshot test skipped. Goal flow and AI proposal review also passed with real-font screenshots at 360 px and 100%/150% text, including a simulated keyboard inset.
- Drag tests cover empty/header/row targets, insertion around hidden completed tasks, full task-tree persistence, cancellation and scrolling beyond the source row.
- Data tests cover repeat-safe selected scheduling, save failure/retry, actual completion after date moves, split parent instances, same-title goals, stale proposals, legacy IDs, Markdown round trips and sync upgrade/downgrade safeguards.
- Shared checks: 20 Node suites, TypeScript check, frontend production build, 19 backend tests and 16 native tests using the actual Markdown/file-storage/task-API modules. Full Tauri packaging was not part of this Android delivery.

### Android artifact

- Filename: `todo-sticky-preview-2.1.15-9.apk`; version `2.1.15`, ARM64 split version code `2009`, minimum Android API 24, target API 36.
- Package/label: `io.github.twomars4096.sticky_todo.preview` / **Sticky Todo Preview**. Release optimization, `debuggable=false`, separate Android debug signing certificate; it installs alongside production.
- Size: 19,622,467 bytes. SHA-256: `87b6f0f10a05d5c32f099b87bf7a70f42ade0363069cad4e55e38a0d7c8cafc0`.
- APK v2 signature, ZIP integrity and 16 KB alignment verified. All 43 Android/Dart build input hashes matched after the final build. Existing production APK was not replaced. Physical installation was not tested here.
- Dropbox upload completed at `/projects/todo-sticky/release/todo-sticky-preview-2.1.15-9.apk`; returned size matches the verified local artifact. Implementation and preview delivery are complete; this plan remains open for the authenticated backend deployment and same-key production update above.


### Production completion — 2026-11-01

The local Mac environment has authenticated deployment access and the original release key. [13-1](#13-1-production-deployment) supersedes the preview-only constraints above: backend schema-2 support is live on revision `sticky-todo-sync-00012-z9w`, Mac is rebuilt/installed with data preserved, and `release/todo-sticky.apk` is the original-key production 2.1.15+9 update (19.62 MB). Existing preview artifacts remain separate and unchanged.

### Completed follow-ups

Historical implementation and verification records; the current behavior is described in architecture and README.

<a id="13-1-production-deployment"></a>

### 13-1: Goal Planning Production Deployment

**Goal:** Deploy the compatible backend and deliver verified production Mac and Android builds using the existing configuration and signing key.

#### Tasks
- [x] Verify incoming source, local credentials/signing availability and regression checks.
- [x] Deploy the backend and verify live schema-2 capability and authentication boundaries.
- [x] Build/install Mac with a backup, signature verification and data-preservation checks.
- [x] Build the production Android package with the original key; verify package, version and update compatibility.
- [x] Record delivery evidence and update parent tracking.

#### Decisions
- User explicitly requests deployment and rebuilding after pulling ba07999.
- Preserve existing Cloud Run environment/IAM and use the dedicated Sticky Todo project/service in Singapore. Prior revision: sticky-todo-sync-00011-jbv.
- The local original Android key is available. Build production 2.1.15+9 (2009), not the separately signed preview package. Preserve the existing production APK before replacement.
- Local checks pass: 19 backend tests, 20 Node suites, TypeScript, Flutter formatting/analyzer and 86 Flutter tests. No live user notes are needed for verification.

#### Delivery Evidence
- Cloud Run revision `sticky-todo-sync-00012-z9w` serves 100% of traffic. Public config verifies `goalPlanning:true`, payload schemas `[1,2]`; health passes and anonymous/invalid-token sync requests remain rejected. Environment, service account, memory/CPU, timeout, concurrency and scaling limits match the prior service. Sign-in JavaScript matches source. No user records were accessed for verification.
- Mac: optimized build and all 40 native tests pass; production paragraph/editing browser check passes at 340/460/1000px. Installed exact signed bundle at `/Applications/Sticky Todo.app`, launched, and all 56 task files/native settings remain unchanged. Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-goal-schema-install-20261101-052603`.
- Android: original-key production package `io.github.twomars4096.sticky_todo`, 2.1.15+9 / versionCode 2009. Delivery: `release/todo-sticky.apk`, 19,622,447 bytes (19.62 MB), SHA-256 `de5233b8ee9d7f4af68d10220b07c17c89477c5e6a0ad92c9385c4466fb7b387`. V2 signature and 16 KB alignment pass; certificate SHA-256 remains `1940ced63b4e966de106a204f6a1e37a49559d9bc140f70bd1e27dad547d5aca`.
- Dedicated emulator update from versionCode 2007 succeeds and launches. Its synthetic notebook remains byte-identical, with tasks/goals preserved. No physical phone or actual account sign-in was needed for this verification.
- Machine-readable service, build-source hashes, APK and Mac reports live under ignored `output/goal-planning-delivery/`. Previous production APK preserved there. No release tag or public installer publication.

## 15: Project Goals And Multi-Day Planning

**Status:** completed
**Goal:** Treat long-term goals as ongoing projects with attributed work, schedulable steps and reviewable AI planning across days.

### Tasks
- [x] 1. Expose project/goal planning on Mac, including phone-created description/steps, task assignment, linked progress and multi-day proposals; installed in [15-3](#15-3-mac-project-planning).
- [x] 2. Android: assign existing tasks to a project, retaining dates/status and related nested work; preserve explicitly different child projects.
- [x] 3. Android: retain existing manual goal-step scheduling and expose linked daily work alongside project steps.
- [x] 4. Android: add multi-day date range, per-project minutes/day and weekdays-only controls, editable proposal dates/text/estimates and explicit apply.
- [x] 5. Android: validate capacity, stale proposals, existing scheduled/assigned work, repeat application and atomic-save retry. Existing deadlines supplied as AI context; full calendar integration remains out of scope.
- [x] 6. Android: review normal/enlarged mobile UI, rebuild signed APK +12 and verify update preservation. See [15-1](#15-1-android-project-planning).

### Decisions
- 2026-11-01 clarification: Goals represent project-based long-term work, not merely reminders. Daily tasks and subtasks retain their project attribution; daily completion contributes to project progress without automatically closing the project.
- Android already has goal steps, selected-date scheduling and linked progress. Desktop currently preserves that data but lacks the matching editor. Reuse these contracts rather than creating a second project/task store.
- AI planning belongs at the project level across multiple days, distinct from the current single-day time-block planner. Suggestions must be editable before daily tasks are created; no automatic rescheduling of user commitments.
- Use the offered default: AI can create the breakdown and dates while reusing unscheduled existing steps. Existing scheduled tasks are not rescheduled.
- This is the clarified next scope. The spacing build in plan 14 does not implement these additional project controls.


### Current delivery slice
- User requests minimal changes and specifically asks for the APK. Implement Android project assignment and a multi-day AI proposal inside the existing goal editor; desktop project-editor parity remains a separate follow-up.
- Reuse goal plans, stable goal/task links and atomic notebook saves. No backend/schema changes or second task database.
- Default AI behavior creates a breakdown when useful and reuses unscheduled existing steps. Date range, per-project daily budget and weekdays-only option are local proposal inputs. Users edit/remove proposed tasks, dates and estimates before explicit apply.
- Existing daily work is supplied as planning context; the budget applies to this project's proposed work, not a claim of full calendar availability. Existing scheduled tasks are never moved by a proposal.

### Mac parity — 2026-11-02

The user requests minimal Mac parity, self-explanatory-ui, installation and commit/push. [15-3](#15-3-mac-project-planning) implements and installs the matching project editor while retaining the shared data model, ordinary task behavior and selected material.

### Completed follow-ups

Historical implementation and verification records; the current behavior is described in architecture and README.

<a id="15-1-android-project-planning"></a>

### 15-1: Android Project Planning

**Goal:** Deliver project task attribution and reviewable multi-day AI planning in the production APK with minimal UI changes.

#### Tasks
- [x] Add Assign to project to the existing task menu and retain distinct child-project links.
- [x] Add Plan across days to the existing goal editor, plus access to linked daily work.
- [x] Validate date ranges, project budget, weekdays, duplicates, existing scheduled IDs and stale work before mutation.
- [x] Apply project steps and all daily tasks in one atomic notebook snapshot; retry save without reapplication.
- [x] Verify normal/150% phone workflows and inspect proposal screenshots.
- [x] Build/verify original-key production APK +12 and deliver it.

#### Decisions
- Android is the requested deliverable; desktop project UI remains a separate parent-plan follow-up. No backend changes, new sync fields or new task store.
- Reuse GoalItem.plan, goalId and goalStepId. Project completion stays deliberate; ordinary daily task completion supplies progress.
- Range is limited to 90 days and budget to 15–480 project minutes per day. AI may reuse unscheduled steps or add daily-sized work. Proposal edits/removal happen before Add to daily tasks; generation/Discard never mutate tasks.
- Existing daily work is context for AI. The budget is for the proposed project work, not measured calendar availability. Estimates stay proposal inputs; no new scheduling metadata is persisted.
- Assigned ordinary tasks appear in linked work/Progress. They do not acquire a fabricated plan-step ID. Existing explicit child assignments to another project survive parent assignment.
- No live AI call or real user notebook is used for test fixtures. Provider response quality and physical-device acceptance remain separate from validation/widget checks.

#### Verification and delivery
- Flutter analyzer and formatting clean; all 97 tests pass. Dedicated project cases cover assignment, preserved child attribution, constraints, unscheduled ID reuse, stale proposals, duplicate assigned work, provider request context, date/text editing, and save retry.
- Normal/150% real-font screenshots reviewed under `output/project-planning-review/`; inputs, proposal list and fixed apply/discard controls remain usable.
- Original-key ARM64 production APK `release/todo-sticky.apk`, 2.1.15+12 / 2012, 19,753,663 bytes (19.75 MB). Signature and 16 KB alignment verified. SHA-256 `873195bbefd5a60d991f339c6c50387a9ad799e6e95607ac9d3aba8c27f75cba`.
- Dedicated emulator update from +9 to +12 succeeds, preserving synthetic notebook bytes/tasks/goals. No real account or live AI request was used for acceptance; physical-phone/live-provider behavior remains user acceptance.
- Mac installed app is unchanged by this APK-focused slice.

<a id="15-2-minimal-copy-pass"></a>

### 15-2: Self-Explanatory Project UI Pass

**Goal:** Clarify the Android project-planning flow with a single minimal-copy pass.

#### Tasks
- [x] Review project actions, proposal controls and consequential messages against self-explanatory-ui.
- [x] Rename goal Generate plan to Suggest steps, label the daily project budget with units in its choices, and replace repeated proposal instruction text with a named edit icon.
- [x] Verify existing project workflows and normal/enlarged layout.
- [x] Rebuild signed APK +13 for the corrected interface.

#### Decisions
- Scope is the new Android project/goal flow. No business logic, data model, navigation or desktop changes.
- Preserve Add to daily tasks, Discard, date/minute editor labels, deletion consequences, stale/validation errors and Retry save.
- Edit remains available by tapping the row and through an accessible Edit proposed task button. Remove remains explicit and separately named.

#### Verification
- Flutter analyzer clean; all 97 tests pass. Eleven project tests also pass with real-font captures at 360px and normal/150% text. Reviewed proposal layouts and edit/remove affordances; no overflow or hidden primary actions.
- Original-key APK +13 / 2013 delivered at `release/todo-sticky.apk`, 19,753,663 bytes; signature and 16 KB alignment verified. SHA-256 `cede203e83851278106d7f8cec4ef28ae526fa4c44c92c9d8d6c3d3e4b3a4825`.

<a id="15-3-mac-project-planning"></a>

### 15-3: Mac Project Planning

**Goal:** Add the existing Android project workflows to Mac with minimal UI changes, reinstall, then commit and push.

#### Tasks
- [x] Add project step editing/suggestions, linked daily work and progress filtering.
- [x] Add task assignment and editable multi-day proposals using the existing goal/task contract.
- [x] Protect stale proposals, duplicate scheduling and partial cross-file saves with explicit recovery.
- [x] Verify compact/material/keyboard flows and review self-explanatory UI.
- [x] Rebuild and reinstall Mac with data backups, including pending sync-efficiency fixes.
- [x] Commit coherent batches and push, preserving the existing Android work.

#### Decisions
- Reuse the current Goals panel, center-page pattern, goalId/goalStepId and provider configuration. No new backend schema or second task store.
- Project completion stays manual. Existing scheduled tasks are opened rather than rescheduled.
- Desktop date files and goal state are separate stores: persist a recoverable operation journal and use native compare-before-write/backups, rather than claiming cross-file atomicity.
- Follow self-explanatory-ui: named actions, inline inputs, accessible icons, no standing instructional paragraphs. Show consequences only for removal/recovery choices.

#### Delivery and review
- Long-term titles open the project page directly. Existing phone-created goal text/paragraphs and plan steps render without recreation. Project editing, unscheduled-step selection, dated task links, optional suggestions and editable multi-day proposals share the existing contract.
- Selected daily tasks expose a compact Project selector; explicit different child projects survive assignment. Progress filters project work and labels lifetime plan totals separately from dated task counts. Global focus totals are omitted under a project filter.
- Apply validates the current goal and canonical archive before journaling. Goal state saves first, followed by native compare-before-write/backed-up dates. Interrupted responses/retries skip already-written dates; Discard remaining preserves saved tasks and steps. No cross-file atomicity claim.
- AI reads only project work and relevant date-range context (bounded to 500 rows), not the unrelated full archive. Leaving a request does not save its late response.
- Reviewed liquid-material layouts at 340/460/1000px and enlarged text. Minimal-copy pass removes redundant explanations, preserves accessible labels, makes title opening direct, marks completed steps clearly, and retains removal/recovery consequences.
- Checks pass: 22 Node suites, TypeScript, 40 native tests, production project workflows (including partial failure/retry), paragraph editing and materials/promotion. Existing Android formatting/analyzer and 100 tests also pass.
- Installed exact signed Mac bundle and launched successfully; all 56 task files/native settings unchanged. Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-mac-projects-install-20261102-090034`. This installation also includes the pending sync-efficiency changes from plan 16. No Android APK rebuild or backend deployment was needed.
- Native AI transport is compiled and proposal validation uses synthetic responses; live model quality and physical user acceptance remain separate.

#### Publication

- `6b7e2a79` — feat: refine Android project planning and task controls
- `1d334ed6` — perf: reduce redundant sync work and resume after editing
- `3572b9f3` — feat: bring shared project details and planning to Mac
- `f78ea29d` — docs: record Mac project parity and verified installation

Source batches pushed to origin/main and remote verified at `f78ea29d`; this documentation-only completion receipt follows. No generated/private artifacts included.

<a id="15-4-project-editing-review"></a>

### 15-4: Convenient Project Editing And Review

**Goal:** Make description, step and scheduled-work revision consistent and easy without adding a new workflow.

#### Tasks
- [x] Review editing, proposal review, scheduled-task navigation and cancellation.
- [x] Use one inline Save/Cancel pattern with keyboard shortcuts and stale-edit protection.
- [x] Allow scheduled task text/work-date revision inside the project, preserving status/deadline/links; provide direct return from full daily-task review.
- [x] Verify edit/cancel/retry and compact layouts, reinstall Mac and record delivery.

#### Decisions
- Apply self-explanatory-ui. Keep AI proposals directly editable and explicit Apply/Discard; keep consequential removal warnings.
- Inline scheduled text/work-date revision edits the actual daily task, not a duplicate plan record. Status/deadline edits stay on its full daily view. Root date moves save destination before source removal, reject collisions and use the existing recovery journal.

#### Review findings and corrections
- Step editing lacked Cancel and Escape could leave the project. Description and step editors now share Save/Cancel, Cmd/Ctrl+Enter, Escape and focus restoration.
- Scheduled text revision required leaving the project. Its date row now offers an inline editor for actual task text and root work date; status, deadline, nested content and goal linkage remain intact.
- The daily task lacked a direct return path. Review navigation now exposes a compact Project return button in the existing date-header row.
- Edits now retain their original goal/task snapshot; incoming changes are rejected instead of overwritten. Cancel after a stale-edit error refreshes the latest work.
- Switching pages or editors with a changed draft keeps it visible and requests Save/Cancel inline. No additional confirmation modal is introduced. Pending native writes use the existing explicit recovery controls rather than letting newer text diverge from a saved journal.
- AI proposals stay directly editable with existing Apply/Discard. No new planning menu or extra approval step.

#### Verification
- 22 Node suites, TypeScript/build and the production project browser suite pass. New cases cover description/step cancel, keyboard save, inline scheduled text/date changes, preserved completion/deadline/children, stale external edits, unsaved navigation and return-to-project.
- Screenshots reviewed at compact/default/wide sizes and enlarged text under ignored `output/project-edit-review/`.

- Rebuilt and installed the exact signed Mac bundle. Launch succeeds; all 56 task files/native settings unchanged. Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-project-edit-review-install-20261102-151302`. Android and backend unchanged.
