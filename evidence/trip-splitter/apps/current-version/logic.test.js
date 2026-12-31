'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('./logic.js');

const people = ['Ana', 'Bo', 'Cy'].map((name, i) => ({ id: 'p' + i, name }));
const expense = (cents, extra) => Object.assign(
  { id: 'e1', desc: 'x', cents, payer: 'p0', participants: ['p0', 'p1', 'p2'], mode: 'equal', weights: {} }, extra);

test('amounts', () => {
  for (const [text, want] of [['12.50', 1250], ['12,50', 1250], [' 7 ', 700], ['0.01', 1],
    ['0', null], ['-1', null], ['1.234', null], ['abc', null], ['', null], ['1e3', null], ['1,000.00', null]]) {
    assert.strictEqual(L.parseAmount(text), want, text);
  }
});

test('shares add up; leftover cents go to the first people added', () => {
  for (const [e, want] of [
    [expense(1000), [334, 333, 333]],
    [expense(200, { participants: ['p2', 'p1', 'p0'] }), [67, 67, 66]],
    [expense(1, { participants: ['p1', 'p2'] }), [1, 0]],
    [expense(1000, { mode: 'weights', weights: { p0: 2, p1: 1, p2: 1 } }), [500, 250, 250]],
    [expense(100, { mode: 'weights', weights: { p0: 1, p1: 1, p2: 5 } }), [15, 14, 71]]
  ]) assert.deepStrictEqual([...L.shares(e, people).values()], want);
});

test('balances and settlement reach zero in at most people - 1 payments', () => {
  const state = { people, expenses: [expense(3000), expense(600, { payer: 'p1', participants: ['p1', 'p2'] })] };
  const bal = L.balances(state);
  assert.deepStrictEqual(bal.map(b => b.cents), [2000, -700, -1300]);
  assert.deepStrictEqual(L.settle(bal), [{ from: 'Cy', to: 'Ana', cents: 1300 }, { from: 'Bo', to: 'Ana', cents: 700 }]);
});

test('names are trimmed and unique ignoring case', () => {
  assert.ok(L.nameError(people, '   '));
  assert.ok(L.nameError(people, ' ANA '));
  assert.strictEqual(L.nameError(people, 'Dee'), null);
});

test('damaged data is rejected', () => {
  const good = { version: 1, people, expenses: [expense(5)] };
  assert.ok(L.validate(good));
  for (const bad of [null, [], {}, { version: 1, people: [null], expenses: [] },
    { ...good, expenses: [expense(1.5)] }, { ...good, expenses: [expense(5, { payer: 'p9' })] },
    { ...good, expenses: [expense(5, { participants: [] })] }, { ...good, expenses: [expense(5, { mode: 'weights' })] }]) {
    assert.strictEqual(L.validate(bad), null);
  }
});

test('undo brings back people removed after the delete', () => {
  const state = { people: people.slice(), expenses: [expense(900)] };
  const record = L.deletion(state, 'e1');
  state.expenses = [];
  state.people = [people[0], people[2]];
  assert.deepStrictEqual(L.restore(state, record), ['Bo']);
  assert.deepStrictEqual(state.people.map(p => p.name), ['Ana', 'Bo', 'Cy']);
  assert.ok(L.validate({ version: 1, ...state }));
});
