# Dockit

Dockit is part of pipedreams by Liberate AI.

Dockit organizes proposals into dated tasks and nested steps on the web, Mac, Android and iPhone. [Open the live Dockit notebook](https://dockit.pipedreams.work/app/). Add a task, open its actions and choose **Add step**. In **Account → Workspace assignments**, choose an editor workspace, task and optional assignee UID, then select **Assign in Shiprite**. The web stores tasks in this browser, the Mac uses Markdown, and the phones use their app-private notebooks.

Use **Tasks** for daily work, **Projects** for progress and next actions, and **Focus** for timed work. Enter `Research: Check results` to link a new task when exactly one project is named Research and it is open. Ambiguous names stay unassigned. The full text stays editable.

On web and Mac, the note, flag and moon at the bottom open full pages for Tasks, Projects and Focus. The three tabs stay visible during a session. Search and Progress flank the date. Press **+** to add a task. The Dockit icon at bottom left opens Settings, Finished, Account & sync, language and app switching. The ring jumps to the next open task. The eye hides or shows finished tasks. The calendar and headphones open Plan and Music.

Open a Shiprite status to review work, reply or handle permissions in Shiprite. **Apply & focus** applies the whole plan and selects a human task. On web and Mac, press **Start focus**. On phones the timer starts immediately. Project time counts measured sessions, excluding pauses. Compatible sync hosts share these measurements. Older hosts keep them on this device. Finishing a session leaves the task open for review.

Use the task field for ideas too. Older local-only entries stay private until you add them to a day. Look under **Settings → Storage** on web and Mac or **Settings → Backups** on phones. The recovery list appears only when needed.

In Projects on web and Mac, choose **Project** or **Routines** beside the top field. Press Enter or **+** to add. Shift+Enter adds a line. The field stays visible as you scroll and keeps a separate draft for each choice.

The Style section includes display language and note material. Storage shows sync status and opens Account. The Focus ring shows remaining time. The pause label stays visible without motion.

Explicit project names, bracketed names and distinctive single-project mentions can match offline. Recent activity shows up to five entries. Task dates refer to notebook dates.

To verify sync locally, run `python -B scripts/check-focus-roundtrip.py` with Flutter, Node dependencies and the backend test environment available. The separate [native handoff check](docs/plans/33-1-live.md) consumes a signed-in Codex turn only when explicitly invoked.

On phones, tap the Dockit icon beside the bottom tabs to open **Account & sync** and sign in, or choose **Settings** for account status, language, notebook material, planning tools and backups. The shared account opens pipedreams.work. After Google approval, return to Dockit to finish. Tasks, Projects and Focus remain available offline. Long-press a bottom icon to see its name.

In Search and Progress, swipe through task states. The goal filter and sort controls stay beside the strip. Sort the archive by newest date, oldest date or task title. Pull Tasks, Search or Progress to refresh the device notebook or run its enabled account sync.

Run the browser client with `npm run dev:vite`. For a production preview, run `npm run build:frontend` followed by `npm run preview`. See [phone build instructions](phone/README.md) and [per-client build, install and workflow evidence](docs/plans/23-dockit-transfer.md).

On Mac, Sticky Todo’s bundled screenshot editor opens with **⌘⇧X** or the camera beside **Add**. If full-display access is unavailable, macOS lets you select a display for this capture. Crop or annotate, then use **Copy**, **Save** or **Todo** to review the recognized text as a task. The helper uses your existing Flameshot profile and has no separate menu-bar icon. Open **Settings → Integrations → Flameshot settings…** to edit that profile.

On this Mac, use `npm run build` to reuse the **Sticky Todo Local Signing** identity for both the app and its capture helper. The dedicated signing keychain lives under `~/Library/Application Support/Sticky Todo Signing/`. Its generated unlock password is stored in the login Keychain. Keep both across rebuilds.

Mac builds can reuse the helper from the installed Sticky Todo bundle. For a clean or cross-target build, set `FLAMESHOT_APP` to the matching fork bundle before running `npm run build`.

When you are signed in to the shared account and a reviewed meeting has suggestions waiting, Today shows one line above your tasks, such as **4 follow-ups from 2 meetings**. Open it to review them: a sheet on the phone, a side panel on web and Mac. Each meeting is listed open with its suggestions. **Add** puts a suggestion in today’s notebook as a step under the project task (or the meeting title when no project is set); **Add all** adds a meeting’s remaining suggestions. **Skip** hides one on this device, with Undo. **Transcript** shows the source passage. When every suggestion of a meeting is added or skipped, the meeting leaves the list; when none are left, the line disappears. **Skip all** asks first. Your source meetings and tasks already added are kept. Follow-ups are saved on the device, so they open at once and work offline; changes are sent when the connection returns, and suggestions still on their way say **Waiting to add**. Signing out removes them from the device.

Product release sources live in `desktop/`, `web/`, `phone/` and `plugin/`. Existing build commands remain available through compatibility paths. Shared pipedreams backend/sign-in cutover is tracked separately and is not enabled by this reorganization.

The hosted Todo 0.1.9 candidate adds editable AI step proposals, guarded Add steps/Undo, and execution status directly in the task list. Its 0.1.5 backend supplies saved task/project/Meeting context to Diane's shared Universal Cell profiles. Matching host integration and installed-app acceptance are tracked in [contextual refinement](docs/plans/19-contextual-task-refinement.md).

A compact desktop planner for daily tasks, clear outcomes, and focused work. Tasks stay in local Markdown files; AI assistance is optional.

Repository files: [folder and script guide](docs/folder-guide.md), including hidden directories and safe cleanup rules.

## Install

The [local Mac 2.1.20 app](desktop/src-tauri/target/release/bundle/macos/Dockit.app) and [web notebook](https://dockit.pipedreams.work/app/) open while the selected language loads. Hover over a footer action to see its name. The phone release is 2.1.28+44. Its square drawer button shows the folder tray directly on the selected notebook material. [Release checks](docs/plans/23-dockit-transfer.md#icon-only-footer-navigation)

The installed Mac app is `/Applications/Dockit.app` (2.1.20). Open **Settings → Account → Continue with pipedreams** to connect the same pipedreams account you use in Shiprite. Choose **Manage sign-in methods** to open the shared account page in your browser. Sync and the local Shiprite connection are separate controls.

In the adjacent pipedreams checkout, `Dockit.apk` is the current signed Android ARM64 installer. The [iPhone Simulator app](output/clients/pair-review/iphonesimulator/Dockit.app) and [unsigned device IPA](output/clients/pair-review/Dockit-unsigned.ipa) are built from the same phone release. [Release verification](docs/plans/23-dockit-transfer.md#signed-out-account-layout)

Android 2.1.15+9 adds Earlier-to-Today dragging and **Goals → plan → linked daily tasks → Progress**. Add steps manually or review an AI proposal, then schedule selected steps for Today or another date. Completion follows the actual daily tasks. See [Android usage and preview build](phone/README.md). The compatible backend is deployed, and the local APK is an original-key production update. A separately installable preview remains a fallback for environments without the production key.

Download the latest installer from [Releases](https://github.com/2Mars4096/todo-sticky/releases):

| Platform | File |
|----------|------|
| **macOS** (Intel + Apple Silicon) | `.dmg` |
| **Windows** | `.msi` or `.exe` |
| **Linux** | `.deb` or `.AppImage` |

Delete today's routine task to skip it: it stays skipped on your other devices, and Undo brings it back. Completing a task with steps can be undone on every client.

On phones, choose **Settings → Display language**. On web and Mac, use the globe in the notebook header. **System default** follows your device. Dockit remembers an explicit choice on the device or in the current browser profile. English, 简体中文, 繁體中文, 廣東話, 日本語, 한국어, Français, Deutsch, Español and Português are available offline. Changing language preserves an open draft and the original task text.

First launch opens the task list with the **What needs doing?** field ready. Write a task, then choose **Add** or press **Cmd/Ctrl+Enter**. Enter inserts a new line. Paragraphs and blank lines stay with the task. After adding, keep typing in the same field to capture the next task. Phones also accept Cmd/Ctrl+Enter on a hardware keyboard. AI setup is optional and can wait until you need it.

In **Search** or **Progress**, choose **Reset filters** when the current filters hide all results. Search returns the cursor to the query. Progress keeps the selected date. [Build 34 downloads and verification](docs/plans/25-interface-element-review.md#archive-filters-and-adjacent-controls)

Choose the date in the notebook header to open its month. On web and Mac, use the arrow keys to move between days, Enter to select and Escape to return to the date button.

Open **Settings** to configure tools by purpose:

| Section | What it contains |
|---------|------------------|
| **Storage** | Current task folder and **Change task folder**. New Mac notebooks use `~/Library/Application Support/Dockit/notebooks/default`. An existing implicit `~/Documents/Sticky Todo` notebook stays active until migrated. Other desktops keep their Documents default. Task files live in `content/to-do/` inside the selected folder. |
| **AI** | Provider and key, with **Model and connection options** and **Scheduling machines (optional)** available on demand. |
| **Integrations** | Optional Shiprite task handoff and reuse of matching local Shiprite credentials. |
| **Account** | Optional Google sign-in and task sync in the current source/local build; requires a deployed sync service. |
| **Updates** | Check for, download, and install app updates. |

For AI assistance, choose Moonshot, OpenRouter, OpenAI, Anthropic, Gemini, a custom OpenAI-compatible endpoint, or **Codex (ChatGPT login)**. API providers use their configured endpoint, key, and model. Codex reuses your existing local `codex login`; its model can be blank, and its executable defaults to `codex` with common install paths detected. Use **Test connection**, then save the settings.

**If Plan fails after a successful connection test:** save the tested settings first. Test connection checks the current form with a short request (or the Codex login); planning uses the saved provider and asks for a longer structured response. Plan shows the actual provider error, including unavailable models, timeouts, empty/truncated replies and invalid JSON. Your tasks change only after a valid proposal is applied.

The window appears after the app shell is ready; a short fallback keeps startup errors visible if frontend loading fails.

On macOS, the default task folder and local app-state folder stay anchored to the signed-in account, so launching Dockit from an installer or automation tool cannot silently open a separate empty data store.

If macOS or Dropbox has offloaded the Markdown archive, Dockit reports **Tasks are waiting in Dropbox** instead of treating the archive as empty or waiting forever. Reveal the configured `content/to-do/.../index.md` file in Finder, choose **Make available offline** or **Download now**, then use **Retry** after the file becomes local.

OpenRouter requests use the signed-in Shiprite account, including legacy provider profiles and custom endpoints pointing to openrouter.ai. Missing sign-in or account setup blocks the request. Other explicitly selected providers retain their own settings.

Each provider keeps its own API URL, key, and last-used model. Switch providers in **Settings → AI**; wider windows also show a quick selector beside Settings. Choosing an unconfigured provider opens its setup.

> macOS Gatekeeper may warn about an unsigned app. Right-click → **Open** to bypass.

## Update

The app checks for updates at launch and every 15 minutes, including overdue checks when you return. A dot on **Settings** marks an available update, and another dot marks **Download and install** or **Restart now** inside Settings. Checks run quietly; installation and restart stay manual.

You can also open **Settings → Updates → Check for updates**. When a newer release is available, choose **Download and install**, then **Restart now**. Windows restarts through its installer. Save changed settings and finish any focus session first. Tasks and settings stay in their existing storage.

Version 2.1.0 introduces in-app updates. Older installations need one manual upgrade to this version; later published GitHub releases can be installed from the app.

### Publish an update

Run `npm run release` from a clean `main` branch after committing the changes. This bumps the patch version and pushes its version tag. GitHub Actions builds signed installers for macOS, Windows, and Linux, validates the complete `latest.json`, and publishes the release when all builds succeed. A normal branch push does not publish an app update. If packaging fails, fix the workflow on `main`, then run `gh workflow run release.yml -f release_tag=v2.1.0` with the failed version tag; the retry builds that exact tagged source without moving the tag.

The workflow needs the repository secret `TAURI_SIGNING_PRIVATE_KEY` and, for an encrypted key, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Keep a backup of the original signing key; replacing it breaks trust for existing installations. For a local release build, set `TAURI_SIGNING_PRIVATE_KEY` to the key file path and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` to its password (empty for the current key). Never commit the private key.

## Demos

Recorded from the **2.1.12 source UI** using fictional tasks in an isolated browser. AI steps and planning responses are fixed examples, not live model output. Native window behavior and file sync are not demonstrated here. [Download installers](https://github.com/2Mars4096/todo-sticky/releases).

### Capture, break down, and move tasks

Add a task, request suggested steps, then move unfinished work to tomorrow and navigate to that day. These are the original demo scenarios, refreshed for the current controls.

<img src="assets/demo/demo.gif" width="600" alt="Add picnic supplies, break a fictional postcard task into steps, and move library books to tomorrow">

[Watch the MP4](assets/demo/demo.mp4)

### Preview a day plan

Set available hours, generate a proposal, review its blocks, and apply it. **Undo** restores the previous tasks.

<img src="assets/demo/planning.gif" width="600" alt="Review a sample morning plan before applying it, then undo the change">

[Watch the MP4](assets/demo/planning.mp4)

### Define an outcome and due date

Record what finished means and save a due date. Both remain visible when you select another task.

<img src="assets/demo/outcomes.gif" width="600" alt="Set a print-ready postcard outcome and save its due date">

[Watch the MP4](assets/demo/outcomes.mp4)

### Focus on one task

Open Focus and choose a task or start from the task itself. Pick a duration and press **Start focus**. Switch to Tasks or Projects without stopping the timer. Return to Focus to pause, resume or finish. Finishing a session does not complete the task for you.

<img src="assets/demo/focus.gif" width="600" alt="Start, pause, resume and finish a Star Focus session for the fictional postcard task">

[Watch the MP4](assets/demo/focus.mp4)

### Keep goals and settings close

Add a long-term goal and a manually reset routine, then browse the compact Settings sections.

<img src="assets/demo/goals-settings.gif" width="600" alt="Add a drawing-club goal and desk-tidying routine, then browse Settings">

[Watch the MP4](assets/demo/goals-settings.mp4)

See [assets/demo/README.md](assets/demo/README.md) to reproduce the recordings safely.

## Note materials and earlier tasks

Drag an earlier task's six-dot handle above the **Earlier tasks** divider to place it among Today's tasks. An empty Today has its own drop area. The full task, steps, outcome and deadline move together. You can also select the earlier task and use **Move to today**, or press Arrow Up on the first handle within its source date. Escape cancels a drag.

Open **Settings → Style** to choose **Paper**, **Frosted glass**, or **Liquid glass**. Choices apply immediately to the note and Goals/Routines panel and are remembered on this device. The glass materials are drawn inside the opaque app window. Paper remains the default.

## Features

Click an unfinished task to select it. Icon buttons for **Focus**, **Add step**, **Suggest steps with AI**, **Move**, and **Delete** appear beside its details. Hover to see each action name. Double-click the title or press Enter while the title is focused to edit it. Choose Save or press Cmd/Ctrl+Enter to save; Enter inserts a new line and Escape cancels.

Choose **Add step** and type a step. Click or tap **Add**, then keep typing to enter the next step under the same task. Cmd/Ctrl+Enter also adds the step, and Enter inserts a line break. Finish an active input-method composition before adding.

The arrow beside a task’s step count points right when the steps are closed and down when they are open. The phone arrow also reveals task actions.

- **Persistent capture** — The top **New task** field stays visible. Add step opens a growing multiline field for the selected task; Add or Cmd/Ctrl+Enter adds the step and Escape clears its draft.
- **Readable task hierarchy** — Titles lead, saved Outcome and Due details sit beneath them, and step groups collapse to a count and next-step summary. Expand a group to work through it.
- **Task actions** — AI step suggestions and moving are available directly. Delete is also directly available; deletion offers Undo. Drag the six-dot handle to reorder tasks or steps within one task.
- **Change a task's level** — On web and Mac, drop a task onto the middle of another task to make it a step, or drag a step out beside a task. From the handle, Alt+Arrow Right nests under the task above and Alt+Arrow Left moves a step out. On the phone, drag a row right to nest it under the task above or left to move it out a level, or use the task menu.
- **Copy as checklist** — Copies a task and its steps as an indented Markdown checklist that pastes into notes, chat or Dockit's checklist import.
- **Finished** — The Finished button (web and Mac) or the drawer item (phone) lists completed work, newest day first. Open a row to reopen it.
- **Long notes and diagrams** — Long notes show five lines with **Show more**. Web and Mac draw ```mermaid blocks; the phone shows their source.
- **Compact shell** — Named **Goals** and **Focus** controls replace idle side columns in small windows. The active Focus countdown stays visible; expanded tools overlay the note. Wider windows can show side panels.
- **Predictable launch placement** — Fresh launches open at the top-right of the current display with a safe screen-edge margin; after that, the app respects wherever you drag it
- **Task completion** — Tasks without an Outcome retain the todo → done → partial cycle and completion of their parent when its current-day steps are done. Tasks with an Outcome require **Complete / Revise / Stop** review. Completing a parent completes its steps; stopping remains a separate decision.
- **Earlier unfinished work** — Today collects unfinished past tasks under **Earlier tasks**, with their source dates. The collapsed section remembers your choice, loads separately from Today, and offers Show more in batches of 40. Edits stay in the original Markdown date.
- **Smart carry-forward** — Move unfinished past work directly to today; moving one subtask preserves its parent on the destination date and merges later sibling moves beneath it. A single-line confirmation shows the destination
- **Date navigation** — Jump between days with fixed-position prev/next arrows and a centered calendar label; empty past/future dates offer a direct return to today. The Today marker refreshes at midnight and when you return to the app, advancing an open Today view while preserving explicitly browsed dates
- **Native clipboard** — Use standard Command-C and Command-V while editing; the task action row stays limited to Focus, Add step, AI suggestions, Move and Delete
- **Agent task API** — Extract, create, edit, and delete Markdown-backed tasks from reusable skills through a local JSON CLI, with revision checks for safe writes
- **Task history** — **Earlier steps (N)** within a task reveals its read-only historical steps; these stay collapsed by default
- **AI assistance** — Explicitly request outcome suggestions, step breakdowns, or a proposed day plan when useful. Selecting a task does not make an AI request.
- **Codex background provider** — Run breakdowns, schedules, and album picks through the locally authenticated Codex CLI in an ephemeral read-only workspace, without adding an OpenAI API key
- **Task-aware albums** — Find up to four albums with different musical approaches for your open work. Regenerate or tap **Suggest more** for albums you have not been given yet, and page back through every earlier batch. Each result describes the sound and listening mood. Requires a configured AI provider.
- **Goals and Routines** — Keep long-term goals and reusable reminders in flat lists. Manual reset remains the default. Routines on both platforms can optionally create daily, weekday or weekly tasks, with Pause and Skip next. Schedules run on this device; generated tasks use ordinary task sync. Type and press Enter to add. Open a long-term title for its project details; routines retain double-click/Enter editing and Escape cancellation.
- **Star Focus** — Select a task, choose a duration, then **Start focus**. **Pause**, **Resume**, and **Finish session** control the timer. Sessions travel the Solar Route and enter a native-local log with `6` / `12` / `24` retention presets. Session completion leaves task-outcome review to you; **Review task** returns to its original entry. A simplified map keeps controls working if 3D rendering is unavailable, and **Try 3D again** retries it.
- **Undo and save recovery** — Deleting a task or applying a day plan offers **Undo**. Failed writes keep edits in memory and show a persistent **Changes not saved** notice with **Retry save**. Pending saves must finish before switching dates or task folders.
- **File sync** — Tasks stored as Markdown in `content/to-do/`; edits sync both ways
- **Always on top** — Sticky window stays visible; runs in the menu bar with a tray icon
- **Native shell** — Built with Tauri and the platform WebView

### Outcomes and due dates

Select an unfinished task to add an optional **Outcome** or **Due** date. Saved details remain visible when the task is unselected. Write the outcome yourself, or choose **Suggest outcome** in an empty editor. The response is labeled **AI suggestion · not saved**. **Use suggestion** (or Tab in the empty outcome field) copies it into your draft; Enter or leaving the editor saves, and Escape cancels.

Date changes are drafts until **Save date** or Enter. **Clear date** edits the draft; **Cancel** or Escape preserves the saved date. Deadline history records the original date and subsequent changes. Carrying a task forward keeps its due date.

AI step suggestions use the outcome and date to propose bounded work including a closing action. When an outcome is ready to review, choose **Complete**, **Revise**, or **Stop**. Stopped tasks stay distinct from completed work and do not carry forward.

### Review a day plan before applying it

Apply requires a block for every unfinished task on the selected day. Earlier tasks use spare time on each person or machine.

Open **Plan** for the selected date, set your available **From / Until** times, and optionally select configured machines. The desktop remembers these choices. **Adjust task time & breaks** offers optional time budgets and unavailable periods together; Auto lets AI estimate. **Generate proposal** shows chronological blocks and any tasks left unscheduled. Generating a proposal does not change your tasks.

Choose **Apply plan** to add the blocks, or **Discard** to leave the tasks as they were. Desktop replanning replaces untouched todo suggestions for that planning date while retaining edited, started, manual and completed work. Older generated steps without original-text fingerprints are retained too. The confirmation offers **Undo**. If tasks or planning details change during review, generate a fresh proposal before applying it.

### Search, progress and routines

The magnifying-glass button opens **Search** across task dates, including completed/stopped tasks and steps. Results show their date and parent context; selecting one opens the original task. The chart button opens **Progress** for a day or week. Task counts describe the current states on those dates' lists, not when completion occurred. Steps are separate, and focus totals use retained sessions and planned minutes. Unavailable archive files are reported rather than counted as empty history.

The small account indicator opens Account details on desktop. On phones, the cloud button in Settings syncs directly and briefly shows the result; configuration and conflict review remain in **Settings → Account & sync**. Symbols and tooltips distinguish local-only, waiting, syncing, cloud-acknowledged and attention states. Editing a task clears the prior synced indication until the current content is acknowledged. The phone eye button shows/hides completed and stopped tasks without deleting them.

Under **Goals → Routines**, Manual remains unchanged. Daily, Weekdays and Weekly generate one ordinary task on eligible dates when Today is loaded. Weekly uses the weekday you configure it; the device's local calendar controls dates. Schedules are stored on this device for the current task folder, while generated tasks can sync normally. Missed days are not backfilled. **Pause** leaves existing tasks intact; **Skip next** skips the next ungenerated occurrence. Changing a schedule affects future generation, not existing task text. A failed task save leaves the occurrence pending for Retry without duplicating it.

The reviewed desktop build is installed locally. Android 2.1.15+7 adds matching Search, Progress, routine scheduling, planning constraints and focus review. Download the local signed APK from `todo-sticky-latest.apk`; it updates the prior release without uninstalling. Schedule definitions remain device-local on both platforms.

### Recovering moves and saved goals

Task moves keep the source until the destination is saved. You can continue capturing and editing unrelated work during a move. If you change the task being moved, the app keeps your newer local version and the earlier copied version at the destination, and explains the conflict. If the destination succeeds but source cleanup fails, **Retry save** finishes cleanup without sending the task again.

Goals shows a notice when saved data cannot be read or written. Before replacing malformed goal data, it saves an exact recovery copy on the same device; if recovery storage is unavailable, the original is left untouched. New edits stay in the current window until a save succeeds.

## Development

```bash
# Prerequisites: Node.js 18+, Rust (https://rustup.rs)

npm install
npm run dev
```

This starts Vite on port 5173 and launches the Tauri window.
In development builds, a `Dev` button appears in the task action bar so you can seed sample tasks, clear the current day, reload task state, and slow down or fast-forward Star Focus mission time.

| Command | Description |
|---------|-------------|
| `npm run dev` | Start app (Vite + Tauri) |
| `npm run dev:vite` | Vite-only (no native window) |
| `npm test` | Run the Node regression suites |
| `npm run build:frontend` | Build the frontend for preview or packaging |
| `npm run build` | Build distributable for current platform |
| `npm run task-api -- --help` | Show the local JSON task API used by agent skills |
| `npm run release` | Bump patch version, tag, and push (triggers CI) |

### Tests

Run `npm test` for the Node regressions and `npx tsc --noEmit` for TypeScript checking. Browser checks use synthetic task/settings data and mocked native services, without accessing an installed app, user archives, credentials, or live AI.

The browser checks in `tests/browser/check-*.cjs` need the Vite dev server, because several load harness pages from `tests/browser/`. Install Chromium once with `npx playwright install chromium`, start `npx vite --host 127.0.0.1 --port 5173 --strictPort`, then in another terminal:

```bash
npm run test:browser
```

```bash
node scripts/run-browser-checks.cjs check-task-interactions check-rollover-ui
```

The **Browser checks** GitHub workflow runs the same suite on every pull request. The shared `tests/helpers/browser-fixture.cjs` also accepts `PLAYWRIGHT_MODULE` (module name or path), `CHROME_EXECUTABLE`, `CHROMIUM_ARGS` (a JSON array of strings; on a non-English system pass `'["--lang=en-US"]'`), and optional `CHROME_LIBRARY_PATH` / `CHROME_FONTCONFIG_PATH` for an existing Chromium runtime. `TODO_TEST_URL` defaults to `http://127.0.0.1:5173`. Set `TODO_TEST_OUTPUT` to a directory to save optional screenshots and reports. The Focus check turns on software WebGL and deliberately exercises graphics failures; it takes a few minutes.

## Agent Task API

Other local apps, including meeting-summary tools, can also use MCP: build `sticky-todo-api`, then configure it with `args: ["--kb-path", "/your/knowledge-base", "mcp"]`. It exposes list/create/edit/delete tools over stdio; `--read-only` limits access to reading. See the [MCP setup and meeting-summary workflow](docs/llm-api-guide.md#mcp-for-other-applications), including revision and concurrent-editing limits.


The repository includes a local command API that resolves the knowledge-base path from the app's saved settings and prints machine-readable JSON:

```bash
npm run task-api -- extract --date 2026-08-16
npm run task-api -- create --date 2026-08-16 --text "Review notes" --subtask "Mark key claims"
npm run task-api -- edit --date 2026-08-16 --id TASK_ID --status done --expected-revision REVISION
npm run task-api -- delete --date 2026-08-16 --id TASK_ID --expected-revision REVISION
```

Use `--kb-path PATH` or `STICKY_TODO_KB_PATH` to override path discovery. See [docs/llm-api-guide.md](docs/llm-api-guide.md) for the JSON contract and skill-safe workflow.

## Releasing

Releases are automated via GitHub Actions. To publish a new version:

```bash
npm run release        # bumps patch (2.0.0 → 2.0.1), creates tag, pushes
# or manually:
npm version minor      # 2.0.0 → 2.1.0
git push --follow-tags
```

The workflow builds for **macOS** (universal binary), **Windows**, and **Linux**, then uploads them as a draft GitHub Release. After all platform builds and manifest/asset checks pass, the workflow publishes it as the latest release. Users can install it through **Settings → Updates**.

## Shortcuts

| Shortcut | Action |
|----------|--------|
| **⌥⌘T** / **Ctrl+Alt+T** (Windows) / **Ctrl+Shift+Alt+T** (Linux) | Show/hide window (global) |
| **⌘Q** / **Ctrl+Q** | Quit (app/menu shortcut) |
| **Enter** | New line in task/step editors; submit goals and other single-line fields |
| **Cmd/Ctrl+Enter** | Add a task/step or save its edited text |
| **Escape** | Close a dialog or compact side panel; cancel a title, outcome, date, or step draft |
| **Drag the six-dot handle** | Reorder a task with its steps, or a step within its parent; Escape cancels the drag |
| **Arrow Up / Arrow Down** | Move a task or subtask after clicking or tabbing to its six-dot handle |
| **Drag any window edge or corner** | Resize the frameless window; the bottom-right grip is always visible |
| **Double-click** | Edit task text |

## Dockit inside Shiprite

The product-owned [`plugin/`](plugin/README.md) package provides the embedded Dockit pane in Shiprite. Its selected task shows a compact project selector and **Run**. Automatic preparation can bind a known project; a manual correction takes precedence. Run starts work without leaving Dockit. **Open** returns to the saved Shiprite session, and **Review** opens its result with **Accept & complete**, **Request changes**, and **Discard result**. Discard keeps the task and its edits unchanged. **Run again** is directly visible after failed or stopped work. A result for an older task or step scope explains what changed and remains discardable.

The host supplies the current session and up to five prior attempts on that workflow. **Previous runs** reopens those returned sessions; it is not a complete execution archive. Manual project choices are saved on this device. Ordinary Dockit completion remains separate from result acceptance, and accepting a result does not merge code. Branch/worktree isolation, Git diff/checks/merge and shared project binding still require host support.

The plugin has a separate Node 22/React 19 build: `npm --prefix plugin ci` followed by `npm --prefix plugin run check`. The source recovery record and package/host integration instructions are in [plugin/README.md](plugin/README.md). These commands do not build or install the standalone apps.

<a id="run-in-diane-companion-update-required"></a>

## Standalone Run in Shiprite (companion update required)

Shiprite is optional. Dockit opens, saves, and manages your tasks, dates, goals and focus without it. If Shiprite is disconnected or unavailable, only its dispatch/status controls are affected. Independently configured AI providers continue to use their own configuration.

In **Settings → Integrations**, enable **Connect to Shiprite on this computer** and Save. Selected tasks show **Push to Shiprite**. The button stays grey while the connection is off, unavailable, or incompatible; no connection attempts run when the setting is off.

Push opens editable workspace/context setup. For a synced task, local Shiprite routes a bounded setup suggestion through its Universal Cell API using the known workspace names/paths and task context. You can revise either field or choose a folder. **Start** dispatches the workspace/context you edited into a normal local Shiprite agent session. The panel stays within the visible window and scrolls when needed. Dockit stays open. **Open in Shiprite** returns to that session for follow-up and approvals. Preparation errors leave manual setup available, and uncertain model requests retain their receipt instead of silently charging again.

Closing Dockit leaves Shiprite working. Reopening reconnects; a disconnected indicator does not mean the run failed. Reconnect reuses the original dispatch and does not submit edits made afterward. Todo 2.1.7 includes the Todo side of this integration; running tasks requires the separate Diane companion update.

For an isolated native development launch:

```sh
STICKY_TODO_DEV_DATA_DIR=/private/tmp/sticky-todo-diane-data npm run tauri -- dev --config src-tauri/tauri.diane-dev.conf.json
```

The browser check `check-diane-ui` covers these controls without native data or an agent: run states, setup, single dispatch, connection loss and recovery, and task editing without Shiprite. It runs with the other [browser checks](#tests).

Settings uses one navigation row (Storage, AI, Integrations, Updates) and a stable viewport-bounded dialog height. Longer sections scroll internally while the header and Save/Cancel controls stay in place.

## Optional account and cross-platform sync

Desktop and phone clients can use the shared account for optional sync. Tasks remain usable offline. **Settings → Account** shows sync progress and **Conflicts & recovery** keeps both versions of conflicting local changes available for review. AI keys and active timers stay on the device. [Backend operations](docs/backend-operations.md) · [Account setup and sync protocol](docs/account-sync.md)

## Android app (Flutter)

The native phone app lives in [`phone/`](phone/README.md). Daily tasks have visible drag grips for reordering and icon-only actions with a horizontal dots menu. It carries task capture, nested steps, outcomes/deadlines, goals/routines, AI planning, music suggestions and Focus into a phone layout, with offline persistence and secure provider keys. See the mobile README for build instructions, feature parity, account integration and platform-specific boundaries. The Flutter Android workflow produces an installable review APK; production distribution requires your release signing key.

Live Shiprite companion handoff remains a known phone gap: Shiprite's `/api/sticky-todo` protocol explicitly enforces local-only access independently of its remote bearer authentication. Android retains Copy agent prompt. The [protocol review](phone/README.md#shiprite-companion-protocol-review) identifies the backend work required for remote support.


### Project tasks and planning across days

Under **Goals**, open a long-term goal/project to add manual steps or schedule selected steps into daily tasks. Existing daily tasks can join a project through **More task actions → Assign to project**; dates, completion and nested detail remain intact. Open **linked tasks** to inspect work already attributed to the project.

**Plan across days** asks for a date range, project minutes per day and an optional weekdays-only restriction. Your configured AI provider proposes daily-sized work, reusing unscheduled steps where appropriate. Tap a proposal row to edit text, date and estimate, or remove it. **Add to daily tasks** creates the linked steps and dated work together. Generating or discarding a proposal changes nothing; existing scheduled commitments stay in place. Project completion remains manual.

On Mac, click a long-term title in **Goals** to see the full description, existing steps and linked daily work, including content added on your phone. The pencil edits the project text; **Suggest steps** and **Plan across days** produce editable proposals. Select unscheduled steps and a date, then choose **Add to daily tasks**. Scheduled steps open their actual daily task. Selected task rows expose a **Project** dropdown; **Progress** has a project filter.

Mac saves spanning several dates are recoverable: **Retry save** continues without duplicating completed writes; **Discard remaining** keeps already saved tasks and steps. Removing a project step retains its daily work. No new sync schema or backend setup is required.

Sync batches unchanged acknowledgements, avoids repeated archive scans/list refreshes during downloads, and resumes promptly after editing. Progress counts actual changed records. Conflict review and failed-save recovery remain intact.

Independent additions and edits combine automatically, including steps added to the same goal. Genuine disagreements are reviewed item by item, with separate device/cloud choices that retain unrelated changes from both sides. Background checks preserve your selections and scroll position. Saved copies retain the original versions.

Recovery backups are read-only originals saved before sync, with no action needed in that view. Genuine concurrent local changes retry quietly; automatic routines or file updates are not reported as user edits. Written task/goal/project content uses one regular style, while headings/actions use semibold, without first-line or text-length formatting rules.

The app checks for remote edits every **15 seconds** while Mac is visible or Android is foregrounded, uploads saved changes after about **0.9 seconds**, and checks promptly when you return. Failures retry automatically on later checks. Mac task/goal sync continues during Focus; incoming focus history waits until the session ends. Nonempty drafts, failed saves and conflicting versions still require completion or review. Android does not sync while closed or backgrounded. These changes are installed on Mac and included in the local Android +19 APK.


### Editing and reviewing projects on Mac

Open a long-term title in Goals. Use the pencil to edit its description or a step; **Save / Cancel** work consistently, with Cmd/Ctrl+Enter to save and Escape to cancel. A scheduled step’s date row has its own pencil for task text and **Work date**. Changing its work date keeps the deadline, status and nested work. Use **Open task** for status/deadline details or nested-step moves, then **‹ Project** to return. AI proposal text, dates and minutes remain editable before **Add steps / Add to daily tasks**; **Discard** leaves saved work unchanged.

### Shared pipedreams candidate

The staged shared build retains the Dockit interface and local notes, and signs in through the pipedreams account for synchronized tasks/goals and AI quota. Existing direct AI provider choices remain available. Links from reviewed meetings open the exact Dockit task after sign-in and sync; they never run it automatically. Release-time flags `STICKY_SHARED_CUTOVER=1` (desktop) and `DIANE_SHARED_CUTOVER=true` (Flutter) opt into the verified shared service; ordinary source defaults remain unchanged. Deployment and account migration must pass the release gate before distributing these candidates. See [shared sync plan](docs/plans/17-1-canonical-sync.md).

Task handoff: select a task, choose its Shiprite icon, confirm the suggested workspace or use **Choose folder…**, then **Start**. Uncertain matches stay blank; choosing a folder alone never starts work.


Repository maintenance: run npm commands from the root; canonical sources are web/src, desktop/src-tauri, phone and plugin. See the [folder guide](docs/folder-guide.md) for retained compatibility paths, generated artifacts and consolidated implementation history. Build the embedded package with `npm --prefix plugin run build`.

Signed-in account settings provide one **Sync** action; the first manual sync enables syncing for the current folder after account ownership checks.

Linked Diane tasks show Queued, Running, Needs input or Finished · Review beside the status icon. Disconnected retains the session link. Earlier-task rows recover the same saved run after reopening; moving a task also preserves access when its saved run is unique within the notebook. Todo completion stays manual.

## Icon handoff

The selected pipedreams artwork is in [Dockit icon handoff](assets/brand/pipedreams-ink/HANDOFF.md). It records integration locations and the remaining notification, masking, build and device checks.

## Linked tasks

Expand a synced task to inspect its Mynit quotation and open the timestamped passage. Use **Assign in Shiprite** to send the task and its steps to an authorized workspace. **Check status** reads the assignment state and revision. [Handoff verification](docs/plans/23-dockit-transfer.md#suite-ui-and-record-handoffs)

### Local Flutter phone exports

See the [per-platform verification record](docs/plans/25-interface-element-review.md) for the signed Android release APKs, separate Preview APK, iPhone Simulator app and unsigned iPhone device app/IPA. The production Android release preserves the original package/signing identity. The unsigned iPhone device export requires provisioning and signing before installation.

Personal notebooks work without an account or shared workspace. Account puts Sync and recovery first; open **Assign in Shiprite** only when assigning work. A single local task is selected for you, while a shared destination always requires your choice. [Personal-use checks](docs/history/interface-and-workflow.md#26-1-personal-notebook-first)

### Translation changes

Run `npm run check:translations` before submitting interface-copy changes. Edit shared catalogs in `phone/assets/interface`, then regenerate derived clients with `python3 scripts/translations/sync-interface.py`. [Context review and remaining acceptance](docs/plans/24-interface-languages.md#contextual-follow-up--2026-11-26).
