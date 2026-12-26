# Desktop shell, launch and local data

Finished plans, kept in full. Paths and commands are as they were when each plan was written.

- [2: Dev Mode Task Debug Panel](#2-dev-mode-task-debug-panel)
- [4: Ready Shell And UX Path Pass](#4-ready-shell-and-ux-path-pass)
- [4-1: Top-Right Launch Placement](#4-1-top-right-launch-placement)
- [4-4: Stable Data Home Recovery](#4-4-stable-data-home-recovery)
- [4-6: Blank Launch Recovery](#4-6-blank-launch-recovery)
- [4-7: Cloud Archive Availability State](#4-7-cloud-archive-availability-state)
- [4-8: Stable Date Header Layout](#4-8-stable-date-header-layout)
- [4-35: Fast Task Loading](#4-35-fast-task-loading)
- [4-37: Backlog Cleanup](#4-37-backlog-cleanup)
- [4-39: Local Install Of Step Entry Change](#4-39-local-install-of-step-entry-change)
- [4-40: Reliability Fixes](#4-40-reliability-fixes)

## 2: Dev Mode Task Debug Panel

**Status:** completed
**Goal:** Add a development-only debug surface for quickly seeding, clearing, and reloading tasks during local testing.

### Tasks
- [x] 1. Add task-hook helpers for seeding sample tasks and clearing the current day quickly.
- [x] 2. Add a dev-only panel to the app shell that exposes the debug actions without affecting production UX.
- [x] 3. Keep the dev controls small and local to the action area instead of expanding the settings surface.
- [x] 4. Re-run frontend verification and sync the repo tracking docs.

### Decisions
- The debug surface is gated to `import.meta.env.DEV`, so it only appears in development builds.
- The first dev mode slice focuses on task debugging: single sample task, sample pack, clear day, and reload.
- Debug controls stay inline with the sticky task surface instead of becoming a permanent app setting or production feature.

### Notes
- Frontend changes landed in `src/hooks/useTasks.ts`, `src/components/DevToolsPanel.tsx`, `src/App.tsx`, and `src/styles/sticky.css`.

### Completed follow-ups

Historical implementation and verification records; the current behavior is described in architecture and README.

<a id="2-1-dev-mode-star-focus-time-scale"></a>

### 2-1: Dev Mode Star Focus Time Scale

**Goal:** Add dev-only Star Focus time-speed controls so the mission track can be inspected without waiting on real-time sessions.

#### Tasks
- [x] 1. Extend the shared Star Focus hook with a simulated mission clock that can run slower or faster in development.
- [x] 2. Add compact dev-only controls for switching mission time scale without expanding the production UI.
- [x] 3. Keep the debug behavior non-persistent so production sessions and native Star Focus state stay unchanged.
- [x] 4. Re-run frontend verification and sync the repo tracking docs.

#### Decisions
- Mission speed controls stay gated to `import.meta.env.DEV` through the existing dev tray.
- Time-scale changes affect the active mission track and the next launched session, but the selected scale is not persisted into native Star Focus state.
- The current Star Focus model is still mission-track progression, not vehicle construction; a construction metaphor would be a separate follow-up slice.

#### Notes
- Frontend changes landed in `src/hooks/useStarFocus.ts`, `src/components/DevToolsPanel.tsx`, `src/App.tsx`, and `src/styles/sticky.css`.

## 4: Ready Shell And UX Path Pass

**Status:** completed
**Goal:** Make the default Sticky Todo window immediately usable, easy to resize, and structurally optimized for the shortest path through core task, goal, planning, and focus workflows.

### Tasks

- [x] 1. Normalize the default and migrated app layout around collapsed progressive side rails and a usable center task column.
- [x] 2. Add clear frameless-window resize affordances and responsive panel behavior for compact and expanded sizes.
- [x] 3. Move task capture into the primary visual path and replace the passive empty state with an actionable first-use state.
- [x] 4. Repair hidden task actions, especially adding a subtask, and improve keyboard and accessible labels.
- [x] 5. Review the shortest path through date navigation, goals, recurring anchors, AI breakdown, scheduling, and Star Focus.
- [x] 6. Verify frontend builds and visually inspect compact and wide layouts.
- [x] 7. Update repository tracking and user-facing documentation.

### Decisions

- Keep the existing warm sticky-note identity and reserve the cinematic dark surface for intentional Star Focus entry.
- Compact window widths use overlay side panels so expanding a tool never crushes the task list.
- The frameless shell needs explicit resize hit zones because native resize edges are too difficult to discover and grab.
- [4-44](../plans/4-44-ui-interaction-refinement.md) revises task actions to selected Focus / Add step / More; infrequent actions use a labeled disclosure. Compact idle rails become named controls so the note uses the full width.
- Keep Star Focus launch as a deliberate two-action path so users can confirm session duration before the timer starts.

### Notes

- The user-provided baseline screenshot shows the center column compressed to roughly 140px by an expanded goals panel at the 380px native default width.
- The native default is now `460x640`, with a `340x440` minimum and a 760px compact-layout breakpoint.
- Visual checks covered empty and populated states at `340x440`, `460x640`, and `900x700`.
- Verification: `npm run build:frontend`; `cargo +stable check --manifest-path src-tauri/Cargo.toml`.
- Detailed path findings live in [ux-review](../ux-review.md).

## 4-1: Top-Right Launch Placement

**Parent:** [4-ready-shell-and-ux-path-pass](#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Make Sticky Todo appear immediately in a predictable top-right position when the app launches.

### Tasks

- [x] 1. Position the native window against the current display work area with a safe edge margin.
- [x] 2. Show and focus the window after native startup instead of leaving the fresh launch hidden in the tray.
- [x] 3. Keep placement launch-only so users can move the window without later show/hide actions snapping it back.
- [x] 4. Verify the native calculation, rebuild the macOS app, replace the installed bundle, and inspect the relaunched process.
- [x] 5. Update architecture, README, todo, and changelog tracking.

### Decisions

- Use the current monitor when available and fall back to the primary monitor.
- Use the monitor work area so the app clears the macOS menu bar and Dock.
- Apply a 16 logical-pixel margin, scaled to the monitor's physical-pixel density.

### Notes

- The existing `visible: false` configuration remains useful for avoiding an unpositioned first frame; native startup now positions the window before showing it.
- Tauri must place and show the window from `RunEvent::Ready`; doing it inside `.setup(...)` occurs too early and leaves the fresh process hidden.
- Verification: `cargo +stable test --manifest-path src-tauri/Cargo.toml` (2 placement tests), `npm run build:frontend`, and `npm run build -- --bundles app`.
- The rebuilt bundle was locally ad-hoc sealed, copied over `/Applications/Sticky Todo.app`, byte-compared with the build output, signature-checked, and relaunched.

## 4-4: Stable Data Home Recovery

**Parent:** [4-ready-shell-and-ux-path-pass](#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Make installed macOS launches consistently load the signed-in user's existing task and app-state stores even when the launcher overrides `HOME`.

### Tasks

- [x] 1. Audit normal and launcher-isolated task/config stores without modifying user data.
- [x] 2. Confirm the running app's inherited home and identify the path-resolution failure.
- [x] 3. Resolve macOS task and app-data roots from the signed-in account instead of the inherited environment.
- [x] 4. Add regression coverage for account-home precedence and stable path construction.
- [x] 5. Rebuild, install, relaunch, and verify the existing current-day task count.
- [x] 6. Update tracking and user-facing documentation.

### Decisions

- Keep `/Users/lizhi/Documents/Sticky Todo` and the normal bundle app-data directory as the existing source of truth; do not copy, merge, or overwrite either store during recovery.
- Leave the fresh launcher-isolated files in place so the repair remains reversible.
- Scope environment-independent account-home lookup to macOS; retain the existing platform path behavior elsewhere.

### Notes

- The running installed app inherited `HOME=/Users/lizhi/.codex-accounts/ph` and therefore opened an empty default task directory.
- The existing archive under `/Users/lizhi/Documents/Sticky Todo` remains intact with five top-level tasks and five subtasks for `2026-08-10`.
- After the repaired app was relaunched with the same isolated `HOME`, the normal Star Focus store updated while the isolated store remained untouched, confirming stable account-home resolution at runtime.
- Verification: `npm run build:frontend`, `cargo test --manifest-path src-tauri/Cargo.toml` with 13 passing tests, release app build, ad-hoc signature verification, and exact installed-bundle comparison.
- Installed rollback: `/private/tmp/sticky-todo-install.cRDJ7B/Sticky Todo.app`.

## 4-6: Blank Launch Recovery

**Parent:** [4-ready-shell-and-ux-path-pass](#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Prevent silent white-window launches and capture enough local evidence to identify frontend boot failures without touching task data.

### Tasks

- [x] 1. Confirm the installed process, bundle resources, native data files, and markdown archive are healthy.
- [x] 2. Rule out the task clipboard/handoff slice with a pre-feature release build.
- [x] 3. Add a visible boot surface, module-load recovery, and React render boundary.
- [x] 4. Build, install, relaunch, and inspect the captured boot result.
- [x] 5. Fix the exposed root cause and complete regression verification.
- [x] 6. Update project documentation and tracking.

### Decisions

- Keep launch diagnostics inside WebKit local storage; never write task content, API keys, or app settings into diagnostics.
- Show a compact recovery message instead of leaving users with an unexplained white window.
- Preserve the existing markdown archive and native app-state files throughout diagnosis.

### Notes

- Both the installed build and a clean build from the pre-clipboard Git revision remain alive with a blank WebView, so the clipboard plugin is not the cause.
- The installed bundle signature and resources verify, native configuration and Star Focus JSON are valid, the WebKit local-storage database passes integrity checks, and the task archive remains present.
- The guarded build reached `render-complete` with no module, promise, or React error while the native surface remained blank. Tauri's local config schema identified the mismatch: macOS transparency was requested without the required private-API mode. The recovery build uses an opaque sticky-paper window/WebView background instead.
- The markdown archive itself is a macOS File Provider placeholder (`compressed,dataless`, zero blocks). Startup task loading now runs on a blocking worker instead of Tauri's UI thread, and the frontend shows a loading state with task creation disabled until the archive is available.
- Verification: production frontend build, 13 passing native tests, app-only release bundle, ad-hoc signature verification, exact installed launch, `render-complete` boot diagnostic, opaque on-screen CoreGraphics window, unchanged archive metadata, and File Provider evidence that download is requested but not completed.
- A read-only materialization attempt transferred zero bytes for more than one minute. Finder now reveals the archive so Dropbox's `Make available offline` / `Download now` action can resolve the external provider stall.

## 4-7: Cloud Archive Availability State

**Parent:** [4-ready-shell-and-ux-path-pass](#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Replace indefinite task loading with an immediate, recoverable state when macOS marks the Markdown archive as cloud-only.

### Tasks

- [x] 1. Confirm Dropbox is running and File Provider still reports the archive as downloading but unavailable.
- [x] 2. Detect macOS `SF_DATALESS` archives before any blocking read or write.
- [x] 3. Show a concise cloud-availability error with a retry action instead of an infinite spinner.
- [x] 4. Verify frontend/native behavior, rebuild, install, and relaunch.
- [x] 5. Update project documentation and tracking.

### Decisions

- Treat a cloud-only archive as unavailable data, not an empty task list.
- Never create or overwrite tasks while the configured archive is cloud-only.
- Keep retry explicit and fast; Dropbox/Finder owns materialization of the file contents.

### Notes

- File Provider reports `isDownloadRequested=1`, `isDownloading=1`, and `isDownloaded=0`; the file remains `compressed,dataless` with zero local blocks.
- Dropbox itself is running, so the indefinite wait is a provider-side materialization stall rather than a stopped desktop client.
- Verification: production frontend build, 14 passing native tests including the dataless-flag test, successful app-only release bundle, signature verification, exact installed/build binary checksum match, running installed process, unchanged archive metadata, and no open file descriptor against the dataless archive after relaunch.

## 4-8: Stable Date Header Layout

**Parent:** [4-ready-shell-and-ux-path-pass](#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Keep both date-navigation arrows fixed while the centered date label changes length.

### Tasks
- [x] 1. Replace the content-sized date navigation row with a stable three-column layout.
- [x] 2. Center the date text independently from the calendar chevron.
- [x] 3. Preserve enough label width for the longest English weekday name at compact sizes.
- [x] 4. Build, install, restart, and verify the production header styles.

### Decisions
- Use fixed arrow columns around a flexible center column rather than sizing navigation from the current date string.
- Reserve symmetrical space around the date label so the calendar chevron does not shift its visual center.

### Notes
- The full date may ellipsize only when the complete formatted string cannot fit; the center column still reserves room for the longest weekday name.
- Production-style fixture verification covered short, medium, and longest-formatted labels; both arrow positions remained identical and `Wednesday, September 30, 2026` fit at the normal compact center width.
- The installed macOS bundle was rebuilt and relaunched. Direct desktop screenshot inspection was unavailable because the system UI-inspection service did not start, so visual geometry was verified against the same built production CSS in a browser fixture.

## 4-35: Fast Task Loading

**Parent:** [4-ready-shell-and-ux-path-pass](#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Show today's tasks promptly and keep repeated historical archives from overwhelming the carried-task list.

### Tasks
- [x] 1. Measure local archive reads and identify repeated historical sections.
- [x] 2. Load Today before history, preserve edits during background loading, and bound stalled reads.
- [x] 3. Select canonical historical sections using calendar source-file rules and limit initial carried-row rendering.
- [x] 4. Test delayed/stalled scans, concurrent edits, retries, stale results, and duplicate archive ownership.
- [x] 5. Verify native tests and frontend build; update documentation.

### Decisions
- User archive inspected read-only: 54 files, approximately 1.7 MB, 4,400 returned sections across 130 distinct dates.
- Broad extraction projected 10,264 unfinished roots; canonical calendar ownership reduces this to 297.
- Today renders before the history scan finishes. Carried work renders in batches of 40.
- Stalled reads become recoverable after eight seconds. Retrying a pending archive scan reuses that request.
- No automatic edits to user task archives.

### Validation
- Frontend build, five task/persistence/calendar suites, and 26 native tests pass.
- Browser fixtures verify delayed/stalled history, edits during loading, and 10,000-task pagination (40 rows initially, 80 after Show more).
- Existing 16 Star Focus TypeScript diagnostics remain; no new diagnostics.
- Publication tracked in [4-36-publish-2-1-10](releases-and-upkeep.md#4-36-publish-2-1-10).

## 4-37: Backlog Cleanup

**Parent:** [4-ready-shell-and-ux-path-pass](#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Clear the accumulated carried backlog by marking previous tasks done at the user's request.

### Tasks
- [x] 1. Inspect canonical past dates and preserve today's work.
- [x] 2. Back up all 27 affected weekly files before editing.
- [x] 3. Mark 303 unfinished task nodes done using revision-checked API edits.
- [x] 4. Verify zero unfinished nodes before 2026-10-12, unchanged text/IDs, and unchanged current/future statuses.

### Decisions
- “Previous tasks” means dates before 2026-10-12.
- Completed 224 unfinished parent tasks, plus remaining unfinished descendants (303 status changes total across 87 dates).
- Retained full-file backups and an ID/status audit manifest under the knowledge base's `.sticky-todo-backups/complete-before-2026-10-12-174542` directory.
- No application code or release changes.

## 4-39: Local Install Of Step Entry Change

**Parent:** [4-ready-shell-and-ux-path-pass](#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Install the build without the step-entry plus button on the user's Mac.

### Tasks
- [x] 1. Build the local app bundle and verify its executable and signature.
- [x] 2. Back up the installed app, quit it normally, and replace the bundle.
- [x] 3. Verify installed checksums/signature and relaunch.

### Decisions
- User explicitly requested local installation.
- Keep version 2.1.10 for this local build; no publication or updater signing artifacts.
- Preserve task archives and app settings.

### Verification
- Local optimized app build passes, version 2.1.10.
- Installed bundle exactly matches build output and passes strict deep signature validation; GUI remains running after relaunch.
- Task archive hashes unchanged across installation.
- Rollback bundle: `/private/tmp/sticky-todo-before-step-plus-fisoypnv/Sticky Todo.app`.

## 4-40: Reliability Fixes

**Parent:** [4-ready-shell-and-ux-path-pass](#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Fix reproduced Star Focus errors before the finish workflow.

### Tasks
- [x] Reproduce full type-check failures and fix underlying lighting argument, narrowing, compatible array indexing, and retention normalization.
- [x] Install matching Three.js types and guard nullable texture maps.
- [x] Run full type checking, frontend build, completion, rollover, loading, calendar, and persistence checks.
- [x] Inspect existing pointer reorder implementation; retain the already-shipped fix and record native verification limit.

### Notes
- Installed macOS pointer interaction remains unverified: no desktop interaction tool is available in this session. Browser/source evidence must not be represented as native acceptance.
- Existing step-entry changes were preserved in a separate baseline commit.
