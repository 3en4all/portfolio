(() => {
  const form = document.getElementById('quote-form');
  const service = document.getElementById('service');
  const budget = document.getElementById('budget');
  const deadline = document.getElementById('deadline');
  const problem = document.getElementById('problem');
  const result = document.getElementById('result');
  const draft = document.getElementById('draft');
  const email = document.getElementById('email-draft');
  const copyStatus = document.getElementById('copy-status');
  const en = document.documentElement.lang === 'en';
  const params = new URLSearchParams(location.search);
  const preset = params.get('service');
  const slug = params.get('example');
  const serviceExample = [
    ['office', 'automatyzacja-excel', 'Chcę połączyć kilka plików CSV w jeden raport sprzedaży w Excelu.', 'I want to combine several CSV files into one Excel sales report.'],
    ['automation', 'automatyzacja-n8n', 'Chcę, żeby n8n zapisywał zgłoszenia z formularza nawet wtedy, gdy CRM nie odpowiada.', 'I want n8n to save form submissions even when the CRM is down.'],
    ['automation', 'baza-wiedzy-ai', 'Potrzebuję firmowej bazy wiedzy z asystentem AI, który podaje źródła odpowiedzi.', 'I need a company knowledge base with an AI assistant that cites its sources.'],
    ['automation', 'import-produktow-xml-csv', 'Chcę importować produkty do sklepu z plików XML lub CSV od hurtowni.', 'I want to import products into my shop from a supplier’s XML or CSV files.'],
    ['websites', 'kalkulator-wyceny-online', 'Potrzebuję kalkulatora wyceny online na swojej stronie.', 'I need a price calculator for my website.'],
    ['websites', 'rezerwacje-online', 'Chcę umożliwić klientom rezerwację wizyt online.', 'I want customers to book appointments online.'],
    ['shorts', 'rolki-z-podcastu', 'Chcę zlecić montaż rolek z podcastu.', 'I need someone to edit my podcast into short clips.']
  ].find(([category, id]) => category === preset && id === slug);
  const suggested = serviceExample?.[en ? 3 : 2];
  let edited = Boolean(problem.value);
  problem.addEventListener('input', () => { edited = true; });
  const referenceNote = document.getElementById('quote-reference');
  const languageLink = document.querySelector('.lang');
  const languageUrl = new URL(languageLink.href);
  const estimate = preset === 'websites' ? window.websiteEstimate?.read(params, en) : null;
  const example = preset === 'websites' ? params.get('makieta')?.trim().slice(0, 120) : '';
  const reference = estimate?.summary || (example ? (en ? 'Reference layout: ' : 'Układ referencyjny: ') + example : '');
  const selection = new URLSearchParams();
  if (example) selection.set('makieta', example);
  if (estimate) {
    for (const key of ['scope', 'form', 'gallery', 'map', 'cms', 'bilingual', 'integration']) {
      if (params.has(key)) selection.set(key, params.get(key));
    }
  }
  if (preset && Array.from(service.options).some(option => option.value === preset)) service.value = preset;
  if (reference) {
    for (const line of reference.split('\n')) {
      if (referenceNote.hasChildNodes()) referenceNote.append(document.createElement('br'));
      referenceNote.append(line);
    }
    if (estimate) {
      const edit = document.createElement('a');
      edit.href = (en ? 'websitesEn.html?' : 'websites.html?') + selection + '#configurator';
      edit.textContent = en ? 'Edit website options' : 'Zmień ustawienia strony';
      referenceNote.append(document.createElement('br'), edit);
    }
  }
  function updateService() {
    referenceNote.hidden = !reference || service.value !== 'websites';
    languageUrl.search = service.value === 'websites' ? selection.toString() : '';
    if (service.value) languageUrl.searchParams.set('service', service.value);
    if (suggested) {
      const matches = service.value === preset;
      if (matches) languageUrl.searchParams.set('example', slug);
      if (!edited && (!problem.value || problem.value === suggested)) {
        problem.value = matches ? suggested : '';
      }
    }
    languageLink.href = languageUrl.href;
  }
  // Bind the one-use transfer to this tab, even if a new tab copies sessionStorage.
  const transferKey = '3en4all.quote.language';
  const prefix = transferKey + ':';
  function restoreTransfer() {
    const marker = window.name;
    const pending = marker.startsWith(prefix);
    if (pending) window.name = '';
    try {
      const raw = sessionStorage.getItem(transferKey);
      if (!raw) return;
      sessionStorage.removeItem(transferKey);
      if (!pending) return;
      const data = JSON.parse(raw);
      if (data?.marker !== marker) return;
      window.name = data.previousName;
      if (data.target !== location.href || !(Date.now() < data.expires)) return;
      budget.value = data.budget;
      deadline.value = data.deadline;
      if (typeof data.description === 'string') {
        problem.value = data.description;
        edited = true;
      }
    } catch { /* Keep the normal form defaults if storage is unavailable. */ }
  }
  restoreTransfer();

  languageLink.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || languageLink.target === '_blank') return;
    if (!edited && !budget.value && !deadline.value) return;
    const previousName = window.name;
    let marker;
    function cancel() {
      if (window.name !== marker) return;
      window.name = previousName;
      try { sessionStorage.removeItem(transferKey); } catch {}
    }
    try {
      marker = prefix + crypto.getRandomValues(new Uint32Array(4)).join('-');
      const raw = JSON.stringify({
        marker, previousName, target: languageLink.href, expires: Date.now() + 30000,
        budget: budget.value, deadline: deadline.value, description: edited ? problem.value : null
      });
      window.name = marker;
      sessionStorage.setItem(transferKey, raw);
      if (sessionStorage.getItem(transferKey) !== raw) throw new Error('Storage unavailable');
      const timer = setTimeout(cancel, 30000);
      window.navigation?.addEventListener('navigateerror', cancel, { once: true });
      window.addEventListener('pagehide', () => {
        clearTimeout(timer);
        window.navigation?.removeEventListener('navigateerror', cancel);
      }, { once: true });
      setTimeout(() => { if (event.defaultPrevented) cancel(); }, 0);
    } catch {
      cancel();
      const warning = en
        ? 'Your browser can’t carry your changes over to the Polish form. Switch languages and lose your changes?'
        : 'Przeglądarka nie może przenieść Twoich zmian do angielskiego formularza. Zmienić język i utracić zmiany?';
      if (!window.confirm(warning)) event.preventDefault();
    }
  });

  updateService();
  service.addEventListener('change', updateService);
  document.getElementById('generate').disabled = false;
  form.addEventListener('submit', event => {
    event.preventDefault();
    problem.setCustomValidity('');
    if (problem.value.trim().length < 10) {
      problem.setCustomValidity(en ? 'Please describe the expected outcome in at least 10 characters.' : 'Opisz oczekiwany efekt w co najmniej 10 znakach.');
    }
    if (!form.reportValidity()) return;
    const name = service.options[service.selectedIndex].text;
    const when = deadline.value || (en ? 'Flexible / to be agreed' : 'Do uzgodnienia');
    const cost = budget.value || (en ? 'To be agreed' : 'Do uzgodnienia');
    const layout = reference && service.value === 'websites' ? reference + '\n' : '';
    const subject = (en ? 'Quote request – ' : 'Zapytanie o wycenę – ') + name;
    const text = en
      ? 'Hello,\n\nI would like to enquire about the following project.\n\nService: '+name+'\nBudget: '+cost+'\nPreferred date: '+when+'\n'+layout+'\nExpected outcome:\n'+problem.value.trim()+'\n\nBest regards,'
      : 'Dzień dobry,\n\nChciałbym zapytać o wycenę następującego zlecenia.\n\nUsługa: '+name+'\nBudżet: '+cost+'\nPreferowany termin: '+when+'\n'+layout+'\nOczekiwany efekt:\n'+problem.value.trim()+'\n\nPozdrawiam,';
    draft.value = text;
    email.href = 'mailto:kontakt@3en4all.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(text);
    result.hidden = false;
    copyStatus.textContent = '';
    result.scrollIntoView({behavior: 'auto', block:'start'});
  });
  form.addEventListener('input', () => {problem.setCustomValidity('');result.hidden = true;copyStatus.textContent = '';});
  document.getElementById('copy').addEventListener('click', async () => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(draft.value);
      copyStatus.textContent = en ? 'Enquiry copied.' : 'Zapytanie skopiowane.';
    } catch {
      draft.focus();
      draft.select();
      copyStatus.textContent = en ? 'Text selected. Copy it using Ctrl+C.' : 'Tekst zaznaczony. Skopiuj go przez Ctrl+C.';
    }
  });
})();
