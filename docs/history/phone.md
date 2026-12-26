# Phone app

Finished plans, kept in full. Paths and commands are as they were when each plan was written.

- [7-1: Dear Diane Remote Companion Feasibility](#7-1-dear-diane-remote-companion-feasibility)
- [7-2: Smaller Android release APK](#7-2-smaller-android-release-apk)
- [7-3: Concise Android copy](#7-3-concise-android-copy)
- [7-4: Phone task controls](#7-4-phone-task-controls)
- [8-1: Local account-sync install and Android delivery](#8-1-local-account-sync-install-and-android-delivery)

## 7-1: Dear Diane Remote Companion Feasibility

**Parent:** [7-flutter-android](../plans/7-flutter-android.md)
**Status:** completed
**Goal:** Determine whether the existing Todo companion workflow can safely operate from a phone against Dear Diane's authenticated remote API.

### Tasks

- [x] Inspect Todo's native companion transport, receipt semantics and current task UI.
- [x] Inspect Dear Diane's companion access guard, remote authentication and generic agent-run/mobile APIs.
- [x] Record the exact protocol blocker and retain the existing prompt-copy path.
- [x] Correct the feature matrix without implying that a relay deployment alone would solve the restriction.

### Findings

The inspected Dear Diane revision is [`2581669e8c8e07670db8fede7eb770a245fc6eef`](https://github.com/2Mars4096/dear-diane/tree/2581669e8c8e07670db8fede7eb770a245fc6eef). Its [`src/diane/server/routers/sticky_todo.py`](https://github.com/2Mars4096/dear-diane/blob/2581669e8c8e07670db8fede7eb770a245fc6eef/src/diane/server/routers/sticky_todo.py) declares `APIRouter(prefix="/api/sticky-todo", dependencies=[Depends(local_only)])`. The guard checks the request client host, URL hostname and optional Origin. A real remote HTTPS hostname receives HTTP 403, including when the remote middleware has already accepted a bearer key. [`src/diane/remote/access.py`](https://github.com/2Mars4096/dear-diane/blob/2581669e8c8e07670db8fede7eb770a245fc6eef/src/diane/remote/access.py) authenticates remote requests but does not remove router dependencies.

Todo's [`src-tauri/src/diane.rs`](../../desktop/src-tauri/src/diane.rs) sends its projects/dispatch/status/stop/open operations to the fixed local address `http://127.0.0.1:45173/api/sticky-todo`. [`src/diane.ts`](../../web/src/diane.ts) and [`src/components/DianeAction.tsx`](../../web/src/components/DianeAction.tsx) preserve the source task identity, immutable dispatch UUID and snapshot. The companion backend uses Diane's selected project and published execution defaults and owns its durable request receipt. Reconnecting does not start a second execution.

The current simplified desktop task row in [`src/components/TaskItem.tsx`](../../web/src/components/TaskItem.tsx) does not render `DianeAction`; the [desktop README](../../README.md#run-in-diane-companion-update-required) explicitly records this UI omission while retaining integration settings and saved links.

Dear Diane's [`src/diane/server/routers/chat_v2.py`](https://github.com/2Mars4096/dear-diane/blob/2581669e8c8e07670db8fede7eb770a245fc6eef/src/diane/server/routers/chat_v2.py) and its [`phone/lib/main.dart`](https://github.com/2Mars4096/dear-diane/blob/2581669e8c8e07670db8fede7eb770a245fc6eef/phone/lib/main.dart) demonstrate remotely usable generic agent-run endpoints. Those endpoints require their own project/session/execution inputs and do not expose the companion's published defaults or dispatch receipts. Replacing the companion path with a generic run would change its behavior and requires a separately specified durable client workflow.

### Decision and remaining work

Preserve Android's Copy agent prompt. Do not add nonfunctional server/token fields, bypass `local_only`, substitute an agent profile or change Dear Diane in this task. Existing offline and independently configured AI operations remain unaffected. The limitation is a real companion protocol gap, rather than a lack of general remote HTTP connectivity.

To enable matching live phone handoff, Dear Diane needs an explicitly authenticated remote companion surface with safe project/default discovery, idempotent dispatch/recovery, status and acknowledged stop, plus browser session navigation for decisions and follow-up. The corresponding Android client can then store its bearer token securely and keep transport receipts local. That backend/client work remains unimplemented; no deployment, credential configuration or live agent dispatch was performed.

### Verification

The protocol review changes documentation only; no Diane client/server behavior is added. The same publication applies the standard Dart formatter to the existing phone source and tests without changing behavior. `git diff --check`, the exact formatting gate, Flutter analysis and all 22 normal tests pass; the standalone review APK is rebuilt from that final formatted source. No runtime remote connectivity or authenticated model execution is claimed.

## 7-2: Smaller Android release APK

**Parent:** [7-flutter-android](../plans/7-flutter-android.md)
**Status:** completed
**Goal:** Deliver an optimized ARM64 APK targeting 10–20 MB while retaining account sync and the full local workflow.

### Tasks
- [x] Measure the delivered debug APK and identify its largest entries.
- [x] Prepare the matching Flutter toolchain and durable private release signing.
- [x] Build an optimized ARM64 APK with the deployed sync service prefilled.
- [x] Verify size, signature, package metadata and release contents; deliver at `release/todo-sticky.apk`.
- [x] Document reproducible build steps and debug-to-release installation compatibility.

### Findings
- Current APK is 82.8 MiB. Major compressed entries: Flutter runtime 37.05 MiB, development kernel 21.52 MiB, Vulkan validation library 14.53 MiB, isolate snapshot 4.20 MiB.
- Existing CI intentionally builds a debug review APK. Release Gradle configuration already requires an external signing keystore; keep private signing material out of Git.
- Exact release size will be measured, not inferred from debug contents. No features or user data are removed to meet the target.

### Verification
- Flutter 3.47.8 from official tag `737ba8f885`; analysis clean and all 44 tests pass (optional screenshot test skipped).
- A persistent private release key was created outside Git; its ignored Gradle configuration references it. APK build number increases from 1 to 2.

- Delivered `release/todo-sticky.apk`: 19,359,751 bytes (19.36 MB / 18.46 MiB), 77.7% smaller than the 86.82 MB debug APK. SHA-256 `fe9340847b566868be77ca63ea04a3ea5542477fc3aae96d7418337f6285be26`.
- APK v2 signature passes; ARM64 only, version 2.1.15+2 / Android versionCode 2002, API 24 minimum. No debuggable flag, development kernel, isolate snapshot or Vulkan validation library. Release engine/app libraries account for 11.76 MB / 6.88 MB.
- Isolated Android 35 emulator: install/cold launch, synthetic task capture, process-restart persistence, prefilled live service URL and enabled Google sign-in all pass. No runtime errors observed; emulator stopped. No real login, physical phone, or user notebook was accessed.
- Prior debug signature differs from the persistent release key. Existing debug installs need notebook export before removal, then release install/import. Keep the private key directory for subsequent in-place release updates.
- Evidence: ignored `output/account-sync/release-check/` contains screenshots, UI dumps and size/signature report. The original CI debug artifact remains under `output/account-sync/`.

## 7-3: Concise Android copy

**Parent:** [7-flutter-android](../plans/7-flutter-android.md)
**Status:** completed
**Goal:** Make Android screens focus on controls and current data, removing repetitive descriptions and promotional text.

### Tasks
- [x] Audit and trim copy in Notes, Goals, Focus, Settings, AI, Music, Plan and Account.
- [x] Preserve consent, conflict/recovery context, errors and accessible control names.
- [x] Run Flutter analysis/tests and visually verify key screens on the isolated emulator.
- [x] Build and deliver an updated optimized APK with the same release key.

### Decisions
- Apply this pass to the Android app discussed in this thread; retain the established paper styling and functionality.
- Remove redundant explanatory blocks and their extra spacing rather than replacing them with new slogans.
- Keep concise warnings where a choice uploads or replaces data. Existing provider/model, task dates and sync state are useful information, not filler.

### Verification
- Flutter analysis and all 44 tests pass, including 360px/150% text Account/conflict checks. Adjust the prior footer-scroll fixture to end at the retained recovery control.
- Isolated emulator review covers Notes, Settings, Account, AI, Machines, Goals, Routines, Focus, Music and Plan. Existing synthetic task survives the in-place APK update. Screenshots/UI dumps are in ignored `output/account-sync/copy-cleanup/`.
- Keep account identity, useful provider/date/session metadata, privacy consent, recovery choices and operational errors. The pass changes presentation only; native storage, AI requests, synchronization and task behavior remain unchanged.

- Final `release/todo-sticky.apk`: 2.1.15+3 / versionCode 2003, 19,359,571 bytes (19.36 MB), SHA-256 `d3eb2f5c5f8d958a3ef24f62fc5f1981013f6ec00569ddfecc04a2cf34dc2902`. Same verified signing certificate as +2; emulator in-place upgrade succeeds without losing the synthetic notebook.

## 7-4: Phone task controls

**Parent:** [7-flutter-android](../plans/7-flutter-android.md)
**Status:** completed
**Goal:** Match desktop task affordances with a visible phone reorder grip and quiet icon actions.

### Tasks
- [x] Add a dedicated immediate-drag handle to daily root tasks, retaining stored order and accessible reorder actions.
- [x] Replace Focus, Step and Suggest labels with named icon buttons; group editing and secondary actions under horizontal dots.
- [x] Verify drag, filtered tasks, persistence, narrow layouts and existing phone workflows.
- [x] Build an updated signed APK and update usage documentation.

### Decisions
- Retain the warm note palette and touch targets. Earlier tasks retain their source dates and Move control; nested steps retain existing up/down controls.
- Drag starts only from the grip, leaving title gestures and scrolling available.

### Verification
- Flutter 3.47.8 analysis clean; 52 tests pass, optional screenshots separately pass. Expanded phone layout reviewed at 390×844; narrow/150% text tests pass. Physical phone acceptance remains unverified.
- Release signature verified, matching the previous APK certificate. Android versionCode 2006, 2.1.15+6; 19,425,343 bytes.
- APK SHA-256: `12a85925c38e5833b1db2d8c8e4cac176e88204c531fb3cb252a95b2eceee08f`. Previous delivery preserved at `/tmp/todo-sticky-before-phone-controls.apk`.

## 8-1: Local account-sync install and Android delivery

**Parent:** [8-google-account-sync](../plans/8-google-account-sync.md)
**Status:** completed
**Goal:** Integrate the existing account-sync implementation, reinstall macOS safely and deliver the matching Android APK.

### Tasks
- [x] Fetch upstream and fast-forward local main to account-sync commit `57fad2d`.
- [x] Preserve unrelated demo edits, resolving documentation additions without dropping either side.
- [x] Verify TypeScript and all 15 Node suites.
- [x] Build and verify the native macOS app; back up existing app/data and reinstall.
- [x] Download and verify the matching successful CI Android APK.
- [x] Document delivery and outstanding live service configuration.

### Decisions
- Reuse the account-enabled Android CI artifact from run `40055668420`; do not change the installed older Flutter SDK.
- No cloud deployment or live account sign-in is claimed. The implementation requires an actual Firebase/Cloud Run service URL.
- Preserve the demo-work backup stash. User subsequently authorized committing and pushing the integrated source and delivery documentation; no new version tag or release is requested.

### Verification
- CI run `40055668420` succeeds for Dart format, analysis, Flutter tests and ARM64 APK build at the exact integrated source. Downloaded ZIP matches GitHub’s SHA-256; `apksigner verify` passes. APK version 2.1.15+1, minimum Android API 24.
- Desktop app/config and all 55 task Markdown files backed up before replacement; location recorded in the final installation notes.

- macOS optimized build installed at `/Applications/Sticky Todo.app`, strict signature and complete bundle hashes verified, process launch confirmed; all 55 task files unchanged. All 35 native tests passed. Backup: `/Users/lizhi/.codex-accounts/app/.tmp/sticky-todo-before-account-sync-20261028-001529` (includes stopped-app WebKit/settings/tasks snapshot).
- APK: `output/account-sync/Sticky-Todo-2.1.15-account-sync-arm64.apk`; SHA-256 `92df297257d2f87d57771a50029aec5e8395133a1f0150c95cf6fdff18be5c3f`. Download/install notes and CI evidence are beside it.
- User subsequently authorized cloud deployment and Google sign-in; follow [8-2](accounts-and-sync.md#8-2-google-cloud-account-sync-deployment).

- 2026-10-29: Copy the verified APK to the shorter user-requested `release/todo-sticky.apk`; SHA-256 matches the original. Local release downloads are ignored by Git.

- The short delivery path now contains the optimized 19.36 MB release build from [7-2](#7-2-smaller-android-release-apk); the original CI debug artifact and its checksum above remain preserved under `output/account-sync/`.
