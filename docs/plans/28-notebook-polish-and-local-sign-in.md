# 28: Notebook Motion, Alignment and Local-First Sign-In

**Status:** in-progress
**Goal:** Remove phone and web animation lag, align step grips with task grips, and open the saved account locally before any network check.

## Tasks
- [x] 1. Animation lag
  - [x] 1-1. Phone: encode each save once on the UI isolate; validate and write the file on a background isolate; load on a background isolate.
  - [x] 1-2. Phone: no second notebook rebuild after a successful save; sync listener skips notifications without a new revision; memoized sync fingerprint per revision.
  - [x] 1-3. Phone: earlier-step search only for expanded tasks, in one pass instead of one notebook scan per earlier task.
  - [x] 1-4. Phone: paper grain, page turn and Undo receipt paint in separate layers; theme built once per material.
  - [x] 1-5. Web/Mac: drag measurement once per frame and re-render only when the drop marker moves; no `transition: all` on checkboxes; no animated sidebar widths.
- [x] 2. Step grips share the task grip column (phone and web); chevron centred on the first line at every text scale.
- [x] 3. Local-first sign-in
  - [x] 3-1. Phone: Account screen shows a progress line instead of sign-in while the saved session is read; pending task links wait for it; only Google rejecting the refresh token ends the session.
  - [x] 3-2. Web/Mac: remembered service configuration opens Firebase Auth immediately; remembered account is shown (never sign-in) while restoring or offline, with Reconnect.
- [x] 4. Owner follow-ups (2026-12-01)
  - [x] 4-1. Fewer lines: no rule between phone tasks or below the drawer header; web capture, album rows, archive results and outcome review use spacing.
  - [x] 4-2. Nested moves. Phone: sideways drag (right nests under the task above, left moves out a level), menu and accessibility actions, cycle and 12-level checks, Undo that refuses to overwrite later edits. Web/Mac: drop onto a task's middle to make it a step, drag a step out beside a task, Alt+Arrow Right/Left on the grip, and Indent/Move out actions.
  - [x] 4-3. Long notes clamp to five lines with a Show more / Show less text button.
  - [x] 4-4. Mermaid: web/Mac draw ```mermaid blocks with the bundled, lazily loaded mermaid 12.3; a parse error keeps the source with a short note. The phone shows the source in a labelled block.
  - [x] 4-5. Errors: background sync failures from network, timeouts, 429 or 5xx show one calm status and retry with backoff (5 s, 15 s, 45 s … 5 min); Sync now retries immediately; 401 asks to sign in again; an unreachable account service is an offline state, not an error.
  - [x] 4-6. Copy as checklist: task and steps as a two-space Markdown checklist (`[x]`, `[~]`, `[?]`, `[-]` read back by the importers); browsers also receive HTML. A brief Copied status confirms.
  - [x] 4-7. Finished: phone drawer and web/Mac action bar open completed work, newest day first; open a row to reopen it.
- [x] 5. Release APK 3.0.2 (2049).
- [x] 6. Keep the expanded task's ⋯ (More task actions) on the same line as its other buttons on every phone width; release APK 3.0.3 (2050).
- [x] 7. Indent step grips with their checkboxes at every level, one grip-to-checkbox gap (phone and web/Mac); release APK 3.0.4 (2051).

## Decisions
- Tasks carry no completion time; Finished shows the notebook day. Adding a timestamp would change the sync schema.
- The web notebook shows one step level, so it nests only tasks without steps and never under a step; the phone supports full depth.
- Phone Mermaid uses a source fallback: drawing would need a WebView dependency in the APK.
- The owner meant the ⋯ More task actions button: the six buttons sat in a `Wrap` from the text column and needed about 392 dp, so on 360–384 dp phones (and with large text) ⋯ fell onto a line of its own. `TaskActionRow` now gives each button an equal slot of 40–52 px on one line and, only when that still does not fit, starts the row nearer the checkbox. Earlier, the request had been read as the six-dot step grips, which sat 12 px (phone) / 20 px (web) right of the task grips. Vertical centring was already correct at 1×; the phone chevron drifted 4.6 px at 1.3× text and is now centred.
- The web step rule moved from the grip column to x = 41 px, directly below the parent checkbox.
- The web known-account hint stores only uid, email and display name in localStorage; Firebase keeps the credential in IndexedDB.

## Notes
- Startup before this change. Phone: `main` → `StickyStore.initialize` (file read and JSON decode on the UI isolate, spinner) → `CloudSyncController.initialize` (secure-storage session read, no network). The session was never cleared by network failures, but the Account screen showed a disabled Continue with Google until it finished, and a pending task link could open the Account screen before the session was read. A revoked refresh token left a dead session. Web/Mac: `useCloudSync` → `connectAccount` fetched `/api/connected-apps/config` from the network first (20 s timeout), then initialized Firebase Auth (IndexedDB persistence) and waited for `authStateReady` (which also reloads the user over the network). Offline or slow, the panel showed the sign-in button and task links opened sign-in.
- Evidence: [phone before](../reviews/28-notebook-polish/phone-steps-before.png), [phone after](../reviews/28-notebook-polish/phone-steps-after.png), [web before](../reviews/28-notebook-polish/web-steps-before.png), [web after](../reviews/28-notebook-polish/web-steps-after.png), [web 360 px](../reviews/28-notebook-polish/web-steps-after-360.png).
- Release check (3.0.2, 2049): ARM64 APK signed with the original certificate (`1940ced6…`), v2 scheme verified, `zipalign -c -P 16 4` passed, versionCode 2049. Not installed: the shared `pipedreams_release_20261126` emulator was in use by another session.
- Cleanup: removed the Vite `dist/` output and the temporary `phone/android/key.properties` copy. Kept the worktree `node_modules` (a local install that includes mermaid; the Dropbox checkout's modules lack it) and the APK under `phone/build/`.
- Release check (3.0.3, 2050): `task_actions_row_test.dart` failed on 3.0.2 at 320, 360 and 384 dp (⋯ 50 px lower) and passes now; 200 phone tests and analysis pass. Same certificate (`1940ced6…`), 16 KB aligned, SHA-256 `5d0a0c3d…`. Installed over 3.0.2 on the `pipedreams_release_20261126` emulator set to 360 dp: ⋯ now shares the line and opens its menu ([before and after](../reviews/28-notebook-polish/phone-actions-360-before-after.png)). The sample task was deleted and the display density reset.
- Step grips (3.0.4, 2051): the owner wants grips to indent with their steps and keep the task row's grip-to-checkbox gap. This reverses the earlier shared grip column (item 4, decision above). Phone: each level moves grip and checkbox 20 px right; `task_row_alignment_test.dart` checks two and three levels and fails on 3.0.3. Web/Mac: the step grip sits under the parent checkbox (20 px at 460 px wide, 16 px at 340 px), 11 px from its checkbox, as on tasks; `check-checkbox-alignment.cjs` now sets an English locale (it timed out under the Chinese system locale) and checks the indent and gap, failing on the previous stylesheet (27 vs 11 px). 201 phone tests and analysis pass. Same certificate, 16 KB aligned, SHA-256 `f0c83b85…`. Emulator at 360 dp with three levels: [phone](../reviews/28-notebook-polish/phone-grips-indented-360.png); [web before and after](../reviews/28-notebook-polish/web-grips-indented-460-before-after.png). Sample task deleted and density reset; the intermediate 3.0.2 root backup was removed (3.0.3 is the rollback).
- Deeper levels (same day): the phone draws every level through `TaskTile`, so tiers 2–4 already follow the rule in 3.0.4. `task_row_alignment_test.dart` now opens four levels and checks each grip 20 px further right with the same gap, and that an only child with no grip keeps its checkbox in place; it fails on 3.0.3. Web and Mac draw only one step level and their edit, toggle, delete and reorder handlers reach only one level down, so phone-made tier-2 steps do not show there.
