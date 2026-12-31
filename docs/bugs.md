# Bugs And Failed Approaches

## 2026-12-31 — A backup copy of the Mac app was opened

- macOS asked for Documents access for "Dockit-previous.app". It was the 26 December build in `Dockit Install Backups/3.0.0-20261229-161315`, open for seven seconds beside the installed app. What opened it is unknown. Every copy shares the bundle ID `com.todo-sticky.app`, web storage and privacy permissions.
- It rewrote the retired `com.todo-sticky.app/config.json` and `star_focus.json`, which the current app no longer reads. No file in the active notebook changed.
- Store backups as `<name>.app.previous`, never `.app`.

## 2026-12-29 — Notebook relocation

- Moving the notebook path alone changes path-scoped account metadata. Preserve the prior scope for the migrated notebook and use the physical folder for write guards. Saved recovery copies are not unresolved conflicts.
- The former Documents archive returned `TASK_ARCHIVE_CLOUD_ONLY`. It was not the configured notebook. Leave it separate from the verified active notebook.
- The macOS accessibility check timed out. Check the app's authenticated reconciliation receipt as well as local task identity. The update-persistence test fixture also needs the notebook-location helper.

## 2026-12-29 — Shared capture checks

After Flutter text entry the plus button updates on the next frame. Pump before tapping in the widget test. Keep the composing-text guard in the app.

## 2026-12-29 — Page navigation

- The old compact sidebar rule limited Projects to 272 px even after switching to a page. Removed the drawer positioning. Browser tests compare page width and navigation bounds at three sizes.
- A closed app switcher still has aria-modal. Counting closed dialogs as active blocked Escape during Focus. Only open native dialogs and active custom modals should prevent page navigation.

## 2026-12-29 — Daily control alignment

- The former Add label displaced Ideas and Screenshot in languages with longer verbs. Use a fixed-size plus with the translated accessible name. The meeting line now shares control columns instead of using a negative top margin.

## 2026-12-29 — Compact action row

At 340 px the development shortcut pushed Settings to another line. Use the available toolbar width to reduce horizontal spacing. The shell test checks the row height and equal navigation widths.

## 2026-12-29 — Assignment and execution checks

- Browser CI missed Ctrl+Enter after returning from a failed archive search. A delayed animation frame could steal focus after typing began. Restore the opener during the layout commit and verify focus after a frame.

- Hosted Shiprite rejected briefed assignments with HTTP 422. Shiprite #150 validates the brief on Dockit assignments and carries it through recovery. Older hosts still require upgrading. Local dispatch consumes text, parent and steps.
- The native smoke test first compared objects across Node VM realms. Compare serialized results to avoid mismatched prototypes.
- On a 360 px phone, tomorrow's progress header overflowed by 4.9 px. The layout now gives the label flexible space.

## 2026-12-29 — Focus time after resume

- Web and Mac could lose the pause adjustment after reload. Persist both adjusted timer bounds on resume. Cap elapsed time at the timer end and stop counting at pause.
- The default Flutter SDK rejected the cached Objective-C hook (kernel 127 vs 138). Use the Flutter 3.47.8 SDK pinned in Android CI for both Dart and Flutter commands.

## 2026-12-26 — Shiprite panel focus
- Fixed: in the web/Mac Shiprite panel, Open in Shiprite, Stop and Reconnect are disabled while they work. The browser then drops focus to the page, so the panel's own `onKeyDown` never saw Escape. The open panel now listens on the document. Any popup whose buttons disable themselves needs the same.

## 2026-12-23 — Album suggestions forgot what they had suggested
- The exclusion list held 12 albums in memory, so a reload, a fourth batch or leaving the phone's Music screen let old picks return, and any change to the task list threw away the visible batch. The Shiprite plugin sent no exclusions. Fixed with a saved history that feeds both the request and the panel.
- The shared server has no album prompt; its general rule treats request fields as data. The exclusion must be in the client's `curation` text, and the client filter is what guarantees it.

## 2026-12-21 — Reduced motion made every layout change a frame late
- The global reduced-motion rule set `transition-duration: 0.01ms` on every element. `transition-property` defaults to `all`, so that turned every style change, layout included, into a transition that paints one stale frame. Under reduced motion the task list's padding (30 px empty, 6 px with rows) changed a frame after its rows appeared, moving every row 24 px.
- That made `check-materials-and-promotion` flaky (about 1 in 20 runs locally, 1 in 40 on CI): the check measured a grip in that frame, the press landed on the row instead, no drag started and the "drop" did nothing. A real click in that frame would also hit the wrong place.
- Fixed with `transition-duration: 0s` in web and the plugin: existing transitions are still instant, and nothing else becomes one. Do not reintroduce a tiny non-zero duration in a global reduced-motion rule. Nothing waits for CSS `transitionend`; the brief's motion uses WAAPI and checks reduced motion itself.
- Not the cause, ruled out on the way: CPU load and CPU throttling alone, Vite reloads, a second day load, routines, the startup reveal, deferred row selection.

## 2026-12-20 — Phone rows read the task twice
- A task row is one screen-reader item: Flutter merges the grip's `Semantics` (no `container`) and the title text into the row's node. A `label` on the grip ("Reorder {0}") therefore read the name twice, and the grip's `Tooltip` added "Drag to reorder". The grip now adds only its move actions and its tooltip is `excludeFromSemantics`; `test/row_semantics_test.dart` guards it. Do not name the task on a control whose semantics merge into the row.

## 2026-12-20 — Task brief on the phone
- Phone builds before this branch drop every `finish` key they do not know (`FinishPromise.fromJson`) and their sync validator rejects a downloaded day with one. An older installed phone build that edits a task loses its brief, and its sync stops on a day with a brief until it is updated.
- The shared sync hosts (`backend/app.py` and `plugin/backend/src/diane/plugins/todo_sync_protocol.py`) also reject unknown `finish` keys, so uploading a day with `finish.brief` fails there until they accept it. Same lesson as the routine tombstone below.
- The phone validator now accepts unknown `finish` keys and checks only the brief's shape; an unreadable brief is kept verbatim, not dropped.
- Abandoned: disabling Assign until the brief was ready. It changed today's workflow for every task without a brief; the line is now advisory and Assign enables as before.
- Do not show or write a brief on a synced notebook unless the host reports `briefs: true`; an older host answers a day with `finish.brief` with 422. The 422 is not transient, so it surfaces once instead of looping.
- In widget tests, `pumpAndSettle` while a draft's spinner runs keeps pumping until the AI request times out in fake time. Pump single frames while a request is open.

## 2026-12-20 — Meeting follow-ups by project
- One panel-wide "opened by pointer" flag for the project rows restarted the fade-in on every other open project when it switched on (a CSS animation starts when its rule begins to apply). The flag names the one project last toggled by pointer.
- The plugin's `.meeting-commit` used `--wb-bg`, which Shiprite does not set, so the bar fell back to the light note colour in a dark host. It uses `--wb-paper` first.

## 2026-12-12 — Speed and smoothness review
- Flutter holds every single tap for `kDoubleTapTimeout` when a widget sets both `onTap` and `onDoubleTap`; phone task rows felt 300 ms late. Time the second tap by hand instead.
- Do not time that second tap with `SchedulerBinding.currentSystemFrameTimeStamp`: after an idle stretch it is the last frame's time, so a real double tap can look seconds apart. A `Timer(kDoubleTapTimeout)` window is accurate on devices and follows fake time in widget tests.
- `UndoReceipt` re-showed only when its label text changed, so a second "Task completed" had no receipt. It also takes the store's `undoSerial`.
- `View.of(context).viewInsets` does not rebuild a widget when the keyboard opens, and the Scaffold strips the inset from `MediaQuery` in its body. The home screen listens with `didChangeMetrics`.
- Do not unlock the web/Mac screen before a sync pull has reloaded today: an edit to the pre-pull list would overwrite the downloaded day. Unlock after today, not after the whole history scan.
- Wrapping a phone row's action row and steps in `AnimatedSize` threw "RenderAnimatedSize was mutated in its own performLayout" during tree drags and delayed the disclosure's step reveal (8 tests). The disclosure already animates; leave the size alone.
- The meeting browser check counted a refresh that was already in flight when it went offline; it now waits for in-flight refreshes first.
- A closing popup menu hands focus back to the last focused field even if its keyboard was dismissed, so the keyboard reopened over the Goals Undo receipt. Release the field's focus in `onOpened`.
- Meeting skips were device-local, so a skipped suggestion came back on the account's other devices. They are now sent to the host.

## 2026-12-12 — Browser checks
- Fixed: the boot script in `web/index.html` called `showFailure` on every window `error` and unhandled rejection, even after `render-complete`, so a benign "ResizeObserver loop" notice replaced the running notebook. It now ignores that notice and only records errors after start; the failure screen is for a start that did not finish. `check-startup` covers it.
- Playwright's `waitForFunction` does not await a promise-returning predicate: the promise itself is truthy, so the wait passed at once. Poll async page reads with `page.evaluate` instead.
- Vite serves only `web/`; `tests/browser/*.html` pages need `openHarness` (route plus `/@fs`), not `page.goto`.
- An `openrouter` fixture provider sends AI calls to the signed-in shared agent, never to the bridge; fixtures use `openai`.
- Headless Chromium has no WebGL unless launched with `--enable-unsafe-swiftshader`. With it, Focus frames slow the page enough that Playwright's stability checks time out in other checks, so only `check-focus-refinements` asks for it.
- Routine runs of `check-meeting-followups` used to overwrite the tracked images in `docs/reviews/28-notebook-polish`; screenshots now need `MEETING_SCREENSHOTS` or `TODO_TEST_OUTPUT`.

## 2026-12-12 — Release review findings
- Playwright 1.58 does not support Chromium on `ubuntu-latest` (Ubuntu 26.04). Pin browser jobs to `ubuntu-24.04`.
- `--lang=en-US` does not reach headless Chrome on macOS. `tests/helpers/browser-fixture.cjs` now defaults every page to `locale: 'en-US'`.
- The Focus sun was a `PointLight(…, 2.6, 420, 2)`. Since three.js uses physical falloff, intensity 2.6 at a distance of 40 to 200 units is close to zero, so planets were lit by ambient light alone. Use decay 0 for this stylised scene.
- The first translation guard fingerprinted whole files, so any edit marked every review in that file stale (727 after one merge) and failed `npm test` and builds. Reviews now follow the code around each message; whole-file checks are `npm run check:translations:release`.
- A routine tombstone cannot be a new field: the production sync service rejects unknown keys. A stopped routine task in the day record is understood by every installed client.
- Browser checks run Chrome in the system language. On a Chinese Mac, pass `CHROMIUM_ARGS='["--lang=en-US"]'` or they time out waiting for English labels.
- `flutter build ios` rewrites the Xcode project for CocoaPods. Revert `phone/ios/Runner.xcodeproj`, the workspace and `Podfile.lock` afterwards.

## 2026-12-01 — Sideways drags at the left edge
- The drawer's edge swipe (20 dp) took sideways drags from top-level task grips, so neither the grip drag nor the row swipe started. The edge swipe is off; the menu button opens the drawer.
- Android's system back gesture (25–30 dp on the emulator) took a pure sideways start from a top-level grip and left the app. Fixed in 3.0.6: top-level grips start 12 dp in (`backSwipeClearance`), so the grip dots sit at about 25–35 dp; the progress ring moved with them.
- Flutter `DragTarget.onMove` must read the finger from `details.offset` (rows use `pointerDragAnchorStrategy`); a drag object kept on the grip's closure went stale when the tile rebuilt mid-drag and dropped one row too high.
- Browser checks: `check-task-reorder.cjs` loads `/tests/finish-ui.html`, but Vite's root is `web/`, so it gets the app; `check-task-interactions`, `check-workflow-improvements` and `check-materials-and-promotion` fail at the same points on a clean HEAD; `check-step-capture.cjs` failed once in six runs after an IndexedDB reload. None are in `npm test`. (Resolved 2026-12-12 in [plan 30](history/releases-and-upkeep.md#30-browser-checks-in-ci), except the ResizeObserver regression.) Run browser checks with `locale: 'en-US'`; under the Chinese system locale they time out on English labels.
- Pressing and holding a grip showed its tooltip and the long press won the gesture arena, so the drag never started. Fixed in 3.0.7 with `TooltipTriggerMode.manual` on both grips (mouse hover still shows it).

## 2026-12-01 — Phone lag came from whole-notebook work per tap

Each completion or edit ran five full JSON passes plus two canonical sync serializations on the UI isolate, rebuilt the app twice, and expanded tasks rescanned the notebook once per earlier task. Paper grain was re-recorded every animation frame. Web sign-in waited for a network configuration fetch, so offline launches looked signed out. The interface inventory also still listed the retired “Continue with pipedreams” label. [Plan 28](plans/28-notebook-polish-and-local-sign-in.md)

## 2026-11-28 — Phone limits and recovery paths disagreed

The phone loader accepted 20,000-character text and 32 levels while sync accepted 5,000 and 12, and Focus labels had to be single-line. Saves ran even after a failed load, and restore kept baselines so missing days were pushed as deletions. All four are fixed in [plan 27](plans/27-phone-release-polish.md). Remaining cross-client risks: routine tasks can be resurrected by a second device, and Shiprite assignment ids include the task date.

## 2026-11-28 — Ink strike measured its own text layout

The first ink strike laid out a separate `TextPainter`, which wrapped differently from the rendered `Text` at 1.5× scale and drew strokes below the row. It now reads line boxes from the rendered `RenderParagraph`.

## 2026-11-27 — Older branches overlap current client code

The transfer and editor branches diverged before Dockit’s current account routing and localization. Their older trees would reintroduce retired code. The consolidation keeps the current client surfaces and restores the editor’s missing backend adapter and tests. The host regression inspects FastAPI’s effective OpenAPI paths because recent FastAPI versions defer expansion of included routers.

## 2026-11-26 — Local Flutter SDK mismatch

The PATH Flutter executable uses Dart 3.11, while this checkout’s existing package configuration targets Dart 3.13. Tests failed before compilation with language-version/engine API mismatches. Running `/Volumes/data/codex-tmp/pipedreams-flutter-3.47.8/bin/flutter test --no-pub` uses the already-configured SDK and passes; no dependency downgrade is needed.

## 2026-11-26 — Contextual translation and evidence gaps

The deeper pass found Discard translated as output/delete, Account as clothing, pending login as already complete, and backup export warnings that also instructed import. A fragmented task-count sentence leaked translator instructions. Corrected catalogs now preserve exact operation and retention scope. The sign-in browser-cache hash omitted its generated catalog; it now hashes that catalog and HTML too. Source-key parity alone also missed new raw literals, so the guard fingerprints production files independently.

## 2026-11-24 — Work albums read as photo albums

The Chinese music panel used 相册 or 相冊 for a recording. The revised catalogs use 专辑 or 專輯 in headings, actions, loading and errors. The browser regression renders the panel in all three Chinese locales. [Release checks](plans/23-dockit-transfer.md#album-language-and-client-release)

## 2026-11-24 — Repeated work albums

Album retries previously sent the same work context and forgot the albums already shown. Web and Mac also closed the panel on errors and replaced the provider detail with a generic Settings notice. Clients now send recent picks as exclusions, filter repeated or incomplete results, and leave the retry control and previous results available. [Client checks](plans/23-dockit-transfer.md#work-album-recommendations)

## Local Mac build and updater credentials

The normal release wrapper could not unlock the private local signing keychain. For the 2.1.17 local bundle, the existing ad-hoc identity and screenshot helper produced a deep-verified app. The updater additionally requires its private signing key, so this local build disabled updater artifact generation. No updater feed was released.

## Compact keyboard and long drafts

A 360 × 740 notebook with a 1.5× text scale could overflow when the keyboard and a multiline draft shared the screen with the full date controls. While editing, the date row keeps previous and next day and the date picker, and restores the supplementary date line and archive actions when the keyboard closes. The paragraph regression covers this layout.

## Browser approval after process loss

The previous phone build registered its return URL but kept the verifier only in memory. Returning to a restarted app could reopen its signed-out screen after Google approval. A fresh controller now continues the original exchange from an expiring device record. [Account return](plans/23-dockit-transfer.md#browser-sign-in-return)

## Signed-out phone notebook

The app mark was a noninteractive image and the disabled cloud indicator gave signed-out users no route into sign-in. The normal account-enabled entry now tests both the visible sign-in action and drawer routes on 320 px Android and iPhone layouts.

## 2026-11-22 — Archive project width and browser-storage translation

Page-level width checks missed a project selector that overflowed its own filter region by 1,948px at 320px. The regression measures the filter region and checks focus and results after a reset. Catalog parity also missed a German storage sentence that displayed the update heading. A rendered check now confirms the intended storage text. [Evidence](plans/25-interface-element-review.md#archive-filters-and-adjacent-controls)

## 2026-11-21 — Manual step capture

Clicking Add removed the active React button and lost the typing position. The Flutter step action previously accepted a partially composed value. Step entry now follows the top-level composer’s focus and input-method behavior. A Flutter widget test must pump the enabled-state frame after entering text and before tapping Add. XCTest can relocate an installed app’s data container during a UI run. Resolve its current container again before inspecting or restoring a simulator notebook. [Checks](plans/23-dockit-transfer.md#repeated-step-capture)

## 2026-11-21 — Deadline wording and archive row verification

Build 31 rendered causal phrases for French, Spanish and Portuguese task deadlines and imposed day-first ordering in East Asian languages. Build 32 uses deadline terminology and Flutter’s locale-specific month/day skeleton. The first archive check selected the match counter because it shares a class with row metadata. Scoping the observation to the actual task row verified the corrected text. A fresh simulator XCTest build also required the simulator Flutter framework in its build products before Swift plugin compilation. [Evidence](plans/25-interface-element-review.md#build-32-deadline-verification)

## 2026-11-21 — Goal counts, deadline locale and phase names

The local ten-language traversal exposed English Focus phases, English future-date badges and ambiguous or singular goal counts. The corrected standalone and embedded controls use localized phrases and calendar formatting. [Regression evidence](plans/25-interface-element-review.md#goal-reminder-deadline-and-focus-follow-up)

## 2026-11-21 — Distinguishing a rendered locale from a matching accessibility label

Traditional Chinese and Cantonese both expose the globe as 顯示語言. After changing language, verify the locale-specific capture prompt before a force-stop and again after relaunch. Persist review rows externally during Flutter integration tests because the runner can remove the fixture app on exit. Separate animated menu exposure and accessibility-only nodes from visually clipped text. The archived fixture and device evidence preserves the original observations.

## 2026-11-21 — Locale coverage and embedded baseline

A browser ICU build fell back from Cantonese dates to the device's unrelated French locale. Use Hong Kong Chinese when Cantonese date data is unavailable. Keep server discriminators such as the Rust `Ok` receipt and the `failed` load-state enum outside display translation. A first plugin package used the older producer baseline; rebuild from the verified 0.1.19 integration before applying localization. Review machine output for translated product names, leaked translation instructions, unexpected scripts and damaged placeholders. [Verification](plans/24-interface-languages.md)

## 2026-11-21 — Keyboard disclosure still turned

The earlier control displayed the steps immediately but animated its icon for keyboard activation. Test Enter and Space on the actual focused control. Verify both the final angle and zero transition duration on the first rendered update. The separate all-task-interactions browser fixture stopped at the pre-existing mock AI suggestion before reaching the disclosure. The focused `tests/browser/check-disclosure-motion.cjs` runs the real keyboard and touch sequence using the same synthetic notebook.

## 2026-11-21 — Calendar reopened the wrong month

The desktop day picker supplied the selected day without setting its displayed month. Its popover was centered on the date label, which put its right edge outside a 340px window. Open the selected month and position the popup against the complete date navigation row. On phone, include the selected notebook year in the picker range so archived dates can open safely.

## 2026-11-21 — Flutter capture verification

Existing task capture tests tapped Add in the same test frame as typing. Once Add reflected the current text and composition state, those taps targeted the previous disabled control. Pump one frame after text entry before simulating the tap. The host Flutter renderer also needs a CJK-capable test font for a legible multilingual screenshot.

## 2026-11-20 — Local client verification

The child shell cannot bind the Gradle or adb listener sockets. The locally built preview APK, emulator activity and matching source tree provide separate Android evidence. The ordinary Flutter test runner also needs loopback. Running its widget cases with the matching host engine and compiled test assets allowed visual and interaction checks. The iPhone device engine is absent from the Flutter 3.47.8 cache, and CoreSimulator is unavailable. Keep these limits separate from failures in product code. See [client verification](plans/23-dockit-transfer.md).

## 2026-11-20 — Transfer verification environment

The available Flutter 3.41.9 bundles Dart 3.11.5 and cannot resolve the locked Android client. The project requires Flutter 3.47 or newer with Dart 3.13 or newer. This checkout has no iOS runner. The review sandbox also denied loopback server binding and Chromium startup. Production-module tests and an offline DOM fixture covered the web build. [Transfer verification](history/shiprite-and-plugin.md#23-dockit-transfer-naming-review)

## 2026-11-17 — Local signing identity discovery

A self-signed code-signing identity needed user-domain code-signing trust. On this host codesign also needed the dedicated unlocked keychain in the user search list. The login keychain remains first.

## 2026-11-17 — Share accepted, still capture denied

ReplayKit delivered the picker filter, then denied captureScreenshot with TCC Disallow on this Mac. The helper now starts SCStream with the selected filter and takes its first complete BGRA frame.

## 2026-11-17 — Stale Mac capture grants

An enabled Screen Recording row can reference the hash of an older ad-hoc binary. tccd explicitly rejected both older code requirements. Todo previously spawned a screen-grabbing child and the OS attributed that request to Todo. LaunchServices now directs the camera to the resident Flameshot process. Keep ad-hoc signing per user preference and refresh the Flameshot grant after a changed build.

## 2026-11-17 — Screenshot capture verification

A fixed-region Flameshot test on a two-display Mac returned a PNG and recognized text that did not match the sample window. An automated drag aborted or timed out. Per-stage OCR, composer and native build checks passed. A manual drag on the intended display remains open.

## 2026-11-17 — Linking screenshot OCR

Clang’s macOS availability check introduced a compiler-runtime symbol that the Rust final link did not resolve. The Objective-C bridge checks for the language-detection selector at runtime.

## 2026-11-15 — Native packaging environment

Resolved November 16 by installing stable Rust 1.100.0 and setting the default toolchain. The native bundle built and installed. Previously the system rustup shim had no default toolchain. The standalone Vite build and TypeScript checks pass. A native package requires a compatible configured Rust toolchain.

## 2026-11-10 — Integrated standalone verification prerequisites

- The isolated release environment has the plugin's test dependencies but lacks standalone `firebase/app` and a Rust toolchain. The full Node runner reaches review-reliability after 18 passing suites and stops at dependency resolution; targeted preparation, account, workspace and sync-frequency checks pass. Do not treat earlier main's Mac installation/MCP receipts as a new installation or native test of this candidate.

## 2026-11-10 — Edited result dead end and hidden retries

- Hosted Review offered only Accept/Request changes even though both correctly rejected a task whose execution scope changed. The existing review `stop` was not exposed, and its prior host semantics could stop the task itself. UI 0.1.8 exposes **Discard result** with a coordinated host fix that ends only the workflow; accept/revise remain scope- and version-guarded.
- A task or step can change while a feedback draft is open. Use the host's current `review_conflict` to disable Send changes as well as the top-level acceptance/revision controls; preserve the draft until the user discards the result.
- Failed/stopped **Run again** lived only in the more menu. It now occupies the primary action row without duplicate hidden controls, while keeping the previous session available through Open. Closed tasks are not implicitly reopened.
- A saved parent/step edit can leave the root task revision unchanged. Refresh workflow scope validation when the canonical root object is reloaded after a save, rather than depending only on its revision counter; preserve the active feedback form.
- Validation environment: the optional host-contract check first failed because the new host checkout had no frontend dependencies. It passes after restoring the host's pinned dependencies. A visual browser attempt could not connect: local Browser extension unavailable, cloud browser `ERR_CONNECTION_REFUSED` for the local fixture. Automated module rendering does not replace that visual check.

## 2026-11-11 — Empty band above setup heading
The close button was a standalone flex-column child, consuming an entire row above the heading. Setup and result states now use one shared flex header; avoid separate close-only bands in compact panels.

## 2026-11-11 — Finished Diane task looked unstarted
Earlier-task rows decorate IDs with the source date. Handoff lookup used that display ID, missing intact receipts keyed by the stored ID. The reported task had ready receipts; no data was lost. Normalize lookup, retain original request identity, prefer same-date receipt, and use cross-date recovery only for a unique match within the same folder.

## 2026-11-10 — Setup panel clipped below the window
Placement assumed a300px panel despite workspace paths, textarea and errors making it taller. Measure the real panel, flip above where needed, clamp to the visual viewport and observe content changes. Scroll excess content without shrinking controls.

## 2026-11-10 — MCP verification and existing write boundary
- Reusing the desktop target cache from an isolated worktree failed because generated Tauri permission files were missing. Verify with `/private/tmp/sticky-task-mcp-target` and the existing isolated Rust toolchain instead.
- Native task mutations check revisions but do not lock across processes. MCP serializes one connection only; pause desktop edits and serialize external writers. Shared locking across every desktop/cloud/CLI writer remains follow-up work, not a claimed guarantee of this adapter.

## 2026-11-10 — Mac return succeeded, token exchange failed
The macOS Open Sticky Todo prompt and token-free return URI work. Shared auth/exchange returned500 because Firebase initialization happened only during browser identity verification, which can run on another Cloud Run instance. Diane now initializes under a shared process lock before minting;27 tests pass and revision00021-gup is live. Reinstalling alone does not repair backend exchange; begin a new sign-in after the fix.

## 2026-11-10 — Standalone handoff availability
- The workspace popover trigger was enabled when the local project request failed. Track connection separately from project count, grey new dispatch when unavailable, and keep prior session details readable.
- Browser capture regression initially used Enter, which now inserts a paragraph; use the actual Add action. Browser verification passes with the current input contract.

## 2026-11-10 — Local package toolchain
- Default Rust shim and the OS-account toolchain had no configured default. Use the documented isolated RUSTUP_HOME=/private/tmp/sticky-rustup and RUSTUP_TOOLCHAIN=1.99.1-aarch64-apple-darwin; do not modify global defaults.

## 2026-11-10 — Phone-only build staging omits shared test fixture

A temporary phone-only copy cannot run sync_merge_test.dart without the repository's sibling tests/fixtures/sync-merge.json. The started suite reported122 passed, one skip and that fixture-load error; no rerun per user's minimal-test request. Release compilation and original-key artifact verification remain independent and passed.


## 2026-11-10 — Cleanup verification
- Android workflow filters still watched mobile/** after canonical source moved to phone/, so actual phone edits could miss CI. Filters, working directory and upload paths now use phone/.
- Team-leader external CLI audits could not connect from the sandbox; escalation was rejected for repository transmission without explicit payload/destination authorization. Local inventory and verification continued.
- Local checks require `RUSTUP_HOME=/private/tmp/sticky-rustup` for the installed Rust toolchain and writable `XDG_CONFIG_HOME` for Flutter. Flutter tests need localhost socket permission; the restricted sandbox rejects binding 127.0.0.1 before tests load.

## 2026-11-10 — Capability comma entry
- Plugin machine capabilities parsed split/trim/filter during every input event, immediately dropping the comma and preventing a second item. Keep a raw capabilitiesText draft; normalize only in the save payload, excluding the draft field. Failed saves retain raw input.

## 2026-11-10 — Hidden handoff entry
- Current standalone TaskItem had stopped rendering DianeAction while provider/settings remained. Restore its selected-task icon and exercise the actual reachable browser path; testing the detached component alone missed this regression.
- Path-prefix matching must not choose todo-sticky from a different folder named todo-sticky-copy. Strip path tokens from name matching and require an explicit path boundary.

## 2026-11-10 — Moved web entry and shared cutover
- Fixed: resolving the root index.html compatibility symlink caused Vite to emit dist/web/index.html, leaving Tauri without its entry page. Vite now roots at web/ and writes root dist/.
- Limitation: standalone React browser local-note APIs still require Tauri. Shared sign-in/transport support does not constitute a complete independent browser client.
- Build environment: the host Diane venv has no pip; build product wheels with uv build. A local Mac app build initially requested a public updater signature; staging uses createUpdaterArtifacts=false, keeping updater release credentials out of the build.


## 2026-11-10: Hosted plugin source and execution-state gaps

- The public repository lacked the `plugin/` source referenced by Diane's pinned release metadata, and its producer commits were unavailable. Recover from the exact shipped UI 0.1.6 archive and backend 0.1.4 wheel, retain hashes in `plugin/RECOVERY.json`, and keep the first recovery separate from subsequent edits. Do not attribute this source to the unrelated public main snapshot.
- A task-record revision in the hosted handoff key remounted the review form, discarding its draft. Key by account/task instead; flush and gate mutations until the canonical record is saved, without remounting the form. Show Retry even when an older record remains visible after save failure.
- The prior shared host control navigated immediately after Run and did not expose returned prior attempts. Product controls now separate Run from Open and validate the host's bounded inline history. The host's active-workflow pointer still prevents a complete past-workflow archive; do not substitute a local cache for a durable history API.
- Accepting whichever result happens to be newest can act on content the user has not reviewed. Pin the displayed result version and block acceptance/revision after a newer result arrives until Review latest is chosen. No code merge is inferred from result acceptance.

## 2026-11-08: Conditional text emphasis and confusing recovery snapshots

- `::first-line` made bold words depend on window width, while a 160-character task classifier and separate phone rule changed emphasis by content length. Remove those rules and use shared content/heading roles.
- Project descriptions were promoted to large bold headings or split using inferred-title length. Show the full field as regular content under a stable page heading instead.
- Partial Flutter list-tile styles bypassed resolved font-family defaults in real-font previews. Reuse resolved body/emphasis styles in the shared theme rather than introducing per-row font fixes.
- Historical Mac/Cloud copies looked like active conflicts. Name them Recovery backups, label both versions as before sync, explain that no action is needed in that read-only view and remove unreachable bulk-choice controls.

## 2026-11-08: False sync edit warning and native footer bezel

- Reproduced the user's November 7 warning read-only: canonical history has no date section, while date-specific extraction invented an empty day. The sync hook interpreted `null` versus an empty payload as an edit. Canonical date reads now omit absent sections and select only the first duplicate heading, matching history; default agent/CLI empty-date behavior remains.
- Genuine concurrent changes can come from routines, file updates or another app operation, so neither client attributes them to user editing. Defer without replacement, retry once promptly and fall back to periodic checks if changes continue. Native stale-write rejection remains protected and gets the same neutral retry on Mac.
- Goals inherited custom 4px corners while retaining native macOS appearance, producing a second bezel. Footer buttons now explicitly use `appearance: none` and `-webkit-appearance: none`. WebKit/Chrome compact screenshots and keyboard focus were checked. WebKit's default Tab navigation can skip buttons; use actual keyboard interaction on the focused control to verify its focus-visible outline.

## 2026-11-08: Coarse conflicts and flashing review

- Whole-record reconciliation marked independent additions to the same Goals/steps list as a conflict. Use acknowledged-ancestor, ID-aware field/collection merges; preserve originals and validate before durable local apply and revision-guarded upload.
- Whole-record choices could discard unrelated items. Individual choices now recompute a combined result retaining independent edits from both sides. Deletion/edit and ordering disagreements remain explicit; no-ancestor absence cannot establish deletion.
- Every background check mounted progress and disabled review radios. Focus leaving those radios could schedule another sync because only non-acknowledged content was checked. Restrict blur retries to text editors, suppress background progress/overlays and keep stable issue/recovery keys. Background checks retain choices and scroll; changed issues alone invalidate selections.
- A successful compiled default URL was not persisted, so a public build without that default could disconnect an existing local account. Persist the selected service and recover only a unique enabled owner/folder-bound origin.
- Flutter release archives returned 404 despite a valid official tag. CI now falls back to the exact verified official Git commit and bootstraps its matching engine, without changing dependencies or requirements.
- A failed upload after individual choices must not ask the same questions again. Resume a persisted upload intent only when local bytes and expected cloud revision still match; otherwise reconcile again. Phone list choices keep their state while offscreen, and tests pump layout after ensureVisible before actual taps.

## 2026-11-07: Automatic sync gaps and phone verification tooling

- Flutter fake-clock transport callbacks must use `expectSync`: guarded `expect` can throw while `tester.pump` is advancing a scheduled sync, and that error is correctly caught as a transport failure. The new foreground test exposed this harness error after restoring the SDK; retain explicit controller-error assertions so caught test failures cannot masquerade as scheduling failures.
- Mac's periodic/focus/online wrapper rejected any focused input, contradicting the inner nonempty-draft guard. An empty capture could suppress remote checks indefinitely. Use the draft guard consistently and handle visibility return.
- Mac blocked all sync during active Focus because incoming focus-history application rejects an active timer. Defer only incoming focus records and resume after Focus; keep tasks/goals syncing independently.
- Both clients waited up to 60 seconds for remote changes and automatic failure retries. Poll every 15 seconds in the foreground; retain draft/save/conflict protections.
- Phone test execution is currently blocked by tooling: `/opt/homebrew/bin/flutter` resolves to the SDK with Dart 3.11.5, below the notebook's Dart 3.13 minimum. `phone/.dart_tool/package_config.json` and `android/local.properties` reference missing `/private/tmp/sticky-flutter-3.47.8`. Attempts to retrieve the pinned official archive/manifest returned HTTP 404. Restore a compatible SDK before claiming Android test/build acceptance; do not lower project requirements to bypass this.
  - Resolved for this delivery: restore official Flutter Git tag `3.47.8` into `/private/tmp/sticky-flutter-3.47.8`, then bootstrap its engine/Dart components with `bin/flutter --version`. It supplies Dart 3.13.7; use its explicit binary instead of the older PATH SDK. All 102 phone tests and analysis pass without changing requirements or the lockfile.

## 2026-11-02: Project editing friction

- Unscheduled steps had Save without Cancel, and Escape bubbled into leaving the page. Unified inline editors now cancel locally and restore focus.
- Description edits previously used the latest goal as the save base, allowing an old draft to overwrite a concurrent update. Capture the original goal/task and reject changed versions; refreshing after cancellation exposes the latest contents.
- Scheduled revision required a detour with no direct return. Inline text/work-date edits now preserve the actual task identity/status/deadline, and full daily-task review has a contextual Project return button. Destination is saved before source removal on date moves.

## 2026-11-02: Mac project visibility and workflow review

- Mac preserved phone-created GoalItem.plan but exposed only the goal list, so descriptions/steps had no matching project editor. Long-term titles now open the shared text and plan with no data migration or recreation.
- A completed partial-save retry initially stayed in proposal mode. It now returns to the step list and clears stale selection. Tests cover one written date plus a failed next date, retry and no duplication.
- New project progress must not display global focus totals as if they belong to the selected project. Project filters omit those totals and label plan completion as all-date progress.
- Existing hook test harnesses enumerated allowed imports; register the new project helper through the real TypeScript loader rather than bypassing its behavior.

## 2026-11-01: Redundant sync work and delayed editing resume

- Every equal Android record wrote a full notebook snapshot and desktop persisted full metadata per equal record. Batch those baseline acknowledgements and skip unchanged metadata; retain durable per-transfer pending IDs and successful writes.
- Desktop downloads rescanned all task files and reloaded visible/history state for each date. Read only the target date for stale checks and reload once after the local batch, including a partially successful batch.
- Focus alone blocked Android sync even with an empty capture field; finishing a draft could wait until the next minute poll. Check nonempty drafts and listen for focus completion. Empty capture stays usable; incoming edits still guard active drafts.
- The desktop sync-progress VM lacked URLSearchParams, causing its upload-start promise to remain unresolved while Node could exit cleanly. Supply the real global and race upload start against early sync completion; never infer verification from exit code alone without completion evidence.

## 2026-11-01: Over-wide phone grip slot

- Equal optical gaps alone did not meet the user's compactness requirement: a right-aligned grip inside 44px plus a 12px outer inset wasted 44px before the visible dots. Narrow the shared slot to 24px, eliminate the outer inset on handled roots and tighten checkbox/text spacing. Verify overall left offset as well as gap equality.

## 2026-11-01: Uneven task control spacing

- Phone grips used a centered narrow glyph in a 44px target, followed by a larger checkbox and text with no inset; visible gaps differed despite equal target widths. Daily and Earlier now share the same painted grip geometry, explicit checkbox size and text inset.
- Desktop paragraph titles became block elements while retaining negative margins/inline padding. Remove those decorative offsets and keep handle/checkbox flex slots fixed; verify equal visible edges at compact/default/wide widths.

## 2026-10-31: Goal identity, moves and sync upgrades

- A title-only parent/history match could combine steps belonging to different goals. Linked work now matches goal identity, with plan-step identity checked for title-based history; a partial child move cannot falsely finish the original plan step.
- A moved subtree could collide with an existing descendant ID at its destination. Check all subtree IDs before mutation, preserving both dates on rejection.
- Historical goal IDs may contain characters that task-link validation rejects. Scheduling now validates the goal ID before creating or saving work, preventing an unreadable notebook after reload.
- A legacy sync baseline lacks goal fields even when the same server revision contains them. Upgrading without repairing that baseline would treat hidden metadata as a deletion. Restore only fields absent from both the baseline and matching local item, preserving local edits, explicit known-field removals and newer-revision conflict handling.
- The currently deployed service does not advertise goal-plan payloads. The new client blocks sync of goal-bearing notebooks rather than allowing rejected/stripped metadata. Backend source is ready, but deployment requires the existing authenticated Google Cloud environment.
- The existing production APK's signing key is unavailable on this build host. The preview uses its own application ID/label and cannot replace the production notebook. Keep the original keystore for the later in-place update; do not weaken the normal release-signing guard.
- Fixed goal-header and proposal-footer rows overflowed with enlarged, wide text. Responsive wrapping preserves the single-row layout when it fits and keeps controls usable at narrow widths. Run ordinary-font widget tests as well as real-font screenshot checks; screenshot-only font metrics missed this case.

## 2026-10-31: Paragraph text and phone keyboard layout

- Desktop Markdown wrote raw newlines, losing continuation prose and interpreting embedded date headings/checklists as structure. Android export flattened newlines. Both codecs now preserve the full string in escaped text metadata; nested round-trip tests cover prose that resembles Markdown structure.
- Task sync validators rejected newlines even though JSON storage supports them. All clients and the backend now accept multiline task text while retaining existing size/type/tree limits.
- A six-line phone composer overflowed by 35px at 360×740, 150% text and a 300px keyboard inset. Reduce the visible composer to three lines while the keyboard is open; longer text remains internally scrollable.
- Local app-only Tauri build generated the bundle but failed the unused updater-signature step. Set `bundle.createUpdaterArtifacts=false` for local reinstall builds; do not infer app-bundle failure from missing public updater keys.


## 2026-10-30: Goals ignored the selected material

- The note material styled the shell while both the base Goals sidebar and the higher-specificity compact override painted a fixed yellow-paper gradient. Update both declarations to consume the shared material surface, preserving Paper fallbacks. The material browser suite now opens Goals and checks/screenshots all three materials at 340/460/1000px.

## 2026-10-30: Cross-platform workflow review and delivery

- Android's earlier replanning policy would remove edited desktop-generated steps after sync. Both clients now use the same UTF-16 original-text fingerprint and preserve legacy/edited/started work; Unicode identity and replanning tests cover compatibility.
- Desktop routine lookup previously inherited Object prototype entries for unusual goal IDs. Use null-prototype dictionaries through reading, editing and persistence; an inherited `constructor`/`__proto__` cannot be mistaken for a schedule.
- The phone routines header squeezed its device-scope text beside Reset at enlarged text, causing vertical overflow. Use wrapping controls and show Reset only for completed manual routines. Plan Apply/Discard also wraps rather than overflowing horizontally.
- A tall phone Focus map pushed completion controls below the first viewport, and completion could leave Review task above the current scroll position. Place controls before the graphic and return to the top after completion.
- Flutter ListView tests must scroll to lazily built controls rather than call ensureVisible on a nonexistent widget. Keep real hit-testing and enlarged-text coverage; do not silence missed taps or overflow errors.

## 2026-10-30: Workflow review findings

- Replanning classified all unfinished `plan_` IDs as disposable, including manually edited steps. New generated IDs retain an original-text fingerprint; replace only matching untouched todo suggestions. Preserve legacy generated IDs because their original content cannot be reconstructed reliably.
- New footer spacing initially lost to the later shell stylesheet, leaving Settings alone on a second row at 340px. Use a scoped compact selector with sufficient specificity; final production geometry is verified, including enlarged text.
- Expanded planning inputs could leave a successful proposal below the viewport. Collapse optional adjustments after valid generation and focus/scroll the result heading, preserving explicit Apply/Discard.
- The default Cargo shim attempted rustup setup in protected global storage. Run the existing `/private/tmp/todo-sync-rustup` compiler directly with explicit RUSTC/RUSTDOC and the offline cache. Native tests pass without modifying the user's toolchain.

## 2026-10-30: Phone reorder verification

- Avoid zero-height completed rows in the reorder sliver: use visible rows and map their positions to the full stored list. Continuous touch-drag regression covers hidden completed tasks without changing their status.
- On this host the default Flutter is older than the phone SDK constraint. Use `/private/tmp/sticky-flutter-3.47.8`; screenshot tests load Arial on macOS to avoid test-font blocks.

## 2026-10-24: Android CI setup failure

- GitHub CI stopped before Flutter because `android-actions/setup-android@v3` defaults to `tools platform-tools`; Android no longer serves `tools`. Override its space-separated `packages` input with platform-tools, platforms 35/36 and build-tools 36.0.0. Platform 35 is needed by a native dependency alongside the app's platform 36. The official [v3 input schema](https://github.com/android-actions/setup-android/blob/v3/action.yml) and [parser](https://github.com/android-actions/setup-android/blob/v3/src/main.ts) were inspected. This corrects SDK bootstrap only; a subsequent GitHub run verifies hosted execution.

## 2026-10-24: Remote Diane companion protocol boundary

- Dear Diane has bearer-authenticated remote APIs, but `src/diane/server/routers/sticky_todo.py` at revision `2581669` applies `Depends(local_only)` to every companion route. Non-local client/URL hosts receive 403 independently of bearer validity. A phone URL/token setting or relay deployment does not by itself make this protocol remotely supported.
- Generic `/api/v2/agent-runs` calls require separate project/execution inputs and do not expose the companion's saved defaults and immutable request receipts. Do not silently substitute that workflow or weaken the access guard. Android retains Copy agent prompt; [7-1](history/phone.md#7-1-dear-diane-remote-companion-feasibility) records the required remote companion work. The simplified desktop task row currently omits dispatch controls as documented in the desktop README.

## 2026-10-24: Android build and phone validation

- The build host provided a Java runtime without `javac`; use a full isolated JDK 17. Its default trust store lacked the host network issuer, so builds use the system Java certificate store with TLS verification enabled. The JNI dependency also requires Android platform 35 alongside app platform 36.
- Phone widget verification exposed a Solar Route label overflow at 150% text. The label now expands/wraps within its row. Optional screenshot capture must load Material Icons and run image/file operations on the real async loop; otherwise icons render as boxes or capture waits indefinitely.
- An incremental Android debug build emitted nonfatal `llvm-strip` warnings for temporary native-library files. The resulting APK built successfully, its v2 signature verified, and the packaged ARM64 Flutter library has valid ELF program/section headers. Physical execution remains part of device acceptance.
- A restored Focus duration could be valid in stored state (1–240 minutes) but outside the phone slider (5–120). The control now uses the same 1–240 range, with a widget regression covering a restored 240-minute preference.
- Android platform-specific acceptance (SAF picker, Keystore, lifecycle, IME/TalkBack and live provider access) still requires a physical device.

- 2026-10-24: Plan hid every native `Err(String)` behind the generic “Check AI assistance in Settings” message. Native string errors now reach the dialog. Test connection uses the edited form while planning loads saved settings; successful unsaved tests now explicitly say Save. Final response text can follow reasoning blocks; adapters now collect answer text instead of reading only block zero. Empty/truncated/invalid JSON responses remain errors, never task mutations. The installed provider's exact failure remains unverified without its live response.

- 2026-10-24: Carry-forward built source cleanup from its pre-request task list. A task captured while `push_task` was pending remained visible but disappeared from the saved date. Source cleanup now uses current state after destination success; edits to the moved task retain both versions with an explanation, and partial cleanup failure keeps Retry save.
- 2026-10-24: Corrupt goals fell back to an empty state and were overwritten by the mount effect. Preserve the exact original value in a separate recovery key before replacement; if that write or the initial read fails, do not overwrite the original.
- 2026-10-24: Async native file-listener registration could complete after React effect cleanup and keep stale date handlers alive. Dispose late registrations and guard callbacks.
- 2026-10-24: An unfinished moved step could be merged under a completed/stopped parent without reopening it or clearing outcome review. Match manual step insertion while leaving duplicate and completed-step inserts unchanged.
- 2026-10-24: Chromium blurs a focused button when it becomes disabled. The Suggest outcome button therefore closed its enclosing blur-committing editor as the request started. Keep it focusable with `aria-disabled` and the existing in-flight guard; the original browser suite reproduced this on the base UI too.

- 2026-10-23: Earlier-task dragging was constrained to the original source date, preventing promotion into Today. Explicit root promotion now preserves full task metadata and saves the destination before archive removal. A cross-file partial failure can leave both copies until Retry; the latest snapshot stays in memory. Step move labels retain their existing destination when the parent gains Move to today.

- 2026-10-21: GitHub CLI status/cancellation hit the anonymous API rate limit during releases; optional custom-note edits still return HTTP 401. Public workflow HTML, release asset listings, downloads and signature verification remain usable. Verify older releases with the validator/package.json from their tag, because the validator intentionally compares against its local package version.

- 2026-10-21: Full Chrome video capture on this Mac clipped the 720px viewport at 634px and padded the footer grey, despite correct page screenshots. Use Playwright headless Chromium for README recordings and inspect exported video frames, not screenshots alone. Close Goals explicitly before opening Settings; Escape inside its composer cancels the input first.

- 2026-10-21: Native Ready revealed the WebView before React replaced the separate startup surface, allowing a different layout to flash on launch. Use a one-shot frontend-ready signal after commit/paint, plus a bounded native fallback so the prior invisible-window failure cannot recur.

## 2026-10-21: UI Refinement Worktree

- Selecting a task could start an outcome request and ordinary Tab navigation could accept it. Suggestions now require explicit intent inside the editor; cancellation and unchanged Revise retain review readiness. Date changes are staged before committing history.
- Compact idle rails consumed 92px, and fixed footer controls could overlap. Named compact Goals/Focus entries restore task width; the footer wraps and wide provider controls remain bounded. Enlarged date text wraps instead of truncating.
- Failed task writes were console-only and could lose their pending retry. The latest snapshot remains in memory with persistent Retry, and failed saves block reload/navigation. A newer queued snapshot can run after an older write fails.
- Mutating the archived template after deletion broke original-position Undo around hidden completed rows. Keep the original template and track saved content separately. Restoring an unfinished step under a newly closed parent must reopen that parent; reversing a plan must preserve work completed/edited since application.
- Outcome/action layout changes on pointerdown/blur could move Earlier tasks, Show steps or another click target before pointerup. Defer selection/editor layout settling until the pointer click completes; keyboard focus behavior stays immediate.
- Three.js already declares `cameraPosition` in ShaderMaterial programs. Duplicate declarations caused compile errors; the cloud-shadow fragment also needed its `modelMatrix` declaration. Construction, shader and context failures now use SVG fallback with recoverable session controls. Live-route geometry preallocates its buffer instead of changing GPU attribute size.
- Plan output previously applied immediately with default assumptions. Validate selected date/time/task/machine context, preview it, reject stale responses and replace only unfinished generated blocks for that date. Undo remains scoped to a loaded snapshot and is cleared on successful refresh or moving work.
- A late AI breakdown could reopen a task after Complete/Stop or append work based on an obsolete title/outcome. Capture the target fingerprint and loaded date, rejecting changed/closed targets while allowing unrelated edits. Apply, Undo and arriving breakdowns also reject mutations while the selected-day file read is pending, preventing a refresh from replacing newly written work.
- Browser geometry checks must wait for layout transitions to settle after viewport/text changes. Tests use real production assets and synthetic bridge data; forced WebGL faults verify the fallback, not native GPU compatibility.
- This Linux review environment has no Cargo/Rust compiler or installed desktop app. The new native planning-window test is source-only here. Native build/tests, physical IME, platform drag/resize and installed WebView/GPU acceptance remain pending; no real-person study was conducted.

- 2026-10-21: After v2.1.11 publication, GitHub CLI requests began returning HTTP 401, including with environment tokens removed. Public API/download endpoints remain usable for verification; the optional custom release-note edit was not applied, so generated notes remain. Git transport uses SSH independently.

- 2026-10-21: Standalone Python HTTPS verification lacked the local issuer certificate. Use the system HTTPS client with normal certificate validation; do not disable TLS verification. The OpenRouter model check succeeds through system curl.

## 2026-10-21: Review Build Toolchain

- `git worktree move` cannot cross from `/private/tmp` to the project volume. Keep the build checkout detached and create a fresh durable worktree at the same feature commit.
- The prior temporary Rust toolchain had been cleaned up. Restore an isolated toolchain and use its direct bin path; the account Cargo cache contains the required crates. Do not change the user’s default toolchain.
- Rust 1.99.1 minimal toolchain emitted nonfatal `rust-objcopy` debug-stripping warnings about a missing LLVM library; optimized app build and strict deep signature verification succeeded.
- Browser verification uses isolated fixture data; it does not establish installed macOS drag acceptance.

## 2026-10-21: Star Focus Type Checking And Lighting

- Fixed missing light-angle argument that could generate invalid atmosphere coordinates, optional-ring closure narrowing, ES2020-incompatible array indexing, and retention-limit normalization.
- Added matching Three.js type declarations and nullable texture guards. Full `tsc --noEmit` now passes; older type-check entries below describe historical failures.
- Native task dragging remains an acceptance boundary, not a newly reproduced failure; existing pointer capture implementation is retained.

## 2026-10-12: Rollover Loading Regression In 2.1.9

- The first rollover implementation awaited the full archive before displaying Today and rendered every unfinished root at once. Repeated historical date sections across weekly files inflated the user's list to 10,264 roots and created duplicate UI IDs.
- Read-only measurements: 54 files, approximately 1.7 MB; raw scan under one second but 4,400 sections across only 130 dates. Calendar source-file ownership reduces the carried list to 297 roots.
- Fix: background history with independent timeout/retry, canonical source selection, and 40-root rendering batches. Initial small browser fixtures missed this; large/delayed/stalled fixtures now cover the regression.

## 2026-10-12: Completion And Cumulative Daily Work

- Parent completion previously changed only its own checkbox; it now recursively completes editable steps. Adding/reopening unfinished steps changes a completed parent to partial.
- Date loading previously discarded debounced saves. Reload/date navigation now drains pending writes and rejects stale load responses.
- Missing or cloud-only archive files must not hide all readable backlog tasks. Today opts into partial native range extraction and shows a retry notice; ordinary agent extraction remains strict.

## 2026-10-11: Optional Integration Failure Containment

- Merge verification initially used a Cargo cache without `dotenvy`. The existing app-account cache contains it; native tests use that cache with the isolated Rust toolchain. Both native commands and independent CSS additions are retained when resolving the credential-fallback/handoff conflicts.

- Fixed unchecked Diane payloads reaching project/artifact rendering and potentially taking down task controls. Validate protocol data and persisted receipts before using them.
- Fixed failed polling overwriting unreadable saved links with an empty receipt store. Stop integration polling after parse failure and leave original bytes intact for recovery.

## 2026-10-10: Diane Integration Validation

- 2026-10-10: Discarded Keychain-sharing prototype before applying it to this repository at user request; no existing credentials migrated. Native test compilation initially used an unimported `json!` macro; qualify `serde_json::json!`. Use isolated `/private/tmp/sticky-todo-rustup` toolchain because the default Rust environment is unconfigured.

- Diane currently keeps project/profile selections in renderer storage. Calling its raw run endpoint would bypass those defaults; the companion bridge publishes the existing composer payload instead.
- Worktree dependency symlinks initially sent Vite/TypeScript caches into the source checkout. Use a worktree-local node_modules directory with dependency links and local caches. Diane requires Node 22 here.
- Playwright CLI was unavailable offline; the installed Python Playwright package provided isolated Chrome checks.
- Default cargo lacked a selected toolchain; validation used the existing `/private/tmp/sticky-todo-rustup` toolchain.
- Installed desktop round-trip and authenticated model acceptance remain pending. No existing app was restarted.

## 2026-10-05: Existing Full TypeScript Check Failures

- `npx tsc --noEmit` reports errors in `StarFocusOrbitalMap.tsx`, `StarFocusOrbitalMap3D.tsx`, and `useStarFocus.ts`: optional ring narrowing, ES2020 array `.at`, an argument-count mismatch, missing Three.js types and dependent typing errors, and retention-cap typing.
- These modules are unchanged by the inline task-entry update. The frontend Vite build succeeds; full type checking remains unresolved.

## Active Issues

- 2026-10-05: User reports installed task reorder handles do not work despite earlier browser checks. Source now uses captured pointer gestures instead of HTML drag-and-drop and explicitly focuses handles. Browser pointer/keyboard/persistence checks pass; the exact native cause and rebuilt desktop behavior remain unverified.

- 2026-08-16: The prior default-store `2026-03-09/index.md` remains a 2,648-byte `SF_DATALESS` placeholder. Resetting its request and restarting Dropbox under the correct account profile did not materialize it because the File Provider fetch job stayed detached from its invalidated extension service; the oldest local Time Machine snapshot contains the same placeholder. Recover through a signed-in Dropbox web session or another remote copy before merging this week.
- 2026-08-16: Dropbox/File Provider can report a Markdown archive as downloading indefinitely while it remains `SF_DATALESS`. The app now fails fast with a recoverable cloud-only state, but Dropbox or Finder must still materialize the remote contents before previous tasks can be read.
- 2026-08-16: The installed app could reach WebKit's completed paint state while presenting a blank white native surface. Its task archive was a zero-block `dataless` File Provider placeholder, and synchronous task loading blocked Tauri's UI thread while the provider tried to materialize it. Startup reads now run on the blocking worker pool; the unsupported transparent-window configuration was also replaced with an explicit opaque background, and a boot fallback keeps future failures visible.
- 2026-08-10: `npm install` reports five dependency advisories (`1` low, `4` high). This clipboard slice does not run `npm audit fix` because automatic dependency rewrites are outside its scope; audit and upgrade the affected dependency chains separately.
- 2026-08-10: Repository-wide `tsc --noEmit` reports pre-existing type errors in the Star Focus orbital renderers and archive-limit typing even though the documented Vite frontend build succeeds. Use focused type checks for unrelated slices until those errors are resolved.

## Resolved Issues

- 2026-10-05: Manual step capture showed only a plus icon until clicked, leaving the expected input area blank. The labeled, bordered field is now always visible on editable parents. Tray shortcuts were undiscoverable; menu labels now expose the toggle binding and Quit accelerator.

- 2026-10-03: Task editing was limited to the rendered title and a text-sized input. The content cell now handles blank-space clicks and the editor fills the space before the action group.

- 2026-09-23: An idle window could keep labeling yesterday as Today because `isToday` was only evaluated during incidental renders. The calendar now updates a local-date state on a midnight/minute timer and focus/visibility/page restoration; regression coverage verifies the selected date stays intact and Go to today targets the current date.

## Failed Approaches

- 2026-10-05: GitHub draft release asset URLs use a temporary `untagged-*` path even when `tagName` is correct. Comparing those URLs to final manifest URLs blocked 2.1.1 publication after all builds passed. Validate draft uploaded asset names against canonical final URLs, then compare actual URLs after publication. Regression coverage accepts draft URLs and rejects incorrect published URLs or renamed assets.

- 2026-10-03: GitHub changed spaces in uploaded release asset names to dots, so locally encoded manifest URLs returned 404. Normalize asset names before copying and generating URLs, then compare every updater URL against GitHub’s uploaded asset list before publication. Limit release files to installers and signatures; generic tarball matching also captured Debian package internals.

- 2026-10-03: The first universal Mac release compiled the GUI but bundling could not find `target/universal-apple-darwin/release/sticky-todo-api`. Build the companion CLI for both Mac targets and combine it with `lipo` before Tauri packages the app. Linux and Windows builds passed.

- 2026-10-03: Adding the newest updater packages pulled the JavaScript core API to 2.12 while native Tauri remained 2.10, causing bundling to reject the mismatch. Keep the root API at `~2.10.1` and native updater/process at `~2.12.0` / `~2.3.1` to avoid an unrelated runtime upgrade.
- 2026-10-03: GitHub CLI in the isolated shell could not locate the refreshed credential through its default keychain. Use the explicit login keychain and decode the standard go-keyring prefix into a subprocess environment; never print or persist the token. The authenticated API then succeeds.

- 2026-10-03: Native verification of the album prompt revision could not start: rustup has no default Cargo toolchain in the current environment. Resolved for reinstall by installing stable Rust under `/private/tmp/sticky-todo-rustup` and reusing `/Users/lizhi/.cargo` offline.

- 2026-09-23: The launcher-isolated Cargo home stalled on a crates.io index update. Reuse `/Users/lizhi/.cargo` with `CARGO_NET_OFFLINE=true` and the existing temporary Rust toolchain for this reinstall.

- 2026-09-22: App rebuild could not start because rustup had no default toolchain and only Rust 1.72.1 installed. Use a temporary `RUSTUP_HOME` with a current stable minimal toolchain and an explicit `RUSTUP_TOOLCHAIN=stable`; keep the user’s global Rust configuration unchanged.

- 2026-09-15: Local Python’s default certificate store failed TLS verification during the OpenRouter probe. Retry with `/etc/ssl/cert.pem` as the CA bundle; verification stayed enabled and the request succeeded.

- 2026-09-15: Build-cache removal with Python `shutil.rmtree` left a `.DS_Store` file and failed with directory-not-empty. Inspect the remaining entry, then retry removal of only the approved build directories; the scoped retry succeeded.
- 2026-08-19: Passing `--ask-for-approval` after `codex exec` fails because that approval flag belongs to the global CLI argument set. Place `--ask-for-approval never` and `--sandbox read-only` before the `exec` subcommand; keep exec-specific isolation flags after it.
- 2026-08-19: An app-only Tauri build inferred the sibling `sticky-todo-api` CLI as its source executable. Setting only `mainBinaryName` renamed that CLI to `todo-sticky`, so metadata and signature checks alone were insufficient; direct launch exposed the CLI usage text and the previous app was restored. Keep Cargo `default-run` and Tauri `mainBinaryName` set to `todo-sticky`, then verify bundle metadata, executable size/hash, and direct GUI launch before replacement.
- 2026-08-10: macOS `screencapture` could enumerate the Sticky Todo window but could not capture either its window ID or exact rectangle in the current automation session. Use signed-bundle, process-environment, stable-store timestamp, and parser evidence when Screen Recording is unavailable.
- 2026-08-10: The Computer Use `Sky` native pipe failed to start while inspecting the installed app, including after the required app-identifier fallback. Use storage, process, and parser evidence for diagnosis until the local bridge is available.
- 2026-08-16: The Computer Use `Sky` native pipe still fails to start in the current environment, and targeted `screencapture` still cannot create an image from the enumerated Sticky Todo window. Use the local boot-stage diagnostic plus CoreGraphics window/process evidence until those inspection paths recover.
- 2026-08-10: `cargo fmt --check` cannot run because the installed stable Rust toolchain does not include the optional `rustfmt` component. Keep touched Rust manually formatted or install that component before relying on automated formatting.
- 2026-08-02: Raw Three.js `PointsMaterial` particles can expose their square billboard shape when a star or dust mote passes close to the camera. Use a radial alpha-masked point texture with a small `alphaTest` instead.
- 2026-08-02: Showing the configured hidden window inside Tauri's `.setup(...)` callback is too early and can leave the fresh process running without a visible window. Position and show it from `RunEvent::Ready` instead.
- 2026-04-20: An over-eager Star Focus prototype was started before the design was locked. The prototype was reverted. Keep design/planning ahead of implementation for this feature track.
- 2026-04-20: Deriving Star Focus mission numbering from the retained archive length causes duplicate `vehicleCode` and `orbitIndex` values once the local archive reaches its cap. Future mission numbering should derive from the highest retained orbit index instead.

- 2026-10-10: Full `tsc --noEmit` has 16 pre-existing errors in StarFocusOrbitalMap, StarFocusOrbitalMap3D and useStarFocus. Verified identical output in the unchanged repo and credential-fallback staging tree; production Vite build passes.

## 2026-10-24: Optional account/sync implementation

- Google authentication must run in the system browser; use the proof-bound handoff rather than relying on a Google popup inside the desktop WebView. No existing Dear Diane Firebase configuration was found.
- A downloaded date tombstone becomes an empty local Markdown date. Reconciliation explicitly treats this as the same deletion, preventing repeated resurrection of empty records. Local focus-history retention must not erase cloud history.
- Persist remote goals/focus successfully before acknowledging their sync baseline. Corrupt goals must be backed up or recovered before remote application. Never treat unreadable task archives as deletions.
- FastAPI TestClient stalls inside this environment's default sandbox even for health checks; approved isolated execution completes the API test suite. This is a test-runtime constraint, not a production API timeout.

- 2026-10-28: Local Flutter is Dart 3.11.5, below this app’s Dart 3.13 constraint. Reuse the verified account-enabled CI APK instead of changing the user’s SDK. GitHub CLI authentication returns 401; public API and digest-verified artifact retrieval remain available. The temporary Rust compiler was cleaned up; restore an isolated toolchain for desktop packaging.

- 2026-10-28: New project `sticky-todo-20261028` was created, but linking the user-review billing account returned `FAILED_PRECONDITION: Cloud billing quota exceeded` (five currently billed projects). No existing project was unlinked.
- 2026-10-28: First macOS package attempt hit a transient filesystem I/O failure and Rust 1.99.1 `rust-objcopy` LLVM lookup warning. Packaging retry succeeded; the isolated toolchain’s expected library location now links its existing libLLVM. Native tests and installed bundle verification pass.

- 2026-10-29: The Cloud Run `/healthz` path returns a Google-generated 404 before reaching the container, in Singapore/Taiwan and from an internal Cloud Build probe. Actual `/v1/config` and `/signin` routes return 200 and protected `/v1/sync` returns 401. Use `/v1/health` for public health verification; do not infer a service-wide routing failure from `/healthz`. Explicit ingress/default-URL settings and Firebase Hosting routing did not change that path-specific behavior; temporary Taiwan diagnostic service removed after confirming primary routes.

- 2026-10-29: Flutter SDK manifest downloads returned 404; cloning official tag 3.47.8 bootstrapped the exact SDK successfully. Initial Gradle release setup downloaded `com.android.tools.build:builder:8.13.2` very slowly. Parallel byte-range download from Google plus its published SHA-1 verified the complete jar, then the standard Gradle cache resumed packaging. No dependency versions changed.

- 2026-10-29: Browser account confirmations succeeded (HTTP 200), but neither client registered a native return link. Users remained in the browser; phone background timers could stop polling. Fix with a fixed token-free native wakeup, existing-activity/window focus, visible browser fallback and foreground-only Android handoff consumption. No auth token or arbitrary redirect URL is accepted by the native return.

- 2026-10-29: The native return fix did not address the extra post-Google `Connect this account` gate. Isolated Chrome reproduced a successful Google response with zero handoff submissions after one click. Comparing user-review’s immediate success callback and Diane’s native Firebase success flow exposed this unnecessary pause. Remove the gate, add single-action regressions, and reload on new app fragments so reused tabs cannot keep an old session/challenge. Previous endpoint/native callback tests alone did not establish the complete user flow.

- 2026-10-30: Sync retries repeatedly failed with 422 because old Markdown contained blank checklist titles. Local read-only validation reproduced this without exposing task text; backend and both clients now preserve valid blank string titles. No notes are dropped to satisfy validation.
- 2026-10-30: Mac sync awaited animation frames around local writes, which could remain suspended in a hidden WebKit window. A bounded render yield releases the UI wait while preserving serialized writes. Added measured progress and failure stage/date context.
- 2026-10-30: Date-key-only conflict choices could apply a newer version than the one reviewed. Both clients now require the reviewed fingerprint/revision to match, save both copies on detection, and reject stale decisions.

- 2026-11-10: Android sign-in reported MissingPluginException. Browser launch now uses the app-owned sticky_todo/links channel and native HTTPS ACTION_VIEW handler instead of the external launcher plugin.

- November10 local .app packaging completed; automatic updater archive signing then refused because no private release key was supplied. The staged .app is separately ad-hoc-signed and verified; it is not an updater release.

- 2026-11-13: Plugin browser fixtures outside `plugin/` resolve root React18 by default and cause duplicate-React hook failures. Explicitly alias React and React DOM to `plugin/node_modules` (React19), include the full production styles and use host-equivalent border-box sizing. Corrected synthetic fixture passes; no production runtime defect inferred. Npm package checks need a writable cache in this sandbox (`npm_config_cache=/private/tmp/todo-npm-cache`).

## 2026-11-26 — Translation checks missed meaning and stale text

Previous key/placeholder checks accepted rest breaks as interrupts, remaining time as left-hand direction, assignees as assigners, and malformed translation-output suffixes. Fixed the reviewed catalog entries and broadened artifact detection. Dynamic archive sort strings bypassed literal extraction; their lookup now occurs at each literal. Occurrence-report output initially truncated when Node exited before flushing a large pipe; synchronous stdout writes resolve that. Context review remains incomplete and is tracked independently from catalog parity.

## 2026-11-26 — Final-review phone and fixture findings

The checklist import sheet used a non-scrollable Column and a fixed action Row, leaving keyboard/large-text layouts vulnerable to clipped actions. It now scrolls and wraps, with a compact keyboard regression. Earlier drag slots now use opaque hit testing. Ten initial phone failures included stale hidden-label/image selectors and synthetic drags that did not cross touch slop before jumping to the destination; fixtures now target current controls and use realistic gestures while retaining data assertions. The default PATH Flutter SDK has Dart 3.11.5 and cannot resolve this project; use pinned `/Volumes/data/codex-tmp/pipedreams-flutter-3.47.8`.

## 2026-11-26 — Invalid assignment scope recovery

A malformed saved shared-context ID raised an error in the web assignment panel but had no reliable clearing action. The panel now offers Clear selection, which removes only the current account’s saved scope. Personal notebook data and shared assignment records remain unchanged. Browser checks cover clear/retry with no available shared memberships.
