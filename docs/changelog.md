# Changelog

## 2026-12-31 — Mac backups and docs upkeep

- [fix] Mac: earlier app copies in `Dockit Install Backups` are renamed to `.app.previous`. One had been opened and asked for Documents access. [Bug](bugs.md#2026-12-31--a-backup-copy-of-the-mac-app-was-opened)
- [infra] The app in `/Applications` (executable `92902e1f…`) already matches `7d2f5c7`, so it was not rebuilt. The interface equals a clean build apart from one licence comment, and text from the last native change is in the executable.
- [infra] Deleted the Mac debug and phone build caches and 14 old app copies. Earlier entries that name a previous app in `Dockit Install Backups` now refer to its saved data only; the app to roll back to is in `storage-20261229-182618`.
- [infra] Deleted the 38 `sticky-todo-before-*` folders from `~/.codex-accounts/app/.tmp`. Earlier entries and plans that name one as a rollback refer to a copy that no longer exists. All 70 distinct note versions in them (54 weeks, August 2024 to March 2026) are saved with checksums in `~/Library/Application Support/Dockit Install Backups/sticky-todo-notes-2024-08-to-2026-03`.
- [docs] Plan 9 moved to [history](history/releases-and-upkeep.md#9-folder-cleanup). Two finished to-dos closed and ten links to removed installers dropped.

## 2026-12-29 — Android 3.0.12 test APK

- Built ARM64 release 2059 from `7d2f5c7` with Flutter 3.47.8 and the shared account service. Saved to `../pipedreams/Dockit.apk` with the previous 3.0.11 APK in `../pipedreams/output/client-release-20261229-190355/`. [Verification](plans/33-tasks-projects-focus.md#verification)

## 2026-12-29 — Mac Application Support storage

- New Mac notebooks use Application Support. Preserved explicit overrides and the implicit Documents fallback for existing notebooks. Kept the existing account namespace during relocation.
- Migrated the active notebook, native settings, Focus and sync preimages. Preserved the original data and previous app separately. [Storage verification](plans/4-9-data-history-recovery-and-merge.md#mac-notebook-relocation)

## 2026-12-29 — Shared capture and notebook controls

- Web and Mac. Reuse task capture above Projects. Add projects or routines without scrolling. Keep separate drafts when switching type. New entries appear first.
- Web and Mac. Settings groups use icons, a stable footer, a language selector in Style and sync status in Storage. Focus follows the note material with a remaining-time ring. Reduced motion keeps the static state cues.
- All clients. Remove separate Ideas capture from Tasks and Projects. Existing local-only drafts can be added to a day from Settings. No automatic upload.

## 2026-12-29 — Dockit menu in the footer

- Web and Mac now keep the Dockit mark and sync badge at bottom left. Settings opens over the current page, including during Focus. The three tabs share the remaining width equally. Five browser workflows, 43 Node suites and strict translation checks passed.

## 2026-12-29 — Full-page Projects and Focus

- Replaced the project drawer, Mission Control rail and modal Focus screen on web and Mac. All three tabs remain visible and keyboard accessible. Project details stay under Projects. Preserve capture drafts between top-level pages.
- Choose work directly in Focus. Keep the timer and session actions above the orbital map. Leaving the page preserves the session. Refined Chinese Focus messages and retired old overlay prompts from the shared catalogs.

## 2026-12-29 — Phone-style daily controls

- Mac reinstalled and reopened. [Verification](plans/33-tasks-projects-focus.md#verification). The previous bundle and data are in `~/Library/Application Support/Dockit Install Backups/3.0.0-20261229-164702`.

- Web and Mac. Search and Progress flank the date. The Dockit menu groups Settings, Finished, Account & sync, display language and app switching. The eye toggles closed tasks. Keep Plan, Music, Ideas, screenshot capture and the active timer.
- Set consistent outer margins and control gaps. Align meeting labels with task titles, soften the Liquid reflections and give Add a fixed-size plus icon. Phone clients unchanged.

## 2026-12-29 — Compact notebook navigation

- Web and Mac use the released phone's note, flag and moon icons. Three equal targets span the bottom edge. The active timer stays visible. The secondary actions sit just below capture or above the archive and project views.
- The progress ring shows the day's count and still jumps to the first unfinished task. Ideas and screenshot controls share one size. No Flutter changes.

## 2026-12-29 — Project activity and linked work

- [fix] Restore keyboard focus as the archive closes so immediate task input keeps the next keystroke.

- Capture ideas locally and promote them once. Match clear project references and keep ambiguous input unassigned. Mynit #39 assigns new meeting groups without changing existing corrections.
- Open confirmed Shiprite requests from the task. Recover creator-owned hosted receipts in the selected workspace. Shiprite #150 supplies the corresponding host support.
- Share measured Focus time and project IDs on compatible hosts. [Plan 33](plans/33-tasks-projects-focus.md) records the isolated native run, hosted fixture and client checks.

## 2026-12-29 — Tasks, Projects and Focus

- [test] Aligned Dart formatting with Flutter 3.47.8 and refreshed the source inventories after the first Android CI check.

- [feature] All four clients show project progress, a next action and concise Shiprite status. Explicit project prefixes link captured tasks. Follow-up and approvals open in Shiprite.
- [feature] Apply a daily plan and focus on a human task. Retained sessions measure active time on this device. [Plan and verification](plans/33-tasks-projects-focus.md)

## 2026-12-26 — Escape closes the Shiprite panel

- [fix] Web/Mac: Escape closes the Shiprite panel and returns focus to its button after Open in Shiprite, Stop or Reconnect. Those buttons are disabled while they work, which sent focus to the page. [Cause](bugs.md#2026-12-26--shiprite-panel-focus)
- [test] `check-diane-ui` presses Escape with focus lost to the page; it failed before the fix.
- [infra] Mac: `d27fd4c` built through `scripts/release/tauri-build.js` with the 23 December settings (ad-hoc signature, no updater package) replaces that build in `/Applications` on the owner's Mac, still numbered 3.0.0. Executable SHA-256 `f9c5b7fd…`. Dockit was restarted: the interface finished loading, and notes and settings files are unchanged. Its screens were not reviewed. The old app, notes, settings and web storage are in `~/Library/Application Support/Dockit Install Backups/3.0.0-20261226`. Web is not published.

## 2026-12-26 — Two-level folder structure

- [infra] Tests are in `tests/unit` and `tests/browser`, scripts in `scripts/release` and `scripts/translations`, and README recordings in `assets/demo`. npm commands are unchanged. [Plan 9](history/releases-and-upkeep.md#december-26-two-level-structure)
- [docs] 69 finished plans moved, with their full text, into nine topic files in `docs/history/`; `docs/plans/` keeps 23. Links and anchors follow. Commands inside older entries keep their original paths.
- [infra] Removed 37 exported icon copies, 18 uncited screenshots, two duplicate test wrappers and the root `src` symlink. Ten finished worktrees were also removed after their evidence was copied to `output/`.
- [test] New `check-diane-ui` replaces two Shiprite checks that no runner used, one of them already failing. 42 Node suites, all 26 browser checks, 91 plugin tests, 290 phone tests, 20 backend tests, the strict translation checks, the type check and the web build pass. The Mac app 3.0.0 builds from the new script path (ad-hoc signature); its bundled CLI passes the MCP smoke test. It was not opened or installed, and no tagged release was run.

## 2026-12-23 — Shiprite plugin 0.1.29

- [infra] Plugin 0.1.29 carries the album history, plus the follow-ups grouped by project and smoothness fixes merged since 0.1.28. The backend part stays 0.1.6, so the task brief is hidden until its server release. Archive SHA-256 `cc94d9bdadb961adac5dc246fd7db7f8b2d48fc42532d70496cb809b8d25c90b` from `fe525dc`, pinned in Shiprite.
- [infra] Installed on the owner's Mac in the Shiprite app, built from the version installed on December 22 plus this package only. The Shiprite web workspace does not include Dockit. The installed app has not been opened yet.
- [fix] Shiprite's build rejected an unused `onAddTask` prop in the plugin's task list; removed. The plugin's type check now has the same unused rules (`noUnusedLocals`, `noUnusedParameters`).
- [test] 91 plugin tests, the translation release checks and Shiprite's own type check pass. In Shiprite's full-app review page, exclusions, paging and a reload work with stand-in data.

## 2026-12-23 — Android 3.0.11 (2058)

- [infra] Android 3.0.11 (2058) carries the album history: ARM64 release APK of `c499ec1` (merged as `66fdf4a`) plus the version bump, Flutter 3.47.8, `SYNC_SERVER_URL=https://dear-diane-202610-api.web.app` and `DIANE_SHARED_CUTOVER=true`. Original release certificate (`1940ced6…`), 16 KB aligned, same permissions as 3.0.10, SHA-256 `acb148a2382e8cbc96bcedec9669a1c4a28eda67f805a7d02f265458775a6cee`; copied to the pipedreams folder as `Dockit.apk`, with 3.0.10 (2057) kept in its `output/client-release-20261223/`.
- [test] On an Android 15 emulator it installed over 3.0.10 and kept a task; the Music screen opened, and asking for albums signed out showed the setup message. Signing in, a real batch and paging were not tried on a device.

## 2026-12-23 — Regenerated albums are new, and earlier ones stay

- [feat] Web/Mac, phone and the Shiprite plugin: Regenerate excludes every album already suggested, and the request says so outright. Before, web and Mac remembered 12 albums until a reload, the phone until the Music screen closed, and the plugin none. Deluxe or remastered editions count as repeats. If a reply holds nothing new, the app asks once more.
- [feat] Every batch is saved on the device with its time and tasks. ‹ 2/3 › in the album panel (arrow keys too), or a swipe on the phone, goes back through them, also while more are being found.
- [ux] Opening the panel shows the day's latest batch instead of asking again. Ticking off or adding a task no longer discards the albums. The footer names the batch's time and task instead of the provider.
- [test] New `album-history` Node suite, `check-album-history` browser check and `album_history_test.dart`. All 41 Node suites, 91 plugin tests and 290 phone tests pass. Not tried with a real model.
- [infra] Published `https://dockit.pipedreams.work/app/` from the previous live source (`26fad98` plus the sign-in language) and only this change, so the task brief and grouped meeting follow-ups on main stay unreleased. The rebuilt base matched all 79 live app files first; it needs `npm ci`, because a drifted `node_modules` gives different bundles. Hosting version `b08aeded3210572c` (release `1797999617416000`), was `560d3755777ac1f1`; roll back by releasing that version. Landing page unchanged. The browser check passes on the live page with fixture data.
- [infra] Mac: `bd90400` built as before (ad-hoc signature, no updater package) replaces the 22 December build in `/Applications` on the owner's Mac, still numbered 3.0.0. Executable SHA-256 `52195cf0…`. Dockit was open and was not restarted, so the new build starts at the next launch, which has not been checked. The old app is in `~/Library/Application Support/Dockit Install Backups/3.0.0-20261223`.

## 2026-12-22 — Android 3.0.10 (2057) and the Mac app

- [fix] The phone's account title shrinks to fit beside the new language globe; it was cut to "pipedreams acc…" at 411 dp.
- [infra] Android 3.0.10 (2057): ARM64 release APK of `main` at `0d836c3` plus the title fix, Flutter 3.47.8, `SYNC_SERVER_URL=https://dear-diane-202610-api.web.app` and `DIANE_SHARED_CUTOVER=true`. Original release certificate (`1940ced6…`), 16 KB aligned, SHA-256 `010d7f8c29263f006c00b85301529ad7861fd1e1d94779deb2950ce1c93f3fcd`; copied to the pipedreams folder as `Dockit.apk`, with 3.0.9 (2056) kept in its `output/client-release-20261222/`. Besides the sign-in language it carries the task brief and meeting follow-ups grouped by project, which the web does not have yet.
- [infra] Mac 3.0.0 replaces 2.1.22 in `/Applications` on the owner's Mac. The signing keychain's login item is missing, so this was built with `APPLE_SIGNING_IDENTITY=-` (ad-hoc, as 2.1.22 was) and `STICKY_SHARED_CUTOVER=1 VITE_SYNC_SERVER_URL=https://dear-diane-202610-api.web.app`. No updater package: that needs `TAURI_SIGNING_PRIVATE_KEY`. The old app, its settings and web storage are in `~/Library/Application Support/Dockit Install Backups/3.0.0-20261222`.
- [test] 287 phone tests pass (11 skipped). On an Android 15 emulator 3.0.10 installed over 3.0.9, opened, and showed the language menu signed out. The Mac app opened and every note file was unchanged; its screens were not reviewed. Signing in was not tried on either.

## 2026-12-22 — Choose the language while signing in

- [ui] Web/Mac and phone: the signed-out account screen has the language control beside its title. It uses the existing display-language setting. The globe lines up with the sign-in button's edge.
- [infra] Published `https://dockit.pipedreams.work/app/` from the live commit `26fad98` plus only this change, so the task brief and grouped meeting follow-ups on main stay unreleased. Hosting version `560d3755777ac1f1`, was `46db05ba596809bb`; roll back by releasing that version. Landing page unchanged. The Mac and phone changes are in source only.
- [test] 40 Node suites and the phone account-screen tests pass. On the live page the choice changes the text and survives a reload at 1280 and 390 px.

## 2026-12-21 — Reduced motion no longer delays layout by a frame

- [fix] Web/Mac and the Shiprite plugin: the reduced-motion rule now sets `transition-duration: 0s` instead of `0.01ms`. The tiny duration made every element transition every property, so layout changes landed one frame late and a click in that frame could hit where a control used to be. Transitions that exist are still instant under reduced motion.
- [test] `check-materials-and-promotion` was flaky for that reason (a grip measured in the stale frame; the press hit the row, so the drop did nothing). It now asserts the list has no transition under reduced motion, aims the empty-Today drop at the zone's middle and releases only once the zone shows it is the target, failing at once with the pointer and layout if not. Before the fix the old drag missed 5 of 100 and 2 of 60 runs in parallel; after it, 0 of 100, and the updated check passed 40 of 40. All 26 browser checks, `npm test`, `tsc`, plugin tests (91) and build pass.

## 2026-12-20 — Phone rows read the task once with VoiceOver and TalkBack

- [a11y] iPhone and Android: a task row read its name twice plus a drag hint ("Reorder Book the room, Book the room, Drag to reorder"), because the grip's label and tooltip merged into the row's single screen-reader item. The row now reads the task (and its done-when line) once and keeps Move up, Move down and the level actions. The visible drag tooltip is unchanged; web, which labels a separate grip button, is unchanged.
- [test] New `row_semantics_test.dart` (fails without the fix); full phone suite 286 passed, analyze and format clean; `npm test` and `npm run check:translations:release`, with the two moved strings' contexts re-recorded. On the iPhone simulator (iOS 26.4) the accessibility tree shows each row once, e.g. "Collect the Q4 numbers".

## 2026-12-20 — Phone drafts the whole brief through the shared agent

- [feature] Phone: Draft brief through the signed-in shared agent now sends `suggestBrief: true` on `breakdown`, like web, and fills outcome, deliverable and up to six inputs from the reply's `brief` as well as done when from `finishSuggestion`. A host that answers only `finishSuggestion` still fills done when. [Plan 32](plans/32-proposal-to-run.md)
- [fix] Shiprite ([dear-diane#65](https://github.com/2Mars4096/dear-diane/pull/65)): the brief counts toward the 15,000-character handoff limit, so an oversized brief is refused with the existing 422 instead of making an oversized agent prompt.
- [test] New phone test for the shared brief draft and the older-host reply; `shared_agent_test` and `task_brief_test` pass, analyze clean. iPhone simulator run (iOS 26.4, debug build, signed out): stored brief, editor alignment, dependency and input edits saved, drag reorder with Undo. Per-client verification is recorded in plan 32.

## 2026-12-20 — Plan 32 final pass: alignment and docs

- [ux] Web/Mac: the selected task's project menu sits on the same label and value columns as Done when, Due and the brief, labelled "Project". It had sat in the label column with no label, and its larger text made the `6em` label column 6 px wider than the rows above. `check-task-brief` now asserts that every field row, the project menu included, shares one label edge and one value edge (it fails at 141 vs 135 px without the fix).
- [ux] Phone: a meeting's "Add all" centres on the title's first line instead of on the title and date together, keeping its 48 px target; the title sits where it does without the button, also with enlarged text. New widget test.
- [docs] Plan 32 records what shipped: inbox by project and the task brief on every client, the advisory ready check, the shared brief limits and the `briefs` host flag, and the deploy order before any client release (Shiprite, `backend/app.py`, meeting-summary). Context reviews for seven strings whose surrounding code moved, the source inventory and the Dart inventory were re-recorded.
- [test] On merged main: 40 Node suites, `tsc`, `npm run check:translations:release`, the drag, nesting, checkbox, brief, inbox, disclosure and interaction browser checks (`check-materials-and-promotion` timed out once under parallel load and passed alone), and 284 phone tests with `flutter analyze` and the format check.

## 2026-12-20 — Task brief on web and Mac

- [feature] Web/Mac: a selected task gets a Brief section under Due (closed by default, remembered): Outcome, Deliverable, the existing Done when, an Inputs checklist (add with Enter and stay, tick with Space, edit, remove) and Depends on (open tasks as chips with their state dot, removable). Stored as `finish.brief`; empty fields are omitted and an empty brief is removed. Saves, Undo and persistence are the ordinary task-edit ones. Collapsed rows get nothing new. [Plan 32](plans/32-proposal-to-run.md)
- [feature] Draft brief: one request through the per-task step-suggestion plumbing (native `llm_breakdown` with `draftBrief: true`; the shared agent's `breakdown` with the plugin's `suggestBrief: true`; task, steps, finish fields and up to eight meeting quotes). It fills only fields that are still empty and not being typed in, opens the brief, and shows "Brief drafted · Undo"; Undo takes back only values still as drafted. Errors stay on the section. Nothing else waits on it.
- [feature] Ready line, advisory: for a task with a brief, the first missing item (destination, deliverable, done when, open inputs, unfinished dependency) shows in the brief header, beside Start in the Shiprite popover and beside Assign in Settings. Start and Assign enable exactly as before. The dispatch body and the workspace assignment body gain `brief` as an added field; request IDs and assignment IDs are unchanged. Copy for agent adds Outcome, Deliverable and an Inputs checklist.
- [sync] Synced notebooks show the brief only when the sync host says `briefs: true` on its sync responses (missing = no; remembered per host); local-only notebooks always do. A 422 "Update Shiprite to save task briefs" hides the brief and stops sync like any other refusal. `finish.brief` and unknown finish keys are kept byte-for-byte on every path whether or not the UI shows; pulled briefs are shape-checked with the plugin's contract (texts ≤ 5000, ≤ 200 inputs and dependencies, ids ≤ 128, unknown brief keys kept).
- [backend] `backend/app.py` (separately configured Google service) accepts `finish.brief` with the same checks, still refuses other unknown finish keys, and reports `briefs: true` on `/v1/config`, `/v1/health`, `GET /v1/sync`, and `PUT /v1/sync/{key}` 200 and 409 bodies. **Needs a deploy before clients on that service can use briefs; not deployed.** The shared pipedreams host reports `briefs` through the plugin backend (PR #13) and stays false until Shiprite's task schema accepts `brief`.
- [ux] The Done when field label is now "Done when" (the existing "Done when…" key without its ellipsis, as in the plugin), so it no longer shares "Outcome" with the brief; its empty text is "Add when it's done". The label column widened to `max(54px, 6em)` so Deliverable and Depends on fit on one line; every brief row is 28 px on the same label and value edges as Done when and Due at 340, 460 and 800 px.
- [i18n] One new string, the singular "{0} input still open", in all nine catalogs; the other brief strings reuse the plugin's keys and translations. "Add outcome (optional)" and "Edit outcome" are no longer used anywhere and were removed. Context reviews and the source inventory re-recorded; `npm run check:translations:release` passes.
- [test] `tests/task-brief.cjs` (ready order and plural, unresolved dependencies, storage rules, deadline/review/rollover/move/sync-merge/undo keep the brief, draft parsing and fill-empty-only with a mocked provider, agent prompt); assignment body test; Rust tests for byte-for-byte markdown round trip, `brief_from_reply` and file-sync keeping brief; backend tests; browser check `check-task-brief` (local-only, host without and with briefs, fields, inputs keyboard flow, dependency waiting, Start stays enabled, draft Undo, draft error, drag without long tasks).
## 2026-12-20 — Task brief and ready check on the phone

- [phone] The task editor has a Brief section under the due date: Outcome, Deliverable, an Inputs checklist (add, tick, edit, remove; Done on the keyboard adds the next) and Depends on (open tasks as chips that show finished or waiting). "Done when" stays in its field above. Saving keeps the "Task edited · Undo" receipt. The task row is unchanged. [Plan 32](plans/32-proposal-to-run.md)
- [phone] "Draft brief" asks the configured provider once from the store, with the task, its steps, finish fields and Mynit evidence when signed in. It fills only empty fields, an edit in progress wins, "Brief drafted · Undo" shows in the brief, a deleted task gets nothing, and errors stay on the brief. Through the signed-in shared agent it drafts only "done when" (the host has no brief action yet).
- [phone] The ready line is advisory: Assign in Shiprite enables exactly as before. Only a task with a brief shows its first missing item (Choose a destination, Add a deliverable, Add when it's done, {0} inputs still open, Waiting on {0}); a task without one shows nothing new. The assignment body gains `brief`; ids and receipts are unchanged.
- [phone] With sync on, the Brief section, its line and Draft brief appear only when the sync host reports `briefs: true` (read from `GET /v1/sync` pages and `PUT /v1/sync/{key}` replies; missing means false), so a synced day never gains a brief its host would refuse. Signed out or with sync off, the brief works locally. A hidden brief written elsewhere is kept on save. A 422 ("Update Shiprite to save task briefs") shows as the sync error without retries and hides the brief.
- [phone] The brief shape matches the shared contract (`validBrief`, used by the model and the sync validator): outcome and deliverable up to 5000 characters, up to 200 inputs (`id` 1–128 characters, `text` up to 5000, boolean `done`) and 200 dependency ids of 1–128 characters; unknown keys inside the brief are kept. The editor stops adding inputs and dependencies at 200.
- [phone] Every Remove in the brief sits on one right column, centred 24 px in from the fields' right edge: dependency chips now span the content column, so input rows and chips line up (checked in the grid test). Depends on stays as the chips' disabled label only when no open task is left to pick.
- [phone] The done-when field and its conflict label read "Done when" (the shared "Done when…" key without its ellipsis), since "Outcome" now names the brief's outcome.
- [phone] `finish` keys this client does not know, including a brief from another client, survive parse, edit, carry, Markdown, backup and sync; the sync validator no longer rejects them. The shared sync hosts still do (see bugs).
- [phone] The editor's actions (Suggest outcome, Add input, Depends on, Draft brief) and the due date share one grid: icons on a 24 px column, text at 44 px. Inputs and the section fold in and out (220 ms, ease-out-quart; instant with reduced motion). Typing in the brief never notifies the notebook; task drag and reorder code is untouched.
- [validation] `flutter test`: 283 pass after rebasing on main with #13 (11 optional captures skipped), including new `task_brief_test.dart` and `task_brief_ui_test.dart` (unknown-key round trips, ready-check order, draft fill-empty-only and Undo, grid alignment at 360 and 430 px, reduced motion, assignment line). `flutter analyze` clean; `npm run check:translations:release` passes with 11 new keys in nine languages. Captures (English and Chinese, 360×640 and 430×932, keyboard open) under `output/plan32-brief-phone/`, not committed.
- [validation] Android: `flutter build apk --debug --target-platform android-arm64` succeeds. iPhone: `flutter build ios --simulator --no-codesign --debug` succeeds (Xcode project changes from CocoaPods reverted). Neither was run on an emulator, simulator or device; frame timing was not profiled.

## 2026-12-20 — Task brief in the Shiprite plugin

- [feature] Plugin: an opened task shows a Brief section under Due: Outcome, Deliverable, Done when, an Inputs checklist (add, tick, edit, remove from the keyboard) and Depends on chips picked from open tasks. Collapsed rows are unchanged. Stored as `finish.brief`; unknown `finish` and brief keys survive every plugin path. [Plan 32](plans/32-proposal-to-run.md)
- [feature] Plugin: Draft brief fills only empty fields through the step-suggestion request, keeps text typed while it runs, and lands as "Brief drafted · Undo". Errors stay on the brief.
- [ux] Plugin: a task with a brief shows one quiet line in the Run row naming its first missing item (destination, deliverable, done when, open inputs, unfinished dependency); the line hides when ready. It is advice: Run enables exactly as before, and a task without a brief shows no line. The done-when field is labelled "Done when", since the brief has its own Outcome.
- [backend] Plugin backend: `finish.brief` maps to `extensions.brief` in the compat adapter and canonical sync, with shape checks. `briefs: true|false` (true only when the Shiprite task schema accepts `brief`) is reported on `get_tasks` and top-level on `GET /v1/health`, `GET /v1/sync` and `PUT /v1/sync/{key}`. Until Shiprite adds `brief` to its task schema, a brief is refused with "Update Shiprite to save task briefs" and the plugin hides the brief.
- [i18n] Eleven new strings in all nine catalogs; generated labels re-synced; context reviews and the source inventory re-recorded.
- [test] Brief round trip, unknown-key preservation (carry-forward, step Undo, sync merge, copy prompt), ready-check order, fill-empty-only drafts with Undo, keyboard checklist and picker, and a mocked draft request; backend tests for both host versions. Visual harness at `plugin/dev/preview`.

## 2026-12-20 — Phone inbox by project

- [feature] iPhone and Android: meeting follow-ups are grouped by project. Reviews whose `project` matches ignoring case and repeated spaces share one header, labelled as written on the newest review, with the project's open count and the project's Skip and Add buttons in the same columns as each suggestion's. Add sends one request per meeting (40 suggestions per request, new request IDs, as Add all does). Skip, as on web, skips the project's waiting suggestions in one step with one Undo (one synced skip request per meeting); finished meetings clear themselves after the Undo window. The sheet's Skip all keeps its question. Meetings keep everything they had (Add, Skip with Undo, Add all, transcript, self-clearing). Reviews from an older host (no `project`) or with `""` stay on their own after the groups, below a rule, with no "No project" header. The saved offline copy keeps `project`. [Plan 32](plans/32-proposal-to-run.md)
- [ux] Headers fold with a 220 ms ease-out that a second tap turns around from where it is; the chevron turns with it; reduced motion folds at once. Folds survive refreshes and older pages while the app runs. Meeting "Add all" now ends on the Add buttons' edge.
- [i18n] No new strings: the header reuses "Skip all" and "Add {0} to today". Context reviews re-recorded for the five reused strings; Dart translation and source inventories regenerated. `npm run check:translations:release` passes.
- [test] Widget tests for grouping (case, spacing, missing and empty project, order, label), folding (interruptible, kept across refresh, reduced motion, semantics), project Add, and Skip with its single Undo, the saved copy round trip, enlarged text, and the grid (header buttons on the suggestions' columns, one count column, shared baselines, ≥ 48 px rows) at 360×640 and 430×932 on Android and iOS. All 261 phone tests pass (10 optional captures skipped); `flutter analyze` and `dart format` are clean with Flutter 3.47.8.
- [verify] Android: `flutter build apk --debug --target-platform android-arm64` built; not installed. iPhone: `flutter build ios --simulator --no-codesign --debug` built; not launched (the inbox needs a signed-in shared account). Rendered review images at both sizes on both platforms are in `output/plan32-inbox-phone/` (not committed). The app has no dark theme, so dark system appearance renders the same light sheet.

## 2026-12-20 — Meeting follow-ups by project on web, Mac and the plugin

- [feature] Web/Mac: the meeting follow-up panel gathers meetings of one project under a row with the project name, its open count, a chevron and the suggestion row's Skip and Add. Add sends one request per meeting (chunks of 40, same request ids and receipts); Skip hides all of the project's waiting suggestions with one Undo, and each meeting then clears as before. Projects match ignoring case and repeated spaces, as the host's push does, and show the name written on the newest review. Meetings without a project (older host or `""`) follow the projects in their usual order. Open and closed projects stay so through refreshes and older pages. [Plan 32](plans/32-proposal-to-run.md)
- [feature] Shiprite plugin: the same grouping as a row with the project's count, chevron and dismiss; inside, "Add {n} to today" adds every open suggestion (one request per meeting) and the date line shows once per run of same-day meetings.
- [ux] Web/Mac panel rows sit on whole pixels (20 px lines, the step glyph at 5,4 px, Add all centred on the title line); the plugin list uses 20 px lines and border-box rows. Pointer toggles turn the chevron over 150 ms and fade the meetings in by opacity and transform; keys and reduced motion act at once.
- [test] `tests/meeting-projects.cjs` (grouping, saved copy keeps `project`), new browser checks for projects at 340, 460 and 800 px (columns, whole pixels, Add, Skip with Undo, closed state through a sync), and two plugin tests. No new interface strings; context reviews re-recorded for the reused ones.

## 2026-12-20 — Plan for proposal-to-run

- [docs] Plan 32 turns the eight-item Dockit roadmap (proposal inbox to batch dispatch and review) into four milestones: one live Shiprite run first, a project-grouped inbox, a task brief with computed readiness, then batch runs. Records what already exists on each client and the open decisions. No code changed. [Plan 32](plans/32-proposal-to-run.md)

## 2026-12-14 — Web and Android 3.0.9 (2056) with the pipedreams account line

- [infra] Published `https://dockit.pipedreams.work/app/` from `26fad98` (main after PRs #7 and #8) with the same settings as before (`STICKY_WEB_BASE=/app/ STICKY_SHARED_CUTOVER=1 VITE_SYNC_SERVER_URL=https://dear-diane-202610-api.web.app`, live landing page kept unchanged). Hosting version `6d51f24b34d261b1` (release `1797254225586000`), was `c656abc731965675`; roll back by releasing that version. Besides the account line it carries plan 31 for web: short meeting follow-up titles, skips synced across devices (the shared host has served `/todo-reviews/skip` since 2026-12-13), instant goal/routine/project delete with Undo, one add field, per-task step suggestions with Undo, quick sync checks and the smoothness fixes. Streaming suggestions stay Mac-only. 38 Node suites and `tsc` pass; all 80 staged files match the live manifest and the 79 `/app/` files are served byte-for-byte; `/`, `/app`, `/app/` and `/tasks/…` answer 200; in headless Chrome, Settings → Account shows "Continue with pipedreams" with the one-account line and no page errors. Not signed in.
- [infra] Android 3.0.9 (2056): ARM64 release APK from the same commit with Flutter 3.47.8, `SYNC_SERVER_URL=https://dear-diane-202610-api.web.app` and `DIANE_SHARED_CUTOVER=true`. Original release certificate (`1940ced6…`), 16 KB aligned, 22.0 MB, SHA-256 `89434e604d86d0c121269008c2a43298840a05b8a6017314d648ddf4c550a786`; copied to the pipedreams folder as `Dockit.apk`, with 3.0.8 (2055) kept in its `output/client-release-20261214/`. 250 phone tests pass (2 skipped). Not installed on a phone or emulator.
- [infra] Mac app not rebuilt: `npm run build` needs the local signing keychain's password, which is not readable from the agent shell.

## 2026-12-14 — Sign-in names the pipedreams account

- [ux] Web, Mac and phone, shared pipedreams service: the sign-in button reads "Continue with pipedreams" (was "Continue with Google"), with one quiet line under it: "One account for Mynit, Dockit, Shiprite and Zilo." A separately configured Google service, and its standalone sign-in page, keep "Continue with Google" and show no line. Sign-in itself is unchanged; Retry connection, Reconnect and the waiting states keep their wording.
- [i18n] Both new strings in all nine translated catalogs. Generated phone lookups re-synced and the context reviews for the new and neighbouring sign-in strings re-recorded. The Dart translation inventory and source inventory were regenerated; they were already stale on main from the 12-13 `home_screen.dart` change, which added no new raw or dynamic candidates. `npm run check:translations:release` passes.
- [test] Web and phone tests cover both modes: shared shows the pipedreams label and line, a separate service shows the Google label without it.

## 2026-12-13 — Streaming step suggestions on the phone

- [feature] Phone and Mac: day plans list their blocks while the model writes them; Apply waits for the whole plan.
- [feature] Mac: the same streaming for direct providers; steps show on the row while written, then arrive with Undo.
- [feature] Phone: with your own OpenAI-compatible or Anthropic key, suggested steps appear on the task row as the model writes them, then are added with Undo. [Plan 31](plans/31-meeting-followups-and-smoothness.md)
- [fix] Phone: deleting a goal from its menu no longer reopens the keyboard over the Undo receipt.

## 2026-12-12 — Shorter meeting follow-ups and instant reactions

- [ux] Web/Mac and plugin: deleting a goal, routine or project acts at once with Undo instead of asking; the second add-task field at the end of the list is gone; step suggestions run per task with Undo and no longer block Plan or Albums; Move to tomorrow hides the row at once. [Plan 31](plans/31-meeting-followups-and-smoothness.md)
- [ux] Phone: deleting a goal or routine, removing a goal step, discarding a Focus session and leaving an edited task act at once with Undo; ticking a task with an outcome completes it at once; tabs keep their state; suggested steps survive scrolling and tab switches and arrive with Undo; ticked rows fold away; drag auto-scroll is frame-timed; signed-out or paused sync no longer serializes the notebook on each change.
- [i18n] New phone receipts "Goal deleted", "Routine deleted", "Session discarded" and "Task edited" in all ten languages; 18 retired confirmation strings removed; the Dart translation inventory and source inventory re-recorded.
- [perf] Web/Mac: quiet sync checks skip reading local history; Search, Progress and Finished open on the last history read; search typing stays responsive; Mermaid diagrams, the Focus progress bar and Shiprite status polling no longer cause jumps or needless redraws. Plugin goal edits queue instead of waiting for each save.
- [feature] Meeting follow-ups show the analyzer's short title as the to-do (about 8 words); the fuller wording sits with the transcript. Needs Mynit plan 100 on the shared host. [Plan 31](plans/31-meeting-followups-and-smoothness.md)
- [feature] Skipping a meeting suggestion (and its Undo) reaches the account, so web, Mac, phone and the Shiprite plugin all hide it. Reviews nobody acted on for 14 days stop appearing.
- [fix] Phone: tapping a task opens it at once instead of after the double-tap wait; double tap still edits. Undo appears again for a repeated action. The compact header follows the keyboard. Rows no longer scan the whole notebook for their project on each change, and the sideways level drag no longer rebuilds the row per finger move.
- [fix] Web/Mac: a sync pull or file change reloads the shown day in place, keeping rows open and scrolled, and unlocks the screen once today is loaded rather than after the full history scan. The sync fingerprint is computed only when the notebook changes. Saves no longer re-serialize past days without carried rows.
- [fix] Plugin: changing date, page or project no longer waits silently behind step suggestions, albums or a move.
- [infra] `node_modules` reinstalled from the lockfile (`npm ci`); Playwright and Mermaid were missing locally.

## 2026-12-12 — Web notebook deployed with the release review

- [infra] Published `https://dockit.pipedreams.work/app/` from `89aa0de` (main after PRs #4–#6) at the owner's request, built from a clean worktree with `npm ci` and the same settings as before (`STICKY_WEB_BASE=/app/ STICKY_SHARED_CUTOVER=1 VITE_SYNC_SERVER_URL=https://dear-diane-202610-api.web.app`), live landing page kept. Hosting version `c656abc731965675` (release `1797088270089000`), was `a0bac4dd2f8f97e2`; roll back by releasing that version. 37 Node suites and `tsc` pass; the staged build saved and reloaded a task locally; all 79 live `/app/` files match the build, `/`, `/app`, `/app/` and `/tasks/…` answer 200, and the live app starts in Chrome with no page errors. Not signed in. It carries the translation review, routine skips, Shiprite assignment status, completion Undo, the Focus lighting fix, ink and paper, and the startup error guard.

## 2026-12-12 — Browser checks repaired and in CI

- [infra] The 24 Playwright checks in `tests/check-*.cjs` match the current interface: translated status names, collapsed Earlier tasks, paragraph fields, row actions after selection, the six-section Settings grid and the Progress summary. Harness pages load through `openHarness`, and the fixture uses a native AI provider and plans every open task by default. [Plan 30](history/releases-and-upkeep.md#30-browser-checks-in-ci)
- [infra] `npm run test:browser` runs them all; the new **Browser checks** workflow type-checks, builds and runs them on Ubuntu with Node 22 for every pull request and push to main.
- [fix] `check-step-capture` now waits for the browser notebook's save before reloading; it previously reloaded early and failed now and then.
- [fix] After the notebook has drawn, a stray page error or unhandled rejection is recorded but no longer replaces the app with "Dockit could not start". Resizing the window, opening Goals in a wide window or enlarging text could trigger it through a harmless ResizeObserver notice, which is now ignored.
- [fix] With large text the date stamp grows and the weekday moves below it instead of being clipped.
- [infra] All 24 browser checks pass locally. Checks default to English on any machine, and the workflow runs on `ubuntu-24.04`, because Playwright does not support Chromium on Ubuntu 26.04 yet.

## 2026-12-12 — Release review: cross-device fixes and ink on paper

- [fix] A daily routine finished on one device no longer raises a conflict on another, and deleting today's routine task skips it on every device. Routine ids always fit the sync limit.
- [fix] A task moved to another day stays linked to its Shiprite assignment, and its row shows the last known status.
- [fix] Phone: a notebook that fails validation offers **Open previous save** and keeps the rejected file.
- [fix] Web and Mac: completing a parent can be undone, restoring each step. Focus planets are lit by the sun again. Lost connections, archive dates, the Routines rail label and due-date alignment read correctly.
- [change] Web and Mac share the phone's notebook: paper grain, the amber date stamp, a progress ring, an ink stroke on finishing, fresh ink on new tasks, a sliding page turn and ink-dark receipts. Reduced motion removes the motion. Phone menus and tabs use notebook amber.
- [infra] 37 Node suites, 77 plugin tests, 229 phone tests, `flutter analyze`, 46 Rust tests, the strict translation check, the web build, an Android preview on the emulator and an iPhone simulator build pass. Nothing was deployed or signed. [Plan 29](plans/29-release-review-december.md)

## 2026-12-12 — Translation review merged with the current clients

- [change] All 1,440 interface messages are reviewed in context in nine languages. Project, step, goal and nesting level now use one word each per language, and wrong or stiff labels are corrected (for example German meeting follow-ups, Korean Refresh history, Spanish and Portuguese Reconnect).
- [infra] `npm test` checks the catalogs against the code around each message. `npm run check:translations:release` adds the whole-source checks for a release. [Plan 24](plans/24-interface-languages.md#merge-with-current-clients--2026-12-12)

## 2026-12-02 — Web notebook deployed with saved meeting follow-ups

- [infra] Published `https://dockit.pipedreams.work/app/` from `4fd5e76` after the owner approved; same build settings and live landing page as the previous release. Hosting version `a0bac4dd2f8f97e2` (release `1796185272851000`), was `a38dea3c569e88b9`; roll back by releasing that version. Live `/app/` and `/` match the staged files and the app starts in Chrome with no page errors. Not signed in. Branch pushed to `origin/main`.

## 2026-12-02 — Android 3.0.8 (2055) and web/Mac: meeting follow-ups from a saved copy

- [change] Phone and web/Mac keep the last meeting follow-ups on the device per account, so the line and review screen open at once and offline. Adding, skipping, finishing a meeting and Skip all happen locally first and are sent in order in the background; a suggestion still on its way shows “Waiting to add”. Suggestions are fetched again only when missing or older than 10 minutes. Signing out deletes the saved copy. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)
- [fix] Phone: a review sheet left open when its account changes now closes instead of keeping stale data.
- [infra] ARM64 release APK, original certificate, 16 KB aligned, SHA-256 `5e7d29d90358e1b12aad2aa6aaba2dbe8f6228796117eebce4a8e7e888c70f10`; copied to the pipedreams folder as `Dockit.apk`. 221 phone tests (11 for follow-ups, including offline start, queued add sent once, refused add undone, offline clear sent later, fresh/stale refetch), 35 Node suites and the 19-section meeting browser check pass; the APK launched on the emulator with no errors. The web build is not deployed.

## 2026-12-02 — Web notebook deployed

- [infra] Published the web notebook at `https://dockit.pipedreams.work/app/` from `02d6508` (`STICKY_WEB_BASE=/app/ STICKY_SHARED_CUTOVER=1 VITE_SYNC_SERVER_URL=https://dear-diane-202610-api.web.app`, landing page copied from live). Hosting version `a38dea3c569e88b9` (release `1796168406037000`), was `ab7544c110b79fe0` from 26 November; roll back by releasing that version. It carries everything since then: one-step pipedreams sign-in, saved account first, nesting at every level with the tree drag, the Finished list, checklist copy, diagrams and the meeting follow-ups line and panel. Live `/app/` matches the build, its scripts and styles load, the landing and `/tasks/` routes answer 200, and the app starts in Chrome with no page errors. Not signed in.

## 2026-12-02 — Android 3.0.7 (2054) and web/Mac: meeting follow-ups as one line

- [change] Phone and web/Mac: meeting follow-ups are one line above Today’s tasks, shown only while suggestions wait (“4 follow-ups from 2 meetings”). It opens a sheet (phone) or side panel (web/Mac) with each meeting open: Add, Skip with Undo, Add all, a Transcript link per suggestion, and Skip all. A meeting leaves once every suggestion is added or skipped; the trash icons and “Clear all suggestions” are gone. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)
- [fix] Phone: pressing and holding a grip before moving now drags; the grip’s tooltip no longer takes the long press.
- [fix] Translations of “Older reviews” / “Loading older reviews…” read as product reviews and two Chinese entries were corrupted; they now say earlier meetings. Five unused phone strings removed.
- [infra] ARM64 release APK, original certificate, 16 KB aligned, SHA-256 `7d5d56b3b0dd7aabeb3e3f6b3d70be42835e43f358b0ef912c4ec3a669716b47`; copied to the pipedreams folder as `Dockit.apk`. 216 phone tests, 35 Node suites, the new meeting browser check and the nested-steps and alignment checks pass. Hold-then-drag checked on the emulator at 360 dp; the meeting screens were checked in widget tests, rendered captures and a browser harness with a fake server, not with a signed-in account. Web/Mac not deployed.

## 2026-12-02 — Android 3.0.6 (2053): sideways drags clear the back swipe

- [fix] Phone: top-level task rows start 12 dp further in, so sliding a task sideways from its grip no longer triggers Android's back gesture and leaves the app. The day's progress ring and sync button move with the grips. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)
- [infra] ARM64 release APK, original certificate, 16 KB aligned, SHA-256 `270e7d6bcd2ba9e6d09a3abe9867e482511c34dd31c412cd70450612ea3009f4`; copied to the pipedreams folder as `Dockit.apk`. 210 phone tests pass; on the emulator at 360 dp a pure sideways drag from a top-level grip made the task a step of the row above, with its label and Undo, and the app stayed open.

## 2026-12-01 — Android 3.0.5 (2052): drag to a new place and level

- [change] Phone and web/Mac: drag any task or step by its grip; up and down picks the place across the whole day, sideways picks the level, so a step can join another task, move out to the top, or nest under the row above. A label names the destination and an indented line marks it; one Undo restores it. Never into its own steps, never past 12 levels. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)
- [change] Web/Mac show tier 2 and deeper steps (made on the phone) with the same indentation; they can be ticked, edited, copied, deleted with Undo and moved. Keyboard: Alt+Arrow Right/Left changes the level at any depth.
- [change] Phone: an only step has a grip; the drawer opens from its button only.
- [infra] ARM64 release APK, original certificate, 16 KB aligned, SHA-256 `38ac839c715f8473ba6829a217b743694e5ec977dbdee5579bdee82bf8442690`; copied to the pipedreams folder as `Dockit.apk`. 210 phone tests, 35 Node suites and the nested-steps browser check pass; checked on an emulator at 360 dp.

## 2026-12-01 — Android 3.0.4 (2051) and indented step grips

- [change] Step grips indent with their steps again: at every level the six-dot grip and checkbox move right together and keep the task row's gap (phone 20 px per level; web and Mac under the parent checkbox). Replaces the shared grip column from 3.0.2. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)
- [test] Phone alignment test covers two and three levels; the web checkbox check runs in English and measures indent and gap. 201 phone tests pass.
- [infra] ARM64 release APK, original certificate, 16 KB aligned, SHA-256 `f0c83b8503e311795231dec1006d8a42217851497bfbbb90ab7a185e10347adb`; copied to the pipedreams folder as `Dockit.apk`. Checked on an emulator at 360 dp.

## 2026-12-01 — Android 3.0.3 (2050)

- [fix] Phone: the expanded task's ⋯ More task actions button no longer drops onto its own line on phones narrower than about 392 dp or with large text; the six buttons share one line. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)
- [infra] ARM64 release APK, original certificate, 16 KB aligned, SHA-256 `5d0a0c3d690dde50fbf5a97145805e90c3c4488fff299af2e1d7989ba3d0c988`; copied to the pipedreams folder as `Dockit.apk`. 200 phone tests pass; checked on an emulator at 360 dp.

## 2026-12-01 — Nesting, Finished list, checklists, diagrams and calmer sync

- [feature] Move tasks and steps between levels: drop onto a task or use Alt+Arrow keys on web and Mac; drag a row sideways or use the task menu on the phone.
- [feature] Finished lists completed work beside Settings. Copy as checklist copies a task and its steps as Markdown.
- [feature] Long notes show five lines with Show more. Web and Mac draw Mermaid diagrams; the phone shows their source.
- [change] Fewer separating lines. Offline or slow sync shows one calm status and retries with backoff.
- [infra] Android 3.0.2 (2049). [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)

## 2026-12-01 — Smoother notebook, aligned step grips, local-first sign-in

- [fix] Phone saves no longer decode and validate the whole notebook on the UI thread, and a finished save no longer rebuilds the notebook. Sync detection runs once per change. Earlier-step lookups are computed only for open tasks. Paper grain, page turns and the Undo receipt repaint separately.
- [fix] Web and Mac drag reordering measures once per frame; checkbox and sidebar transitions no longer animate layout.
- [change] Step grips line up with task grips on phone and web; step checkboxes keep their indent.
- [change] The phone and web open the saved account locally. While it is being read or the service is unreachable, the remembered account is shown instead of sign-in. Only Google rejecting the saved credential ends a phone session. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)

## 2026-11-30 — Android 3.0.1 (2048) with one-step sign-in

- [infra] ARM64 release APK of `main` after the pipedreams sign-in merge, built with `SYNC_SERVER_URL=https://dear-diane-202610-api.web.app` and `DIANE_SHARED_CUTOVER=true`. Original release certificate (`1940ced6…`), 16 KB aligned, SHA-256 `de945e3e284635698b99b02a86ae2fa304907bd621785e032275467c006424eb`, copied to the pipedreams folder as `Dockit.apk`. Web: 34 Node suites pass; phone: 184 Flutter tests pass. Not installed on a phone or emulator.

## 2026-11-28 — One-step pipedreams sign-in

- [change] Web, desktop and phone sign-in buttons say "Continue with Google". The pipedreams page now opens Google's chooser at once and returns without a second confirmation.
- [change] Web sign-in uses a small window. Closing it cancels the wait, after one last check for an approval.

## 2026-11-28 — Flutter Android CI passes analysis again

Resolved the two informational lints (`sort_child_properties_last` in `interface_locale.dart`, an unbraced `if` in `footer_surface_test.dart`) that made `flutter analyze` exit non-zero on every recent `main` run. Analysis is clean and 184 phone tests pass.

## 2026-11-28 — Phone release review, data safety and tactile notebook

Fixed four phone data risks: a failed load could be overwritten, over-long or deeply nested content and multi-line Focus labels could stop sync, and restore could delete newer cloud days. Editing now asks before discarding, completion and reopening have Undo, and steps reorder with a grip. The notebook gains a date-stamp header, ink strike, fresh-ink highlight, Undo receipt, sync status, paper grain and readable dates. 184 phone tests and 34 Node suites pass. [Review, roadmap and evidence](plans/27-phone-release-polish.md)

## 2026-11-27 — Branch consolidation and selected-day planning

Integrated the Dockit transfer review, restored the embedded editor’s canonical document adapter and tests, and ported selected-day planning to the current web and Mac notebook. Apply requires time for every unfinished selected-day task before adding earlier work to the same resource. [Planning and verification](history/planning-and-goals.md#4-50-today-first-planning)

## 2026-11-26 — Personal notebook first

Account now puts personal Sync and recovery before optional Shiprite assignments. Empty shared-context selectors are hidden, a sole local task is implicit, and shared destinations remain explicitly chosen. Preserved task-specific entry and invalid-context recovery. [Review and checks](history/interface-and-workflow.md#26-1-personal-notebook-first)

## 2026-11-26 — Complete contextual catalog and source-bound upgrade checks

Reviewed all 1,388 active messages across nine locales, consolidated complete templates and localized closed status/progress/conflict vocabularies at display boundaries. Added an independent Dart AST inventory with freshness and candidate-review guards. All 35 Node suites, 77 plugin tests, 175 phone tests (one optional skip), 290 browser state visits and 20 responsive layout cases pass. Packed the reviewed producer with exact source/archive fingerprints; native installation remains separate. See [plan 24](plans/24-interface-languages.md#contextual-follow-up--2026-11-26).

## 2026-11-26 — Complete compact translation review

Reviewed 1,097 active messages in nine locales, leaving 250 longer messages pending. Consolidated fragments and localized previously raw execution states, relative dates and phone scheduling receipts. Added typed task-state labels and removed translated-text-dependent styling. Existing 33 Node suites, 77 embedded tests and six phone goal/language tests passed at checkpoints. [Progress and remaining work](plans/24-interface-languages.md#complete-compact-copy-pass)

## 2026-11-26 — Translation recovery and authentication follow-up

Extended the context ledger to 137 meanings; corrected destructive/recovery and account wording across locales, and replaced fragmented task counts with one complete sentence. Added whole-source/raw-text drift detection, product-name checks and catalog-aware browser cache invalidation. Nine guard tests, 33 Node suites, 32 focused embedded tests, Vite build and 50 synthetic sign-in states pass. The remaining 1,231 messages and native-rendered acceptance stay open. [Details](plans/24-interface-languages.md#extended-destructive-action-and-account-review)

## 2026-11-26 — Final-review interaction and panel refinement

Made the phone checklist importer scroll with the keyboard open, wrapped its actions, and expanded the Earlier drag handle hit area. Refined warm-paper panel edges, pressed/selected feedback and touch action sizes across web/Mac and phone. Updated navigation/gesture fixtures and added compact-keyboard import coverage. [Surface inventory, evidence and phased release gates](plans/26-final-release-review.md)

## 2026-11-26 — Contextual translation corrections

Corrected 24 ambiguous UI concepts across nine locales and repaired malformed and misleading catalog entries. Added explicit context fingerprints, generated-resource drift checks, six regression tests and translation CI. Source inventory now detects phone sort labels. All 33 Node suites and frontend build pass. Remaining contextual and rendered reviews stay open; no release was deployed. [Evidence](plans/24-interface-languages.md#contextual-follow-up--2026-11-26)

## 2026-11-26 — Major-version pre-review baseline

Preserved the existing album recommendations and Chinese label updates and advanced standalone web/Mac and phone metadata to 3.0.0 (phone build 47). The annotated `baseline/v3.0.0` checkpoint precedes the final release review; it does not certify release readiness or publish installers.

## 2026-11-24 — Chinese music labels and client release

The music panel now uses 专辑 or 專輯 in Simplified Chinese, Traditional Chinese and Cantonese. Released the corrected web notebook, reinstalled Mac 2.1.22, and installed Android and iPhone simulator builds 46. [Release checks](plans/23-dockit-transfer.md#album-language-and-client-release)

## 2026-11-24 — More varied work albums

Albums uses open work to request four distinct artists and different sounds. Regenerate and Suggest more skip recent picks. Provider errors appear inside the panel and keep the last successful list available. [Client checks](plans/23-dockit-transfer.md#work-album-recommendations)

## 2026-11-23 — Local build output cleanup

Removed 7.23 GB of Cargo and Flutter intermediates and the superseded, unsigned-updater output for the old local Sticky Todo bundle. The install guide now points to the current phone exports. [Cleanup record](history/releases-and-upkeep.md#local-build-output)

## 2026-11-23 — Account action layout

Settings → Account now gives shared sign-in and sign-in management clear, separate rows. A configured phone puts setup below the actions; an unconfigured phone opens setup first. The independent Google approval page retains its own flow. [Platform checks](plans/23-dockit-transfer.md#signed-out-account-layout)

## 2026-11-23 — Shared sign-in and account management

Open Settings → Account on Mac or web, or Account & sync on the phone, to continue with pipedreams or manage sign-in methods. The browser manager opens without a UID, token or handoff proof. Independent services retain Google-specific entry controls. [Release checks](plans/23-dockit-transfer.md#shared-sign-in-and-account-management)

## 2026-11-22 — Phone footer clearance

Notes, Goals, Focus and the transparent drawer mark now sit four logical pixels closer to the safe bottom. [Android and iPhone build 42](plans/23-dockit-transfer.md#phone-footer-clearance)

## 2026-11-22 — Transparent phone drawer mark

Dockit’s three-tab folder tray is drawn directly onto the active notebook material. The left drawer button is a 56 px square and Notes, Goals and Focus divide the remaining width equally. [Android and iPhone 2.1.25 build 41](plans/23-dockit-transfer.md#transparent-phone-drawer-mark)

## 2026-11-22 — Icon-only footers

Notes, Goals, Focus and the drawer mark now share a centerline on both phones. The web and Mac action bar uses named icon buttons, selected-state feedback and tooltips. The Focus clock and provider selection remain available. [Verification and packages](plans/23-dockit-transfer.md#icon-only-footer-navigation)

## 2026-11-22 — Web and Mac language loading

The notebook is editable while its selected language downloads. The production JavaScript entry shrank from 1,598,894 to 769,341 bytes. [Hosting and Mac release](plans/23-dockit-transfer.md#notebook-language-loading)

## 2026-11-22 — Phone list retrieval

In Search and Progress, swipe through task states. The goal filter and sort controls stay beside the strip. Sort the archive by newest date, oldest date or task title. Pull Notes, Search or Progress to refresh the device notebook or run its enabled account sync. [Release 2.1.23+38](plans/23-dockit-transfer.md#phone-list-retrieval)

## 2026-11-22 — Production web notebook

Open Dockit from the product landing to create and reopen dated tasks in the browser. The signed-out notebook, Google approval handoff and task-link route passed checks on the live site. [Deployment and evidence](plans/23-dockit-transfer.md#production-web-notebook)

## 2026-11-22 — Connected phone release verification

Verified the compiled production origins, public discovery and hosted entry. 43 focused Flutter checks passed. [Phone release record](plans/23-dockit-transfer.md#phone-settings-and-navigation)

## 2026-11-22 — Phone Settings and navigation

Notes opens on the selected notebook date, with search and progress beside it. The app mark beside Notes, Goals and Focus opens Settings or Account & sync. Settings shows the account state, display language, notebook material, AI provider and planning machines. [Release 2.1.22+37](plans/23-dockit-transfer.md#phone-settings-and-navigation)

## 2026-11-22 — Browser sign-in return

Connected Dockit opens the shared approval page on pipedreams.work. The phone restores an unfinished five-minute sign-in when the browser returns to a newly launched app. [Account return](plans/23-dockit-transfer.md#browser-sign-in-return)

## 2026-11-22 — Phone notebook navigation

Dockit 2.1.20+35 opens Settings and Account & sync from its app icon. Signed-out users can open sign-in directly from Notes, Goals and Focus. [Navigation and account checks](plans/23-dockit-transfer.md#phone-navigation-and-sign-in)

## 2026-11-22 — Backend operations and scaffold cleanup

Integrated the reviewed client changes with the published Ink assets and pipedreams names. Recorded shared service ownership, corrected legacy personal deployment guidance, guarded the retired project in the standalone deploy helper and removed verified generated bytecode. [Operations](backend-operations.md)

## 2026-11-22 — Archive filters and settings navigation

Search and Progress contain long project names and offer a focused reset from an empty result. Settings now opens under its own name and the German browser-storage sentence identifies the save location. Build 34 passed installed Android and iPhone Simulator checks, and all six Mac settings sections passed in native WebKit. [Geometry, screenshots and exports](plans/25-interface-element-review.md#archive-filters-and-adjacent-controls)

## 2026-11-21 — Repeated nested steps

The step field retains focus after Add and protects unfinished text composition on web, macOS and both phones. Phones accept Cmd/Ctrl+Enter for manual steps. Local build 33 passed installed API 35 Android and iOS 26.4 Simulator checks. The embedded package is 0.1.26. [Verification and exports](plans/23-dockit-transfer.md#repeated-step-capture)

## 2026-11-21 — Build 32 deadline wording and exports

Dockit 2.1.19+32 uses localized month and day order in the saved phone deadline. The French, Spanish and Portuguese translations identify deadlines on both phone and archive rows. Exported the signed Android releases, unsigned iPhone IPA and embedded plugin 0.1.25. The exact simulator export passed all 50 deadline checks after a language switch and relaunch. [Build and verification record](plans/25-interface-element-review.md#build-32-deadline-verification)

## 2026-11-21 — Goal counts, deadlines and Focus phases

Localized running and paused Focus phase names, saved and completed deadline badges, and singular/plural goal and routine counts. The incremental embedded plugin is 0.1.24. [Workflow evidence and exports](plans/25-interface-element-review.md#goal-reminder-deadline-and-focus-follow-up)

## 2026-11-21 — Per-element evidence and Flutter exports

Recorded five distinct source and runtime review results with retained partial observations. Fixed translated Focus rail sizing, timer wording, overly wide native settings tabs and unlocalized archive counters. Exported signed upgrade-compatible Android releases, a Flutter iPhone Simulator app and unsigned device app/IPA. The final embedded producer is 0.1.23. [Review record](plans/25-interface-element-review.md)

## 2026-11-21 — Ten interface languages

Added a persistent globe selector, localized notebook and account workflows, calendar controls, native Mac menus and owned sign-in copy. The embedded workbench follows its host in place. The locally built 0.1.21 package retains Shiprite’s actual 0.1.19 editor, weekly-document and settings capabilities. [Five review records](plans/24-interface-languages.md)

## 2026-11-21 — Instant keyboard disclosure

Enter and Space now update the task chevron and its content in the same frame. Browser tests check the actual rendered angle and active transitions. Flutter tests check the first-frame angle and duration on both opening and closing. Mouse and touch retain reversible feedback.

## 2026-11-21 — Task disclosure feedback

Opening a task's steps turns the disclosure chevron from right to down while the steps appear immediately. Rapid reversal follows the current angle. Reduced motion uses the final orientation immediately. Phone accessibility exposes the expanded state.

## 2026-11-21 — Notebook calendar

The web and Mac calendar opens the current notebook month and focuses its day. Daily and monthly navigation share chevrons. The phone Notes and Progress calendars accept an existing date outside the default range, and confirming the same Notes date retains Undo.

## 2026-11-21 — Paragraph input reuse

The existing notebook textarea now accommodates both bordered and unbordered controls when measuring its height. Mynit and Shiprite consume this implementation independently through the suite sync.

## 2026-11-21 — Repeat task capture and notebook continuity

Adding a task returns focus to the same capture field. The phone Add action follows draft validity, including input-method composition, and supports hardware Cmd/Ctrl+Enter. Chromium, the native Mac notebook reader and Flutter reopened synthetic pre-update data after another task was added. An in-place Android emulator upgrade preserved both existing dates and notebook settings. See the [verification record](plans/23-dockit-transfer.md#repeat-task-capture-and-existing-notebooks).

## 2026-11-20 — In-app workflow review

The selected day shows open work on web and Mac. Phones can reveal hidden finished tasks without changing their completion status.

## 2026-11-20 — Handoff presentation

The phone and web source and assignment links reuse the suite destination marks. The receipt places status, revision and action together; frequent date navigation updates immediately.

## 2026-11-20 — Connected task handoffs

Dockit now recovers the original Mynit source when a synced task is reopened normally. Added precise source links, canonical assignment intake, recoverable receipts, explicit status checks and the suite app picker. Verified the web workflow, signed the rebuilt local Mac and Android artifacts, and launched the Android app.

## 2026-11-20 — Phone assignment layout

- [phone] Fixed the clipped workspace label, corrected the pipedreams account heading, and rebuilt the signed Android debug preview.

## 2026-11-20 — Dockit client transfer and verification

Integrated the reviewed browser revision and assignment ownership checks, simplified the empty notebook, and added labelled assignment fields, empty states and phone retry tests. Built the web and Mac releases, verified the Android preview APK, and exercised the assignment workflow on both phone layouts. Build, install and service-fixture evidence are recorded separately in [the client plan](plans/23-dockit-transfer.md).

## 2026-11-20 — Dockit Ink icon integration

- Wired the approved artwork into the web client, sign-in page, plugin package, Flutter clients and desktop bundles. Chromium render checks, the Mac bundle and Android resource packaging passed. Native phone builds and device checks remain open in [Plan 23](plans/23-icon-asset-handoff.md).

## 2026-11-20 — Icon asset handoff

- [design] Staged the selected Dockit Ink artwork, web sizes and native icon inputs with integration paths and checksums. App wiring and platform validation are recorded in the handoff.

## 2026-11-20 — Dockit icon integration

Wired the approved Ink mark into the web client, sign-in page, Shiprite plugin, desktop bundle, Flutter views and Android launcher. See the [icon integration plan](plans/23-icon-asset-handoff.md).

## 2026-11-20 — Dockit transfer naming review

Corrected pipedreams account labels, Dockit sign-in and backend messages, Shiprite handoff instructions and the Mac capture-helper lookup. Current platform checks and build limits are recorded in the [transfer review](history/shiprite-and-plugin.md#23-dockit-transfer-naming-review).

## 2026-11-20 — Pipe Dreams platform requirements

- [docs] Added the Pipe Dreams web, iOS phone, and Android phone delivery requirements for Dockit to the project instructions.

## 2026-11-20 — Obsolete installers and packages

Moved 29 superseded APKs, plugin packages, review archives and Mac bundles (483 MB) out of the project into a dated Trash recovery folder. Each copy passed checksum verification. Current Android build 2029 and current native build outputs remain available.

## 2026-11-17 — Hosted execution plan link

Corrected the roadmap link to the hosted task execution plan.

## 2026-11-17 — Repository cleanup

Removed 17 ignored Finder metadata files and linked the folder guide to the existing cleanup history in Plan 9.

## 2026-11-17 — Persistent local Mac signing

Installed Sticky Todo and its screenshot helper with the dedicated Sticky Todo Local Signing certificate. The local build wrapper reuses the keychain profile for subsequent native builds.

## 2026-11-17 — Picker-approved screenshot

Use one complete frame from the selected ScreenCaptureKit stream, then stop capture. The editor receives an image in memory.

## 2026-11-17 — One Mac app for screenshot capture

Moved capture entirely into Sticky Todo’s private helper. It has no separate menu-bar icon, shares the saved profile and can request one display through the system picker.

## 2026-11-17 — Flameshot shortcut and Send to Todo

The resident editor owns the global shortcut and ordinary copy/save actions. Its Todo button sends only the selected image into editable task review. Camera and configuration requests now go through LaunchServices to Flameshot.

## 2026-11-17 — Embedded Flameshot editor

The standalone Mac app now contains the Flameshot editor and exposes its shared settings in Integrations. Capture supports annotation and explicit acceptance. Verified the installed camera opened the embedded editor and returned live screen text to review.

## 2026-11-17 — Task from screenshot

The standalone Mac composer uses Flameshot region capture and local text recognition to create an editable title and checklist. The camera sits beside Add in the quick composer. Installed the aligned Mac build and matching Flameshot fork at 63a1e50.

## 2026-11-16 — Repository cleanup

Removed unused meeting-action styles and 14 disposable local browser logs and snapshots. Corrected current APK delivery paths and CI guidance. Kept independent plugin packaging, linked worktrees, notebook data, release evidence and signing configuration.

## 2026-11-16 — Direct dismissal of meeting follow-ups

The trash icon on each meeting row directly dismisses its follow-ups. Successful dismissals disappear from the dashboard, including previously cleared reviews. Bulk clearing retains its confirmation. Source meetings and accepted tasks remain available.

## 2026-11-16 — Account-only OpenRouter

OpenRouter requests use the signed-in Diane account, including legacy provider profiles and custom endpoints pointing to openrouter.ai. Missing sign-in or account setup blocks the request.

## 2026-11-16 — Android meeting follow-ups

Android 2.1.16+26 (version code 2026) adds signed-in shared-account meeting follow-ups to Today. Open multiple meetings, inspect transcript citations, select project steps, append older reviews and clear suggestions per meeting or across reviews.

The ARM64 release replaced the root `todo-sticky-latest.apk` after ZIP, package, version, embedded feature and signer-continuity checks. SHA-256 `fdf7331223cb1d140bacec4d615708877687b03324bf41910a02c3013bd3f08d`. Isolated Flutter 3.41.9 build used the same Kotlin and reorder compatibility adjustments as +25. 140 Flutter tests passed with one skip. No physical device was connected.

## 2026-11-16 — Select meeting steps together

Select one or more suggestions in a meeting, then use the single Add to today action. Its label shows the selection count. A lone remaining suggestion supports one-click addition. Collapsing and reopening a meeting retains its selection while the list stays mounted.

## 2026-11-16 — Clear meeting follow-ups

Meeting reviews expand independently. Clear this meeting and Clear all suggestions dismiss the reviewed suggestions after confirmation. The account retains meeting history and existing tasks. Reviews generated after the selected cutoff remain available.

## 2026-11-16 — Meeting list layout

Meeting follow-ups use full-width disclosure rows, aligned suggestion counts and one date label per run of same-day reviews. The expanded list scrolls within the note. Checked long Chinese and English titles at 340, 460 and 800 pixels, keyboard expansion and transcript disclosure.

## 2026-11-16 — Project steps from meetings

In Today, accepting meeting follow-ups for the same project and list date creates one parent task with ordered steps. Matching ignores case and repeated spaces in the saved meeting project label. Meetings without a project use their own title and meeting ID. Each step keeps its own source evidence, assignee and deadline.

## 2026-11-16 — Meeting follow-ups live in standalone Todo

Shared API `diane-api-00031-pet` and worker `diane-worker-00020-zat` each serve 100% of production traffic. Cloud Build `b7881a5c-9c93-46b7-ae6f-4a46ff905dbf` layered the review changes onto each serving image and tested them with synthetic records. The worker keeps its deployed analyzer and records the review when analysis completes. Existing-account catch-up, counts and source citations were verified on the live service.

Installed and reopened standalone Sticky Todo 2.1.16 with the shared backend flags and stable Rust 1.100.0. Signature, exact bundle contents and 56 task files verified. Previous app: `/Applications/.sticky-todo-install-08lo4igi/previous/Sticky Todo.app`. The embedded Diane client remains a separate release.

## 2026-11-16 — Account OpenRouter routing

Todo routes a signed-in OpenRouter selection through the shared account even if a local provider key was previously configured. The settings and connection test use the same selection. Android build 2025 signed and verified. Standalone Mac app staged and signature-checked.

## 2026-11-15 — Meeting follow-ups in Today

Todo’s Today view shows **Meeting follow-ups** for the signed-in shared account. Open a reviewed meeting to inspect suggestions and their transcript evidence. **Add to today** creates a shared task and normal sync brings it into the standalone notebook.

Verified 57 plugin tests, plugin package checks, 31 desktop regression suites, standalone Vite build and 30 shared-backend tests.

## 2026-11-13 — Continuous plugin editor installed
- [infra] Installed Todo UI0.1.19 in Diane0.1.9; signature, exact ASAR and backend health pass. All13,461 stored JSON records unchanged. Rollback: `/Applications/.Diane-previous-e266f838-9fa0-4092-bb7c-86287186a9e4.app`.70 product tests, host SDK and360/800px browser checks pass.

## 2026-11-13 — Todo UI0.1.17 installation verified
- [infra] Installed Todo UI0.1.17 in Diane0.1.9; exact ASAR/signature and backend health verified. Task/chat records unchanged; one preparation cache record updated at startup. Rollback: `/Applications/.Diane-previous-84cc4c40-39bf-4599-a183-97c570084876.app`. Product66 and host5 tests pass.

## 2026-11-13 — Editor plugin installed in Diane
- [delivery] Rebuilt/reinstalled Diane0.1.9 with Todo UI0.1.16, preserving newer shared-document features. All65 product tests, actual-host SDK, production build/budgets and release-pin checks pass; signature/installed ASAR match, backend health passes and all13,461 stored JSON records unchanged. Rollback: `/Applications/.Diane-previous-f9657284-95b5-41ac-ba93-4fd54289f104.app`.

## 2026-11-13 — Direct plugin text editing
- [ux] Click task/step text once to edit at the pointed character; retain text selection for copying and keyboard entry. Keep task controls stable while editing and add aligned Save/Cancel actions.
- [fix] Moving focus inside the editor no longer commits before Cancel. Preserve Escape, paragraph/IME input, empty-edit protection and existing guarded persistence.
- [test] All56 plugin tests, strict types/build/dist/package checks pass; synthetic browser Save/Cancel and360/800px long-text screenshots pass and were visually reviewed. Installed Diane package remains unchanged.

## 2026-11-13 — Requested Mac reinstall
- [delivery] Rebuild current standalone 2.1.16 with existing shared-service flags, reinstall and reopen Applications bundle. Verify ad-hoc signature, exact bundle hashes and runtime backend; all 56 task files and native settings preserved. Prior bundle/profile/tasks/WebKit retained in `sticky-todo-before-reinstall-20261113-154138` under the Codex app temporary directory.
- [test] All 31 Node suites, TypeScript and production app build pass. Receipt: `output/reinstall-20261113/macos-verification.json`.

## 2026-11-11 — Actions artifact storage cleanup

Remove 11 stored Actions artifacts. Routine CI builds and tests do not upload retained build artifacts. A default-branch cleanup workflow deletes artifacts from the listed completed workflows, including runs on older branches. It reads only GitHub metadata, never checks out triggering code, and deletes only artifacts for the completed run. Source code, workflow run logs, dependency caches and GitHub Releases are unaffected. Release jobs still exchange temporary installers until the complete release workflow finishes; cleanup then deletes them. New release artifacts also have a one-day expiry fallback. Re-running a publish-only job after cleanup requires rebuilding its artifacts.

Validation: YAML parsing and structural comparison confirm that only upload steps were removed from routine CI; existing build/test steps and triggers remain unchanged. Cleanup shell passes bash -n. Full application builds were not rerun for this storage-only change.

## 2026-11-11 — Cohesive plugin packaged for Diane
- [release] Build local UI0.1.10 from reviewed source and pin its exact archive/hash in Diane. The signed Diane app is reinstalled and verified; standalone apps and hosted services are unchanged.

## 2026-11-11 — Embedded UI cohesion, source only
- [ux] Use shared host gutter/control/radius tokens, tighten task groups, and map the textarea border alias to the selected host palette.
- [test]53 plugin tests pass; rendered inside the actual synthetic Diane host through a source-only preview alias. No release package, deployment or app reinstall.

## 2026-11-11 — Idea execution branch published and pruned
- [infra] Push verified combined main and delete fully merged feat/idea-execution-cells with an exact-head lease. Remote main equality and branch absence confirmed; preserve safety stashes/backups and unrelated branches.

## 2026-11-11 — Combined main integration verified
- [integration] Merge feat/idea-execution-cells with existing local product changes; preserve source receipts and safety stashes.
- [test] Plugin53 tests and type/build/package/distribution/host-SDK gates, standalone31 Node suites and contextual backend9 cases pass. Final tests ran after the requested Diane reinstall.

## 2026-11-11 — Combined idea execution integration
- [integration] Combine feat/idea-execution-cells with current main and preserve the existing local product changes. Build/install precedes the final test pass at the user’s request.

## 2026-11-10 — Preserve current main and complete staged failure receipts

- [integration] Incorporate existing main `2531781de69abe5b83a0b599f5c4746cceabf81e` from merge base `7f64acd8081884b9f608adf245f0619fd757bb6e`, retaining the recovery branch's UI 0.1.8 behavior and the new 0.1.9 work. Inherited changes include local stdio MCP, guarded one-button Sync, and editable/reviewed standalone Diane setup. Preserve both branches' documentation history.
- [fix] Allow 390 seconds only for the desktop native `prepare` operation; connection, record and receipt reads use 20 seconds. The web setup adapter already awaits the native transport and stores request identity before sending, so receipt checks cannot silently submit a duplicate preparation.
- [receipts] Preserve staged execution and partial usage coverage when the provider raises before returning a result. Failed acceptance records `domain_validated: false` while retaining the Cell's original schema result and source evidence.
- [validation] Standalone workspace/preparation/shared-account/shared-agent and updated sync-frequency checks pass. The full standalone runner passed its first 18 suites before the environment's missing `firebase/app` dependency blocked an unrelated suite. Rust/browser/native-install verification is not claimed for this integration. Plugin package sources are unaffected by the inherited main changes; the receipt fix requires a new backend wheel.

## 2026-11-10 — Contextual suggestions and task-list execution status

- [ai] Supply revision-bound canonical task trees, project details and frozen Meeting passages to Diane's shared Universal Cell profiles. Keep source content untrusted, permission/schema checks intact, and usage receipts after source-race rejection. Older supplied-context clients remain compatible.
- [ui] Present editable suggested steps before Add steps. Cap breakdowns at eight, reject stale task/day proposals, and provide Undo that preserves subsequent user edits.
- [workflow] Show saved workflow progress on unselected task rows using bounded parent-level batch reads. Coalesce focus/change refreshes; mark lost contact unavailable and fence late results after account changes.
- [runtime] Raise only shared AI timeouts to 390 seconds for bounded multistep processing; standalone direct providers and ordinary sync limits retain their behavior. Candidate UI 0.1.9 and backend 0.1.5 require matching Diane integration.
- [validation] Strict TypeScript, 53 UI tests, build/dist/package gates, the actual-host SDK contract and 43 contextual/compatibility/sync backend tests pass, including the composed three-stage Cell using deterministic transport and failed-stage receipt preservation. The status regression checks every render while switching accounts with the same task ID. Existing standalone shared-agent/shared-account suites pass. Installed-app, phone build and real-provider validation are not claimed.

## 2026-11-10 — Recover edited results and expose retries

- [fix] Add versioned **Discard result** to hosted Review so edited tasks/steps can release their old result and run again. Consume the host's `review_conflict` explanation and block accept/revise while keeping dismissal available; the coordinated host preserves task content and status.
- [ui] Put **Run again** directly in the compact action row after failed/stopped work. Preserve saved session Open, explicit project corrections, closed-task state, and retry identities. Keep **Stop run** available for attention states, including an interrupted revision without a run ID; show Run again only after the host acknowledges stopped.
- [test] Add edited-task discard→rerun, changed-step draft blocking, interrupted discard identity, stale-result dismissal guard, visible failed/stopped retry, and completed-task regressions. Candidate plugin UI: 0.1.8; standalone app sources unchanged.
- [validation] Strict types, 8 suites/43 tests, production build/dist render, package/import checks and actual Diane SDK check pass. Browser visual verification remains uncompleted because the connected browser was unavailable and the cloud browser could not reach the local fixture; no installation or real-agent evidence is claimed by these product tests.

## 2026-11-11 — Compact setup and session headers
- [ux] Align heading and close control on a single shared row, removing the empty upper band in setup and linked-session details. Consolidate duplicate field styles.
- [delivery] Signed Mac app reinstalled/reopened; all56 task files and settings unchanged, shared backend verified and rollback copy retained.
- [test] TypeScript and browser workflow pass; setup/result headers visually verified at340px and600px with keyboard dismissal. Other page header structures reviewed; no unrelated redesign.

## 2026-11-11 — Recover Diane task status
- [fix] Resolve carried-row display IDs to saved session receipts, including older date-prefixed keys; preserve immutable dispatches and avoid ambiguous cross-date/folder matches.
- [ux] Linked tasks show their run status beside the icon, including Finished · Review and Disconnected. No automatic task completion or rerun.
- [delivery] Identity/browser/type checks pass; narrow finished-status visual verified. Signed Mac reinstalled with all56 task files/settings preserved and existing shared backend verified.

## 2026-11-10 — Visible Diane setup and direct Start
- [fix] Measure and constrain the setup panel to the visible window; adapt to content changes, scrolling and resizing, with accessible actions in short windows.
- [ux] Remove the extra Review screen. Start dispatches the workspace/context edited in the setup panel.
- [delivery] TypeScript and short-window browser workflow pass; signed Mac app reinstalled/reopened with matching bundle and shared backend. All56 task files and native settings unchanged; backup retained.

## 2026-11-10 — Deliver CLI/MCP Mac build
- [delivery] Push merged main to the user-confirmed GitHub origin; rebuild/reinstall and reopen Sticky Todo 2.1.16 with the bundled CLI/MCP executable. Preserve shared-backend settings.
- [test] Signed bundle/hash checks and installed CLI/MCP subprocess smoke pass. All 56 task-store files and native config unchanged; app running and runtime backend verified.
- [recovery] Keep prior app/profile/tasks backup; delivery receipt is `output/mcp-install/macos-verification.json`. Document the installed executable path for MCP clients.


## 2026-11-10 — Merge task MCP access
- [integration] Merge the tested CLI/MCP feature into main, preserving newer desktop changes and both sets of tracking entries. Retire its feature branch/worktree; keep unrelated worktrees.
- [test] Merged main passes all 45 native tests, CLI build and CLI/MCP subprocess smoke on disposable data.


## 2026-11-10 — Local task MCP interface
- [feat] Add stdio MCP list/create/edit/delete tools to the native task CLI, with read-only mode, strict inputs, bounded frames and required existing-archive revisions. Reuses local Markdown storage without Diane.
- [fix] Return a JSON error rather than panic when CLI receives only `--kb-path`; document `stopped` status.
- [test] All 45 native tests and a real CLI/MCP subprocess round-trip pass on disposable data; native debug CLI builds.
- [docs] Add local client configuration and meeting-summary integration examples; explicitly document concurrent-writer and UI-operation limits.

## 2026-11-10 — Reinstall and login exchange repair
- [release] Rebuilt/reinstalled the original Mac app; runtime shared backend, signature and all56 unchanged task files verified. Rollback backup retained.
- [fix] Mac return URI worked; the shared backend could fail token minting on a fresh instance. Diane fix a9508536 passes27 sign-in tests and is live at diane-api-00021-gup. Failed consumed attempts require a new sign-in.
- [delivery] Group source into guarded Sync, reviewed local setup/session handoff, and documentation commits. Real post-fix Google sign-in awaits user verification.

## 2026-11-10 — Shared Mac installed
- [release] Original Sticky Todo 2.1.16 rebuilt, signed, installed and relaunched with the Diane shared backend and two-step local setup/session handoff. Runtime backend selection verified; local Diane connection enabled.
- [preservation] All56 task files unchanged after launch. Previous app/profile/WebKit/tasks backed up; native settings preserved except connectDiane=true. Receipt: output/shared-mac-delivery/macos-verification.json. Real Google sync/model execution remains user acceptance.

## 2026-11-10 — Requested desktop reinstall
- [infra] Install the current verified Sticky Todo app alongside Diane at user request; retain original app rollback bundles and preserve profiles/data. Strict signature check and reopened app process verified.

## 2026-11-10 — Original-app Diane setup
- [feat] Grey disconnected Push; Universal Cell workspace/context suggestions remain editable, followed by Review and explicit Start session. Existing local Diane sessions retain Open/Stop and immutable retry receipts.
- [test] 31 Node suites, TypeScript and browser checks pass; live local project/account endpoints and shared cloud health/config respond. No live model/session execution performed.

## 2026-11-10 — One sync action
- [fix] Remove the folder-sync checkbox and label the action Sync. Explicit manual sync enables the existing owner-checked binding; background sync remains gated.


## 2026-11-10 — Empty-file cleanup
- [maintenance] Remove obsolete backend namespace directories, stale Python build/egg-info artifacts and 17 empty phone build logs. No empty tracked source files found; retain tooling locks/markers. Backend source hashes unchanged.

## 2026-11-10 — Remove remaining local intermediates
- [maintenance] Remove 404 generated/stale local files (63.2 MiB) and 20 empty directories, including one hash-identical APK duplicate. Keep the latest APK, unique backups, notebook snapshots and verification records.
- [cleanup] Remove retired demo-seeding script/npm command; retain the isolated browser recorder. Protected app/source hashes and package script paths verified; no application behavior changed.

## 2026-11-10 — Shared Android rebuild
- [release] Original-key 2.1.16+24 (Android versionCode 2024) delivered at repository root; previous root APK replaced. Shared Diane Google popup fix is deployed. Physical login remains acceptance work.


## 2026-11-10 — Repository consolidation

- [maintenance] Audit 558 tracked paths; consolidate 79 completed plans into existing records with anchored links, retaining decisions and evidence. Merge plugin module documentation; remove unused Tauri mobile icons, four obsolete symlinks, build forwarding script and empty shared scaffold. 438 tracked paths remain, with no new tracked files.
- [fix] Android CI now watches/builds phone/; canonical web paths replace stale TypeScript/Vite aliases. Simplify ignore rules and remove temporary browser/Finder files. Preserve pre-existing work, data, artifacts, private configuration and linked checkout.
- [test] 30 Node suites, 42 Rust tests, TypeScript, frontend/plugin builds, Flutter analysis and 138 Flutter tests pass (one existing skip). Plan content/anchor preservation, local links, native assets and diff hygiene verified.

## 2026-11-10 — Preserve shipped Android login fix
- [fix] Carry forward the existing native Google sign-in browser bridge and shipped APK version into main. This is the already-delivered fix; no APK rebuilt.

## 2026-11-10 — GitHub integration
- [refactor] Merge reviewed plugin workflows with existing independent-app history; preserve canonical app folders and adapter regressions. Product gates, actual host SDK checks and26 backend checks pass.

## 2026-11-10
- [fix] Plugin0.1.6 preserves machine capability text while typing and parses comma-separated values only for saving. Failed saves retain the draft; persisted records contain only the clean capabilities array.
- [test] Actual browser typing of gpu, batch preserves the comma, survives a failed save and saves [gpu,batch]; strict host React19/SDK typing and footer alignment/keyboard checks pass.

## 2026-11-10
- [fix] Plugin0.1.5 aligns all three footer labels with a shared14px marker/icon slot and6px gap. Native summary keyboard behavior remains; full-host-style360px browser check measured identical text x positions and verified Enter/Space toggling.

## 2026-11-10
- [refactor] Plugin0.1.4 exposes Scheduling machines directly beside Import & backup and AI settings; remove nested Planning settings and disable Save machines until edits.
- [feat] Quiet scoped preparation refresh after saved Todo changes, with debounce, periodic refresh and lifecycle/account fencing. Explicit Send remains required to execute work.
- [test] Strict host React19/SDK typing, 360px full-host-style footer capture/save retry, and preparation lifecycle checks pass without model calls.

## 2026-11-10
- [infra] Reinstall original Todo Mac app with protected rollback/profile/task backup; verify all 56 task files and profile unchanged. Deliver same-key Android build21 (split2021), preserving current service and disabling shared cutover.
- [test] Native 42 tests and selected-task browser folder-registration checks pass; no model execution or phone installation.

## 2026-11-10
- [fix] Restore the missing standalone Diane handoff icon in selected-task actions.
- [feat] Suggest only a unique task-context workspace; allow explicit workspace/folder choice before Run, preserve immutable dispatch receipts and leave uncertain choices blank.
- [refactor] Plugin 0.1.3 keeps overview outcomes/project/next-step details behind task selection while preserving due/review signals.
- [test] 30 Node suites, TypeScript and narrow browser handoff/keyboard/folder-registration/idempotency checks pass. Shared-service cutover remains disabled in installation builds.

## 2026-11-10
- [feat] Standalone Todo keeps its original UI while supporting central account sign-in, verified pending-edit migration, shared Universal Cell AI and exact dated task links. Explicit direct providers remain available.
- [fix] Set the canonical web build root after folder moves so native bundles contain index.html; quiet sync reuses complete snapshots without dropping offline edits.
- [test] 29 Node suites, 42 Rust tests and 137 Flutter tests pass (one existing skip); TypeScript and Flutter analysis clean. Shared signed Android build20 staged, not installed/published.

## 2026-11-10
- [perf] Release canonical sync adapter 0.1.4: owner/schema-scoped generation checks avoid full canonical scans on quiet polling; empty-container changes advance the clock. 17 backend tests pass.


## 2026-11-10
- [fix] Route Android Google sign-in browser launch through the registered native links channel. Deliver original-signer shared-backend APK2.1.16+23/code2023 at the repository root; six account/link checks pass.

## 2026-11-10
- [android] Build shared-backend ARM64 APK 2.1.16+22 / code2022 with `DIANE_SHARED_CUTOVER=true`; original release signer retained. Existing production builds remain standalone unless this explicit define is set. APK verification recorded in `docs/plans/6-diane-handoff.md`.

## 2026-11-10 — Product-owned hosted task execution

- [source] Recover the exact pinned Todo UI 0.1.6 and compatibility backend 0.1.4 into additive `plugin/`, with checksums/provenance and an independent React 19 build. The missing producer commits remain documented; standalone React 18/Tauri/Flutter sources and backend behavior are unchanged. UI candidate: 0.1.7 on `feat/plugin-workflow-review`.
- [workflow] Replace the selected-task handoff stack with a compact project/action row: Run stays in Todo, Open uses the saved session/project, and Review exposes exact-version Accept & complete / Request changes. Keep automatic preparation, explicit local project correction and idempotent retries; retrieve bounded previous-attempt sessions from existing host history.
- [reliability] Preserve review drafts across task-record refreshes, wait for canonical task saves, keep save failures retryable, fence account/task changes, and coalesce active-run status requests. Stale displayed results require Review latest. Stop run stops execution without implicitly stopping or accepting the Todo task.
- [validation] Clean independent install, strict types, 8 suites/34 tests, production build, actual-dist render without global React/network, package/import/peer gates and real Diane SDK export checking pass. The backend wheel rebuild retains exact original module bytes. No live execution, installed-app or production-browser acceptance is claimed.
- [scope] Shared project binding, complete historical workflow retrieval and whole-run Git isolation/diff/checks/merge remain host work. No simulated Merge control or new approval flow is added. See [plan 18](history/shiprite-and-plugin.md#18-hosted-task-execution-controls) for verification and acceptance limits.

## 2026-11-10
- [fix] Backend0.1.3 preserves canonical goal relationships on standalone reassignment and refuses invalid/cross-date task graphs instead of returning a destructive empty snapshot.
- [feat] Add dry-run/expected-revision derived-goal-link repair for already-seeded records; preserve legacy sync revisions and task text/status. Fifteen tests pass; immutable wheel retained for parent migration.

## 2026-11-09
- [feat] Add product-owned canonical `/v1/sync` projection, original v1/v2 validation, CAS/idempotent writes and original-revision migration seeds. Task bodies remain in shared canonical records; metadata/receipts contain hashes rather than a second live payload store.
- [test] 12 backend contract/SQLite/FastAPI checks pass; build `diane-todo-plugin` 0.1.2. No production migration or default cutover yet.
- [docs] Consolidate product folder ownership into the existing folder guide; retain compatibility symlinks and legacy rollback backend.
- [docs] Start original `/v1/sync` compatibility over Diane canonical records, shared sign-in and standalone web/phone integration; preserve UI and defer live cutover until parent migration.

## 2026-11-09 — Product-owned release structure
- Move app sources into desktop/web/phone/plugin; retain legacy build paths and standalone UI. Plugin UI/backend source now belongs to this product; shared-service cutover remains pending.

## 2026-11-08 — Commit and push sync/UI follow-ups

- [repository] Commit the reviewed sync-read/retry fixes, shared typography, read-only recovery UI and direct phone cloud action as `f60e7ed`; push to origin/main and verify the remote commit. Generated APKs, local reports, rollback copies and credentials remain excluded.
- [validation] Existing verification covers 26 Node suites, TypeScript, 41 native tests, 127 phone tests/analysis, UI previews and the signed +19 APK.

## 2026-11-08 — Phone cloud button syncs directly

- [mobile] Replace cloud-to-Account navigation with the existing manual sync command, a compact busy indicator and brief controller-result feedback. Keep configuration/conflict details in Settings and preserve draft/save/offline guards; no implicit account enablement.
- [verification] All 127 phone tests and analysis pass, including route preservation, direct requests, busy/off states and deferred feedback. Original-key APK delivery tracked in [16-4](history/accounts-and-sync.md#16-4-phone-sync-shortcut).
- [delivery] Signed production 2.1.16+19 / 2019 delivered at `release/todo-sticky.apk` (19.88 MB), with matching original certificate, v2 signature, ZIP integrity, 16 KB alignment and service origin verified. Prior +18 APK retained.

## 2026-11-08 — Install final sync, typography and recovery clarification

- [desktop] Install the final combined Mac build with sync-read/retry fixes, one footer shape, shared typography and read-only recovery labels. Signature/bundle hashes and launch verify; all 56 task-folder files/native config unchanged, with a verified rollback copy.
- [android] Deliver original-key 2.1.16+18 / 2018 at `release/todo-sticky.apk` (19.88 MB). V2 signature, package/version, ZIP integrity, 16 KB alignment and service URL verify. Final checks: 26 Node suites, TypeScript, 41 native tests, 124 phone tests/analysis and visual previews. [Receipt](history/interface-and-workflow.md#4-54-consistent-text-emphasis).

## 2026-11-08 — Simplify typography and distinguish recovery backups

- [design] Apply shared regular-content and semibold-heading/emphasis roles on Mac and Android. Remove first-line/length-based bolding and inferred project titles; show full project text as plain content. Shared Flutter styles retain resolved fonts across body and list tiles.
- [recovery] Clearly label saved originals as read-only recovery backups, with Mac/Cloud before-sync titles and no apply controls. Only pending conflicts present individual choices.
- [verification] Existing project workflows and compact/wide/enlarged browser checks pass; WebKit/Chrome task/project typography and real-font phone previews reviewed. Final combined delivery is tracked in [4-54](history/interface-and-workflow.md#4-54-consistent-text-emphasis).

## 2026-11-08 — Correct false sync edit detection and footer shape

- [sync] Reproduce the reported missing-date mismatch without edits. Align canonical targeted reads with history for absent, empty and duplicate sections while preserving default task-API behavior. Both clients preserve genuine concurrent local work and retry neutrally, with one prompt retry before normal polling.
- [ui] Remove native button appearance from the footer so Goals and neighboring controls share one 4px rounded rectangle. Keep visible keyboard focus; WebKit/Chrome compact checks pass.
- [verification] 41 native tests, 26 Node suites, TypeScript and 124 Flutter tests/analysis pass. Mac reinstall and original-key Android +17 delivery are tracked in [16-3](history/accounts-and-sync.md#16-3-false-local-change-detection) and [4-53](history/interface-and-workflow.md#4-53-consistent-footer-control-shape).

## 2026-11-08 — Publish and verify 2.1.16

- [release] Publish [v2.1.16](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.16) as latest with 14 assets. macOS universal, Windows, Linux and publication workflow `42438376556` succeed; both Android CI runs succeed.
- [verification] Validate public manifest coverage for all four desktop targets, download all three unique update packages and verify their trusted-key signatures and trusted comments. Published Mac GUI/task-helper binaries both contain ARM64/Intel slices and pass strict bundle-signature checks. Source, tag and delivery records are pushed; [receipt](history/releases-and-upkeep.md#4-52-publish-2-1-16).

## 2026-11-08 — Deliver 2.1.16 locally and start public release

- [desktop] Rebuild/sign/install Mac 2.1.16 and verify launch, exact bundle hashes, signature and unchanged task/config files; retain app/task/native/WebKit rollback copies.
- [android] Deliver original-key 2.1.16+16 / 2016 at `release/todo-sticky.apk` (19.88 MB), with verified v2 signature, package/version, ZIP integrity, 16 KB alignment and service origin.
- [publication] Commit source as `47d2271`, bump/tag `df8c0c2` and push both to origin/main. Hosted release `42438376556` and Android CI are running; public verification follows in [4-52](history/releases-and-upkeep.md#4-52-publish-2-1-16).

## 2026-11-08 — Merge independent sync edits and review individual conflicts

- [sync] Merge goals, steps and nested daily tasks by stable ID and acknowledged ancestor. Combine separate additions/fields and safe deletions; retain genuine field, edit-versus-delete and order choices. Each choice preserves unrelated changes. Save exact originals and the combined local record before revision-guarded upload; interrupted retries reuse their mutation identity.
- [ui] Replace whole-record replacement controls with individual item/field choices on Mac and Android. Background checks stay quiet, text-editor blur alone can schedule an editing retry, and unchanged choices/scroll remain stable. Changed fields invalidate only their own selection; saved-copy identity remains stable as history grows.
- [release readiness] Preserve an existing owner/folder service URL when upgrading to a public build, and add an official pinned-Git fallback for unavailable Flutter archives in CI. All 25 Node suites, TypeScript, Android analysis/121 tests and compact/wide browser review pass. [Implementation](history/accounts-and-sync.md#16-2-smart-merge-and-stable-review); publication tracked in [2.1.16](history/releases-and-upkeep.md#4-52-publish-2-1-16).

## 2026-11-07 — Install automatic-sync Mac build and deliver Android +15

- [desktop] Restore the Rust toolchain, rebuild/sign and reinstall Mac with exact bundle verification and successful launch. All 56 task-folder files and native config remain unchanged; app/task/native/WebKit rollback copies retained. All 23 Node suites and TypeScript pass.
- [android] Restore official Flutter 3.47.8 / Dart 3.13.7, fix a guarded assertion in the new fake-clock test and pass all 102 tests, analyzer and changed-file formatting. Deliver production +15 / 2015 at `release/todo-sticky.apk` (19.75 MB); original-key v2 signature, package/version, ZIP integrity, 16 KB alignment and service origin verify. Previous APK retained; no phone installation, public release or backend change. Delivery evidence: [16-1](history/accounts-and-sync.md#16-1-automatic-sync-frequency).

## 2026-11-07 — More automatic Mac and phone sync

- [sync] Reduce both clients' foreground remote checks from 60 to 15 seconds; retain 900ms saved-change debounce and automatic periodic retries. Mac checks on visibility return as well as focus/online; Android resumes immediately.
- [fix] Empty focused Mac capture no longer suppresses polling. Active Mac Focus defers only incoming focus history, allowing task/goal sync; ending Focus schedules the deferred history. Preserve draft protection, conflict review, compare-before-write and offline core operation.
- [validation] All 23 Node suites, TypeScript and frontend production build pass, including synthetic automatic arrivals, draft resume, offline retry, overlap, hidden/paused polling and Focus deferral. Android lifecycle/retry regressions added but cannot run: default Dart 3.11.5 is below required 3.13 and the former temporary Flutter 3.47.8 SDK is missing. No installed-app/backend/public-release changes. [Plan](history/accounts-and-sync.md#16-1-automatic-sync-frequency).

## 2026-11-02 — Simplify project editing and review

- [ui] Use consistent inline Save/Cancel and Cmd/Ctrl+Enter/Escape for project text and steps. Edit actual scheduled task text/work date in place; provide a compact Project return from full daily-task review. Preserve changed drafts on attempted navigation and restore editor focus.
- [safety] Capture original edit snapshots; reject newer external changes. Date moves preserve status/deadline/children/goal links, save destination before source cleanup and use existing journal recovery. Pending writes retain one immutable edit until retry/discard.
- [delivery] 22 Node suites, TypeScript/build and production browser edit/cancel/stale/retry/date/navigation/layout checks pass. Mac rebuilt/reinstalled and launched with all 56 task files/settings unchanged; no backend or Android changes. [15-4](history/planning-and-goals.md#15-4-project-editing-review).

## 2026-11-02 — Mac project editor and phone-created goal details

- [desktop] Open long-term goal titles to view/edit their existing descriptions and steps. Add manual or reviewed AI steps, schedule selected work, open linked tasks, assign existing tasks to projects and filter Progress. Add editable multi-day project proposals with date/budget/weekday validation.
- [recovery] Preserve the shared goal/task schema; journal cross-file writes, compare before replacing dates and retain backups. Retry skips acknowledged dates; removing a step or discarding remaining writes keeps daily work. Stale/duplicate proposals are rejected before mutation.
- [ui] Apply self-explanatory-ui with flat lists, direct title entry, concise actions, accessible labels and contextual deletion/recovery consequences. Preserve selected texture and existing paragraph/drag behavior.
- [delivery] Mac rebuilt, signed, installed and reopened, including pending sync efficiency. Android, sync, Mac and documentation source batches pushed to main and remote verified. All 56 task files/settings unchanged. 22 Node suites, TypeScript, 40 native tests, production browser workflows and existing 100 Android tests pass. [15-3](history/planning-and-goals.md#15-3-mac-project-planning).

## 2026-11-01 — Faster, quieter client sync

- [performance] Batch unchanged acknowledgements; skip no-op metadata writes. Desktop checks affected dates instead of rescanning the archive per download and refreshes once per batch. Android compares scoped live records rather than cloning the entire notebook per apply.
- [interaction] Use 900ms edit debounce, resume after editing, allow empty capture focus and count actual changed records. Ordinary editing waits are status messages; conflict/recovery safeguards remain.
- [validation] 21 Node suites/TypeScript and 100 Flutter tests/analyzer pass, including idle-save counts, targeted-read/reload counts, concurrent edits and existing conflict/schema migration checks. Original-key APK +14 delivered; Mac bundle built, installation awaiting normal app quit. [Delivery](history/accounts-and-sync.md#16-sync-efficiency-and-interaction).

## 2026-11-01 — Minimal project UI clarity pass

- [ui] Rename goal Generate plan to Suggest steps, clarify the daily project budget with minute-valued choices, and remove the repeated proposal instruction in favor of an accessible Edit proposed task icon. Preserve removal, apply/discard, labels, warnings and save recovery.
- [scope] One self-explanatory-ui pass; no task/planning logic or navigation changes. All 97 tests and normal/enlarged visual review pass; original-key APK +13 rebuilt and verified. [Delivery](history/planning-and-goals.md#15-2-minimal-copy-pass).

## 2026-11-01 — Android project attribution and multi-day AI planning

- [features] Add Assign to project in the task menu, linked-work access in Project tasks, and Plan across days with range, daily project budget and weekdays-only controls. Reuse existing goal steps or review/edit/remove AI suggestions before adding them to daily lists.
- [reliability] Keep generation/discard read-only; reject changed notebooks, invalid dates/budgets, duplicate tasks and already scheduled steps before applying. Save project steps and all dates together; Retry persists the same mutation without duplicating tasks. Keep explicit child-project links when assigning a parent.
- [delivery] Original-key Android +12 / 2012 delivered at `release/todo-sticky.apk` (19.75 MB). Analyzer/formatting and all 97 tests pass; normal/enlarged screenshots reviewed and emulator update preserves notebook bytes. [Evidence](history/planning-and-goals.md#15-1-android-project-planning). No new database/schema/backend deployment; Mac project editor remains follow-up.

## 2026-11-01 — Tighten phone drag controls

- [ui] Reduce space before the visible grip from 44px to 14px and the root text inset from 104px to 66px. Use equal 12px optical gaps, first-line vertical alignment and shared Today/Earlier geometry; preserve nested indentation and drag actions.
- [validation] Flutter formatting/analyzer and all 86 tests pass; normal/enlarged screenshots and expanded nested rows reviewed. Original-key Android +11 delivery tracked in [14-1](history/tasks-and-steps.md#14-1-compact-phone-grip).

## 2026-11-01 — Publish local spacing and deployment records

- [repository] Fetch origin/main and confirm it matches ba07999; no incoming changes need merging. Publish the local spacing fix, production deployment evidence and clarified project-goal planning scope in separate source/documentation commits.
- [delivery] Rebuild the original-key Android +10 APK from the committed source; delivery evidence is tracked in [14](history/tasks-and-steps.md#14-consistent-task-control-spacing). Local outputs, notebooks and signing credentials remain excluded from Git.

## 2026-11-01 — Consistent task controls and project-goal clarification

- [ui] Preserve equal desktop grip/checkbox/title gaps across paragraph and short titles. Share phone daily/Earlier grip geometry, explicit checkbox size and first-line scaled alignment; expanded actions and nested rows follow the parent title column.
- [validation] Desktop geometry and screenshots at 340/460/1000px pass; Flutter analyzer/all 86 tests pass, with normal/enlarged screenshots. Mac rebuilt/installed with data preserved; Android +10 packaging tracked in [14](history/tasks-and-steps.md#14-consistent-task-control-spacing).
- [direction] Record the user's clarified project-based long-term goals, attribution of existing work, schedulable project steps and multi-day AI planning in [15](history/planning-and-goals.md#15-project-goals-and-multi-day-planning). This is the next scope, not part of the spacing build.

## 2026-11-01 — Deploy goal-plan sync and rebuild production apps

- [backend] Deploy source ba07999 to Cloud Run revision `sticky-todo-sync-00012-z9w` at 100% traffic. Verify payload schemas 1/2 and goal planning, health, rejected anonymous/invalid tokens and unchanged environment/runtime/scaling settings; no user records accessed.
- [desktop] Rebuild and install the signed Mac app with goal-metadata compatibility. Launch and exact bundle verification pass; all 56 task files/native settings unchanged, with a verified rollback backup.
- [android] Build original-key production 2.1.15+9 / 2009 at `release/todo-sticky.apk` (19.62 MB). Signature, package and 16 KB alignment verified; dedicated emulator update preserves notebook bytes. This updates production, unlike the separate preview.
- [validation] 19 backend tests, 20 Node suites, TypeScript, 40 native tests, Flutter formatting/analyzer and 86 Flutter tests pass; desktop paragraph workflows checked in production assets. Evidence and hashes: [13-1](history/planning-and-goals.md#13-1-production-deployment).

## 2026-10-31 — Goal plans and Earlier dragging on Android

- [mobile] Add handle-only Earlier-to-Today dragging with row/header/empty targets, insertion feedback, edge scrolling and cancellation. Full task trees retain identity, metadata and persistence; daily reordering still handles hidden completed rows.
- [goals] Add a flat goal plan editor with manual steps, editable AI proposals and selected scheduling to Today or a chosen date. Scheduled steps open their actual daily task; goal badges and Progress filters retain the connection across moves and completion. Repeat scheduling is idempotent, and all dated fragments must finish before a plan step counts as complete.
- [storage] Preserve bounded plan/link metadata in JSON, Markdown, desktop transforms and backend validation. Negotiate payload schema 2 with legacy projections, metadata-preserving legacy edits and safe baseline upgrades. Goal-bearing notebooks pause sync against the existing old service; the compatible backend source is prepared but not deployed.
- [review] Keep rows flat and actions concise, with tooltips/accessibility names and consequential warnings. Responsive wrapping fixes wide/enlarged text; phone workflow, AI review and simulated keyboard layouts were reviewed at 360 px and 100%/150% text.
- [validation] Flutter formatting/analyzer clean; 86 Flutter tests pass, plus opt-in real-font goal screenshots. Also pass 20 Node suites, TypeScript, frontend build, 19 backend tests and 16 native module tests. No physical-phone or live-provider acceptance is claimed.
- [delivery] Publish verified source to main and upload version 2.1.15+9 to Dropbox as a separately installable optimized ARM64 **Sticky Todo Preview** APK (19,622,467 bytes); signature, ZIP and alignment checks pass. The original release key is unavailable here, so the production APK is preserved. Details and remaining backend/production-signing steps: [13](history/planning-and-goals.md#13-goal-planning-and-mobile-drag).

## 2026-10-31 — Paragraph-friendly tasks on Mac and Android

- [tasks] Replace single-line desktop capture/title/step editors with growing textareas, preserve paragraph whitespace in rows and soften long text weight. Enter inserts newlines; Add/Save or Cmd/Ctrl+Enter commits. Android capture and steps use newline keyboards and bounded scrolling with keyboard-aware height.
- [review] Apply self-explanatory-ui to task capture/editing/actions: remove redundant prompts, shorten phone Edit task wording, preserve accessible names, explicit commit controls and consequential warnings. Verify compact/wide desktop and phone paragraph/editor layouts.
- [storage] Preserve multiline/comment-containing text in escaped Markdown metadata on both clients; keep nested task identities and finish metadata intact. Native API and all sync validators accept paragraph strings. Deploy sync revision `sticky-todo-sync-00011-jbv` after backend regression checks.
- [delivery] Final Mac bundle reinstalled and launched with all 56 task files/settings unchanged; installed CLI paragraph round trip passes. Same-key Android +8 APK delivered at `release/todo-sticky.apk`; no physical phone attached.
- [validation] 19 Node suites, 37 native tests, 16 backend tests, TypeScript, desktop paragraph/action browser checks, and 64 Flutter tests with screenshots pass; Flutter analyzer is clean. Final delivery evidence and acceptance limits: [12](history/tasks-and-steps.md#12-paragraph-friendly-tasks).


## 2026-10-31 — Publish reviewed source in batches

- [repository] Commit account/native transport, desktop workflows, Android parity, Goals material and shared documentation in five separate batches, then push origin/main and verify remote HEAD. Ignore local browser sessions and all review/delivery output, preserving artifacts on disk.
- [validation] 19 Node suites, TypeScript, 15 backend tests, Flutter formatting/analyzer and 60 Flutter tests pass; candidate-source scan finds no credential patterns or large artifacts. Publication receipt: [11](history/releases-and-upkeep.md#11-batched-source-publication).

## 2026-10-30 — Goals follows the selected note material

- [fix] Share the Frosted/Liquid surface with Goals and Routines, replacing both base and compact fixed-yellow overrides while preserving Paper defaults and the saved preference.
- [verification] Existing material/promotion browser suite now checks open Goals for all three materials at 340/460/1000px; screenshots reviewed. Production/native builds pass; Mac reinstalled and launched with exact bundle/signature checks and all 56 task files/native settings unchanged. [Details](history/interface-and-workflow.md#10-3-goals-material).

## 2026-10-30 — Workflow review, Mac installation and Android +7

- [mobile] Add matching Search/Progress, optional local recurrence, remembered planning setup with time budgets/breaks, original-step fingerprint protection, focus-task review and compact account state. Generated task identities match desktop; routine definitions remain local.
- [review] Harden desktop routine lookup; fix phone enlarged-text header/confirmation overflow, move Focus controls ahead of graphics and reveal Review task after completion. Stopped tasks no longer inflate completion counts.
- [delivery] Install and launch the verified Mac bundle with all 56 task files/native settings unchanged. Deliver same-key ARM64 APK `release/todo-sticky.apk`, 2.1.15+7 / 2007, 19.49 MB. Isolated emulator update preserves notebook bytes and exposes new controls.
- [validation] 19 Node suites/TypeScript/desktop browser workflows and 60 Flutter tests/analyzer pass; production builds/signatures and phone screenshots reviewed. Backup, hashes and acceptance boundaries: [10-2](history/interface-and-workflow.md#10-2-review-install-and-android). No public release/backend changes.

## 2026-10-30 — Desktop workflow improvements and UI/UX review

- [features] Add original-date task/step Search, a day/week Progress page, quiet Earlier tasks awareness, device-local optional recurrence, inline plan budgets/breaks, remembered planning window/machines, post-focus task review and a compact truthful sync indicator.
- [recovery] Retain edited/started/legacy plan steps when replanning; validate unavailable time and budgets; acknowledge routine occurrences only after task save, deduplicate retries, and preserve unreadable schedules. History reads remain lazy, bounded and shared while pending.
- [review] Inspect compact/default/wide screenshots and user flows. Fix hidden plan proposals, duplicate pause controls, internal status labels, invalid date display and footer wrapping. Keep capture, manual completion, independent goals and task ordering intact.
- [validation] TypeScript/build, 19 Node suites, 36 native tests and four production browser suites pass. See [10-1](history/interface-and-workflow.md#10-1-desktop-workflow). Desktop source only; Android UI, installed apps, releases and live user data unchanged.

## 2026-10-30 — Functional improvement scope and design safeguards

- [planning] Reconcile all twelve review points with user feedback in [plan 10](history/interface-and-workflow.md#10-user-workflow-improvements). Reuse task/subtask ordering and applied-plan editing; hold goal linking and completion redesign. Specify quiet backlog awareness, search, optional recurrence, inline planning inputs, clearer dates, post-focus review, Progress and minimal sync status.
- [review] Check previous compact-layout, direct-action, copy, startup, date-editor, archive-loading and conflict-recovery fixes. Record truthful dashboard/date metrics and date-level sync indicators as design gates.
- [scope] Documentation only; no app implementation, deployment, installation or user-data changes. Platform/delivery scope remains open.

## 2026-10-30 — Phone drag grips and icon actions

- [mobile] Add a visible six-dot grip for immediate daily task reordering; preserve hidden completed tasks through visible-to-stored index mapping. Focus, Add step, Suggest and Move use icon buttons; horizontal dots reveal editing, copy, status and delete.
- [validation] Flutter analysis and all 52 tests pass, including drag/reload, filtered reorder, 360px layouts and enlarged text. Optional phone screenshots render successfully and the expanded task layout was visually reviewed. Physical-phone interaction remains unverified.
- [delivery] Build Android 2.1.15+6 / versionCode 2006 with the existing release key and configured sync service; delivery at `release/todo-sticky.apk`. See [7-4](history/phone.md#7-4-phone-task-controls).

## 2026-10-30 — Account workspace, conflict recovery and sync progress

- [ui] Replace Account descriptions and prominent export controls with compact identity/sync rows, aligned buttons and visible stage/count/elapsed progress. Add in-place Conflicts & recovery with readable task trees, differences-only filtering, version selection, saved-copy browsing and scoped export.
- [safety] Preserve both versions on conflict detection, deduplicate copies, and reject choices if the reviewed contents or cloud revision changed. Android uses the same protection; no user conflicts were resolved automatically.
- [sync] Accept legacy blank checklist titles across the backend and both clients, preserving older notes. Replace Mac frame-only waits with a bounded fallback; error context identifies the stage/date. Deployed backend revision `sticky-todo-sync-00010-62k`; live uploads now succeed.
- [delivery] Reinstall Mac with all 56 task files/settings unchanged; deliver signed Android +5 at `release/todo-sticky.apk` (19.43 MB, same key). TypeScript, 18 Node suites, 15 backend tests, Flutter analysis/50 tests, browser layout/interaction checks and emulator update pass. [Progress](history/accounts-and-sync.md#8-6-sync-progress-and-historical-checklist-compatibility), [workspace](history/accounts-and-sync.md#8-7-account-controls-and-conflict-workspace).

## 2026-10-29 — Finish sign-in directly after Google

- [fix] Match user-review’s immediate post-Google completion: the user’s original sign-in click now submits the protected handoff after account selection, without a second Connect this account gate. Keep explicit account choice and separate sync opt-in; clarify retry/cancellation and prevent duplicate submissions.
- [fix] Reload fresh app fragments in a reused sign-in tab so an earlier session/challenge cannot remain active. Browser cleanup no longer blocks return.
- [validation] Reproduce the old zero-handoff/second-button behavior in isolated Chrome, then verify single-click completion and fresh-request reuse locally and on the hosted page using synthetic identity responses. All 16 Node suites pass. Deploy revision `sticky-todo-sync-00009-zz6` and verify exact served source/no-store/auth rejection. No app reinstall or user-data changes. [Record](history/accounts-and-sync.md#8-5-complete-google-sign-in-without-a-second-confirmation).

## 2026-10-29 — Return to app after Google confirmation

- [fix] Register a fixed token-free `todo-sticky://account-return` callback on macOS/Android. Successful browser confirmation attempts return and exposes a fallback link; older clients retain manual-switch instructions. Android consumes the protected handoff only after returning to the foreground.
- [delivery] Deploy web revision `sticky-todo-sync-00008-mr2`, install the verified Mac build with 56 task files/settings unchanged, and replace `release/todo-sticky.apk` with signed 19.36 MB Android +4.
- [validation] 16 Node suites, 36 native tests, 45 Flutter tests, analysis and 14 backend tests pass. Actual native callbacks retain the same Mac process and Android Account screen; deployed files match source and unauthenticated sync remains denied. [Details](history/accounts-and-sync.md#8-4-browser-return-after-account-confirmation).

## 2026-10-29 — Concise Android screen copy

- [ui] Remove repetitive intros, slogans and permanent instruction blocks across Notes, Account, Settings, AI, Machines, Goals/Routines, Focus, Music and Plan. Keep current data, accessible control names, upload consent, conflicts/recovery, replacement warnings and errors.
- [delivery] Rebuild `release/todo-sticky.apk` as 2.1.15+3 / 2003, still 19.36 MB, with the same release key and prefilled sync URL. Preserve the previous release in ignored local artifacts.
- [validation] Flutter analysis and all 44 tests pass, including narrow/enlarged-text cases. Review ten Android surfaces and verify in-place update preserves the synthetic notebook. Final package signature passes; [record](history/phone.md#7-3-concise-android-copy).

## 2026-10-29 — Backend-connected macOS reinstall

- [delivery] Rebuild and install `/Applications/Sticky Todo.app` with the deployed sync origin prefilled through `VITE_SYNC_SERVER_URL`. Preserve saved overrides, account consent and local data; Google login and folder-sync opt-in remain explicit.
- [validation] Live public Firebase config, TypeScript and 15 Node suites pass; optimized native build, strict signature, installed bundle hashes and launch verify. Back up app/settings/WebKit/tasks; all 56 task files and native settings unchanged after launch. Details: [8-3](history/accounts-and-sync.md#8-3-backend-connected-macos-install).

## 2026-10-29 — 19.36 MB Android release APK

- [delivery] Replace `release/todo-sticky.apk` with optimized ARM64 2.1.15+2 (versionCode 2002), reducing the APK from 86.82 MB to 19.36 MB (77.7%). Retain all features and prefill the deployed sync URL. Persistent release signing stays outside Git; prior debug installs require export/reinstall/import because their certificate differs.
- [validation] Flutter analysis, all 44 tests, APK signature/ABI/debug-content checks, and isolated Android emulator launch/task persistence/account configuration checks pass. Runtime error log is empty; original debug download retained. Details: [7-2](history/phone.md#7-2-smaller-android-release-apk).

## 2026-10-29 — Safe repository folder cleanup

- [maintenance] Remove reproducible Rust compiler caches, backend bytecode, selected Finder metadata and the empty `.cursor/`; retain native binaries, bundles, rollback copies, task data, private configuration, dependencies and delivery evidence.
- [documentation] Add the folder/script guide and ignore local linked checkouts. Preserve the unmerged `today-first-planning` worktree and existing deployment/APK changes. Native rebuilds will take longer after cache removal.

## 2026-10-29 — Correct APK filename

- [delivery] Rename the local APK to `release/todo-sticky.apk` and update its documentation to match the repository name.

## 2026-10-29 — Short local APK path

- [delivery] Copy the verified Android APK to `release/sticky-todo.apk`, confirm matching SHA-256 and ignore local release downloads in Git.

## 2026-10-29 — Live account-sync backend

- [deployment] Link `sticky-todo-20261028` to the user’s new dedicated billing account and deploy the Singapore Cloud Run backend with its dedicated runtime, owner-only access and active login-handoff TTL. Authorize the service hostname in Firebase Google sign-in; document the desktop/Android service URL.
- [fix] Add `/v1/health` after observing Google frontend 404 responses specifically for `/healthz`; actual configuration/sign-in/sync routes work. Remove the temporary Taiwan diagnostic service.
- [validation] All 14 backend tests and 27 live synthetic checks pass, including runtime-signed handoff, Firebase exchange, conflict/idempotency/pagination, isolation and direct Firestore denial. Restore owner-only access and delete all disposable accounts/records. No real notes uploaded; real Google browser login and physical two-device acceptance remain.

## 2026-10-28 — Account integration and demo source checkpoint

- [repository] Prepare the user-requested commit/push of integrated Android/account-sync source, local-install and deferred-cloud records, and preserved README/demo work. Clarify that current main includes accounts while the public v2.1.15 desktop release predates them.
- [validation] Diff whitespace and demo recorder syntax checks pass; prior application/native/CI verification is recorded below. Downloaded APKs and local deployment artifacts remain ignored.

## 2026-10-28 — Local delivery complete; cloud deferred

- [decision] User chooses to use the installed desktop app and delivered Android APK locally while awaiting a billing-project quota increase. Preserve existing Google Drive Sync billing and all other projects. Backend deployment and live synchronization remain pending; no quota request has been submitted by this agent.
- [verification] Recheck installed macOS signature and APK presence; record the resumption steps in [8-2](history/accounts-and-sync.md#8-2-google-cloud-account-sync-deployment).

## 2026-10-28 — Account-sync local integration and installation

- [integration] Fast-forward local main to `57fad2d`, including Google account sync and Flutter Android, while preserving all unrelated demo work. Remote main is unchanged.
- [android] Retrieve the account-enabled ARM64 review APK from successful CI run `40055668420`; verify GitHub’s artifact digest and the Android signature. Live syncing requires a configured Firebase/Cloud Run service.
- [install] TypeScript, 15 Node suites, 35 native tests and optimized build pass. Reinstall and launch macOS account-sync build; strict signature/full bundle hashes verify, all 55 task files unchanged. App, WebKit, settings and tasks backed up; [delivery record](history/phone.md#8-1-local-account-sync-install-and-android-delivery).
- [cloud] User authorizes a separate project and Google sign-in. Create `sticky-todo-20261028` and enable Firebase Google sign-in, register its Web app, create Singapore Firestore and deploy deny-all client rules; billing link rejected by Google’s billing-project quota. Await user’s resolution choice in [8-2](history/accounts-and-sync.md#8-2-google-cloud-account-sync-deployment).

## 2026-10-24 — Android account integration verified

- [account] Connect Flutter to the shared Google browser handoff and Firebase REST session lifecycle, with secure credentials, foreground sync, explicit account binding and recoverable conflict choices. Validate all downloaded records before local changes; upload completed sessions before applying retained cloud history.
- [validation] Integrated phone analysis, all 44 tests, narrow/enlarged Account layouts and ARM64 debug APK signature checks pass. Test real documented custom-token/refresh response shapes, cancellation, old/new credential-write races, offline retries and malformed downloads. No live Firebase deployment or physical-device sign-in is claimed.

## 2026-10-24 — Google account and sync branch

- [account] Add system-browser Google sign-in through Firebase, one-time proof-bound handoff, optional per-folder syncing and account isolation.
- [sync] Add authenticated Cloud Run/Firestore records, strict payload allowlists, revisions/tombstones, offline three-way reconciliation and explicit per-day conflict review with recovery export. Preserve Markdown via native content checks and preimage backups. Sync completed focus history only after explicit opt-in.
- [validation] Merge main `4d78345`; TypeScript, frontend build, all 15 Node suites, 14 backend tests and 34 native tests pass in the account branch. Live Google/Firebase deployment and two-device acceptance remain pending. Compact 340px Account setup and failed-service containment checks pass. No cloud resources were created.

## 2026-10-24 — Android CI SDK bootstrap

- [ci] Explicitly request platform-tools, Android platforms 35/36 and build-tools 36.0.0 so `setup-android@v3` no longer requests the removed `tools` package. Keep license acceptance while suppressing its full text. Verify the action's official v3 input schema/parser and workflow YAML; app code and the verified APK are unchanged.

## 2026-10-24 — Diane phone protocol review

- [docs] Inspect Dear Diane's authenticated remote APIs and verify that its separate Todo companion router still rejects remote hosts through `local_only`. Replace the vague relay limitation with the exact protocol restriction, current desktop control omission and required backend work. Preserve Copy agent prompt; no runtime or Dear Diane changes.
- [validation] Apply the standard Dart formatter to existing phone source/tests so the exact CI formatting gate passes. Analyzer clean and all 22 tests pass; rebuild the standalone ARM64 debug APK from the final formatted source. The Diane review adds no runtime behavior or dependencies.

## 2026-10-24 — Flutter Android review branch

- [mobile] Add a native Flutter app with offline tasks, hierarchy, date/backlog/moves, finish promises, goals/routines, provider suggestions and validated planning, scoped Undo, album recommendations and reload-safe Focus.
- [mobile] Adapt the warm note to phone navigation, large touch targets, explicit drafts, note materials and a native orbital route. Add Android file import/export, secure API keys and a documented cross-platform sync seam.
- [validation] Flutter analysis is clean; all 22 domain/provider/phone tests plus optional visual capture pass. Inspect four phone screens, verify enlarged text, build ARM64 debug APK and verify its manifest/signature/native binary headers. Add Android review-build CI. Full feature matrix and desktop-specific boundaries are in `phone/README.md`; physical-device/provider acceptance remains pending.

## 2026-10-24 — Integrated review verification

- [validation] Combine planning and reliability fixes on main. All 14 Node suites, TypeScript, production build and 33 native Rust tests pass; planning/settings and task-interaction browser checks use production assets and synthetic data. Existing installed binaries remain at their published release until an update is built.

## 2026-10-24 — AI planning diagnostics

- [fix] Show native provider errors in Plan instead of replacing every string rejection with an AI-settings warning. Failed generation still leaves tasks unchanged.
- [ux] A successful connection test on an edited settings form explicitly asks the user to Save; fields remain stable while testing.
- [reliability] Extract answer text after Anthropic/Gemini reasoning blocks, reject empty/truncated responses, explain invalid JSON, bound HTTP requests, and truncate connection previews by Unicode characters.
- [security] Send Gemini API keys in the supported header and omit request URLs from network-error messages.
- [validation] TypeScript, production build, 13 Node suites, focused planning/settings browser checks, and 30 native Rust tests pass with synthetic data. No live AI credentials or installed app were used; no release tag was created.

## 2026-10-24 — Review reliability fixes

- [fix] Keep new captures and unrelated edits made during a task move. Save the destination before source removal, preserve both versions on a moved-task edit conflict, drain moves before navigation, and retry failed source cleanup without redispatching.
- [fix] Preserve unreadable goal data in a separate exact recovery copy before writing normalized state. Surface recovery and save failures; never overwrite a store that could not be read.
- [fix] Clean up native file-change listeners that register after disposal, contain registration errors, reopen closed parents when unfinished moved steps arrive, and retain focus in the outcome editor during suggestion requests.
- [validation] All 13 Node suites, full TypeScript, production build and production task-interaction browser regression pass. The added native tests await integration, tracked in [4-51](history/interface-and-workflow.md#4-51-review-reliability-fixes).

## 2026-10-23 — Verified release 2.1.15

- [release] Publish [v2.1.15](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.15) as latest with earlier-task promotion and optional glass materials. All platform builds and publication succeed; manifest/download URLs validate for four targets and all three update packages pass Ed25519 verification.
- [cleanup] Remove two merged worktrees, four stale registrations, five local merged branches and one remote merged branch. Restore the 19 unrelated demo/docs files with asset hashes and added documentation lines verified against backup.


## 2026-10-23 — Release 2.1.15

- [integration] Merge the approved earlier-to-Today drag and Paper/Frosted glass/Liquid glass materials into main. Prepare 2.1.15 for signed macOS, Windows and Linux publication; preserve unrelated demo work. Prune two clean merged worktrees, four stale registrations and five merged local branches. TypeScript, all 12 Node suites and production build pass.


## 2026-10-23 — Earlier tasks and materials preview

- [feature, review branch] Let earlier root tasks move into Today at the pointer drop position, with an empty-Today target, Escape cancellation, keyboard and direct Move support. Preserve trees, statuses, finish/deadline metadata and safe destination-first save/retry.
- [ui] Add Settings → Style with persistent Paper, Frosted glass and Liquid glass choices. Keep the opaque native window and flat readable rows, with no continuous motion or new dependencies.
- [validation] TypeScript, all 12 Node suites, pointer/keyboard reorder, compact Settings geometry and new material/promotion browser checks pass. Exact production shell checks and all five Settings sections pass. Optimized macOS build installed and launched locally as 2.1.14; strict signature and bundle hashes match, all 56 task-file hashes unchanged. App/state/tasks backed up at `sticky-todo-before-materials-5e70qvc2`. Feature branch only, no merge or publication.

## 2026-10-21 — Verified final release 2.1.14

- [release] Publish [v2.1.14](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.14) as latest with the approved checkbox size/equal spacing and all prior UI refinements. All platform builds and publication succeed. Public manifest/asset links validate for four updater targets; all three downloaded update packages pass Ed25519 signature checks.
- [install] Local 2.1.14 is installed and running; strict signature/bundle hashes verified and all 56 task-file hashes unchanged. Intermediate 2.1.12 and 2.1.13 remain available.

## 2026-10-21 — Equal task spacing and 2.1.14

- [ui] Equalize visible drag-dots/checkbox/title spacing to 8px for tasks (8.5px for steps), keep 24px nonoverlapping control targets, and align step entry with task text. Geometry checks cover compact/default roots and steps.
- [release] Prepare 2.1.14 for the follow-up requested during the 2.1.13 build.

## 2026-10-21 — Checkbox alignment and 2.1.13

- [ui] Match visible checkbox dimensions to the task/step title font (14px/13px), align to the first text line and preserve 24px click targets. Compact/default browser geometry and completion-click checks, TypeScript and frontend build pass.
- [release] Prepare 2.1.13 to include this requested follow-up after the already-running 2.1.12 build; preserve existing tags and make the final patch latest.

## 2026-10-21 — README demo refresh

- [docs] Refresh the README for the 2.1.12 interface, preserving capture/AI breakdown/tomorrow moves and day planning. Add outcomes/due dates, Star Focus and goals/settings walkthroughs with five GIFs and MP4 alternatives. All tasks are fictional; AI outputs are disclosed fixed samples.
- [tooling] Add `scripts/record-demos.cjs` and `demo/README.md` for isolated production-browser capture, using no installed-app data or live AI. Build, recording interactions/page-error checks, GIF dimensions/link checks and visual frame review pass. Keep temporary media ignored; no app behavior or release changes.

## 2026-10-21 — Release 2.1.12

- [release] Prepare 2.1.12 with reviewed task interactions, undo/save recovery, day planning, focus fixes, direct action icons, compact copy, startup reveal and stable Settings. Supersede 2.1.11 as latest so existing clients detect the update; publication verification pending.

## 2026-10-21 — UI refinement integration

- [integration] Fast-forward local main through `f8befcb` with the reviewed UI refinements, compact controls, startup reveal and stable Settings layout. All 12 Node suites and TypeScript checks pass; installed-build/source parity verified. Remove both UI-refinement worktrees and the merged local feature branch. Remote branches/releases unchanged.

## 2026-10-21 — Stable Settings layout

- [ui] Use one Settings navigation row with Storage, AI, Integrations and Updates. Keep the dialog height fixed within the viewport, with scrolling content and stationary header/footer. TypeScript and all-section geometry checks at compact/default/wide sizes pass. Reinstalled and launched locally; bundle/signature verified and all 56 task files unchanged.

## 2026-10-21 — Startup layout flash

- [fix] Keep the native window hidden until the React shell commits and has a paint opportunity, avoiding the separate startup-screen flash. Reveal once on the UI thread; retain a 1.5-second native fallback so frontend errors stay visible. No archive or integration dependency. TypeScript, all 28 native tests and isolated startup checks pass. Locally installed and launched; bundle/signature verified and 56 task-file hashes unchanged.

## 2026-10-21 — Compact controls follow-up

- [ui] Remove More and place Delete beside the other icons. Remove all Enter-to-add hints and duplicate title editing. Replace the global history checkbox with task-local Earlier steps; shorten the bottom-bar Plan label. Keep title keyboard/double-click editing, Enter submission and deletion Undo. Copy/Stop/Diane entries are no longer in the task row; outcome review and integration state remain intact. TypeScript/build, task/shell browser suites and history/routine checks pass. Locally installed and launched with verified bundle/signature; all 56 task files unchanged.

## 2026-10-21 — Step entry copy trim

- [ui] Remove “Enter to add” under the step input and its unused style. Enter still submits steps. Remove duplicate Edit title from More; double-click and Enter on the title still edit it.

## 2026-10-21 — Direct task actions

- [ux] Expose Focus, Add step, Suggest steps with AI and date-aware Move directly as icons with hover names and accessible labels. Use an ellipsis for remaining actions; preserve existing handlers and disabled states. TypeScript/build and compact browser interactions pass. Reinstalled and launched with verified bundle/signature and all 56 task files unchanged.

## 2026-10-21 — Feature branch local installation

- [install] Build and install `feat/ui-interaction-refinement` at `3fcad22` as local 2.1.11. All 12 Node suites, TypeScript and 28 native tests pass. Installed bundle matches build output and passes strict deep signing; app launches and all 56 task files remain unchanged. Back up prior app/native state/tasks; no merge or publication. See [4-44](plans/4-44-ui-interaction-refinement.md) for backup and remaining native acceptance boundaries.

## 2026-10-21 — UI Refinement Worktree

- [plan] Begin the authorized UI/interaction refinement on `feat/ui-interaction-refinement` from latest main. Scope and native acceptance boundaries are recorded in [4-44](plans/4-44-ui-interaction-refinement.md).

- [ux] Keep capture available from first launch; replace compact idle rails with named Goals/Focus entries and a visible active timer. Reduce header space, wrap footer controls, improve secondary text/focus/targets, and retain wide panels with a bounded provider selector.
- [ux] Group selected task actions as Focus / Add step / More, disclose step progress/next work, and keep manual step capture visible. Make AI outcomes explicit drafts, preserve unchanged/cancelled review state, stage date changes, and guard IME submission. Defer pointer-driven layout changes until the click lands.
- [reliability] Add targeted deletion/plan Undo with original tree/date/order/metadata, preservation of later edits and closure-aware restoration. Keep failed saves visible with Retry and retain the latest memory; block navigation/reload from discarding failed writes.
- [planning] Add chronological preview with explicit date/time/machines, Apply / Discard / Undo, strict response validation, stale-context guards and replacement of only unfinished generated blocks. Remove invented occupation/machine/time assumptions from native prompts.
- [focus] Repair shader declarations and growing route buffers; add construction/shader/context-loss SVG fallback and Try 3D again. Clean up renderer resources and avoid idle animation under reduced motion. Use functional session labels and keep session completion separate from task outcomes.
- [accessibility] Share modal keyboard containment, Escape and focus restoration across Settings, planning and Focus. Group Settings by purpose with optional advanced details; label manually reset reminders Routines and clarify other-date steps.
- [tests] Add portable production-browser fixtures and twelve-suite `npm test` release gate. Verify minimum/default/wide shell, text enlargement, task/goal edits, recovery/planning, pointer/keyboard reorder, Focus faults/retry and cleanup. Native compilation/installed acceptance and real-person usability review remain pending; no version bump, merge, publication or install.

## 2026-10-21

- [release] Publish [v2.1.11](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.11) as latest after successful macOS/Windows/Linux builds. Public updater manifest and URLs verify for all four targets; all three downloaded updater packages pass Ed25519 signature checks. Local 2.1.11 installed and launched with a rollback backup; all 56 task-file hashes unchanged.

- [release] Prepare v2.1.11 on main with finish promises, persistent deadlines, reversible AI suggestions, explicit completion review, compact goals and Star Focus reliability fixes. Signed publication and local install in progress.

- [ui] Simplify long-term and recurring goals to flat rows and one-line entry with Enter submission; remove large composer boxes, repeated empty text and Add buttons. Add keyboard editing, IME-safe submission and explicit-delete-only empty edits. Browser add/edit/cancel/complete/delete/reload checks pass.

- [ui] Match Outcome editing to inline title editing: replace the rounded double-outline box and resize grip with a single underline; keep text aligned.

- [install] Reinstall and launch Outcome/Due review build. TypeScript, urgency and both finish UI suites pass; strict signature and bundle hashes verified, all 56 task-file hashes unchanged.

- [ux] Use stable Outcome / Due rows for display and editing. Single-click selects; double-click or Enter edits titles. Selected empty outcomes show grey suggestions; unselected tasks retain saved details only.

- [install] Reinstall and launch the ghost-suggestion review build; set active/saved OpenRouter model to `deepseek/deepseek-v4.1-flash` after a successful live API check. Bundle/signature verified, all 56 task-file hashes unchanged. TypeScript, 27 native tests, and both finish UI suites pass.

- [ux] Replace blank finish editing with contextual grey suggestions: Tab accepts, typing overrides, clearing restores, Escape cancels. Use “What would be enough?” and “Enough:”. Simplify date selection to immediate save; keep scope/stop controls for overdue/review only.

- [maintenance] Retain the review feature branch in `.worktrees/finish-promises`; preserve the detached temporary build checkout after cross-volume worktree move proved unsupported.

- [feature, review branch] Add optional inline finish promises and deadlines, urgency badges, deadline history, bounded AI breakdown, explicit completion review, and stopped tasks. Preserve metadata through Markdown, date aggregation, carry-forward and prompt export. Full TypeScript checks, 27 native tests, and isolated 350px interaction/persistence checks pass; optimized review bundle locally installed and launched; strict signature and bundle hashes verified, all 56 task-file hashes unchanged. Feature remains on its separate branch.

- [fix] Restore full TypeScript checking, pass the missing atmosphere lighting angle, normalize archive retention, and type/guard Three.js textures. Completion, loading, rollover, calendar, and persistence checks pass.

- [docs] Cart optional local Codex/Claude Code execution and skill-based task editing by Codex/Claude Code/Diane for later discussion. No app changes or implementation plan; focus remains on task presentation and finishing.

## 2026-10-12

- [install] Build and locally install version 2.1.10 without the step-entry plus button. Back up the previous app, verify exact bundle checksums and strict deep signing, and relaunch the installed GUI. Task archive hashes remain unchanged. No public release change.

- [ui] Remove the plus button beside Add step. Keep the input in its existing aligned position, with Enter to submit and unchanged hover/focus/draft behavior. Source change; not yet published.

- [maintenance] At the user’s request, complete the backlog before 2026-10-12: 224 unfinished parents and 303 task-node status changes across 87 dates. Back up 27 weekly files first; revision-checked updates and re-extraction confirm zero older unfinished nodes, unchanged text/IDs, and unchanged current/future task statuses. No code or release change.

- [release] Publish [v2.1.10](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.10) as latest with fast Today loading, canonical history selection, and bounded carried-row rendering. All platform builds and publication pass; public latest updater manifest, asset URLs, downloads, and matching signature files verify.

- [release] Prepare 2.1.10 to replace 2.1.9 as latest, allowing installed clients to receive the loading fix.
- [fix] Show Today before history finishes, preserve edits during scans, bound stalled reads to eight seconds, and reuse pending scans on retry. Select canonical date sections using calendar source-file ownership instead of rendering repeated history from every weekly archive. Render carried work in batches of 40.
- [test] Frontend build, task-loading/persistence/calendar suites, 26 native tests, and browser delayed/stalled/10,000-task fixtures pass. Existing Star Focus type-check diagnostics remain. Read-only archive measurements confirmed repeated history was expanding the list from 297 canonical unfinished roots to 10,264 rows.

- [release] Publish [v2.1.9](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.9) with parent completion cascade and cumulative daily rollover. All three platform builds and publication pass; latest updater manifest, asset matching, download URLs, and matching signature files verify for all four targets.

- [release] Prepare 2.1.9 with completion cascade, cumulative daily rollover, and the aligned collapsible carried-task section. Add rollover regression coverage to release CI.

- [fix] Completing a parent recursively completes its editable subtasks. Reopening a step or adding unfinished steps reopens a completed parent.
- [feat] Today accumulates unfinished work from earlier saved dates under one horizontal, keyboard-accessible “Carried over” bar. Rows stay aligned with today's tasks and display “From yesterday” or the original ISO date. Edits preserve the original Markdown date, IDs, completed archive entries, and Diane receipt identity.
- [fix] An open Today view follows local midnight/resume; explicitly browsed dates remain selected. Flush pending edits before reload/date changes and ignore superseded loads. Partial archive reads report unavailable files while retaining readable work.
- [test] Completion, cumulative rollover, calendar boundaries/resume, save flushing, narrow-window browser interactions/persistence, and 25 native tests pass. Frontend production build passes; full TypeScript checking retains the 16 documented Star Focus errors. Source only, not released or installed.

## 2026-10-11

- [release] Publish [v2.1.8](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.8) with the default-off local Diane connection setting and grey unavailable controls. All platform builds and publication pass; public updater manifest, assets, and download URLs verify.

- [release] Prepare 2.1.8 with the default-off local Diane connection setting and grey unavailable controls.

- [ui] Add default-off “Connect to Dear Diane on this computer” in Settings with project/folder confirmation. Off hides task controls and stops handoff polling while preserving saved links; unavailable dispatch is grey. Credential-source preference remains separate. Frontend build, 24 native tests, and browser lifecycle/disabled-mode checks pass. Published in v2.1.8.

- [release] Publish [v2.1.7](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.7) with standalone-safe optional Diane integration. All platform builds and publication pass; public updater manifest, asset matching, and download URLs verify. Diane companion deployment remains separate.

- [release] Prepare 2.1.7 with optional Diane handoff and credential fallback while retaining standalone Todo operation. Frontend build and all six release suites pass. Separate Diane companion deployment remains pending.

- [merge] Reconcile the optional Diane task handoff and standalone hardening with the pre-existing credential fallback for Todo main. Preserve existing work in a checkpoint commit and safety snapshot; keep both native commands and style additions.
- [test] Combined production frontend build, all 24 native tests (including task CRUD/storage and credential-source fallback), and disconnected/malformed/stalled browser controls pass. Full TypeScript checking retains the same 16 known Star Focus errors. No app installation, restart, credential write, or user task-data migration.

- [fix] Enforce optional Diane integration: validate project/status responses and saved links before rendering; preserve unreadable links rather than overwriting them during failed polling.
- [test] Browser capture/edit/complete/delete/reload controls pass with absent, stalled, malformed and corrupt Diane data using fixture task persistence. Frontend build passes; native task storage unchanged. Existing Star Focus type errors remain.

## 2026-10-10

- [feat] Resolve Diane credentials natively before Todo fallback for matching standard OpenRouter/OpenAI/Moonshot endpoints. Add default-on preference, source status and connection-test support. Keep all existing keys, environment files, models and task data unchanged. No Keychain or Diane background service.
- [test] Add fixture-only source preservation, missing/corrupt source and endpoint isolation tests; frontend production build and 24 native tests pass. Full TypeScript check reports 16 pre-existing Star Focus errors, identical to the unchanged repository.

- [feat] Add immutable task dispatch to Diane, project/default inheritance, persistent session links, colored/shape status glyphs, result details, acknowledged Stop, and native Open in Diane. Follow-up remains in Diane; todo completion stays manual.
- [test] Frontend build, native check, synthetic browser lifecycle checks, and companion protocol tests pass. Add a separate development identifier/data directory. Source-only: installed apps and running sessions unchanged.

## 2026-10-08

- [release] Publish [v2.1.6](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.6) with 15-minute automatic update checks. All platform builds and publication pass; public updater manifest, uploaded assets, and download URLs verify.

- [release] Prepare 2.1.6 with 15-minute automatic update checks. Frontend build and six release suites pass.

- [updates] Shorten automatic checks and resume/online throttling from two hours to 15 minutes. Updated scheduling, lifecycle, persistence checks, and frontend build pass. Not yet published.

- [release] Publish [v2.1.5](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.5) with root-aligned task entry and no leading plus button. All platform builds and publication pass; public updater manifest, asset matching, and download URLs verify.

- [release] Prepare 2.1.5 with root-aligned task entry and no leading plus button; all six release regression suites pass.

- [ui] Remove the inline root-task composer’s plus button and align its box with the root checkbox column. Retain hover/focus reveal, visible drafts, and Enter submission. Frontend build and diff checks pass; not yet published.

## 2026-10-06

- [release] Publish [v2.1.4](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.4) with hover/focus-revealed top-level task entry. All platform builds and publication pass; the public updater manifest, uploaded assets, and download URLs verify.

## 2026-10-05

- [release] Prepare 2.1.4 with hover-revealed top-level task entry. Frontend build and all six release regression suites pass.

- [ui] Add a hover/focus-revealed Add task box below nonempty task lists, matching the transparent step-entry styling. Enter or plus creates a top-level task; Escape clears the draft.
- [checks] Frontend build passes. Full TypeScript checking remains blocked by existing Star Focus errors; this change is not yet published or installed.

- [release] Publish [v2.1.3](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.3) with automatic update checks, Settings/action dots, and hover step entry. All platform builds and publication pass. Public updater manifest and download URLs verify; the Mac archive matches its uploaded digest, passes signature verification, and rejects tampering.

- [release] Prepare 2.1.3 for user-authorized publication of automatic update checks, notification dots, and hover step entry.

- [updates] Check automatically on startup and every two hours, with throttled resume/online checks and silent background failures. Show a Settings dot and an install/restart action dot; installation remains manual.
- [ui] Reveal the empty Add step text and border only on hover or focus on fine-pointer devices. Preserve visible drafts, keyboard/plus entry, touch-device access, and the paper background.
- [checks] Automatic-update scheduling/lifecycle tests, updater persistence checks, frontend build, and compact browser interaction checks pass. Published in v2.1.3.

- [release] Publish [v2.1.2](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.2) with the integrated step-input background. All platform builds and automatic publication pass. Public latest.json and all download links verify; the public Mac updater archive matches its uploaded digest, passes signature verification, and rejects tampering.

- [release] Prepare 2.1.2 for the user-authorized background-fix release.

- [ui] Remove the lighter Add step field fill; retain the thin border over the existing paper background. Frontend build and diff checks pass. Published in v2.1.2.

- [checks] Public latest.json serves 2.1.1; all updater download URLs return HTTP 200. Public macOS archive signature verifies. Windows/Linux artifact signatures and uploaded digests match.
- [release] Publish [v2.1.1](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.1) after all platform builds pass. Verify uploaded updater digests and signatures, final asset URLs, universal Mac architecture, bundle version, and strict Mac code signature.
- [fix] Repair release validation to account for temporary draft asset URLs; validate canonical asset names before publication and actual URLs afterward, with regression coverage.

- [checks] Release regression scripts and all 21 native library tests pass for 2.1.1.
- [release] Prepare 2.1.1 for user-authorized publication through the signed GitHub updater workflow.

- [fix] Replace task handle HTML drag-and-drop with captured pointer gestures; explicitly focus clicked handles for keyboard movement, preserve parent groups, and cancel pending moves on Escape or lost capture.
- [checks] Real mouse and keyboard browser checks at 340px/460px verify task/step movement and saved payload order. Installed desktop behavior remains unverified; these changes are included in v2.1.1.
- [ui] Rename the tray and macOS menu action to “Toggle / Hide” as requested, retaining the visible platform shortcut.

- [ui] Keep a bordered Add step field visible beneath each editable task; Enter or plus submits, Escape clears, and the field stays ready for continued entry.
- [native] Show the platform toggle shortcut in tray and macOS app menus; give tray Quit a native Command-Q / Ctrl-Q accelerator.
- [checks] Frontend build, offline native check, and diff hygiene pass. Desktop visual verification and installed-app replacement remain unperformed.

## 2026-10-04

- [ui] Show only “Moved to tomorrow” (or the resolved destination) after moving a task or subtask. Omit the redundant description and empty paragraph. Frontend build and diff checks pass.

## 2026-10-03

- [delivery] Publish [v2.1.0](https://github.com/2Mars4096/todo-sticky/releases/tag/v2.1.0) after all platform builds pass. Verify every public updater archive against the installed trust key and reject altered copies. Native Tauri download/signature verification passes; both Mac executables contain Intel and Apple Silicon slices and the bundle passes strict signature verification.

- [release] Normalize upload filenames before generating updater URLs, exclude internal Debian tarballs, and require every manifest URL to match a GitHub asset before publishing. Repair the first release manifest after the public download check caught GitHub’s filename normalization.

- [build] Build frontend assets and the companion task API for both Mac architectures before universal bundling; preserve dependency caches on failed builds. Add a manual workflow retry using the existing version tag so failed releases can be rebuilt without moving tags.

- [delivery] Install and relaunch updater-enabled version 2.1.0, verify signature and executable checksum, and push feature commit `a89605a`. The signing secret is configured; publication was subsequently approved and tag `v2.1.0` pushed.

- [updates] Add on-demand signed GitHub update checks, download/install progress, and restart controls in Settings. Drain pending task/native writes before installation, and block it while settings are unsaved or a focus session is active.
- [release] Prepare version 2.1.0 with a persistent updater trust key and a cross-platform signed-release workflow that publishes after complete manifest validation.
- [checks] Updater lifecycle and persistence checks, existing calendar/task checks, frontend build, native check, and signed macOS packaging pass. Repository-wide TypeScript checking still reports the documented pre-existing Star Focus errors.

- [release] Frontend/native builds and diff checks pass for the album sheet trim; reinstall, signature-check, checksum-verify, and relaunch version 2.0.4. Rollback: `/private/tmp/Sticky Todo.before-20261003-album-trim.app`.
- [albums] Remove the duplicate Work soundtrack heading and introductory description; show Albums for working followed directly by the album list.

- [release] Build, ad-hoc sign, signature-check, checksum-verify, reinstall, and relaunch version 2.0.4 with expanded task editing and atmosphere-based album recommendations. Preserve the previous app at `/private/tmp/Sticky Todo.before-20261003.app`.
- [checks] Native and frontend release builds pass, along with calendar rollover and nine task completion/persistence scenarios. Installed GUI remains running from `/Applications/Sticky Todo.app`.

- [checks] Album revision passes the frontend build and diff checks; the initial native check required an isolated Rust toolchain because no default was configured. Live model output has not been evaluated.
- [albums] Guide recommendations by concentration, energy, and listening atmosphere. Require musical explanations and mood cues, exclude task-word/topic matching, and label the sheet Albums for working.

- [checks] Frontend build, diff checks, and isolated component browser checks at 340px/460px pass for expanded editing, action isolation, wrapping, and read-only rows.

- [fix] Clicking the empty space after a task or subtask title now opens its editor. The input fills the available width up to the right-aligned action buttons; action clicks and historical read-only rows remain separate.

## 2026-09-23

- [release] Rebuild, signature-check, checksum-verify, reinstall, and relaunch version 2.0.4 with the live Today refresh; preserve the previous app as a temporary rollback bundle.

- [fix] Refresh local today at midnight and on window focus, visible-page return, and page restoration; preserve the selected date and show Go to today after rollover. Recheck at least every minute while timers run for clock/timezone changes.
- [tests] Pass calendar rollover/resume/navigation/cleanup regression checks and the frontend production build.

## 2026-09-22

- [delivery] Push automatic parent completion commit `7184669` to `origin/main` after destination-specific user approval.

- [tests] Pass nine task completion/persistence regression scenarios and the frontend/native production builds.
- [release] Signature-check, checksum-verify, reinstall, and relaunch version 2.0.4 with automatic parent completion; preserve the prior bundle as a temporary rollback copy.

- [behavior] Automatically complete a parent when its final unfinished current-day subtask is marked done, saving both statuses together. Historical steps do not block completion; manual status cycling remains available.

## 2026-09-15

- [configuration] Switch the installed app’s active OpenRouter model and saved profile to `deepseek/deepseek-v4.1-flash` using the existing key; verify a minimal live response (`OK`) and relaunch the app. No source or default-provider change.

- [maintenance] Remove user-approved Rust debug and release build output, reducing the repository from approximately 8.9 GiB to 214 MiB. Preserve rollback bundles, dependencies, task recovery material, and the installed app; verify both build directories are absent.

## 2026-08-22

- [frontend] Pin every atomic task and subtask action group to the right edge while retaining final-line packing and whole-group fallback wrapping.
- [tests] Verify exact right-edge alignment, containment, short and long text, subtasks, fallback rows, and edit mode in real-browser checks at `460px` and `340px`.
- [release] Build, ad-hoc seal, checksum-verify, reinstall, and relaunch version 2.0.4 with right-aligned task actions; retain the prior bundle as a temporary rollback copy.

## 2026-08-21

- [frontend] Flow each task or subtask icon group into available space after the final text fragment, while keeping the group atomic and text-aligned when it must wrap.
- [accessibility] Preserve click editing and add Enter/Space keyboard activation to the inline task label after replacing the old full-row text button.
- [tests] Pass the frontend production build and real-browser layout checks at the `460px` default and `340px` minimum, including short, wrapped, very long, subtask, and keyboard-edit states.
- [release] Build, ad-hoc seal, checksum-verify, reinstall, and relaunch version 2.0.4 with the inline action flow; retain the previous bundle as a temporary rollback copy.

## 2026-08-20

- [frontend] Replace task-row text actions with compact Breakdown, Copy, Delete, Push, and terminal Focus icons; give subtasks the same Copy/Delete/Push/Focus vocabulary.
- [frontend] Move manual step entry below each task group and keep the plus control aligned to the parent checkbox regardless of subtask count.
- [behavior] Copy full tasks with all current steps, or copy one selected step while retaining its parent task as the execution objective.
- [native] Carry individual subtasks forward beneath their parent task, merging later siblings into the existing destination parent instead of creating loose top-level tasks.
- [tests] Add parent-merge regression coverage and verify the 460px action order, subtask Focus, structured copy, carry payload, and add-step alignment in an isolated browser session.
- [release] Build, ad-hoc seal, checksum-verify, reinstall, and relaunch version 2.0.4 with the new icon actions and structured subtask carry-forward behavior.
- [frontend] Add compact drag handles for reordering top-level tasks and current-day subtasks, with scoped drop targets and precise insertion feedback.
- [accessibility] Let keyboard users move the focused task or subtask handle with Arrow Up and Arrow Down.
- [persistence] Save reordered arrays through the existing debounced Markdown path without changing the archive schema or native bridge.
- [tests] Pass the frontend production build and isolated 460px browser verification for pointer drag, keyboard movement, and persisted order.
- [release] Build, ad-hoc seal, checksum-verify, reinstall, and relaunch version 2.0.4; retain the previous app as a temporary rollback bundle.
- [docs] Complete plan `4-14-task-and-subtask-reordering` and document the new core task interaction.

## 2026-08-19

- [frontend] Remove the visible task Copy and composer Paste controls so ordinary clipboard work does not add more chrome to the compact task layout.
- [native] Add macOS Edit-menu Copy and Paste responders for standard Command-C and Command-V behavior, and drop general clipboard-read permission while retaining prompt export.
- [release] Rebuild, signature-check, reinstall, and relaunch version 2.0.4; verify enabled native Copy/Paste commands and retain the previous app as a temporary rollback bundle.
- [provider] Add Codex as a first-class background provider that reuses the local ChatGPT-authenticated CLI instead of requiring an OpenAI API key.
- [native] Run Codex requests non-interactively in a fresh temporary directory with ephemeral sessions, read-only sandboxing, no approvals, ignored user/project execution rules, empty stdin, and a three-minute timeout.
- [frontend] Give Codex a provider-specific settings state with executable-path auto-detection, an optional model override, no API-key field, login-status testing, and normal quick-provider switching.
- [tests] Verify the installed Codex login through a live isolated probe, add executable-resolution and prompt-boundary coverage, and pass all 20 native tests plus the frontend production build.
- [release] Rebuild and reinstall version 2.0.4, activate Codex with its default model, preserve the prior Moonshot profile and rollback copies, and confirm the installed GUI is running with the existing ChatGPT login.
- [frontend] Add an `Albums` action beside day planning that turns the visible date's task text, status, and current-day steps into a four-album work soundtrack through the configured AI provider.
- [frontend] Present album picks in a compact paper-toned sheet with task-mode cues, loading skeletons, regenerate, close, Escape dismissal, and responsive wrapping at the 460px baseline.
- [native] Add the structured `llm_recommend_albums` Tauri command while keeping recommendation results ephemeral and out of the Markdown and app-state stores.
- [build] Pin Cargo's default run target and Tauri's main bundle name to `todo-sticky` so the sibling `sticky-todo-api` CLI cannot be packaged or renamed as the macOS application executable.
- [release] Build, ad-hoc seal, checksum-verify, reinstall, and relaunch the corrected macOS app bundle from `/Applications/Sticky Todo.app`, retaining the previous bundle in a temporary rollback backup.
- [docs] Complete plan `4-12-task-aware-album-recommendations` and document the new UI, bridge contract, privacy boundary, and user-facing feature.

## 2026-08-17

- [frontend] Replace the similar step controls with distinct icon-only actions: a plus adds one manual step, while a branching hierarchy breaks a task into AI-generated steps; hover text and accessible names retain the full action labels.
- [docs] Record the completed task-step action clarity follow-up in plan `4-11` and the user-facing feature summary.

## 2026-08-16

- [native] Add a shared task API for date/range extraction plus nested task creation, editing, and deletion, with persistent Markdown-backed IDs and optional stale-write revision checks.
- [tooling] Add the `sticky-todo-api` JSON CLI and `npm run task-api --` entry point with saved knowledge-base path discovery for reusable Codex skills and other local agents.
- [frontend] Expose the same task API through typed Tauri bridge calls without changing the existing task-list workflow.
- [docs] Document the agent-facing CRUD contract, safe extract-before-mutate workflow, and completed plan `4-10-agent-task-api`.
- [data] Back up the 53-file local knowledge-base task archive, recover the missing `2026-02-23` weekly file with checksum verification, and keep the unresolved `2026-03-09` File Provider placeholder out of the merge until its contents are available.
- [diagnostics] Confirm that normal and isolated Star Focus stores have no retained missions, legacy/current WebKit goal stores have no goal items, and the oldest local Time Machine snapshot contains only the same cloud-only March placeholder.
- [frontend] Stabilize the date header with fixed arrow columns, a centered flexible date slot, and symmetrical chevron spacing so changing date lengths no longer shift navigation controls.
- [release] Rebuild, install, and relaunch the macOS app; verify short, medium, and longest-formatted English date labels against the production styles.
- [native] Detect macOS `SF_DATALESS` task archives before reads or read-before-write mutations, preventing File Provider placeholders from blocking indefinitely or being treated as empty data.
- [frontend] Replace the endless cloud-download spinner with a concise Dropbox availability error, disabled task creation, and an explicit Retry action.
- [native] Move initial markdown archive reads onto Tauri's blocking worker pool so a cloud-only File Provider placeholder cannot freeze native window painting.
- [frontend] Show a dedicated archive-loading state and disable task creation until initial task data is available.
- [native] Replace the unsupported transparent macOS window path with an explicit opaque sticky-paper window/WebView background.
- [frontend] Add a visible boot surface, sanitized local boot-stage diagnostic, and React recovery boundary so startup failures cannot remain an unexplained white window.
- [diagnostics] Confirm the existing task archive is intact but `dataless`, with Dropbox/File Provider reporting a requested yet incomplete download and a prior cancellation error.

## 2026-08-10

- [frontend] Add per-task and per-step `Copy` actions that write portable Markdown checklists plus `Prompt` actions that create execution-ready agent briefs without calling an AI provider.
- [frontend] Add a quiet `Paste` action beside New Task that reads plain text or copied checklists and recreates their hierarchy as unchecked work.
- [native] Add Tauri's official clipboard manager with plain-text read/write permissions only.
- [frontend] Widen the compact task-action wrap breakpoint so the default 460px shell preserves task text width after the new handoff controls are added.
- [native] Fix missing-data launches on macOS by resolving task and app-state roots from the signed-in account instead of a caller-overridden `HOME` environment.
- [native] Add account-home precedence and stable task/app-data path tests, rebuild and install the repaired bundle, and confirm the normal store is used while the isolated store remains untouched.
- [frontend] Fit the collapsed Goals `REPEAT` metric with a slightly wider measure, tighter tracking, and centered non-wrapping label text.
- [frontend] Replace the misleading generic empty state on past/future dates with date-aware guidance and a direct `Go to today` action.
- [native] Confirm the active markdown archive is intact and add regression coverage for loading current tasks and subtasks from a multi-date file.
- [frontend] Add a compact action-bar AI provider selector that switches configured providers in one action and routes unconfigured choices directly into setup.
- [settings] Preserve a separate API base, key, and model profile for each provider while migrating the existing active configuration without data loss.
- [frontend] Centralize provider labels, presets, configured-state checks, and switching behavior so the quick selector and Settings stay synchronized.
- [frontend] Add OpenRouter as a first-class AI provider with the canonical API base, Kimi K3 preset, routed-model suggestions, and OpenRouter-specific API-key guidance.
- [native] Extend the OpenAI-compatible adapter with OpenRouter attribution headers, legacy base-URL inference, trailing-slash normalization, and temperature `1.0` for routed Kimi model slugs.
- [native] Add focused coverage for OpenRouter inference, request URL and headers, provider/base detection, and Kimi versus non-Kimi temperature behavior.
- [frontend] Make the task arrow carry work from any past date directly to local today, while today moves to tomorrow and future dates move one day forward.
- [frontend] Give task and subtask arrows destination-aware tooltips, accessible names, and success feedback driven by the same centralized date rule.
- [docs] Complete plan `4-2-smart-task-carry-forward` and update the core workflow documentation.

## 2026-08-02

- [frontend] Rebuild the expanded Star Focus surface as responsive Focus Mode: one dominant orbital view, one task-first Flight Deck, compact controls before the map, and quieter travel-log/settings bands.
- [frontend] Add a deterministic Solar Route from Earth through the Moon, Venus, Mars, and Saturn, with every completed focus session advancing one named travel leg without changing native persistence.
- [frontend] Surface the next destination in the collapsed rail, expanded Mission Control, orbital HUD, completed-session summary, and travel log.
- [frontend] Replace square Three.js star and dust points with radial alpha-masked sprites so close particles no longer render as white blocks.
- [docs] Complete plan `1-44-star-focus-solar-route-layout-pass` and document the Focus Mode route and responsive hierarchy.
- [native] Position fresh app launches at the top-right of the current display work area with a Retina-aware 16px margin, then show and focus the window from Tauri's ready event.
- [native] Add focused placement tests for primary and left-side monitor coordinates, rebuild the macOS app-only bundle, seal it locally, replace the installed app, and relaunch it.
- [docs] Complete plan `4-1-top-right-launch-placement` and document the new launch behavior and native lifecycle boundary.
- [frontend] Replace the cramped 380px baseline with a ready-to-use 460px shell, one-time collapsed-rail migration, compact overlay panels, and responsive populated-task action wrapping.
- [frontend] Add native resize hit zones on every frameless edge and corner, including a visible bottom-right grip and explicit Tauri resize permission.
- [frontend] Move task capture below the date header, add an actionable empty state, repair the unreachable add-step path, improve date/filter labels, and add accessible names plus reduced-motion handling.
- [frontend] Add visible success/error feedback for AI planning, AI breakdown, and move-to-tomorrow actions; restore optimistic task state when a move fails.
- [frontend] Clarify first-run setup so users can start without AI, while keeping provider setup available for breakdown and planning.
- [docs] Add the product/design baseline, complete plan `4-ready-shell-and-ux-path-pass`, and record the core workflow audit in `docs/ux-review.md`.

## 2026-04-24

- [native] Make Moonshot Kimi the default LLM configuration with `https://api.moonshot.ai/v1`, `kimi-k2.6`, and temperature `1.0` for Kimi/Moonshot OpenAI-compatible calls.
- [frontend] Add a Moonshot (Kimi) provider preset in Settings and update the first-run defaults to `kimi-k2.6`.
- [docs] Add plan `3-kimi-moonshot-default-provider` and update the README/environment examples for the new default provider.

## 2026-04-20

- [frontend] Improve the true 3D shadow path by giving cloud shells and Saturn's rings masked shadow materials, tightening the solar shadow-map settings, and easing back the older ring-shadow overlay so local shadow interaction feels less approximate.
- [docs] Close plan `1-43-star-focus-3d-shadow-interaction-pass` and update the tracking docs for the new 3D shadow-interaction slice.
- [frontend] Deepen the true 3D sun treatment with structured flare sprites and a restrained illuminated scatter veil through the inner system so the star feels more like an active light source than a bright sphere.
- [docs] Close plan `1-42-star-focus-3d-solar-scatter-pass` and update the tracking docs for the new 3D solar-scatter slice.
- [frontend] Deepen the true 3D Tracking Station background with layered far/near nebula sprites and broad dust-haze veils through the system plane so the planets sit in a richer environment instead of clean empty space.
- [docs] Close plan `1-41-star-focus-3d-background-depth-pass` and update the tracking docs for the new 3D background-depth slice.
- [frontend] Replace the flat front atmosphere layer in the true 3D Tracking Station renderer with a shader-driven haze shell that reacts to day, terminator, night, and limb angle so Earth, Venus, Mars, and the outer atmosphere feel less like uniform overlays.
- [docs] Close plan `1-40-star-focus-3d-atmosphere-shell-depth-pass` and update the tracking docs for the new 3D atmosphere-shell slice.
- [frontend] Replace the flat Earth/Venus cloud-shell material in the true 3D Tracking Station renderer with a shader-driven shell that carries darker night-side clouds, brighter terminator color, and restrained silver-lining scatter tied to the sun and camera angle.
- [docs] Close plan `1-39-star-focus-3d-cloud-shell-scattering-pass` and update the tracking docs for the new 3D cloud-shell slice.
- [frontend] Add cloud-shadow coupling to the true 3D Tracking Station renderer by projecting Earth and Venus cloud masks back onto the lit surface, keeping the shadows synchronized with the cloud shells, and slightly retuning cloud emissive lift so the layered planets read more like one lighting system.
- [docs] Close plan `1-38-star-focus-3d-cloud-shadow-coupling-pass` and update the tracking docs for the new 3D cloud-shadow slice.
- [frontend] Add more optical richness to the true 3D Tracking Station renderer by separating atmosphere day/terminator/night color and replacing Saturn's flat glow band with a light/view-responsive ring-scattering pass.
- [docs] Close plan `1-37-star-focus-3d-scattering-pass` and update the tracking docs for the new 3D scattering slice.
- [frontend] Add clearer planetary phase behavior to the true 3D Tracking Station renderer with restrained crescent/rim overlays on the inner bodies and the Moon so the lit shapes read more like phased bodies than evenly shaded spheres.
- [docs] Close plan `1-36-star-focus-3d-phase-rim-pass` and update the tracking docs for the new 3D phase-rim slice.
- [frontend] Add Earth-Moon eclipse/transit interaction to the true 3D Tracking Station renderer with a moon-shadow cue on Earth and lunar-eclipse shading on the Moon so the pair feels more physically linked.
- [docs] Close plan `1-35-star-focus-3d-eclipse-and-transit-pass` and update the tracking docs for the new 3D eclipse-and-transit slice.
- [frontend] Add reflected-light cues to the true 3D Tracking Station renderer with an Earth ocean-glint pass and a subtle Moon Earthshine fill so the Earth-Moon pair feels less like isolated assets under one light.
- [docs] Close plan `1-34-star-focus-3d-reflected-light-pass` and update the tracking docs for the new 3D reflected-light slice.
- [frontend] Add more local 3D realism with an Earth dark-side light pass, a Saturn ring-shadow overlay, and light-aware shader wiring so the planets feel less like uniformly lit spheres.
- [docs] Close plan `1-33-star-focus-3d-occultation-and-night-detail-pass` and update the tracking docs for the new 3D local-detail slice.
- [frontend] Push the true 3D Tracking Station renderer further with sun-biased atmosphere glow, stronger sun/view-responsive Saturn ring lighting, and layered starfield depth so the system feels less like a polished diagram floating in empty space.
- [docs] Close plan `1-32-star-focus-3d-solar-lighting-and-depth-pass` and update the tracking docs for the new 3D solar-lighting-and-depth slice.
- [frontend] Deepen the true 3D Tracking Station renderer again with fresnel-style atmosphere glow, shadow-enabled lighting, alpha-tested ring occlusion, and view-angle-tuned Saturn ring brightness so the scene reads more like a lit system than a clean diagram.
- [docs] Close plan `1-31-star-focus-3d-atmosphere-and-shadow-pass` and update the tracking docs for the new 3D atmosphere-and-shadow slice.
- [frontend] Deepen the true 3D Tracking Station renderer with layered surface, bump, and roughness materials, separate cloud and atmosphere shells, textured Saturn rings, and phase-tuned scene cleanup so the bodies read less like first-pass procedural spheres.
- [docs] Close plan `1-30-star-focus-3d-material-realism-pass` and update the tracking docs for the new 3D realism slice.
- [frontend] Start the first true 3D Star Focus renderer by adding a lazy-loaded Three.js Tracking Station orbital scene with real meshes, orbital camera movement, dynamic lighting, procedural planet materials, archive markers, and a live mission craft path while keeping the sidebar on the lighter projected SVG map.
- [docs] Close plan `1-29-star-focus-true-3d-tracking-foundation` and record the new true-3D Tracking Station boundary in the tracking docs.
- [frontend] Tighten the projected planets with zero-slip weather breathing, stronger limb/detail falloff, and lower cloud-band contrast so the bodies read more like spheres than painted discs.
- [docs] Close plan `1-28-star-focus-spherical-falloff-pass` and record the new spherical-read refinement in the tracking docs.
- [frontend] Tighten Star Focus weather-layer motion so cloud and band groups stay visually locked to the planet discs, replacing the obvious sliding drift with a smaller centered shimmer.
- [docs] Close plan `1-27-star-focus-weather-layer-lock-pass` and record the weather-layer coherence fix in the tracking docs.
- [frontend] Make the shared Star Focus orbital scene respond to mission phase with calmer idle/orbit states, hotter ignition/heating atmosphere, phase-tuned rim and ring intensity, and subtle motion-speed shifts instead of adding more HUD chrome.
- [docs] Close plan `1-26-star-focus-phase-responsive-material-pass` and record the new phase-responsive material refinement in the tracking docs.
- [frontend] Add finer disc-level microtextures with ocean-current lines, cloud-deck swirls, dune traces, crater-ridge accents, and micro-bands so the projected planets keep more character when zoomed in.
- [docs] Close plan `1-25-star-focus-disc-microtexture-pass` and record the new disc-level microtexture refinement in the tracking docs.
- [frontend] Improve local orbital-scene depth with richer Saturn ring breakup, thickness variation, and layered atmospheric scattering falloff on the lit edges of the planets.
- [docs] Close plan `1-24-star-focus-ring-structure-and-scattering-pass` and record the new ring-and-scattering refinement in the tracking docs.
- [frontend] Make projected-planet lighting follow the scene geometry more believably with sun-driven gradients, dynamic night-side shading, camera-aware rim light, and Saturn ring occlusion that follows the projected ring path.
- [docs] Close plan `1-23-star-focus-lighting-and-ring-occlusion-pass` and record the new lighting-and-occlusion refinement in the tracking docs.
- [frontend] Add restrained planetary motion, outer atmosphere shells, aurora/weather drift, and stronger Saturn ring-shadow treatment so the projected Star Focus scene feels more alive.
- [docs] Close plan `1-22-star-focus-planet-motion-and-atmosphere-pass` and record the latest motion-and-atmosphere refinement in the tracking docs.
- [frontend] Deepen the projected Star Focus planet rendering with finer-grained surface layers, stronger lighting cues, richer moon detail, and a more refined Saturn ring treatment.
- [docs] Close plan `1-21-star-focus-planet-detail-pass` and record the latest fine-grained planetary-detail pass in the tracking docs.
- [frontend] Rebuild the shared Star Focus orbital view as a projected 3D scene with orbit-camera drag, depth-sorted celestial bodies, and stronger spatial layering in Tracking Station and Mission Control.
- [docs] Close plan `1-20-star-focus-projected-3d-orbital-pass` and record the new projected-3D scene boundary in the tracking docs.
- [frontend] Push the shared Star Focus scene further toward a cinematic Tracking Station finish with deeper atmosphere, stronger framing, and richer planetary surface detail.
- [docs] Close plan `1-19-star-focus-tracking-station-cinematic-polish` and record the latest cinematic polish pass in the tracking docs.
- [frontend] Improve the shared Star Focus orbital map with richer planetary surface detail, deeper space atmosphere, and a more premium overlay-first finish.
- [docs] Close plan `1-18-star-focus-orbital-map-materials-pass` and record the new materials-and-atmosphere pass in the tracking docs.
- [frontend] Remove the sidebar map HUD and camera dock so Mission Control stays quieter while Tracking Station remains the rich orbital-view surface.
- [docs] Close plan `1-17-star-focus-sidebar-map-simplification` and record the overlay-first map-chrome split in the tracking docs.
- [frontend] Declutter the shared Star Focus solar-system scene by reducing simultaneous bodies, archive labels, guide intensity, and sidebar control density while keeping the new realism direction.
- [docs] Close plan `1-16-star-focus-orbital-map-declutter-pass` and record the calmer visual-density split between Mission Control and Tracking Station.
- [frontend] Upgrade the shared Star Focus map into a compressed solar-system scene with distinct planets, a moon, an asteroid belt, and a ringed outer world while keeping mission markers and camera controls intact.
- [docs] Close plan `1-15-star-focus-compressed-solar-system-pass` and record the new celestial-body pass in the tracking docs.
- [frontend] Add direct Star Focus map camera controls with drag-to-pan, wheel/button zoom, and above/level/below pseudo-3D tilt in both Mission Control and Tracking Station.
- [docs] Close plan `1-14-star-focus-orbital-map-camera-controls` and record the lightweight camera-control boundary in the tracking docs.
- [frontend] Replace the Star Focus orbital map with a shared telemetry-style scene that adds a live trajectory, labeled archive markers, and a stronger sense of mission progress in both Mission Control and Tracking Station.
- [docs] Close plan `1-13-star-focus-orbital-map-realism-pass` and record the new shared orbital-scene component in the tracking docs.
- [frontend] Add dev-only Star Focus mission time-scale controls so local debugging can slow down or fast-forward the live track without changing production behavior.
- [docs] Close plan `2-1-dev-mode-star-focus-time-scale` and record the new dev-only mission-speed controls in the tracking docs.
- [frontend] Add a development-only task debug tray with sample-task seeding, sample-pack seeding, clear-day, and reload actions for faster local testing.
- [docs] Close plan `2-dev-mode-task-debug-panel` and record the dev-only debug surface in the tracking docs.
- [frontend] Remove duplicate secondary Star Focus labels and rebalance captions so the rail and overlay feel quieter without changing the layout model.
- [docs] Close plan `1-12` and record the Star Focus hierarchy-trim pass in the tracking docs.
- [frontend] Remove more explanatory Star Focus copy so Mission Control and Tracking Station rely on labels, metrics, and actions instead of help text.
- [docs] Close plan `1-11` and record the more guided, less descriptive Star Focus presentation in the tracking docs.
- [frontend] Trim Star Focus copy density in Mission Control and Tracking Station, and remove redundant overlay help text while keeping the existing visual direction.
- [docs] Close plan `1-10` and record the new copy-light Star Focus presentation in the tracking docs.
- [docs] Close plans `1-8` and `1-9`, record the no-markdown-sync boundary, and move the remaining Star Focus retention questions back to backlog.
- [frontend] Add configurable local Star Focus archive-retention presets in Tracking Station and trim retained mission history through the shared Star Focus state hook.
- [native] Persist the Star Focus archive-retention limit in native local state, sanitize unsupported values, and re-run `cargo +stable check --manifest-path src-tauri/Cargo.toml`.
- [docs] Close plan `1-7`, create follow-up plan `1-8`, and update the repo tracking/docs around the new archive-retention decision.
- [frontend] Expand the local Star Focus archive to 12 missions, add a simple `Recent` vs `Full` Tracking Station archive view, and clarify archive-retention copy.
- [frontend] Fix Star Focus mission numbering so vehicle codes and orbit indices continue advancing after the retained archive reaches its cap.
- [native] Enforce the same 12-mission Star Focus archive cap in the native persistence layer and re-run `cargo +stable check --manifest-path src-tauri/Cargo.toml`.
- [docs] Close plan `1-6`, create follow-up plan `1-7`, and update the repo tracking/docs around the compact-rail and archive-retention decisions.
- [frontend] Keep the sticky-note window compact by default with both side rails collapsed for new users and compact-mode rail exclusivity when one side expands.
- [frontend] Auto-open Tracking Station once for restored active sessions when the mission rail is collapsed, and add clearer armed/restored/completed state banners plus explicit local archive-retention copy.
- [native] Re-run `cargo +stable check --manifest-path src-tauri/Cargo.toml` after the compact/layout polish slice.
- [docs] Close plans `1-4` and `1-5`, create follow-up plan `1-6`, and update the repo tracking/docs around the new Tracking Station model.
- [frontend] Add the first Star Focus Tracking Station overlay with a larger starmap, mirrored session controls, full local mission archive, and maintenance actions.
- [frontend] Let Focus selection open Tracking Station when the rail is collapsed and default new Star Focus state to a compact right-rail baseline.
- [native] Align the native Star Focus default state with the compact-by-default right Mission Control rail.
- [native] Validate the new Star Focus persistence path with `cargo +stable check --manifest-path src-tauri/Cargo.toml`.
- [docs] Close plan `1-3` after native verification and create follow-up plan `1-4` for the overlay reassessment track.
- [native] Add Tauri-backed Star Focus persistence commands and migrate Mission Control state off browser-only storage into native app data.
- [frontend] Add orbit-history maintenance controls and wire Mission Control state saves through the new native persistence path.
- [docs] Move plan `1-3` to in-progress and note that native verification remains pending because this environment had to provision Rust first.
- [frontend] Add pause/resume, reload-safe active sessions, clearer cancel semantics, and stronger phase-driven Mission Control visuals.
- [docs] Close plan `1-2`, create follow-up plan `1-3`, and defer expanded-overlay work behind persistence hardening.
- [frontend] Add the first Star Focus Mission Control shell with a right sidebar, local mission/session state, task handoff, and a sidebar-only starmap view.
- [docs] Close plan `1-1`, create follow-up plan `1-2`, and move the active Star Focus track to session controls plus animation polish.
- [docs] Lock the Star Focus v1 design decisions and create the first implementation sub-plan for a frontend-only Mission Control shell.
- [docs] Initialize the dev documentation scaffold and tracking files.
- [docs] Tailor the new tracking docs to the Sticky Todo codebase and seed the Star Focus design-planning workstream.
