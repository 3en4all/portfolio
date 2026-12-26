(() => {
  const en = document.documentElement.lang === 'en';
  const tr = (pl, english) => en ? english : pl;
  const form = document.getElementById('invoice-form');
  const fields = form.elements;
  const submit = form.querySelector('[type=submit]');
  const addLabel = submit.textContent;
  const cancel = document.getElementById('cancel-edit');
  const load = document.getElementById('use-sample');
  const clear = document.getElementById('clear-register');
  const download = document.getElementById('register-csv');
  const body = document.getElementById('register-rows');
  const message = document.getElementById('register-message');
  const totals = document.getElementById('register-totals');
  const money = new Intl.NumberFormat(en ? 'en-GB' : 'pl-PL', {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  const statuses = {
    accepted: tr('Zatwierdzona', 'Approved'),
    review: tr('Do sprawdzenia', 'Pending review'),
    rejected: tr('Odrzucona', 'Rejected'),
    duplicate: tr('Duplikat', 'Duplicate'),
    missing: tr('Weryfikacja ręczna', 'Manual review')
  };
  const currencies = ['PLN', 'EUR', 'USD'];
  let entries = [];
  let editing = null;

  function decimal(cents) {
    if (cents === null) return '';
    return (cents / 100).toFixed(2).replace('.', en ? '.' : ',');
  }

  function normalize(value) {
    return value.trim().replace(/\s+/g, ' ').toUpperCase();
  }

  function classify() {
    const seen = new Set();
    return entries.map(entry => {
      if (entry.decision === 'rejected') return 'rejected';
      if (!entry.invoice || entry.cents === null || !entry.currency) return 'missing';
      const key = JSON.stringify([normalize(entry.supplier), normalize(entry.invoice)]);
      if (seen.has(key)) return 'duplicate';
      seen.add(key);
      return entry.decision;
    });
  }

  function append(parent, tag, text, className = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    parent.append(node);
    return node;
  }

  function render(note = '') {
    message.textContent = note;
    body.replaceChildren();
    totals.replaceChildren();
    const results = classify();
    const sums = {};
    for (const currency of currencies) sums[currency] = { accepted: 0, review: 0 };
    entries.forEach((entry, index) => {
      const status = results[index];
      if (status === 'accepted' || status === 'review') {
        sums[entry.currency][status] += entry.cents;
      }
      const row = body.insertRow();
      row.classList.toggle('is-editing', entry === editing);
      const amount = entry.cents === null ? '—' : money.format(entry.cents / 100) + ' ' + entry.currency;
      for (const value of [entry.supplier, entry.invoice || '—', amount, '']) {
        const cell = row.insertCell();
        cell.dataset.label = body.closest('table').tHead.rows[0].cells[cell.cellIndex].textContent;
        cell.textContent = value;
      }
      const color = status === 'missing' ? 'review' : status;
      append(row.cells[3], 'span', statuses[status], 'office-decision ' + color);
      const actions = row.insertCell();
      const edit = append(actions, 'button', tr('Edytuj', 'Edit'), 'register-edit');
      const remove = append(actions, 'button', tr('Usuń', 'Delete'), 'register-delete');
      for (const button of [edit, remove]) {
        button.type = 'button';
        button.disabled = editing !== null;
        button.setAttribute('aria-label', [button.textContent, entry.supplier, entry.invoice, index + 1].join(' '));
      }
      edit.addEventListener('click', () => startEdit(entry));
      remove.addEventListener('click', () => {
        if (!confirm(tr('Usunąć wpis ', 'Delete entry ') + entry.supplier + ' ' + entry.invoice + '?')) return;
        entries.splice(index, 1);
        render(tr('Usunięto wpis.', 'Entry deleted.'));
      });
    });

    if (!entries.length) {
      const empty = body.insertRow().insertCell();
      empty.colSpan = 5;
      empty.textContent = tr('Dodaj fakturę lub wczytaj przykład.', 'Add an invoice or load the example.');
    }
    for (const currency of currencies) {
      const card = append(totals, 'div', '', 'office-stat');
      append(card, 'span', tr('Zatwierdzone', 'Approved'));
      append(card, 'b', money.format(sums[currency].accepted / 100) + ' ' + currency);
      append(card, 'span', tr('Do sprawdzenia', 'Pending review'));
      append(card, 'b', money.format(sums[currency].review / 100) + ' ' + currency);
    }
    load.disabled = entries.length > 0;
    clear.disabled = download.disabled = !entries.length || editing !== null;
    cancel.hidden = editing === null;
    submit.textContent = editing ? tr('Zapisz zmiany', 'Save changes') : addLabel;
  }

  function startEdit(entry) {
    if ((fields.supplier.value || fields.invoice.value || fields.amount.value) &&
        !confirm(tr('Porzucić niezapisane dane i edytować wpis?', 'Discard the unsaved details and edit this entry?'))) return;
    resetForm();
    editing = entry;
    fields.supplier.value = entry.supplier;
    fields.invoice.value = entry.invoice;
    fields.amount.value = decimal(entry.cents);
    fields.currency.value = entry.currency || 'PLN';
    fields.decision.value = entry.decision;
    updateReviewFields();
    render(tr('Edytujesz wpis.', 'Editing entry.'));
    fields.supplier.focus();
  }

  function resetForm() {
    editing = null;
    form.reset();
    updateReviewFields();
    for (const input of form.querySelectorAll('input')) input.setCustomValidity('');
  }

  // An incomplete message can be rejected without inventing invoice details.
  function updateReviewFields() {
    const rejectMissing = editing?.cents === null && fields.decision.value === 'rejected';
    for (const field of [fields.invoice, fields.amount, fields.currency]) {
      field.disabled = rejectMissing;
    }
  }
  fields.decision.addEventListener('change', updateReviewFields);

  cancel.addEventListener('click', () => {
    resetForm();
    render();
  });
  load.addEventListener('click', () => {
    entries = window.officeSampleInvoices.map(entry => ({ ...entry }));
    render(tr('Wczytano 5 wiadomości. Użyj „Edytuj”, aby zatwierdzić lub odrzucić wpis.', 'Loaded 5 messages. Use Edit to approve or reject an entry.'));
  });
  clear.addEventListener('click', () => {
    if (!confirm(tr('Usunąć wszystkie wpisy z rejestru?', 'Delete all register entries?'))) return;
    entries = [];
    render(tr('Rejestr wyczyszczony.', 'Register cleared.'));
  });

  form.addEventListener('input', event => event.target.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const supplier = fields.supplier.value.trim();
    if (!supplier) {
      fields.supplier.setCustomValidity(tr('Podaj dostawcę.', 'Enter a supplier.'));
      form.reportValidity();
      return;
    }
    if (fields.amount.disabled) {
      editing.supplier = supplier;
      editing.decision = 'rejected';
      resetForm();
      render(tr('Wpis odrzucony.', 'Entry rejected.'));
      return;
    }
    const invoice = fields.invoice.value.trim();
    const value = fields.amount.value.trim();
    const valid = /^\d{1,12}([,.]\d{1,2})?$/.test(value);
    const cents = Math.round(Number(value.replace(',', '.')) * 100);
    if (!invoice) fields.invoice.setCustomValidity(tr('Podaj numer faktury.', 'Enter an invoice number.'));
    if (!valid || cents <= 0) {
      fields.amount.setCustomValidity(tr('Wpisz dodatnią kwotę do 12 cyfr i dwóch miejsc po przecinku.', 'Enter a positive amount with up to 12 digits and two decimal places.'));
    }
    if (!form.reportValidity()) return;
    const entry = { supplier, invoice, cents, currency: fields.currency.value, decision: fields.decision.value };
    if (editing) entries[entries.indexOf(editing)] = entry;
    else entries.push(entry);
    resetForm();
    render(tr('Zapisano wpis. ', 'Entry saved. ') + statuses[classify()[entries.indexOf(entry)]]);
  });

  function csvField(value) {
    const safe = /^[=+@-]/.test(value.trimStart()) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  }

  download.addEventListener('click', () => {
    const results = classify();
    const labels = new Map(Array.from(fields.decision.options, option => [option.value, option.text]));
    const header = en
      ? ['Supplier', 'Invoice number', 'Gross amount', 'Currency', 'Decision', 'Status']
      : ['Dostawca', 'Numer faktury', 'Kwota brutto', 'Waluta', 'Decyzja', 'Status'];
    const rows = entries.map((entry, index) => [
      entry.supplier, entry.invoice, decimal(entry.cents), entry.currency,
      labels.get(entry.decision), statuses[results[index]]
    ]);
    const csv = [header, ...rows].map(row => row.map(csvField).join(en ? ',' : ';')).join('\r\n');
    const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = en ? 'invoiceRegisterEn.csv' : 'invoiceRegisterPl.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  });

  render();
})();
