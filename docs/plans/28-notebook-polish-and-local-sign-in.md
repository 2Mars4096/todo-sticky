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
- [ ] 4. Owner follow-ups (2026-12-01): fewer separating lines, nested drag/indent/outdent, long-text clamp, Mermaid, calmer errors, copy as checklist, Finished list.
- [ ] 5. Release APK 3.0.x and verification.

## Decisions
- “Dots inside a task” read as the six-dot step grips, which sat 12 px (phone) / 20 px (web) right of the task grips. Vertical centring was already correct at 1×; the phone chevron drifted 4.6 px at 1.3× text and is now centred.
- The web step rule moved from the grip column to x = 41 px, directly below the parent checkbox.
- The web known-account hint stores only uid, email and display name in localStorage; Firebase keeps the credential in IndexedDB.

## Notes
- Startup before this change. Phone: `main` → `StickyStore.initialize` (file read and JSON decode on the UI isolate, spinner) → `CloudSyncController.initialize` (secure-storage session read, no network). The session was never cleared by network failures, but the Account screen showed a disabled Continue with Google until it finished, and a pending task link could open the Account screen before the session was read. A revoked refresh token left a dead session. Web/Mac: `useCloudSync` → `connectAccount` fetched `/api/connected-apps/config` from the network first (20 s timeout), then initialized Firebase Auth (IndexedDB persistence) and waited for `authStateReady` (which also reloads the user over the network). Offline or slow, the panel showed the sign-in button and task links opened sign-in.
- Evidence: [phone before](../reviews/28-notebook-polish/phone-steps-before.png), [phone after](../reviews/28-notebook-polish/phone-steps-after.png), [web before](../reviews/28-notebook-polish/web-steps-before.png), [web after](../reviews/28-notebook-polish/web-steps-after.png), [web 360 px](../reviews/28-notebook-polish/web-steps-after-360.png).
