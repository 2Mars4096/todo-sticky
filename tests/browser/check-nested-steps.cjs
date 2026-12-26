// Web/Mac notebook: steps at every depth, one drag for place and level, keyboard levels and Undo.
// Run against `npx vite --host 127.0.0.1 --port 5173 --strictPort` with the browser fixture.
const assert = require('node:assert/strict')
const path = require('node:path')
const { seedBridge, launch, testUrl } = require('../helpers/browser-fixture.cjs')

const shots = process.env.NESTED_SCREENSHOTS
const passes = []
const pass = text => { passes.push(text); console.log('PASS ' + text) }

function seedNotebook() {
  if (localStorage.getItem('todo-sticky-test-fixture-v1')) return
  const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
  const day = offset => { const d = new Date(); d.setDate(d.getDate() + offset); return iso(d) }
  const t = (id, text, subtasks = [], status = 'todo') => ({ id, text, status, subtasks })
  localStorage.setItem('todo-sticky-test-fixture-v1', JSON.stringify({ sections: {
    [day(0)]: [
      t('launch', 'Plan the launch', [
        t('l1', 'Write the announcement', [
          t('l1a', 'Draft the headline', [t('l1a1', 'List three options')]),
          t('l1b', 'Draft the body'),
        ]),
        t('l2', 'Pick a date'),
      ]),
      t('venue', 'Book the venue', [t('v1', 'Call two venues')]),
      t('errand', 'Buy printer paper'),
    ],
    [day(-1)]: [t('prototype', 'Decide which prototype to continue', [t('p1', 'Compare notes')])],
  } }))
}

;(async () => {
  const browser = await launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 460, height: 900 } })
    const errors = []
    page.on('pageerror', error => errors.push(String(error)))
    await page.addInitScript(seedNotebook)
    await page.addInitScript(seedBridge)
    await page.goto(testUrl)

    const saved = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__review.sections[window.__review.today])))
    const shape = list => list.map(item => item.subtasks.length ? [item.id, shape(item.subtasks)] : item.id)
    const waitShape = async (expected, message) => {
      try {
        await page.waitForFunction(expected => {
          const shape = list => list.map(item => item.subtasks.length ? [item.id, shape(item.subtasks)] : item.id)
          return JSON.stringify(shape(window.__review.sections[window.__review.today])) === JSON.stringify(expected)
        }, expected, { timeout: 4000 })
      } catch { assert.deepEqual(shape(await saved()), expected, message) }
    }
    const original = [['launch', [['l1', [['l1a', ['l1a1']], 'l1b']], 'l2']], ['venue', ['v1']], 'errand']
    const grip = (text, parent) => page.getByRole('button', { name: parent ? `Reorder ${text} within ${parent}` : `Reorder ${text}`, exact: true })
    const row = text => page.locator('.task-item[data-tree-depth]').filter({ has: page.getByRole('button', { name: text, exact: true }) })
    const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const undo = async () => {
      await page.locator('.task-undo-notice').getByRole('button', { name: 'Undo', exact: true }).click()
      await waitShape(original, 'Undo restores the structure')
    }
    const showSteps = async name => {
      const button = page.getByRole('button', { name: new RegExp(`^Show steps for ${name}\\.`) })
      if (await button.count()) await button.click()
      await page.getByRole('button', { name: new RegExp(`^Hide steps for ${name}\\.`) }).waitFor()
    }
    /** Presses a grip, moves to `target(rects)` = {y, dx}, runs `during`, then releases. */
    const drag = async (handle, target, during) => {
      const from = await handle.boundingBox()
      const x = from.x + from.width / 2, y = from.y + from.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await frame()
      const to = await target()
      await page.mouse.move(x + 2, y + 6, { steps: 2 })
      await page.mouse.move(x + to.dx, to.y, { steps: 10 })
      await frame()
      if (during) await during()
      await page.mouse.up()
      await frame()
    }
    const below = async (text, fraction = 0.8) => { const box = await row(text).boundingBox(); return box.y + box.height * fraction }
    const lineLabel = () => page.locator('.tree-drop-line .tree-drop-label').textContent()

    await showSteps('Plan the launch')
    await showSteps('Book the venue')
    await row('List three options').waitFor()

    // 1. Every level renders, each one indent further right with the same grip-to-checkbox gap.
    for (const width of [340, 460]) {
      await page.setViewportSize({ width, height: 900 })
      const metrics = await page.locator('.task-item[data-tree-depth]').evaluateAll(rows => rows.map(row => {
        const grip = row.querySelector('.task-drag-handle svg').getBoundingClientRect()
        const box = row.querySelector('.task-checkbox').getBoundingClientRect()
        const rule = row.classList.contains('subtask') ? parseFloat(getComputedStyle(row, '::before').left) + row.getBoundingClientRect().left : null
        return { text: row.querySelector('.task-text').textContent, depth: Number(row.dataset.treeDepth), grip: grip.x, box: box.x, rule, handle: row.querySelector('.task-drag-handle').getBoundingClientRect().x }
      }))
      const indent = width === 340 ? 16 : 20
      const byText = Object.fromEntries(metrics.map(item => [item.text, item]))
      assert.deepEqual(['Plan the launch', 'Write the announcement', 'Draft the headline', 'List three options'].map(text => byText[text]?.depth), [0, 1, 2, 3])
      const root = byText['Plan the launch']
      for (const item of metrics) {
        assert.ok(Math.abs((item.box - item.grip) - (root.box - root.grip)) < 0.5, `gap at depth ${item.depth}, ${width}px`)
        assert.ok(Math.abs(item.grip - root.grip - item.depth * indent) < 0.5, `indent at depth ${item.depth}, ${width}px: ${item.grip - root.grip}`)
        if (item.rule !== null) assert.ok(Math.abs(item.rule - item.handle) < 0.5 && item.rule < item.grip, `step rule left of the grip at depth ${item.depth}`)
      }
    }
    await page.setViewportSize({ width: 460, height: 900 })
    if (shots) {
      await page.evaluate(() => { document.activeElement?.blur(); document.body.click() })
      await frame()
      await page.locator('.task-list').screenshot({ path: path.join(shots, 'web-nested-levels.png') })
    }
    pass('tiers 1–3 render with one grip-to-checkbox gap and a 20 px (16 px at 340 px) indent per level, step rules left of each grip')

    // 2. Toggle, edit, copy and delete with Undo at depth 3.
    await page.getByRole('button', { name: 'List three options. Status To do. Change status', exact: true }).click()
    await page.waitForFunction(() => {
      const l1a = window.__review.sections[window.__review.today][0].subtasks[0].subtasks[0]
      return l1a.subtasks[0].status === 'done' && l1a.status === 'done'
    })
    await page.getByRole('button', { name: 'List three options. Status Task completed. Change status', exact: true }).click()
    await page.waitForFunction(() => window.__review.sections[window.__review.today][0].subtasks[0].subtasks[0].status === 'partial')
    await page.getByRole('button', { name: 'List three options', exact: true }).dblclick()
    const edit = page.getByRole('textbox', { name: 'Edit title: List three options', exact: true })
    await edit.fill('List four options')
    await edit.press('Meta+Enter')
    await page.waitForFunction(() => window.__review.sections[window.__review.today][0].subtasks[0].subtasks[0].subtasks[0].text === 'List four options')
    await page.getByRole('button', { name: 'Write the announcement', exact: true }).click()
    await page.getByRole('button', { name: 'Copy Write the announcement as checklist', exact: true }).click()
    const copied = await page.evaluate(() => window.__review.calls.filter(call => call.cmd === 'plugin:clipboard-manager|write_text').pop()?.args)
    assert.match(JSON.stringify(copied), /Write the announcement\\n  - \[[ ~]\] Draft the headline\\n    - \[[ ~]\] List four options\\n  - \[ \] Draft the body/)
    await page.getByRole('button', { name: 'List four options', exact: true }).click()
    assert.equal(await page.getByRole('button', { name: /^Move List four options to / }).count(), 0, 'moving a deep step to another day is not offered')
    await page.getByRole('button', { name: 'Delete List four options', exact: true }).click()
    await page.getByRole('button', { name: 'Pick a date', exact: true }).click()
    assert.equal(await page.getByRole('button', { name: /^Move Pick a date to / }).count(), 1, 'a task\'s own step still moves to another day')
    await waitShape([['launch', [['l1', ['l1a', 'l1b']], 'l2']], ['venue', ['v1']], 'errand'])
    await page.locator('.task-undo-notice').getByRole('button', { name: 'Undo', exact: true }).click()
    await waitShape(original, 'deleted deep step returns to its parent')
    pass('depth 3 toggles (parent step completes and reopens), edits, copies its subtree as a checklist and deletes with Undo restoring it under its parent; Move to another day is hidden for deep steps')

    // 3. Drag a step into another task's steps.
    await drag(grip('Pick a date', 'Plan the launch'), async () => ({ y: await below('Call two venues'), dx: 0 }), async () => {
      assert.equal(await lineLabel(), 'Step of “Book the venue”')
    })
    await waitShape([['launch', [['l1', [['l1a', ['l1a1']], 'l1b']]]], ['venue', ['v1', 'l2']], 'errand'])
    await undo()
    pass('a step dragged below another task\'s step joins that task; one Undo restores it')

    // 4. Drag a step left to the top level.
    await drag(grip('Call two venues', 'Book the venue'), async () => ({ y: await below('Call two venues', 0.5) + 1, dx: -26 }), async () => {
      assert.equal(await lineLabel(), 'Task')
      const line = await page.locator('.tree-drop-line').boundingBox(), check = await row('Book the venue').locator('.task-checkbox').boundingBox()
      assert.ok(Math.abs(line.x - (check.x + 5)) <= 1.5, `line starts at the task checkbox: ${line.x} vs ${check.x + 5}`)
    })
    await waitShape([['launch', [['l1', [['l1a', ['l1a1']], 'l1b']], 'l2']], 'venue', 'v1', 'errand'])
    await undo()
    pass('a step dragged left becomes a task after its former task, with the drop line at the task checkbox')

    // 5. Drag a task right under the row above, two levels deep, and capture the indented line.
    await drag(grip('Buy printer paper'), async () => ({ y: await below('Buy printer paper', 0.5) + 1, dx: 50 }), async () => {
      assert.equal(await lineLabel(), 'Step of “Call two venues”')
      const line = await page.locator('.tree-drop-line').boundingBox(), check = await row('Call two venues').locator('.task-checkbox').boundingBox()
      assert.ok(Math.abs(line.x - (check.x + 20 + 5)) <= 1.5, `line one level right of the step checkbox: ${line.x} vs ${check.x + 25}`)
      if (shots) await page.locator('.task-list').screenshot({ path: path.join(shots, 'web-nested-drag.png') })
    })
    await waitShape([['launch', [['l1', [['l1a', ['l1a1']], 'l1b']], 'l2']], ['venue', [['v1', ['errand']]]]])
    await undo()
    // Deeper than the row above is clamped to one level below it.
    await drag(grip('Buy printer paper'), async () => ({ y: await below('Buy printer paper', 0.5) + 1, dx: 200 }), async () => {
      assert.equal(await lineLabel(), 'Step of “Call two venues”')
    })
    await waitShape([['launch', [['l1', [['l1a', ['l1a1']], 'l1b']], 'l2']], ['venue', [['v1', ['errand']]]]])
    await undo()
    pass('a task dragged right becomes a step of the row above; level is clamped to one below that row')

    // 6. Refusals: into its own steps, and Escape cancels.
    await page.waitForTimeout(500)
    const writes = await page.evaluate(() => window.__review.writes.length)
    await drag(grip('Plan the launch'), async () => ({ y: await below('List four options', 0.5), dx: 72 }), async () => {
      assert.equal(await page.locator('.tree-drop-line').count(), 0, 'no drop line inside its own subtree')
      const dimmed = await page.locator('.task-item.dragging').count()
      assert.equal(dimmed, 6, 'the dragged task carries its five steps')
    })
    await drag(grip('Write the announcement', 'Plan the launch'), async () => ({ y: await below('Draft the body', 0.5), dx: 48 }), async () => {
      assert.equal(await page.locator('.tree-drop-line').count(), 0)
    })
    await drag(grip('Pick a date', 'Plan the launch'), async () => ({ y: await below('Call two venues'), dx: 0 }), async () => {
      assert.equal(await page.locator('.tree-drop-line').count(), 1)
      await page.keyboard.press('Escape')
      await frame()
      assert.equal(await page.locator('.tree-drop-line').count(), 0)
    })
    await page.waitForTimeout(500)
    assert.equal(await page.evaluate(() => window.__review.writes.length), writes)
    assert.deepEqual(shape(await saved()), original)
    pass('dropping into its own subtree is refused (no line, no write) and Escape cancels a drag')

    // 7. Keyboard at depth 2: Up/Down among siblings, Alt+Left up a level, Alt+Right back, then Undo.
    const headline = grip('Draft the headline', 'Write the announcement')
    await headline.focus()
    await page.keyboard.press('ArrowDown')
    await waitShape([['launch', [['l1', ['l1b', ['l1a', ['l1a1']]]], 'l2']], ['venue', ['v1']], 'errand'])
    await headline.focus()
    await page.keyboard.press('ArrowUp')
    await waitShape(original)
    await headline.focus()
    await page.keyboard.press('Alt+ArrowLeft')
    await waitShape([['launch', [['l1', ['l1b']], ['l1a', ['l1a1']], 'l2']], ['venue', ['v1']], 'errand'])
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Reorder Draft the headline within Plan the launch')
    assert.match(await page.locator('.task-reorder-status').textContent(), /up a level/)
    await page.keyboard.press('Alt+ArrowRight')
    await waitShape([['launch', [['l1', ['l1b', ['l1a', ['l1a1']]]], 'l2']], ['venue', ['v1']], 'errand'])
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Reorder Draft the headline within Write the announcement')
    assert.equal(await page.locator('.task-reorder-status').textContent(), 'Moved into Write the announcement.')
    await page.keyboard.press('Alt+ArrowRight')
    await waitShape([['launch', [['l1', [['l1b', [['l1a', ['l1a1']]]]]], 'l2']], ['venue', ['v1']], 'errand'])
    await page.locator('.task-undo-notice').getByRole('button', { name: 'Undo', exact: true }).click()
    await waitShape([['launch', [['l1', ['l1b', ['l1a', ['l1a1']]]], 'l2']], ['venue', ['v1']], 'errand'], 'Undo reverses only the last move')
    pass('keyboard at depth 2: Arrow Up/Down reorder siblings, Alt+Arrow Left/Right change the level with focus kept on the grip and an announcement; Undo reverses the last move')

    // 8. Earlier tasks keep their date: their steps are not part of today's tree.
    await page.reload()
    const earlier = page.getByRole('button', { name: /Earlier tasks/ })
    if (await earlier.getAttribute('aria-expanded') === 'false') await earlier.click()
    await page.locator('.task-item[data-reorder-scope]').filter({ hasText: 'Decide which prototype to continue' }).waitFor()
    assert.equal(await page.locator('.task-item[data-tree-depth]').filter({ hasText: 'Decide which prototype to continue' }).count(), 0)
    assert.deepEqual(errors, [])
    pass('carried tasks stay outside today\'s tree; no page errors')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exit(1) })
