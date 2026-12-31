// Pure rules of the app: money, splitting, settlement and data checks. No DOM here.
(function (root) {
  'use strict';

  var MAX_CENTS = 100000000000; // 1 000 000 000.00
  var MAX_WEIGHT = 1000000;
  var MAX_NAME = 60;
  var MAX_DESC = 120;
  var MAX_PEOPLE = 200;
  var MAX_EXPENSES = 10000;

  // "12.50" or "12,50" -> 1250; anything else, including zero, -> null
  function parseAmount(text) {
    var m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(String(text).trim());
    if (!m) return null;
    var cents = Number(m[1]) * 100 + Number(((m[2] || '') + '00').slice(0, 2));
    return cents > 0 && cents <= MAX_CENTS ? cents : null;
  }

  function parseWeight(text) {
    var t = String(text).trim();
    var n = Number(t);
    return /^\d+$/.test(t) && n >= 1 && n <= MAX_WEIGHT ? n : null;
  }

  function formatCents(cents) {
    var abs = Math.abs(cents);
    var whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+$)/g, '\u202f');
    return (cents < 0 ? '\u2212' : '') + whole + '.' + String(abs % 100).padStart(2, '0');
  }

  function fold(name) { return name.normalize('NFC').toLowerCase(); }

  // Returns a message, or null when the name can be added.
  function nameError(people, raw) {
    var name = String(raw).trim();
    if (!name) return 'Type a name first.';
    if (name.length > MAX_NAME) return 'Names can have up to ' + MAX_NAME + ' characters.';
    if (people.some(function (p) { return fold(p.name) === fold(name); })) {
      return '\u201c' + name + '\u201d is already on the trip. Add a different name.';
    }
    if (people.length >= MAX_PEOPLE) return 'A trip can have up to ' + MAX_PEOPLE + ' people.';
    return null;
  }

  // Cents owed by each participant, keyed by person id, in the order people were added.
  function shares(expense, people) {
    var part = people.filter(function (p) { return expense.participants.indexOf(p.id) !== -1; });
    var weights = part.map(function (p) {
      return BigInt(expense.mode === 'weights' ? expense.weights[p.id] : 1);
    });
    var total = weights.reduce(function (a, b) { return a + b; }, 0n);
    var out = new Map();
    var left = expense.cents;
    part.forEach(function (p, i) {
      var share = Number(BigInt(expense.cents) * weights[i] / total);
      out.set(p.id, share);
      left -= share;
    });
    for (var i = 0; i < left; i++) out.set(part[i].id, out.get(part[i].id) + 1);
    return out;
  }

  // Positive: the person gets money back.
  function balances(state) {
    var bal = new Map(state.people.map(function (p) { return [p.id, 0]; }));
    state.expenses.forEach(function (e) {
      bal.set(e.payer, bal.get(e.payer) + e.cents);
      shares(e, state.people).forEach(function (share, id) { bal.set(id, bal.get(id) - share); });
    });
    return state.people.map(function (p) { return { id: p.id, name: p.name, cents: bal.get(p.id) }; });
  }

  // Largest debtor pays largest creditor; each payment settles at least one of them.
  function settle(list) {
    var rest = list.map(function (b) { return { id: b.id, name: b.name, cents: b.cents }; });
    var payments = [];
    for (;;) {
      var from = null, to = null;
      rest.forEach(function (b) {
        if (b.cents < 0 && (!from || b.cents < from.cents)) from = b;
        if (b.cents > 0 && (!to || b.cents > to.cents)) to = b;
      });
      if (!from || !to) return payments;
      var cents = Math.min(-from.cents, to.cents);
      from.cents += cents;
      to.cents -= cents;
      payments.push({ from: from.name, to: to.name, cents: cents });
    }
  }

  function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function isId(v) { return typeof v === 'string' && /^[pe][a-z0-9]{1,30}$/.test(v); }
  function emptyState() { return { version: 1, people: [], expenses: [] }; }

  // Returns a clean copy of saved or imported data, or null if anything is wrong.
  function validate(data) {
    if (!isObject(data) || data.version !== 1 || !Array.isArray(data.people) || !Array.isArray(data.expenses)) return null;
    if (data.people.length > MAX_PEOPLE || data.expenses.length > MAX_EXPENSES) return null;
    var state = emptyState();
    var ids = new Set();
    for (var i = 0; i < data.people.length; i++) {
      var p = data.people[i];
      if (!isObject(p) || !isId(p.id) || ids.has(p.id) || typeof p.name !== 'string' || nameError(state.people, p.name)) return null;
      ids.add(p.id);
      state.people.push({ id: p.id, name: p.name.trim() });
    }
    var seen = new Set();
    for (var j = 0; j < data.expenses.length; j++) {
      var e = data.expenses[j];
      if (!isObject(e) || !isId(e.id) || seen.has(e.id)) return null;
      if (typeof e.desc !== 'string' || e.desc.length > MAX_DESC) return null;
      if (!Number.isInteger(e.cents) || e.cents < 1 || e.cents > MAX_CENTS) return null;
      if (!ids.has(e.payer) || (e.mode !== 'equal' && e.mode !== 'weights')) return null;
      var list = e.participants;
      if (!Array.isArray(list) || !list.length || new Set(list).size !== list.length) return null;
      if (!list.every(function (id) { return ids.has(id); })) return null;
      var weights = {};
      if (e.mode === 'weights') {
        if (!isObject(e.weights)) return null;
        for (var k = 0; k < list.length; k++) {
          var w = e.weights[list[k]];
          if (!Number.isInteger(w) || w < 1 || w > MAX_WEIGHT) return null;
          weights[list[k]] = w;
        }
      }
      seen.add(e.id);
      state.expenses.push({ id: e.id, desc: e.desc, cents: e.cents, payer: e.payer,
        participants: list.slice(), mode: e.mode, weights: weights });
    }
    return state;
  }

  // What Undo needs to put a deleted expense back, even if its people were removed since.
  function deletion(state, id) {
    var index = state.expenses.findIndex(function (e) { return e.id === id; });
    if (index < 0) return null;
    var expense = state.expenses[index];
    var used = [expense.payer].concat(expense.participants);
    var people = [];
    state.people.forEach(function (p, i) {
      if (used.indexOf(p.id) !== -1) people.push({ id: p.id, name: p.name, index: i });
    });
    return { expense: expense, index: index, people: people };
  }

  // Changes state in place and returns the names of people it had to add back.
  function restore(state, record) {
    if (state.expenses.some(function (e) { return e.id === record.expense.id; })) return [];
    var map = new Map();
    var added = [];
    record.people.forEach(function (p) {
      var match = state.people.find(function (q) { return q.id === p.id; }) ||
        state.people.find(function (q) { return fold(q.name) === fold(p.name); });
      if (!match) {
        match = { id: p.id, name: p.name };
        state.people.splice(p.index, 0, match);
        added.push(p.name);
      }
      map.set(p.id, match.id);
    });
    var e = record.expense;
    var weights = {};
    Object.keys(e.weights).forEach(function (id) { weights[map.get(id)] = e.weights[id]; });
    state.expenses.splice(record.index, 0, Object.assign({}, e, {
      payer: map.get(e.payer),
      participants: e.participants.map(function (id) { return map.get(id); }),
      weights: weights
    }));
    return added;
  }

  var api = {
    MAX_NAME: MAX_NAME, MAX_DESC: MAX_DESC,
    parseAmount: parseAmount, parseWeight: parseWeight, formatCents: formatCents, nameError: nameError,
    shares: shares, balances: balances, settle: settle, validate: validate, emptyState: emptyState,
    deletion: deletion, restore: restore
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TripLogic = api;
})(this);
