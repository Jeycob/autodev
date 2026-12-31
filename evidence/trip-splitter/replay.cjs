// Three defects that the review in the first run found in its own build, replayed on every version.
// Usage: node replay.cjs apps/current-version
const { chromium } = require('playwright'); const url = 'file://' + require('path').resolve(process.argv[2]) + '/index.html';
const T = (p, id) => p.locator(`[data-testid="${id}"]`);
(async () => { const b = await chromium.launch(); const add = async (p, n) => { await T(p, 'person-name').fill(n); await T(p, 'person-add').click(); };
  const run = async (name, f) => { const c = await b.newContext(); const p = await c.newPage(); p.setDefaultTimeout(3000); p.on('dialog', d => d.accept()); await p.goto(url); let r; try { r = await f(p, c); } catch (e) { r = 'error ' + e.message.split('\n')[0]; } console.log(r === true ? 'PASS' : 'FAIL', name, r === true ? '' : JSON.stringify(r)); await c.close(); };
  const bal = p => T(p, 'balance-item').evaluateAll(e => e.map(x => +x.dataset.cents));
  const label = p => T(p, 'expense-payer').evaluate(s => s.selectedOptions[0]?.textContent.trim());
  await run('two tabs keep both changes', async (p, c) => { await add(p, 'Ann'); const q = await c.newPage(); await q.goto(url); await add(p, 'Bob'); await q.waitForTimeout(300); await add(q, 'Cid'); await q.waitForTimeout(100); await p.reload(); const n = await T(p, 'person-item').count(); return n === 3 || n; });
  await run('person added during edit does not join the expense', async p => { await add(p, 'Ann'); await add(p, 'Bob'); await T(p, 'expense-desc').fill('x'); await T(p, 'expense-amount').fill('10'); await T(p, 'expense-save').click(); await T(p, 'expense-edit').click(); await add(p, 'Cid'); await T(p, 'expense-save').click(); const v = await bal(p); return v[2] === 0 || v; });
  await run('removed payer is not silently replaced', async p => { for (const n of ['Ann', 'Bob', 'Cid']) await add(p, n); await T(p, 'expense-desc').fill('x'); await T(p, 'expense-amount').fill('10'); await T(p, 'expense-payer').selectOption({ label: 'Cid' }); await T(p, 'person-remove').nth(2).click(); await T(p, 'expense-save').click(); const n = await T(p, 'expense-item').count(); return n === 0 || 'saved for ' + await label(p); });
  await b.close(); })();
