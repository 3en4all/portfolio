(() => {
  const en = document.documentElement.lang === 'en';
  const tr = (pl, english) => en ? english : pl;
  const items = [
    {id:'DEMO-01', invoice:'DEMO-FV-01', supplier:'DEMO A', title:tr('Obsługa IT','IT support'), note:tr('Usługa za bieżący miesiąc. Załącznik: faktura testowa.','Monthly IT service. Attachment: test invoice.'), cents:134900, currency:'PLN', kind:'invoice'},
    {id:'DEMO-02', invoice:'DEMO-FV-02', supplier:'DEMO B', title:'Hosting', note:tr('Opłata za hosting. Załącznik: faktura testowa.','Hosting charge. Attachment: test invoice.'), cents:34900, currency:'PLN', kind:'invoice'},
    {id:'DEMO-03', invoice:'DEMO-FV-03', supplier:'DEMO C', title:tr('Monitoring','Monitoring'), note:tr('Faktura za monitoring w EUR.','Monitoring invoice in EUR.'), cents:2900, currency:'EUR', kind:'invoice'},
    {id:'DEMO-04', invoice:'DEMO-FV-01', supplier:'DEMO A', title:tr('Kopia faktury IT','Duplicate IT invoice'), note:tr('Ponownie przesłano ten sam dokument i kwotę.','The same document and amount were sent again.'), cents:134900, currency:'PLN', kind:'invoice'},
    {id:'DEMO-05', supplier:'DEMO A', title:tr('Zmiana rachunku bankowego','Changed bank details'), note:tr('Wiadomość informuje o zmianie rachunku. Brak dokumentu i kwoty. Dane wymagają potwierdzenia innym kanałem.','The message reports changed bank details. No invoice or amount is supplied. The change needs independent confirmation.'), cents:null, currency:'',kind:'review'}
  ];
  const list = document.getElementById('messages');
  const preview = document.getElementById('invoice');
  const resultRows = document.getElementById('result-rows');
  const stats = document.getElementById('result-stats');
  const run = document.getElementById('run-demo');
  const status = document.getElementById('run-status');
  const output = document.getElementById('result-content');
  let results = [];
  const format = (cents) => (cents/100).toLocaleString(en?'en-GB':'pl-PL',{minimumFractionDigits:2,maximumFractionDigits:2});
  function append(tag, text, parent, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.append(node); return node;
  }
  function select(index) {
    const item = items[index];
    for (const button of list.querySelectorAll('button')) button.setAttribute('aria-pressed',String(Number(button.dataset.index)===index));
    preview.replaceChildren();
    append('div',tr('DANE FIKCYJNE','FICTIONAL DATA'),preview,'invoice-watermark');
    append('h3',item.invoice ? tr('Faktura ','Invoice ')+item.invoice : tr('Wiadomość do weryfikacji','Message for review'),preview);
    append('p',tr('Nadawca: ','Sender: ')+item.supplier,preview,'invoice-supplier');
    append('p',item.title,preview,'invoice-title');
    append('p',item.note,preview,'invoice-note');
    const dl = document.createElement('dl');
    preview.append(dl);
    if (item.invoice) {
      append('dt',tr('Numer dokumentu','Invoice number'),dl);
      append('dd',item.invoice,dl);
      append('dt',tr('Kwota brutto z próbki','Gross amount in sample'),dl);
      append('dd',format(item.cents)+' '+item.currency,dl);
    } else {
      append('dt',tr('Kwota','Amount'),dl);
      append('dd','—',dl);
    }
    append('dt',tr('Źródło','Source'),dl);
    append('dd',item.id,dl);
  }
  items.forEach((item,index) => {
    const button = document.createElement('button');
    button.type='button';button.className='office-message';button.dataset.index=String(index);button.setAttribute('aria-pressed','false');
    append('span',item.id+' · '+item.supplier,button,'message-id');
    append('strong',item.title,button);
    button.addEventListener('click',()=>select(index));list.append(button);
  });
  function process() {
    const seen = new Set();
    results = items.map(item => {
      if (item.kind==='review') return {...item, included:null, result:'review'};
      const key=item.supplier+'|'+item.invoice;
      if (seen.has(key)) return {...item,included:null,result:'duplicate'};
      seen.add(key);
      return {...item,included:item.cents,result:'accepted'};
    });
    const sum = currency => results.filter(row=>row.currency===currency&&row.included!==null).reduce((total,row)=>total+row.included,0);
    return {pln:sum('PLN'),eur:sum('EUR'),accepted:results.filter(x=>x.result==='accepted').length,duplicate:results.filter(x=>x.result==='duplicate').length,review:results.filter(x=>x.result==='review').length};
  }
  const decision = row => row.result==='accepted' ? tr('Do sprawdzenia','Review entry') : row.result==='duplicate' ? tr('Duplikat wyłączony','Duplicate excluded') : tr('Weryfikacja ręczna','Manual review');
  function render() {
    const total = process();stats.replaceChildren();resultRows.replaceChildren();
    for (const [value,label] of [[format(total.pln)+' PLN',tr('Suma do sprawdzenia','Total to review')],[format(total.eur)+' EUR',tr('Suma do sprawdzenia','Total to review')],[String(total.accepted),tr('Pozycje poprawne','Accepted entries')]]) {
      const card = document.createElement('div');card.className='office-stat';
      append('b',value,card);append('span',label,card);stats.append(card);
    }
    for (const row of results) {
      const trNode=document.createElement('tr'); append('td',row.title,trNode);
      append('td',row.included===null?'—':format(row.included),trNode).dataset.label=tr('Kwota do sprawdzenia','Amount to review');
      append('td',row.included===null?'—':row.currency,trNode).dataset.label=tr('Waluta','Currency');
      const td=document.createElement('td');td.dataset.label='Status';append('span',decision(row),td,'office-decision '+row.result);trNode.append(td);resultRows.append(trNode);
    }
    status.textContent=tr('5 wiadomości przetworzonych: ','5 messages processed: ')+total.accepted+tr(' poprawne, ',' accepted, ')+total.duplicate+tr(' duplikat, ',' duplicate, ')+total.review+tr(' do ręcznej decyzji.',' for manual review.');
    output.hidden=false;
  }
  run.addEventListener('click',render);
  document.getElementById('download-demo').addEventListener('click', () => {
    if(!results.length)return;
    const total=process();
    const headers=[tr('Źródło','Source'),tr('Dokument','Invoice'),tr('Pozycja','Item'),tr('Kwota do sprawdzenia','Amount to review'),tr('Waluta','Currency'),tr('Status','Status')];
    const numeric=cents=>cents===null?'':(cents/100).toFixed(2).replace('.',en?'.':',');
    const rows=[headers,...results.map(row=>[row.id,row.invoice||'',row.title,numeric(row.included),row.included===null?'':row.currency,decision(row)]),['','','','','',''],['','',tr('Suma PLN','Total PLN'),numeric(total.pln),'PLN',''],['','',tr('Suma EUR','Total EUR'),numeric(total.eur),'EUR','']];
    const csv=rows.map(row=>row.map((value,index)=>index===3?String(value):'"'+String(value).replaceAll('"','""')+'"').join(en?',':';')).join('\r\n');
    const blob = new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;
    a.download='officeAiDemo'+(en?'En':'Pl')+'.csv';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
  });
  window.officeSampleInvoices = items.map(({ supplier, invoice, cents, currency }) => ({
    supplier, invoice: invoice || '', cents, currency, decision: 'review'
  }));
  select(0);run.disabled=false;
})();
