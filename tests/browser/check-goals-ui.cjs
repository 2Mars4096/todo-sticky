const assert = require('node:assert/strict');
const { launch, openHarness, screenshot } = require('../helpers/browser-fixture.cjs');

(async () => {
  const browser = await launch();
  try {
    // A fresh context keeps this localStorage fixture separate from real data.
    const context = await browser.newContext({ viewport: { width: 350, height: 640 } });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await openHarness(page, 'goals-ui');
    const goal = page.getByRole('textbox', { name: 'Add project', exact: true });
    await goal.waitFor();
    await screenshot(page, 'goals-empty');
    assert.equal(await page.getByRole('button', { name: 'Add', exact: true }).count(), 0);
    await goal.fill('Publish a useful research note');
    await goal.press('Enter');
    await page.locator('.capture-kind').selectOption('recurring');
    const routine = page.getByRole('textbox', { name: 'Add a routine', exact: true });
    await routine.fill('Review next week');
    await routine.press('Enter');

    await page.getByRole('button', { name: 'Publish a useful research note', exact: true }).focus();
    await page.keyboard.press('Enter');
    const edit = page.getByRole('textbox', { name: 'Edit Publish a useful research note', exact: true });
    await edit.fill('Share a research note');
    await edit.press('Enter');
    await page.getByRole('button', { name: 'Complete Share a research note', exact: true }).click();
    await page.reload();
    await page.getByRole('button', { name: 'Reactivate Share a research note', exact: true }).waitFor();

    await page.getByRole('button', { name: 'Review next week', exact: true }).dblclick();
    const routineEdit = page.getByRole('textbox', { name: 'Edit Review next week', exact: true });
    await routineEdit.fill('Discard this change');
    await routineEdit.press('Escape');
    await page.getByRole('button', { name: 'Review next week', exact: true }).waitFor();
    await screenshot(page, 'goals-filled');
    // Delete acts at once with Undo instead of asking first.
    await page.getByRole('button', { name: 'Delete Share a research note', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Share a research note', exact: true }).count(), 0);
    await page.getByRole('status').filter({ hasText: /removed|Deleted/ }).getByRole('button', { name: 'Undo', exact: true }).click();
    await page.getByRole('button', { name: 'Reactivate Share a research note', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Delete Share a research note', exact: true }).click();
    await page.reload();
    await page.locator('.capture-kind').selectOption('targets');
    await page.getByRole('textbox', { name: 'Add project', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Share a research note', exact: true }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Review next week', exact: true }).count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    const notebook = await context.newPage();
    await notebook.addInitScript(require('../helpers/browser-fixture.cjs').seedBridge);
    await notebook.addInitScript(() => {
      localStorage.setItem('todo-sticky-goals-v1',JSON.stringify({sidebarCollapsed:true,recurring:[],
        targets:Array.from({length:60},(_,i)=>({id:'goal'+i,text:'Project '+i,done:false}))}));
    });
    await notebook.goto(require('../helpers/browser-fixture.cjs').testUrl);
    await notebook.getByRole('button',{name:'Projects',exact:true}).click();
    const field = notebook.locator('#quick-add-goal');
    const bounds = await field.boundingBox();
    await notebook.locator('.projects-page .sidebar-body').evaluate(el=>{el.scrollTop=el.scrollHeight});
    assert.deepEqual(await field.boundingBox(),bounds,'capture remains fixed when the list scrolls');
    await field.fill('Research draft');
    await notebook.locator('.capture-kind').selectOption('recurring');
    assert.equal(await field.inputValue(),'');
    await notebook.locator('.capture-kind').selectOption('targets');
    assert.equal(await field.inputValue(),'Research draft');
    await notebook.getByRole('button',{name:'Add project',exact:true}).click();
    await notebook.getByRole('button',{name:'Open project Research draft'}).waitFor();
    assert.equal(await field.inputValue(),'');
    assert.ok(await notebook.locator('.projects-page .sidebar-body').evaluate(el=>el.scrollTop < 24));
    await notebook.close();
    console.log('PASS compact goal/routine entry, keyboard edit, cancel, complete, delete with Undo and reload persistence');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error.stack); process.exit(1); });
