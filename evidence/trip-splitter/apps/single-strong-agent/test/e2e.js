// Run: node test/e2e.js [screenshot-dir]   (needs Playwright with Chromium)
const { chromium } = require('playwright');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const url = 'file://' + path.join(__dirname, '..', 'index.html');
const shots = process.argv[2];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('request', (r) => /^https?:/.test(r.url()) && problems.push(r.url()));
  const $ = (id) => page.getByTestId(id);
  const cents = () => $('balance-item').evaluateAll((l) => l.map((e) => Number(e.dataset.cents)));
  const pays = () => $('payment-item').evaluateAll((l) => l.map((e) => [e.dataset.from, e.dataset.to, Number(e.dataset.cents)]));
  const person = async (n) => { await $('person-name').fill(n); await $('person-add').click(); };
  const error = async (re) => assert.match(await $('error').innerText(), re);
  const shot = (n) => shots && page.screenshot({ path: path.join(shots, n + '.png'), fullPage: true });
  const importText = (text) => $('import').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  const focused = () => page.evaluate(() => document.activeElement.dataset.testid);
  const noOverflow = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await page.goto(url);
  await shot('empty');

  // people
  await person('  Anna ');
  await person('anna'); await error(/already/);
  await person('   '); await error(/name/i);
  await person('Ben'); assert.equal(await $('error').count(), 0);
  await person('<img src=x onerror=alert(1)>');
  assert.equal(await page.locator('main img').count(), 0);
  assert.match(await $('person-item').nth(2).innerText(), /<img src=x/);

  // expenses
  await $('expense-desc').fill('Dinner');
  for (const bad of ['0', '-5', 'x', '1.234', '']) {
    await $('expense-amount').fill(bad); await $('expense-save').click(); await error(/amount|decimals/i);
  }
  await $('expense-amount').fill('10,00');
  for (let i = 0; i < 3; i++) await $('participant').nth(i).uncheck();
  await $('expense-save').click(); await error(/at least one/);
  for (let i = 0; i < 3; i++) await $('participant').nth(i).check();
  await $('expense-payer').selectOption({ label: 'Ben' });
  await $('expense-save').click();
  assert.deepEqual(await cents(), [-334, 667, -333]);
  assert.equal((await pays()).length, 2);
  await $('person-remove').nth(0).click(); await error(/Anna is part of 1 expense/);
  assert.equal(await $('person-item').count(), 3);

  // edit to weights, reload, edit again
  await $('expense-edit').click();
  assert.equal(await $('expense-amount').inputValue(), '10.00');
  await $('split-mode').selectOption('weights');
  await $('weight').nth(0).fill('0'); await $('expense-save').click(); await error(/weight for Anna/i);
  await $('weight').nth(0).fill('2'); await $('expense-save').click();
  assert.deepEqual(await cents(), [-500, 750, -250]);
  assert.equal(await focused(), 'expense-edit');
  await page.reload();
  assert.deepEqual(await cents(), [-500, 750, -250]);
  await $('expense-edit').click();
  assert.equal(await $('weight').nth(0).inputValue(), '2');
  assert.equal(await $('expense-payer').locator('option:checked').innerText(), 'Ben');

  // deleting the expense being edited, then removing a person, then undo
  await $('expense-delete').click();
  assert.equal(await $('expense-save').innerText(), 'Add expense');
  assert.equal(await focused(), 'undo');
  await $('person-remove').nth(0).click();
  assert.equal(await $('person-item').count(), 2);
  await $('undo').click();
  assert.deepEqual(await cents(), [-500, 750, -250]);
  assert.match(await $('person-item').nth(0).innerText(), /Anna/);
  assert.equal(await $('undo').isVisible(), false);

  // export and import
  const [dl] = await Promise.all([page.waitForEvent('download'), $('export').click()]);
  const exported = fs.readFileSync(await dl.path(), 'utf8');
  for (const bad of ['nope', '{}', exported.replace('"cents": 1000', '"cents": "1000"')]) {
    await importText(bad);
    await $('error').waitFor(); await error(/not imported/);
    assert.deepEqual(await cents(), [-500, 750, -250]);
  }
  await importText('{"version":1,"people":[],"expenses":[]}');
  await page.waitForFunction(() => !document.querySelector('[data-testid=person-item]'));
  await $('undo').click();
  assert.equal(await $('person-item').count(), 3);
  await page.evaluate(() => localStorage.clear()); await page.reload();
  assert.equal(await $('person-item').count(), 0);
  await importText(exported); await $('balance-item').first().waitFor();
  assert.deepEqual(await cents(), [-500, 750, -250]);

  // a second tab picks up changes
  const tab = await ctx.newPage(); await tab.goto(url);
  await tab.getByTestId('expense-delete').click();
  await page.waitForFunction(() => !document.querySelector('[data-testid=expense-item]'));
  await tab.close();

  // damaged storage
  for (const bad of ['{oops', 'null', '[]', '{"version":1,"people":[null],"expenses":[]}']) {
    await page.evaluate((v) => localStorage.setItem('tripsplit', v), bad); await page.reload();
    assert.ok(await page.locator('#notice').isVisible());
    await person('Zoe'); assert.equal(await $('person-item').count(), 1);
  }

  // keyboard only
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await $('person-name').focus();
  for (const n of ['Marta', 'Jonas', 'Priya and Sam', 'Lukas']) { await page.keyboard.type(n); await page.keyboard.press('Enter'); }
  const tabTo = async (id) => { for (let i = 0; i < 40; i++) { if (await focused() === id) return; await page.keyboard.press('Tab'); } assert.fail('cannot reach ' + id); };
  await tabTo('expense-desc'); await page.keyboard.type('Cabin for three nights');
  await tabTo('expense-amount'); await page.keyboard.type('412.00'); await page.keyboard.press('Enter');
  assert.equal(await $('expense-item').count(), 1);
  await tabTo('expense-delete'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  assert.equal(await $('expense-item').count(), 1);
  await tabTo('import'); 

  // look: long content, both widths and themes
  await $('expense-desc').fill('Fuel'); await $('expense-amount').fill('1286,45');
  await $('expense-payer').selectOption({ label: 'Jonas' });
  await $('split-mode').selectOption('weights'); await $('weight').nth(2).fill('2'); await $('expense-save').click();
  await $('expense-desc').fill('Boat tour'); await $('expense-amount').fill('90');
  await $('expense-payer').selectOption({ label: 'Lukas' }); await $('participant').nth(0).uncheck(); await $('expense-save').click();
  await $('expense-edit').nth(1).click();
  for (const colorScheme of ['light', 'dark']) for (const width of [1280, 375]) {
    await page.emulateMedia({ colorScheme }); await page.setViewportSize({ width, height: 800 });
    await noOverflow(); await shot(`${colorScheme}-${width}`);
  }
  await person('W'.repeat(120));
  await $('expense-desc').fill('D'.repeat(200)); await $('expense-amount').fill('99999999.99');
  await $('participant').nth(4).check(); await $('expense-save').click();
  await $('expense-delete').nth(1).click();
  await noOverflow(); await shot('long-375');
  await page.setViewportSize({ width: 320, height: 700 }); await noOverflow();

  assert.deepEqual(problems, []);
  await browser.close();
  console.log('e2e ok');
})().catch((e) => { console.error(e); process.exit(1); });
