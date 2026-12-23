# Todo

- [ ] From proposal to finished run. [Plan 32](plans/32-proposal-to-run.md)
  - [x] Inbox by project on web/Mac, the Shiprite plugin, iPhone and Android (1-1, 1-2).
  - [x] Task brief, Draft brief and the advisory ready line on every client (2-1 to 2-5); Shiprite accepts and prompts with the brief (dear-diane#60).
  - [x] Phone drafts the whole brief through the shared agent; Shiprite counts the brief in the handoff size limit (2-7, dear-diane#65).
  - [ ] Deploy, in order: Shiprite (brief schema), `backend/app.py` (brief validation, `briefs: true`), meeting-summary (review `project`); then release clients. (2-6)
  - [ ] Prove one live run (0), then batch run and review (3).

- [x] On the shared pipedreams service, sign-in says "Continue with pipedreams" with the one-account line on web, Mac and phone; separate Google services keep their own button.

- [x] Shorter meeting follow-ups, skips synced across devices, 14-day expiry, and the first instant-reaction fixes on phone, web, Mac and plugin. [Plan 31](plans/31-meeting-followups-and-smoothness.md)
- [x] Deploy Mynit plan 100 to the shared host (live since 2026-12-13), then release web and Android 3.0.9 (2056). [Plan 31](plans/31-meeting-followups-and-smoothness.md#tasks)
- [ ] Rebuild and install the Mac app with plan 31 and the account line (needs the local signing keychain unlocked by the owner).
- [x] Fix the remaining smoothness findings on phone, web, Mac and plugin. [Plan 31](plans/31-meeting-followups-and-smoothness.md#tasks)
- [ ] Stream step suggestions and plans as they are written (needs streaming in the AI bridge and shared agent).
- [ ] Exercise plan 31 by touch on a phone and in the Mac app (Undo receipts, tab state, folding rows, keyboard header).

- [x] Repair the 24 browser checks and run them in CI, and stop stray errors after start from replacing the notebook. [Plan 30](plans/30-browser-checks.md)
- [ ] Stop the boot error screen from replacing a running notebook on a benign ResizeObserver notice, then confirm `npm run test:browser` passes 24/24. [Bug](bugs.md#2026-12-12--browser-checks)

- [x] Release review: fix the four P0 cross-device bugs, add completion Undo on web and Mac, light the Focus scene, and bring the phone's ink-and-paper notebook to web and Mac. [Plan 29](plans/29-release-review-december.md)
- [ ] Public-release gates: real-account and two-device sync, Mac Developer ID and notarization, iPhone signing and app links, Android app bundle and app links, in-app deletion and a Dockit privacy policy. [P0](plans/29-release-review-december.md#p0-before-public-release)
- [ ] Reminders, synced routine schedules and assignment links, large-history performance. [P1](plans/29-release-review-december.md#p1-early-access)

- [x] Remove phone and web animation lag, align step grips, and open the saved account before any network check. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)
- [x] Owner follow-ups: fewer lines, nested drag, long-text clamp, Mermaid, calmer errors, copy as checklist, Finished list. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)
- [ ] Install 3.0.2 (2049) on a phone and exercise sideways nesting, Finished and offline sign-in by touch; build and check the Mac bundle.

- [x] Review the phone app for release, fix data-safety and editing blockers, and add the tactile notebook upgrade. [Plan 27](plans/27-phone-release-polish.md)
- [x] Fix routine resurrection, date-independent Shiprite assignment status, schema-error load fallback and routine id length before public release. [Plan 29](plans/29-release-review-december.md#fixed)
- [ ] Exercise the upgraded phone build by touch on simulator and physical devices. [Verification](plans/27-phone-release-polish.md#verification-2026-11-28-branch-dockitfinal-release-polish)

- [x] Consolidate the Dockit transfer, embedded editor and selected-day planning branches. [Planning](plans/4-50-today-first-planning.md) · [Editor](plans/22-plugin-continuous-editing.md)

- [x] Make personal Sync primary and simplify optional assignment choices without changing data scope. [Personal notebook review](plans/26-1-personal-notebook.md)

- [x] Improve final-review nested action panels and phone import/grip behavior. [Review and release gates](plans/26-final-release-review.md)
- [ ] Complete production identity/sync/handoffs and exact signed-device acceptance before public release. [P0 roadmap](plans/26-final-release-review.md#p0--before-public-release)

- [x] Correct ambiguous translation meanings and add contextual/generated-resource drift checks. [Translation follow-up](plans/24-interface-languages.md#contextual-follow-up--2026-11-26)
- [x] Complete all 1,388 contextual message reviews across nine locales, source-drift guards and web/embedded layout checks. [Scope and evidence](plans/24-interface-languages.md#contextual-follow-up--2026-11-26)
- [ ] Verify the new embedded archive in Shiprite and installed native clients for this exact translation revision.

- [x] Prepare the 3.0.0 pre-review baseline with existing work preserved. [Baseline](plans/23-dockit-transfer.md#major-version-pre-review-baseline)
- [x] Complete the source/build final review after all suite baselines; signed-device and connected acceptance remain P0. [Evidence](plans/26-final-release-review.md)

- [x] Diversify work album picks and keep the previous list on retry failures. [Album recommendations](plans/23-dockit-transfer.md#work-album-recommendations)
- [x] Correct the Chinese music labels, reinstall Mac and simulator clients, export the signed APK, and deploy the web notebook. [Release verification](plans/23-dockit-transfer.md#album-language-and-client-release)
- [x] Never repeat an album already suggested, and page back through earlier batches, on web, Mac, phone and the plugin. [Album recommendations](plans/23-dockit-transfer.md#work-album-recommendations)
- [x] Release the album history on the web, the owner's Mac and Android.
- [ ] Release the album history on iPhone and in Shiprite's plugin.
- [ ] Compare successive live album batches during user acceptance. [Verification](plans/23-dockit-transfer.md#work-album-recommendations)

- [x] Prune completed native build intermediates and retired local packaging output. [Release checks](plans/5-build-artifact-cleanup.md#local-build-output)

- [x] Make shared sign-in and account management separate, equally sized actions on all client platforms and retain standalone setup. [Geometry and release evidence](plans/23-dockit-transfer.md#signed-out-account-layout)

- [x] Direct shared sign-in and account management to the canonical suite browser pages while preserving standalone Google sign-in. [Release checks](plans/23-dockit-transfer.md#shared-sign-in-and-account-management)

- [x] Verify the lowered 48 px phone footer on both phone platforms and upgrade the installed notebook. [Checks](plans/23-dockit-transfer.md#phone-footer-clearance)

- [x] Draw the folder-tray mark directly on the phone footer and give the drawer a square leading slot. [Optical and installed checks](plans/23-dockit-transfer.md#transparent-phone-drawer-mark)

- [x] Align the phone logo and icon-only destinations and give web and Mac footer actions accessible icons. [Release verification](plans/23-dockit-transfer.md#icon-only-footer-navigation)

- [x] Load only the active language in the web and Mac notebooks. [Loading and release checks](plans/23-dockit-transfer.md#notebook-language-loading)

- [x] Preserve the original phone list workflows and verify search, ordering and refresh on Android and iPhone. [Phone list retrieval](plans/23-dockit-transfer.md#phone-list-retrieval)

- [x] Publish the real web notebook at `/app/`, retain the product landing and verify browser persistence and sign-in. [Production release](plans/23-dockit-transfer.md#production-web-notebook)

- [x] Open the phone on the active task, manage account details from the menu and verify production routing. [Phone Settings](plans/23-dockit-transfer.md#phone-settings-and-navigation)

- [x] Verify branded browser sign-in and restore pending phone approval after process loss. [Account return](plans/23-dockit-transfer.md#browser-sign-in-return)

- [x] Open Settings from the Dockit icon and expose sign-in directly from the phone notebook. [Phone navigation](plans/23-dockit-transfer.md#phone-navigation-and-sign-in)

- [x] Verify backend ownership, retired project state and local scaffold cleanup. [Operations](backend-operations.md)

- [x] Review adjacent controls, repair archive filter overflow and reset, simplify Settings, and verify build 34 on both phone emulators. [Evidence and local builds](plans/25-interface-element-review.md#archive-filters-and-adjacent-controls)

- [x] Preserve focus and composition across repeated nested steps. Verify the signed Android and iPhone Simulator builds and the shared Mac and browser controls. [Step capture](plans/23-dockit-transfer.md#repeated-step-capture)

- [x] Verify the build 32 deadline after 50 language switches and relaunches on the installed iPhone Simulator app. [Build 32 verification](plans/25-interface-element-review.md#build-32-deadline-verification)

- [x] Exercise goals, reminder edits, deadlines, notebook retry, Focus and archive. Correct the three displayed-language findings and retest ten languages. [Evidence](plans/25-interface-element-review.md#goal-reminder-deadline-and-focus-follow-up)

- [x] Publish the five-cycle source and rendered occurrence ledgers, targeted Cantonese/count retests and Flutter exports. [Per-platform record](plans/25-interface-element-review.md)
- [ ] Verify the explicitly unobserved conditional states, physical iPhone and live external services listed in the [feature-gate breakdown](reviews/25-interface-elements/feature-gates.csv).

- [x] Localize standalone and embedded Dockit across ten interface languages, audit source/placeholder parity, and verify notebook continuity. [Interface languages](plans/24-interface-languages.md)

- [x] Give the task disclosure interruptible pointer feedback and instant keyboard and reduced-motion states. [Verification](plans/23-dockit-transfer.md#task-disclosure-feedback)

- [x] Reopen the notebook calendar on the selected date, keep it inside compact windows, and verify historical phone dates. [Calendar review](plans/23-dockit-transfer.md#notebook-calendar)

- [x] Preserve focus for repeat task capture and verify existing notebooks on web, Mac and Flutter. [Verification](plans/23-dockit-transfer.md#repeat-task-capture-and-existing-notebooks)

- [x] Verify the internal product workflow update. [Product record](plans/23-dockit-transfer.md#in-app-workflow-review)

- [x] Verify the [cited task and assignment handoffs](plans/23-dockit-transfer.md#suite-ui-and-record-handoffs) and rebuild local clients.

- [x] Correct the workspace selector’s clipped label and recheck both phone renderings.

- [x] Build and verify the Dockit web client, Mac release bundle and Android preview APK. Exercise both phone layouts and the web assignment form with fixtures. See [client verification](plans/23-dockit-transfer.md).
- [ ] Verify a signed iPhone install, the isolated native Mac window and authenticated service delivery on each client. See [remaining acceptance](plans/23-dockit-transfer.md).

- [x] Review Dockit transfer labels and destinations. Web and Mac builds verified — [transfer review](plans/23-dockit-transfer-review.md).
- [ ] Verify the Android build and workflows with the pinned Flutter SDK, and verify iPhone when its runner is available — [phone verification](plans/23-dockit-transfer-review.md#verification).

- [x] Remove obsolete local installers and plugin packages with verified Trash recovery copies — [Plan 9](plans/9-folder-cleanup.md).

- [x] Install Sticky Todo with a persistent local signing identity and configure subsequent native builds — [capture integration](plans/22-screenshot-task.md).

- [x] Replace the denied post-Share screenshot call with a one-frame screen stream. [Capture integration](plans/22-screenshot-task.md).

- [x] Restore the ordinary global Flameshot shortcut and add an explicit Send to Todo action — [capture integration](plans/22-screenshot-task.md).
- [x] Use one installed app and a private screenshot helper. See [capture integration](plans/22-screenshot-task.md).

- [x] Bundle Flameshot with its existing settings and verify a live OCR draft from the installed camera — [screenshot plan](plans/22-screenshot-task.md).
- [ ] Verify automated region-only drag on a two-display Mac — [screenshot plan](plans/22-screenshot-task.md).

- [x] Audit repository scaffolding, remove Finder metadata, consolidate cleanup history and repair the roadmap link — [Plan 9](plans/9-folder-cleanup.md).

- [x] One-tap removal of meeting follow-ups on Mac and Android — [Plan 21](plans/21-meeting-monitor.md).

- [x] OpenRouter requests use the signed-in Diane account, including legacy provider profiles and custom endpoints pointing to openrouter.ai. Missing sign-in or account setup blocks the request.

- [x] Deliver Android meeting follow-ups in the original-signer latest APK — [Plan 21](plans/21-meeting-monitor.md).

- [x] Reduce repeated meeting actions and verify batch selection — [Plan 21](plans/21-meeting-monitor.md).

- [x] Support account-wide and per-meeting dismissal in [the meeting monitor](plans/21-meeting-monitor.md).

- [x] Restyle and verify the meeting follow-up list — [Plan 21](plans/21-meeting-monitor.md).

- [x] Group accepted meeting follow-ups into project steps. See [meeting monitor](plans/21-meeting-monitor.md).

- [x] Route signed-in OpenRouter profiles through the Diane account provider on phone and standalone desktop. See Plan 17-1.

- [x] [Meeting follow-ups in Todo](plans/21-meeting-monitor.md) — shared backend live and standalone Mac app reinstalled. Embedded Diane client delivery remains separate.

- [x] Installed Todo UI0.1.19 in Diane0.1.9; signature, exact ASAR and backend health pass. All13,461 stored JSON records unchanged. Rollback: `/Applications/.Diane-previous-e266f838-9fa0-4092-bb7c-86287186a9e4.app`.70 product tests, host SDK and360/800px browser checks pass.

- [x] Installed Todo UI0.1.17 in Diane0.1.9; exact ASAR/signature and backend health verified. Task/chat records unchanged; one preparation cache record updated at startup. Rollback: `/Applications/.Diane-previous-84cc4c40-39bf-4599-a183-97c570084876.app`. Product66 and host5 tests pass.

- [x] [20-document-like-plugin-editing](plans/20-document-like-plugin-editing.md) — single-click task/step editing, cursor placement, Save/Cancel and stable controls; 56 tests and narrow/wide browser checks pass.
- [x] Package/integrate plan20 into Todo UI0.1.16 and reinstall Diane; signature, exact app bytes, health and retained records verified.

- [x] November 13: rebuild/reinstall and reopen standalone Mac app; 56 task files/settings preserved, signature and runtime backend verified — [17-1](plans/17-1-canonical-sync.md).

- [x] Clean Actions build artifacts and prevent retained CI outputs; see [5-build-artifact-cleanup.md](plans/5-build-artifact-cleanup.md).

- [x] Package cohesive embedded UI0.1.10 and deliver through the verified Diane reinstall; standalone app unchanged.

- [x] Apply embedded UI cohesion with shared Diane spacing/control tokens;53 plugin checks and source-host rendered review pass. Package in the next coordinated release.

- [x] Integrate combined idea-execution-cells main and verify after the Diane reinstall.
- [x] Push integrated main and prune the merged feature branch; exact remote head verified.

- [x] Preserve current-main MCP/Sync/reviewed-setup work with recovery UI, align desktop preparation bounds and retain failed-stage receipts — [19-contextual-task-refinement](plans/19-contextual-task-refinement.md). Native installation and real-provider acceptance remain separate.

- [ ] Contextual task refinement and visible execution — [19-contextual-task-refinement](plans/19-contextual-task-refinement.md). Source/product gates pass; matching host integration and installed acceptance remain separate.

- [x] Hosted result recovery and visible Run again — [18-hosted-task-execution](plans/18-hosted-task-execution.md#result-recovery--november-10). UI 0.1.8 uses the coordinated host workflow-only discard contract; installed-app acceptance remains separate.

- [x] Compact Diane setup/result header spacing using cohesive-ui; rendered checks pass and Mac reinstalled — [6](plans/6-diane-handoff.md).

- [x] Recover existing Diane status for carried tasks and show linked-state labels; verified and reinstalled — [6](plans/6-diane-handoff.md).

- [x] Keep Diane setup visible and replace Review with direct Start; browser verified and Mac reinstalled — [6](plans/6-diane-handoff.md).

- [x] Push merged CLI/MCP main and reinstall the signed Mac bundle, preserving task data/settings; installed MCP smoke passes — [4-10-2](plans/4-10-agent-task-api.md#4-10-2-push-and-local-mac-delivery).

- [x] Local app CLI/MCP task access merged into `main` — [4-10-1](plans/4-10-agent-task-api.md#4-10-1-local-application-mcp-access).

- [x] Reinstall shared-backend Mac app and repair live cold-instance login exchange; commit in focused batches — [17-1](plans/17-1-canonical-sync.md). Fresh user sign-in acceptance remains pending.

- [x] Reinstall the current verified Mac build at user request; preserve profiles/data and prior app bundle.

- [x] Install original Mac app with shared Diane backend and reviewed two-step local handoff — [17-1](plans/17-1-canonical-sync.md), [6](plans/6-diane-handoff.md). Runtime backend and preserved tasks verified; live sign-in/model-session acceptance remains pending.

- [x] Simplify account sync to one Sync button; explicit Sync enables the existing guarded folder binding — [17-1](plans/17-1-canonical-sync.md).

- [x] Remove stale empty directories, Python packaging leftovers and empty build logs; retain required tooling markers — [9-folder-cleanup](plans/9-folder-cleanup.md).

- [x] Second cleanup pass: remove 404 disposable local files, 20 empty directories and retired demo seeder — [9-folder-cleanup](plans/9-folder-cleanup.md).

- [x] Deliver signed shared-service Android 2.1.16+24 (Android versionCode 2024); preserve original signer and replace previous root APK — [17-1-canonical-sync.md](plans/17-1-canonical-sync.md).


- [x] Repository-wide consolidation — 120 fewer tracked files, merged history and corrected phone CI; Node/Rust/Flutter checks pass — [9-folder-cleanup](plans/9-folder-cleanup.md).

- [x] [18-hosted-task-execution](plans/18-hosted-task-execution.md) — product-owned Run/Open/Review, compact project binding and bounded saved-session retrieval; 34 tests, strict types/build/package/host-contract checks pass. Standalone apps unchanged; host integration/live acceptance tracked separately.

- [x] Plugin0.1.6 editable capability lists and aligned direct machine controls and quiet preparation refresh — [17-1](plans/17-1-canonical-sync.md).

- [x] Conservative workspace selection, quiet plugin details and local reinstall — [6-diane-handoff](plans/6-diane-handoff.md).

- [ ] Canonical shared sync and unchanged standalone clients implemented/tested; staged releases await shared-backend acceptance — [17-1](plans/17-1-canonical-sync.md).

- [ ] Independent app releases and shared Diane services — [plan](plans/17-diane-shared-apps.md).

- [x] [16-4-phone-sync-shortcut](plans/16-sync-efficiency.md#16-4-phone-sync-shortcut) — phone cloud control syncs directly with result feedback; Account remains in Settings. All 127 phone tests pass; original-key APK +19 delivered.

- [x] [4-54-text-emphasis-consistency](plans/4-54-text-emphasis-consistency.md) — shared plain-content/semibold-heading rules, clear read-only backups, final Mac reinstall and original-key APK +18 delivered.

- [x] [16-3-false-local-change-detection](plans/16-sync-efficiency.md#16-3-false-local-change-detection) — reproduced and fixed the absent-date mismatch; both clients quietly retry genuine changes and preserve write guards. Mac/APK delivery complete.

- [x] [4-53-footer-control-shape](plans/4-53-footer-control-shape.md) — native bezel removed; consistent rounded rectangles/focus verified in WebKit/Chrome and installed on Mac.

- [x] [16-2-smart-merge-and-stable-review](plans/16-sync-efficiency.md#16-2-smart-merge-and-stable-review) — independent edits merge, genuine conflicts have individual choices and background review is stable; Mac 2.1.16 installed and original-key APK +16 delivered.
- [x] [4-52-publish-2-1-16](plans/4-19-github-in-app-updates.md#4-52-publish-2-1-16) — committed/pushed and published as latest; hosted desktop/Android checks, public updater signatures and both universal Mac binaries verify.

- [x] [16-1-automatic-sync-frequency](plans/16-sync-efficiency.md#16-1-automatic-sync-frequency) — 15-second sync changes installed on Mac with data preserved; all 102 phone tests pass and original-key production APK +15 is delivered.

- [x] [15-4-project-editing-review](plans/15-project-goals-and-multiday-planning.md#15-4-project-editing-review) — consistent Save/Cancel editing, inline scheduled text/work-date revision, draft protection and direct review return; tested and reinstalled with data preserved.

- [x] [16-sync-efficiency](plans/16-sync-efficiency.md) — sync efficiency verified; Android +14 delivered and Mac installed with the project-parity build.

- [x] [15-2-minimal-copy-pass](plans/15-project-goals-and-multiday-planning.md#15-2-minimal-copy-pass) — three small clarity changes; 97 tests and normal/enlarged screenshots pass; same-key APK +13 delivered.

- [x] [14-1-compact-phone-grip](plans/14-task-control-spacing.md#14-1-compact-phone-grip) — tighter leading inset and aligned controls verified; original-key APK +11 rebuilt.

- [x] [15-project-goals-and-multiday-planning](plans/15-project-goals-and-multiday-planning.md) — Android project planning delivered; Mac parity installed with descriptions/steps, assignment, dated links and editable multi-day proposals.
  - [x] [15-3-mac-project-planning](plans/15-project-goals-and-multiday-planning.md#15-3-mac-project-planning) — project descriptions/steps, planning and attribution installed on Mac, verified and pushed in coherent batches.
- [x] [14-task-control-spacing](plans/14-task-control-spacing.md) — consistent visible gaps and first-line/nested alignment verified; Mac installed with data preserved, signed Android +10 rebuilt.

- [x] [13-goal-planning-and-mobile-drag](plans/13-goal-planning-and-mobile-drag.md) — goal workflows and dragging delivered; schema-2 backend deployed, Mac rebuilt/installed, original-key production Android +9 delivered.
  - [x] [13-1-production-deployment](plans/13-goal-planning-and-mobile-drag.md#13-1-production-deployment) — live capability/auth checks pass; Mac data preserved; Android same-key emulator update verified.

- [x] [12-paragraph-friendly-tasks](plans/12-paragraph-friendly-tasks.md) — paragraph capture/editing/storage and Mac/phone UI review complete; Mac reinstalled with data preserved, signed Android +8 delivered (no phone attached).

- [x] [11-batched-publication](plans/11-batched-publication.md) — five coherent source batches pushed to origin/main and remote verified; generated/private artifacts excluded.

## User workflow refinement

- [x] [10-3-goals-material](plans/10-user-workflow-improvements.md#10-3-goals-material) — Goals/Routines now honor the selected material in compact and wide layouts; all three materials verified and Mac reinstalled with data/settings preserved.

- [x] [10-2-review-install-and-android](plans/10-user-workflow-improvements.md#10-2-review-install-and-android) — second review and Android parity complete; Mac installed with 56 task files/settings unchanged; signed APK +7 delivered and emulator update verified.

- [x] [10-user-workflow-improvements](plans/10-user-workflow-improvements.md) — desktop/Android workflows implemented, reviewed and locally delivered. Schedules remain device-local; physical-device/user studies and optional shared schedule definitions are follow-on work. Goal linking was subsequently activated in plan 13; completion redesign remains deferred.
  - [x] [10-1-desktop-workflow](plans/10-user-workflow-improvements.md#10-1-desktop-workflow) — backlog cue, Search, constrained Plan, safe recurrence, Progress, focus review and compact sync status; automated and browser checks pass.

- [x] [7-4-phone-task-controls](plans/7-4-phone-task-controls.md) — visible drag grips, icon-only task actions and horizontal more menu; signed Android +6.

- [x] [8-7-account-conflict-workspace](plans/8-7-account-conflict-workspace.md) — refine Account controls and add concise conflict/recovery review, preserving both copies and guarding stale choices.

- [x] [8-6-sync-progress](plans/8-6-sync-progress.md) — show desktop/phone sync progress, fix blank historical checklist rejection, reinstall and rebuild.

- [x] [8-5-single-step-google-signin](plans/8-5-single-step-google-signin.md) — compare working reference flows, remove the second confirmation and stale-tab state, and deploy the verified hosted fix.

- [x] [8-4-browser-return-handoff](plans/8-4-browser-return-handoff.md) — deploy confirmation-gated return, reinstall Mac, and deliver Android +4; existing-window/activity return verified on both.

- [x] [8-3-backend-connected-macos-install](plans/8-3-backend-connected-macos-install.md) — installed and launched desktop with live sync URL prefilled; 56 task files/settings unchanged.

- [x] [7-3-concise-mobile-copy](plans/7-3-concise-mobile-copy.md) — remove repetitive Android descriptions; deliver verified 19.36 MB +3 APK with the same update-compatible release key.

- [x] [9-folder-cleanup](plans/9-folder-cleanup.md) — remove disposable caches; preserve unmerged work/data and document hidden folders and scripts.

- [x] [7-2-small-release-apk](plans/7-2-small-release-apk.md) — deliver verified 19.36 MB ARM64 release at `release/todo-sticky.apk`, with live sync URL prefilled.

- [x] [8-2-cloud-deployment](plans/8-2-cloud-deployment.md) — new billing linked; Singapore backend deployed; 14 backend tests and 27 live synthetic checks pass. User Google sign-in/two-device acceptance remains in plan 8.

- [x] [8-1-local-install-and-apk](plans/8-1-local-install-and-apk.md) — integrate account sync, reinstall macOS and deliver the matching Android review APK at `release/todo-sticky.apk`.

## Optional accounts and sync

- [ ] [8-google-account-sync](plans/8-google-account-sync.md) — implementation integrated into local main; macOS installed and Android APK delivered. Cloud Run backend is deployed and verified with synthetic accounts; real Google sign-in and physical two-device acceptance remain pending.

- [x] [7-flutter-android](plans/7-flutter-android.md) — native Android workflow, 22 tests, phone visual review and verified ARM64 debug APK complete on the feature branch; physical-device/provider acceptance remains explicit follow-up.
- [x] [7-1-diane-remote-feasibility](plans/7-1-diane-remote-feasibility.md) — verify the companion API rejects remote hosts independently of bearer auth; retain prompt copy and document the backend protocol work needed for live phone handoff.
- [x] Correct Android CI SDK package selection to remove the retired `tools` default; hosted rerun follows publication.

- [x] [4-50-planning-diagnostics](plans/4-50-planning-diagnostics.md) — preserve native planning errors, clarify saved provider settings, and harden response handling; frontend, browser and 30 native tests pass.

- [x] [4-51-review-reliability](plans/4-51-review-reliability.md) — preserve edits during moves, retain unreadable goals, clean up native listeners, reopen moved-step parents, and retain outcome-editor focus; all 14 Node suites and 33 native tests pass.

- [x] [4-49-publish-2-1-15](plans/4-19-github-in-app-updates.md#4-49-publish-2-1-15) — approved changes merged, merged branches/worktrees pruned, and signed 2.1.15 published and verified; demo work restored.

- [x] [4-48-earlier-tasks-and-materials](plans/4-48-earlier-tasks-and-materials.md) — approved earlier-to-Today drag and optional glass materials integrated into main; release tracked in 4-49.

- [x] [4-47-equal-task-spacing-and-release-2-1-14](plans/4-19-github-in-app-updates.md#4-47-equal-task-spacing-and-release-2-1-14) — equalize visible control gaps and publish the final spacing refinement.

- [x] [4-46-checkbox-and-release-2-1-13](plans/4-19-github-in-app-updates.md#4-46-checkbox-and-release-2-1-13) — align visible checkboxes with title text and publish the final updated release.

- [x] [4-45-readme-demos](plans/4-45-readme-demos.md) — refresh README and five scenario GIFs/MP4s using isolated fictional tasks; add reproducible recording instructions.

- [x] [4-45-publish-2-1-12](plans/4-19-github-in-app-updates.md#4-45-publish-2-1-12) — publish UI refinements as the latest signed update.

- [x] Integrate reviewed UI refinements into local main and remove feature/build worktrees → [4-44](plans/4-44-ui-interaction-refinement.md).

- [x] Stable Settings height and single-row navigation; local reinstall → [4-44](plans/4-44-ui-interaction-refinement.md).

- [x] Prevent startup layout flash and reinstall → [4-44](plans/4-44-ui-interaction-refinement.md).

- [x] Finish compact controls, remove all entry hints/header checkbox and reinstall → [4-44](plans/4-44-ui-interaction-refinement.md).

- [x] Direct task action icons and local reinstall → [4-44](plans/4-44-ui-interaction-refinement.md).

- [x] Install UI refinement commit `3fcad22` locally on macOS with backup, native tests, signature/hash checks and launch verification → [4-44](plans/4-44-ui-interaction-refinement.md).

- [ ] [4-44-ui-interaction-refinement](plans/4-44-ui-interaction-refinement.md) — integrated into main and installed on macOS; automated checks pass. Broader platform/native interaction and real-person usability acceptance remain.

- [x] [4-42-compact-goals](plans/4-42-compact-goals.md) — compact inline long-term/recurring entry and editing.
- [x] [4-43-publish-2-1-11](plans/4-19-github-in-app-updates.md#4-43-publish-2-1-11) — merge, install, push and publish the verified refinements.

- [x] Outcome editor edge refinement → [4-41-2](plans/4-41-finish-promises.md#4-41-2-outcome-due-presentation).

- [x] [4-41-2-outcome-due-presentation](plans/4-41-finish-promises.md#4-41-2-outcome-due-presentation) — consistent metadata rows, selection/edit separation, and local reinstall.

- [x] [4-41-1-finish-ghost-suggestions](plans/4-41-finish-promises.md#4-41-1-finish-ghost-suggestions) — simplify finish/deadline editing, switch local OpenRouter to DeepSeek V4.1 Flash, and reinstall.

- [x] [4-41-finish-promises](plans/4-41-finish-promises.md) — implemented and locally installed the finish/deadline workflow; user review pending on the separate feature branch.

- [x] [4-40-reliability-fixes](plans/4-40-reliability-fixes.md) — fix reproduced Star Focus errors; native drag acceptance remains pending.

Deferred ideas (not implementation commitments): [AI-tool integration cart](idea-cart.md). Current design discussion focuses on task presentation and bounded breakdown.

- [x] [4-39-local-install-step-entry](plans/4-39-local-install-step-entry.md) — build and install the step-entry change locally.

- [x] [4-38-remove-step-plus](plans/4-38-remove-step-plus.md) — remove the step-entry plus button, preserving input alignment and Enter submission.

- [x] [4-37-backlog-cleanup](plans/4-37-backlog-cleanup.md) — mark previous tasks done, preserving current/future work and a backup.

- [x] [4-36-publish-2-1-10](plans/4-19-github-in-app-updates.md#4-36-publish-2-1-10) — publish the fast-loading correction.
- [x] [4-35-fast-task-loading](plans/4-35-fast-task-loading.md) — show Today before history, deduplicate repeated archive sections by calendar ownership, and batch carried rows.

- [x] [4-34-publish-2-1-9](plans/4-19-github-in-app-updates.md#4-34-publish-2-1-9) — publish completion cascade and cumulative daily rollover.

- [x] [4-33-completion-and-cumulative-rollover](plans/4-33-completion-and-cumulative-rollover.md) — cascade parent completion and show unfinished past work under an aligned collapsible bar on Today. Published in v2.1.9.

- [x] [4-32-publish-2-1-8](plans/4-19-github-in-app-updates.md#4-32-publish-2-1-8) — publish the optional local Diane connection setting.

- [x] [4-31-publish-2-1-7](plans/4-19-github-in-app-updates.md#4-31-publish-2-1-7) — publish standalone-safe Todo with optional Diane integration.

- [x] [3-4-diane-credential-fallback](plans/3-kimi-moonshot-default-provider.md#3-4-diane-credential-fallback) — use Diane file-backed keys by default, then Todo’s own keys; preserve .env and Keychain. Source implemented; installed-app acceptance pending.

## Diane Integration

- [x] Add Settings → Diane opt-in, identify the local Dear Diane/project destination, and hide task controls when off.

- [x] Preserve standalone Todo operation; contain invalid Diane responses and corrupt links, with disconnected core-control regression checks.

- [x] Implement and test [6-diane-handoff](plans/6-diane-handoff.md) in isolated Todo/Diane worktrees.
- [x] Reconcile Todo integration with credential fallback, preserve existing work, and verify standalone operation for merge into main.
- [ ] Deploy both apps and perform installed-app acceptance when Diane is idle.

## Phase 0 - Documentation Scaffold

- [x] Add `AGENTS.md` and the `docs/` tracking scaffold.
- [x] Create the first active plan: [1-star-focus-integration-design](plans/1-star-focus-integration-design.md).

## Phase 1 - Star Focus Design Lock

- [x] [1-star-focus-integration-design](plans/1-star-focus-integration-design.md) - Lock the right-sidebar Star Focus design, mission loop, and cinematic animation model.
- [x] Capture the sidebar information architecture: long-term goals on the left, todos in the center, starmap-driven Mission Control on the right.
- [x] Decide how active focus sessions transition between launch cinematic and persistent starmap state.
- [x] Define what is intentionally out of scope for v1 so the sticky todo workflow stays lightweight.

## Phase 2 - Star Focus implementation

- [x] [1-1 implementation history](plans/1-1-star-focus-mission-control-shell.md) — session lifecycle, native persistence, archive controls, compact/expanded views and SVG/WebGL solar-route rendering. Completed slices 1-1 through 1-44 are consolidated here.

## Phase 3 - Developer Tools

- [x] [2-dev-mode-task-debug-panel](plans/2-dev-mode-task-debug-panel.md) - Add a development-only panel for seeding, clearing, and reloading tasks during local debugging.
  - [x] [2-1-dev-mode-star-focus-time-scale](plans/2-dev-mode-task-debug-panel.md#2-1-dev-mode-star-focus-time-scale) - Add dev-only Star Focus mission time-speed controls for inspecting track progress.

## Phase 4 - AI Provider Defaults

- [x] [3-kimi-moonshot-default-provider](plans/3-kimi-moonshot-default-provider.md) - Make Moonshot Kimi the default AI provider and use Kimi's recommended temperature.
  - [x] [3-1-openrouter-provider-adapter](plans/3-kimi-moonshot-default-provider.md#3-1-openrouter-provider-adapter) - Add first-class OpenRouter configuration and routed-model support.
  - [x] [3-2-quick-provider-switching](plans/3-kimi-moonshot-default-provider.md#3-2-quick-provider-switching) - Switch between saved provider profiles from the main action bar.
  - [x] [3-3-codex-background-provider](plans/3-kimi-moonshot-default-provider.md#3-3-codex-background-provider) - Use the locally authenticated Codex CLI as a keyless background provider.

## Phase 5 - Ready-To-Use Frontend

- [x] [4-ready-shell-and-ux-path-pass](plans/4-ready-shell-and-ux-path-pass.md) - Optimize the default layout, frameless-window resizing, and shortest paths through core workflows.
  - [x] [4-1-top-right-launch-placement](plans/4-1-top-right-launch-placement.md) - Open the installed app visibly in a predictable top-right launch position.
  - [x] [4-2-smart-task-carry-forward](plans/4-2-smart-task-carry-forward.md) - Carry past tasks to today and current/future tasks to their next day; show a single-line move confirmation.
  - [x] [4-3-goals-rail-and-data-path-clarity](plans/4-3-goals-rail-and-data-path-clarity.md) - Align collapsed Goals metrics and clarify empty non-current dates.
  - [x] [4-4-stable-data-home-recovery](plans/4-4-stable-data-home-recovery.md) - Keep macOS task and app-state paths stable when a launcher overrides `HOME`.
  - [x] [4-5-task-copy-paste-and-agent-handoff](plans/4-5-task-copy-paste-and-agent-handoff.md) - Copy or paste task structures and export individual items as execution-ready agent prompts.
  - [x] [4-6-blank-launch-recovery](plans/4-6-blank-launch-recovery.md) - Prevent silent white-window launches and diagnose the installed frontend boot failure without touching task data.
  - [x] [4-7-cloud-archive-availability-state](plans/4-7-cloud-archive-availability-state.md) - Replace indefinite task loading with a recoverable cloud-only archive state.
  - [x] [4-8-stable-date-header-layout](plans/4-8-stable-date-header-layout.md) - Keep date navigation arrows fixed and the date label truly centered.
  - [ ] [4-9-data-history-recovery-and-merge](plans/4-9-data-history-recovery-and-merge.md) - Recover prior task and app history into the configured local knowledge-base store.
  - [x] [4-10-agent-task-api](plans/4-10-agent-task-api.md) - Expose task extraction and safe CRUD as a JSON API for reusable agent skills.
  - [x] [4-11-task-step-action-clarity](plans/4-11-task-step-action-clarity.md) - Distinguish manual step entry from AI task breakdown in every task row.
  - [x] [4-12-task-aware-album-recommendations](plans/4-12-task-aware-album-recommendations.md) - Generate an ephemeral work soundtrack from the current task list without expanding the sticky-note layout.
    - [x] Recommend by working atmosphere and musical qualities, with listening-mood labels.
    - [x] Simplify the album sheet to one heading followed directly by the album list.
  - [x] [4-13-native-copy-paste-shortcuts](plans/4-13-native-copy-paste-shortcuts.md) - Replace visible clipboard controls with standard Command-C and Command-V behavior.
  - [x] [4-14-task-and-subtask-reordering](plans/4-14-task-and-subtask-reordering.md) - Drag tasks into a new order or rearrange current-day subtasks within their parent task.
  - [x] [4-15-task-action-icons-and-structured-step-flow](plans/4-15-task-action-icons-and-structured-step-flow.md) - Unify task action icons and preserve parent context when copying, focusing, or carrying steps forward.
  - [x] [4-16-inline-task-action-flow](plans/4-16-inline-task-action-flow.md) - Pack the action group after the final task-text line and pin it to the right edge without reserving a wasteful full-width row.
    - [x] Extend task/subtask editing through the empty space up to the action buttons.
  - [x] [4-17-automatic-parent-completion](plans/4-17-automatic-parent-completion.md) - Complete the parent when its last unfinished current-day subtask is marked done.

  - [x] [4-18-live-today-refresh](plans/4-18-live-today-refresh.md) - Refresh the Today marker at midnight and when the app resumes.

  - [x] [4-19-github-in-app-updates](plans/4-19-github-in-app-updates.md) - Updater installed; v2.1.0 published with verified downloads and signatures on all platforms.

  - [x] [4-20-visible-step-input-and-tray-shortcuts](plans/4-20-visible-step-input-and-tray-shortcuts.md) - Keep step capture visible and show tray shortcuts.
    - [x] Match the step-input background to the note using a transparent fill and thin border.

  - [x] [4-21-pointer-task-reordering](plans/4-21-pointer-task-reordering.md) - Replace HTML dragging with captured pointer gestures and explicit handle focus.

  - [x] [4-22-publish-2-1-1](plans/4-19-github-in-app-updates.md#4-22-publish-2-1-1) - Publish and verify the signed patch release.

  - [x] [4-23-publish-2-1-2](plans/4-19-github-in-app-updates.md#4-23-publish-2-1-2) - Publish the integrated input-background patch.

  - [x] [4-24-automatic-update-indicators](plans/4-24-automatic-update-indicators.md) - Check for updates quietly every 15 minutes and show Settings/action dots.
  - [x] [4-25-hover-step-entry](plans/4-25-hover-step-entry.md) - Reveal idle step entry on hover, focus, or plus activation.

  - [x] [4-26-publish-2-1-3](plans/4-19-github-in-app-updates.md#4-26-publish-2-1-3) - Publish update indicators and hover step entry.

- [x] [4-27-inline-top-level-task-entry](plans/4-27-inline-top-level-task-entry.md) - Add a hover-revealed root-aligned task box below the list, without a plus button.

- [x] [4-28-publish-2-1-4](plans/4-19-github-in-app-updates.md#4-28-publish-2-1-4) - Publish hover-revealed top-level task entry.

- [x] [4-29-publish-2-1-5](plans/4-19-github-in-app-updates.md#4-29-publish-2-1-5) - Publish root-aligned entry without a plus button.

- [x] [4-30-publish-2-1-6](plans/4-19-github-in-app-updates.md#4-30-publish-2-1-6) - Publish 15-minute automatic update checks.

## Maintenance

- [x] Rebuild and reinstall the 2026-10-03 editing and album changes; verify signature, checksum, and GUI launch.

- [x] Configure the installed app’s OpenRouter profile for `deepseek/deepseek-v4.1-flash` and verify a minimal API response.

- [x] [5-build-artifact-cleanup](plans/5-build-artifact-cleanup.md) - Remove debug/release build output and recover approximately 8.7 GiB.

## Backlog
- [ ] Coordinate native desktop/cloud/CLI writers with shared locking before promising concurrent external mutations; current MCP usage requires paused desktop editing — [4-10](plans/4-10-agent-task-api.md).

- [ ] Revisit whether Star Focus archive retention needs a wider preset range or a dedicated settings-panel home beyond the first local-only `6` / `12` / `24` control pass.
- [ ] Add a lightweight undo path for task deletion without introducing a confirmation modal.

- [x] Stage selected icon artwork and platform inputs in [Plan 23](plans/23-icon-asset-handoff.md).
- [x] Wire the approved Dockit Ink mark into the web, plugin, phone and desktop surfaces. See [Plan 23](plans/23-icon-asset-handoff.md).
- [ ] Review installed iPhone and Android launchers and native Windows/Linux packages on their target systems.
