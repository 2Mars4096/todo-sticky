# Task and step editing

Finished plans, kept in full. Paths and commands are as they were when each plan was written.

- [4-2: Smart Task Carry-Forward](#4-2-smart-task-carry-forward)
- [4-5: Task Copy, Paste, And Agent Handoff](#4-5-task-copy-paste-and-agent-handoff)
- [4-11: Task Step Action Clarity](#4-11-task-step-action-clarity)
- [4-13: Native Copy And Paste Shortcuts](#4-13-native-copy-and-paste-shortcuts)
- [4-14: Task And Subtask Reordering](#4-14-task-and-subtask-reordering)
- [4-15: Task Action Icons And Structured Step Flow](#4-15-task-action-icons-and-structured-step-flow)
- [4-16: Inline Task Action Flow](#4-16-inline-task-action-flow)
- [4-17: Automatic Parent Completion](#4-17-automatic-parent-completion)
- [4-18: Live Today Refresh](#4-18-live-today-refresh)
- [4-20: Visible Step Input And Tray Shortcuts](#4-20-visible-step-input-and-tray-shortcuts)
- [4-21: Pointer Task Reordering](#4-21-pointer-task-reordering)
- [4-25: Hover Step Entry](#4-25-hover-step-entry)
- [4-27: Inline Top-Level Task Entry](#4-27-inline-top-level-task-entry)
- [4-33: Completion And Cumulative Rollover](#4-33-completion-and-cumulative-rollover)
- [4-38: Remove Step Plus](#4-38-remove-step-plus)
- [4-41: Finish Promises](#4-41-finish-promises)
- [4-48: Earlier Tasks And Note Materials](#4-48-earlier-tasks-and-note-materials)
- [12: Paragraph-Friendly Tasks](#12-paragraph-friendly-tasks)
- [14: Consistent Task Control Spacing](#14-consistent-task-control-spacing)

## 4-2: Smart Task Carry-Forward

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Make the task arrow carry stale work to today while preserving next-day movement for current and future task dates.

### Tasks

- [x] 1. Lock the date-target behavior and copy for past, current, and future selected dates.
- [x] 2. Centralize carry-forward target resolution so the action label and native move use the same rule.
- [x] 3. Update task and subtask arrow labels plus success/error feedback.
- [x] 4. Run frontend and type verification, then sync tracking and user-facing docs.
- [x] 5. Keep move confirmations to a single destination line, without a repeated description.

### Decisions

- A past selected date moves directly to the user's local today.
- Today moves to tomorrow.
- A future selected date moves to the day after that selected date, never backward to real-world tomorrow.
- Keep the familiar arrow icon, but make its tooltip and accessible name state the resolved destination.

### Notes

- The previous action always added one day to the selected date, so stale work could remain stale after several clicks.
- `src/taskCarryForward.ts` now owns the destination rule used by `useTasks`, task/subtask labels, and App feedback.
- Verification: `npm run build:frontend`; focused TypeScript compilation plus four fixed-date assertions covering past, today, future, and month-boundary movement.
- Repository-wide `tsc --noEmit` remains blocked by pre-existing Star Focus typing errors recorded in `docs/bugs.md`.

## 4-5: Task Copy, Paste, And Agent Handoff

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Let users move an individual task or step through the clipboard and turn it into a ready-to-run agent prompt from the task row.

### Tasks

- [x] 1. Define a portable task checklist format, parser, and execution-prompt template.
- [x] 2. Add native text clipboard read/write support with least-privilege permissions.
- [x] 3. Add direct `Copy` and `Prompt` actions to tasks and subtasks with accessible feedback.
- [x] 4. Add a `Paste` action beside New Task that recreates a task and its steps as unchecked work.
- [x] 5. Verify formatting, parsing, compact layout, frontend/native builds, and the installed app.
- [x] 6. Update product documentation and project tracking.

### Decisions

- Copy one item from its own row; avoid a selection mode until multi-item handoff is explicitly needed.
- Use portable Markdown checklist text for normal copy, including only the selected task's current-day steps.
- Paste resets task and step status to unchecked so duplication never silently creates completed work.
- Generate agent prompts locally from a fixed execution template; exporting a prompt does not call an AI provider.
- Keep clipboard access limited to plain-text read and write commands.

### Notes

- The visible Copy/Paste controls from this slice were later replaced by native focused-field shortcuts in [4-13-native-copy-paste-shortcuts](#4-13-native-copy-and-paste-shortcuts); prompt export remains active.
- The row already wraps its action strip at compact widths, so named actions can remain discoverable without squeezing task text.
- Compact Playwright QA at `460x640` showed the old `430px` action-wrap threshold ignored the width consumed by collapsed rails; the structural breakpoint now wraps task actions at `520px`.
- Verification: checklist round-trip and prompt-template smoke checks, `npm run build:frontend`, 13 passing native tests, compact Playwright task/subtask inspection, release app build, signature verification, exact installed-bundle comparison, and an unchanged task-archive checksum after relaunch.
- Repository-wide `tsc --noEmit` still reports only the pre-existing Star Focus renderer/archive-limit errors recorded in `docs/bugs.md`; no new task-handoff type errors appeared.
- Installed rollback: `/private/tmp/sticky-todo-install.JrnmRc/Sticky Todo.app`.

## 4-11: Task Step Action Clarity

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Make manual step entry and AI task breakdown immediately distinguishable in compact task rows.

### Tasks

- [x] 1. Confirm the icon-only AI action is ambiguous beside the manual `+ Step` control.
- [x] 2. Give manual step entry and AI breakdown distinct plus and branching-hierarchy icons.
- [x] 3. Preserve accessible names, tooltips, and compact action-row behavior.
- [x] 4. Build the frontend and update repository tracking.

### Decisions

- Use a plain plus for direct manual step entry and a branching hierarchy for splitting a task into generated steps.
- Keep both actions icon-only at rest; expose their full labels through hover text and accessible names.
- Use a quiet violet tint only as secondary reinforcement for the AI action; icon shape carries the primary distinction.

### Notes

- The user-provided compact screenshot showed that the sparkle did not communicate task decomposition clearly enough beside the manual step action.

## 4-13: Native Copy And Paste Shortcuts

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Use standard macOS copy and paste behavior in editable text without adding clipboard buttons to the sticky-note interface.

### Tasks

- [x] 1. Remove the visible task Copy and composer Paste controls.
- [x] 2. Add native Edit menu responders for Command-C and Command-V.
- [x] 3. Keep deterministic agent-prompt export while removing general clipboard-read permission.
- [x] 4. Verify frontend and native builds, reinstall the app, and update project records.

### Decisions

- Clipboard behavior follows the focused editable field: click a task to edit it, then use the normal selection and Command-C / Command-V flow.
- Do not add replacement icons, buttons, shortcut hints, or other layout chrome.
- Keep the Prompt action because it generates a structured agent brief rather than duplicating ordinary copy behavior.
- Retain only clipboard write permission for Prompt export; normal text paste is handled by the macOS first responder.

### Notes

- This follow-up supersedes the visible Copy/Paste controls introduced in plan `4-5`; its prompt-export behavior remains active.
- Verification: `npm run build:frontend` and 20 passing native library tests.
- Rebuilt and reinstalled version 2.0.4 at `/Applications/Sticky Todo.app`; the installed executable checksum matches the signed release bundle.
- Runtime verification confirms the native Edit menu exposes enabled Copy and Paste commands with the standard `C` and `V` Command-key equivalents while the task composer is focused.
- The prior installation remains available at `/private/tmp/Sticky Todo.previous-before-native-clipboard.app`.

## 4-14: Task And Subtask Reordering

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Let users directly reorder a day's tasks and the current-day subtasks within each task while preserving Markdown order.

### Tasks

- [x] 1. Add a visible, compact drag handle to editable task and subtask rows.
- [x] 2. Reorder top-level tasks without separating them from their subtasks.
- [x] 3. Constrain subtask reordering to the current parent task.
- [x] 4. Persist the resulting array order through the existing debounced Markdown save path.
- [x] 5. Add keyboard Arrow Up and Arrow Down reordering from the focused handle.
- [x] 6. Verify the production build, rendered compact layout, pointer drag, keyboard movement, and saved payload.
- [x] 7. Build, signature-check, install, and relaunch the macOS application bundle.

### Decisions

- Use the existing task-array order as the source of truth, so no Markdown schema or native command changes are needed.
- Dragging a top-level task carries its complete current-day subtask group with it.
- Subtasks cannot be dragged into another task or mixed with read-only subtasks from other dates.
- Keep the handle visible at low emphasis and show a precise insertion rule during a drag.

### Notes

- `npm run build:frontend` passes.
- Isolated Playwright verification at `460x640` confirmed top-level pointer reordering, subtask Arrow Up reordering, and the matching debounced save payload without reading or writing the real task archive.
- Installed version `2.0.4` at `/Applications/Sticky Todo.app`; strict signature verification passes, the installed GUI checksum matches the release bundle, and the `todo-sticky` process remains running after relaunch.
- The previous installation is recoverable at `/private/tmp/Sticky Todo.previous-before-task-reorder.app`.

## 4-15: Task Action Icons And Structured Step Flow

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Make task actions compact and consistent while preserving parent-child structure when copying, focusing, or carrying a step forward.

### Tasks

- [x] 1. Replace text actions with a consistent icon-only set and keep Focus last.
- [x] 2. Give subtasks Copy, Focus, Delete, and Push actions.
- [x] 3. Move the manual add-step control below the task group while keeping it aligned with the parent checkbox.
- [x] 4. Copy a parent with all current steps and a selected step with its parent context.
- [x] 5. Merge carried subtasks beneath their parent on the destination date.
- [x] 6. Add native regression coverage and verify compact rendered behavior.
- [x] 7. Build, install, and relaunch the macOS application.

### Decisions

- Use one 20px icon-button vocabulary with tooltips and accessible names; action order is Breakdown, Copy, Delete, Push, Focus for parent tasks and Copy, Delete, Push, Focus for subtasks.
- Keep Focus last as the terminal handoff action.
- Keep the add-step button outside the trailing action strip and vertically aligned to the parent checkbox regardless of subtask count.
- Treat the parent task text as the merge key when carrying individual subtasks across dates, matching the app's existing cross-date aggregation model.

### Notes

- The requested screenshot shows repeated `Prompt` text consuming most of the narrow action strip; the icon pass should restore task-text space without hiding essential actions.
- `npm run build:frontend` passes, and all 21 native library tests pass.
- Isolated Playwright verification at `460x640` confirms icon order and accessible labels, subtask Focus handoff, hierarchy-aware clipboard content, parent-aware push payloads, and exact add-button/checkbox alignment at `x=70px`.
- Installed version `2.0.4` at `/Applications/Sticky Todo.app`; strict signature verification passes, the installed executable checksum matches the verified bundle, and the GUI process remains running after relaunch.
- The prior installation is recoverable at `/private/tmp/Sticky Todo.previous-before-action-icons.app`.

## 4-16: Inline Task Action Flow

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Pack task actions into the unused space after the final text line and wrap the action group only when it cannot fit.

### Tasks

- [x] 1. Put task text, date context, and the action group into one shared inline-flow cell.
- [x] 2. Keep the complete icon group atomic so individual actions never split across lines.
- [x] 3. Preserve click-to-edit plus keyboard activation after changing the task-text element.
- [x] 4. Keep editing, status, drag, subtask indentation, and add-step alignment stable.
- [x] 5. Verify short, medium, long, and editing states at compact app widths.
- [x] 6. Build, install, and relaunch the macOS application.
- [x] 7. Right-align the atomic action group while preserving final-line packing and fallback wrapping.
- [x] 8. Build, reinstall, and relaunch the right-aligned follow-up.

- [x] 9. Extend blank-space click-to-edit through the text cell and stretch the editor to the right-side action group.

- [x] 10. Rebuild, verify, reinstall, and relaunch the expanded editing fix.

### Decisions

- The drag handle and checkbox remain fixed flex columns; only the text/action cell uses inline flow.
- The icon group follows the final text fragment when space permits and stays pinned to the right edge whether inline or wrapped.
- Do not clamp or truncate task text.

### Notes

- This replaces the compact rule that reserved a full second action row and right-aligned a small icon group inside it.
- Browser checks at `460px` and the `340px` minimum confirmed inline final-line packing, atomic fallback wrapping, exact text-column alignment after wrapping, and keyboard entry into edit mode.
- `npm run build:frontend` and `git diff --check` pass.
- Built, ad-hoc signed, checksum-matched, installed, and relaunched version `2.0.4`; the prior app remains at `/private/tmp/Sticky Todo.previous-before-inline-actions.app`.
- Follow-up browser measurements at `460px` and `340px` confirm every action group is flush with the content cell's right edge, remains contained, and follows the final text line without splitting; edit mode remains intact.
- Rebuilt, signature-verified, checksum-matched, installed, and relaunched version `2.0.4`; the pre-follow-up bundle remains at `/private/tmp/Sticky Todo.previous-before-right-aligned-actions.app`.

- 2026-10-03: Frontend build and diff checks pass. Isolated real-component browser checks at 340px and 460px verify task/subtask blank-space clicks, editor/button boundaries, Enter/Escape, independent action clicks, wrapped titles, and read-only rows. The follow-up native release build passed; version 2.0.4 was signature-checked, checksum-verified, installed, and relaunched on 2026-10-03. Rollback: `/private/tmp/Sticky Todo.before-20261003.app`.

## 4-17: Automatic Parent Completion

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Complete a parent automatically when its last unfinished current-day subtask is marked done.

### Tasks
- [x] 1. Update subtask toggling to persist parent completion in the same save.
- [x] 2. Verify completion, incomplete siblings, historical steps, and manual status behavior.
- [x] 3. Build, reinstall, and commit the change.
- [x] 4. Push to `origin/main` after destination-specific approval.

### Decisions
- Evaluate the selected date's editable subtasks, matching the existing per-date Markdown persistence model.
- Trigger only when a subtask is marked done; preserve existing manual parent status and reopening behavior.
- Leave historical archives and agent API semantics unchanged.

### Notes
- Existing uncommitted layout and maintenance work is preserved separately from this commit.
- Validation: `node tests/task-completion.cjs` passes nine hook/persistence scenarios; `npm run build:frontend` passes.
- Release: rebuilt and reinstalled version 2.0.4; verified bundle signature, executable checksum, and running installed process. Rollback bundle: `/private/tmp/sticky-todo-before-completion-3m3r651f/Sticky Todo.app`.
- User approved the destination-specific push; implementation commit `7184669` was pushed to `origin/main`.

## 4-18: Live Today Refresh

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Keep the Today marker accurate across midnight and app resume.

### Tasks
- [x] 1. Identify why an idle window retains the previous day's Today marker.
- [x] 2. Refresh the local date at midnight and on focus, visibility, and page restoration.
- [x] 3. Verify rollover, resume, navigation, clock corrections, and listener cleanup; build the frontend.

- [x] 4. Rebuild and reinstall the fix; prepare the scoped commit for the user-authorized push.

### Decisions
- Preserve the selected date and its tasks; show Go to today once that date is no longer today.
- Schedule against local midnight with a one-minute maximum interval to catch clock/timezone changes and missed resume events.
- Remove the timer and all listeners on unmount, including React StrictMode cleanup.

### Notes
- Validation: `node tests/calendar-rollover.cjs` and `npm run build:frontend`.
- User requested desktop reinstall and commit/push after the source fix.
- Release: version 2.0.4 rebuilt, signature/checksum verified, installed, and relaunched from `/Applications/Sticky Todo.app`. Rollback: `/private/tmp/sticky-todo-before-calendar-v6swr4_0/Sticky Todo.app`.

## 4-20: Visible Step Input And Tray Shortcuts

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Make manual step capture immediately available and expose tray keyboard shortcuts.

### Tasks
- [x] 1. Keep a bordered, labeled step field visible under every editable parent task.
- [x] 2. Support Enter and plus-button submission, continued entry, and Escape cancellation.
- [x] 3. Show the platform global toggle shortcut and add a native Quit accelerator.
- [x] 4. Verify frontend build, native check, and diff hygiene; update tracking and usage docs.

- [x] 5. Remove the lighter step-field fill so the existing paper background shows through its thin border.

### Decisions
- Preserve the compact plus-button alignment; use the existing paper colors and a visible focus ring.
- Do not autofocus every task field. Clicking plus focuses the field and submits any nonblank draft.
- Escape clears the step draft and blurs the field; blur alone preserves drafts.
- Display the existing global Toggle / Hide shortcut as menu text, avoiding a duplicate accelerator handler. Quit uses CmdOrCtrl+Q.

### Notes
- `npm run build:frontend`, offline `cargo check`, and `git diff --check` pass.
- Isolated browser checks at 340px and 460px verify visible step entry, Enter submission, and Escape cancellation. Native menu appearance and live desktop interactions have not been visually verified. Published in v2.1.1; the installed app can update through Settings.

- Follow-up after 2.1.1: step inputs now have transparent backgrounds, preserving the underlying paper shading. Frontend build and diff checks pass; this styling follow-up is published in v2.1.2.

## 4-21: Pointer Task Reordering

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Replace unreliable native HTML dragging with captured pointer gestures and explicit keyboard focus.

### Tasks
- [x] 1. Trace the existing drag handles, order mutation, and persistence path.
- [x] 2. Use captured pointer events with a movement threshold, insertion markers, edge scrolling on movement, and cancel handling.
- [x] 3. Explicitly focus clicked handles for Arrow Up/Down reordering.
- [x] 4. Verify actual mouse movement and persistence payloads at 340px and 460px.
- [x] 5. Document the remaining desktop verification boundary.

### Decisions
- Start dragging after four pixels of motion. Pointer capture keeps events attached to the handle when the pointer leaves it.
- Keep parent groups intact and restrict step movement to the current parent.
- Escape, pointer cancellation, or lost capture clears the pending move. Release outside the list cancels.
- Keep the existing Markdown persistence path; no storage schema change.

### Notes
- User reports the installed HTML drag handles do not work. The exact macOS runtime cause remains unconfirmed; code presence and earlier browser tests were insufficient evidence of installed behavior.
- Isolated Playwright checks exercise real mouse movement, click then Arrow Up, step dragging, saved parent/step order, preserved children, cross-parent rejection, and Escape cancellation at both widths. Real task files are untouched.
- Frontend build and native check pass. Full TypeScript checking still reports the previously documented Star Focus errors, with no errors in the changed task components.
- Published in v2.1.1. Pointer behavior in the installed macOS app still requires desktop verification after updating.

## 4-25: Hover Step Entry

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Keep idle step entry quiet while preserving immediate pointer and keyboard access.

### Tasks
- [x] 1. Hide the empty input text and border until its row is hovered on fine-pointer devices.
- [x] 2. Reveal on keyboard focus or plus activation and keep nonempty drafts visible.
- [x] 3. Preserve the transparent background, layout, hit area, and touch-device visibility.
- [x] 4. Verify idle, hover, focus, plus, draft, and Escape states at 340px and 460px.

### Decisions
- Use opacity rather than removing the input: retain its hit area, tab order, and row height.
- Hover-to-reveal applies only when hover and a fine pointer are supported; other devices show the field.
- Keep text visible while focused or while a draft exists, so pointer movement does not hide work.

### Notes
- Real browser interaction checks and frontend build pass. Published in v2.1.3.

## 4-27: Inline Top-Level Task Entry

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Add a compact new-task box below the existing task list.

### Tasks
- [x] 1. Add an inline variant of the task composer and connect it to top-level task creation.
- [x] 2. Match the step field’s transparent fill, thin border, with the root field aligned to the root-task checkbox column.
- [x] 3. Support Enter submission, continued entry, Escape cancellation, and loading/error disabling.
- [x] 4. Build the frontend and update usage and tracking docs.

### Decisions
- 2026-10-08: Remove the root-entry plus button and its width so the box starts at the root-task checkbox column, one level left of step-entry text. Keep hover/focus reveal and visible drafts.
- Reveal the empty field on hover or focus, preserve visible drafts and touch access, and label it Add task to distinguish it from the per-parent Add step row.
- Retain the existing top composer and empty-state flow; show the additional field after a nonempty list.
- Reuse the existing addTask callback, preserving selected-date storage behavior.

### Notes
- Frontend production build passes. Full TypeScript checking reports existing errors in Star Focus modules; no errors reference the changed components.
- Desktop visual and interaction checks have not been run. Published in v2.1.4; the installed app can update through Settings.

- 2026-10-08 alignment correction: frontend build and diff checks pass; published in v2.1.5.

## 4-33: Completion And Cumulative Rollover

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Complete whole task trees and keep unfinished past work visible on Today behind an aligned horizontal disclosure bar.

### Tasks
- [x] 1. Cascade parent completion through editable descendants and keep reopened parents consistent.
- [x] 2. Project unfinished earlier dates into Today without duplicating or migrating stored tasks.
- [x] 3. Preserve original dates, IDs, completed archive rows, and Diane receipt keys when editing carried work.
- [x] 4. Add a flat collapsible bar and origin labels, keeping ordinary row alignment.
- [x] 5. Follow Today across midnight/resume, flush pending saves, and reject stale loads.
- [x] 6. Handle unavailable archives without suppressing readable work.
- [x] 7. Verify completion, rollover/persistence, browser layout, and native extraction; update tracking docs.

### Decisions
- Automatic rollover is a Today projection over original Markdown sections. Completed roots stop carrying; older dates remain available through the calendar.
- Labels use “From yesterday” and otherwise the full original ISO date, avoiding year ambiguity.
- Existing historical “All” subtasks remain read-only context, separate from the editable task tree.
- Reordering persists within original dates. The shared bar defaults expanded; no cards or extra indentation.
- Explicitly browsed dates remain selected at midnight; an open Today view advances.
- Publication followed in [4-34-publish-2-1-9](releases-and-upkeep.md#4-34-publish-2-1-9). No local installation or real-task data migration.

### Notes
- Passed: frontend build; task-completion, task-rollover, calendar-rollover, update-persistence; narrow browser alignment/disclosure/edit/complete/delete/reload checks; 25 native unit tests.
- Full TypeScript check retains 16 existing Star Focus errors, with no errors in changed modules.
- Browser fixtures use localStorage and API stubs, never the user's task archive.

## 4-38: Remove Step Plus

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Remove the plus button from step entry without shifting its input.

### Tasks
- [x] 1. Remove the button, unused icon, ref, and button CSS.
- [x] 2. Preserve field alignment with an inert spacer and retain Enter/Escape behavior.
- [x] 3. Update usage documentation and verify the frontend build.

### Decisions
- Keep existing hover/focus/draft visibility behavior.
- Installed locally via [4-39-local-install-step-entry](desktop-shell.md#4-39-local-install-of-step-entry-change); publication remains separate.

## 4-41: Finish Promises

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Add optional finish criteria, persistent deadlines, bounded AI breakdown, and explicit review in existing rows.

### Tasks
- [x] Persist finish metadata and stopped status through Markdown, aggregation, carry, and agent extraction.
- [x] Add inline sentence/deadline editing, urgency badges, review and overdue controls.
- [x] Guide existing AI breakdown using the promise and deadline.
- [x] Verify persistence, completion, date boundaries, and compact UI.
- [x] Build, back up, reinstall locally, and verify the review bundle.

### Decisions
- Separate worktree/branch; main retains reliability fixes only.
- Existing title editing remains available; selecting a row reveals inline controls.
- Deadline changes/removal record history; moving work never changes its deadline.
- Stopped is distinct from completed and excluded from future carry-over.

### Verification
- Full TypeScript checking; 27 native tests; completion/persistence, loading, rollover, midnight and DST checks pass.
- Isolated Chrome verifies finish editing, deadline/history persistence, review/revise/complete/stop, carry-forward metadata, reload, and 350px layout. Pointer and keyboard reorder/persistence pass at 350px and 460px; native pointer acceptance remains unverified.
- Optimized local bundle builds and passes strict deep signing. Rust 1.99.1 emitted nonfatal debug-stripping warnings about its `rust-objcopy` LLVM library; app linking/bundling/signing succeeded.

### Local installation
- Installed and launched `/Applications/Sticky Todo.app`, local version 2.1.10; no public release.
- Verified exact bundle hashes and strict deep signature; all 56 checked task-file hashes remained unchanged.
- Rollback app: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-finish-s48ginaw/Sticky Todo.app`.
- Feature worktree: `.worktrees/finish-promises`, branch `feature/finish-promises`; feature is not merged into main.
- User review pending; native pointer behavior is still a manual acceptance item.

- Durable checkout was recreated at the same feature commit because a direct cross-volume move is unsupported. The detached `/private/tmp/todo-finish-review` checkout retains build/test artifacts.

### Completed follow-ups

<a id="4-41-1-finish-ghost-suggestions"></a>

### 4-41-1: Finish Ghost Suggestions

**Goal:** Make defining enough easier with reversible grey suggestions and minimal date controls.

#### Tasks
- [x] Replace blank Done when editor with What would be enough and contextual AI ghost text.
- [x] Tab accepts; typing overrides; clearing restores the cached suggestion; Escape cancels. Never persist unaccepted suggestions or overwrite typed text when AI responds.
- [x] Keep one editor open and save dates without a separate Save/Cancel row; scope/stop actions appear only for overdue commitments or review.
- [x] Verify type checking, native tests and isolated interaction checks.
- [x] Set and verify the installed OpenRouter profile to deepseek/deepseek-v4.1-flash.
- [x] Build and reinstall locally with a rollback backup.

#### Decisions
- Request one short suggestion when the user opens the finish editor, using the configured provider; ordinary task capture never waits for AI.
- Cache only within the task component; keep suggestions outside persisted task metadata until accepted.
- Provider errors leave manual editing available. No Use this/Edit buttons.

#### Verification
- Full TypeScript checking, 27 native tests and both finish-workflow browser suites pass. Verified async suggestions cannot overwrite typing, Tab acceptance, clear/reappear, Escape, explicit deletion and date auto-save at 350px.
- OpenRouter unversioned `deepseek/deepseek-v4.1-flash` verified against its model page and a successful short synthetic API request. Active and saved OpenRouter profiles now match.
- Reinstalled and launched the optimized bundle; exact hashes and strict signature pass, all 56 task-file hashes unchanged.
- Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-ghost-e9ml2_rf`. No public release or merge into main.

<a id="4-41-2-outcome-due-presentation"></a>

### 4-41-2: Outcome / Due Presentation

**Goal:** Present finish metadata consistently in two stable inline rows.

#### Tasks
- [x] Use Outcome / Due labels with fixed label/value alignment in display and edit states.
- [x] Single-click selects; double-click or Enter edits the title.
- [x] Show grey suggestions and No date on selection; hide unsaved metadata when unselected.
- [x] Keep Tab acceptance, typing/clearing, explicit review and persistent deadlines.
- [x] Verify browser interactions, dates, build and locally reinstall.

#### Decisions
- Selecting a task can request an ephemeral outcome suggestion using the configured provider; manual editing remains independent.
- Saved Outcome / Due rows remain visible when unselected. Date labels use Today, N days overdue, or weekday/month/day without redundant By/Due text.

#### Verification
- TypeScript and date-boundary tests pass. Both browser finish suites pass, including single-click selection, double-click title editing, suggestion overwrite/clear/Tab, hiding unaccepted metadata, review and carry-forward persistence.
- Inspected 350px selected-row screenshot; Outcome / Due align consistently.
- Optimized app installed and launched; strict signature and exact bundle hashes verified, all 56 task-file hashes unchanged.
- Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-outcome-due-l1es1k83/Sticky Todo.app`. Remains on feature/finish-promises; no main merge.

#### Outcome editor edge refinement
- [x] Match the title editor: transparent surface, no rounded box or resize grip, one accent underline, and no offset double focus ring. Keep value text aligned with its display position.
- [x] Verify visually and reinstall the local review bundle.

## 4-48: Earlier Tasks And Note Materials

**Parent:** [4-ready-shell-and-ux-path-pass](desktop-shell.md#4-ready-shell-and-ux-path-pass)
**Status:** completed
**Goal:** Drag earlier work into Today and try optional glass materials in a locally installed branch build.

### Tasks
- [x] 1. Support dropping earlier roots into Today, including empty Today, with hierarchy, metadata and safe persistence.
- [x] 2. Add Paper, Frosted glass and Liquid glass choices with local persistence and compact accessible controls.
- [x] 3. Verify reorder boundaries, save failures, reload, material selection and compact layouts.
- [x] 4. Build, back up the installed app and data, install locally, and verify launch/data integrity.

### Decisions
- Branch `feat/earlier-tasks-materials`, isolated worktree based on `8a35ddc`; existing main/demo edits stay untouched. No public release or main merge.
- A person glances at this small warm note beside daytime work; light glass keeps brown ink and restrained warm highlights readable.
- Glass is an opt-in rendered material inside the opaque native window, respecting the documented macOS compositor limitation. No continuous decorative animation or new dependencies.
- Moving an earlier task changes Markdown date ownership. Write Today before removing its source, retain failed-write recovery, and keep completed archived siblings intact.

### Verification
- TypeScript, all 12 Node regression suites, existing pointer/keyboard reorder and Settings layout checks pass. New browser coverage passes at 340/460/1000px, including full-tree date promotion, empty Today, Escape, keyboard, direct Move and persisted material choice. Visual screenshots checked for readability.
- Exact production assets also pass the full shell suite (capture, Undo, Retry, planning and 200% text) and all five Settings sections keep stable geometry. Optimized macOS app build succeeds with the previously documented nonfatal rust-objcopy warning.
- Installed and launched `/Applications/Sticky Todo.app` as local version 2.1.14. Strict deep signature validation and exact bundle hashes pass. All 56 task-file hashes are unchanged after launch.
- Rollback app, native state and task archive: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-materials-5e70qvc2`. Installation report is stored there.
- Source remains on `feat/earlier-tasks-materials`; no merge, push, tag or public release. Main's existing uncommitted demo/docs work remains untouched. Physical drag and material preference acceptance are for the user's installed-app review.

### Accepted integration
- 2026-10-23: User approved the installed preview and requested merge, pruning and release. Main fast-forwarded to `7e6ff6d`; publication and cleanup continue in [4-49](releases-and-upkeep.md#4-49-publish-2-1-15).

## 12: Paragraph-Friendly Tasks

**Status:** completed
**Goal:** Make existing task/subtask capture, editing and storage paragraph-friendly on Mac and Android, review minimal copy, and reinstall verified builds.

### Tasks
- [x] 1. Inspect desktop/phone capture, display and Markdown round trips.
- [x] 2. Add growing multiline desktop inputs and phone newline capture; retain task hierarchy.
- [x] 3. Preserve paragraph text in both Markdown codecs.
- [x] 4. Verify paragraph persistence, editing, layout and self-explanatory UI on both clients.
- [x] 5. Back up and reinstall Mac; deliver signed Android update (no device attached).

### Decisions
- Keep existing task/subtask model, dates, focus and sync contract.
- Enter inserts a paragraph line; desktop Cmd/Ctrl+Enter and explicit Add/Save commit. Existing edit blur-save and Escape cancellation remain.
- Optional escaped `sticky-todo:text` JSON metadata preserves multiline text, including checklist-like prose, with a first-line Markdown preview. Both clients decode it; old single-line records remain unchanged.
- Keep accessible names, actionable errors and consequential warnings. Remove redundant capture/suggestion/outcome copy within task flows.

### Review and verification
- Browser: paragraph capture/edit/save/step creation, preserved whitespace and no horizontal overflow at 340/460/1000px; existing task interaction suite passes.
- Phone: full suite passes 64 tests including optional visual captures; paragraph create/edit/reload, Markdown nesting, sync acceptance and keyboard + 150% text checks pass. Analyzer clean. Screenshots: `output/playwright/paragraphs/`.
- Native: 37 tests cover Markdown/API round trips; 19 Node suites and 16 backend tests pass. Backend revision `sticky-todo-sync-00011-jbv` serves all traffic and health responds successfully.
- Deployment uses the existing authenticated `user-review` cloud configuration. No account permissions or record schemas changed; live user sync was not exercised.
- No physical Android device is attached. Deliver the signed update APK; physical-device installation remains unavailable.

### Delivery
- Mac: final signed bundle installed at `/Applications/Sticky Todo.app` and running; source/installed hashes match. All 56 task files and native settings unchanged after launch. Installed CLI creates/extracts multiline task and nested-step text correctly in a disposable archive. Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-paragraph-install-20261031-014548`.
- Android: `release/todo-sticky.apk`, version 2.1.15+8 / code 2008, 19,491,291 bytes. SHA-256 `c650093154dc819ccc5d071636393c3d4a25e8de68e89e620d32fea2d05bb1e4`; signature matches the previous release certificate. Physical phone installation requires a connected device or opening this APK on the phone.
- Receipts: `output/paragraph-delivery/{macos-verification,apk-verification}.json`. Previous APK preserved alongside them. No public app release or task-data migration.

## 14: Consistent Task Control Spacing

**Status:** completed
**Goal:** Align drag grips, checkboxes and first-line task text consistently on Mac and Android, then rebuild both apps.

### Tasks
- [x] Review the prior equal-gap fix and current paragraph/mobile layouts.
- [x] Use stable visual offsets independent of hit targets, shared phone grips and text-scaled vertical alignment.
- [x] Verify compact/wrapped/step layouts and drag/checkbox behavior.
- [x] Reinstall Mac with backup; build same-key Android +10.

### Decisions
- Preserve desktop 24px hit areas and the established 8px root-task visible spacing; remove paragraph-only margin/padding differences and fix flex sizing.
- Phone root/daily/Earlier grips share a six-dot painter inside 44px targets. Optical gap is 16px to the checkbox/title, with first-line alignment scaling with text. Nested rows share checkbox/title spacing and intentional indentation; action/history offsets follow the actual leading controls.
- No task/status/storage changes or added helper text. Existing deployment documentation changes remain intact.

### Verification
- Desktop browser geometry at 340/460/1000px: root visible gaps 8px/8px and step gaps 8.5px/8.5px, with 24px hit areas. Production build and TypeScript pass.
- Android analyzer and all 86 tests pass, including earlier drag and workflow checks. Normal/enlarged screenshots reviewed; nested no-handle steps retain a 12px text indent relative to the parent.
- Mac rebuilt, installed and launched; signature/bundle match and all 56 task files/settings unchanged. Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-spacing-install-20261101-120854`.
- Android production +10 / 2010 rebuilt at `release/todo-sticky.apk`, 19,622,447 bytes; original certificate verified. SHA-256 `b42f18bd56414ce5c69a5ca7689a75dd1314b991d09fd67d2cbc9bbdc82350ba`.


### Source publication and rebuild — 2026-11-01

- User requested remote pull/merge, commit/push and a production APK rebuild.
- Fetch confirms origin/main is still ba07999, matching the local base; there is no incoming merge to resolve. Preserve the completed production deployment records and clarified project-goal scope alongside the spacing changes.
- Rebuild from the committed source using the existing +10 production version and original key; no feature changes or preview signing.

### Completed follow-ups

Historical implementation and verification records; the current behavior is described in architecture and README.

<a id="14-1-compact-phone-grip"></a>

### 14-1: Compact Phone Grip

**Goal:** Remove wasted space before the phone drag grip and tighten the aligned task controls.

#### Tasks
- [x] Narrow the grip to 24px, checkbox slot to 40px and root left inset to zero when a handle exists.
- [x] Use 12px optical gaps and retain first-line vertical alignment and parent-relative step indentation.
- [x] Verify phone drag/layout behavior and screenshots.
- [x] Rebuild original-key Android +11 for delivery.

#### Decisions
- User prefers compact alignment over wide blank targets. Keep full row-height drag targets, accessible names, and the existing task behavior.
- Root text starts at 66px instead of 104px; visible dots start at 14px instead of 44px. Today and Earlier use the same shared grip.

#### Verification
- Analyzer/formatting and all 86 tests pass; nine screenshot/workflow checks pass with normal/enlarged text. Notes and expanded child-row screenshots reviewed.
- Delivered original-key production +11 / 2011 at `release/todo-sticky.apk`, 19,622,447 bytes; signature/alignment verified. SHA-256 `ead9d78c79309b242927712faa7f7df113d317a2a3e5e1d075901ad9f6edcc37`.
