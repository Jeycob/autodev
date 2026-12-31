// Page behaviour. All user text goes in through textContent.
(function () {
  'use strict';
  var L = window.TripLogic;
  var KEY = 'tripsplit';
  var $ = function (id) { return document.getElementById(id); };

  var state;
  var undoStack = [];
  var beforeImport = null;
  var unsaved = false;
  // Form choices that must survive re-rendering. base: the expense as it was when editing began.
  var draft = newDraft();

  function newDraft() { return { id: null, base: null, known: null, payerPicked: false, excluded: new Set(), weights: new Map() }; }

  function newId(prefix) { return prefix + Math.random().toString(36).slice(2, 12); }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { node.append(c); });
    return node;
  }

  function crossIcon() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    var path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '14');
    svg.setAttribute('height', '14');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', 'M3 3l10 10M13 3L3 13');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linecap', 'round');
    svg.append(path);
    return svg;
  }

  // ---- errors and notices ----

  // Only one error is on screen at a time.
  function showError(where, message) {
    clearError();
    $(where).append(el('p', { class: 'error', role: 'alert', 'data-testid': 'error', text: message }));
  }
  function clearError() {
    document.querySelectorAll('.error').forEach(function (n) { n.remove(); });
  }
  function notice(message, canRevert) {
    $('notice').hidden = false;
    $('notice-text').textContent = message;
    $('revert-import').hidden = !canRevert;
  }

  // ---- storage ----

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { return state || L.emptyState(); }
    if (raw === null) return L.emptyState();
    var clean = null;
    try { clean = L.validate(JSON.parse(raw)); } catch (e) { /* not JSON */ }
    if (clean) return clean;
    try { localStorage.setItem(KEY + '.damaged', raw); } catch (e) { /* storage full */ }
    notice('The saved trip could not be read, so this is a fresh start. A copy of the old data is kept in this browser.');
    return L.emptyState();
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      unsaved = false;
      $('revert-import').hidden = true; // reverting now would throw away this change
    } catch (e) {
      unsaved = true;
      showError('top-error', 'This browser could not save the trip. Export it now so you do not lose it.');
    }
  }

  // Start every change from what is stored, so another tab's work is not overwritten.
  function refresh() {
    if (unsaved) return; // memory is newer than storage
    try { if (localStorage.getItem(KEY) !== null) state = load(); else state = L.emptyState(); } catch (e) { /* keep memory copy */ }
  }

  // ---- rendering ----

  function render() {
    var active = document.activeElement;
    var key = active && active.getAttribute('data-key');
    renderPeople();
    renderForm();
    renderResults();
    renderExpenses();
    if (key && !active.isConnected) focusKey(key);
  }

  function focusKey(key) {
    var node = document.querySelector('[data-key="' + key + '"]');
    if (node) node.focus();
    return !!node;
  }

  function nameOf(id) {
    var p = state.people.find(function (q) { return q.id === id; });
    return p ? p.name : '';
  }

  function nameSpan(name) { return el('span', { class: 'name', text: name }); }

  function renderPeople() {
    $('people-empty').hidden = state.people.length > 0;
    $('people').replaceChildren.apply($('people'), state.people.map(function (p) {
      var remove = el('button', { type: 'button', 'data-testid': 'person-remove', 'data-key': 'remove-' + p.id,
        'aria-label': 'Remove ' + p.name, title: 'Remove' }, [crossIcon()]);
      remove.addEventListener('click', function () { removePerson(p.id); });
      return el('li', { 'data-testid': 'person-item' }, [nameSpan(p.name), remove]);
    }));
  }

  function renderForm() {
    var none = state.people.length === 0;
    $('form-empty').hidden = !none;
    $('expense-form').hidden = none;
    $('form-title').textContent = draft.id ? 'Edit expense' : 'Add an expense';
    $('save').textContent = draft.id ? 'Save changes' : 'Add expense';
    $('cancel').hidden = !draft.id;

    var payer = $('payer');
    var chosen = payer.value;
    var had = payer.options.length > 0;
    payer.replaceChildren.apply(payer, state.people.map(function (p) {
      return el('option', { value: p.id, text: p.name });
    }));
    if (had && draft.payerPicked) payer.value = chosen; // a removed payer leaves the choice empty rather than swapping in someone else

    var weighted = $('mode').value === 'weights';
    $('participants').replaceChildren.apply($('participants'), state.people.map(function (p) {
      // While editing, people added since then start unticked.
      if (draft.known && !draft.known.has(p.id)) { draft.known.add(p.id); draft.excluded.add(p.id); }
      var box = el('input', { type: 'checkbox', 'data-testid': 'participant', 'data-key': 'part-' + p.id });
      box.checked = !draft.excluded.has(p.id);
      var li = el('li', {}, [el('label', {}, [box, nameSpan(p.name)]), el('span', { class: 'share', 'data-share': p.id })]);
      var weight = null;
      if (weighted) {
        weight = el('input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', 'data-testid': 'weight',
          'data-key': 'weight-' + p.id, 'aria-label': 'Weight for ' + p.name });
        weight.value = draft.weights.has(p.id) ? draft.weights.get(p.id) : '1';
        weight.disabled = !box.checked;
        weight.addEventListener('input', function () {
          // a half-typed number reads as "", which must not count as 1
          draft.weights.set(p.id, weight.validity.badInput ? 'x' : weight.value);
          renderPreview();
        });
        li.append(weight);
      }
      box.addEventListener('change', function () {
        if (box.checked) draft.excluded.delete(p.id); else draft.excluded.add(p.id);
        if (weight) weight.disabled = !box.checked;
        renderPreview();
      });
      return li;
    }));
    renderPreview();
  }

  // Reads the form. Returns { expense } or { error }.
  function readForm() {
    var cents = L.parseAmount($('amount').value);
    if (cents === null) {
      return { error: 'Enter an amount above zero with at most two decimals, such as 12.50 or 12,50.', field: $('amount') };
    }
    if (!$('payer').value) return { error: 'Choose who paid.', field: $('payer') };
    var participants = state.people.map(function (p) { return p.id; })
      .filter(function (id) { return !draft.excluded.has(id); });
    if (!participants.length) return { error: 'Tick at least one person who shares this expense.' };
    var mode = $('mode').value;
    var weights = {};
    if (mode === 'weights') {
      for (var i = 0; i < participants.length; i++) {
        var id = participants[i];
        var w = L.parseWeight(draft.weights.has(id) ? draft.weights.get(id) : '1');
        if (w === null) {
          return { error: 'The weight for ' + nameOf(id) + ' must be a whole number from 1 to 1000000.',
            field: document.querySelector('[data-key="weight-' + id + '"]') };
        }
        weights[id] = w;
      }
    }
    return { expense: { id: draft.id || newId('e'), desc: $('desc').value.trim().slice(0, L.MAX_DESC), cents: cents,
      payer: $('payer').value, participants: participants, mode: mode, weights: weights } };
  }

  function renderPreview() {
    var result = state.people.length ? readForm() : {};
    var shares = result.expense ? L.shares(result.expense, state.people) : new Map();
    document.querySelectorAll('[data-share]').forEach(function (node) {
      var share = shares.get(node.getAttribute('data-share'));
      node.textContent = share === undefined ? '' : L.formatCents(share);
    });
  }

  function renderResults() {
    var bal = L.balances(state);
    $('balances-empty').hidden = bal.length > 0;
    $('balances').replaceChildren.apply($('balances'), bal.map(function (b) {
      var kind = b.cents > 0 ? 'gets' : b.cents < 0 ? 'owes' : 'even';
      var text = b.cents > 0 ? 'gets back ' + L.formatCents(b.cents)
        : b.cents < 0 ? 'owes ' + L.formatCents(-b.cents) : 'settled up';
      return el('li', { 'data-testid': 'balance-item', 'data-cents': String(b.cents) },
        [nameSpan(b.name), el('span', { class: 'money ' + kind, text: text })]);
    }));

    var payments = L.settle(bal);
    $('payments-empty').hidden = payments.length > 0;
    $('payments-empty').textContent = state.expenses.length
      ? 'Everyone is settled up. Nobody needs to pay anything.'
      : 'Add an expense to see who should pay whom.';
    $('payments').replaceChildren.apply($('payments'), payments.map(function (p) {
      return el('li', { 'data-testid': 'payment-item', 'data-from': p.from, 'data-to': p.to, 'data-cents': String(p.cents) },
        [el('span', { class: 'info' }, [nameSpan(p.from), ' pays ', nameSpan(p.to)]),
          el('span', { class: 'money', text: L.formatCents(p.cents) })]);
    }));
  }

  function renderExpenses() {
    var total = state.expenses.reduce(function (sum, e) { return sum + e.cents; }, 0);
    $('total').textContent = state.expenses.length ? 'Total ' + L.formatCents(total) : '';
    $('expenses-empty').hidden = state.expenses.length > 0;
    $('expenses').replaceChildren.apply($('expenses'), state.expenses.map(function (e) {
      var title = e.desc || 'Untitled expense';
      var shares = L.shares(e, state.people);
      var split = [];
      shares.forEach(function (share, id) { split.push(nameOf(id) + ' ' + L.formatCents(share)); });
      var edit = el('button', { type: 'button', 'data-testid': 'expense-edit', 'data-key': 'edit-' + e.id,
        'aria-label': 'Edit ' + title, text: 'Edit' });
      var del = el('button', { type: 'button', 'data-testid': 'expense-delete', 'data-key': 'delete-' + e.id,
        'aria-label': 'Delete ' + title, text: 'Delete' });
      edit.addEventListener('click', function () { startEdit(e.id); });
      del.addEventListener('click', function () { deleteExpense(e.id); });
      return el('li', { 'data-testid': 'expense-item', class: e.id === draft.id ? 'editing' : '' }, [
        el('div', { class: 'info' }, [
          el('span', { class: 'title desc', text: title }),
          el('span', { class: 'detail', text: 'Paid by ' + nameOf(e.payer) + (e.mode === 'weights' ? ', split by weights' : '') }),
          el('span', { class: 'detail', text: split.join(' \u00b7 ') })
        ]),
        el('span', { class: 'money', text: L.formatCents(e.cents) }),
        el('div', { class: 'item-actions' }, [edit, del])
      ]);
    }));
    $('undo-bar').hidden = undoStack.length === 0;
    if (undoStack.length) {
      var last = undoStack[undoStack.length - 1].expense;
      $('undo-text').textContent = 'Deleted \u201c' + (last.desc || 'Untitled expense') + '\u201d.';
    }
  }

  // ---- actions ----

  function removePerson(id) {
    clearError();
    refresh();
    var count = state.expenses.filter(function (e) { return e.payer === id || e.participants.indexOf(id) !== -1; }).length;
    if (count) {
      render();
      showError('person-error', nameOf(id) + ' cannot be removed because they are in ' + count +
        (count === 1 ? ' expense' : ' expenses') + '. Edit or delete ' + (count === 1 ? 'it' : 'those') + ' first.');
      return;
    }
    state.people = state.people.filter(function (p) { return p.id !== id; });
    draft.excluded.delete(id);
    draft.weights.delete(id);
    save();
    render();
    $('person-name').focus();
  }

  function resetForm() {
    draft = newDraft();
    $('expense-form').reset();
    $('payer').replaceChildren();
  }

  function startEdit(id) {
    clearError();
    refresh();
    var e = state.expenses.find(function (x) { return x.id === id; });
    if (!e) { render(); return; }
    resetForm();
    draft.id = id;
    draft.base = JSON.stringify(e);
    draft.known = new Set(state.people.map(function (p) { return p.id; }));
    state.people.forEach(function (p) { if (e.participants.indexOf(p.id) === -1) draft.excluded.add(p.id); });
    Object.keys(e.weights).forEach(function (pid) { draft.weights.set(pid, String(e.weights[pid])); });
    $('desc').value = e.desc;
    $('amount').value = (e.cents / 100).toFixed(2);
    $('mode').value = e.mode;
    render();
    $('payer').value = e.payer;
    draft.payerPicked = true;
    renderPreview();
    $('desc').focus();
  }

  function cancelEdit() {
    var id = draft.id;
    clearError();
    resetForm();
    render();
    focusKey('edit-' + id);
  }

  function deleteExpense(id) {
    clearError();
    refresh();
    var record = L.deletion(state, id);
    if (record) {
      undoStack.push(record);
      state.expenses.splice(record.index, 1);
      save();
      if (draft.id === id) resetForm();
    }
    render();
    if (record) $('undo').focus();
  }

  $('undo').addEventListener('click', function () {
    var record = undoStack.pop();
    if (!record) return;
    clearError();
    refresh();
    var added = L.restore(state, record);
    save();
    render();
    if (added.length) notice('Also added ' + added.join(', ') + ' back to the trip.');
    focusKey('edit-' + record.expense.id);
  });

  $('person-form').addEventListener('submit', function (event) {
    event.preventDefault();
    clearError();
    refresh();
    var input = $('person-name');
    var problem = L.nameError(state.people, input.value);
    if (problem) {
      render();
      showError('person-error', problem);
    } else {
      state.people.push({ id: newId('p'), name: input.value.trim() });
      input.value = '';
      save();
      render();
    }
    input.focus();
  });

  $('expense-form').addEventListener('submit', function (event) {
    event.preventDefault();
    clearError();
    refresh();
    render();
    var index = -1;
    if (draft.id) {
      index = state.expenses.findIndex(function (e) { return e.id === draft.id; });
      if (index < 0 || JSON.stringify(state.expenses[index]) !== draft.base) {
        if (index < 0) {
          draft.id = null;
          draft.known = null;
          render();
          showError('expense-error', 'This expense was deleted elsewhere. Press Add expense to add it again.');
        } else {
          draft.base = JSON.stringify(state.expenses[index]);
          showError('expense-error', 'This expense was changed in another tab. Press Save changes to replace it with what is in this form.');
        }
        return;
      }
    }
    var result = readForm();
    if (result.error) {
      showError('expense-error', result.error);
      if (result.field) result.field.focus();
      return;
    }
    var wasEdit = index >= 0;
    if (wasEdit) state.expenses[index] = result.expense;
    else state.expenses.push(result.expense);
    var payer = $('payer').value;
    save();
    resetForm();
    render();
    if (wasEdit) focusKey('edit-' + result.expense.id);
    else {
      $('payer').value = payer; // the same person often pays several things in a row
      draft.payerPicked = true;
      $('desc').focus();
    }
  });

  $('payer').addEventListener('change', function () { draft.payerPicked = true; renderPreview(); });
  $('cancel').addEventListener('click', cancelEdit);
  $('expense-form').addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && draft.id) cancelEdit();
  });
  $('amount').addEventListener('input', renderPreview);
  $('mode').addEventListener('change', renderForm);

  $('export').addEventListener('click', function () {
    refresh();
    var url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    var link = el('a', { href: url, download: 'trip-split.json' });
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  function replaceTrip(next) {
    state = next;
    undoStack = [];
    resetForm();
    save();
    render();
  }

  $('import-button').addEventListener('click', function () { $('import').click(); });

  $('import').addEventListener('change', function () {
    var file = $('import').files[0];
    if (!file) return;
    $('import').value = ''; // so the same file can be chosen again
    clearError();
    var reject = function () {
      showError('top-error', '\u201c' + file.name + '\u201d is not a Trip splitter export, so nothing was changed. Choose a file made with Export.');
    };
    if (file.size > 5000000) { reject(); return; }
    file.text().then(function (text) {
      var next = null;
      try { next = L.validate(JSON.parse(text)); } catch (e) { /* not JSON */ }
      if (!next) { reject(); return; }
      refresh();
      beforeImport = state;
      replaceTrip(next);
      var people = next.people.length, expenses = next.expenses.length;
      notice('Imported ' + people + (people === 1 ? ' person' : ' people') + ' and ' +
        expenses + (expenses === 1 ? ' expense.' : ' expenses.'), true);
    }, reject);
  });

  $('revert-import').addEventListener('click', function () {
    replaceTrip(beforeImport);
    notice('Your earlier trip is back.');
    $('import-button').focus();
  });
  $('notice-close').addEventListener('click', function () { $('notice').hidden = true;
    $('import-button').focus();
  });

  window.addEventListener('storage', function (event) {
    if (event.key !== KEY && event.key !== null) return;
    var before = state.people.map(function (p) { return p.id; });
    refresh();
    // A wholly different set of people means another tab loaded another trip: old undo steps do not belong to it.
    if (before.length && !state.people.some(function (p) { return before.indexOf(p.id) !== -1; })) undoStack = [];
    $('revert-import').hidden = true;
    clearError();
    render();
  });

  state = load();
  render();
})();
