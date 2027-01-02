(() => {
  const section = document.getElementById('configurator');
  const form = section.querySelector('form');
  const en = document.documentElement.lang === 'en';
  const params = new URLSearchParams(location.search);
  const { layouts, scopes, features, read } = window.websiteEstimate;
  const picker = form.elements.makieta;
  const scope = form.elements.scope;
  const preview = section.querySelector('.layout-preview');
  const image = preview.querySelector('img');
  const language = document.querySelector('.lang');
  const quote = section.querySelector('.estimate-link');
  const title = section.querySelector('.estimate-plan');
  const price = section.querySelector('.estimate-price');
  const reason = section.querySelector('.estimate-reason');

  for (const layout of layouts) {
    picker.add(new Option(en ? layout.en : layout.pl, layout.slug));
  }
  picker.value = layouts.some(item => item.slug === params.get('makieta'))
    ? params.get('makieta') : 'remonty';
  for (const [value, pl, english] of scopes) {
    scope.add(new Option(en ? english : pl, value));
  }
  if (scopes.some(item => item[0] === params.get('scope'))) {
    scope.value = params.get('scope');
  }
  for (const [name, pl, english] of features) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.name = name;
    input.value = '1';
    input.checked = params.get(name) === '1';
    const label = document.createElement('label');
    label.append(input, en ? english : pl);
    form.querySelector('.estimate-options').append(label);
  }

  function update(saveSelection = false) {
    const selection = new URLSearchParams(new FormData(form));
    const estimate = read(selection, en);
    const { layout } = estimate;
    section.querySelector('.layout-position').textContent = (picker.selectedIndex + 1) + ' / ' + layouts.length;
    if (saveSelection && location.protocol !== 'file:') {
      const current = new URL(location.href);
      current.search = selection;
      current.hash = 'configurator';
      history.replaceState(history.state, '', current);
    }
    if (image.getAttribute('src') !== layout.image) image.src = layout.image;
    image.alt = estimate.title;
    preview.href = '../?makieta=' + layout.slug + '#r-strony';
    title.textContent = estimate.plan;
    price.textContent = estimate.price;
    reason.textContent = estimate.reason;
    quote.href = (en ? 'quoteEn.html' : 'quote.html') + '?service=websites&' + selection;
    language.href = (en ? 'websites.html' : 'websitesEn.html') + '?' + selection +
      (location.hash === '#configurator' ? '#configurator' : '');
  }

  // The visitor may change the configuration and the language before returning.
  const enquiry = window.formTransfer?.take();
  if (enquiry) {
    window.formTransfer.bind(language, () => enquiry);
    window.formTransfer.bind(quote, () => enquiry);
  }

  function changeLayout(step) {
    picker.selectedIndex = (picker.selectedIndex + step + layouts.length) % layouts.length;
    update(true);
  }

  section.querySelector('.layout-prev').addEventListener('click', () => changeLayout(-1));
  section.querySelector('.layout-next').addEventListener('click', () => changeLayout(1));
  form.addEventListener('change', () => update(true));
  window.addEventListener('pageshow', () => update());
  window.addEventListener('hashchange', () => update());
  update();
  section.hidden = false;
  document.querySelector('.estimate-start').hidden = false;
})();
