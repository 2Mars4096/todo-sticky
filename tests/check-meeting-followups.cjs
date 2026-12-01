// Web/Mac meeting follow-ups: one line while suggestions wait, a side panel to add or skip them,
// meetings that leave once decided, local skips with Undo, chunked Add all and Skip all.
// Run against `npx vite --host 127.0.0.1 --port 5173 --strictPort` with the browser fixture settings.
// Vite serves only web/, so the harness page is supplied here and loads tests/meeting-followups.tsx via /@fs.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { launch, testUrl } = require('./helpers/browser-fixture.cjs')

const shots = process.env.MEETING_SCREENSHOTS || path.resolve(__dirname, '../docs/reviews/28-notebook-polish')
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
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('dockit.meeting-skips.v1.fixture-user'))), { 'm1/m1-a1': [1] })
      assert.equal((await line(page).innerText()).trim(), '2 follow-ups from 2 meetings')
      await page.reload()
      await line(page).waitFor()
      assert.equal((await line(page).innerText()).trim(), '2 follow-ups from 2 meetings')
      await line(page).click()
      await row(page, 'Draft the press note').waitFor()
      assert.equal(await row(page, 'Book the venue walkthrough').count(), 0)
      pass('Skip hides the row, Undo restores it, and the skip survives a reload')

      await dialog(page).getByRole('button', { name: 'Add “Draft the press note” to today' }).click()
      await dialog(page).getByRole('heading', { name: 'Launch planning' }).waitFor({ state: 'detached' })
      assert.deepEqual((await clears(page)).at(-1), { through: 5, meeting_id: 'm1' })
      assert.equal(await page.evaluate(() => localStorage.getItem('dockit.meeting-skips.v1.fixture-user')), null, 'skips of a cleared meeting are forgotten')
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
    console.log('\nMeeting follow-ups check passed')
  } finally {
    await browser.close()
  }
})().catch(error => { console.error(error); process.exit(1) })
