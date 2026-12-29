# Dockit Agent API

The Mac UI sends capture and settings requests to the resident Flameshot editor. The app-owned screenshot handoff opens editable review and requires an explicit Add task. Agent clients should use the task API below for programmatic creation.

## Dockit workspace assignment

Use `GET /api/connected-apps/workspaces/{workspace_id}/shiprite/assignments/receipts` for the caller's own Dockit receipts. Page with the returned cursor. Ignore incomplete lists for discovery. Older hosts support the single-assignment receipt. A local status can include `attention_kind` of `permission` or `reply`. Open the linked session for decisions. Unknown kinds remain generic.

See [Focus sync](../plugin/HOST-CONTRACT.md#measured-focus-sessions) for the optional v2 measurement envelope.

Standalone clients list editor memberships through `GET /api/connected-apps/workspaces` and its paginated cursor. A selected dated task and its descendants are submitted to `PUT /shiprite/workspaces/{workspace}/assignments/{id}` with `title`, `instructions` and nullable `assigneeUid`. The ID derives from the same account, workspace, task date, task ID and recipient on web and phone. The client verifies the receipt’s `id` and `workspaceId`. A task with a brief adds `brief` (same shape as the Shiprite dispatch) to the body; it never changes the ID. See [verification and live-service scope](plans/23-dockit-transfer.md).

The Mac UI sends capture and settings requests to the resident Flameshot editor. The app-owned screenshot handoff opens editable review and requires an explicit Add task. Agent clients should use the task API below for programmatic creation.

## Dashboard push behavior

In Today, accepting meeting follow-ups for the same project and list date creates one parent task with ordered steps. Matching ignores case and repeated spaces in the saved meeting project label. Meetings without a project use their own title and meeting ID. Each step keeps its own source evidence, assignee and deadline.

## Shared meeting follow-ups

`/api/plugins/todo/meeting-monitor` uses the authenticated pipedreams account. `POST /todo-reviews/refresh` scans up to five meetings from the saved account cursor and returns the newest review page. `GET /todo-reviews?before=N` pages backward using the returned `before` value. `GET /meetings/{id}/todo-push` returns the current analysis ID, fingerprint, draft indices, suggested wording and source evidence. `POST` to that meeting path uses the existing revision-guarded structured push body and receipt. A review with zero drafts is complete.

Clients clear a single meeting with `POST /todo-reviews/clear {through: <review sequence>, meeting_id}` when every suggestion is added or skipped; there is no per-suggestion dismissal, so a skip stays on the device until its meeting is cleared.

Use the local `sticky-todo-api` command to read and mutate the same Markdown archive as the desktop app. The API does not call an LLM and does not require the app window to be open.

## Entry Point

From the repository:

```bash
npm run task-api -- COMMAND OPTIONS
```

For a standalone binary:

```bash
cargo build --release --manifest-path src-tauri/Cargo.toml --bin sticky-todo-api
src-tauri/target/release/sticky-todo-api COMMAND OPTIONS
```

The knowledge-base root resolves in this order:

1. `--kb-path PATH`
2. `STICKY_TODO_KB_PATH`
3. Dockit's saved `kbPath`
4. The Mac app and CLI share `~/Library/Application Support/Dockit/notebooks/default`. If a preexisting implicit Documents notebook is present and the managed notebook does not exist, it remains active. Other desktops use `~/Documents/Sticky Todo`.

Native `get_settings` returns the resolved `defaultKbPath` and, for relocated notebooks, an optional `defaultNotebookScope`. Use only the former for file access. The latter is an opaque namespace for existing local sync state.

All successes are JSON on stdout. Errors are JSON on stderr with a nonzero exit code.

## MCP for other applications

Build the native binary as above, then configure a **local stdio** MCP client (replace both absolute paths):

```json
{
  "mcpServers": {
    "sticky-todo": {
      "command": "/absolute/path/to/sticky-todo-api",
      "args": ["--kb-path", "/absolute/path/to/knowledge-base", "mcp"]
    }
  }
}
```

For Dockit installed in Applications, use `/Applications/Dockit.app/Contents/MacOS/sticky-todo-api` as the MCP `command`. Earlier installations use `/Applications/Sticky Todo.app/Contents/MacOS/sticky-todo-api`. With `args: ["mcp"]`, it discovers the saved notebook settings.

The knowledge-base path is the root containing `content/to-do`, not that subfolder. Omit `--kb-path` to use the CLI's existing discovery order. Add `--read-only` after `mcp` to expose only reading. Launch the binary directly: `npm run` banners can corrupt MCP stdout. This server supports the initialize-based MCP **2025-11-25** protocol over newline-delimited JSON-RPC. It has no HTTP endpoint, credentials, network listener, or dependency on Shiprite. A remote meeting-summary service needs a local companion capable of spawning this process; it cannot connect directly over the internet.

| Tool | Arguments |
| --- | --- |
| `todo_list` | Optional `date`, `fromDate`/`toDate`, or `all`; defaults to today |
| `todo_create` | `date`, `text`; optional `status`, `subtasks:[{text,status?}]`, `parentId`, `expectedRevision` |
| `todo_edit` | `date`, `id`, `expectedRevision`, and `text` and/or `status` |
| `todo_delete` | `date`, `id`, `expectedRevision`; removes the whole selected subtree |

Tool results contain both JSON text and `structuredContent` using the CLI response shapes below. Validation/storage conflicts return `isError:true`; unknown/disabled tools return JSON-RPC errors. Unknown arguments are rejected. List ranges use canonical date ownership to avoid editing copied historical rows. Text may contain paragraphs. Status accepts `todo`, `done`, `partial`, `question`, or `stopped`.

For a meeting summary:

1. Call `todo_list` for the agreed work date; inspect existing action items to avoid duplicates.
2. Call `todo_create` with each approved action, including optional steps and the returned `expectedRevision`. When no archive exists yet, omit the revision for the first create.
3. Use each mutation's new revision for the next action in that weekly file. MCP requires a revision even for creation once the target archive exists.
4. To revise an action, use its saved date and exact ID with `todo_edit`. Re-read and reconsider on a conflict. Do not automatically retry a create after a lost response: creation is not idempotent.

These are local task operations, not the whole UI command set: goals, dates/moves, focus timers, AI planning and cloud sync are not exposed. Editing status affects the selected item only, without the UI's completion cascade. Existing finish/project metadata is retained. Deletion has no undo.

**Concurrency boundary:** pause desktop editing and serialize external writers while mutating. Existing native persistence checks revisions before writing but has no cross-process lock/transaction; simultaneous desktop/CLI/MCP writes can still race. MCP serializes its own requests only. The desktop's existing file watcher observes saved changes; cloud propagation remains the app's normal sync workflow and requires the app. Test integrations against a disposable `--kb-path` first.

Verification: `python3 tests/unit/mcp-smoke.py /absolute/path/to/sticky-todo-api` exercises both transports against a temporary notebook. The Rust suite covers protocol framing, read-only enforcement, invalid inputs, nested data preservation and stale writes. Protocol reference: [MCP tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools).

## Safe Agent Workflow

1. Extract the target date.
2. Select the exact task `id` from the response.
3. Pass that date's `revision` to `--expected-revision` on every edit or delete.
4. If the revision is stale, extract again and reassess the requested change. Do not retry blindly.

The revision covers the weekly Markdown file, so a change to any date in that file invalidates the earlier revision. Legacy tasks receive deterministic IDs when read. The first mutation of their date section persists those IDs in trailing `<!-- sticky-todo:id=... -->` comments.

## Extract

With no selector, extraction defaults to the current local date.

```bash
npm run task-api -- extract
npm run task-api -- extract --date 2026-08-16
npm run task-api -- extract --from 2026-08-10 --to 2026-08-16
npm run task-api -- extract --all
```

`list` is an alias for `extract`. Responses also include `unavailableFiles` (empty for successful CLI extraction). The desktop Tauri range-extraction request can set `skipUnavailable: true` to return readable sections and report unreadable file paths; CLI/default extraction remains strict. Desktop range extraction also accepts `canonicalDates: true` to return the first section for each date from the same weekly file calendar navigation would choose. An unreadable canonical file is reported without substituting stale copies from other weeks. Today displays earlier unfinished tasks as projections, so agents must continue to mutate their original saved dates and IDs. A response contains raw tasks for each saved date, including nested `subtasks`:

```json
{
  "dates": [
    {
      "date": "2026-08-16",
      "tasks": [
        {
          "id": "task_1786867200000_0",
          "text": "Review notes",
          "status": "todo",
          "subtasks": []
        }
      ],
      "filePath": "/path/to/content/to-do/2026-08-10/index.md",
      "weekStart": "2026-08-10",
      "revision": "fnv1a64:0123456789abcdef"
    }
  ],
  "unavailableFiles": []
}
```

By default, an unsaved date inside an existing weekly file returns an empty task list with that file's revision. If no task archive exists yet, it returns `{"dates":[]}`. With the desktop bridge's opt-in `canonicalDates: true`, single-date extraction matches canonical history exactly: an absent section returns `dates: []`, an actual empty section remains present, and duplicate date headings retain only their first section. This prevents a synthetic empty day from being mistaken for a concurrent sync edit. CLI/default behavior is unchanged.

## Create or Input

Create a root task:

```bash
npm run task-api -- create --date 2026-08-16 --text "Review notes" --status todo
```

Create a task with initial steps by repeating `--subtask`:

```bash
npm run task-api -- create --date 2026-08-16 --text "Review notes" \
  --subtask "Mark key claims" --subtask "Write synthesis"
```

Create a nested task under an existing task:

```bash
npm run task-api -- create --date 2026-08-16 --parent-id TASK_ID --text "New step" \
  --expected-revision REVISION
```

`input` is an alias for `create`. New items default to `todo`. Supported statuses are `todo`, `done`, `partial`, and `question`.

## Edit

Change text, status, or both:

```bash
npm run task-api -- edit --date 2026-08-16 --id TASK_ID --text "Revised text" \
  --status partial --expected-revision REVISION
```

`update` is an alias for `edit`. IDs address root tasks and nested subtasks.

## Delete

```bash
npm run task-api -- delete --date 2026-08-16 --id TASK_ID \
  --expected-revision REVISION
```

Deleting a parent also deletes its nested subtasks. The success response returns the removed task tree, but the API does not provide undo.

## Mutation Response

Create, edit, and delete return the affected task plus the new revision:

```json
{
  "ok": true,
  "date": "2026-08-16",
  "task": {
    "id": "task_1786867200000_0",
    "text": "Review notes",
    "status": "done",
    "subtasks": []
  },
  "filePath": "/path/to/content/to-do/2026-08-10/index.md",
  "weekStart": "2026-08-10",
  "revision": "fnv1a64:fedcba9876543210"
}
```

Use the returned revision for the next mutation in the same weekly file.

## Tauri Bridge

The frontend bridge in `web/src/api.ts` exposes the same operations:

- `extractTaskApi(request)` → native `task_api_extract`
- `createTaskApi(request)` → native `task_api_create`
- `updateTaskApi(request)` → native `task_api_update`
- `deleteTaskApi(request)` → native `task_api_delete`

Tauri requests use camelCase fields: `fromDate`, `toDate`, `parentId`, and `expectedRevision`.

### In-App LLM Commands

These commands belong to the interactive desktop app and are not part of the deterministic `sticky-todo-api` CLI:

- `llmBreakdown({ taskText, existingSubtasks })` → native `llm_breakdown`
- `llmSchedule({ tasks, machines, dateStr, availableStart, availableEnd })` → native `llm_schedule`
- `llmRecommendAlbums({ tasks, excludeAlbums? })` → shared `albums` or native `llm_recommend_albums`. Pass every `{ title, artist }` already suggested, oldest first.

Album requests include the visible date's unfinished task text, status, and open current-day steps. The response uses `summary` plus up to four `albums` containing `title`, `artist`, optional `year`, `fit`, and `bestFor`. `summary` describes the working atmosphere, `fit` describes the sound and listening suitability, and `bestFor` is a short mood or energy cue. The client filters repeated album identities and duplicate artists in a set. Regeneration sends the newest 120 albums from the history saved on the device. The client adds a `curation` instruction naming `excludeAlbums` as already given, treats other editions of an album as repeats, and sends the request once more if nothing new came back. The server adds no album instructions of its own.

#### Day-plan proposals

The frontend sends the selected date (`YYYY-MM-DD`), explicit same-day available times (`HH:MM`), the current aggregated tasks including stable IDs/finish metadata, and only the machines the user selected. `machines: []` means human-only work. For legacy native callers, omitted date/time values use local today and 09:00–17:00; omitted machines use configured machines, without inventing equipment. Invalid dates or non-positive time windows return an error.

The response is untrusted until `validateDayPlan` accepts it:

```json
{
  "plan": "Draft one example, then share it. Defer the optional appendix.",
  "schedule": [
    {
      "taskId": "task_123",
      "parentTask": "Prepare an example",
      "time": "13:00",
      "endTime": "13:30",
      "action": "Write and send one runnable example",
      "assignedTo": "human"
    }
  ]
}
```

Blocks must identify an open input task, stay inside the requested window, use human or a selected machine, and not overlap for one assignee. The frontend sorts accepted blocks chronologically. Exact task IDs take precedence; legacy title-only results are accepted only when the title identifies exactly one open task. Unknown/ambiguous targets and invalid blocks reject the whole proposal before any write.

Generation does not mutate Markdown. Apply checks that the selected date, tasks and planning details still match the captured context. New generated blocks use `plan_<date>_<batch>_<sequence>_h<original-text-hash>` IDs through existing Markdown ID comments. Replanning replaces only unchanged todo suggestions for that date with a matching hash and no added metadata/nested work. Edited, started, legacy, manual, completed/stopped and other-date steps remain. Discard makes no change; the desktop's one-level Undo reverses application without reverting later independent edits. This does not add CLI Undo or change task API schemas.

### Codex Background Provider

The `codex` provider routes the same in-app LLM commands through `codex exec` instead of an HTTP API. It uses the existing local `codex login` authentication, so `apiKey` remains empty; `apiBase` stores `codex` or an explicit executable path, while `model` is optional.

Each request is non-interactive and ephemeral. The native adapter creates an empty temporary working directory, disables approvals, applies the read-only sandbox, ignores user configuration and execution rules, closes stdin, omits web search, enforces a three-minute timeout, captures only the final stdout response, and removes the temporary directory. `Test Connection` calls `codex login status` without spending a model request.

## Skill Wrapper Guidance

A reusable skill only needs a concise `SKILL.md` plus a deterministic script or command template that points to this repository or the release binary. Instruct the skill to:

- extract before any mutation;
- identify tasks by returned ID, never by fuzzy text alone;
- always pass `expectedRevision` for edit and delete;
- show the intended target before destructive deletion when the user's request is ambiguous;
- re-extract and ask for direction on a stale revision when the correct target is no longer clear.

### App Updates

Settings uses the official Tauri updater `check`, `download`, and `install` operations plus process `relaunch`. These are desktop-only operations, separate from the task CLI. `useTasks.flushPendingSave()` and `waitForPendingWrites()` must complete before install/relaunch. Updater metadata and signatures come from the public release endpoint; no GitHub token is sent by the app.

## Shiprite credential fallback

- `AppSettings.preferDianeCredentials` is optional for callers and defaults to `true` when absent. Set `false` to use Dockit's own configured key exclusively.
- `get_settings` adds `dianeProviders`, a transient array of provider IDs with a discoverable matching Shiprite key. It never returns Shiprite key values; this array is not persisted.
- Native `diane_credential_status({ provider, endpoint })` returns a boolean for the exact provider/standard-endpoint pair. It performs no writes and does not need Shiprite running.
- `test_connection` accepts optional `preferDianeCredentials` (default true), matching normal native LLM calls. When enabled, a matching file-backed Shiprite key takes precedence over Dockit's submitted/saved key; missing/unreadable sources fall back to Dockit. API authentication failures do not trigger a second-account retry.
- This preference does not change task API schemas, model choices, environment files or Keychain.

## Shiprite dispatch contract

Native command: `diane_request({action, requestId?, body?})`. Actions are `projects`, `choose-project`, `dispatch`, `status`, `stop`, `open`; all target local Shiprite's `/api/sticky-todo` on port 45173. Dispatch body: `{request_id: UUID, task_key, text, parent, steps: string[], project_id, brief?}`; `brief` (added for plan 32, omitted when empty) is `{outcome?, deliverable?, doneWhen?, inputs?: [{text, done}], dependsOn?: [taskId]}`. Persist the UUID and exact body before sending; retries must reuse both. Responses carry `session_id`, `workflow_id`, `run_id`, `project_name`, `status`, `summary`, `artifacts`, `updated_at`, and `stopping`.

Never treat network failure as run failure, Stop submission as stop completion, or a completed agent run as a completed todo. Open uses the linked desktop session. Approvals, clarification, and further work belong in Shiprite.

## Finish metadata and stopped tasks

Task extraction may include optional `finish`: `{ "doneWhen": "A colleague can create a task", "by": "2026-10-23", "originalBy": "2026-10-23", "deadlineChanges": [], "reviewReady": false }`. Deadline changes contain `from`/`to` dates (nullable) and ISO `at` timestamps. Existing text/status updates preserve metadata; the CLI does not yet edit finish fields. `stopped` is an accepted status and is intentionally not completion.

`finish` may also carry a task brief (plan 32): `"brief": { "outcome": "…", "deliverable": "…", "inputs": [{ "id": "i1", "text": "Final prices", "done": false }], "dependsOn": ["task-id"] }`. All fields are optional, empty ones are omitted, and keys a client does not know must be kept. Through Shiprite the brief is stored only when the host says so: `GET /v1/health`, `GET /v1/sync` and every `PUT /v1/sync/{key}` response (200 and 409) carry top-level `briefs: true|false`, as does the plugin's `get_tasks`. A missing `briefs` means false. On such a host a day containing `finish.brief` is refused with 422 `"Update Shiprite to save task briefs"` and nothing changes; other unknown top-level `finish` keys are refused on every host.

Desktop `push_task` accepts optional `taskSnapshot` and `parentSnapshot` Task objects in addition to its existing text arguments; snapshots preserve metadata and nested state. Moving a task does not modify `finish.by`. Promise review is a desktop interaction; agents must not infer outcome completion from finished steps alone.

Optional `finish.brief`: `{outcome?, deliverable?, inputs?: [{id, text, done}], dependsOn?: [taskId]}` (texts ≤ 5000, ≤ 200 inputs and dependencies, ids ≤ 128; keys a client does not know are kept). Every path that rebuilds `finish` keeps it. Sync hosts that can store it say `briefs: true` on their sync responses; others refuse a day carrying it with 422 "Update Shiprite to save task briefs".

Desktop `llm_breakdown` accepts optional `draftBrief: true` to return `{ "brief": { "outcome", "deliverable", "doneWhen", "inputs": ["…"] }, "subtasks": [] }`; the client fills only empty fields.

Desktop `llm_breakdown` accepts optional `suggestFinish: true` to return `{ "finishSuggestion": "One short observable outcome", "subtasks": [] }` instead of steps. The UI treats it as unaccepted placeholder text until Tab acceptance; default breakdown behavior is unchanged.

Internal desktop command `frontend_ready` accepts no arguments and acknowledges the committed shell for one-time window reveal; it does not read or mutate task data and is not a task API operation.

## Optional cloud service

The account-sync service and its versioned protocol are documented in [account-sync.md](account-sync.md). `GET /v1/health` is the public deployment health check; user-data endpoints require Firebase authentication. Local task API usage remains independent of the service.

The browser sign-in fragment accepts optional `returnTo=app` from updated Android/macOS clients. This enables the fixed token-free `todo-sticky://account-return` wakeup after confirmation; it is not an authentication API and never accepts tokens or arbitrary return URLs. Proof-bound `/v1/auth/exchange` remains required.

The hosted page now sends `/v1/auth/complete` immediately after the explicitly initiated Google account chooser succeeds; it does not require a second confirmation click. A fresh sign-in fragment in an existing tab resets the page to avoid using an older request. The identity/proof requirements and app-side sync opt-in are unchanged.

Cloud date records retain legacy blank checklist titles as strings; task size/type/status/tree constraints still apply. Conflict resolution is based on the exact reviewed local payload and cloud revision/payload, not only the date key. Both original versions are saved locally before applying a choice.


Desktop planning may attach `planning: { preferenceOrder, maximumMinutes, unavailable: [{ start, end }] }` to each task in the `llmSchedule` request. `maximumMinutes: null` permits an AI estimate; explicit budgets bound the total scheduled time for that task. Unavailable periods are excluded for all assignees. These are proposal inputs, not new persisted Task/CLI fields. The web and Mac preview requires at least one block for every unfinished selected-date task and rejects earlier work scheduled ahead of a selected-date task on the same resource. Generation and application remain separate, with stale-context and Undo protections.


Android uses the same `_h<original-text-hash>` replacement policy for generated plan steps received through sync. Its AI request carries `planning.estimates` keyed by `sourceDate/taskId` and `planning.unavailable` periods; validation enforces the same budgets and exclusions. Device-local routine schedules are not callable task-API or cloud records; their generated tasks use ordinary stable IDs and existing CRUD/sync contracts.


## Paragraph text

Task `text` may contain newlines and blank lines. Pass it as one JSON string or one quoted CLI argument; embedded checklist or date-heading text stays inside that task. Markdown writes use escaped `sticky-todo:text` JSON metadata before finish/ID comments when needed, with a readable first-line preview. Use the API to edit the complete text. Cloud sync retains its 5,000-character per-task limit.


Android `AiService.planProject(preferences, goal, window, scheduledProjectWork, existingDailyWork)` requests `steps:[{stepId?:string|null,text:string,date:YYYY-MM-DD,minutes:int}]`. Window fields are from/until/minutesPerDay/weekdaysOnly. Existing step IDs must belong to unscheduled goal steps; new actions receive local stable IDs. Validate dates, integer estimates, per-day totals and duplicate work; apply only against the captured project/notebook fingerprint. This is a client AI contract, with no new backend or native CLI endpoint.


## Desktop project proposal bridge

`api.llmProjectPlan(request)` invokes native `llm_project_plan`. Requests use `{mode: "steps" | "schedule", goal, window, tasks, scheduledStepIds, contextTruncated}`; `window` contains `{from, until, minutesPerDay, weekdaysOnly}`. Responses are `{steps: string[]}` or `{actions: [{stepId: string | null, text, date, minutes}]}`. The frontend generates new IDs and validates dates/budgets, existing step identities, duplicate work and a fresh goal/archive fingerprint before saving. Generate/Discard never creates tasks; task/goal API schemas remain unchanged.

Mac project operations persist a local recovery journal before sequential writes to existing stores. This is not a new agent-facing task database or CLI transaction command. Existing native per-date compare/backups protect edits; pending operations remain retryable with stable IDs.

### Standalone setup preparation
`diane_request` also supports `connection`, `preparation-records` (body `{scope,cursor?}`), `prepare` (body `{scope,payload}` with `action: "prepare"`) and `preparation-status` (requestId plus `{scope}`). These use only local Shiprite `/api/plugins/connection` and scoped `/api/plugins/todo/records` or `/intelligence` routes. Prepare requires a canonical source revision, execution-contract digest and known workspace candidates. Persist the request ID before sending; uncertain retries inspect the same receipt. Approved context is included after the original task in dispatch `text`; no schema change or execution happens during preparation/editing; explicit Start sends the edited setup.

The Todo dashboard accepts `POST /todo-reviews/clear` under its meeting-monitor prefix. Send `through` from the review sequence with `meeting_id` for one meeting, or the returned page head for all reviewed meetings. The list reports cleared rows with zero available suggestions.


## Interface language and native menu refresh

`set_interface_menu` is a local Tauri presentation command. The client submits translated `toggle`, `quit`, `about`, `hide`, `hideOthers`, `edit`, `copy`, `paste` and `tray` strings. The tray template retains `{0}` for the active shortcut. Notebook APIs continue to exchange stored task text, date keys, status identifiers and existing revisions. [Language contract](plans/24-interface-languages.md)
