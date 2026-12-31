// Logic and storage for the trip splitter. Pure functions, no DOM; classic script so it works from file://.
(function () {
  'use strict';

  const KEY = 'tripsplit';
  const fail = (field, message) => ({ ok: false, field, message });
  const done = (state) => ({ ok: true, state });
  const emptyState = () => ({ version: 1, people: [], expenses: [] });
  const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

  function newId(items) {
    let id;
    do id = Math.random().toString(36).slice(2, 10);
    while (!id || items.some((item) => item.id === id));
    return id;
  }

  function parseAmount(text) {
    const match = typeof text === 'string' && /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text.trim());
    if (!match) return null;
    const cents = Number(match[1] + (match[2] || '').padEnd(2, '0'));
    return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
  }

  // Balances stay exact only while the sum of all amounts is a safe integer.
  const totalFits = (expenses) =>
    Number.isSafeInteger(expenses.reduce((sum, expense) => sum + expense.cents, 0));

  // Returns null for a good expense, otherwise the failure to report.
  function checkExpense(expense, people) {
    const known = new Set(people.map((person) => person.id));
    if (typeof expense.desc !== 'string' || !expense.desc.trim()) return fail('desc', 'Enter a description.');
    if (!Number.isSafeInteger(expense.cents) || expense.cents <= 0) return fail('amount', 'Enter an amount above zero, like 12.50.');
    if (!known.has(expense.payerId)) return fail('payer', 'Choose who paid.');
    if (expense.mode !== 'equal' && expense.mode !== 'weights') return fail('mode', 'Choose how to split the amount.');
    if (!Array.isArray(expense.shares) || !expense.shares.length) return fail('shares', 'Select at least one participant.');
    const seen = new Set();
    for (const share of expense.shares) {
      if (!share || !known.has(share.personId) || seen.has(share.personId)) return fail('shares', 'Select each participant from the list, once.');
      seen.add(share.personId);
      if (!Number.isSafeInteger(share.weight) || share.weight < 1) return fail('shares', 'Enter each weight as a whole number, 1 or more.');
      if (expense.mode === 'equal' && share.weight !== 1) return fail('shares', 'Use weight 1 for an equal split.');
    }
    return null;
  }

  const copyExpense = (e) => ({
    id: e.id, desc: e.desc, cents: e.cents, payerId: e.payerId, mode: e.mode,
    shares: e.shares.map((s) => ({ personId: s.personId, weight: s.weight })),
  });

  function addPerson(state, name) {
    const trimmed = String(name ?? '').trim();
    if (!trimmed) return fail('name', 'Enter a name.');
    if (state.people.some((p) => sameName(p.name, trimmed))) return fail('name', 'That name is taken. Enter a different one.');
    return done({ ...state, people: [...state.people, { id: newId(state.people), name: trimmed }] });
  }

  function removePerson(state, id) {
    if (!state.people.some((p) => p.id === id)) return fail('person', 'Choose a person from the list.');
    const used = state.expenses.some((e) => e.payerId === id || e.shares.some((s) => s.personId === id));
    if (used) return fail('person', 'This person is part of an expense. Edit or delete that expense first.');
    return done({ ...state, people: state.people.filter((p) => p.id !== id) });
  }

  function saveExpense(state, input) {
    const editing = input.id !== undefined && input.id !== null && input.id !== '';
    if (editing && !state.expenses.some((e) => e.id === input.id)) return fail('expense', 'That expense is gone. Add it as a new one.');
    const cents = parseAmount(input.amountText);
    const shares = Array.isArray(input.shares)
      ? input.shares.map((s) => ({ personId: s.personId, weight: input.mode === 'equal' ? 1 : s.weight }))
      : [];
    const expense = {
      id: editing ? input.id : newId(state.expenses),
      desc: String(input.desc ?? '').trim(),
      cents, payerId: input.payerId, mode: input.mode, shares,
    };
    const problem = checkExpense(expense, state.people);
    if (problem) return problem;
    const expenses = editing
      ? state.expenses.map((e) => (e.id === expense.id ? expense : e))
      : [...state.expenses, expense];
    if (!totalFits(expenses)) return fail('amount', 'The total is too large. Enter a smaller amount.');
    return done({ ...state, expenses });
  }

  function deleteExpense(state, id) {
    if (!state.expenses.some((e) => e.id === id)) return fail('expense', 'Choose an expense from the list.');
    return done({ ...state, expenses: state.expenses.filter((e) => e.id !== id) });
  }

  function restoreExpense(state, expense, index) {
    if (state.expenses.some((e) => e.id === expense.id)) return fail('expense', 'That expense is already in the list.');
    const problem = checkExpense(expense, state.people);
    if (problem) return fail(problem.field, 'Cannot undo: someone in this expense was removed. Add the expense again.');
    const expenses = state.expenses.slice();
    const at = Number.isInteger(index) ? Math.min(Math.max(index, 0), expenses.length) : expenses.length;
    expenses.splice(at, 0, copyExpense(expense));
    if (!totalFits(expenses)) return fail('amount', 'Cannot undo: the total is too large. Delete another expense first.');
    return done({ ...state, expenses });
  }

  function splitShares(expense, people) {
    const weights = new Map(expense.shares.map((s) => [s.personId, BigInt(s.weight)]));
    const taking = people.filter((p) => weights.has(p.id));
    const total = taking.reduce((sum, p) => sum + weights.get(p.id), 0n);
    // BigInt: cents times weight can pass the safe integer range.
    const shares = taking.map((p) => ({
      personId: p.id,
      cents: Number((BigInt(expense.cents) * weights.get(p.id)) / total),
    }));
    let left = expense.cents - shares.reduce((sum, s) => sum + s.cents, 0);
    for (let i = 0; left > 0; i++, left--) shares[i].cents++;
    return shares;
  }

  function balances(state) {
    const net = new Map(state.people.map((p) => [p.id, 0]));
    for (const expense of state.expenses) {
      // Subtract the payer's own share before adding, so sums never leave the safe range.
      for (const share of splitShares(expense, state.people)) {
        if (share.personId === expense.payerId) continue;
        net.set(share.personId, net.get(share.personId) - share.cents);
        net.set(expense.payerId, net.get(expense.payerId) + share.cents);
      }
    }
    return state.people.map((p) => ({ personId: p.id, cents: net.get(p.id) }));
  }

  // Largest debtor pays largest creditor. Each payment clears at least one person, the last clears two.
  function settle(list) {
    const open = list.map((b) => ({ ...b }));
    const payments = [];
    for (;;) {
      let from = null;
      let to = null;
      for (const b of open) {
        if (b.cents < 0 && (!from || b.cents < from.cents)) from = b;
        if (b.cents > 0 && (!to || b.cents > to.cents)) to = b;
      }
      if (!from || !to) return payments;
      const cents = Math.min(-from.cents, to.cents);
      from.cents += cents;
      to.cents -= cents;
      payments.push({ fromId: from.personId, toId: to.personId, cents });
    }
  }

  const hasKeys = (value, keys) =>
    value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every((k) => Object.hasOwn(value, k));
  const isText = (value) => typeof value === 'string' && value !== '' && value === value.trim();

  function isState(data) {
    if (!hasKeys(data, ['version', 'people', 'expenses']) || data.version !== 1) return false;
    if (!Array.isArray(data.people) || !Array.isArray(data.expenses)) return false;
    const ids = new Set();
    const names = new Set();
    for (const p of data.people) {
      if (!hasKeys(p, ['id', 'name']) || !isText(p.id) || !isText(p.name)) return false;
      if (ids.has(p.id) || names.has(p.name.toLowerCase())) return false;
      ids.add(p.id);
      names.add(p.name.toLowerCase());
    }
    const expenseIds = new Set();
    for (const e of data.expenses) {
      if (!hasKeys(e, ['id', 'desc', 'cents', 'payerId', 'mode', 'shares'])) return false;
      if (!isText(e.id) || expenseIds.has(e.id) || !isText(e.desc)) return false;
      expenseIds.add(e.id);
      if (!Array.isArray(e.shares) || !e.shares.every((s) => hasKeys(s, ['personId', 'weight']))) return false;
      if (checkExpense(e, data.people)) return false;
    }
    return totalFits(data.expenses);
  }

  function parseData(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return { ok: false, message: 'This is not a JSON file. Choose a file made with Export.' };
    }
    if (!isState(data)) return { ok: false, message: 'This file has invalid data. Choose a file made with Export.' };
    return done(data);
  }

  function load(storage) {
    try {
      const result = parseData(storage.getItem(KEY));
      return result.ok ? result.state : emptyState();
    } catch {
      return emptyState();
    }
  }

  function save(storage, state) {
    try {
      storage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  const serialize = (state) => JSON.stringify(state, null, 2);

  const api = {
    emptyState, parseAmount, addPerson, removePerson, saveExpense, deleteExpense, restoreExpense,
    splitShares, balances, settle, parseData, load, save, serialize,
  };
  globalThis.Tripsplit = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
