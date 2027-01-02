// One transfer per same-tab navigation. Only an opaque marker goes in window.name.
window.formTransfer = (() => {
  const key = '3en4all.quote.language';
  const prefix = key + ':';

  function take() {
    const marker = window.name;
    const pending = marker.startsWith(prefix);
    if (pending) window.name = '';
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return;
      sessionStorage.removeItem(key);
      if (!pending) return;
      const data = JSON.parse(raw);
      if (data?.marker !== marker) return;
      window.name = data.previousName;
      if (data.target === location.href && Date.now() < data.expires) return data.fields ?? data;
    } catch { /* No transfer. Keep the form defaults. */ }
  }

  function bind(link, read) {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey || link.target === '_blank' || link.origin !== location.origin) return;
      const fields = read();
      if (!fields) return;
      const previousName = window.name;
      let marker;
      function cancel() {
        if (window.name !== marker) return;
        window.name = previousName;
        try { sessionStorage.removeItem(key); } catch {}
      }
      try {
        marker = prefix + crypto.getRandomValues(new Uint32Array(4)).join('-');
        // Open release 03 tabs read quote fields directly from the envelope.
        const { budget, deadline, description } = fields;
        const raw = JSON.stringify({
          marker, previousName, target: link.href, expires: Date.now() + 30000,
          fields, budget, deadline, description
        });
        window.name = marker;
        sessionStorage.setItem(key, raw);
        if (sessionStorage.getItem(key) !== raw) throw new Error('Storage unavailable');
        const timer = setTimeout(cancel, 30000);
        window.navigation?.addEventListener('navigateerror', cancel, { once: true });
        window.addEventListener('pagehide', () => {
          clearTimeout(timer);
          window.navigation?.removeEventListener('navigateerror', cancel);
        }, { once: true });
        setTimeout(() => { if (event.defaultPrevented) cancel(); }, 0);
      } catch {
        cancel();
        const warning = document.documentElement.lang === 'en'
          ? 'Your browser can’t transfer your changes. Continue without them?'
          : 'Przeglądarka nie może przenieść Twoich zmian. Przejść dalej bez nich?';
        if (!window.confirm(warning)) event.preventDefault();
      }
    });
  }

  // Keep the destination's translated examples for fields the visitor left alone.
  function calculator(fields) {
    const initial = new Map(fields.map(field => [field, field.value]));
    const values = take();
    for (const field of fields) {
      if (typeof values?.[field.name] === 'string') field.value = values[field.name];
    }
    bind(document.querySelector('.lang'), () => {
      const changes = fields.filter(field => initial.get(field) !== field.value);
      return changes.length ? Object.fromEntries(changes.map(field => [field.name, field.value])) : null;
    });
  }

  return { take, bind, calculator };
})();
