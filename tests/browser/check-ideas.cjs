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
    await page.getByRole('textbox', {name:'New task'}).waitFor()
    assert.equal(await button('Ideas').count(), 0)
    await page.getByRole('textbox',{name:'New task'}).fill('Research: read notes')
    await button('Add task').click()
    await page.waitForFunction(()=>__review.sections[__review.today].some(t=>t.text==='Research: read notes' && t.goalId==='r'))
    const text = 'Research: compare projections'
    const key = 'dockit-ideas-v1:' + JSON.stringify(['/fixture/tasks',null])
    await page.evaluate(({key,text})=>localStorage.setItem(key, JSON.stringify([{id:'idea_'+'a'.repeat(32),text,goalId:'r'}])), {key,text})
    const dialog = page.getByRole('dialog',{name:'Settings'})
    const storage = async () => {
      await button('Dockit').click()
      await button('Settings').click()
      await dialog.getByRole('button',{name:'Storage'}).click()
      await page.waitForFunction(()=>!document.querySelector('.settings-fields:disabled'))
    }
    await storage()
    await dialog.locator('.ideas-panel summary').click()
    await dialog.getByText(text).waitFor()
    assert.ok(await page.evaluate(()=>!__review.sections[__review.today].some(t=>t.id.startsWith('idea_'))))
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
    await storage()
    assert.equal(await dialog.locator('.idea-row').count(), 0)
    await switchFolder('/fixture/tasks')
    await page.reload()
    await storage()
    await dialog.locator('.ideas-panel summary').click()
    await page.evaluate(() => {__review.failSave = true})
    await dialog.getByRole('button', {name:/^Add to /}).click()
    await dialog.getByRole('alert').waitFor()
    await page.evaluate(() => {__review.failSave = false})
    await dialog.getByRole('button', {name:'Retry save'}).click()
    await dialog.getByText('Added to Dockit').waitFor()
    assert.deepEqual(await page.evaluate(title => __review.sections[__review.today]
      .filter(t => t.text === title).map(t => t.goalId), text), ['r'])
    await page.reload()
    await storage()
    assert.equal(await dialog.locator('.idea-row').count(),0)
    await page.keyboard.press('Escape')
    await page.evaluate(key=>localStorage.setItem(key,'{unreadable'),key)
    await storage()
    await dialog.getByRole('alert').waitFor()
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'{unreadable')
    console.log('PASS single task capture, local draft isolation, correction, undo, idempotent retries and damaged storage')
  } finally {await browser.close()}
})().catch(error=>{ console.error(error); process.exit(1) })
