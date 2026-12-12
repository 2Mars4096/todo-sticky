# 30: Browser checks in CI

**Status:** completed
**Goal:** Bring the 24 Playwright checks in `tests/check-*.cjs` back in line with the current interface and run them on every pull request.

## Tasks
- [x] 1. Shared fixture (`tests/helpers/browser-fixture.cjs`)
  - [x] 1-1. `openHarness(page, name)` serves `tests/<name>.html` through a route and loads its `.tsx` via `/@fs`, as `check-meeting-followups` already did. Vite's root is `web/`, so these pages were never served.
  - [x] 1-2. The fixture AI provider is `openai`. `openrouter` now runs through the signed-in shared agent, so AI calls never reached the bridge.
  - [x] 1-3. Default `llm_schedule` answers cover every open selected-day task; `coverRest: true` fills in tasks a scripted proposal leaves out. Apply stays disabled until every task is planned.
  - [x] 1-4. Bridge answers for `set_interface_menu`, `take_sent_screenshots` and `take_task_link`.
  - [x] 1-5. `launch({ webgl: true })` adds `--enable-unsafe-swiftshader`, used only by `check-focus-refinements`.
- [x] 2. Checks updated for interface changes: translated status names, collapsed Earlier tasks, paragraph fields (Enter adds a line; Save or Ctrl/Cmd+Enter commits), row actions after selection, six Settings sections in a 3×2 grid at ≤540px, the Progress summary line, the dev-server entry module in `check-startup`, and fixture screenshots written only under `TODO_TEST_OUTPUT`.
- [x] 3. `check-step-capture` polled IndexedDB through `waitForFunction(async …)`, which does not await the promise, so it reloaded before the debounced save. It now polls with `page.evaluate`.
- [x] 4. `npm run test:browser` (`scripts/run-browser-checks.cjs`) and the `Browser checks` workflow (Ubuntu, Node 22, Playwright Chromium, type-check and build, then the checks against the Vite dev server).
- [x] 5. Fix the ResizeObserver regression below, then confirm 24/24 locally and in CI.

## Decisions
- Fix the checks, not the app. Persistence and data-safety assertions are unchanged.
- `playwright` is a pinned devDependency (1.58.2, Chromium 1208) so CI and local runs use one version.
- Software WebGL stays off for other checks: Focus shows its supported simplified map, and SwiftShader frames starve Playwright's stability checks.

## Notes
- Regression found, not worked around: the boot script in `web/index.html` replaces the whole app with "Dockit could not start" on any window `error`, including the benign "ResizeObserver loop completed with undelivered notifications." `ParagraphInput` (paragraph titles and capture, November) resizes inside a ResizeObserver, so resizing the window with text in the capture field, opening Goals in the wide layout, or enlarging text wipes the running notebook (tasks on disk are unchanged). `check-refined-shell` (200% text) and `check-materials-and-promotion` (1000px Goals) fail on it. `check-step-capture` hit it once in a full run.
- Local result on 2026-12-12 against the dev server: 22 of 24 pass; the two above fail on the regression.
- Fixed on 2026-12-12: errors after `render-complete` are recorded without replacing the app, and the ResizeObserver notice is ignored. The two checks also failed on a Chinese-language Mac because they opened pages without a locale; the fixture now defaults to English. The enlarged-text check then found the new date stamp clipping its weekday, fixed by letting the stamp grow and the weekday wrap below it. 24 of 24 pass locally against the dev server.
