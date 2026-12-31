/* Pure trip logic: no DOM, no storage. Money is always an integer number of cents. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TripCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // These limits keep amount * weight inside the exact integer range.
  const MAX_CENTS = 9999999999; // 99 999 999.99
  const MAX_WEIGHT = 999;
  const MAX_ID = 1e12;

  const emptyState = () => ({ version: 1, people: [], expenses: [] });
  const cleanName = (raw) => String(raw).normalize('NFC').trim();
  const nameKey = (name) => cleanName(name).toLowerCase();

  function checkName(people, raw) {
    const name = cleanName(raw);
    if (!name) return { error: 'Enter a name.' };
    if (people.some((p) => nameKey(p.name) === nameKey(name))) {
      return { error: `${name} is already on the trip. Use a different name.` };
    }
    return { name };
  }

  function parseAmount(raw) {
    const text = String(raw).trim();
    if (!text) return { error: 'Enter an amount, for example 12.50.' };
    if (/^[-−]/.test(text)) return { error: 'The amount must be more than zero.' };
    if (/^\d+[.,]\d{3,}$/.test(text)) {
      return { error: 'Use at most two decimals and no thousands separator, for example 1250.50.' };
    }
    const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text);
    if (!m) return { error: 'Enter the amount as a number, for example 12.50.' };
    const cents = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0'));
    if (cents === 0) return { error: 'The amount must be more than zero.' };
    if (cents > MAX_CENTS) return { error: `The amount can be at most ${formatCents(MAX_CENTS)}.` };
    return { cents };
  }

  function parseWeight(raw) {
    const text = String(raw).trim();
    const n = /^\d+$/.test(text) ? Number(text) : 0;
    return n >= 1 && n <= MAX_WEIGHT ? n : null;
  }

  const plainCents = (c) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
  // Groups thousands with a narrow no-break space, so neither comma nor point is ambiguous.
  const formatCents = (c) => plainCents(Math.abs(c)).replace(/\B(?=(\d{3})+\.)/g, '\u202f');

  /* Weights in people order -> shares in the same order; they sum exactly to cents. */
  function splitCents(cents, weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    const shares = weights.map((w) => Math.floor((cents * w) / total));
    let left = cents - shares.reduce((a, b) => a + b, 0);
    for (let i = 0; left > 0; i++, left--) shares[i]++;
    return shares;
  }

  function balances(state) {
    const net = new Map(state.people.map((p) => [p.id, 0]));
    for (const e of state.expenses) {
      net.set(e.payer, net.get(e.payer) + e.cents);
      const shares = splitCents(e.cents, e.parts.map((p) => p.weight));
      e.parts.forEach((p, i) => net.set(p.person, net.get(p.person) - shares[i]));
    }
    return state.people.map((p) => ({ id: p.id, name: p.name, cents: net.get(p.id) }));
  }

  /* Largest debtor pays largest creditor. Each payment clears at least one person
     and the last one clears two, hence at most (people - 1) payments. */
  function settle(list) {
    const owes = list.filter((b) => b.cents < 0).map((b) => ({ name: b.name, left: -b.cents }));
    const gets = list.filter((b) => b.cents > 0).map((b) => ({ name: b.name, left: b.cents }));
    const largest = (a) => a.reduce((m, x) => (x.left > m.left ? x : m));
    const open = (a) => a.filter((x) => x.left > 0);
    const payments = [];
    for (let o = owes, g = gets; o.length && g.length; o = open(o), g = open(g)) {
      const from = largest(o);
      const to = largest(g);
      const cents = Math.min(from.left, to.left);
      from.left -= cents;
      to.left -= cents;
      payments.push({ from: from.name, to: to.name, cents });
    }
    return payments;
  }

  const inPeopleOrder = (people, parts) => {
    const at = new Map(people.map((p, i) => [p.id, i]));
    return parts.slice().sort((a, b) => at.get(a.person) - at.get(b.person));
  };

  const isUsed = (state, id) =>
    state.expenses.some((e) => e.payer === id || e.parts.some((p) => p.person === id));

  function deleteExpense(state, id) {
    const index = state.expenses.findIndex((e) => e.id === id);
    const expense = state.expenses[index];
    const involved = state.people.filter(
      (p) => p.id === expense.payer || expense.parts.some((x) => x.person === p.id));
    return {
      state: { ...state, expenses: state.expenses.filter((e) => e.id !== id) },
      undo: { expense, index, involved },
    };
  }

  /* People may have been removed since the delete. Bring them back in their old place,
     or use the person who has the same name now. */
  function restoreExpense(state, undo) {
    let people = state.people.slice();
    const idFor = new Map();
    for (const old of undo.involved) {
      const match = people.find((p) => p.id === old.id)
        || people.find((p) => nameKey(p.name) === nameKey(old.name));
      if (!match) people.push(old);
      idFor.set(old.id, (match || old).id);
    }
    people.sort((a, b) => a.id - b.id); // ids grow in the order people were added
    const { expense } = undo;
    const parts = expense.parts.map((p) => ({ ...p, person: idFor.get(p.person) }));
    const expenses = state.expenses.slice();
    expenses.splice(undo.index, 0, {
      ...expense, payer: idFor.get(expense.payer), parts: inPeopleOrder(people, parts),
    });
    return { ...state, people, expenses };
  }

  /* Text -> valid state, or throws. Used for both stored and imported data. */
  function parseState(text) {
    const need = (ok, why) => { if (!ok) throw new Error(why); };
    const isObj = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
    const isInt = (x, max) => Number.isInteger(x) && x >= 1 && x <= max;
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('it is not valid JSON'); }
    need(isObj(data) && data.version === 1 && Array.isArray(data.people) && Array.isArray(data.expenses),
      'it is not a Trip splitter export');

    const people = [];
    for (const p of data.people) {
      need(isObj(p) && isInt(p.id, MAX_ID) && typeof p.name === 'string', 'a person is damaged');
      need(!people.length || p.id > people[people.length - 1].id, 'the people are damaged');
      const { name, error } = checkName(people, p.name);
      need(!error, 'it has an empty or duplicate name');
      people.push({ id: p.id, name });
    }
    const ids = new Set(people.map((p) => p.id));
    const seen = new Set();
    const expenses = data.expenses.map((e, i) => {
      const n = `expense ${i + 1}`;
      need(isObj(e) && isInt(e.id, MAX_ID) && !seen.has(e.id) && typeof e.desc === 'string', `${n} is damaged`);
      seen.add(e.id);
      need(isInt(e.cents, MAX_CENTS), `${n} has an invalid amount`);
      need(ids.has(e.payer), `${n} has an unknown payer`);
      need(e.split === 'equal' || e.split === 'weights', `${n} has an unknown split`);
      need(Array.isArray(e.parts) && e.parts.length > 0, `${n} has no participants`);
      const used = new Set();
      const parts = e.parts.map((p) => {
        need(isObj(p) && ids.has(p.person) && !used.has(p.person), `${n} has invalid participants`);
        need(isInt(p.weight, MAX_WEIGHT) && (e.split === 'weights' || p.weight === 1), `${n} has an invalid weight`);
        used.add(p.person);
        return { person: p.person, weight: p.weight };
      });
      return { id: e.id, desc: e.desc.trim(), cents: e.cents, payer: e.payer, split: e.split,
        parts: inPeopleOrder(people, parts) };
    });
    return { version: 1, people, expenses };
  }

  return { MAX_WEIGHT, emptyState, checkName, parseAmount, parseWeight, plainCents, formatCents,
    splitCents, balances, settle, isUsed, deleteExpense, restoreExpense, parseState };
});
