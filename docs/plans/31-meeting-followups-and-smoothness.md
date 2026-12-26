# 31: Shorter meeting follow-ups and instant, smooth reactions

**Status:** in-progress (host deployed; web and Android released 2026-12-14; Mac rebuild and device checks pending)
**Goal:** Meeting follow-ups read as short to-dos and stop lingering, and every tap shows its result at once without jumps or freezes.

## Tasks
- [x] 1. Meeting follow-ups (with Mynit plan 100, [meeting-summary#7](https://github.com/2Mars4096/meeting-summary/pull/7))
  - [x] 1-1. The analyzer adds a short `title` per action; Dockit shows it and puts the fuller wording beside the transcript (web, Mac, phone, Shiprite plugin).
  - [x] 1-2. Skips (and Undo) are queued to `POST /todo-reviews/skip`, so the account's other devices hide them; rows honor the server's `skipped`.
  - [x] 1-3. The host stops listing reviews older than 14 days.
  - [x] 1-4. Deploy the host first, then the clients; an older host answers 404 to skips and they stay on the device. Host live 2026-12-13 (Mynit plan 100); web and Android 3.0.9 (2056) released 2026-12-14. Mac not rebuilt yet.
- [x] 2. Speed and smoothness review: two read-only passes (web/Mac/plugin and phone), 12 findings each.
- [x] 3. Fixed now
  - [x] 3-1. Phone: a row tap opens at once; double tap still edits (no `onDoubleTap` hold).
  - [x] 3-2. Phone: Undo appears again for a second identical action (`undoSerial`).
  - [x] 3-3. Phone: the compact header follows the keyboard opening and closing.
  - [x] 3-4. Phone: row goal lookups use one index per store revision.
  - [x] 3-5. Phone: the sideways level drag moves only the row's slide, not a full row rebuild.
  - [x] 3-6. Web/Mac: a reload of the shown day (sync pull, file change) keeps rows mounted, open and scrolled; file events are debounced 120 ms.
  - [x] 3-7. Web/Mac: a sync pull unlocks the screen once today is reloaded; earlier days are scanned behind it.
  - [x] 3-8. Web/Mac: the sync change key is serialized only when the notebook changes, not every render.
  - [x] 3-9. Web/Mac and plugin: saves skip past days without carried rows.
  - [x] 3-10. Plugin: date, page and project navigation never wait behind suggestions, albums or a move.
- [x] 4. Remaining findings, web/Mac/plugin
  - [x] 4-1. Deleting a goal, routine or project acts at once with an Undo receipt instead of a confirm dialog. Web/Mac save the delete and Undo restores the item in place; the plugin holds the delete until the receipt closes, the panel closes or the page is hidden.
  - [x] 4-2. One add field: the end-of-list "Add task..." field is gone; "What needs doing?" stays (same paragraph and Ctrl/Cmd+Enter behavior).
  - [x] 4-3. Step suggestions run per task (several at once), show only on their row, no longer disable Plan or Albums or push the list down, and come with "Suggested steps added · Undo".
  - [x] 4-4. Sync: when neither the notebook nor the cloud changed, a check skips reading local history; a full pass still runs after 20 quick checks.
  - [x] 4-5. Search, Progress and Finished show the last history read at once and refresh it behind; goal edits no longer reread history; search text is lowercased once per row and the list follows typing a moment later.
  - [x] 4-6. Plugin goals queue changes in order, so a second edit no longer fails while the first saves, and the panel stays enabled.
  - [x] 4-7. Move to tomorrow hides the row at once (storage order unchanged); a failed move brings it back with its notice.
  - [x] 4-8. Plugin navigation no longer waits behind suggestions, albums or a move (done in 3-10).
  - [x] 4-9. Smaller items: drawn Mermaid diagrams are cached by source (no source flash or height jump on remount); the Focus progress bar and route marker move by transform; Shiprite status is saved and redrawn only when it changes, or once a minute for the check time.
- [x] 5. Remaining findings, phone (a helper did most of this and stopped on a network error; reviewed and finished here)
  - [x] 5-1. Deleting a goal or routine, removing a goal step and discarding a Focus session act at once with Undo; Goals and Focus show the receipt (`StoreUndoOverlay`).
  - [x] 5-2. Leaving the task editor saves with "Task edited · Undo"; Cancel still discards.
  - [x] 5-3. Ticking a task with an outcome completes it at once (Undo takes it back); Revise is Edit, Stop is in the row menu.
  - [x] 5-4. Tabs stay mounted in an `IndexedStack`; hidden tabs pause their animations and give up focus, so drafts, open rows and running suggestions survive.
  - [x] 5-5. Step suggestions run from the store (`suggestSteps`), so they outlive their row; steps are added at once with Undo, only to the unchanged task; failures show on the row. A task deleted meanwhile gets nothing and no error.
  - [x] 5-6. A row closed while closed rows are hidden shows its ink strike, then folds away (`LeavingRow`) instead of vanishing.
  - [x] 5-7. Drag auto-scroll runs on a frame ticker scaled by elapsed time.
  - [x] 5-8. Sync off or signed out no longer serializes the notebook on every change.
  - [x] 5-10. Deleting a goal from its menu no longer reopens the keyboard over the Undo receipt (the add field gives up focus when the menu opens). Found on the Android emulator.
  - [x] 5-9. Not kept: animating the open row's height with `AnimatedSize`; it relaid out during drags and broke the disclosure's own reveal (see bugs).
- [ ] 6. Streaming
  - [x] 6-1. Phone (Android first; iPhone shares the code): with the user's own OpenAI-compatible or Anthropic key, step suggestions stream; each finished step shows greyed on the row as it is written, and the steps are added with Undo when the answer completes. Gemini and providers that ignore streaming answer in one piece.
  - [x] 6-2. Web/Mac: the same for direct providers through the Rust bridge (`llm-stream` events carry the text so far; `partialSteps` in `aiStream.ts`). Checked by `check-streaming-steps`.
  - [ ] 6-3. The signed-in pipedreams agent: needs a streaming route on the shared host (Dockit plugin backend and Shiprite's model layer).
  - [x] 6-4a. Phone plans: finished blocks list on the plan screen while the plan is drafted; Apply appears only after the whole plan is checked.
  - [x] 6-4b. Mac plans: finished blocks list in the plan preview while drafted (`llm_schedule` with `streamId`, `partialObjects`); Apply waits for the whole plan. Checked by `check-streaming-steps`.

## Decisions
- Keep double tap to edit (README workflow): the first tap acts at once and a second tap within the double-tap timeout opens the editor.
- The sync lock stays until today's tasks are reloaded. Releasing it before would let an edit to the pre-pull list overwrite the downloaded day.
- Server-side expiry instead of a "Show older" control: the meeting stays in Mynit, so nothing is lost and there is no extra control.
- Undo is preferred to confirmation wherever the change can be put back. The plugin cannot recreate a deleted server record, so it defers the delete instead.
- Plugin step suggestions keep their review panel; web/Mac add suggestions directly with Undo, as before.
- Project schedule and AI settings still wait for their save before closing: they keep Retry on screen, and credential writes must finish.

## Notes
- 2026-12-13 Mac: no screen control was used. The same interface is covered by the 24 browser checks; 46 native Rust tests pass and the CLI created and read a task with a step in an isolated folder. iPhone simulator (Chinese UI): translated completion receipt, saving by tapping outside the editor, and drag-to-dismiss being off were checked; more iPhone checks are deferred.
- 2026-12-13 Android emulator (Pixel 9a image, debug build of this branch): instant row tap, double-tap edit, editor save with Undo, keyboard-aware header, instant completion with a receipt that reappears, folding rows, tab draft kept, goal delete with Undo all checked by touch.
- A skip in flight during a reload is sent again; repeating a skip or restore is harmless on the host.
- A host without the skip route answers 404; web and phone keep the skip on the device without an error.
- Checks: `phone/test/task_row_tap_test.dart` (fails on the previous row code), new skip cases in `phone/test/meeting_followups_test.dart` and `tests/browser/check-meeting-followups.cjs`; `check-today-first-planning` waits 400 ms for the debounced file reload.
