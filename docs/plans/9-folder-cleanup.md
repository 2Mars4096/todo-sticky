# 9: Folder cleanup

**Status:** completed
**Goal:** Remove disposable local clutter and explain retained folders without losing code, configuration, data or delivery evidence.

## Tasks
- [x] 1. Inventory root/hidden directories, scripts, Git state and linked checkouts.
- [x] 2. Remove only reproducible compiler/bytecode caches, selected Finder metadata and the empty editor directory.
- [x] 3. Preserve unmerged checkout, recovery data, installed dependencies, native binaries, bundles, rollback copies and current deployment/APK work.
- [x] 4. Ignore local worktrees and document the folder/script map.
- [x] 5. Verify tracked-source preservation and documentation changes.

## Decisions
- Keep `.worktrees/today-first-planning`: its clean branch contains an unmerged commit, `8aee543`.
- Retain conventional file names and paths used by package scripts, CI and tooling.
- Preserve pre-existing uncommitted account/deployment/APK changes.
- Acquire existing Cargo profile locks before cache deletion; no application behavior changed.

## Notes
- Removed approximately 11.03 GiB of allocated cache files. `git diff --check` passes; linked checkout remains clean and protected paths remain present.
- See [folder guide](../folder-guide.md) for retention and regeneration rules.
- Full application tests are unnecessary for cache/documentation-only changes; subsequent native builds regenerate caches.

## 2026-11-10 consolidation

- [x] Inventory all 558 tracked paths by role, references, exact-content duplicates and plan status; inspect local root directories separately.
- [x] Merge 79 completed micro-plans into 10 existing feature/implementation records with stable anchors; preserve active plans and the Star Focus design lock.
- [x] Merge plugin module documentation into its package README; remove unused entry/build aliases, empty shared scaffold and unused Tauri mobile icon exports.
- [x] Use canonical phone paths in CI/docs; remove redundant ignore rules and obsolete TypeScript include; point Vite alias directly at web source.
- [x] Remove disposable browser snapshots/logs and selected Finder metadata; preserve all local data, delivered artifacts, dependencies and unmerged worktree.
- [x] Verify regression suites, frontend/plugin builds, native configuration, phone checks and document links.

### Retention decisions

- Keep desktop/src-tauri: conventional Tauri project layout; keep root src-tauri for CLI discovery/release tooling and src for existing test fixtures. Desktop package/dist symlinks resolve native version and frontend assets.
- Keep Android Kotlin/resource and Python namespace nesting: required by platform/package contracts.
- Keep standalone and embedded UI modules separate: the plugin ships independently with React 19/host services; standalone uses React 18/Tauri. Identical pure modules are audited but merging package ownership would change the release contract.
- Keep tests/fixtures and tests/helpers: shared test data/loaders. Keep demo GIF/MP4 pairs: README playback and downloadable demonstrations are distinct uses.
- Keep PRODUCT/DESIGN, live docs, recovery plans, provenance and licenses: they carry different contracts. Reuse existing cleanup plan/folder guide instead of adding another report.
- The team-leader CLI workers were blocked by network access, then automatic approval review rejected external source transmission. Local audit continued; no worker findings are claimed.

### Verification

- 558 tracked paths reduced to 438 (120 removed, no new tracked files). All substantive lines in the 79 merged plans are preserved; all 79 explicit anchors and actual local Markdown link targets resolve (AGENTS template placeholders excluded).
- All 30 Node suites and 42 Rust library tests pass; TypeScript and standalone Vite production build pass. Embedded plugin build passes.
- Flutter analysis is clean; 138 tests pass with one existing skip, using the pinned SDK and localhost-enabled runner.
- Native configured icons, version file and dist/index.html resolve. No broken retained symlinks or deleted-path references in executable code/config; git diff --check passes.
- Starting Kotlin/account/pubspec and Diane handoff edits remain unchanged. Existing changelog entries and phone README additions are retained. The staged root APK, release/output evidence, task data and unmerged worktree are untouched.

## Second pass — disposable local artifacts

- [x] Reinspect current tree after intervening plugin/login/APK changes; preserve those edits and the latest APK.
- [x] Remove 404 disposable local files (63.2 MiB) and 20 empty directories: screenshots, UI dumps, intermediate recordings, logs, Finder metadata, one exact duplicate APK and an orphan checksum.
- [x] Remove retired scripts/seed-demo.js and npm command; isolated record-demos is the supported workflow.
- [x] Verify retained APK hashes, protected source hashes, package scripts, documentation references and diff hygiene.
- Unique APK backups, synthetic fixture source and verification/notebook JSON remain; same file size alone is not proof of duplication. No app logic or UI changes.

## Empty-file follow-up

- [x] Check tracked files and generated trees: no empty tracked source files.
- [x] Remove obsolete backend diane/plugins directory chain, stale build/egg-info output (including blank dependency_links.txt), and 17 empty phone build logs.
- [x] Preserve Cargo lock files, build markers, dependency packages and actual backend source under src/diane/plugins; source hashes unchanged.

## November 16 repository pass

- [x] Removed unused meeting-action styles and 14 disposable local browser logs and snapshots. Corrected current APK delivery paths and CI guidance. Kept independent plugin packaging, linked worktrees, notebook data, release evidence and signing configuration.
- [x] Removed unused Android account-status callback plumbing while retaining the provider-routing logic.

## November 17 repository pass

- [x] Inventory 499 tracked paths and five untracked screenshot implementation and plan files. Check identical files against package, manifest and asset consumers.
- [x] Remove 17 ignored Finder metadata files. Consolidate historical cleanup notes here and link the folder guide to this record.
- [x] Recheck local Markdown file targets and correct the roadmap link to hosted task execution (Plan 18).
- The October 29 Rust cache cleanup covered the build, deps, incremental and .fingerprint directories in the debug and release profiles.

## November 20 obsolete installers and packages

- [x] Inspect APK package/version metadata, plugin installation receipts and Mac bundle metadata.
- [x] Move 17 superseded APKs, eight plugin packages, one Android review ZIP and three old Mac candidate/rollback bundles to a dated Trash recovery folder (29 items, 483,024,015 bytes).
- [x] Verify every recovery copy by SHA-256 and preserve symlinks before removing project copies. Verify current Android build 2029 retains SHA-256 a6d4a541a604df85751ca324303f5498a328267e5179b2959f19eb54e7c561fc.
- Recovery folder: /Users/lizhi/.Trash/todo-sticky-obsolete-packages-2026-11-20. Its manifest records original relative paths and hashes. Historical delivery receipts reference the original locations.
- Retain the current root APK, native build bundle and public cross-platform downloads. Installed dependencies and application installations are outside this cleanup.

## November 22 backend and scaffold review

- [x] Inventory 786 tracked files, preserve independently released frontend and backend packages, and remove six ignored bytecode files with their source present. Retain historical synthetic review evidence and checksums, the linked worktree, original notebook data, signing configuration and local deliverables. [Operations](../backend-operations.md)

The merged source passed 33 Node suites, 19 standalone backend tests, 26 shared backend tests and 75 plugin tests, including production packaging. Flutter 3.47.8 formatted and analyzed cleanly. Its widget suite passed 161 tests with one existing skip. The web production build and TypeScript check passed. Both legacy project identifiers were rejected before deployment.

## December 26 worktree consolidation

- [x] Confirm all ten linked worktrees had no uncommitted changes and no commits missing from `origin/main`, including `8aee543` from `today-first-planning`.
- [x] Copy their review evidence into the main `output/` folder and compare all 249 files byte for byte. The December 23 signed Android APK matches the copy in the pipedreams folder.
- [x] Remove the seven worktrees inside this folder and three under `/Volumes/data/codex-tmp`. Branches and stashes are unchanged.

## December 26 two-level structure

- [x] Split `tests/` into `unit/` and `browser/`. Dropped two wrappers that only reran `check-task-interactions`, and added `plugin-preparation` to `npm test`.
- [x] Group scripts into `release/` and `translations/`; the two translation baselines moved there from `docs/reviews/`.
- [x] Move `demo/` to `assets/demo/`. Keep only source artwork in `assets/brand/`: 37 exports or copies removed.
- [x] Merge 69 finished plans into nine `docs/history/` files with their full text, and remap links and anchors.
- [x] Remove 18 uncited Plan 28 screenshots, the root `src` symlink and the empty `release/` folder.
- Plan 25 evidence and `scripts/interface-review/` stay by the owner's decision.
- [x] Combine `check_diane_ui.py` and `workspace-ui.mjs` into `check-diane-ui`, which CI runs. The first was already failing on `main` because it expected status names from before translation.
- [x] Build the Mac app through `scripts/release/tauri-build.js`: 3.0.0, ARM64, ad-hoc signature. It is in ignored `output/clients/mac-3.0.0-two-level/` and was not opened or installed.
