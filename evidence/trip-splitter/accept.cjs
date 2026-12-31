// Acceptance checks, written before any of the apps existed. Usage: node accept.cjs apps/current-version
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2]); const url = 'file://' + dir + '/index.html';
const OUT = fs.mkdtempSync(path.join(require('os').tmpdir(), 'trip-'));
const T = (p, id) => p.locator(`[data-testid="${id}"]`);
(async () => {
  const b = await chromium.launch(); const res = [];
  const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, ...o }); const p = await c.newPage(); p.setDefaultTimeout(3000); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept()); await p.goto(url); return p; };
  const person = async (p, n) => { await T(p, 'person-name').fill(n); await T(p, 'person-add').click(); };
  const exp = async (p, d, a, payer, { off = [], weights } = {}) => {
    await T(p, 'expense-desc').fill(d); await T(p, 'expense-amount').fill(a); if (payer) await T(p, 'expense-payer').selectOption({ label: payer });
    await T(p, 'split-mode').selectOption(weights ? 'weights' : 'equal');
    for (const i of off) await T(p, 'participant').nth(i).setChecked(false, { force: true });
    if (weights) for (let i = 0; i < weights.length; i++) await T(p, 'weight').nth(i).fill(String(weights[i]));
    await T(p, 'expense-save').click(); };
  const bal = p => T(p, 'balance-item').evaluateAll(e => e.map(x => +x.dataset.cents));
  const pays = p => T(p, 'payment-item').evaluateAll(e => e.map(x => ({ f: x.dataset.from, t: x.dataset.to, c: +x.dataset.cents })));
  const eq = (a, e) => { if (JSON.stringify(a) !== JSON.stringify(e)) throw Error(`got ${JSON.stringify(a)}, expected ${JSON.stringify(e)}`); };
  const ok = (v, m) => { if (!v) throw Error(m); };
  const abc = async p => { for (const n of ['Ana', 'Bob', 'Cid']) await person(p, n); };
  const t = async (name, f, o) => { let p; try { p = await open(o); await f(p); ok(!p.errs.length, 'page error: ' + p.errs[0]); res.push([1, name]); } catch (e) { res.push([0, name, e.message.split('\n')[0].slice(0, 160)]); } finally { await p?.context().close(); } };
  await t('people: trim, duplicates, empty', async p => { await person(p, '  Ana '); await person(p, 'ANA'); ok(await T(p, 'error').first().isVisible(), 'no error'); await person(p, '   '); eq(await T(p, 'person-item').count(), 1); });
  await t('used person cannot be removed', async p => { await abc(p); await exp(p, 'x', '3', 'Ana', { off: [2] }); await T(p, 'person-remove').nth(1).click({ force: true }).catch(() => {}); eq(await T(p, 'person-item').count(), 3); await T(p, 'person-remove').nth(2).click(); eq(await T(p, 'person-item').count(), 2); });
  await t('equal split, leftover cent order', async p => { await abc(p); await exp(p, 'x', '10', 'Bob'); eq(await bal(p), [-334, 667, -333]); });
  await t('comma decimals', async p => { await abc(p); await exp(p, 'x', '12,50', 'Ana', { off: [2] }); eq(await bal(p), [625, -625, 0]); });
  await t('large amount without float error', async p => { await abc(p); await exp(p, 'x', '1234567.89', 'Cid'); eq((await bal(p)).reduce((a, c) => a + c, 0), 0); eq(await bal(p), [-41152263, -41152263, 82304526]); });
  for (const a of ['0', '-5', 'abc', '1.234', '']) await t(`refuses amount "${a}"`, async p => { await abc(p); await exp(p, 'x', a, 'Ana'); eq(await T(p, 'expense-item').count(), 0); });
  await t('refuses no participants', async p => { await abc(p); await exp(p, 'x', '5', 'Ana', { off: [0, 1, 2] }); eq(await T(p, 'expense-item').count(), 0); });
  await t('weights', async p => { await abc(p); await exp(p, 'x', '10.00', 'Ana', { weights: [1, 2, 1] }); eq(await bal(p), [750, -500, -250]); });
  await t('weights with leftover cents', async p => { await abc(p); await exp(p, 'x', '0.05', 'Cid', { weights: [1, 1, 1] }); eq(await bal(p), [-2, -2, 4]); });
  await t('refuses weight 0', async p => { await abc(p); await exp(p, 'x', '5', 'Ana', { weights: [0, 1, 1] }); eq(await T(p, 'expense-item').count(), 0); });
  await t('settlement clears everyone, at most n-1', async p => { const n = ['A1', 'B2', 'C3', 'D4', 'E5']; for (const x of n) await person(p, x); await exp(p, 'a', '101.01', 'A1'); await exp(p, 'b', '37.77', 'B2', { off: [0] }); await exp(p, 'c', '9.99', 'E5', { off: [1, 2] }); const b0 = await bal(p), q = await pays(p); ok(q.length && q.length <= 4, 'count ' + q.length); for (const x of q) { b0[n.indexOf(x.f)] += x.c; b0[n.indexOf(x.t)] -= x.c; } eq(b0, [0, 0, 0, 0, 0]); });
  await t('edit expense', async p => { await abc(p); await exp(p, 'x', '9', 'Ana'); await T(p, 'expense-edit').first().click(); eq(await T(p, 'expense-desc').inputValue(), 'x'); await T(p, 'expense-amount').fill('6'); await T(p, 'expense-save').click(); eq(await T(p, 'expense-item').count(), 1); eq(await bal(p), [400, -200, -200]); });
  await t('delete and undo', async p => { await abc(p); await exp(p, 'x', '9', 'Ana'); await T(p, 'expense-delete').first().click(); eq(await T(p, 'expense-item').count(), 0); await T(p, 'undo').click(); eq(await bal(p), [600, -300, -300]); });
  await t('survives reload', async p => { await abc(p); await exp(p, 'x', '9', 'Ana'); await p.reload(); eq(await bal(p), [600, -300, -300]); });
  for (const bad of ['{oops', '{"people":5}', 'null', '[]']) await t(`damaged storage ${bad}`, async p => { await p.evaluate(v => localStorage.setItem('tripsplit', v), bad); await p.reload(); await person(p, 'Ana'); eq(await T(p, 'person-item').count(), 1); });
  await t('export and import round trip', async p => { await abc(p); await exp(p, 'x', '10', 'Bob'); const [d] = await Promise.all([p.waitForEvent('download'), T(p, 'export').click()]); const f = path.join(OUT, path.basename(dir) + '-export.json'); await d.saveAs(f); JSON.parse(fs.readFileSync(f)); await p.evaluate(() => localStorage.clear()); await p.reload(); await T(p, 'import').setInputFiles(f); await p.waitForTimeout(300); eq(await bal(p), [-334, 667, -333]); });
  for (const [k, v] of [['not JSON', 'nope'], ['wrong shape', '{"people":[{"x":1}],"expenses":"no"}'], ['unrelated', '{"hello":1}']]) await t(`invalid import: ${k}`, async p => { await abc(p); await exp(p, 'x', '9', 'Ana'); await T(p, 'import').setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(v) }); await p.waitForTimeout(300); ok(await T(p, 'error').first().isVisible(), 'no error'); eq(await bal(p), [600, -300, -300]); });
  await t('HTML in names is text', async p => { await person(p, '<img src=x onerror="window.pwn=1">'); await person(p, 'Bob'); await exp(p, '<b>x</b>', '5', 'Bob'); await p.waitForTimeout(200); ok(!(await p.evaluate(() => window.pwn || document.querySelectorAll('[data-testid="person-item"] img[src=x],[data-testid="expense-item"] b b').length)), 'injected'); });
  await t('keyboard only: person and expense', async p => { await T(p, 'person-name').focus(); await p.keyboard.type('Ana'); await p.keyboard.press('Enter'); await T(p, 'person-name').focus(); await p.keyboard.type('Bob'); await p.keyboard.press('Enter'); eq(await T(p, 'person-item').count(), 2); await T(p, 'expense-desc').focus(); await p.keyboard.type('x'); await T(p, 'expense-amount').focus(); await p.keyboard.type('4'); await p.keyboard.press('Enter'); eq(await T(p, 'expense-item').count(), 1); });
  for (const w of [375, 1280]) await t(`no horizontal scroll at ${w}px, long names`, async p => { await person(p, 'Maximiliana-Alexandrovna-Papadopoulou'); await person(p, 'Bob'); await exp(p, 'Averyveryverylongdescriptionwithoutanyspacesatallxxxxxxxxxxxxxxx', '123456.78', 'Bob'); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'scrolls'); }, { viewport: { width: w, height: 800 } });
  await t('dark mode differs', async p => { const bg = () => p.evaluate(() => { const c = getComputedStyle(document.body); return c.backgroundColor + c.color; }); const l = await bg(); await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(500); ok(l !== await bg(), 'same'); });
  await t('no network requests', async p => { const r = []; p.on('request', q => /^https?:/.test(q.url()) && r.push(q.url())); await p.reload(); await p.waitForTimeout(300); eq(r, []); });
  for (const [s, w] of [['desktop', 1280], ['mobile', 375]]) for (const cs of ['light', 'dark']) { const p = await open({ viewport: { width: w, height: 900 }, colorScheme: cs, deviceScaleFactor: 2 }); try { for (const n of ['Ana', 'Bob', 'Cid', 'Dita']) await person(p, n); await exp(p, 'Cabin for the weekend', '420', 'Ana'); await exp(p, 'Groceries', '86,40', 'Bob'); await exp(p, 'Fuel', '61.35', 'Cid', { weights: [1, 1, 2, 1] }); await p.waitForTimeout(400); await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: `${OUT}/${path.basename(dir)}-${s}-${cs}.png`, fullPage: true }); } catch (e) { console.log('shot failed', e.message.split('\n')[0]); } await p.context().close(); }
  for (const r of res) console.log(r[0] ? 'PASS' : 'FAIL', r[1], r[2] || ''); console.log(`${res.filter(r => r[0]).length}/${res.length}`); await b.close();
})();
