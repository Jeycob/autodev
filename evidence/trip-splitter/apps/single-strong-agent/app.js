(function () {
  'use strict';
  const T = window.TripCore;
  const KEY = 'tripsplit';
  const DAMAGED_KEY = 'tripsplit-damaged';
  const $ = (id) => document.getElementById(id);

  /* Builds elements; strings always become text nodes, so names are never parsed as HTML. */
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'on') for (const [type, fn] of Object.entries(v)) el.addEventListener(type, fn);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    el.append(...children);
    return el;
  }

  let state = T.emptyState();
  let nextId = 1; // never reused in a session, so Undo cannot point at the wrong person
  let undoStack = []; // { kind: 'delete', ... } or { kind: 'import', state }
  let editing = null; // id of the expense in the form, or null
  let draft = new Map(); // person id -> { on, weight } for the expense form

  const newId = () => nextId++;
  const nameOf = (id) => state.people.find((p) => p.id === id).name;
  const titleOf = (e) => e.desc || 'Untitled expense';

  // ---------- storage ----------
  function notice(text) {
    $('notice').textContent = text;
    $('notice').hidden = !text;
  }

  function adopt(next) {
    state = next;
    nextId = Math.max(nextId, ...next.people.map((p) => p.id + 1), ...next.expenses.map((e) => e.id + 1));
  }

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) {
      notice('This browser blocks storage, so your trip will be lost on reload. Export it to keep it.');
    }
    if (raw === null) return adopt(T.emptyState());
    try { adopt(T.parseState(raw)); } catch (e) {
      adopt(T.emptyState());
      try { localStorage.setItem(DAMAGED_KEY, raw); } catch (_) { /* no room for a copy */ }
      notice('Your saved trip was damaged and could not be opened. You can start again or import an export file.');
    }
  }

  function commit(next, message) {
    state = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      notice('');
    } catch (e) {
      notice('Your changes could not be saved in this browser. Export the trip to keep it.');
    }
    clearError();
    render();
    // Re-announce even when the same message comes twice.
    $('status').textContent = '';
    setTimeout(() => { $('status').textContent = message; }, 50);
  }

  // ---------- errors ----------
  let invalidField = null;
  function clearError() {
    document.querySelectorAll('.error').forEach((e) => e.remove());
    if (invalidField) {
      invalidField.removeAttribute('aria-invalid');
      invalidField.removeAttribute('aria-describedby');
      invalidField = null;
    }
  }
  function showError(slot, text, field) {
    clearError();
    $(slot).append(h('p', { class: 'error', id: 'error', role: 'alert', 'data-testid': 'error' }, text));
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', 'error');
      invalidField = field;
      field.focus();
    }
  }

  // ---------- people ----------
  $('person-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const input = $('person-name');
    const { name, error } = T.checkName(state.people, input.value);
    if (error) return showError('person-error', error, input);
    dropImportUndo();
    input.value = '';
    commit({ ...state, people: [...state.people, { id: newId(), name }] }, `${name} added.`);
    input.focus();
  });

  function removePerson(person) {
    const n = state.expenses.filter((e) => T.isUsed({ expenses: [e] }, person.id)).length;
    if (n) {
      return showError('person-error',
        `${person.name} is part of ${n === 1 ? '1 expense' : `${n} expenses`}. Delete or edit ${n === 1 ? 'it' : 'them'} first, then remove ${person.name}.`);
    }
    dropImportUndo();
    commit({ ...state, people: state.people.filter((p) => p !== person) }, `${person.name} removed.`);
    $('person-name').focus();
  }

  // ---------- expense form ----------
  function resetForm() {
    editing = null;
    draft = new Map();
    $('expense-form').reset();
    renderForm();
    if (state.people.length) $('payer').value = state.people[0].id;
  }

  function startEdit(e) {
    clearError();
    editing = e.id;
    draft = new Map(state.people.map((p) => {
      const part = e.parts.find((x) => x.person === p.id);
      return [p.id, { on: !!part, weight: String(part ? part.weight : 1) }];
    }));
    $('desc').value = e.desc;
    $('amount').value = T.plainCents(e.cents);
    $('split').value = e.split;
    renderForm();
    $('payer').value = e.payer;
    $('h-form').scrollIntoView({ block: 'start' });
    $('desc').focus({ preventScroll: true });
  }

  function renderForm() {
    const { people } = state;
    $('form-empty').hidden = people.length > 0;
    $('expense-form').hidden = people.length === 0;
    $('h-form').textContent = editing ? 'Edit expense' : 'Add an expense';
    $('save').textContent = editing ? 'Save changes' : 'Add expense';
    $('cancel').hidden = !editing;

    // People added while an expense is being edited are not put into it silently.
    draft = new Map(people.map((p) => [p.id, draft.get(p.id) || { on: !editing, weight: '1' }]));

    const payer = $('payer').value;
    $('payer').replaceChildren(...people.map((p) => h('option', { value: p.id }, p.name)));
    if (people.some((p) => String(p.id) === payer)) $('payer').value = payer;

    const weighted = $('split').value === 'weights';
    $('weights-hint').hidden = !weighted;
    $('parts').replaceChildren(...people.map((p) => {
      const d = draft.get(p.id);
      const box = h('input', { type: 'checkbox', 'data-testid': 'participant', on: { change: () => {
        d.on = box.checked;
        if (weight) weight.disabled = !d.on;
        clearError();
        renderPreview();
      } } });
      box.checked = d.on;
      const weight = weighted && h('input', {
        type: 'number', min: 1, max: T.MAX_WEIGHT, step: 1, inputmode: 'numeric', class: 'weight',
        'data-testid': 'weight', 'data-person': p.id, 'aria-label': `Weight for ${p.name}`,
        on: { input: () => { d.weight = weight.value; renderPreview(); } },
      });
      if (weight) { weight.value = d.weight; weight.disabled = !d.on; }
      return h('li', {},
        h('label', {}, box, h('span', { class: 'name' }, p.name)),
        ...(weight ? [weight] : []),
        h('span', { class: 'share', 'data-share': p.id }));
    }));
    renderPreview();
  }

  /* Selected parts in people order, or the person whose weight is invalid. */
  function readParts() {
    const weighted = $('split').value === 'weights';
    const parts = [];
    for (const p of state.people) {
      const d = draft.get(p.id);
      if (!d.on) continue;
      const weight = weighted ? T.parseWeight(d.weight) : 1;
      if (weight === null) return { bad: p };
      parts.push({ person: p.id, weight });
    }
    return { parts };
  }

  function renderPreview() {
    const { cents } = T.parseAmount($('amount').value);
    const { parts } = readParts();
    const shares = new Map();
    if (cents && parts && parts.length) {
      T.splitCents(cents, parts.map((p) => p.weight)).forEach((c, i) => shares.set(parts[i].person, c));
    }
    document.querySelectorAll('[data-share]').forEach((el) => {
      const c = shares.get(Number(el.dataset.share));
      el.textContent = c === undefined ? '' : T.formatCents(c);
    });
  }

  $('amount').addEventListener('input', renderPreview);
  $('split').addEventListener('change', () => { clearError(); renderForm(); });
  $('cancel').addEventListener('click', () => {
    const id = editing;
    clearError();
    resetForm();
    focusExpense(id);
  });

  $('expense-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const { cents, error } = T.parseAmount($('amount').value);
    if (error) return showError('expense-error', error, $('amount'));
    const { parts, bad } = readParts();
    if (bad) {
      return showError('expense-error',
        `The weight for ${bad.name} must be a whole number from 1 to ${T.MAX_WEIGHT}.`,
        document.querySelector(`.weight[data-person="${bad.id}"]`));
    }
    if (!parts.length) {
      return showError('expense-error', 'Select at least one person to split between.',
        document.querySelector('#parts input[type=checkbox]'));
    }
    const wasEditing = editing;
    const expense = {
      id: editing || newId(), desc: $('desc').value.trim(), cents,
      payer: Number($('payer').value), split: $('split').value, parts,
    };
    const expenses = wasEditing
      ? state.expenses.map((e) => (e.id === wasEditing ? expense : e))
      : [...state.expenses, expense];
    dropImportUndo();
    commit({ ...state, expenses }, `${titleOf(expense)} saved.`);
    resetForm();
    if (wasEditing) focusExpense(wasEditing);
    else $('desc').focus();
  });

  function focusExpense(id) {
    const el = document.querySelector(`[data-edit="${id}"]`);
    if (el) el.focus();
  }

  // ---------- delete and undo ----------
  // Undoing an import restores the whole earlier trip, so it is only offered until the next change.
  function dropImportUndo() { undoStack = undoStack.filter((u) => u.kind !== 'import'); }

  function removeExpense(e) {
    const { state: next, undo } = T.deleteExpense(state, e.id);
    undoStack.push({ kind: 'delete', text: `Deleted ${titleOf(e)}.`, ...undo });
    commit(next, `${titleOf(e)} deleted. Undo is available.`);
    if (editing === e.id) resetForm();
    $('undo').focus();
  }

  $('undo').addEventListener('click', () => {
    const u = undoStack.pop();
    if (u.kind === 'import') {
      commit(u.state, 'Import undone.');
      resetForm();
      $('import').focus();
    } else {
      commit(T.restoreExpense(state, u), `${titleOf(u.expense)} restored.`);
      focusExpense(u.expense.id);
    }
  });
  $('dismiss').addEventListener('click', () => {
    undoStack = [];
    renderToast();
    $('desc').focus();
  });

  function renderToast() {
    const u = undoStack[undoStack.length - 1];
    $('toast').hidden = !u;
    document.body.classList.toggle('has-toast', !!u);
    $('toast-text').textContent = u ? u.text : '';
  }

  // ---------- export and import ----------
  $('export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    const a = h('a', { href: url, download: 'trip-splitter.json' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  });

  $('import').addEventListener('change', async () => {
    const input = $('import');
    const file = input.files[0];
    if (!file) return;
    let next;
    try {
      next = T.parseState(await file.text());
    } catch (e) {
      return showError('data-error', `${file.name} was not imported: ${e.message}. Your trip has not changed.`);
    } finally {
      input.value = ''; // so the same file can be chosen again
    }
    const before = state;
    adopt(next);
    undoStack = before.people.length ? [{ kind: 'import', text: 'Import replaced your trip.', state: before }] : [];
    commit(next, 'Trip imported.');
    resetForm();
  });

  // ---------- lists ----------
  function describe(e) {
    const all = e.parts.length === state.people.length && e.parts.length > 1;
    const names = e.parts.map((p) => nameOf(p.person) + (e.split === 'weights' ? ` ×${p.weight}` : '')).join(', ');
    return `${nameOf(e.payer)} paid for ${all && e.split === 'equal' ? 'everyone' : names}`;
  }

  function render() {
    const { people, expenses } = state;
    const list = T.balances(state);
    const payments = T.settle(list);

    $('people-empty').hidden = people.length > 0;
    $('people').replaceChildren(...people.map((p) => h('li', { 'data-testid': 'person-item' },
      h('span', { class: 'name' }, p.name),
      h('button', { type: 'button', class: 'x', 'data-testid': 'person-remove', 'aria-label': `Remove ${p.name}`,
        title: `Remove ${p.name}`, on: { click: () => removePerson(p) } }, '×'))));

    $('balances-empty').hidden = people.length > 0;
    const max = Math.max(1, ...list.map((b) => Math.abs(b.cents)));
    $('balances').replaceChildren(...list.map((b) => {
      const kind = b.cents > 0 ? 'plus' : b.cents < 0 ? 'minus' : 'zero';
      const bar = h('span', { class: 'fill' });
      bar.style.width = `${(Math.abs(b.cents) / max) * 50}%`;
      return h('li', { class: kind, 'data-testid': 'balance-item', 'data-cents': b.cents },
        h('span', { class: 'name' }, b.name),
        h('span', { class: 'amount' }, h('small', {}, { plus: 'gets back ', minus: 'owes ', zero: 'settled ' }[kind]),
          T.formatCents(b.cents)),
        h('span', { class: 'bar', 'aria-hidden': 'true' }, bar));
    }));

    $('payments-empty').hidden = payments.length > 0;
    $('payments-empty').textContent = expenses.length
      ? 'Everyone is even. No payments needed.'
      : 'Add an expense to see who should pay whom.';
    $('payments').replaceChildren(...payments.map((p) => h('li', {
      'data-testid': 'payment-item', 'data-from': p.from, 'data-to': p.to, 'data-cents': p.cents },
      h('span', {}, h('b', { class: 'name' }, p.from), ' pays ', h('b', { class: 'name' }, p.to)),
      h('span', { class: 'amount' }, T.formatCents(p.cents)))));

    $('expenses-empty').hidden = expenses.length > 0;
    $('expenses-empty').textContent = people.length
      ? 'No expenses yet. Enter the first one in the form.'
      : 'No expenses yet. Start by adding people.';
    $('total').textContent = expenses.length
      ? `Total ${T.formatCents(expenses.reduce((a, e) => a + e.cents, 0))}` : '';
    $('expenses').replaceChildren(...expenses.map((e) => h('li', { 'data-testid': 'expense-item' },
      h('div', { class: 'what' }, h('b', { class: 'name' }, titleOf(e)), h('p', {}, describe(e))),
      h('span', { class: 'amount' }, T.formatCents(e.cents)),
      h('div', { class: 'acts' },
        h('button', { type: 'button', class: 'link', 'data-testid': 'expense-edit', 'data-edit': e.id,
          'aria-label': `Edit ${titleOf(e)}`, on: { click: () => startEdit(e) } }, 'Edit'),
        h('button', { type: 'button', class: 'link danger', 'data-testid': 'expense-delete',
          'aria-label': `Delete ${titleOf(e)}`, on: { click: () => removeExpense(e) } }, 'Delete')))));

    renderForm();
    renderToast();
  }

  // Another tab changed the trip: show it instead of overwriting it with the next save.
  window.addEventListener('storage', (ev) => {
    if (ev.key !== KEY && ev.key !== null) return;
    undoStack = [];
    load();
    if (editing && !state.expenses.some((e) => e.id === editing)) resetForm();
    render();
  });

  load();
  render();
  resetForm(); // also clears values that the browser restored after a reload
})();
