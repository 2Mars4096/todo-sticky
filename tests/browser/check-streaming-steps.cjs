// Web/Mac: with a direct provider, suggested steps show on the row while the model writes them,
// then arrive as real steps with "Suggested steps added" and Undo. The fixture bridge streams
// one partial reply (one finished step) before answering.
const assert = require('node:assert/strict');
const { seedBridge, launch, testUrl } = require('../helpers/browser-fixture.cjs');
(async () => {
  const browser = await launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1000, height: 740 }, locale: 'en-US' });
    await context.addInitScript(seedBridge);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.goto(testUrl);
    const capture = page.getByRole('textbox', { name: 'New task', exact: true });
    await capture.waitFor();
    await capture.fill('Book the dentist');
    await capture.press('Control+Enter');
    await page.waitForFunction(() => __review.sections[__review.today].some(t => t.text === 'Book the dentist'));
    await page.getByRole('button', { name: 'Book the dentist', exact: true }).click();
    await page.getByRole('button', { name: 'Break Book the dentist into steps with AI', exact: true }).click();

    const draft = page.locator('.task-draft-steps li');
    await draft.first().waitFor();
    assert.deepEqual(await draft.allInnerTexts(), ['Confirm the smallest useful result'], 'only finished steps show');
    assert.equal(await page.evaluate(() => __review.sections[__review.today].find(t => t.text === 'Book the dentist').subtasks.length), 0,
      'drafts are not saved as steps');
    assert.ok(await page.evaluate(() => __review.calls.some(c => c.cmd === 'llm_breakdown' && c.args.streamId)), 'the request asked to stream');

    await page.getByRole('status').filter({ hasText: 'Suggested steps added' }).waitFor();
    assert.equal(await draft.count(), 0, 'drafts leave once the steps are added');
    await page.waitForFunction(() => __review.sections[__review.today].find(t => t.text === 'Book the dentist').subtasks.length === 2);
    await page.getByRole('status').filter({ hasText: 'Suggested steps added' }).getByRole('button', { name: 'Undo', exact: true }).click();
    await page.waitForFunction(() => __review.sections[__review.today].find(t => t.text === 'Book the dentist').subtasks.length === 0);

    // A day plan lists its finished blocks while drafted; Apply waits for the whole plan.
    await page.evaluate(() => { window.__review.streamSchedule = true })
    await page.getByRole('button', { name: 'Plan', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Plan day' });
    await dialog.getByRole('button', { name: 'Generate proposal', exact: true }).click();
    const block = dialog.locator('.day-plan-drafting li');
    await block.first().waitFor();
    assert.deepEqual(await block.allInnerTexts(), ['09:00–09:30 · Plot the main result']);
    assert.equal(await dialog.getByRole('button', { name: 'Apply plan', exact: true }).isEnabled().catch(() => false), false);
    await dialog.getByRole('button', { name: 'Apply plan', exact: true }).waitFor();
    await page.waitForFunction(() => !document.querySelector('.day-plan-drafting'));
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); }
  console.log('PASS streamed steps show on the row, then arrive as steps with Undo; plan blocks list while drafted');
})().catch(error => { console.error(error); process.exit(1); });
