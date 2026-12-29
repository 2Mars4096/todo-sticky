# Development Plan

## Tasks, Projects and Focus

[Plan 33](plans/33-tasks-projects-focus.md) connects daily work, project progress and execution. Use a single task input for both ideas and actionable work. Show the most useful action first. Keep permission decisions and follow-up in the linked Shiprite session. Verify one live handoff before batch execution.

## Dockit client delivery

Ten offline interface languages now cover the standalone notebook and hosted workbench. Package compatibility and review limits are tracked in [Plan 24](plans/24-interface-languages.md).

The web, macOS and Android preview builds are locally available. Signed iPhone delivery, native Mac window acceptance and live workspace assignment remain in [the client transfer plan](plans/23-dockit-transfer.md).

## Todo as a meeting dashboard

[Meeting follow-ups](history/shiprite-and-plugin.md#21-meeting-follow-ups-in-todo) introduces automatic review and account-scoped catch-up. Shared API and worker are deployed and the standalone Mac client is installed.

## Shared Mac delivery
The user chose the original standalone Todo as the primary workspace. The November10 local installation now uses Diane shared sync and an editable Universal Cell setup → review → explicit local session handoff. Live account/cross-device and agent acceptance remain in plans17-1 and6.

## Product-owned hosted task workflow

- [18-hosted-task-execution](history/shiprite-and-plugin.md#18-hosted-task-execution-controls) recovers the shipped plugin source into this repository and adds compact Run/Open/Review controls on `feat/plugin-workflow-review`. The usable slice preserves existing task editing, retrieves sessions through current host APIs, and keeps ordinary completion separate from acceptance. Shared binding, complete execution history and whole-run Git isolation/review/merge need an explicit host contract; they are not represented by inactive or simulated controls. Standalone Mac/phone releases are unchanged.

## Automatic sync and 2.1.16 delivered

- [16-2](history/accounts-and-sync.md#16-2-smart-merge-and-stable-review) delivers acknowledged-ancestor merges for independent edits and individual review for genuine conflicts, with stable background refresh. Mac 2.1.16 is installed, original-key Android +16 is delivered, and [2.1.16](history/releases-and-upkeep.md#4-52-publish-2-1-16) is committed/pushed and published as latest with verified signed updates. Existing local-first storage, backend protocol and explicit conflict safeguards remain.

## Mac project parity delivered

- [15-3](history/planning-and-goals.md#15-3-mac-project-planning) completes Mac project visibility, planning, assignment and progress using existing Android data. The Mac reinstall also completes plan 16 sync-efficiency delivery. No backend/schema change or new Android build is part of this slice.

## Minimal project planning expansion

- [15-1](history/planning-and-goals.md#15-1-android-project-planning) delivers the user-requested APK slice: attribute existing daily work to projects and review AI plans across dates using the existing goal/task data model. Desktop project-editor parity remains in parent plan 15.

## Production goal-workflow delivery

- [13-1](history/planning-and-goals.md#13-1-production-deployment) is complete: compatible backend deployed, Mac rebuilt/installed, and original-key Android +9 delivered. The old-service/signing-key blockers from the preview environment are resolved. Physical-phone/live-user acceptance remains separate.

## Goal planning and phone task movement

- The 2026-10-31 request activates goal linking and daily scheduling previously deferred in plan 10. Implement the Android path from long-term goal through editable plan to linked daily tasks and goal progress, plus Earlier-to-Today drag handles. Commit and push to main and deliver the latest APK to Dropbox. Track implementation, compatibility and delivery boundaries in [plan 13](history/planning-and-goals.md#13-goal-planning-and-mobile-drag).

## User workflow improvement direction

- [Plan 10](history/interface-and-workflow.md#10-user-workflow-improvements) records the 2026-10-30 functional feedback and reviewed design constraints. Prioritize awareness/retrieval, easier planning setup, optional recurrence and progress review. Preserve existing sequencing/subtask editing; goal linking is now active in plan 13, while completion redesign remains deferred. Desktop source implementation and UI/UX review are complete in [10-1](history/interface-and-workflow.md#10-1-desktop-workflow). Matching Android UI, second review, Mac installation and signed APK +7 delivery are complete in [10-2](history/interface-and-workflow.md#10-2-review-install-and-android). Schedule definitions remain local; optional shared schedules and physical-device/user studies are follow-on work.

## Authorized cloud deployment

- Desktop and Android account-enabled builds are delivered. On 2026-10-29 the user supplied a dedicated billing account; the Firebase/Cloud Run backend is deployed. Real Google browser sign-in and physical two-device acceptance remain.

- Deploy Sticky Todo in a new Google Cloud/Firebase project on the dedicated `todo-sticky` billing account supplied on 2026-10-29; enable Google sign-in and deliver the account-enabled desktop/Android apps. User authorized this on 2026-10-28. Track [8-2](history/accounts-and-sync.md#8-2-google-cloud-account-sync-deployment).

## Authorized account and mobile expansion

- Implement optional Firebase Google login and cross-platform task/goals/completed-focus sync on feature/google-account-sync, with Flutter Android on its own feature branch. Accounts must not become a dependency of local work. See [plan 8](plans/8-google-account-sync.md) and [setup](account-sync.md).

## Android and account work

- Deliver the native phone implementation on `feature/flutter-android` through [7](plans/7-flutter-android.md), with full workflow parity and explicit desktop-only process/window boundaries. Google account and cross-platform synchronization remain on their separately reviewable branch and build on the local phone state contract.

## Current Integration Slice

- [6-diane-handoff](plans/6-diane-handoff.md): Todo captures and dispatches one-off tasks; Diane owns execution, decisions, and follow-up. Todo handoff and credential fallback are reconciled and tested together for main; paired deployment and live acceptance remain pending.

## Current Goal

- [ ] Complete the separate-worktree [4-44 UI refinement](plans/4-44-ui-interaction-refinement.md): deliberate editing, recoverable writes and Undo, compact layout, plan preview, accessible dialogs and resilient Focus rendering. Implementation and browser/Node verification are complete; native build/installed acceptance and real-person usability review remain explicit follow-up gates. No release or installation is part of this slice.

- [x] Deliver the agreed finish/deadline workflow as a locally installed and published v2.1.11 release through [4-41](history/tasks-and-steps.md#4-41-finish-promises). AI-tool linking remains deferred in the idea cart.

- [x] Add quiet automatic update discovery and Settings/action indicators through [4-24](history/releases-and-upkeep.md#4-24-automatic-update-indicators); keep installation manual.

- [x] Deliver signed GitHub releases and an in-app update flow through [4-19](history/releases-and-upkeep.md#4-19-github-in-app-updates).

- [ ] Decide whether the new local archive-retention controls should stay as small Tracking Station presets or expand into a broader settings surface later.

## Near-Term Milestones

- [x] Finalize the three-column product model:
  left goals, center sticky todo list, right Star Focus Mission Control.
- [x] Finalize the Star Focus interaction model:
  task -> launch -> focus session -> cinematic mission progress -> persistent starmap update.
- [x] Decide the minimum viable animation system for launch, ascent, heating, staging, atmosphere exit, and orbital insertion.
- [x] Create follow-up numbered plans for the first implementation slice after the design is approved.
- [x] Land [1-1-star-focus-mission-control-shell](history/star-focus-and-music.md#1-1-star-focus-implementation-history).
- [x] Validate that Star Focus v1 can stay local-only and sidebar-only before opening deeper persistence or overlay tracks.
- [x] Land [1-2-star-focus-session-controls-and-animation](history/star-focus-and-music.md#1-2-star-focus-session-controls-and-animation).
- [x] Decide whether the next plan should target deeper persistence or a larger tracking-station surface.
- [x] Land [1-3-star-focus-persistence-hardening](history/star-focus-and-music.md#1-3-star-focus-persistence-hardening).
- [x] Land [1-4-star-focus-overlay-reassessment](history/star-focus-and-music.md#1-4-star-focus-overlay-reassessment).
- [x] Land [1-5-star-focus-tracking-station-overlay-shell](history/star-focus-and-music.md#1-5-star-focus-tracking-station-overlay-shell).
- [x] Land [1-6-star-focus-compact-layout-and-overlay-polish](history/star-focus-and-music.md#1-6-star-focus-compact-layout-and-overlay-polish).
- [x] Land [1-7-star-focus-archive-retention-and-browsing](history/star-focus-and-music.md#1-7-star-focus-archive-retention-and-browsing).
- [x] Land [1-8-star-focus-markdown-sync-reassessment](history/star-focus-and-music.md#1-8-star-focus-markdown-sync-reassessment).
- [x] Land [1-9-star-focus-archive-retention-settings](history/star-focus-and-music.md#1-9-star-focus-archive-retention-settings).
- [x] Land [1-10-star-focus-copy-density-polish](history/star-focus-and-music.md#1-10-star-focus-copy-density-polish).
- [x] Land [1-11-star-focus-guided-copy-minimization](history/star-focus-and-music.md#1-11-star-focus-guided-copy-minimization).
- [x] Land [1-12-star-focus-hierarchy-trim](history/star-focus-and-music.md#1-12-star-focus-hierarchy-trim).
- [x] Land [4-ready-shell-and-ux-path-pass](history/desktop-shell.md#4-ready-shell-and-ux-path-pass).

## Open Questions

- [x] Star Focus persistence should live in a dedicated local native surface, separate from the general settings payload.
- [x] The default local Star Focus archive should retain the most recent 12 missions, with a simple `Recent` vs `Full` archive view and no filters/pagination in v1.
- [x] After persistence hardening, there is enough unmet value to justify an expanded overlay, but the right rail still remains the quick-control entry point.
- [x] The compact sticky-note baseline can stay at the current default width for now if both rails start collapsed and compact-mode expansion keeps only one rail open at a time.
- [x] Restored active sessions auto-open Tracking Station once when the right rail is collapsed; mission completion stays user-invoked.
- [ ] Should the local archive cap stay on the current `6` / `12` / `24` presets, or expand into a broader settings surface later?
- [x] Completed Star Focus mission history should remain native-local only; markdown/project files stay the task source of truth.
