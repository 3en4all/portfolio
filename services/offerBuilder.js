(() => {
  const el = id => document.getElementById(id);
  const form = el('editor');
  const fields = form.elements;
  const pl = document.documentElement.lang === 'pl';
  const t = (a,b) => pl ? a : b;
  const locale = t('pl-PL','en-GB');
  const sheet = el('sheet');
  const ctx = sheet.getContext('2d');
  const qr = document.createElement('canvas');
  const rows = el('rows');
  let card = '';
  let list = false;

  function addItem(name = '', qty = '1', price = '') {
    const row = document.createElement('div');
    row.className = 'item';
    const values = [name,qty,price];
    [t('Usługa lub produkt','Item'),t('Ilość','Qty'),t('Cena','Unit price')].forEach((caption,i) => {
      const label = document.createElement('label');
      label.textContent = caption;
      if (i === 1) label.className = 'quoteOnly';
      const input = document.createElement('input');
      input.required = true;
      input.maxLength = [40,4,9][i];
      input.inputMode = ['text','numeric','decimal'][i];
      input.value = values[i];
      label.append(input);
      row.append(label);
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.onclick = () => {
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      refresh();
      next.querySelector('input').focus();
    };
    row.append(remove);
    rows.append(row);
    return row;
  }

  function day(offset) {
    const today = new Date();
    return new Date(Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()+offset)).toISOString().slice(0,10);
  }

  function load(sample) {
    const data = {
      reference: '01/' + day(0).slice(0,4), client: t('Pracownia Kształt','Shape Studio'),
      company: 'Studio Forma', first: 'Anna', last: 'Zielińska',
      phone: '+48 000 000 000', email: 'anna@example.com', url: 'https://example.com',
      footer: t('Termin realizacji ustalimy po akceptacji zakresu.','We will confirm the delivery date once the scope is approved.')
    };
    for (const [k,v] of Object.entries(data)) fields[k].value = sample ? v : '';
    fields.issued.value = day(0);
    fields.until.value = day(14);
    fields.currency.value = 'PLN';
    rows.replaceChildren();
    if (sample) {
      addItem(t('Projekt strony internetowej','Website design'),1,1490);
      addItem(t('Dodatkowa podstrona','Additional page'),2,250);
      addItem(t('Szkolenie online','Online training'),1,180);
    } else addItem();
    refresh();
  }

  // vCard 3.0 uses UTF-8, escaped text and CRLF. Fold long lines at byte boundaries.
  function vCard(data) {
    const escape = s => s.replace(/[\\,;]/g, '\\$&');
    const encoder = new TextEncoder();
    function fold(line) {
      let out = '', length = 0;
      for (const char of line) {
        const bytes = encoder.encode(char).length;
        if (length + bytes > 75) { out += '\r\n '; length = 1; }
        out += char;
        length += bytes;
      }
      return out;
    }
    return ['BEGIN:VCARD','VERSION:3.0',
      'N:' + escape(data.last) + ';' + escape(data.first) + ';;;',
      'FN:' + escape(data.first + ' ' + data.last), 'ORG:' + escape(data.company),
      'TEL;TYPE=WORK,VOICE:' + data.phone.replace(/[^+0-9]/g,''),
      'EMAIL;TYPE=INTERNET:' + escape(data.email),
      ...(data.url ? ['URL:' + data.url] : []), 'END:VCARD',''].map(fold).join('\r\n');
  }

  function drawQr(text) {
    const matrix = contactQr(text);
    const scale = 12;
    qr.width = qr.height = (matrix.length + 8) * scale;
    const c = qr.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0,0,qr.width,qr.height);
    c.fillStyle = '#000';
    matrix.forEach((row,y) => row.forEach((dark,x) => {
      if (dark) c.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
    }));
  }

  function refresh() {
    list = fields.mode.value === 'list';
    form.classList.toggle('list',list);
    fields.until.min = fields.issued.value;
    fields.client.disabled = list;
    const data = {};
    let error = '';
    function check(input,ok,message) {
      input.setAttribute('aria-invalid', String(!ok));
      if (!ok) error ||= message;
      return ok;
    }
    let contactOK = true;
    for (const key of ['company','first','last','email','phone','url','reference','client','issued','until','currency','footer']) {
      const input = fields[key];
      const v = data[key] = input.value.trim();
      let ok = input.disabled || (input.validity.valid && (!input.required || !!v));
      let message = t('Sprawdź zaznaczone pola.','Check the highlighted fields.');
      if (key === 'phone') {
        ok = /^\+?[\d ()-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g,''));
        message = t('Podaj telefon z 7–15 cyframi.','Enter a phone number with 7–15 digits.');
      }
      if (key === 'url' && v) {
        ok = ok && /^https?:\/\/[^\s]+$/i.test(v);
        message = t('Podaj adres z https:// lub http://.','Include https:// or http:// in the website address.');
      }
      if (key === 'until') message = t('Podaj datę ważności równą lub późniejszą od daty dokumentu.','Enter a valid end date on or after the document date.');
      check(input,ok,message);
      if (key === 'url') contactOK = !error;
    }
    const nextCard = contactOK ? vCard(data) : '';
    if (nextCard && nextCard !== card) drawQr(nextCard);
    card = nextCard;
    el('png').disabled = el('vcf').disabled = !card;
    el('add').disabled = rows.childElementCount >= 8;
    let sum = 0;
    const items = Array.from(rows.children, (row,i) => {
      const [desc,amount,cost] = row.querySelectorAll('input');
      amount.disabled = list;
      const remove = row.querySelector('button');
      remove.disabled = rows.childElementCount === 1;
      remove.setAttribute('aria-label', t('Usuń pozycję ','Remove item ') + (i+1));
      const name = desc.value.trim();
      const raw = cost.value.trim().replace(',','.');
      check(desc,!!name,t('Wpisz nazwę każdej pozycji.','Enter a name for each item.'));
      const validQty = check(amount,list || (/^\d+$/.test(amount.value) && +amount.value > 0),
        t('Ilość musi być liczbą całkowitą od 1 do 9999.','Quantity must be a whole number from 1 to 9999.'));
      const validPrice = check(cost,/^\d{1,6}(\.\d{1,2})?$/.test(raw),
        t('Cena od 0 do 999 999,99 z maksymalnie dwoma miejscami po przecinku.','Enter a price from 0 to 999999.99 with up to two decimals.'));
      const price = validPrice ? Math.round(Number(raw)*100) : null;
      const qty = list ? 1 : validQty ? +amount.value : null;
      const value = qty && price !== null ? qty*price : null;
      sum = value === null || sum === null ? null : sum + value;
      return {name,qty,price,value};
    });
    const money = n => n === null ? '—' : (n/100).toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:2});
    const total = list ? '' : t('Razem','Total') + '   ' + money(sum) + ' ' + data.currency;
    el('total').textContent = total;
    el('errors').textContent = error;
    el('pdf').disabled = !!error;
    draw(data,items,money,total);
  }

  function draw(d,items,money,total) {
    const ink = '#132e31', muted = '#4c6263', accent = '#a22c23';
    const title = list ? t('Cennik','Price list') : t('Oferta','Quote');
    const date = v => v ? new Date(v+'T12:00:00').toLocaleDateString(locale) : '—';
    ctx.setTransform(3,0,0,3,0,0);
    function box(x,y,w,h,color) { ctx.fillStyle = color; ctx.fillRect(x,y,w,h); }
    function text(value,x,y,width,size=12,color=ink,bold=false,right=false) {
      ctx.font = (bold?'bold ':'') + size + 'px Arial';
      ctx.fillStyle = color;
      ctx.textAlign = right ? 'right' : 'left';
      ctx.fillText(value || '—',x,y,width);
    }
    box(0,0,595,842,'white');
    box(0,0,595,8,accent);
    text(d.company,36,51,328,16,accent,true);
    text(d.reference,559,51,175,12,muted,true,true);
    text(title,36,113,260,40,ink,true);
    text(t('Data','Date') + '   ' + date(d.issued),559,89,235,12,muted,false,true);
    text(t('Ważność do','Valid until') + '   ' + date(d.until),559,111,235,12,ink,true,true);
    text(list ? t('Ceny jednostkowe','Unit prices') : t('Dla: ','For: ') + d.client,36,155,520,15,ink,true);
    box(36,179,523,36,ink);
    const heading = (v,x,w,right=true) => text(v,x,202,w,11,'white',true,right);
    heading(t('Usługa lub produkt','Item'),48,230,false);
    if (!list) {
      heading(t('Ilość','Qty'),310,40);
      heading(t('Cena','Unit price'),412,90);
    }
    heading((list ? t('Cena','Price') : t('Wartość','Amount')) + ' (' + d.currency + ')',546,125);
    items.forEach((item,i) => {
      const y = 215 + 40*i;
      if (i%2 === 0) box(36,y,523,40,'#f1f5f4');
      text(item.name,48,y+25,list?360:214);
      if (!list) {
        text(String(item.qty || '—'),310,y+25,40,12,ink,false,true);
        text(money(item.price),412,y+25,92,12,ink,false,true);
      }
      text(money(item.value),546,y+25,122,12,ink,true,true);
    });
    const end = 215 + items.length*40;
    box(36,end,523,1,ink);
    if (!list) text(total,546,end+34,465,20,accent,true,true);
    if (d.footer) {
      const note = Array.from(d.footer.replace(/\s+/g,' '));
      const space = note.lastIndexOf(' ',76);
      const split = note.length <= 76 ? note.length : space >= 54 ? space : 65;
      text(note.slice(0,split).join(''),36,603,520,11,muted);
      if (split < note.length) text(note.slice(split).join('').trim(),36,620,520,11,muted);
    }
    box(36,644,523,1,'#c7d2ce');
    text(t('KONTAKT','CONTACT'),36,677,300,10,accent,true);
    text((d.first+' '+d.last).trim(),36,708,340,17,ink,true);
    text(d.phone,36,736,340);
    text(d.email,36,758,340);
    if (d.url) text(d.url,36,780,340,11,muted);
    if (card) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qr,410,654,150,150);
      text(t('Zeskanuj i zapisz kontakt','Scan to save contact'),548,817,140,10,muted,false,true);
    }
    sheet.setAttribute('aria-label',[title,d.company,list?'':d.client,...items.map(i=>i.name+' '+money(i.value)+' '+d.currency),total].join(' '));
  }

  function download(blob,name) {
    const link = document.createElement('a');
    link.download = name;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href),60000);
  }
  form.addEventListener('submit',e=>e.preventDefault());
  form.addEventListener('input',refresh);
  el('sample').onclick = () => load(true);
  el('blank').onclick = () => { load(false); fields.reference.focus(); };
  el('add').onclick = () => {
    const row = addItem();
    refresh();
    row.querySelector('input').focus();
  };
  el('pdf').onclick = () => download(a4Pdf(sheet),(list ? t('cennik','priceList') : t('oferta','quote'))+'.pdf');
  el('png').onclick = () => qr.toBlob(blob => download(blob,t('wizytowkaQr.png','contactQr.png')));
  el('vcf').onclick = () => download(new Blob([card],{type:'text/vcard;charset=utf-8'}),t('kontakt.vcf','contact.vcf'));
  load(true);
  window.addEventListener('pageshow',refresh);
})();
