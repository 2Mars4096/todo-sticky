const assert = require('node:assert/strict')
const { seedBridge, launch, testUrl } = require('../helpers/browser-fixture.cjs')

;(async () => {
  const browser = await launch()
  try {
    const page = await browser.newPage({viewport: {width: 340, height: 560}})
    page.setDefaultTimeout(8000)
    await page.addInitScript(seedBridge)
    await page.addInitScript(() => {
      localStorage.setItem('todo-sticky-goals-v1', JSON.stringify({
        sidebarCollapsed: true,
        targets: [{id:'r', text:'Research', done:false}, {id:'p', text:'Paper', done:false}],
        recurring: [],
      }))
    })
    await page.goto(testUrl)
    const button = name => page.getByRole('button', {name, exact:true})
    const dialog = page.getByRole('dialog', {name:'Ideas'})
    const text = 'Research: compare projections'
    await page.getByRole('textbox', {name:'New task'}).fill(text)
    await button('Ideas').click()
    await dialog.getByText('On this device').waitFor()
    assert.equal(await dialog.getByLabel('New idea').inputValue(), text)
    assert.equal(await dialog.getByLabel('Project', {exact:true}).inputValue(), 'r')
    await button('Save idea').click()
    assert.equal(await page.evaluate(() => __review.writes.length), 0)
    const picker = dialog.locator('.idea-row select')
    await picker.selectOption('p')
    await button('Undo').click()
    assert.equal(await picker.inputValue(), 'r')
    await button('Discard idea').click()
    assert.equal(await dialog.locator('.idea-row').count(), 0)
    await button('Undo').click()
    assert.equal(await picker.inputValue(), 'r')
    assert(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth))
    await page.keyboard.press('Escape')
    await dialog.waitFor({state:'hidden'})
    const switchFolder = folder => page.evaluate(kbPath => {
      localStorage.setItem('todo-sticky-test-fixture-v1', JSON.stringify({
        sections: __review.sections, settings: {...__review.settings, kbPath},
      }))
    }, folder)
    await switchFolder('/fixture/other')
    await page.reload()
    await button('Ideas').click()
    await dialog.waitFor()
    assert.equal(await dialog.locator('.idea-row').count(), 0)
    await switchFolder('/fixture/tasks')
    await page.reload()
    await button('Projects').click()
    await page.getByRole('button', {name:/^Open project Research/}).click()
    await button('Ideas').click()
    await dialog.getByText(text).waitFor()
    await page.evaluate(() => {__review.failSave = true})
    await dialog.getByRole('button', {name:/^Add to /}).click()
    await dialog.getByRole('alert').waitFor()
    await page.evaluate(() => {__review.failSave = false})
    await dialog.getByRole('button', {name:'Retry save'}).click()
    await dialog.getByText('Added to Dockit').waitFor()
    assert.deepEqual(await page.evaluate(title => __review.sections[__review.today]
      .filter(t => t.text === title).map(t => t.goalId), text), ['r'])
    await page.reload()
    await button('Ideas').click()
    await dialog.waitFor()
    assert.equal(await dialog.locator('.idea-row').count(), 0)
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find(k => k.startsWith('dockit-ideas-v1:'))
      localStorage.setItem(key, '{unreadable')
    })
    await dialog.getByLabel('New idea').fill(text)
    await button('Save idea').click()
    await dialog.getByRole('alert').waitFor()
    assert.equal(await dialog.getByLabel('New idea').inputValue(), text)
    assert.equal(await page.evaluate(() => localStorage.getItem(Object.keys(localStorage)
      .find(k => k.startsWith('dockit-ideas-v1:')))), '{unreadable')
    console.log('PASS local ideas, project match and correction, Undo, scoped inbox, idempotent retry and storage protection')
  } finally { await browser.close() }
})().catch(error => { console.error(error); process.exit(1) })
