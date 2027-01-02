(() => {
  const form = document.getElementById('roi-form');
  const fields = [...form.querySelectorAll('input')];
  const pl = document.documentElement.lang === 'pl';
  const format = new Intl.NumberFormat(pl ? 'pl-PL' : 'en-GB', { maximumFractionDigits: 2 });
  const number = value => Math.abs(value) > 0 && Math.abs(value) < .005
    ? (value < 0 ? '> −' : '< ') + format.format(.01)
    : format.format(value);
  const money = value => number(value) + (pl ? ' zł' : ' PLN');
  const set = (key, value) => document.getElementById('roi-' + key).textContent = value;
  const missing = pl ? 'Brak danych' : 'No data';
  const free = pl ? 'Bez nakładu' : 'No upfront cost';

  function payback(setup, benefit) {
    if (benefit <= 0) return pl ? 'Brak zwrotu' : 'No payback';
    if (!setup) return free;
    return number(setup / benefit) + (pl ? ' mies.' : ' mo.');
  }

  function update() {
    const data = {};
    for (const field of fields) {
      const raw = field.value.trim().replace(',', '.');
      const count = field.name === 'count';
      const empty = !raw && !field.required;
      const valid = empty || ((count ? /^\d+$/ : /^\d+(\.\d{1,2})?$/).test(raw)
        && Number(raw) <= 1000000);
      field.setAttribute('aria-invalid', String(!valid));
      data[field.name] = empty ? null : Number(raw);
    }
    const invalid = form.querySelector('[aria-invalid="true"]');
    set('error', invalid ? (pl
      ? 'Wpisz wartości od 0 do 1 000 000. Liczba powtórzeń musi być całkowita. Pozostałe pola mogą mieć do dwóch miejsc po przecinku.'
      : 'Enter values from 0 to 1,000,000. Use whole tasks and up to two decimal places for other values.') : '');
    if (invalid) {
      document.querySelectorAll('#roi-net, #roi dd').forEach(el => el.textContent = '—');
      return;
    }
    const { count, minutes, review, rate, running, setup, avoided } = data;
    const manual = count * minutes / 60;
    const saved = (count * Math.round(minutes * 100) - Math.round(review * 100) * 60) / 6000;
    // Remove floating-point noise around break-even before testing for payback.
    const net = Number((saved * rate - running).toFixed(8));
    const year = net * 12 - setup;
    const cash = avoided === null ? null : avoided - running;
    set('hours', number(manual) + ' → ' + number(review));
    set('saved', number(saved) + ' h');
    set('net', money(net));
    set('payback', payback(setup, net));
    set('year', money(year));
    set('roi', setup ? number(year / setup * 100) + '%' : free);
    set('cash', cash === null ? missing : money(cash));
    set('cashback', cash === null ? missing : payback(setup, cash));
  }

  const language = document.querySelector('.lang');
  function alignLanguageLink() {
    language.hash = ['#roi', '#roi-form', '#roi-result'].includes(location.hash) ? location.hash : '';
  }
  alignLanguageLink();
  window.addEventListener('hashchange', alignLanguageLink);
  window.formTransfer?.calculator(fields);
  form.addEventListener('input', update);
  form.addEventListener('reset', () => setTimeout(update, 0));
  form.addEventListener('submit', event => event.preventDefault());
  window.addEventListener('pageshow', update);
  update();
})();
