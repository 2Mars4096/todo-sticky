// Web/Mac: Regenerate sends every album already suggested, earlier batches are one press away
// while another is found, and the history survives a reload, a changed task list and an error.
const assert = require('node:assert/strict');
const { seedBridge, launch, testUrl, screenshot } = require('../helpers/browser-fixture.cjs');
(async () => {
  const browser = await launch();
  try {
    const context = await browser.newContext({ viewport: { width: 420, height: 740 } });
    await context.addInitScript(seedBridge);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    const open = () => page.getByRole('button', { name: 'Albums', exact: true }).click();
    const panel = page.getByRole('region', { name: 'Albums for working' });
    const titles = () => panel.locator('.album-title-line strong').allInnerTexts();
    const button = name => panel.getByRole('button', { name, exact: true });
    const requests = () => page.evaluate(() => __review.calls.filter(call => call.cmd === 'llm_recommend_albums').map(call => call.args.excludeAlbums.map(album => album.title)));

    await page.goto(testUrl);
    await open();
    await panel.getByText('Album 1-1', { exact: true }).waitFor();
    assert.equal(await panel.locator('.album-pages').count(), 0, 'one batch needs no pager');
    assert.deepEqual(await requests(), [[]]);
    assert.match(await panel.locator('.album-context').innerText(), /Share the first usable todo-sticky release \+5$/);

    await button('Regenerate').click();
    await panel.getByText('Album 2-1', { exact: true }).waitFor();
    assert.deepEqual((await requests())[1], ['Album 1-1', 'Album 1-2', 'Album 1-3', 'Album 1-4']);
    assert.equal(await panel.locator('.album-pages span').innerText(), '2/2');
    await screenshot(page, 'album-history-newest');

    // Reading an earlier batch, by button or arrow key, asks for nothing.
    await button('Previous albums').click();
    assert.equal((await titles())[0], 'Album 1-1');
    await screenshot(page, 'album-history-earlier');
    await page.keyboard.press('ArrowRight');
    assert.equal((await titles())[0], 'Album 2-1');
    await page.keyboard.press('ArrowRight');
    assert.equal((await titles())[0], 'Album 2-1');
    assert.equal((await requests()).length, 2);

    // While more are found, earlier batches stay readable and the page does not jump.
    await page.evaluate(() => { __review.albumDelayMs = 700 });
    await button('Regenerate').click();
    await panel.locator('.album-loading-list').waitFor();
    assert.equal(await panel.locator('.album-pages span').innerText(), '3/3');
    await button('Previous albums').click();
    assert.equal((await titles())[0], 'Album 2-1');
    await page.waitForFunction(() => document.querySelector('.album-recommendations')?.getAttribute('aria-busy') === 'false');
    assert.equal((await titles())[0], 'Album 2-1');
    await button('Next albums').click();
    assert.equal((await titles())[0], 'Album 3-1');
    assert.equal((await requests())[2].length, 8);

    // An error keeps the albums and the history.
    await page.evaluate(() => { __review.albumDelayMs = 50; __review.albumError = 'Fixture provider unavailable' });
    await button('Regenerate').click();
    await panel.getByText('Could not find albums').waitFor();
    assert.equal((await titles())[0], 'Album 3-1');

    // A reload and a changed task list open the latest batch without another request.
    await page.reload();
    const capture = page.getByRole('textbox', { name: 'New task', exact: true });
    await capture.waitFor();
    await capture.fill('Sort the reading list');
    await capture.press('Control+Enter');
    await page.waitForFunction(() => __review.sections[__review.today].some(task => task.text === 'Sort the reading list'));
    await open();
    assert.equal((await titles())[0], 'Album 3-1');
    assert.equal(await panel.locator('.album-pages span').innerText(), '3/3');
    assert.deepEqual(await requests(), []);
    await button('Regenerate').click();
    await page.waitForFunction(() => __review.calls.some(call => call.cmd === 'llm_recommend_albums'));
    assert.equal((await requests())[0].length, 12);

    const overflow = await panel.evaluate(node => node.scrollWidth - node.clientWidth);
    assert.ok(overflow <= 0, `panel overflows by ${overflow}px`);
    assert.deepEqual(errors, []);
    console.log('Albums: exclusions, paging while loading, errors, reload and changed tasks');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
