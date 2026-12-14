# Dockit for Android and iPhone

In **Account & sync**, use **Continue with pipedreams** to sign in to the shared service. **Manage sign-in methods** opens your [pipedreams account](https://pipedreams.work/account) in the browser. The line under it names the apps that share that account. An independently configured service uses the same button and still signs in with Google on its own page.

Both phone apps share the local notebook. Open **Settings → Account & sync → Workspace assignments** to send one task and its steps to an editor workspace.

For an Android review build from this directory, run `ORG_GRADLE_PROJECT_stickyReviewBuild=true flutter build apk --debug --dart-define=STICKY_PREVIEW=true`. The separate preview application ID allows installation alongside the production app. For iPhone, use Flutter 3.47.8 with its iOS artifacts, Xcode and CocoaPods. Run `flutter pub get --enforce-lockfile`, then `flutter build ios --release --no-codesign` for an unsigned compilation check. To install on an iPhone, select the signing team for Runner in `ios/Runner.xcworkspace` and run `flutter run --release -d <device-id>`. See [verified packages and outstanding device checks](../docs/plans/23-dockit-transfer.md).

A native Flutter client for the same daily workflow as the desktop app: fast capture, nested steps, outcomes, deadlines, daily planning, goals, routines and Star Focus. The paper surface, phone navigation and explicit AI previews keep the task list central.

The earlier signed ARM64 [Sticky Todo APK](../todo-sticky-latest.apk) is 2.1.16+29. Open **Today → Meeting follow-ups** with your shared Diane account.

## Run and build

Use Flutter **3.47.8 stable**, Dart 3.13, a **JDK 17** (not only a JRE), and the Android SDK. Android 7 / API 24 or newer is supported. The application ID is `io.github.twomars4096.sticky_todo`.

```bash
cd phone
flutter pub get --enforce-lockfile
flutter analyze
flutter test
flutter run
flutter build apk --debug --target-platform android-arm64
```

The installable **review APK** is `build/app/outputs/flutter-apk/app-debug.apk`. It is debug signed; use `adb install -r` or open the APK on your Android phone. It is not a Play Store production release. The GitHub **Flutter Android** workflow runs formatting, analysis, tests and an ARM64 debug build.

For distribution, create your release keystore, copy `android/key.properties.example` to the ignored `android/key.properties`, and fill its values locally. Then run `flutter build appbundle --release`. Release builds deliberately fail when a release key has not been supplied. Never commit a keystore or passwords.

For a small sideloadable ARM64 APK, use the optimized release build rather than the CI debug artifact:

```sh
flutter build apk --release --target-platform android-arm64 --split-per-abi \
  --dart-define=SYNC_SERVER_URL=https://dear-diane-202610-api.web.app --dart-define=DIANE_SHARED_CUTOVER=true
```

The output is `build/app/outputs/flutter-apk/app-arm64-v8a-release.apk`; the local delivery copy is `../todo-sticky-latest.apk`. The verified 2.1.15+2 build is **19.36 MB** (18.46 MiB), compared with 86.82 MB for the earlier debug APK. Release mode uses AOT compilation, R8/resource shrinking and icon tree shaking. Keep the same signing key for subsequent updates. The earlier CI debug APK used a different certificate: export any existing notebook before uninstalling that debug app, then install the release and restore the export. Do not clear or uninstall a notebook to work around a signature mismatch without preserving its data first.

The local release key is kept outside the repository under `~/.config/todo-sticky/android-release/`; ignored `android/key.properties` references it. Preserve that private directory for future updates; never add its contents to source control.

### Separate preview build

When the original production key is unavailable, build an optimized preview that installs alongside the existing app:

```sh
ORG_GRADLE_PROJECT_stickyReviewBuild=true flutter build apk \
  --release --target-platform android-arm64 --split-per-abi \
  --dart-define=STICKY_PREVIEW=true \
  --dart-define=SYNC_SERVER_URL=https://dear-diane-202610-api.web.app --dart-define=DIANE_SHARED_CUTOVER=true
```

Both preview flags are required. The package is `io.github.twomars4096.sticky_todo.preview`, labelled **Dockit Preview**, and uses the Android debug signing key with release optimization. Its notebook is separate. Browser sign-in requires returning manually to the preview. This APK cannot update the production installation; a production update still requires the original key. Use a distinct delivery filename such as `todo-sticky-preview-2.1.15-9.apk`.


## Use

- In Settings, tap the cloud button to sync directly; a brief message shows the result. Account setup and conflict review remain in **Settings → Account & sync**. Sync must be enabled first. The eye button shows/hides completed and stopped tasks without deleting them.
- Capture paragraphs at the top of Notes. Return inserts a new line; the + button adds the task or step. Fields grow and then scroll, with fewer visible lines while the keyboard is open. Tap a task to reveal actions and steps; use the pencil or double tap the title to edit. Leaving the task editor (Back or tapping outside) saves the edits with an Undo receipt; Cancel discards them. Drag the six-dot grip to reorder daily tasks or the steps inside one. Focus, Add step, Suggest, Move and Edit use icon buttons; horizontal dots open copy, status and delete options. Completing, stopping, reopening and deleting show a short Undo receipt. Deleting a goal or routine, removing a goal step and discarding a Focus session act at once with Undo too. Switching tabs keeps each tab as you left it.
- Check a task to finish it at once, Outcome or not; the Undo receipt takes it back. Revise the outcome with Edit, or stop the task from the row's menu. Completing a parent completes its steps; completing all steps with an Outcome asks for outcome review.
- Browse any date with the notebook date controls. Today shows unfinished earlier work under **Earlier tasks**, without copying it. Drag an Earlier task's grip into Today, including an empty Today list, or drop between rows to choose its position. The screen scrolls near its edges. Move also offers today/next day or a chosen date and keeps metadata. Matching tasks show read-only earlier steps.
- **Plan** takes an explicit time window and optional machines. The preview lists blocks chronologically and names unscheduled work. Apply replaces only untouched generated suggestions for that date; edited, started and legacy steps remain; Undo preserves later edited/completed work. Suggestions remain proposals until accepted.
- **Goals → a long-term goal** opens its plan. Add steps manually or choose **Generate plan**, edit/select the suggestions and choose **Add steps**. Select unscheduled steps, then choose **Add to Today** or the calendar for another date. A scheduled step opens its actual daily task; moving or completing that task updates the same goal plan. Repeating the scheduling action does not create duplicates.
- Daily tasks show their linked goal. **Progress** can filter by goal; the plan's completion covers all dates, while task totals follow the selected date/week. All dated fragments of a plan step must be completed before the step counts as done; stopped work remains separate.
- **Goals** also holds routines. Manual is the default; Daily/Weekdays/Weekly schedules offer Pause and Skip next on this device. **Focus** starts, pauses, resumes, restores and finishes sessions; its travel log retains 6, 12 or 24 sessions. Finishing a session does not complete the task.
- **Settings → AI assistance** supports saved Moonshot, OpenRouter, OpenAI, Anthropic, Gemini and custom HTTPS OpenAI-compatible profiles. OpenRouter uses your pipedreams account. Other provider keys live in Android secure storage and are excluded from exports and synchronization. Connection tests use the unsaved draft without changing saved settings. Provider errors retain the actual reason, including rate limits, unsupported models and malformed output.
- The headphone action suggests a task-aware album list. A task’s menu copies a structured agent prompt for Shiprite or another assistant.
- Export or restore a complete JSON notebook through Android's file picker. JSON includes goal plans and links; Markdown day export preserves desktop task IDs, nested status markers, finish metadata and goal provenance. **Import Markdown checklist** accepts pasted Markdown as new tasks, preserving hierarchy and goal association with fresh IDs; pasted tasks do not become a second instance of a plan step.

## Data and recovery

The app checks remote edits every 15 seconds while foregrounded, uploads saved edits after about 900ms and checks immediately when returning to the app. Genuine concurrent local changes retry quietly without being attributed to user edits; drafts, save failures and conflicts retain their protections. Independent additions/edits merge automatically. Genuine conflicts have individual choices, and background refresh keeps selections and scroll stable. Written task/goal/project content uses the shared regular style and headings/actions use semibold, without length or first-line heuristics. There is no sync worker while closed/backgrounded. The verified local production `2.1.16+19` APK is at `../release/todo-sticky.apk` (19.88 MB, original release key); install over the existing production app. All 127 phone tests and static analysis pass.

The phone works offline without an account or Shiprite. `sticky-todo.json` lives in app-private storage. Writes are serialized, written and flushed to a temporary file, then atomically renamed; a previous readable save is retained. A corrupted primary file is preserved before fallback recovery. An unreadable notebook is never silently treated as an empty notebook. Save failures keep edits on screen with a persistent Retry action.

Android system auto-backup is disabled so encrypted key material cannot be accidentally restored without its Keystore keys. Use the explicit export for migration, or the separate account/sync feature. Clearing Android app storage or uninstalling removes local data; export first when using the standalone app.

### Account integration seam

The separate `feature/google-account-sync` branch builds on this app. `StickyStore.syncRecords()` exports desktop-compatible `day:YYYY-MM-DD`, `goals`, and completed `focus:<missionId>` records. `applySyncRecord()` validates incoming records and persists them. `syncMetadata` stores per-account baselines/revisions; it is omitted from user exports. Credentials, device preferences and active focus timers are not sync records. `StickyApp.accountBuilder` adds account UI without making core startup depend on authentication.

## Account and sync in this branch

From the notebook, tap **Sign in** or the Dockit icon and **Account & sync**, connect the deployed HTTPS service, sign in with Google in the system browser, then enable **Sync this notebook**. The app remains usable offline; signing in alone does not upload notes. Tasks, goals and completed focus sessions use the same protocol as desktop, with explicit conflict choices and recovery export. AI keys, Shiprite credentials, device preferences and active timers remain local.

Goal plans and linked tasks require the backend's `goalPlanning:true` / payload-schema-2 capability. If an older service is configured and the notebook contains this metadata, sync pauses with a visible message and preserves local data. The 2026-10-31 client/source delivery does not deploy the backend; deploy `backend/` from the authenticated Google Cloud environment before expecting new goal data to sync.

The service URL can be entered in Settings or prefilled with `--dart-define=SYNC_SERVER_URL=https://YOUR_SERVICE_HOST`. A configured Firebase Web app and Cloud Run backend are required. No `google-services.json` or native Android OAuth registration is needed for this browser handoff. See [account setup and deployment](../docs/account-sync.md).

Current verification and delivery evidence is tracked in [goal planning and mobile drag](../docs/plans/13-goal-planning-and-mobile-drag.md). Live Firebase and physical-device acceptance remain separate from local protocol/widget tests.

## Feature parity and platform boundaries

| Desktop capability | Android implementation |
| --- | --- |
| Daily tasks, arbitrary nested steps, statuses, completion cascade | Implemented, with stable desktop-compatible JSON IDs |
| Date navigation, Today rollover, original-date backlog, promotion | Implemented without daily duplicate copies |
| Reorder roots and steps | Drag root grips; accessible reorder actions and step up/down controls |
| Outcomes, due dates, deadline history, Complete / Revise / Stop | Implemented with explicit draft save/cancel |
| AI breakdown and outcome suggestions | Suggested steps are added directly with Undo, only to the unchanged task; the request survives scrolling and tab switches |
| Day planning, time/machines, preview/apply/discard, unscheduled tasks | Implemented with schema/time/overlap validation and stale-plan checks |
| Delete and plan Undo; recoverable saves | Implemented; Undo does not overwrite later edits |
| Goals and manually reset routines | Implemented |
| Long-term goal plans, selected daily scheduling and goal progress | Android plan editor with manual/AI drafts; actual daily tasks retain goal/step IDs, and desktop storage preserves the metadata |
| Focus controls, restore, route, history and retention | Implemented; the phone uses a native orbital route with pinch/pan rather than the desktop WebGL renderer |
| AI profiles, connection test, album suggestions | Implemented for all HTTP API providers |
| Clipboard and Markdown task interchange | Native clipboard, agent prompt, checklist import and Markdown day export |
| Paper / Frosted / Liquid materials | Phone-adapted static palettes; no perpetual decorative animation |
| Local Codex executable and Shiprite credential-file fallback | Desktop-only; Android cannot run or read the computer’s local processes/files |
| Shiprite companion dispatch/status/session link | Not available remotely: the companion backend explicitly rejects non-local hosts, even when remote bearer authentication succeeds. Android retains Copy agent prompt; see the protocol review below |
| Desktop file watchers and arbitrary knowledge-base directory | App-private atomic storage plus explicit file import/export. Account sync supplies automatic cross-platform transport on its separate branch |
| Tray, always-on-top window, desktop hotkeys, Tauri updater | Desktop-only. Android uses normal application lifecycle, touch/keyboard controls and signed APK/Play distribution |

### Shiprite companion protocol review

Shiprite supports authenticated remote HTTP access, but its **Dockit companion API is deliberately local-only**. At inspected Dear Diane commit [`2581669`](https://github.com/2Mars4096/dear-diane/tree/2581669e8c8e07670db8fede7eb770a245fc6eef), [`src/diane/server/routers/sticky_todo.py`](https://github.com/2Mars4096/dear-diane/blob/2581669e8c8e07670db8fede7eb770a245fc6eef/src/diane/server/routers/sticky_todo.py) attaches `Depends(local_only)` to `/api/sticky-todo`. That guard requires both the request client and URL hostname to be local and rejects a foreign Origin. It applies to project discovery, dispatch, status and stop. A phone request to a real HTTPS server origin fails that guard; the bearer-key check in [`src/diane/remote/access.py`](https://github.com/2Mars4096/dear-diane/blob/2581669e8c8e07670db8fede7eb770a245fc6eef/src/diane/remote/access.py) does not override it.

Dockit's [`src-tauri/src/diane.rs`](../src-tauri/src/diane.rs) likewise targets the fixed computer loopback address `127.0.0.1:45173`. Its companion protocol preserves the selected Shiprite project and execution profile, and retries an immutable request UUID without starting a second run. On Mac, select a task to open [the Shiprite workspace picker](../README.md#standalone-run-in-shiprite-companion-update-required).

Shiprite's generic `/api/v2/agent-runs` endpoints are remotely usable, including by its own mobile client, but substituting them would require a separate project/profile selection and durable retry contract. They do not expose the Dockit companion's saved defaults and request receipts. Matching the companion workflow on Android therefore requires an explicitly supported authenticated remote companion API in Shiprite, including project/default discovery, idempotent dispatch, status/stop and browser session navigation. Adding a URL and bearer field to Dockit alone would not enable that workflow.

This branch preserves **Copy agent prompt** and independent task/AI use. It does not change Shiprite, weaken its local-only guard, deploy a relay, configure credentials or start an agent run. [Protocol findings and remaining work](../docs/plans/7-1-diane-remote-feasibility.md) record this functional gap explicitly.

## Verification

Verified with Flutter 3.47.8 / Dart 3.13.7: analyzer clean, **22 tests passed**, four phone screenshots inspected, and an **ARM64 debug APK built and signature-verified**.

`flutter test` covers local persistence/retry, malformed-import atomicity, nested/status/finish serialization, completion review, source-preserving moves, metadata, Undo, stale AI results, midnight rollover, Focus restore/retention, Markdown interchange, sync exclusions, precise AI errors and plan validation. Widget tests exercise capture/steps/goals at 360 px and enlarged text at 150%.

Optional actual Flutter review captures:

```bash
STICKY_SCREENSHOTS=/tmp/sticky-phone flutter test test/phone_preview_test.dart
```

The optional capture test renders 390×844 Notes, task actions, Goals and active Focus. It loads a local font for human review and does not add golden binaries to the repository. It is skipped in ordinary CI.

Physical-device acceptance remains separate: keyboard/IME, TalkBack, Android file-picker behavior, credential persistence, lifecycle under OS termination, authenticated provider calls and production signing. No API keys or live account were used during automated verification.

### Compact screen copy

The 2.1.15+3 Android build removes repeated introductions, promotional subtitles and permanent instructional footers across Notes, Account, Settings, Goals, Focus, Music and Plan. Controls and current data lead each screen. Upload consent, backup/replacement warnings, conflicts and actionable errors remain visible when relevant. It uses the same release key as +2 and installs as an update.

### Browser return

Android 2.1.15+4 returns to the existing Account screen after Google sign-in. The hosted page completes the handoff directly after account selection; there is no second Connect this account step. If the browser blocks automatic opening, tap **Return to Dockit**. Start a fresh sign-in after updating; older browser tabs do not contain the return flag. The return link carries no tokens and does not enable sync; turn on **Sync this notebook** after sign-in.

### Sync progress and conflict safety

The current local production release is 2.1.15+11 (versionCode 2011), 19.62 MB, signed with the original release key. Account displays stage, count, elapsed and waiting status during sync. Legacy blank checklist entries are preserved. Both conflict versions are saved locally on detection, and a resolution is rejected if the reviewed data changes. The previous release key is retained for in-place updates.


### Workflow improvements in 2.1.15+7

- The Notes toolbar offers Search across dates/tasks/steps and a day/week Progress page. Results open the original task tree. Progress uses task-list dates, separates steps and stopped work, and labels retained focus minutes as planned.
- Plan remembers the work window and machines. Optional time budgets and unavailable periods sit under Adjust task time & breaks. Generated proposals remain reviewable, and applying/replanning preserves manual edits, started work and older untracked suggestions.
- Routines can generate daily, weekday or weekly tasks. Weekly anchors to the weekday configured; the device local calendar governs occurrences. Missed days do not generate a backlog flood. Schedule definitions stay on the device and are included in explicit notebook backups; generated tasks sync normally with compatible desktop IDs. Tasks and occurrence markers save together, including retry after failure.
- Focus controls precede the map; after finishing, Review task opens the original task without completing it. Account status is a compact named icon, cleared back to waiting after local changes.
- Reviewed at 360px with normal and 150% text; task actions, planning and routine controls wrap without overflow. Analysis and all 60 tests pass; synthetic visual captures cover Notes, Search, Progress, Routines, planning and focus review. Live provider/physical-phone acceptance remains separate.


### Production goal-plan delivery — 2026-11-01

The compatible schema-2 backend is live and the original signing key was available for the production build. The historical `../release/todo-sticky.apk` was the normal **Sticky Todo** package, 2.1.15+9 / 2009, 19.62 MB; it updates an existing original-key release in place. The separate Preview APK remains a different app and notebook. Analysis and 86 tests pass; signature/alignment and a dedicated emulator update preserve the previous notebook. [Delivery evidence](../docs/plans/13-goal-planning-and-mobile-drag.md#13-1-production-deployment).


Android +10 aligns the six-dot grip, checkbox and task text with consistent visible gaps while retaining 44px touch targets. Daily and Earlier handles share the same visual; nested steps and expanded controls follow the parent title column. First-line alignment adapts to enlarged text.

Android +11 tightens the phone task row: visible grip inset 14px, title inset 66px and equal 12px optical gaps, shared by Today and Earlier tasks. Nested steps retain a consistent parent-relative indent.


### Project tasks and multi-day plans in +12

- Use **More task actions → Assign to project** to attribute existing daily work without moving it. Explicitly different child-project assignments remain separate.
- **Goals → your goal → Project tasks** retains manual steps, selected-date scheduling and progress. **Linked tasks** opens actual dated work; daily tasks can contain ordinary nested steps.
- **Plan across days** supports a range of up to 90 days, 15–480 project minutes per day and weekdays-only scheduling. AI can reuse unscheduled steps or suggest a breakdown. Existing daily work is supplied as context; it is never automatically moved.
- Tap proposed tasks to edit text/date/minutes; remove unwanted rows, then **Add to daily tasks**. The entire batch must fit the selected dates and project budget and match the current notebook. New steps and daily tasks save atomically; failed-save retry does not apply twice.
- Estimates describe the proposal's project budget, not verified calendar capacity. Existing task deadlines are supplied to the provider; no new deadline is silently added. Live provider quality and physical-device acceptance remain separate from synthetic verification.

The +13 UI clarity pass labels the undated breakdown action **Suggest steps**, puts minute units in the daily project budget selector, and exposes an edit icon on each proposed task. Planning, storage and sync behavior are unchanged.

Android +14 batches unchanged sync acknowledgements, skips idle notebook writes, compares only the affected incoming record and resumes sync after editing. Empty capture focus does not defer sync; actual drafts retain protection. The debounce is 900ms and progress counts changed records, with the existing conflict and pending-write durability rules unchanged.

The current connected shared-backend candidate is `../todo-sticky-latest.apk`, version code2024. It opts existing Android installs into Diane account sync with `DIANE_SHARED_CUTOVER=true`; first launch verifies the original account link before changing sync origin. Standard production builds remain standalone unless explicitly built with that define. The original package and release signer are retained.
