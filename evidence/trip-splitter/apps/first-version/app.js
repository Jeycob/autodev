(function () {
  'use strict';
  var T = window.Tripsplit;
  var $ = function (id) { return document.getElementById(id); };
  var byTest = function (id) { return document.querySelector('[data-testid="' + id + '"]'); };

  var storage = null;
  try { storage = window.localStorage; } catch (e) { /* storage blocked */ }

  var state = storage ? T.load(storage) : T.emptyState();
  var editingId = null;
  var payerBeforeEdit = '';
  var deleted = null; // { expense, index }
  var excluded = new Set(); // people unticked in the form
  var weights = new Map(); // personId -> text typed in the weight box

  function el(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (key) {
      if (key === 'text') node.textContent = props[key];
      else if (key === 'class') node.className = props[key];
      else node.setAttribute(key, props[key]);
    });
    (children || []).forEach(function (child) { node.append(child); });
    return node;
  }

  function money(cents) {
    var abs = Math.abs(cents);
    var whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (cents < 0 ? '−' : '') + whole + '.' + String(abs % 100).padStart(2, '0');
  }

  function nameOf(id) {
    var person = state.people.find(function (p) { return p.id === id; });
    return person ? person.name : 'Unknown';
  }

  /* ---------- messages ---------- */

  function clearError() {
    var old = byTest('error');
    if (old) old.remove();
    document.querySelectorAll('[aria-invalid]').forEach(function (n) { n.removeAttribute('aria-invalid'); });
  }

  function showError(area, message, field) {
    clearError();
    $(area).append(el('p', { class: 'error', role: 'alert', 'data-testid': 'error', text: message }));
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.focus();
    } else {
      byTest('error').scrollIntoView({ block: 'nearest' });
    }
  }

  function notice(message) {
    $('notice').textContent = message || '';
    $('notice').hidden = !message;
  }

  function commit(next) {
    state = next;
    clearError();
    notice('');
    if (!storage || !T.save(storage, state)) {
      notice('Your browser did not save this change. Use Export to keep a copy before closing the page.');
    }
  }

  /* ---------- rendering ---------- */

  function renderPeople() {
    $('people').replaceChildren.apply($('people'), state.people.map(function (p) {
      var remove = el('button', { type: 'button', class: 'btn quiet danger small', 'data-testid': 'person-remove', 'aria-label': 'Remove ' + p.name, text: 'Remove' });
      remove.addEventListener('click', function () { removePerson(p.id); });
      return el('li', { 'data-testid': 'person-item' }, [el('span', { class: 'name', text: p.name }), remove]);
    }));
    $('people-empty').hidden = state.people.length > 0;
  }

  function renderForm() {
    var has = state.people.length > 0;
    $('expense-form').hidden = !has;
    $('form-empty').hidden = has;

    var payer = $('expense-payer');
    var chosen = payer.value;
    var stays = state.people.some(function (p) { return String(p.id) === chosen; });
    // A removed payer must not be silently replaced in a filled form ('' is the placeholder below).
    var lost = !stays && has && payer.selectedIndex >= 0 && (chosen === '' || !!($('expense-desc').value || $('expense-amount').value));
    payer.replaceChildren.apply(payer, state.people.map(function (p) {
      return el('option', { value: p.id, text: p.name });
    }));
    if (lost) payer.prepend(el('option', { value: '', text: 'Choose who paid' }));
    if (stays || lost) payer.value = chosen = stays ? chosen : '';

    var byWeight = $('split-mode').value === 'weights';
    $('split-hint').textContent = byWeight
      ? 'Whole numbers from 1. A couple sharing one name counts as 2.'
      : 'Everyone ticked pays the same share.';

    $('participants').replaceChildren.apply($('participants'), state.people.map(function (p) {
      var box = el('input', { type: 'checkbox', 'data-testid': 'participant' });
      box.checked = !excluded.has(p.id);
      var row = el('li', {}, [el('label', {}, [box, el('span', { class: 'who', text: p.name })])]);
      var weight = null;
      if (byWeight) {
        weight = el('input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', 'data-testid': 'weight', 'aria-label': 'Weight for ' + p.name });
        weight.value = weights.has(p.id) ? weights.get(p.id) : '1';
        weight.disabled = !box.checked;
        weight.addEventListener('input', function () { weights.set(p.id, weight.value); });
        row.append(weight);
      }
      box.addEventListener('change', function () {
        if (box.checked) excluded.delete(p.id); else excluded.add(p.id);
        if (weight) weight.disabled = !box.checked;
      });
      return row;
    }));

    $('form-title').textContent = editingId === null ? 'Add an expense' : 'Edit expense';
    $('expense-save').textContent = editingId === null ? 'Add expense' : 'Save changes';
    $('expense-cancel').hidden = editingId === null;
    $('expense-panel').classList.toggle('editing', editingId !== null);
  }

  function renderResults() {
    var balances = T.balances(state);
    $('balances').replaceChildren.apply($('balances'), balances.map(function (b) {
      var text = b.cents > 0 ? 'gets back ' + money(b.cents) : b.cents < 0 ? 'owes ' + money(-b.cents) : 'settled';
      var kind = b.cents > 0 ? ' plus' : b.cents < 0 ? ' minus' : '';
      return el('li', { 'data-testid': 'balance-item', 'data-cents': String(b.cents) }, [
        el('span', { class: 'who', text: nameOf(b.personId) }),
        el('span', { class: 'badge' + kind, text: text })
      ]);
    }));
    $('balance-empty').hidden = balances.length > 0;

    var payments = T.settle(balances);
    $('payments').replaceChildren.apply($('payments'), payments.map(function (s) {
      return el('li', { 'data-testid': 'payment-item', 'data-from': nameOf(s.fromId), 'data-to': nameOf(s.toId), 'data-cents': String(s.cents) }, [
        el('span', { class: 'who' }, [el('strong', { text: nameOf(s.fromId) }), ' pays ', el('strong', { text: nameOf(s.toId) })]),
        el('span', { class: 'amount', text: money(s.cents) })
      ]);
    }));
    $('payment-empty').hidden = payments.length > 0;
    $('payment-empty').textContent = state.expenses.length
      ? 'All settled. Nobody needs to pay anything.'
      : 'Add an expense to see who should pay whom.';
  }

  function renderExpenses() {
    $('expenses').replaceChildren.apply($('expenses'), state.expenses.map(function (x) {
      var shares = T.splitShares(x, state.people).map(function (s) {
        return nameOf(s.personId) + ' ' + money(s.cents);
      });
      var label = x.desc || 'expense';
      var edit = el('button', { type: 'button', class: 'btn quiet small', 'data-testid': 'expense-edit', 'aria-label': 'Edit ' + label, text: 'Edit' });
      var del = el('button', { type: 'button', class: 'btn quiet danger small', 'data-testid': 'expense-delete', 'aria-label': 'Delete ' + label, text: 'Delete' });
      edit.addEventListener('click', function () { startEdit(x.id); });
      del.addEventListener('click', function () { removeExpense(x.id); });
      return el('li', { 'data-testid': 'expense-item', 'data-id': String(x.id) }, [
        el('span', { class: 'title', text: x.desc }),
        el('span', { class: 'amount', text: money(x.cents) }),
        el('p', { class: 'meta', text: 'Paid by ' + nameOf(x.payerId) + (x.mode === 'weights' ? ', split by weights: ' : ', split equally: ') + shares.join(', ') }),
        el('div', { class: 'actions' }, [edit, del])
      ]);
    }));
    $('expense-empty').hidden = state.expenses.length > 0;
  }

  function renderSummary() {
    var total = state.expenses.reduce(function (sum, x) { return sum + x.cents; }, 0);
    var n = state.people.length;
    var m = state.expenses.length;
    $('summary').textContent = n || m
      ? n + (n === 1 ? ' person, ' : ' people, ') + m + (m === 1 ? ' expense, ' : ' expenses, ') + money(total) + ' spent'
      : 'Share costs, settle up fairly';
  }

  function render() {
    renderSummary();
    renderPeople();
    renderForm();
    renderResults();
    renderExpenses();
  }

  /* ---------- actions ---------- */

  function resetForm() {
    if (editingId !== null) $('expense-payer').value = payerBeforeEdit;
    editingId = null;
    excluded.clear();
    weights.clear();
    $('expense-desc').value = '';
    $('expense-amount').value = '';
    $('split-mode').value = 'equal';
  }

  function hideToast() {
    deleted = null;
    $('toast-region').replaceChildren();
    document.body.style.paddingBottom = '';
  }

  function removePerson(id) {
    var result = T.removePerson(state, id);
    if (!result.ok) return showError('people-messages', result.message);
    excluded.delete(id);
    weights.delete(id);
    commit(result.state);
    render();
    $('person-name').focus();
  }

  function startEdit(id) {
    var x = state.expenses.find(function (e) { return e.id === id; });
    if (!x) return;
    clearError();
    if (editingId === null) payerBeforeEdit = $('expense-payer').value;
    resetForm();
    editingId = id;
    $('expense-desc').value = x.desc;
    $('expense-amount').value = (x.cents / 100).toFixed(2);
    $('split-mode').value = x.mode;
    var included = new Map(x.shares.map(function (s) { return [s.personId, s.weight]; }));
    state.people.forEach(function (p) {
      if (!included.has(p.id)) excluded.add(p.id);
      else if (x.mode === 'weights') weights.set(p.id, String(included.get(p.id)));
    });
    renderForm();
    $('expense-payer').value = x.payerId;
    $('expense-panel').scrollIntoView({ block: 'nearest' });
    $('expense-desc').focus();
  }

  function removeExpense(id) {
    var index = state.expenses.findIndex(function (e) { return e.id === id; });
    var expense = state.expenses[index];
    var result = T.deleteExpense(state, id);
    if (!result.ok) return showError('data-messages', result.message);
    if (editingId === id) resetForm();
    commit(result.state);
    render();
    deleted = { expense: expense, index: index };
    var undo = el('button', { type: 'button', class: 'btn primary', 'data-testid': 'undo', text: 'Undo' });
    var dismiss = el('button', { type: 'button', class: 'btn quiet', text: 'Dismiss' });
    undo.addEventListener('click', undoDelete);
    dismiss.addEventListener('click', function () { hideToast(); $('expense-desc').focus(); });
    $('toast-region').replaceChildren(el('div', { class: 'toast' }, [
      el('span', { text: 'Deleted “' + expense.desc + '”.' }), undo, dismiss
    ]));
    // Room to scroll the last controls above the toast.
    document.body.style.paddingBottom = $('toast-region').offsetHeight + 32 + 'px';
    undo.focus();
  }

  function undoDelete() {
    if (!deleted) return;
    var id = deleted.expense.id;
    var result = T.restoreExpense(state, deleted.expense, deleted.index);
    if (!result.ok) return showError('data-messages', result.message);
    hideToast();
    commit(result.state);
    render();
    var row = Array.from($('expenses').children).find(function (li) { return li.dataset.id === String(id); });
    if (row) row.querySelector('button').focus();
  }

  $('person-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var input = $('person-name');
    var result = T.addPerson(state, input.value);
    if (!result.ok) return showError('people-messages', result.message, input);
    input.value = '';
    // Someone new does not join an expense that is being edited unless ticked.
    if (editingId !== null) excluded.add(result.state.people[result.state.people.length - 1].id);
    commit(result.state);
    render();
    input.focus();
  });

  $('expense-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var mode = $('split-mode').value;
    var shares = state.people.filter(function (p) { return !excluded.has(p.id); }).map(function (p) {
      var weight = mode === 'weights' && weights.has(p.id) ? Number(weights.get(p.id)) : 1;
      return { personId: p.id, weight: weight };
    });
    var input = {
      desc: $('expense-desc').value,
      amountText: $('expense-amount').value,
      payerId: state.people.map(function (p) { return p.id; }).find(function (id) { return String(id) === $('expense-payer').value; }),
      mode: mode,
      shares: shares
    };
    if (editingId !== null) input.id = editingId;
    var result = T.saveExpense(state, input);
    if (!result.ok) {
      var field = {
        desc: $('expense-desc'),
        amount: $('expense-amount'),
        amountText: $('expense-amount'),
        payer: $('expense-payer'),
        mode: $('split-mode'),
        shares: Array.from(document.querySelectorAll('[data-testid="weight"]:not(:disabled)')).find(function (w) { return !/^[1-9]\d*$/.test(w.value); }) || document.querySelector('[data-testid="participant"]')
      }[result.field];
      return showError('expense-messages', result.message, field);
    }
    var payer = $('expense-payer').value;
    resetForm();
    commit(result.state);
    render();
    $('expense-payer').value = payer;
    $('expense-desc').focus();
  });

  $('expense-form').addEventListener('input', clearError);
  $('person-form').addEventListener('input', clearError);

  $('split-mode').addEventListener('change', renderForm);

  $('expense-cancel').addEventListener('click', function () {
    clearError();
    resetForm();
    renderForm();
    $('expense-desc').focus();
  });

  byTest('export').addEventListener('click', function () {
    var url = URL.createObjectURL(new Blob([T.serialize(state)], { type: 'application/json' }));
    var link = el('a', { href: url, download: 'tripsplit.json' });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  $('import-button').addEventListener('click', function () { $('import-file').click(); });

  $('import-file').addEventListener('change', function () {
    var input = $('import-file');
    var file = input.files[0];
    if (!file) return;
    clearError();
    notice('');
    var refuse = function (why) { showError('data-messages', 'Import failed. ' + why + ' Your trip was not changed.'); };
    file.text().then(function (text) {
      var result = T.parseData(text);
      if (!result.ok) return refuse(result.message);
      resetForm();
      hideToast();
      commit(result.state);
      render();
      if ($('notice').hidden) notice('Imported ' + file.name + '.');
    }).catch(function () {
      refuse('The file could not be read.');
    }).finally(function () {
      input.value = '';
    });
  });

  // Another tab saved: take its data, so the next change here does not overwrite it.
  window.addEventListener('storage', function (event) {
    if (!storage || (event.key !== 'tripsplit' && event.key !== null)) return;
    var before = state;
    var find = function (from) { return JSON.stringify(from.expenses.find(function (x) { return x.id === editingId; })); };
    state = T.load(storage);
    if (editingId !== null) {
      if (find(before) !== find(state)) {
        resetForm();
        clearError();
        notice('The expense you were editing changed in another tab, so the edit was closed.');
      } else {
        state.people.forEach(function (p) {
          if (!before.people.some(function (old) { return old.id === p.id; })) excluded.add(p.id);
        });
      }
    }
    if (deleted && !T.restoreExpense(state, deleted.expense, deleted.index).ok) hideToast();
    render();
  });

  // Keep the focused control above the delete toast.
  document.addEventListener('focusin', function (event) {
    var target = event.target;
    requestAnimationFrame(function () {
      var region = $('toast-region');
      if (!region.firstChild || region.contains(target)) return;
      var over = target.getBoundingClientRect().bottom + 8 - region.getBoundingClientRect().top;
      if (over > 0) window.scrollBy(0, over);
    });
  });

  render();

  try {
    var raw = storage && storage.getItem('tripsplit');
    if (raw !== null && raw !== false && !T.parseData(raw).ok) {
      notice('The saved trip was damaged and could not be read, so this is a fresh start. Import a backup to get it back.');
    }
  } catch (e) { /* storage blocked: reported on the first change */ }
})();
