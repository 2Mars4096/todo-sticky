# 24. Dockit interface languages

**Status:** completed for local language implementation. Physical iPhone installation remains in [client delivery](23-dockit-transfer.md).

**Goal:** Use the chosen interface language across the standalone notebook, Mac menus, phone apps, owned sign-in page and embedded workbench, keeping authored records intact.

The available choices are English, Simplified Chinese, Traditional Chinese, Cantonese, Japanese, Korean, French, German, Spanish and Portuguese. The standalone globe offers the device default or an explicit preference. The embedded module inherits its host's language.

## Five verification reviews

| Review | What was checked | Evidence and limits |
| --- | --- | --- |
| 1. Source and data boundaries | Inventoried 1,361 unique source messages across 108 files. Calls comprise 1,034 web/Mac, 607 embedded, 548 Flutter and 14 standalone sign-in sites. Wrapped code-owned UI strings and positional arguments. | The model received public program text through localhost only. An authored task literally named “Delete” and a mixed-script draft stayed unchanged when switching languages. |
| 2. Language quality | Checked 12,249 translated values across nine target locales for empty copy, missing keys, extra keys, misplaced placeholders and model artifacts. Reviewed frequently used actions, restoring a notebook, permissions, receipt states and brand names. | Reused matching local catalogs and the local HY-MT model; corrected flawed phrases and normalized Chinese scripts locally. The checks cover all catalog entries. Human native-speaker proofreading of every translation is outstanding. |
| 3. Interaction and layout | Selected each language from the actual globe in Chromium at 340px and 1100px. Tested fr-CA default, a retained draft, Portuguese after reload, localized settings, labels and globe geometry. Exercised all ten choices on Android and iPhone Flutter layouts. | Cantonese application copy is separate. Used Hong Kong Chinese for framework calendars/date data without a native Cantonese delegate. Corrected an observed French fallback and CJK date ordering. [Compact browser](../../output/interface/notebook-340-yue.png) · [Portuguese settings](../../output/interface/settings-340-pt.png). |
| 4. Native and storage | Android installed over the preceding signed preview on a synthetic emulator. French persisted after process restart, Cantonese opened, and original task trees, goals, focus and routines were preserved. Restored the prior preference. Rust compiled the localized Mac application and tray menus. | [Installed French](../../output/interface/installed-android-fr.png) · [Installed Cantonese](../../output/interface/installed-android-yue.png). A physical iPhone and its system document picker were unavailable. Xcode reported the iOS 26.4 platform missing. Operating-system dialogs and external-service error details can use their issuing system’s language. |
| 5. Package and compatibility | Used the real Shiprite-vendored **0.1.19** archive as the behavior baseline for producer **0.1.21**. Retained all 80 baseline paths and all 13 upstream test sources byte-for-byte; preserved the original public exports, host contract, dependency list and permissions. | Fifteen embedded test suites passed (75 tests), including live host language changes with a retained draft. The producer adds localized source and compiled ESM while retaining the original task editor, weekly-document editor/review, settings and execution APIs. [0.1.21 package](../../output/interface/diane-app-todo-plugin-0.1.21.tgz). |

## Rebuild

1. From the product root, run `node scripts/translations/audit-interface.cjs`, then `python3 scripts/translations/sync-interface.py` to verify the source inventory and generate Flutter, sign-in and package lookups.
2. Run `npm test`, `npm run build:frontend` and the normal Mac and Flutter client builds. English uses the source messages. The nine locale files each contain every source key.
3. In `plugin/`, run `npm run typecheck`, `npm run build`, `npm test -- --run` and `npm pack --offline --ignore-scripts`. Versioned producer inputs are in the product tree and work without the original staging folder. The tarball contains both `dist/index.js` / `dist/index.css` and source exports.
4. When copy changes, run `node scripts/translations/audit-interface.cjs --update-inventory`, update each translated catalog and rerun the checks above.

The 0.1.19 baseline tarball SHA-256 is `c7dbf208c3088c60b63518824b0d1d6bc4cfe278dd359eae16d81488d5549bd0`. The reviewed 0.1.21 local tarball SHA-256 is `dddf7e7599b996312950761dc1a4ef33ecffef11b096e4d863b32b40fdf4ce1c`.

## Final checks

The source audit reports zero missing, extra, empty or invalid-placeholder values for every target locale and zero known model-instruction artifacts. Some entries legitimately match the English spelling (for example product names, file paths and international technical abbreviations). No runtime translator is needed.

All 33 Node suites, 75 embedded tests and 153 Flutter tests passed; one existing Flutter test remained skipped. TypeScript, the plugin typecheck and the focused Flutter analyzer passed. The final Android preview APK SHA-256 is `8df70f3f071167af88e38a5fffc3fa2e04b962ed54124cd26b04a5c617024a15`. Reopening it in French used a newly captured accessibility tree and a painted notebook screenshot after force-stop. [APK](../../output/clients/Dockit-debug.apk) · [Mac app](../../output/clients/Dockit.app).

## Contextual follow-up — 2026-11-26

**Branch:** `codex/contextual-translations-20261126`. Source and local package changes; no publication or installation by this review.

- [x] Review all 1,388 active messages in all nine target locales against their actual controls, state transitions and consequences. Separate rest breaks, focus sessions, task status, recipients, date/count placeholders, save/sync, approval and deletion meanings.
- [x] Replace fragmented deadline, archive, backup, count and scheduling text with complete templates; preserve authored records and external identifiers. Translate closed task, sync-stage, planet and conflict vocabularies only at the display boundary.
- [x] Add source-consumer/translation fingerprints, exact placeholder and generated-copy checks, raw-copy detection, production-source inventory and pull-request CI.
- [x] Independently extract Flutter calls with the Dart analyzer: 39 files, 538 unique literal keys, zero missing catalog keys or parse errors. Explicitly classify six dynamic calls and three protected brand/URL literals; source/extractor changes invalidate the snapshot.
- [x] Pass 35 Node suites, 77 embedded tests, 175 Flutter tests (one optional preview skipped), 10 context-guard and nine AST-guard tests; TypeScript, frontend and embedded production builds pass. Existing frontend chunk-size warning remains.
- [x] Exercise 180 compact web and 110 embedded state visits across ten language choices, with zero route gaps. Twenty narrow/wide reconciliation-layout cases pass with authored drafts unchanged.
- [x] Build a fresh local embedded producer archive and source-hash receipt in `output/contextual-translations-20261126/producer-dockit-v1/` for Shiprite integration.
- [ ] Finish host integration verification and installed Mac/iPhone/Android acceptance for this exact source revision. Source-context review and browser fixtures do not establish physical-device or native-speaker acceptance.

`scripts/translations/translation-contexts.json` records every reviewed meaning, source-consumer hash and translation hash. Each review is tied to the lines around every use of its message and to its nine translations, so a change there invalidates it and unrelated edits in the same file do not. After examining all consumers, record only that key with `python3 scripts/translations/check-translation-contexts.py --record-reviewed 'KEY'`. Inventory generation never approves a translation.

`npm test` and the Translation coverage workflow run `npm run check:translations`. Before a release, run `npm run check:translations:release` on the exact revision: it also requires a review for every message, an unchanged production source inventory (`--record-sources` after inspecting raw text) and a current Dart analyzer snapshot.

Edit only `phone/assets/interface/*.json`; regenerate with `python3 scripts/translations/sync-interface.py`. `--check` verifies Flutter, sign-in and embedded byte parity. Distinct meanings require distinct source phrases. Arbitrary OS/provider diagnostics and authored content are preserved, not blindly translated.

The Dart snapshot is `scripts/translations/dart-translation-ast.json`. Run `scripts/translations/extract-dart-translations.dart` using the matching Flutter SDK's analyzer package configuration with `--root=phone/lib --callee=ui,tr,_report --argument-index=tr:1 --exclude=interface_labels.dart`. Review the resulting literal, dynamic and raw candidates before updating the snapshot and file hashes; `scripts/translations/check-dart-translation-ast.py` checks freshness in ordinary Node/Python CI. The working SDK here is Flutter 3.47.8 (Dart 3.13); the older PATH SDK cannot consume this checkout's package configuration.

Evidence lives under `output/contextual-translations-20261126/`: `browser-final`, `layout-final`, `dart-ast.json` and the producer receipt. Historical checks above describe earlier revisions, not this branch's installed-client status.

### Merge with current clients — 2026-12-12

- [x] Merged the review with `main` at `6a541a7` (Android 3.0.8). 1,440 active messages: 1,117 reviews carried over because the code around them was unchanged, 150 re-read at their new call sites, and 61 new messages reviewed in nine locales.
- [x] Unified mixed terms: project (项目 / 專案), Portuguese step (etapa) and goal (meta), Korean nesting level (수준). Corrected wrong or stiff labels found on the way, and removed full stops that the English labels do not have.
- [x] Replaced the whole-file fingerprints in the everyday check. They marked 727 reviews stale after unrelated edits and would have failed every later build.
