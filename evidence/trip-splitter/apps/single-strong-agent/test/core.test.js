// Run: node --test test/core.test.js
const test = require('node:test');
const assert = require('node:assert');
const T = require('../core.js');

test('amounts', () => {
  for (const [s, c] of [['12.50', 1250], ['12,50', 1250], [' 7 ', 700], ['0.01', 1], ['1,5', 150], ['19.99', 1999], ['99999999.99', 9999999999]]) {
    assert.equal(T.parseAmount(s).cents, c, s);
  }
  for (const s of ['', '0', '0.00', '-1', '1.234', '1,234', 'abc', '1e3', '1.2.3', '12.', '100000000', 'Infinity']) {
    assert.ok(T.parseAmount(s).error, s);
  }
});

test('leftover cents go to the first participants', () => {
  assert.deepEqual(T.splitCents(1000, [1, 1, 1]), [334, 333, 333]);
  assert.deepEqual(T.splitCents(1001, [2, 1, 1]), [501, 250, 250]);
  assert.deepEqual(T.splitCents(1, [1, 1, 1]), [1, 0, 0]);
});

test('random trips: shares are exact and payments settle everyone', () => {
  let seed = 7;
  const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let t = 0; t < 2000; t++) {
    const people = Array.from({ length: 1 + rnd(9) }, (_, i) => ({ id: i + 1, name: `P${i}` }));
    const expenses = Array.from({ length: rnd(10) }, (_, i) => {
      const parts = people.filter(() => rnd(2)).map((p) => ({ person: p.id, weight: 1 + rnd(t % 2 ? 5 : 999) }));
      if (!parts.length) parts.push({ person: 1, weight: 1 });
      const cents = 1 + rnd(t % 3 ? 5000 : 2e9);
      const shares = T.splitCents(cents, parts.map((p) => p.weight));
      assert.equal(shares.reduce((a, b) => a + b), cents);
      return { id: i + 1, desc: '', cents, payer: 1 + rnd(people.length), split: 'weights', parts };
    });
    const state = { version: 1, people, expenses };
    assert.deepEqual(T.parseState(JSON.stringify(state)), state);
    const net = new Map(T.balances(state).map((b) => [b.name, b.cents]));
    const pay = T.settle(T.balances(state));
    assert.ok(pay.length <= people.length - 1);
    for (const p of pay) {
      assert.ok(p.cents > 0);
      net.set(p.from, net.get(p.from) + p.cents);
      net.set(p.to, net.get(p.to) - p.cents);
    }
    assert.ok([...net.values()].every((c) => c === 0));
  }
});

test('undo brings back people who were removed after the delete', () => {
  const s = { version: 1, people: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }],
    expenses: [{ id: 9, desc: 'x', cents: 5, payer: 1, split: 'equal', parts: [{ person: 1, weight: 1 }, { person: 2, weight: 1 }] }] };
  const { state, undo } = T.deleteExpense(s, 9);
  assert.deepEqual(T.restoreExpense({ ...state, people: s.people.slice(1) }, undo), s);
  const again = T.restoreExpense({ ...state, people: [...s.people.slice(1), { id: 12, name: 'a' }] }, undo);
  assert.equal(again.people.length, 3);
  assert.equal(again.expenses[0].payer, 12);
  assert.deepEqual(again.expenses[0].parts.map((p) => p.person), [2, 12]);
});

test('damaged data is refused', () => {
  const ok = { version: 1, people: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }],
    expenses: [{ id: 3, desc: '', cents: 5, payer: 1, split: 'equal', parts: [{ person: 1, weight: 1 }] }] };
  T.parseState(JSON.stringify(ok));
  const breakers = [(s) => { s.people = {}; }, (s) => { s.version = 2; }, (s) => { s.people[1].name = 'a '; },
    (s) => { s.people[1].id = 1; }, (s) => { s.people[0] = null; }, (s) => { s.expenses[0].cents = 1.5; },
    (s) => { s.expenses[0].cents = -5; }, (s) => { s.expenses[0].payer = 8; }, (s) => { s.expenses[0].parts = []; },
    (s) => { s.expenses[0].parts[0].person = 8; }, (s) => { s.expenses[0].parts[0].weight = 0; },
    (s) => { s.expenses[0].split = 'x'; }, (s) => { s.expenses.push(s.expenses[0]); }, (s) => { s.expenses[0].desc = 4; }];
  for (const f of breakers) {
    const s = structuredClone(ok);
    f(s);
    assert.throws(() => T.parseState(JSON.stringify(s)), undefined, String(f));
  }
  for (const s of ['', '{', 'null', '[]', '1', '{}']) assert.throws(() => T.parseState(s));
});
