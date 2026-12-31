# Folder guide

One canonical home per product surface. Run npm commands from the repository root.

| Location | Purpose / cleanup rule |
| --- | --- |
| `web/src/` | Shared original React UI used by web and desktop; no duplicate standalone JSX. |
| `desktop/src-tauri/` | Tauri native shell, native services and desktop packaging. |
| `phone/` | Flutter app with native Android and iPhone projects. |
| `plugin/` | Product-owned embedded frontend and canonical backend release. `plugin/backend/` is the package source, not a second live service. |
| `backend/` | Independent sync service and historical protocol tests. Shiprite owns the hosted service. [Backend operations](backend-operations.md) |
| `app.manifest.json` | Cross-surface product contract and identity/version metadata; no empty shared directory. |
| `src-tauri` | Symlink to `desktop/src-tauri`, used by the Tauri CLI, `package.json` and the release workflow. Keep. |
| `desktop/package.json`, `desktop/dist` | Symlinks used by native version/frontend asset resolution. Root package.json and dist remain authoritative. |
| `scripts/` | Test runners and the demo recorder, with `release/`, `translations/` (checks and their two reviewed baselines) and `interface-review/` ([Plan 25](plans/25-interface-element-review.md) tooling). See script map below. |
| `tests/unit/` | Node and Python tests. `npm test` runs the suites listed in `scripts/run-tests.cjs`. |
| `tests/browser/` | Playwright `check-*` files, run by `npm run test:browser`, and the pages they load. |
| `tests/fixtures/`, `tests/helpers/` | Data shared with the phone tests, and the test loaders. |
| `docs/plans/` | Plans with open work, plus the Star Focus design lock and Plan 25. |
| `docs/history/` | Finished plans in full, one file per topic. |
| `docs/reviews/` | Review evidence cited by a plan. |
| `assets/brand/`, `assets/demo/` | Source artwork, and the README recordings. Platform-sized icons live with each client. |
| `content/` | Local task files, including a history-recovery source. Never treat as build output. |
| `output/account-sync/` | Downloaded artifacts and deployment/verification evidence. Keep while delivery work is active. |
| `output/playwright/` | Disposable local browser intermediates; old screenshots, recordings and logs have been removed. Retained fixture source is not a build artifact. |
| `~/Library/Application Support/Dockit Install Backups/` | Outside the repository. Previous Mac apps and data, one folder per install. Store each app as `<name>.app.previous`; a copy ending in `.app` can be opened by mistake. Keep `sticky-todo-notes-2024-08-to-2026-03/`: the active notebook does not hold those weeks. |
| `node_modules/`, `backend/.venv/` | Installed dependencies. Retained so local development still works. Recreate with the documented install steps if removed. |
| `dist/` | Generated frontend build; retained for preview. Recreate with `npm run build:frontend`. |
| `src-tauri/target/` | Rust build output including the current native bundle. August rollback bundles were moved to Trash on November 20. Review build outputs individually before cleanup. |
| `src-tauri/gen/` | Generated Tauri schemas. Leave tool-managed. |
| `.git/` | Repository history and branch metadata. Never manually clean. |
| `.github/` | Automated build/release workflows. Keep. |
| `.worktrees/`, `.claude/worktrees/` | Temporary linked Git checkouts, absent when none are active. Before removal, confirm the work is in `origin/main` and copy unique `output/` evidence here; use Git worktree commands. |
| `.env`, `backend/env.yaml` | Private local configuration. Keep locally and out of Git. |
| `.env.example`, `.gitignore`, `backend/.dockerignore`, `backend/.gcloudignore` | Shared configuration templates and inclusion/exclusion rules. Keep. |
| `phone/.metadata`, nested `.gitignore` files | Flutter project metadata and generated-file exclusions. Keep. |
| `.DS_Store`, `__pycache__/`, `.playwright-cli/` | Finder metadata, Python bytecode and temporary browser snapshots/logs; disposable and ignored. May regenerate. |

## Script map

| Script | Used for |
| --- | --- |
| `plugin/build.mjs` | `npm --prefix plugin run build`; canonical embedded UI bundler. |
| `scripts/release/tauri-build.js` | `npm run build` desktop packaging wrapper. |
| `scripts/run-tests.cjs` | `npm test` suite runner. |
| `scripts/run-browser-checks.cjs` | `npm run test:browser` runner. |
| `scripts/translations/` | `npm run check:translations`; see [interface languages](plans/24-interface-languages.md). |
| `scripts/record-demos.cjs` | Reproducible README demonstrations; see `assets/demo/README.md`. |
| `scripts/release/prepare-update-release.cjs` | Release workflow updater manifest preparation. |
| `scripts/release/validate-update-manifest.cjs` | Release workflow manifest validation. |
| `scripts/release/validate-release-assets.cjs` | Release workflow uploaded-asset verification. |
| `backend/deploy.sh` | Cloud backend deployment. |

`.cjs` means CommonJS JavaScript; `.js`, `.py`, and `.sh` identify JavaScript, Python, and shell scripts. Numbered files in `docs/plans/` are active plans.

Shared identity, data and quota cutover is tracked in [the shared-app plan](plans/17-diane-shared-apps.md) and [the canonical sync plan](plans/17-1-canonical-sync.md).

## Consolidation policy

When a plan has nothing open, move its text into the matching `docs/history/` file and update links to it; active plans stay separate. The Star Focus design lock remains small and separate from implementation history. Update an existing document before adding one. Historical release evidence and changelog entries remain available.

Keep Cargo lock files and build completion markers even when empty. The [folder cleanup plan](history/releases-and-upkeep.md#9-folder-cleanup) records previous removals and their verification.

The November 20 package cleanup moved obsolete installers to a checksum-verified Trash recovery folder recorded in [Plan 9](history/releases-and-upkeep.md#9-folder-cleanup). Historical receipts and account-sync setup notes retain their original paths and describe past deliveries. The current Android installer is `Dockit.apk` in the adjacent pipedreams folder.
