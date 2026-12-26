// Web/Mac meeting follow-ups: one line while suggestions wait, a side panel to add or skip them,
// meetings that leave once decided, local skips with Undo, chunked Add all and Skip all,
// and the copy saved on the device: shown at once and offline, changes sent later in order.
// Run against `npx vite --host 127.0.0.1 --port 5173 --strictPort` with the browser fixture settings.
// Vite serves only web/, so the harness page is supplied here and loads tests/meeting-followups.tsx via /@fs.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { launch, testUrl } = require('../helpers/browser-fixture.cjs')

// Screenshots are opt-in so routine runs do not rewrite the tracked review images in docs/reviews/28-notebook-polish.
const shots = process.env.MEETING_SCREENSHOTS || process.env.TODO_TEST_OUTPUT
const harness = path.resolve(__dirname, 'meeting-followups.tsx')
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Meeting follow-ups</title>
<script type="module">import RefreshRuntime from "/@react-refresh";RefreshRuntime.injectIntoGlobalHook(window);
window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>t=>t;window.__vite_plugin_react_preamble_installed__=true</script>
<script type="module" src="/@vite/client"></script></head>
<body><div id="root"></div><script type="module" src="/@fs${harness}"></script></body></html>`
const pass = text => console.log('PASS ' + text)
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`

async function start(browser, scenario, width, height = 800) {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width, height } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(String(error)))
  await page.route(url => url.pathname === '/meeting-followups-harness', route => route.fulfill({ contentType: 'text/html', body: html }))
  await page.goto(`${testUrl}/meeting-followups-harness?scenario=${scenario}`)
  await page.getByRole('textbox', { name: 'New task' }).waitFor()
  return { page, context, errors }
}
const calls = page => page.evaluate(() => window.__meetings.calls)
const clears = async page => (await calls(page)).filter(call => call.path.endsWith('/todo-reviews/clear')).map(call => call.body)
const pushes = async page => (await calls(page)).filter(call => call.path.endsWith('/todo-push') && call.body)
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('dockit.meeting-followups.v1.fixture-user') || 'null'))
const previewGets = async (page, meeting) => (await calls(page)).filter(c => !c.body && c.path.endsWith(`/meetings/${meeting}/todo-push`)).length
const refreshed = async page => (await calls(page)).filter(c => c.path.endsWith('/todo-reviews/refresh') && c.done).length
const line = page => page.locator('button.meeting-line')
const dialog = page => page.getByRole('dialog', { name: 'Meeting follow-ups' })
const row = (page, text) => dialog(page).locator('li.meeting-suggestion').filter({ hasText: text })
const focusInside = page => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))
const noOverflow = async (page, width) => assert.ok(await page.evaluate(w => document.documentElement.scrollWidth <= w, width), `no horizontal scroll at ${width}px`)
async function previewsLoaded(page, count) {
  await page.waitForFunction(n => window.__meetings.calls.filter(c => c.path.endsWith('/todo-push') && !c.body && c.done).length >= n, count)
}
const settled = page => page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished)))
async function shot(page, name) {
  if (!shots) return
  fs.mkdirSync(shots, { recursive: true })
  await page.mouse.move(0, 0)
  await settled(page)
  await page.screenshot({ path: path.join(shots, name + '.png') })
}

;(async () => {
  const browser = await launch()
  try {
    // Nothing waiting: no line, and a meeting finished elsewhere is cleared by itself.
    {
      const { page, context, errors } = await start(browser, 'none', 1280)
      await page.waitForFunction(() => window.__meetings.calls.some(c => c.path.endsWith('/todo-reviews/clear') && c.done))
      assert.deepEqual(await clears(page), [{ through: 6, meeting_id: 'm4' }])
      assert.equal(await line(page).count(), 0)
      assert.equal((await calls(page)).filter(c => c.path.includes('/meetings/m3/')).length, 0, 'meetings without suggestions are not previewed')
      assert.deepEqual(errors, [])
      pass('line hidden when nothing waits; meeting completed elsewhere is cleared with its sequence')
      await context.close()
    }

    // Two meetings at a wide window: line, panel, focus, add, skip, undo, reload, completion.
    {
      const { page, context, errors } = await start(browser, 'two', 1280)
      await line(page).waitFor()
      assert.equal((await line(page).innerText()).trim(), '4 follow-ups from 2 meetings')
      await previewsLoaded(page, 2)
      await noOverflow(page, 1280)
      await shot(page, 'web-meeting-line-1280')
      pass('line counts waiting suggestions across meetings')

      await line(page).click()
      await dialog(page).waitFor()
      await page.waitForFunction(() => !!document.activeElement?.closest('[role="dialog"]'))
      await settled(page)
      const panel = await dialog(page).boundingBox()
      assert.equal(Math.round(panel.width), 420)
      assert.equal(Math.round(panel.x + panel.width), 1280)
      const list = await page.locator('.task-list').boundingBox()
      assert.ok(list.x + 300 < panel.x, 'task list stays visible beside the panel')
      for (let i = 0; i < 14; i++) { await page.keyboard.press('Tab'); assert.ok(await focusInside(page), 'Tab stays inside the panel') }
      for (let i = 0; i < 4; i++) { await page.keyboard.press('Shift+Tab'); assert.ok(await focusInside(page), 'Shift+Tab stays inside the panel') }
      assert.equal(await dialog(page).getByRole('button', { name: 'Skip “Book the venue walkthrough”' }).getAttribute('title'), 'Skip')
      assert.equal(await dialog(page).getByRole('button', { name: 'Add “Book the venue walkthrough” to today' }).getAttribute('title'), 'Add to today')
      assert.ok(await row(page, 'Send the revised budget').innerText().then(t => t.includes('You · 2026-12-04')))
      await dialog(page).getByRole('button', { name: 'Add all' }).first().waitFor()
      assert.equal(await dialog(page).getByRole('button', { name: 'Add all' }).count(), 1, 'Add all only for meetings with two or more suggestions')
      await row(page, 'Draft the press note').getByRole('button', { name: 'Transcript' }).click()
      await row(page, 'Draft the press note').getByText('We agreed: draft the press note.').waitFor()
      await row(page, 'Draft the press note').getByText('Sam drafts the press note so legal can check it before launch').waitFor()
      await row(page, 'Draft the press note').getByRole('button', { name: 'Transcript' }).click()
      await shot(page, 'web-meeting-panel-1280')
      await page.keyboard.press('Escape')
      await dialog(page).waitFor({ state: 'hidden' })
      assert.ok(await line(page).evaluate(el => document.activeElement === el), 'focus returns to the line')
      pass('panel opens beside the list, keeps focus inside, Esc closes and returns focus')

      await line(page).click()
      await dialog(page).getByRole('button', { name: 'Add “Send the revised budget to Priya” to today' }).click()
      await row(page, 'Send the revised budget').getByText('Added to your Dockit notebook').waitFor()
      const [added] = await pushes(page)
      assert.equal(added.path, '/api/plugins/todo/meeting-monitor/meetings/m1/todo-push')
      const { request_id, ...body } = added.body
      assert.match(request_id, /^[0-9a-f-]{36}$/)
      assert.deepEqual(body, { kind: 'tasks', task_date: iso(new Date()), transcript_revision: 3, analysis_fingerprint: 'fp-m1',
        actions: [{ index: 0, text: 'Send the revised budget to Priya', due_date: '2026-12-04' }] })
      assert.deepEqual(await row(page, 'Send the revised budget').getByRole('button').evaluateAll(list => list.map(b => b.getAttribute('aria-label') || b.textContent.trim())), ['Transcript'],
        'an added row keeps only its transcript')
      assert.equal((await line(page).innerText()).trim(), '3 follow-ups from 2 meetings')
      pass('Add sends one action and marks the row added')

      await dialog(page).getByRole('button', { name: 'Skip “Book the venue walkthrough”' }).click()
      await row(page, 'Book the venue walkthrough').waitFor({ state: 'detached' })
      const status = dialog(page).getByRole('status').filter({ hasText: 'Skipped' })
      await status.waitFor()
      assert.ok(await focusInside(page), 'focus stays in the panel after the row leaves')
      await status.getByRole('button', { name: 'Undo' }).click()
      await row(page, 'Book the venue walkthrough').waitFor()
      await dialog(page).getByRole('button', { name: 'Skip “Book the venue walkthrough”' }).click()
      await row(page, 'Book the venue walkthrough').waitFor({ state: 'detached' })
      assert.deepEqual((await saved(page)).skipped, { 'm1/m1-a1': [1] })
      assert.equal((await line(page).innerText()).trim(), '2 follow-ups from 2 meetings')
      await page.reload()
      await line(page).waitFor()
      assert.equal((await line(page).innerText()).trim(), '2 follow-ups from 2 meetings')
      await line(page).click()
      await row(page, 'Draft the press note').waitFor()
      assert.equal(await row(page, 'Book the venue walkthrough').count(), 0)
      pass('Skip hides the row, Undo restores it, and the skip survives a reload')

      await page.waitForFunction(() => window.__meetings.calls.filter(c => c.path.endsWith('/todo-reviews/skip') && c.done).length >= 3)
      const skips = (await calls(page)).filter(c => c.path.endsWith('/todo-reviews/skip')).map(c => [c.body.skip, c.body.restore])
      // A change still in flight at a reload is sent again; repeating a skip or restore changes nothing.
      const steps = skips.map(call => JSON.stringify(call)).filter((call, i, all) => call !== all[i - 1])
      assert.deepEqual(steps, ['[[1],[]]', '[[],[1]]', '[[1],[]]'], 'skip, Undo and skip again reach the account in order')
      assert.deepEqual(await page.evaluate(() => window.__meetings.meetings[0].review.skipped), [1])
      // Another device has no copy of its own: the skip comes from the account.
      await page.evaluate(() => localStorage.removeItem('dockit.meeting-followups.v1.fixture-user'))
      await page.reload()
      await line(page).waitFor()
      assert.equal((await line(page).innerText()).trim(), '2 follow-ups from 2 meetings')
      await line(page).click()
      await row(page, 'Draft the press note').waitFor()
      assert.equal(await row(page, 'Book the venue walkthrough').count(), 0)
      pass('a skip reaches the account, so a device without it hides the suggestion too')

      await dialog(page).getByRole('button', { name: 'Add “Draft the press note” to today' }).click()
      await dialog(page).getByRole('heading', { name: 'Launch planning' }).waitFor({ state: 'detached' })
      assert.deepEqual((await clears(page)).at(-1), { through: 5, meeting_id: 'm1' })
      assert.deepEqual((await saved(page)).skipped, {}, 'skips of a cleared meeting are forgotten')
      assert.equal((await line(page).innerText()).trim(), '1 follow-up from 1 meeting')
      pass('a meeting with every suggestion added or skipped is cleared with its sequence and leaves')

      await page.evaluate(() => window.__failClear(1))
      await dialog(page).getByRole('button', { name: 'Add “Share the updated mockups” to today' }).click()
      const failure = dialog(page).getByRole('alert').filter({ hasText: 'Fixture could not clear the review' })
      await failure.waitFor()
      await failure.getByRole('button', { name: 'Retry' }).click()
      await dialog(page).waitFor({ state: 'hidden' })
      assert.equal(await line(page).count(), 0)
      assert.deepEqual((await clears(page)).slice(-2), [{ through: 4, meeting_id: 'm2' }, { through: 4, meeting_id: 'm2' }])
      assert.deepEqual(errors, [])
      pass('a failed clear keeps the meeting with Retry; when nothing is left the panel closes and the line goes')
      await context.close()
    }

    // Add all over 40 suggestions goes in sequential chunks.
    {
      const { page, context, errors } = await start(browser, 'many', 1280)
      await line(page).waitFor()
      assert.equal((await line(page).innerText()).trim(), '45 follow-ups from 1 meeting')
      await previewsLoaded(page, 1)
      await line(page).click()
      await dialog(page).getByRole('button', { name: 'Add all' }).click()
      await dialog(page).waitFor({ state: 'hidden' })
      const sent = await pushes(page)
      assert.deepEqual(sent.map(call => call.body.actions.length), [40, 5])
      assert.deepEqual(sent.flatMap(call => call.body.actions.map(a => a.index)), Array.from({ length: 45 }, (_, i) => i))
      assert.ok(sent[1].at >= sent[0].done, 'the second chunk starts after the first is confirmed')
      assert.notEqual(sent[0].body.request_id, sent[1].body.request_id)
      assert.deepEqual(await clears(page), [{ through: 9, meeting_id: 'm5' }])
      assert.deepEqual(errors, [])
      pass('Add all sends 40 then 5 in order and the finished meeting is cleared')
      await context.close()
    }

    // Skip all asks first and clears through the head; checked at a medium width.
    {
      const { page, context, errors } = await start(browser, 'two', 800, 900)
      await line(page).waitFor()
      await noOverflow(page, 800)
      await line(page).click()
      await dialog(page).waitFor()
      await settled(page)
      assert.equal(Math.round((await dialog(page).boundingBox()).width), 420)
      await dialog(page).getByRole('button', { name: 'Skip all' }).click()
      const confirm = dialog(page).getByRole('group', { name: 'Skip all meeting follow-ups?' })
      await confirm.getByText('Your meetings and tasks already added will stay.').waitFor()
      await page.keyboard.press('Escape')
      await confirm.waitFor({ state: 'detached' })
      assert.ok(await dialog(page).isVisible(), 'Escape first dismisses the question')
      await dialog(page).getByRole('button', { name: 'Skip all' }).click()
      await confirm.getByRole('button', { name: 'Skip all' }).click()
      await dialog(page).waitFor({ state: 'hidden' })
      assert.deepEqual(await clears(page), [{ through: 5 }])
      assert.equal(await line(page).count(), 0)
      assert.deepEqual(errors, [])
      pass('Skip all confirms inline and clears through the head')
      await context.close()
    }

    // Phone-width window: the panel covers the full width.
    {
      const { page, context, errors } = await start(browser, 'two', 360, 780)
      await line(page).waitFor()
      await previewsLoaded(page, 2)
      await noOverflow(page, 360)
      await shot(page, 'web-meeting-line-360')
      await line(page).click()
      await dialog(page).waitFor()
      await settled(page)
      const panel = await dialog(page).boundingBox()
      assert.equal(Math.round(panel.x), 0)
      assert.equal(Math.round(panel.width), 360)
      assert.ok(await dialog(page).evaluate(el => el.scrollWidth <= el.clientWidth), 'panel content fits at 360px')
      await shot(page, 'web-meeting-panel-360')
      await dialog(page).getByRole('button', { name: 'Close' }).click()
      await dialog(page).waitFor({ state: 'hidden' })
      assert.deepEqual(errors, [])
      pass('at 360px the line fits and the panel covers the full width')
      await context.close()
    }

    // The saved copy: fresh previews are not fetched again, stale ones are revalidated, and offline the
    // line and panel come straight from the copy; an Add and a finished meeting wait and are sent once back online.
    {
      const { page, context, errors } = await start(browser, 'two', 1280)
      await line(page).waitFor()
      await previewsLoaded(page, 2)
      await page.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('dockit.meeting-followups.v1.fixture-user') || '{}').previews || {}).length === 2)
      const fetched = { m1: await previewGets(page, 'm1'), m2: await previewGets(page, 'm2') }
      let lists = await refreshed(page)
      await page.reload()
      await line(page).waitFor()
      assert.equal((await line(page).innerText()).trim(), '4 follow-ups from 2 meetings')
      await page.waitForFunction(n => window.__meetings.calls.filter(c => c.path.endsWith('/todo-reviews/refresh') && c.done).length > n, lists)
      await page.waitForTimeout(300)
      assert.deepEqual({ m1: await previewGets(page, 'm1'), m2: await previewGets(page, 'm2') }, fetched, 'fresh previews are not fetched again')
      pass('a reload keeps fresh saved previews without fetching them again')

      await page.evaluate(() => {
        const key = 'dockit.meeting-followups.v1.fixture-user', copy = JSON.parse(localStorage.getItem(key))
        copy.previews['m2/m2-a1'].fetchedAt = Date.now() - 11 * 60 * 1000
        localStorage.setItem(key, JSON.stringify(copy))
      })
      await page.reload()
      await line(page).waitFor()
      assert.equal((await line(page).innerText()).trim(), '4 follow-ups from 2 meetings', 'the stale preview still counts while it is checked')
      await page.waitForFunction(n => window.__meetings.calls.filter(c => !c.body && c.path.endsWith('/meetings/m2/todo-push') && c.done).length > n, fetched.m2)
      await page.waitForFunction(() => JSON.parse(localStorage.getItem('dockit.meeting-followups.v1.fixture-user')).previews['m2/m2-a1'].fetchedAt > Date.now() - 60000)
      assert.equal(await previewGets(page, 'm1'), fetched.m1, 'only the stale preview is fetched')
      pass('a preview older than ten minutes is revalidated in the background')

      // A refresh already on its way would land after going offline and be counted.
      await page.waitForFunction(() => window.__meetings.calls.filter(c => c.path.endsWith('/todo-reviews/refresh')).every(c => c.done))
      await page.evaluate(() => window.__offline(true))
      lists = await refreshed(page)
      await page.reload()
      await line(page).waitFor({ timeout: 2000 })
      assert.equal((await line(page).innerText()).trim(), '4 follow-ups from 2 meetings')
      await page.waitForFunction(() => window.__meetings.offlineCalls.some(c => c.path.endsWith('/todo-reviews/refresh')))
      assert.equal(await refreshed(page), lists, 'nothing reached the server')
      await line(page).click()
      await dialog(page).getByRole('heading', { name: 'Launch planning' }).waitFor()
      await dialog(page).getByRole('heading', { name: 'Design review' }).waitFor()
      assert.equal(await dialog(page).getByText(/Checking meetings|Loading suggestions/).count(), 0, 'no spinner when the copy has data')
      assert.equal(await dialog(page).getByRole('alert').count(), 0, 'nothing alarming while offline')
      await shot(page, 'web-meeting-panel-offline-1280')
      pass('offline, a reload shows the line at once from the saved copy and the panel opens without a spinner')

      await dialog(page).getByRole('button', { name: 'Add “Send the revised budget to Priya” to today' }).click()
      await row(page, 'Send the revised budget').getByText('Waiting to add').waitFor()
      assert.equal(await row(page, 'Send the revised budget').getByRole('button', { name: /Add “/ }).count(), 0)
      assert.equal((await line(page).innerText()).trim(), '3 follow-ups from 2 meetings')
      const [waiting] = (await saved(page)).pending
      assert.equal(waiting.kind, 'add')
      assert.deepEqual(waiting.body.actions, [{ index: 0, text: 'Send the revised budget to Priya', due_date: '2026-12-04' }])
      assert.equal(waiting.body.task_date, iso(new Date()))
      await page.reload()
      await line(page).click()
      await row(page, 'Send the revised budget').getByText('Waiting to add').waitFor()
      assert.equal((await pushes(page)).length, 0, 'nothing delivered while offline')
      assert.ok((await page.evaluate(() => window.__meetings.offlineCalls.filter(c => c.body?.request_id).length)) >= 1, 'the add was tried offline')
      await page.evaluate(() => { window.__offline(false); window.dispatchEvent(new Event('online')) })
      await row(page, 'Send the revised budget').getByText('Added to your Dockit notebook').waitFor()
      const delivered = await pushes(page)
      assert.equal(delivered.length, 1, 'sent exactly once')
      assert.equal(delivered[0].body.request_id, waiting.body.request_id, 'with the request id fixed at the tap')
      assert.equal(delivered[0].body.task_date, waiting.body.task_date)
      assert.equal(await page.evaluate(() => window.__added), 1, 'the notebook syncs after the server confirms')
      assert.deepEqual((await saved(page)).pending, [])
      pass('an Add while offline waits, survives a reload and is sent once with the same request id when back online')

      await page.evaluate(() => window.__offline(true))
      await dialog(page).getByRole('button', { name: 'Skip “Share the updated mockups”' }).click()
      await dialog(page).getByRole('heading', { name: 'Design review' }).waitFor({ state: 'detached' })
      // The meeting is cleared once the Undo window has passed.
      await page.waitForFunction(() => JSON.parse(localStorage.getItem('dockit.meeting-followups.v1.fixture-user')).pending.some(op => op.kind === 'clear'), null, { timeout: 15000 })
      assert.deepEqual((await saved(page)).pending, [
        { kind: 'skip', key: 'm2/m2-a1', meeting_id: 'm2', analysis_id: 'm2-a1', skip: [0], restore: [] },
        { kind: 'clear', key: 'm2/m2-a1', meeting_id: 'm2', through: 4 }])
      assert.equal((await clears(page)).length, 0)
      await page.reload()
      await line(page).waitFor()
      assert.equal((await line(page).innerText()).trim(), '2 follow-ups from 1 meeting')
      await line(page).click()
      await dialog(page).getByRole('heading', { name: 'Launch planning' }).waitFor()
      assert.equal(await dialog(page).getByRole('heading', { name: 'Design review' }).count(), 0, 'a meeting with a clear waiting stays hidden')
      await page.evaluate(() => { window.__offline(false); window.dispatchEvent(new Event('online')) })
      await page.waitForFunction(() => window.__meetings.calls.some(c => c.path.endsWith('/todo-reviews/clear') && c.done))
      assert.deepEqual(await clears(page), [{ through: 4, meeting_id: 'm2' }])
      await page.waitForFunction(() => !JSON.parse(localStorage.getItem('dockit.meeting-followups.v1.fixture-user')).pending.length)
      await page.waitForTimeout(300)
      assert.equal(await dialog(page).getByRole('heading', { name: 'Design review' }).count(), 0)
      assert.deepEqual(errors, [])
      pass('a meeting finished offline is cleared on the server once back online')

      assert.ok(await saved(page), 'the copy exists before sign-out')
      await page.evaluate(() => {
        localStorage.setItem('dockit.meeting-skips.v1.fixture-user', '{"m1/m1-a1":[1]}')
        localStorage.setItem('dockit.meeting-followups.v1.other-user', '{"v":1}')
        localStorage.setItem('dockit.meeting-skips.v1.other-user', '{}')
        window.__forget('fixture-user')
      })
      assert.deepEqual(await page.evaluate(() => ['fixture-user', 'other-user'].flatMap(owner =>
        ['dockit.meeting-followups.v1.', 'dockit.meeting-skips.v1.'].map(prefix => localStorage.getItem(prefix + owner) !== null))), [false, false, true, true])
      await dialog(page).getByRole('button', { name: 'Skip “Book the venue walkthrough”' }).click()
      await page.waitForTimeout(100)
      assert.equal(await saved(page), null, 'a component still open for the signed-out account does not write the copy back')
      pass('sign-out removes only that account\'s saved follow-ups')
      await context.close()
    }

    // A rejected Add reverts its row and explains; skips saved by the earlier format are kept.
    {
      const { page, context, errors } = await start(browser, 'two', 1280)
      await line(page).waitFor()
      await previewsLoaded(page, 2)
      await page.evaluate(() => {
        localStorage.removeItem('dockit.meeting-followups.v1.fixture-user')
        localStorage.setItem('dockit.meeting-skips.v1.fixture-user', '{"m1/m1-a1":[1]}')
      })
      await page.reload()
      await line(page).waitFor()
      assert.equal((await line(page).innerText()).trim(), '3 follow-ups from 2 meetings')
      assert.equal(await page.evaluate(() => localStorage.getItem('dockit.meeting-skips.v1.fixture-user')), null)
      assert.deepEqual((await saved(page)).skipped, { 'm1/m1-a1': [1] })
      pass('skips saved by the earlier format move into the saved copy')

      await line(page).click()
      const before = await previewGets(page, 'm1')
      await page.evaluate(() => window.__failPush(1, 422))
      await dialog(page).getByRole('button', { name: 'Add “Draft the press note” to today' }).click()
      await dialog(page).getByRole('alert').filter({ hasText: 'Fixture rejected these tasks' }).waitFor()
      await dialog(page).getByRole('button', { name: 'Add “Draft the press note” to today' }).waitFor()
      assert.equal(await row(page, 'Draft the press note').getByText(/Waiting to add|Added to your Dockit notebook/).count(), 0)
      assert.equal((await line(page).innerText()).trim(), '3 follow-ups from 2 meetings')
      assert.deepEqual((await saved(page)).pending, [])
      await page.waitForFunction(n => window.__meetings.calls.filter(c => !c.body && c.path.endsWith('/meetings/m1/todo-push') && c.done).length > n, before)
      assert.equal(await page.evaluate(() => window.__added), undefined)
      assert.deepEqual(errors, [])
      pass('a rejected Add reverts the row, refetches the meeting and shows the error under it')
      await context.close()
    }

    // The scrim closes the panel when it is visible.
    {
      const { page, context } = await start(browser, 'two', 800)
      await line(page).click()
      await dialog(page).waitFor()
      await settled(page)
      await page.mouse.click(40, 400)
      await dialog(page).waitFor({ state: 'hidden' })
      pass('clicking the scrim closes the panel')
      await context.close()
    }
    // Projects (plan 32): meetings of one project under one row ignoring case and spaces, meetings without one after;
    // the row's Add sends one request per meeting and its Skip hides them all with one Undo; open state survives a sync.
    {
      const { page, context, errors } = await start(browser, 'projects', 800, 900)
      await line(page).waitFor()
      await previewsLoaded(page, 6)
      assert.equal((await line(page).innerText()).trim(), '8 follow-ups from 6 meetings')
      await line(page).click()
      await dialog(page).waitFor()
      await settled(page)
      const toggles = dialog(page).locator('.meeting-project-toggle')
      assert.deepEqual(await toggles.evaluateAll(list => list.map(b => [b.querySelector('.meeting-project-name').textContent, b.querySelector('.meeting-project-count').textContent])),
        [['Apollo Launch', '3'], ['华东区域市场拓展与渠道合作伙伴关系深化项目第三阶段执行与复盘', '1'], ['Customer onboarding experience redesign for enterprise accounts in North America', '2']])
      assert.deepEqual(await dialog(page).locator('.meeting-project').first().locator('h4').allInnerTexts(), ['Launch planning', 'Design review'])
      assert.deepEqual(await dialog(page).locator('.meeting-panel-body > .meeting-group h3').allInnerTexts(), ['Retro', 'Standup'],
        'meetings without a project (missing or "") follow the groups in list order')
      // Long names keep to one line and leave the count, chevron and buttons where they are.
      for (const name of await dialog(page).locator('.meeting-project-name').all())
        assert.ok(await name.evaluate(el => el.scrollWidth > el.clientWidth ? el.getBoundingClientRect().height === 20 : true))
      const right = await dialog(page).locator('.meeting-project-actions button:last-child').evaluateAll(list => list.map(b => b.getBoundingClientRect().right))
      const rowRight = await dialog(page).locator('.meeting-suggestion-actions button:last-child').evaluateAll(list => list.map(b => b.getBoundingClientRect().right))
      assert.equal(new Set([...right, ...rowRight]).size, 1, 'project and suggestion buttons share one column')
      await shot(page, 'web-meeting-projects-800')

      // Close a project, then a sync and a reload of the list leave it closed.
      await toggles.first().click()
      assert.equal(await toggles.first().getAttribute('aria-expanded'), 'false')
      assert.ok(await toggles.first().evaluate(b => document.getElementById(b.getAttribute('aria-controls')).hidden))
      const before = await refreshed(page)
      await page.evaluate(() => window.dispatchEvent(new Event('online')))
      await page.waitForFunction(n => window.__meetings.calls.filter(c => c.path.endsWith('/todo-reviews/refresh') && c.done).length > n, before)
      assert.equal(await toggles.first().getAttribute('aria-expanded'), 'false')
      await toggles.first().press('Enter')
      assert.equal(await toggles.first().getAttribute('aria-expanded'), 'true')

      // Add on the project row: one request per meeting, each with its own id; both meetings then clear.
      await dialog(page).getByRole('button', { name: 'Add 3 to today' }).click()
      await page.waitForFunction(() => window.__meetings.calls.filter(c => c.path.endsWith('/todo-reviews/clear') && c.done).length >= 2)
      const sent = await pushes(page)
      assert.deepEqual(sent.map(call => [call.path.split('/').at(-2), call.body.actions.map(a => a.index)]), [['p1', [0, 1]], ['p3', [0]]])
      assert.notEqual(sent[0].body.request_id, sent[1].body.request_id)
      assert.deepEqual((await clears(page)).sort((a, b) => b.through - a.through), [{ through: 19, meeting_id: 'p1' }, { through: 17, meeting_id: 'p3' }])
      await dialog(page).getByText('Apollo Launch').waitFor({ state: 'detached' })
      assert.equal((await line(page).innerText()).trim(), '5 follow-ups from 4 meetings')

      // Skip on the project row hides all its suggestions; Undo brings them back in one step.
      const onboarding = dialog(page).locator('.meeting-project').filter({ hasText: 'Customer onboarding experience' })
      await onboarding.getByRole('button', { name: /^Skip “Customer onboarding/ }).click()
      const status = dialog(page).getByRole('status').filter({ hasText: 'Skipped' })
      await status.waitFor()
      await onboarding.waitFor({ state: 'detached' })
      assert.ok(await focusInside(page), 'focus stays in the panel after the project leaves')
      await status.getByRole('button', { name: 'Undo' }).click()
      await dialog(page).getByText('Ask legal about the data terms').waitFor()
      assert.equal((await line(page).innerText()).trim(), '5 follow-ups from 4 meetings')
      await page.waitForFunction(() => window.__meetings.calls.filter(c => c.path.endsWith('/todo-reviews/skip') && c.done).length >= 2)
      assert.deepEqual((await calls(page)).filter(c => c.path.endsWith('/todo-reviews/skip')).map(c => [c.body.meeting_id, c.body.skip, c.body.restore]),
        [['p5', [0, 1], []], ['p5', [], [0, 1]]])
      assert.deepEqual(errors, [])
      pass('projects group meetings, add one request per meeting, skip with one Undo, and stay closed through a sync')
      await context.close()
    }

    // Grid: at 340 and 460 px the project row, its meetings and suggestions keep their columns and whole-pixel rows.
    for (const width of [340, 460]) {
      const { page, context, errors } = await start(browser, 'projects', width, 900)
      await line(page).waitFor()
      await previewsLoaded(page, 6)
      await line(page).click()
      await dialog(page).waitFor()
      await settled(page)
      await noOverflow(page, width)
      const grid = await dialog(page).evaluate(panel => {
        const box = el => el.getBoundingClientRect()
        const body = box(panel.querySelector('.meeting-panel-body'))
        const left = selector => [...panel.querySelectorAll(selector)].map(el => box(el).left - body.left)
        const tops = [...panel.querySelectorAll('.meeting-project-toggle, .meeting-group-title :is(h3,h4), .meeting-suggestion-text, .meeting-step-glyph, .meeting-icon-button')].map(el => box(el).top)
        const centre = el => box(el).top + box(el).height / 2
        return {
          names: left('.meeting-project-name'), looseTitles: left('.meeting-panel-body > .meeting-group h3'), nestedTitles: left('.meeting-project h4'),
          nestedText: left('.meeting-project .meeting-suggestion-text'), looseText: left('.meeting-panel-body > .meeting-group .meeting-suggestion-text'),
          fractional: tops.filter(top => Math.abs(top - Math.round(top)) > .01).length,
          chevronOffsets: [...panel.querySelectorAll('.meeting-project-toggle')].map(b => Math.abs(centre(b.querySelector('.meeting-project-chevron')) - centre(b.querySelector('.meeting-project-name')))),
          wrapped: [...panel.querySelectorAll('.meeting-project-name')].filter(el => box(el).height !== 20).length,
        }
      })
      const padding = 16
      assert.ok([...grid.names, ...grid.looseTitles].every(x => x === padding), 'project names and meeting titles share the left edge')
      assert.ok([...grid.nestedTitles, ...grid.looseText].every(x => x === padding + 27), 'nested meetings start at the suggestion text column')
      assert.ok(grid.nestedText.every(x => x === padding + 54))
      assert.equal(grid.fractional, 0, 'rows sit on whole pixels')
      assert.ok(grid.chevronOffsets.every(d => d < .5), 'chevrons are centred on the name')
      assert.equal(grid.wrapped, 0, 'long project names stay on one line')
      await shot(page, `web-meeting-projects-${width}`)
      assert.deepEqual(errors, [])
      pass(`at ${width}px projects, meetings and suggestions keep their columns`)
      await context.close()
    }
    console.log('\nMeeting follow-ups check passed')
  } finally {
    await browser.close()
  }
})().catch(error => { console.error(error); process.exit(1) })
