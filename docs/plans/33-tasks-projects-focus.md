# 33: Tasks, Projects and Focus

**Status:** in-progress
**Goal:** Show the work needing attention, the next project action and the path into focused work.

## Tasks
- [x] 1. Keep the notebook layout. Surface Tasks, Projects and Focus at compact and wide widths. Retain date controls, keyboard access and the active timer.
  - [x] 1-1. Match the phone's three icons in a full-width bottom row. Group status and shortcuts below capture. Check 340, 460, 760, 761 and 1000 px, sidebar access, Chinese labels and enlarged text.
  - [x] 1-2. Move search and progress to the date header, group secondary commands in the Dockit menu and add closed-task visibility. Align capture and daily icons across languages.
  - [x] 1-3. Replace the desktop rails, compact drawers and Focus modal with full pages. Keep all three tabs visible, start from the Focus task chooser and retain the active timer across tabs.
  - [x] 1-4. Move the Dockit menu and badge to the bottom left. Verify equal tab widths, keyboard access and opening Settings from every page.
- [x] 2. Link explicit project prefixes at capture. Keep task text. Ignore ambiguous, closed and invalid project matches. Preserve inherited step links.
- [x] 3. Summarize execution from real receipts. Prioritize blockers and reviews. Open the linked Shiprite destination. Read pending assignments only for the current owner and workspace.
- [x] 4. Show progress and one next action. Count dated project roots separately from milestones. Prioritize review, then available work. Keep details reachable.
- [x] 5. Apply a validated plan and focus on a human task. Preserve active sessions. Count actual time excluding pauses. Keep completion manual.
- [x] 6-1. Verify [native execution](33-1-live.md) and the [hosted workflow](33-2-hosted.md) using isolated data.
- [x] 6-2. Open verified permission and reply requests in Shiprite. Recover the creator's assignments across devices. Confirm local and hosted states independently.
- [ ] 6-3. Prove the local and hosted execution paths in [Plan 32](32-proposal-to-run.md). Exercise a clarification, permission decision, disconnect, reconnect, result review and independent task completion. Confirm no duplicate dispatch.
- [x] 7. Use shared task capture for new ideas. Keep old device-only drafts recoverable through Settings. Preserve the source and project ID on meeting acceptance.
- [x] 7-1. Reuse the task composer above Projects, preserve project and routine drafts, and show newly created entries first.
- [x] 7-2. Refine Settings navigation, language access, sync status and section switching. Match Focus to the selected notebook material and show remaining time on the dial.
- [x] 8. Add a negotiated sync capability for measured time and project identity. Verify legacy clients, reassignment, clock changes, duplicate receipts and two-device reconciliation before enabling writes.
- [x] 9. Build a short project activity history using verified completions and results. Keep human time separate from agent duration. Surface a concrete blocker only with supporting evidence.

## Decisions

- The phone's top capture field and the [Linear interface review](https://linear.app/now/behind-the-latest-design-refresh) informed the fixed Projects input and quiet Settings tabs. A fixed field uses one row of height but stays reachable in a long list.
- The Focus ring follows the timer. The selected duration, remaining time and pause state remain readable without animation. The map keeps its own dark surface.

- Show a short status and action. Keep logs and approval context in Shiprite per [Plan 6](6-diane-handoff.md). Local attention may mean several things. A hosted receipt supplies state and revision, with no permission details.
- Web and Mac summarize the selected task list. Phones show pending assignments in Today. The selected workspace can recover creator-owned receipt summaries. Local runs stay on the original machine. Cached status may lag until refresh. No AI or network call gates the notebook.
- Keep task and project storage unchanged. Negotiate optional Focus fields. Only legacy drafts remain local until promoted. Entering an idea in Tasks creates a normal task. Undo covers reassignment and discard. Web promotion is final to protect later edits. Do not estimate historical project time from planned durations.

## Verification

Android test delivery. Built `7d2f5c7` with the ARM64 split release command in phone/README.md and `--build-name=3.0.12 --build-number=59` (APK code 2059). No source version change. Verified the package ID, matching 3.0.11 signing certificate, unchanged permissions, archive integrity and 16 KB alignment. Delivered APK SHA-256 `41769a7cb63368a3f5db66b1a3fabea33afda81c6e4b1c7a140d916341cf778d`. No device installation or store submission.

Shared capture pass. The web production build, TypeScript, strict translation checks, 43 Node suites and 27 browser checks passed. Rechecked five affected browser workflows after adjusting alignment and sync status. Checked ten languages at 340, 460, 541 and 1000 px, motion preferences, and project entry with 60 rows. The production frontend used synthetic data. Android ARM64 debug and iPhone simulator builds passed. Flutter analysis was clean with 312 passing tests and 11 skipped. No phone installation or physical-device check.

Full pages. All 27 browser checks, 43 Node suites, TypeScript and the strict language checks passed. Verified the three tabs across 340, 460 and 1000 px, switching during a session, keyboard return and WebGL recovery. A Chinese production fixture preserved a draft and session across page changes. Reinstalled Mac 3.0.0 with ad-hoc signing. Verified the visible window, binary `c4fa48c9`, signature, unchanged notes and settings. Shared catalog changes only on iPhone and Android. No mobile builds or installs for this pass.

Phone-style controls. Web and Mac shared frontend passed 27 browser checks. After final spacing and plus-icon changes, five affected suites passed again, as did 43 Node suites, TypeScript and strict translation checks. The production fixture checked Account and icon alignment at 340 and 460 px in ten languages. Mac 3.0.0 was reinstalled with the existing ad-hoc signing configuration. Verified signature, executable `b43c29a6`, visible window and unchanged settings and notes. Android 3.0.11 source supplied the layout reference. No iPhone or Android edits or installs.

Compact navigation. Web production build, type checking, strict translation checks, 43 Node suites and all 27 browser workflows passed. A Chinese production fixture verified the progress shortcut and switching back from the compact Projects drawer. Mac 3.0.0 was rebuilt with the existing shared service, ad-hoc signature and screenshot helper. Verified the installed executable (`c84dbb8e`), visible 460 × 640 window, unchanged notebook and settings. iPhone and Android unchanged. The navigation reference was Android release 3.0.11 source, without a connected device.

- [x] Protect immediate keyboard capture after leaving a failed archive lookup.

December 29 follow-up. Production web and Mac debug builds passed. Web/Mac fixtures covered ideas, scoped receipts, project activity and linked controls. Android ARM64 debug and iPhone simulator builds passed. Flutter analysis and 312 tests passed, with 11 skipped. Both mobile widget variants covered assignments and ideas. The web and Flutter matching suites share 35 cases. The local FastAPI round trip preserved 180250 ms across two sessions and a legacy client write. 21 standalone and 45 shared backend checks passed. No deployment or physical-device check.

### Initial navigation pass

| Client | Build | Workflow |
|---|---|---|
| Web | TypeScript and Vite production build passed | Synthetic browser checks cover navigation, project work, planning, Focus and Shiprite. |
| Mac | Debug binary built offline | 50 Rust tests passed. Browser fixtures cover Mac controls. Native interaction and live dispatch pending. |
| iPhone | Debug simulator app built | iOS widget variants passed. Physical-device and live account checks pending. |
| Android | ARM64 debug APK built | Android widget variants passed. Physical-device and live account checks pending. |

Shared checks include Flutter analysis, 296 passing Flutter tests with 11 skipped, 43 Node suites and ten interface languages. All 26 browser checks passed across the initial run and targeted reruns of nested steps and Focus. The first Android CI run flagged two files. Formatting all 96 Dart files with the pinned SDK now reports zero changes. No release or live agent job.
