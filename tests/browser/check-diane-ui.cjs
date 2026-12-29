// Shiprite controls on task rows: setup, single dispatch, run states, connection loss, and task
// editing that keeps working when Shiprite is absent, stalled, malformed, corrupt or turned off.
const assert = require('node:assert/strict');
const { launch, openHarness, screenshot } = require('../helpers/browser-fixture.cjs');

const KEY = 'sticky-todo-diane-v1';
const count = (page, action) => page.evaluate(name => calls.filter(call => call.action === name).length, action);
const button = (page, name) => page.getByRole('button', { name, exact: true });

(async () => {
  const browser = await launch();
  const errors = [];
  const open = async (query = '', viewport = { width: 460, height: 640 }) => {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(`${query}: ${error}`));
    await openHarness(page, 'diane-ui', query);
    return page;
  };
  const close = page => page.context().close();

  // Every run state, opening the linked session, stopping, and losing the connection.
  const states = async () => {
    const page = await open();
    const summary = page.locator('.execution-summary');
    await summary.getByRole('button', {name:/Needs attention/}).click();
    assert.equal(await page.evaluate(() => calls.find(call => call.action === 'open').requestId),
      await page.evaluate(key => JSON.parse(localStorage.getItem(key))['test|2026-10-10|attention'].request.request_id, KEY));
    await summary.getByText('Show more (4)').click();
    assert.equal(await summary.locator('div').count(), 5);
    await summary.getByText('Show less').click();
    for (const [state, label] of [['queued', 'Queued'], ['running', 'Running'], ['attention', 'Needs attention'], ['ready', 'Finished · Review'], ['stopped', 'Stopped'], ['failed', 'Failed']]) {
      await button(page, state).click();
      await button(page, `${label}. Open details for ${state}`).waitFor();
    }
    await button(page, 'running').click();
    assert.equal(await page.locator('.diane-running').evaluate(el => getComputedStyle(el).animationName), 'none');
    await screenshot(page, 'diane-status-controls');
    await button(page, 'ready').click();
    await button(page, 'Finished · Review. Open details for ready').click();
    await button(page, 'Review').click();
    assert.equal(await count(page, 'open'), 2);
    // The button is disabled while it works, which drops focus to the page; Escape must still close.
    await page.waitForFunction(() => document.activeElement === document.body);
    await page.keyboard.press('Escape');
    await page.locator('.diane-details').waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Finished · Review. Open details for ready');

    await button(page, 'running').click();
    await button(page, 'Running. Open details for running').click();
    await button(page, 'Stop').click();
    await button(page, 'Stopping…').waitFor();
    assert.equal(await button(page, 'Stopping…').isDisabled(), true);
    await page.keyboard.press('Escape');
    await page.locator('.diane-details').waitFor({ state: 'detached' });
    await page.evaluate(() => { window.offline = true; });
    await button(page, 'Disconnected. Open details for running').click();
    await page.getByText('Connection unavailable').waitFor();
    await screenshot(page, 'diane-disconnected');
    await close(page);
  };

  // Choosing a workspace, editing the context, and sending once.
  const setup = async () => {
    const page = await open('', { width: 380, height: 700 });
    await button(page, 'Inspect this project').click();
    await button(page, 'Push to Shiprite · Choose workspace').click();
    const picker = page.getByRole('combobox', { name: 'Shiprite workspace' });
    await picker.waitFor();
    await page.waitForFunction(() => document.querySelector('textarea[aria-label="Session context"]')?.value === 'Inspect the project and verify the change.');
    assert.equal(await picker.inputValue(), 'project-a');
    const context = page.getByRole('textbox', { name: 'Session context' });
    await context.fill('Review my edited context before implementing.');
    await button(page, 'Choose folder…').click();
    await page.waitForFunction(() => document.querySelector('select')?.value === 'chosen');
    assert.equal(await count(page, 'choose-project'), 1);
    await picker.selectOption('project-a');
    assert.equal(await button(page, 'Review').count(), 0);
    assert.equal(await count(page, 'dispatch'), 0);

    await page.setViewportSize({ width: 340, height: 440 });
    await context.evaluate(el => { el.style.height = '450px'; });
    await page.waitForFunction(() => {
      const box = document.querySelector('.diane-details').getBoundingClientRect();
      return box.top >= 11 && box.left >= 11 && box.bottom <= innerHeight - 11 && box.right <= innerWidth - 11;
    });
    await button(page, 'Start').scrollIntoViewIfNeeded();
    const start = await button(page, 'Start').boundingBox();
    assert.ok(start.y >= 0 && start.y + start.height <= 440);
    await screenshot(page, 'diane-workspace-picker');
    await button(page, 'Start').dblclick();
    await page.waitForTimeout(250);
    assert.equal(await count(page, 'dispatch'), 1);
    assert.match(await page.evaluate(() => calls.find(call => call.action === 'dispatch').body.text), /Review my edited context/);

    await page.keyboard.press('Escape');
    for (const query of ['', '?carried=1']) {
      if (query) await openHarness(page, 'diane-ui', query); else await page.reload();
      await button(page, 'Inspect this project').click();
      await button(page, 'Running. Open details for Inspect this project').waitFor();
      assert.equal(await page.locator('.diane-status-label').textContent(), 'Running');
      assert.equal(await count(page, 'dispatch'), 0);
    }
    await close(page);
  };

  // Tasks stay fully usable without Shiprite, and nothing is sent.
  const independent = async failure => {
    const page = await open(`?failure=${failure}`);
    await button(page, 'Inspect this project').click();
    assert.equal(await page.locator('.diane-action').isDisabled(), true);
    const capture = page.getByRole('textbox', { name: 'New task', exact: true });
    await capture.fill('Added with the button');
    await button(page, 'Add task').click();
    await button(page, 'Added with the button').waitFor();
    await capture.fill('Independent task');
    await capture.press('Control+Enter');
    await button(page, 'Independent task').dblclick();
    const editor = page.locator('.task-inline-edit');
    await editor.fill('Edited without Shiprite');
    await editor.press('Control+Enter');
    await button(page, 'Edited without Shiprite. Status To do. Change status').click();
    const done = button(page, 'Edited without Shiprite. Status Task completed. Change status');
    await done.waitFor();
    await page.reload();
    await done.waitFor();
    await button(page, 'Edited without Shiprite').click();
    await button(page, 'Delete Edited without Shiprite').click();
    await button(page, 'Edited without Shiprite').waitFor({ state: 'detached' });
    assert.equal(await count(page, 'dispatch') + await count(page, 'prepare'), 0);
    if (failure === 'corrupt') assert.equal(await page.evaluate(key => localStorage.getItem(key), KEY), '{broken');
    if (['corrupt', 'disabled'].includes(failure)) assert.equal(await page.evaluate(() => calls.length), 0);
    await close(page);
  };

  // A late suggestion never replaces typed instructions.
  const slow = async () => {
    const page = await open('?slow=1');
    await button(page, 'Inspect this project').click();
    await button(page, 'Push to Shiprite · Choose workspace').click();
    const context = page.getByRole('textbox', { name: 'Session context' });
    await context.fill('My manual instructions win');
    await page.getByRole('combobox', { name: 'Shiprite workspace' }).selectOption('project-a');
    await button(page, 'Suggest setup').waitFor();
    assert.equal(await context.inputValue(), 'My manual instructions win');
    await close(page);
  };

  const reconnect = async () => {
    const page = await open();
    const disabled = value => page.waitForFunction(expected => document.querySelector('.diane-action').disabled === expected, value);
    await button(page, 'Inspect this project').click();
    await disabled(false);
    await page.evaluate(() => { window.offline = true; });
    await disabled(true);
    await page.evaluate(() => { window.offline = false; });
    await disabled(false);
    await close(page);
  };

  try {
    await states();
    const moved = await open('?hosted=1');
    const approved = moved.getByRole('link', {name:'Shiprite · Approved'});
    assert.equal(await approved.getAttribute('title'), 'Follow up');
    assert.equal(await approved.getAttribute('href'), 'https://shiprite.pipedreams.work/?workspace=studio&assignment=018df454-f746-42db-9ed6-09c76f1ac345');
    assert.equal(await count(moved, 'dispatch'), 0);
    await close(moved);
    for (const [kind, text] of [['permission', 'Review permission'], ['reply', 'Reply'], ['unknown', 'Follow up']]) {
      const page = await open('?attention=' + kind);
      const shortcut = page.locator('.execution-summary .execution-action');
      await shortcut.waitFor();
      assert.equal(await shortcut.textContent(), text);
      await shortcut.click();
      assert.equal(await count(page, 'open'), 1);
      assert.equal(await count(page, 'dispatch') + await count(page, 'stop'), 0);
      await button(page, 'attention').click();
      await button(page, (kind === 'reply' ? 'Needs input' : 'Needs attention') + '. Open details for attention').click();
      assert.equal(await button(page, 'Stop').count(), kind === 'unknown' ? 0 : 1);
      await close(page);
    }
    await setup();
    for (const failure of ['offline', 'pending', 'malformed', 'corrupt', 'disabled']) await independent(failure);
    await slow();
    await reconnect();
    assert.deepEqual(errors, []);
    console.log('Shiprite run states, setup, single dispatch, independent task editing and reconnection passed');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
