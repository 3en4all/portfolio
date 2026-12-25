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
    languageLink.href = languageUrl.href;
  }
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
