# 29: Release review, cross-device fixes and ink on paper

**Status:** in-progress
**Goal:** Decide what is ready for early access and public release, close the known P0 bugs, and give web and Mac the same tactile notebook as the phone without changing how it works.

## Tasks
- [x] 1. Merge the uncommitted translation review with the current clients ([plan 24](24-interface-languages.md#merge-with-current-clients--2026-12-12))
- [x] 2. Fix the P0 bugs from [plan 27](27-phone-release-polish.md#p0-before-public-release)
- [x] 3. Walk through web, the Mac bridge and an installed Android build; fix what does not connect
- [x] 4. Bring the phone's notebook language to web and Mac
- [ ] 5. Acceptance that needs accounts, certificates or physical devices (see P0 below)

## Verdict

| Platform | Early access | Public release |
| --- | --- | --- |
| Android | Ready after a signed build of this revision | Not yet: store listing, deletion path, real-account and device checks |
| Web | Ready after a deploy of this revision | Not yet: signed-in acceptance and a Dockit privacy policy |
| Mac | Personal installs only | No: there is no Developer ID certificate, so a download is blocked by Gatekeeper |
| iPhone | Simulator only | No: no signing team, physical install or working app links |

The core mechanisms are complete: dated nested tasks, carry-over, goals with linked steps, routines, constrained day planning with preview and undo, Focus with history, search, conflict-reviewed sync, meeting follow-ups and Shiprite assignment. More templates, destinations, providers or languages are content. Three mechanisms are still missing, and none blocks early access:

1. **Reminders.** Nothing alerts at a deadline or at the end of a Focus session while the app is closed.
2. **Synced routine schedules.** Each device keeps its own, so a routine has to be set up on each one.
3. **Account and data deletion.** Today this is an email request. Both stores expect a path from inside the app.

## Fixed

### Across devices
- An untouched daily routine task gives way to the copy finished, edited or skipped elsewhere. Finishing a routine on the phone and then opening the Mac used to raise a conflict. Deleting today's routine task skips it: the stopped task stays in the saved day, hidden from the list, so no other device brings it back.
- Routine task ids always fit the 128-character sync limit. A goal id of 37 to 40 characters used to exceed it and stop sync.
- A task moved to another day stays linked to its Shiprite assignment. Each device remembers the recipient and original date, and the task row shows the last known status. Another device still has to open the assignment once, because the sync schema has no field for it.
- A phone notebook that is readable but fails validation offers **Open previous save**. Nothing is replaced until it is chosen, and the rejected file is kept.

### Web and Mac
- Completing a parent finished every step with no way back. It now shows the same Undo receipt as the phone and restores each step, keeping edits made since.
- A new task scrolls into view; in a small window it could land below the fold unseen.
- Focus planets were almost black. The sun used physical distance falloff at an intensity meant for none, so only ambient light reached them. Hard translucent shells around the sun are now a soft glow.
- A lost connection reads as a sentence instead of "Failed to fetch". Search, Progress and Finished show readable dates instead of `2026-12-12`.
- The Routines label no longer spills out of its rail, due dates align with outcomes, and the language and Shiprite buttons match their neighbours.

## Visual direction

*The working note, written with ink.* It extends the phone's direction instead of adding a second one, and lives in `web/src/styles/ink-and-paper.css`.

- Paper grain on the Paper material only, the amber desk-calendar stamp, and a ring for the part of the day that is done.
- Finishing draws an ink stroke across each line of the title. A new task is washed with fresh ink once. Another day slides in from the side it lies on. Receipts are ink-dark.
- Motion confirms a change the person just made. Nothing animates on load, and reduced motion removes all of it.
- The phone keeps its design. Menus and selected tabs use notebook amber instead of the generated pink.

## What makes people angry about similar apps

Reddit refused automated reading, so this rests on vendor forums, Hacker News and reviews, not on Reddit threads. Links are the ones read.

| Complaint | Dockit |
| --- | --- |
| [Finished recurring tasks return](https://techcommunity.microsoft.com/discussions/to-do/recurring-tasks-in-todo-dont-go-away-when-clicked-off/1207988) and [sync duplicates tasks](https://techcommunity.microsoft.com/discussions/to-do/to-do-duplicating-tasks/4035844) | Fixed above and covered by shared merge fixtures. A real two-device run is still P0. |
| [Undo is missing or unreliable after a stray tap](https://forum.asana.com/t/undo-button-works-sporadically/1062739) | Fixed on web and Mac; the phone already had it. |
| [A small drag error turns a task into a subtask](https://techcommunity.microsoft.com/t5/microsoft-to-do/no-way-to-undo-accidentally-moving-a-task-to-a-subtask/m-p/3414357) | The destination is named while dragging, and one Undo restores it. |
| [Reminders arrive late or never](https://techcommunity.microsoft.com/discussions/to-do/to-do-task-reminders-not-always-working/2082879) | Dockit has no reminders and must not imply them. P1. |
| [An account is required before trying the app](https://hn.nuxt.dev/item/40877708) | Everything local works signed out. |
| [Slow opening with a long history](https://techcommunity.microsoft.com/discussions/to-do/finding-to-do-slow-recently/1421916) | Not measured with thousands of tasks. P1. |
| [Exports leave out history](https://static.toodledo.com/forums/2/28231/-126267/read.html) | Full JSON export and restore; Markdown files on Mac. |
| [Childish or blocking celebrations](https://forum.asana.com/t/how-to-turn-off-childish-unicorns/578094) | One 300 ms stroke that never blocks input. |

## Roadmap

### P0: before public release
- [ ] Real account: sign in, sign out, switch, and an offline edit on two devices that ends in a reviewed conflict.
- [ ] Mynit suggestion → Dockit task → Shiprite assignment → status back, with test records.
- [ ] Mac: Developer ID certificate, notarization, and an update from 2.1.16 through the Sticky Todo → Dockit rename, with a rollback. `npm run release` publishes to existing users at once, so test this first.
- [ ] iPhone: signing team, a physical install, and an `apple-app-site-association` file that lists Dockit. The live file is empty.
- [ ] Android: an app bundle for Play, and `assetlinks.json` entries for Dockit. The live file lists only the Diane app.
- [ ] Account and data deletion started in the app, a Dockit privacy policy covering tasks, sync, AI providers and meetings, and a check of Apple's login rules for Google sign-in.
- [ ] VoiceOver, TalkBack and large text on the signed builds.

### P1: early access
- [ ] Deadline reminders and a Focus end alert scheduled with the system.
- [ ] Synced routine schedules and assignment links, once the sync schema can carry them.
- [ ] Opening time and typing with 5,000 tasks; smaller web chunks.
- [ ] Meeting follow-ups: choose the date and goal when adding.
- [ ] Repair the 21 stale browser checks and run them in CI.

### P2: later
- [ ] Capture from the home screen, templates, more Focus destinations.

## Decisions
- No change to the sync schema: the production service rejects unknown fields, so the fixes use statuses and merge rules every installed version already understands.
- An older client that deletes a routine task still removes it outright, so it can return until that client is updated.
- The everyday translation check follows the code around each message. Fingerprints of whole files belong to the release check.

## Verification
- `npm test` (37 suites, including the merge fixtures for routines and the history fixture for completion Undo), `npx tsc --noEmit`, `npm run build:frontend`, `npm run check:translations:release`, 77 plugin tests and the plugin type check pass.
- Pinned Flutter 3.47.8: `flutter analyze` is clean and 229 tests pass, including the routine skip, routine id length, previous-save recovery and moved-assignment tests.
- Rust: 46 tests pass. The Mac bundle was not signed or installed; this Mac has no Developer ID certificate.
- Browser, against the dev server with the test bridge: parent completion and its Undo, the receipt leaving after 8 s, a daily routine skipped, undone, skipped again and still skipped after a reload, a signed-out notebook surviving a reload, no motion with reduced motion, and the header at 340 px in all nine languages, with no page errors.
- Android Preview build on the `pipedreams_release_20261126` emulator: added tasks, completion and Undo, a daily routine, **Skip today** and Undo, Goals and Focus, by touch. The release-signed Dockit already on the emulator was left untouched.
- iPhone: `flutter build ios --simulator --debug` succeeds. Not installed, and no device build.
- The 24 Playwright checks in `tests/browser/check-*.cjs` are not in CI. Against main and this branch alike, 3 pass and 21 fail at the same steps: their fixtures expect labels and markup from before recent changes. Results are identical, so this review adds no regression, but those checks need repair before they can guard anything. Follow-up: [plan 30](../history/releases-and-upkeep.md#30-browser-checks-in-ci).
- Not verified: real accounts and sync, Shiprite and Mynit services, physical devices, screen readers, signed updates.

Screens: [web, compact](../reviews/29-release-review/web-compact.png), [receipt](../reviews/29-release-review/receipt.png), [Focus](../reviews/29-release-review/focus.png), [Android routine skip](../reviews/29-release-review/android-routine-skip.png).
