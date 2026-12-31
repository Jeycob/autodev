'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const T = require('./logic.js');

const trip = (...names) => names.reduce((s, n) => T.addPerson(s, n).state, T.emptyState());
const ids = (state) => state.people.map((p) => p.id);

// Builds the saveExpense input; weights are per person index, null leaves a person out.
function input(state, amountText, weights, { payer = 0, mode = 'equal', desc = 'Dinner', id } = {}) {
  const all = ids(state);
  const shares = weights.flatMap((w, i) => (w === null ? [] : [{ personId: all[i], weight: w }]));
  return { id, desc, amountText, payerId: all[payer], mode, shares };
}
const spend = (state, ...args) => {
  const result = T.saveExpense(state, input(state, ...args));
  assert.equal(result.ok, true, result.message);
  return result.state;
};

test('parseAmount', () => {
  for (const [text, cents] of [
    ['12.50', 1250], ['12,50', 1250], [' 7 ', 700], ['0.01', 1], ['3,5', 350],
    ['90071992547409.91', Number.MAX_SAFE_INTEGER], ['90071992547409.92', null],
    ['0', null], ['-5', null], ['1.234', null], ['1,000.00', null], ['abc', null], ['', null], ['1e3', null],
  ]) assert.equal(T.parseAmount(text), cents, JSON.stringify(text));
});

test('people: trimmed, unique ignoring case, kept while in an expense', () => {
  const state = spend(trip('  Ann  ', 'Bob', 'Cat'), '10', [1, 1, null]);
  assert.deepEqual(state.people.map((p) => p.name), ['Ann', 'Bob', 'Cat']);
  for (const name of ['', '   ', 'ann', ' BOB ']) assert.equal(T.addPerson(state, name).ok, false, name);
  for (const [index, ok] of [[0, false], [1, false], [2, true]]) {
    const result = T.removePerson(state, ids(state)[index]);
    assert.equal(result.ok, ok);
    if (!ok) assert.match(result.message, /expense/);
  }
  assert.equal(state.people.length, 3);
});

test('saveExpense refuses bad input', () => {
  const state = trip('Ann', 'Bob');
  const good = input(state, '10', [1, 1]);
  for (const [change, field] of [
    [{ desc: '  ' }, 'desc'], [{ amountText: '0' }, 'amount'], [{ amountText: '-1' }, 'amount'],
    [{ amountText: '1.005' }, 'amount'], [{ payerId: 'nobody' }, 'payer'], [{ shares: [] }, 'shares'],
    ...[0, -1, 1.5, NaN].map((weight) => [{ mode: 'weights', shares: [{ personId: ids(state)[0], weight }] }, 'shares']),
  ]) {
    const result = T.saveExpense(state, { ...good, ...change });
    assert.equal(result.ok, false, JSON.stringify(change));
    assert.equal(result.field, field, JSON.stringify(change));
    assert.ok(result.message);
  }
  assert.equal(state.expenses.length, 0);
});

test('shares add up exactly; leftover cents go to the first people added', () => {
  const state = trip('Ann', 'Bob', 'Cat');
  for (const [amount, weights, mode, expected] of [
    ['10.00', [1, 1, 1], 'equal', [334, 333, 333]],
    ['0.02', [1, 1, 1], 'equal', [1, 1, 0]],
    ['1.01', [null, 1, 1], 'equal', [51, 50]],
    ['10.00', [2, 1, null], 'weights', [667, 333]],
    ['1.00', [1, 2, 3], 'weights', [17, 33, 50]],
    ['90071992547409.91', [3, 3, null], 'weights', [4503599627370496, 4503599627370495]],
  ]) {
    const next = spend(state, amount, weights, { mode });
    // Participants listed backwards must not change who gets the leftover cent.
    const expense = { ...next.expenses[0], shares: [...next.expenses[0].shares].reverse() };
    assert.deepEqual(T.splitShares(expense, next.people).map((s) => s.cents), expected, amount);
  }
});

test('balances and settlement clear everyone in at most people - 1 payments', () => {
  for (const [names, expenses, expected] of [
    [['Ann', 'Bob', 'Cat'], [['30', [1, 1, 1], 0]], [2000, -1000, -1000]],
    [['Ann', 'Bob', 'Cat', 'Dan'], [['10', [1, 1, 1, null], 0], ['25.01', [1, 1, 1, 1], 1], ['7', [null, null, 1, 1], 3]], null],
    [['Ann', 'Bob'], [['5', [1, 1], 0], ['5', [1, 1], 1]], [0, 0]],
  ]) {
    const state = expenses.reduce((s, [amount, weights, payer]) => spend(s, amount, weights, { payer }), trip(...names));
    const list = T.balances(state);
    assert.deepEqual(list.map((b) => b.personId), ids(state));
    if (expected) assert.deepEqual(list.map((b) => b.cents), expected);
    const net = new Map(list.map((b) => [b.personId, b.cents]));
    const payments = T.settle(list);
    assert.ok(payments.length <= names.length - 1);
    for (const p of payments) {
      assert.ok(p.cents > 0);
      net.set(p.fromId, net.get(p.fromId) + p.cents);
      net.set(p.toId, net.get(p.toId) - p.cents);
    }
    assert.ok([...net.values()].every((c) => c === 0));
  }
});

test('edit, delete and undo without mutating the input', () => {
  const start = spend(spend(trip('Ann', 'Bob'), '10', [1, 1]), '20', [1, 1], { desc: 'Taxi' });
  const before = structuredClone(start);
  const [first, second] = start.expenses;
  const edited = spend(start, '12,50', [1, null], { id: first.id, desc: 'Lunch' });
  assert.deepEqual(edited.expenses.map((e) => [e.id, e.desc, e.cents]), [[first.id, 'Lunch', 1250], [second.id, 'Taxi', 2000]]);
  const deleted = T.deleteExpense(start, first.id).state;
  assert.deepEqual(deleted.expenses, [second]);
  assert.deepEqual(T.restoreExpense(deleted, first, 0).state, start);
  assert.equal(T.restoreExpense(start, first, 0).ok, false);
  assert.deepEqual(start, before);
});

test('undo is refused when a participant was removed meanwhile', () => {
  const state = spend(trip('Ann', 'Bob'), '10', [1, 1]);
  const gone = T.removePerson(T.deleteExpense(state, state.expenses[0].id).state, ids(state)[1]).state;
  assert.equal(T.restoreExpense(gone, state.expenses[0], 0).ok, false);
});

test('parseData accepts an export and refuses anything invalid', () => {
  const state = spend(trip('Ann', '<b>Bob</b>'), '10', [2, 1], { mode: 'weights' });
  assert.deepEqual(T.parseData(T.serialize(state)), { ok: true, state });
  for (const [label, damage] of [
    ['version', (d) => { d.version = 2; }],
    ['extra key', (d) => { d.extra = 1; }],
    ['numeric id', (d) => { d.people[0].id = 1; }],
    ['duplicate id', (d) => { d.people[1].id = d.people[0].id; }],
    ['duplicate name', (d) => { d.people[1].name = 'ANN'; }],
    ['empty name', (d) => { d.people[0].name = ''; }],
    ['duplicate expense', (d) => { d.expenses.push(d.expenses[0]); }],
    ['text cents', (d) => { d.expenses[0].cents = '1000'; }],
    ['unknown payer', (d) => { d.expenses[0].payerId = 'x'; }],
    ['unknown participant', (d) => { d.expenses[0].shares[0].personId = 'x'; }],
    ['repeated participant', (d) => { d.expenses[0].shares[1] = d.expenses[0].shares[0]; }],
    ['no participants', (d) => { d.expenses[0].shares = []; }],
    ['zero weight', (d) => { d.expenses[0].shares[0].weight = 0; }],
    ['weight in equal mode', (d) => { d.expenses[0].mode = 'equal'; }],
    ['unsafe total', (d) => {
      d.expenses[0].cents = Number.MAX_SAFE_INTEGER;
      d.expenses.push({ ...d.expenses[0], id: 'second' });
    }],
  ]) {
    const data = structuredClone(state);
    damage(data);
    const result = T.parseData(JSON.stringify(data));
    assert.equal(result.ok, false, label);
    assert.ok(result.message, label);
  }
  for (const text of ['', '{', 'null', '[]', '5']) assert.equal(T.parseData(text).ok, false, text);
});

test('storage: survives a reload, tolerates damage and failures', () => {
  const state = trip('Ann');
  const memory = new Map();
  const storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
  assert.equal(T.save(storage, state), true);
  assert.ok(memory.has('tripsplit'));
  assert.deepEqual(T.load(storage), state);
  const boom = () => { throw new Error('blocked'); };
  for (const bad of [{ getItem: () => null }, { getItem: () => '{oops' }, { getItem: () => '{"version":1}' }, { getItem: boom }]) {
    assert.deepEqual(T.load(bad), T.emptyState());
  }
  assert.equal(T.save({ setItem: boom }, state), false);
});
