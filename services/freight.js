(() => {
  const el = id => document.getElementById(id);
  const form = el('shipment');
  const pl = document.documentElement.lang === 'pl';
  const t = (a,b) => pl ? a : b;
  const locale = t('pl-PL','en-GB');
  const format = n => n.toLocaleString(locale, {maximumFractionDigits: 3});
  const metric = n => n < 0.001 ? '< ' + format(.001) : format(n);
  const title = document.querySelector('h1').textContent;
  const date = value => value ? new Date(value + 'T12:00:00').toLocaleDateString(locale) : '—';
  const limits = {qty: 9999, weight: 99999, length: 2000, width: 2000, height: 1000};
  const fields = [...form.querySelectorAll('input,textarea')];
  let request;

  function isoDay(offset) {
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset))
      .toISOString().slice(0,10);
  }

  function load(example) {
    const sample = {
      origin: 'Poznań, PL', destination: 'Berlin, DE', pickup: isoDay(3), delivery: isoDay(4),
      goods: t('Części maszyn w kartonach','Boxed machine parts'),
      qty: 6, weight: 350, length: 120, width: 80, height: 150,
      notes: t('Załadunek z rampy. Proszę potwierdzić godzinę odbioru.',
        'Loading from a dock. Please confirm the pickup time.')
    };
    for (const field of fields) field.value = example ? sample[field.name] : '';
    update();
  }

  function update(event) {
    const data = {};
    let error = '';
    let complete = true;
    for (const field of fields) {
      const key = field.name;
      const raw = field.value.trim();
      data[key] = raw;
      let issue = '';
      if (field.required && !raw) complete = false;
      if (raw && limits[key]) {
        const n = Number(raw.replace(',', '.'));
        const pattern = key === 'qty' ? /^\d+$/ : /^\d+([.,]\d{1,2})?$/;
        if (!pattern.test(raw) || n <= 0 || n > limits[key]) {
          issue = field.labels[0].textContent + ' — ' + (key === 'qty'
            ? t('wpisz liczbę całkowitą od 1 do 9999.', 'enter a whole number from 1 to 9999.')
            : t('wpisz od 0,01 do ', 'enter 0.01 to ') + limits[key] + t(' (do 2 miejsc po przecinku).',' (up to 2 decimals).'));
        }
        data[key] = issue ? null : n;
      }
      if (key === 'pickup') field.min = isoDay(0);
      if (key === 'delivery') field.min = data.pickup || isoDay(0);
      if (field.type === 'date' && raw && !field.validity.valid)
        issue = t('Załadunek najwcześniej dzisiaj, rozładunek od dnia załadunku.',
          'Pickup must be today or later. Delivery cannot precede pickup.');
      field.setAttribute('aria-invalid', String(Boolean(issue)));
      error ||= issue;
    }
    const {origin, destination, pickup, delivery, goods, qty, weight, length, width, height, notes} = data;
    const area = qty * length * width / 10000;
    const mass = qty && weight ? format(qty * weight) : '—';
    const volume = area && height ? metric(area * height / 100) : '—';
    const ldm = area ? metric(area / 2.4) : '—';
    const values = {from: origin, to: destination, start: date(pickup), end: date(delivery), mass, volume, ldm};
    for (const [id, value] of Object.entries(values)) el(id).textContent = value || '—';
    const rows = [
      [t('Towar','Goods'), goods || '—'],
      [t('Palety','Pallets'), (qty || '—') + ' × ' + (weight ? format(weight) : '—') + ' kg'],
      [t('Wymiary jednej','Size per pallet'), [length,width,height].map(v => v ? format(v) : '—').join(' × ') + ' cm']
    ];
    if (notes) rows.push([t('Uwagi','Notes'), notes]);
    el('details').replaceChildren();
    for (const [label,value] of rows) {
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      el('details').append(term,detail);
    }
    const valid = complete && !error;
    el('error').textContent = error || (complete ? '' : t('Uzupełnij wszystkie pola poza uwagami.', 'Complete all fields except notes.'));
    el('feedback').textContent = '';
    el('manual').hidden = true;
    el('manual').value = '';
    el('copy').disabled = el('pdf').disabled = !valid;
    el('email').setAttribute('aria-disabled', String(!valid));
    el('email').removeAttribute('href');
    request = null;
    if (!valid) return;
    const lines = [
      [t('Załadunek','Pickup'), origin + ' · ' + date(pickup)],
      [t('Rozładunek','Delivery'), destination + ' · ' + date(delivery)],
      ...rows.slice(0,3),
      [t('Masa brutto','Gross weight'), mass + ' kg'],
      [t('Objętość','Volume'), volume + ' m³'],
      [t('Szacowane LDM','Estimated LDM'), ldm + t(' (2,4 m, bez piętrowania)',' (2.4 m, no stacking)')],
      ...rows.slice(3)
    ];
    const intro = t('Proszę o wycenę przewozu i potwierdzenie dostępności.', 'Please quote for this shipment and confirm availability.');
    const body = [intro,'', ...lines.map(([k,v]) => k + ': ' + v)].join('\r\n');
    const subject = title + ' | ' + origin + ' → ' + destination;
    request = {title, intro, lines, text: subject + '\r\n\r\n' + body};
    el('email').href = 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  form.addEventListener('input', update);
  form.addEventListener('submit', event => event.preventDefault());
  el('sample').onclick = () => load(true);
  el('clear').onclick = () => { load(false); form.elements.origin.focus(); };
  el('copy').onclick = async () => {
    const current = request;
    try {
      await navigator.clipboard.writeText(current.text);
      if (current === request) el('feedback').textContent = t('Skopiowano zapytanie.', 'Request copied.');
    } catch {
      if (current !== request) return;
      el('manual').value = current.text;
      el('manual').hidden = false;
      el('manual').select();
      el('feedback').textContent = t('Skopiuj zaznaczoną treść.', 'Copy the selected text.');
    }
  };
  el('pdf').onclick = () => {
    try {
      const url = URL.createObjectURL(freightPdf(request));
      const link = document.createElement('a');
      link.href = url;
      link.download = t('zapytanieTransportowe.pdf','freightRequest.pdf');
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      el('feedback').textContent = t('Nie udało się utworzyć PDF. Skopiuj treść.', 'PDF creation failed. Copy the text instead.');
    }
  };
  load(true);
  window.formTransfer?.calculator(fields);
  update();
  window.addEventListener('pageshow', update);
})();
