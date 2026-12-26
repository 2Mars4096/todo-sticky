# Accounts and sync

Finished plans, kept in full. Paths and commands are as they were when each plan was written.

- [8-2: Google Cloud account-sync deployment](#8-2-google-cloud-account-sync-deployment)
- [8-3: Backend-connected macOS install](#8-3-backend-connected-macos-install)
- [8-4: Browser return after account confirmation](#8-4-browser-return-after-account-confirmation)
- [8-5: Complete Google sign-in without a second confirmation](#8-5-complete-google-sign-in-without-a-second-confirmation)
- [8-6: Sync progress and historical checklist compatibility](#8-6-sync-progress-and-historical-checklist-compatibility)
- [8-7: Account controls and conflict workspace](#8-7-account-controls-and-conflict-workspace)
- [16: Sync Efficiency And Interaction](#16-sync-efficiency-and-interaction)

## 8-2: Google Cloud account-sync deployment

**Parent:** [8-google-account-sync](../plans/8-google-account-sync.md)
**Status:** completed
**Goal:** Deploy an independent Firebase/Cloud Run sync service using the dedicated todo-sticky billing account.

### Tasks
- [x] Inspect user-review deployment patterns and billing association without modifying its services.
- [x] Create `sticky-todo-20261028` and enable Firebase APIs.
- [x] Attach dedicated billing account `015B3A-85967C-6290E9` (Google display name `todo-sticky`); billing is enabled.
- [x] Add Firebase, Web app, Google sign-in and Firestore deny-all direct client rules.
- [x] Configure handoff TTL; `stickyLoginSessions.expiresAt` is ACTIVE.
- [x] Deploy Singapore backend with dedicated least-privilege runtime identity.
- [x] Verify live public configuration, authentication boundaries and synthetic account sync (27 checks).
- [x] Document the service URL and desktop/Android Google sign-in steps; real user sign-in and sync enablement remain explicit under parent plan 8.

### Decisions
- 2026-10-29: User supplied a new open billing account named `todo-sticky`; resume the previously authorized deployment with that account, leaving user-review and Drive billing untouched.
- 2026-10-28: User deferred cloud deployment until the billing-project quota is increased. Local desktop installation and Android delivery are complete. No quota request submission is claimed; resume by checking billing capacity, then finish the remaining deployment tasks.
- User explicitly authorized a new project, billing linkage, deployment and Google accounts on 2026-10-28.
- Use Singapore (`asia-southeast1`), matching user-review’s current regional deployment.
- Keep user-review resources and user data unchanged. No actual notes upload before explicit account opt-in.

### Verified resources
- Project number `507920948662`; Firebase Web app `1:507920948662:web:91dd1025f99bb80103b517`. Google provider enabled and OAuth client present; support address is the authenticated project owner.
- Firestore `(default)` is Native/Standard in `asia-southeast1`, free tier. Rule release `cloud.firestore` uses ruleset `755e27eb-2b29-41d2-a56b-68e44bd90b8d`, denying all direct clients. No user notes uploaded.
- Billing enabled on 2026-10-29. Primary origin: `https://sticky-todo-sync-507920948662.asia-southeast1.run.app`. Public application routes and all 27 live synthetic checks pass.

### Deployment verification — 2026-10-29
- Final revision `sticky-todo-sync-00006-tfl` serves 100% of traffic. Locked backend dependencies and all 14 local backend tests pass.
- 27 live checks pass: public health/config, anonymous/invalid-token rejection, pending/proof-bound/single-use handoff and runtime IAM signing, real Firebase custom-token exchange, authenticated writes, idempotency, conflicts, account isolation, goals, pagination, payload restrictions, tombstones and denied direct Firestore access.
- Synthetic handoffs were seeded administratively for disposable users; this does not claim a real Google browser login. Temporary account allowance was removed, both disposable users and all their records/handoffs deleted, and owner-only access reverified. No real notes read or uploaded.
- `/healthz` alone was intercepted by Google’s frontend; `/v1/health` and application routes work. The diagnostic Taiwan service was removed. Firebase Hosting retains a rewrite to the primary Singapore service.
- Local diagnostic report: `output/account-sync/live-verification.json` (ignored). Existing installed apps can connect by entering the canonical URL; no rebuild is required.

## 8-3: Backend-connected macOS install

**Parent:** [8-google-account-sync](../plans/8-google-account-sync.md)
**Status:** completed
**Goal:** Reinstall the desktop app with the deployed sync origin prefilled while preserving local data and account consent.

### Tasks
- [x] Verify live backend public configuration and existing build-time URL support.
- [x] Run TypeScript and all 15 Node regression suites.
- [x] Build the macOS app with `VITE_SYNC_SERVER_URL` set to the canonical service.
- [x] Back up the stopped app, settings, WebKit state and task Markdown; install and verify signature/bundle hashes.
- [x] Launch and verify task/config preservation; document remaining Google login and sync opt-in.

### Decisions
- Use the existing isolated Rust toolchain under `/private/tmp/todo-sync-rustup`; leave global Rust settings unchanged.
- Preserve saved service overrides, Google account state and sync opt-in. Prefill only through the existing environment variable.
- No public release, version bump or Android changes.

### Verification
- Optimized macOS app built with the live service origin; frontend bundle URL verified. Strict deep code signature and all installed bundle file hashes match the build. Installed app process is running.
- All 56 task files and native configuration remain byte-identical after launch. Stopped-app backup includes the prior application, settings, WebKit state and tasks; backup content verified before replacement.
- Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-backend-install-20261029-225511`; machine-readable results in its `verification.json`.
- TypeScript and all 15 Node regression suites pass. Native source was unchanged; optimized native compilation/packaging succeeds.
- Google browser sign-in and explicit folder-sync opt-in remain user actions; no real account sign-in or two-device acceptance is claimed. Existing saved service overrides take precedence over the build default.

## 8-4: Browser return after account confirmation

**Parent:** [8-google-account-sync](../plans/8-google-account-sync.md)
**Status:** completed
**Goal:** Return the user from browser confirmation to the existing Android/macOS app and complete the protected sign-in handoff.

### Tasks
- [x] Verify recent browser confirmations and inspect both native clients.
- [x] Add a token-free, fixed native return link and visible browser fallback.
- [x] Register macOS/Android callbacks that focus the existing app without changing navigation or identity.
- [x] Test browser success/failure/fallback, native URL handling and Android foreground polling.
- [x] Deploy the browser change, reinstall macOS safely and deliver the updated signed APK.

### Findings and decisions
- Recent `/v1/auth/complete` requests return 200; one subsequent exchange also returns 200. Current clients have no return-link registration and browser completion only instructs manual switching.
- `todo-sticky://account-return` only wakes the app. It carries no session, token or verifier and never signs a user in by itself. Existing proof-bound exchange and explicit sync consent remain authoritative.
- Advertise native return support only from updated Android/macOS clients. Older clients keep manual-return instructions; no arbitrary return URLs are accepted.

### Verification and delivery
- TypeScript, all 16 Node suites (including browser confirmation/failure/blocked-launch/legacy cases), 36 Rust tests, Flutter analysis/all 45 tests, and 14 backend tests pass.
- Android emulator verifies implicit browsable return keeps the same process and Account screen after opening an external browser. The foreground-polling test verifies the one-time exchange waits until resume. No real account or notebook is used.
- Mac app rebuilt and installed; Launch Services registration and an actual `open todo-sticky://account-return` bring the same process to the foreground. Strict signature/bundle hashes pass. All 56 task files/native settings unchanged. Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-account-return-install-20261029-232217`.
- Final web revision `sticky-todo-sync-00008-mr2`: deployed sign-in JS/HTML match local tested files; health 200, unauthenticated sync 401. Return action stays hidden until successful confirmation.
- Deliver Android 2.1.15+4 / versionCode 2004 at `release/todo-sticky.apk`, 19.36 MB, same release key. SHA-256 `64588e776a1e7567b29d1992dd00da61667f0cb5ec7f0486e50d5b8c2f4286b4`. Original notebook preserved during emulator update.
- Start a fresh sign-in after updating: already-open older browser tabs have no native-return flag. Real Google popup confirmation on the user’s two devices remains a user acceptance step; native return is verified independently and never authenticates by itself.

## 8-5: Complete Google sign-in without a second confirmation

**Parent:** [8-google-account-sync](../plans/8-google-account-sync.md)
**Status:** completed
**Goal:** Finish the protected app handoff immediately after the user chooses a Google account, matching the working reference flows.

### Tasks
- [x] Compare user-review and current Dear Diane authentication source.
- [x] Reproduce the extra post-Google confirmation in a real isolated browser.
- [x] Remove the extra click, preserve explicit Google selection and sync opt-in, and handle retries/cancellation clearly.
- [x] Verify the full page sequence and deploy the hosted fix without requiring another app reinstall.

### Findings
- user-review `dashboard/auth.js:mountGoogleButton` saves the session and calls `afterSignIn` immediately after `signInWithPopup` resolves.
- Current Dear Diane Android `CompanionFirebaseAuth.kt` uses Credential Manager followed by Firebase `signInWithCredential`; its success callback immediately completes the app operation. Its Mac flow uses phone-approved pairing, not this browser flow.
- Todo instead stops after `signInWithPopup`, changes the button to `Connect this account`, and waits for another click before sending `/v1/auth/complete`. The previous native-return fix intentionally retained that gate, so its tests did not cover the user's expected single-click flow.
- Retain the user's initial Continue with Google action, forced account chooser, verified backend identity, proof-bound handoff and separate explicit sync opt-in. No sign-in starts on page load or from a cached browser session.

### Browser evidence
- Before: one Continue with Google click with synthetic Google success leaves `Connect this account` visible and sends zero completion requests.
- After: the same click sends exactly one completion request, hides the finished sign-in button and renders completion/return state.
- A new fragment in the reused tab previously retained the old page state; a hash-change reload now starts a fresh request and submits its new session/challenge. No tokens enter URLs.
- Real isolated Chrome exercises the rendered page, with Google identity and the handoff endpoint mocked; this is not a claim of signing into the user’s real account. Node coverage adds cancellation, retry without repeating Google selection, rejected-account reselection, duplicate-click suppression and cleanup that cannot block return.

### Delivery
- Deployed revision `sticky-todo-sync-00009-zz6`. Live JS/HTML match tested source and are served with `Cache-Control: no-store`; anonymous sync remains 401.
- All 16 Node suites pass; targeted coverage additionally verifies same-tab reset. The production-hosted page also completes after one click in isolated Chrome with synthetic Google/backend responses. Browser evidence: `output/playwright/account-single-step.png`. No real identity, credentials, sync state or user notes changed.
- No native app rebuild is needed. Existing pending browser tabs retain loaded JavaScript, so cancel pending sign-in, close those tabs and start a fresh app sign-in once. The updated page handles future reused-tab requests.

## 8-6: Sync progress and historical checklist compatibility

**Parent:** [8-google-account-sync](../plans/8-google-account-sync.md)
**Status:** completed
**Goal:** Show sync stage/count/elapsed time on desktop and Android and resolve the observed history-upload blockage.

### Tasks
- [x] Inspect request timing and validate local history read-only without printing task contents.
- [x] Add measured stage/count/elapsed/waiting progress, including the desktop apply overlay.
- [x] Preserve legacy blank checklist titles across backend/clients and test their round trip.
- [x] Bound desktop animation-frame waits so hidden windows cannot stall sync.
- [x] Verify regressions and visual states, deploy compatibility fix, reinstall Mac and deliver Android +5.

### Findings
- Recent logs show repeated 422 day uploads; server request latency is below four seconds. Local read-only validation finds blank checklist titles rejected by the cloud schema, despite being valid stored Markdown. Preserve these entries rather than deleting them or altering local archives.
- Progress is indeterminate during account/history/page loading, then counts processed records only after validation/persistence. No invented ETA or synthetic percentage during unknown-length work.
- A native write is never abandoned with a timeout; prolonged stages remain visible. Replace frame-only UI waits with a bounded fallback, not concurrent writes.

### Verification and delivery
- Read-only validation covers 137 unique dates across 4,407 archive sections. Former blank-title failures are gone; source files were not modified by validation.
- Backend revision `sticky-todo-sync-00010-62k` deployed; 15 backend tests pass. After deployment, observed 19 successful PUTs and no rejected PUTs on that revision.
- Desktop tests exercise the real hook with a delayed acknowledgement, failure-stage/date reporting and hidden-frame recovery. Phone tests cover acknowledged counts, failed-upload counts, blank-title downloads and 360px/150% text progress. Final checks with 8-7: TypeScript, 18 Node suites, Flutter analysis and 50 tests pass.
- Mac progress build installed with 56 task files/settings unchanged, then superseded by the Account workspace build in 8-7. Final phone release is `release/todo-sticky.apk`, version 2.1.15+5 / 2005, 19.43 MB, same key.

## 8-7: Account controls and conflict workspace

**Parent:** [8-google-account-sync](../plans/8-google-account-sync.md)
**Status:** completed
**Goal:** Replace the rough Account layout with concise controls and a safe, readable conflict/recovery workspace.

### Tasks
- [x] Review the screenshot, existing design rules and Dropbox's conflicted-copy guidance.
- [x] Reorganize identity, sync action/progress and secondary connection controls with minimal copy.
- [x] Add readable comparisons, difference filtering, explicit version selection, saved-copy browsing and scoped export.
- [x] Save both versions on detection, deduplicate recovery snapshots and reject choices based on stale comparisons on both clients.
- [x] Verify UI at compact/wide sizes and conflict safety, then reinstall Mac and deliver the APK with the pending progress work.

### Decisions
- Source: https://help.dropbox.com/organize/conflicted-copy. Adopt preservation-first review, not a claim of automatic text merging.
- Conflicts remain per date/goals/focus record. Both full copies are saved locally before resolution. Users can compare/select or export for manual merging; the app does not silently combine task trees or delete conflicts.
- Keep the product copy to labels, counts, data and action-critical errors. Move recovery export into the review workspace and connection details below the main controls.
- The screenshot concerns desktop; Android receives the same preservation/stale-choice protection alongside its progress update.

### Verification and delivery
- TypeScript and all 18 Node suites pass. Conflict tests cover full-copy detachment, duplicate suppression, first-detection persistence, nested/moved/deleted comparisons, and stale-choice rejection before native writes. Flutter analysis/all 50 tests pass with the same first-detection and stale-choice protection.
- Browser review with fictional notes verifies explicit selection before Apply, progressing to the next conflict, saved-copy read-only export, minimum-width stacking without horizontal overflow, checkbox spacing and active-sync layout. Evidence under `output/playwright/account-*.png` and `conflict-review-desktop.png`.
- Installed Mac bundle/signature/hash checks pass; all 56 task files/native settings unchanged after launch. Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-account-workspace-install-20261030-004841`.
- Android +5 is signed with the existing release key; emulator update preserves its earlier-day synthetic task. Final size 19,425,307 bytes; SHA-256 `1578cc82b89c6172c985d6c69b7f267593629c9382d1b75cecbb08d341cd6b3c`.
- Real user conflicts were not resolved by the agent. Recovery snapshots are device-local and exportable. Whole-date/version selection is explicit; task-level automatic merging and restoring historical snapshots directly are not claimed.

## 16: Sync Efficiency And Interaction

**Status:** completed
**Goal:** Remove redundant sync storage/scan work and resume promptly after editing while preserving conflict and durability checks.

### Tasks
- [x] Trace both clients and identify repeated no-op writes, full scans and list reloads.
- [x] Batch unchanged acknowledgements and checkpoint only actual metadata changes.
- [x] Use targeted desktop date checks and one post-download reload; use scoped Android record snapshots.
- [x] Shorten debounce to 900ms, resume after editing, and count actual changes in progress.
- [x] Verify conflicts, schema migration, concurrent edits, save recovery and synthetic efficiency cases.
- [x] Rebuild/install Mac and deliver signed Android +14. Mac installation completed with [15-3](planning-and-goals.md#15-3-mac-project-planning).

### Decisions
- Client-only change; existing backend/schema, access rules, conflict resolution, backup and idempotent mutation ordering remain intact.
- Do not increase Android's 20-record cloud page size: the 16MB response guard must accommodate large permitted records. This pass targets local disk, scans and UI work, not claims of reduced network transfer.
- Acknowledgements that are already current require no local write. Changed acknowledgement baselines save together before actual transfers; pending upload identities still persist before network writes and acknowledgements remain durable after each transfer.
- Desktop downloads check only the affected date (or current goals/focus record) and retain native compare-before-write. List reload happens once after a download batch, including partial failures. Metadata migration has its own bounded refresh before uploads.
- Active nonempty draft editors defer sync; empty capture focus does not. Finishing editing schedules a retry. Desktop overlapping triggers queue one bounded follow-up. No startup dependency on accounts is introduced.
- Progress totals exclude unchanged acknowledgements. Actual conflict choices still require explicit review and retain both versions.

### Verification
- 21 Node suites and TypeScript pass; Android analyzer and 100 tests pass.
- Synthetic desktop checks: 200 equal records require one full scan, zero metadata writes and zero reloads. A 20-date download uses one full scan, 20 targeted reads and one reload, versus repeated full snapshots/reloads previously. Concurrent changes abort the affected apply while refreshing already applied dates.
- Android: 200 already-acknowledged records cause no notebook saves; 41 equal first-link records checkpoint once instead of once per record. Existing account/conflict/goal-migration/retry tests pass.
- Fix the desktop test harness's missing URLSearchParams global and assert that the held upload is actually reached, preventing a pending test promise from silently ending verification early.

- Editing-resume regression confirms leaving a draft starts a sync attempt after the 900ms debounce without waiting for the minute poll. Production Account UI check passes at 340px; its fixture now opens the Connection disclosure when the production build has a prefilled URL.

### Delivery
- Android production +14 / 2014 built at `release/todo-sticky.apk`, 19,753,663 bytes; original-key v2 signature and 16 KB alignment verified. SHA-256 `9427c191bc427af151382bc7c0d8bfa43cf19da131567dc9b78524f874d910b6`.
- Mac optimized bundle built and signed successfully. The normal Quit request stalled before backup/replacement. Cancelled only the installer and its osascript child; the running user app/data remain untouched. Installation awaits the user closing the app normally after saving edits.

- 2026-11-02: The Mac project build includes these sync changes and is installed/running. Bounded normal Quit/shortcut handling succeeded before backup and replacement; all 56 task files/settings unchanged. The earlier installation blocker is resolved.

### Completed follow-ups

Historical implementation and verification records; the current behavior is described in architecture and README.

<a id="16-1-automatic-sync-frequency"></a>

### 16-1: Automatic Sync Frequency

**Goal:** Keep both clients current during ordinary use without repeatedly opening Account or pressing Sync now.

#### Tasks
- [x] Review desktop/phone triggers, foreground lifecycle and draft protection.
- [x] Check remote changes every 15 seconds while visible/foregrounded; retain 900ms saved-edit debounce.
- [x] Sync promptly on return; fix Mac empty-field polling and visibility handling.
- [x] Allow Mac tasks/goals to sync during Focus while deferring incoming focus history.
- [x] Verify desktop scheduling, retries, drafts, conflicts and lifecycle with synthetic records.
- [x] Run phone lifecycle/retry regressions and existing suite with a compatible Flutter SDK.
- [x] Update usage and architecture documentation with timing and limits.
- [x] Rebuild/install Mac with rollback backup, signature/hash checks and preserved task/settings data.
- [x] Build and verify original-key Android +15 APK at `release/todo-sticky.apk`.

#### Decisions
- Existing account sign-in/explicit initial enablement remain; no background Android service, push infrastructure or backend changes.
- A 15-second poll discovers remote changes and retries failures automatically. Network/transfer time and protected drafts can extend this; it is not a real-time delivery guarantee.
- Preserve local-first startup, save recovery, revision checks and explicit conflict choices.
- User requested Mac reinstall and a new production APK on 2026-11-07; deliver locally without a public release or backend change.

#### Notes
- Before: both clients polled every 60 seconds. Mac poll/focus/online triggers skipped every focused input, even an empty capture. Mac lacked visibility-change handling and blocked all sync throughout an active Focus session. Phone already resumed after 900ms and retried on its next foreground poll.
- Desktop: all 23 Node suites, TypeScript and production frontend build pass. New real-hook fake-clock coverage verifies automatic remote arrival with empty capture, draft deferral/resume, hidden/paused polling, immediate visibility return, automatic offline retry, overlapping triggers, saved-edit debounce, cleanup and Focus-scoped history deferral.
- Initial review: Android lifecycle/remote-arrival/automatic-retry tests were added, but execution was blocked by the older PATH SDK and missing temporary Flutter SDK. Official pinned archive/manifest requests returned 404. This was resolved during the local delivery below.

#### Local delivery — 2026-11-07
- Restored Rust 1.99.1 in `/private/tmp/sticky-rustup`; Mac optimized app built and signed with the existing service origin. All 23 Node suites and TypeScript pass.
- Mac installed at `/Applications/Sticky Todo.app` and launched. Exact build/installed hashes and signature verify; all 56 task-folder files (55 Markdown files) and native config remain unchanged after launch. Rollback app, task archive, native state and WebKit state: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-sync-frequency-install-20261107-232633`.
- Restored Flutter 3.47.8 / Dart 3.13.7 from official Git tag `737ba8f885dc774b53b442759999a312c9461e4e`, bypassing unavailable release archives. All 102 phone tests pass (one optional screenshot test skipped), analyzer is clean and changed-file formatting passes. Corrected the fake-clock test callback to use `expectSync`; no phone runtime fix was needed.
- Production Android `2.1.15+15` / versionCode `2015` delivered at `release/todo-sticky.apk`, 19,753,663 bytes (19.75 MB), ARM64 only. V2 signature, ZIP integrity, 16 KB alignment and prefilled production service origin verify. Certificate matches previous +14 and original `1940ced63b4e966de106a204f6a1e37a49559d9bc140f70bd1e27dad547d5aca`; updates the existing production app without uninstalling. SHA-256: `89c6bb8b06e48d9d6e1fe5a4184eb613240505b8bbd37bb7edfd711ec980577f`.
- Verification reports, build/test logs, source hashes and previous +14 APK are retained under ignored `output/sync-frequency-delivery/`. Phone installation was not requested/performed. No public release or backend change.

<a id="16-2-smart-merge-and-stable-review"></a>

### 16-2: Smart Merge And Stable Conflict Review

**Goal:** Automatically retain independent edits on both devices and review genuine incompatible changes individually without background-refresh flashing.

#### Tasks
- [x] Implement matching ID-aware three-way merges for goals, plan steps and nested daily tasks on Mac/Android.
- [x] Preserve exact originals, durable writes, revision guards and safe interrupted-merge retries.
- [x] Replace whole-record choices with per-item/field choices that always retain independent edits.
- [x] Keep background checks quiet and preserve review selections/scroll on unchanged refreshes.
- [x] Verify shared merge fixtures, concurrent changes, retries and compact review behavior.
- [x] Rebuild/reinstall Mac and deliver the matching signed APK before publication.

#### Decisions
- Use the last acknowledged version as the ancestor. Without an ancestor, distinct IDs are additions; absence alone cannot establish deletion.
- Different additions, separate fields and edits to separate items merge automatically. Competing edits to the same field, delete-versus-edit and incompatible ordering require individual choices.
- Preserve unrelated changes regardless of a conflict choice. Identical text on different IDs is not deduplicated.
- An accepted, durably prepared upload can resume without repeating review only if its local fingerprint and remote expected revision are unchanged. A newer remote revision always requires reconciliation again.
- Saved original copies remain exportable. Apply a merged local record durably before revision-guarded upload; interrupted uploads retry from retained local content.
- User requests these fixes before committing, pushing and publishing 2.1.16. Publication has not started.

#### Notes
- Whole goals/daily records are currently treated as conflicts even for independent additions. Review currently offers a whole-record version choice.
- Automatic progress mounts and busy-disabled radio focus events can disrupt review; background polling must not mount progress or reschedule sync from non-editor focus changes.
- 16 shared fixtures run against both implementations. Ordering combines independent insertions deterministically, honors a one-sided reorder and asks for an incompatible order. Project/step IDs merge as one assignment; unfinished new steps reopen completed parents. Invalid cross-parent combinations retain per-root-task review and schema validation, rather than storing duplicate task IDs. Combined lists exceeding limits require local editing.
- Desktop real-hook checks cover saved originals, durable merge before upload, failed save containment, pending mutation reuse and restoration of an existing service URL in public builds. Android controller checks cover mixed choices, actual notebook persistence before upload, offline retry and concurrent-edit preservation.
- All 25 Node suites, TypeScript, Android analysis and 121 phone tests pass (one optional screenshot test skipped). Browser checks at 340/460/1000px preserve DOM nodes, selections and scroll across repeated background refreshes; changed items alone invalidate their prior choice. Screenshot reviewed at 340px under ignored `output/playwright/merge-review/`.

#### Delivery
- Source committed as `47d2271`; desktop version/tag `2.1.16` at `df8c0c2`. Both are pushed to origin/main; public release is tracked separately in [4-52](releases-and-upkeep.md#4-52-publish-2-1-16).
- Mac 2.1.16 rebuilt/signed, installed and launched. Exact bundle hashes/signature verify; all 56 task-folder files and native config unchanged after launch. App/task/native/WebKit rollback copy: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-merge-review-install-20261108-102442`.
- Android 2.1.16+16 / 2016 delivered at `release/todo-sticky.apk`, 19,884,735 bytes (19.88 MB), ARM64. Original release certificate, v2 signature, 16 KB alignment, ZIP integrity and service URL verify. SHA-256 `61a3440831c59c673ffdcef44dcf6543535666e695e642ff69142ba20582dad9`. Previous +15 APK and reports remain under ignored `output/merge-review-delivery/`. No phone install or backend change.

<a id="16-3-false-local-change-detection"></a>

### 16-3: False Local Change Detection

**Goal:** Receive cloud dates consistently and retry genuine local changes on both clients without falsely blaming user edits.

#### Tasks
- [x] Reproduce the reported November 7 read mismatch without modifying user data.
- [x] Make canonical single-date extraction match canonical history for absent, empty and duplicate sections.
- [x] Use neutral bounded automatic retry for actual concurrent local changes on Mac and phone.
- [x] Verify phone missing/empty date consistency and automatic-update races.
- [x] Verify native extraction and real-hook races; rebuild/reinstall Mac with the footer correction and deliver a new original-key APK.

#### Decisions
- Canonical date requests return only actual sections and keep the first matching section. Default agent/API extraction retains its existing synthetic empty-date response.
- Never remove compare-before-write protection. A genuine local race gets one prompt automatic retry, then the normal periodic checks; it is not evidence that the user edited anything.
- Read-only live diagnosis prints only counts/representation differences, never task text or credentials.

#### Evidence
- Installed CLI on 2026-11-08: November 7 has zero actual sections in its calendar owner, but targeted extraction returns one synthetic empty day. The two unchanged reads compare differently in the sync hook, producing the screenshot's false error.
- 41 native tests, 26 Node suites and TypeScript pass; 124 Flutter tests and analysis pass. New checks preserve real concurrent edits, retain independent automatic work on retry, keep the native stale-write guard and stop repeated races from causing a rapid retry loop.
- Read-only account metadata check confirms sync remains enabled and November 7 has an acknowledged revision with no pending mutation. Default CLI still intentionally synthesizes an absent date; the canonical read contract is verified separately by native regressions.
- Final combined Mac build reinstalled with data preserved; original-key APK 2.1.16+18 delivered. Typography, recovery clarification, hashes and rollback receipt are in [4-54](interface-and-workflow.md#4-54-consistent-text-emphasis).

<a id="16-4-phone-sync-shortcut"></a>

### 16-4: Phone Sync Shortcut

**Goal:** Make the phone cloud control synchronize directly while keeping account configuration in Settings.

#### Tasks
- [x] Check the current cloud control and explain the eye visibility control.
- [x] Replace cloud-to-Account navigation with the existing manual sync action and brief result feedback.
- [x] Keep unavailable/busy states safe and Account available through Settings.
- [x] Verify direct sync, no navigation, result feedback and local-only behavior.
- [x] Build and deliver the next original-key APK.

#### Decisions
- One tap on an enabled cloud control requests sync. It never opens Account automatically or enables sync/sign-in implicitly.
- Existing controller draft/save/conflict protections remain authoritative. The button displays its result message.
- The eye control shows/hides completed and stopped tasks; it does not delete them.

#### Verification
- Analyzer clean and all 127 phone tests pass (one optional screenshot test skipped).
- New widget checks verify a direct controller request without route changes, disabled/busy protection, authoritative result feedback and no implicit account enablement.

#### Delivery
- Original-key Android 2.1.16+19 / versionCode 2019 delivered at `release/todo-sticky.apk`, 19,884,735 bytes (19.88 MB), ARM64. Production package, matching certificate, v2 signature, ZIP integrity, 16 KB alignment and service origin verify.
- SHA-256 `004512d8d9363a98dd793f9214571d60137e7abdc2c18aeea7c544217a88afc6`. Prior +18 APK, source hashes, test/build logs and verification report are retained under ignored `output/phone-sync-shortcut-delivery/`.
- Source for this shortcut and the preceding sync/typography/recovery corrections is committed as `f60e7ed` and pushed to origin/main; remote commit verified. No new release tag was requested.
