(() => {
  const el = id => document.getElementById(id);
  const pl = document.documentElement.lang === 'pl';
  const t = (a,b) => pl ? a : b;
  const locale = t('pl-PL','en-GB');
  const fmt = (n,k=2) => n.toLocaleString(locale,{maximumFractionDigits:k});
  const money = n => n.toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:2})+' PLN';
  const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const hardware = el('machine'), budget = el('budget'), f = hardware.elements;
  const reports = document.querySelectorAll('.report');
  const presets = [
    {os:'Windows',cpu:'AMD Ryzen 7',ram:32,disk:100,mode:'gpu',gpu:'NVIDIA RTX 3060',vram:12},
    {os:'Windows',cpu:'Intel Core i5',ram:8,disk:30,mode:'cpu'},
    {os:'Linux',cpu:'AMD Ryzen 5',ram:16,disk:60,mode:'cpu'},
    {os:'Windows',cpu:'Intel Core i7',ram:16,disk:80,mode:'gpu',gpu:'NVIDIA RTX 4060',vram:8},
    {os:'macOS',cpu:'Apple M2',ram:16,disk:100,mode:'shared'},
    {os:'Linux',cpu:'AMD Ryzen 9',ram:64,disk:250,mode:'gpu',gpu:'NVIDIA RTX 4090',vram:24}
  ];
  const priorities = {
    chat:['general','large','small','light','coder'],
    docs:['large','general','small','light','coder'],
    code:['coder','large','general','small','light'],
    auto:['small','general','light','large','coder']
  };
  const roles = {
    general:t('Rozmowy i streszczanie tekstu','Chat and summarisation'),
    small:t('Klasyfikacja i krótkie polecenia','Classification and short instructions'),
    light:t('Proste zadania przy małej pamięci','Simple tasks with limited memory'),
    large:t('Analiza dłuższych tekstów','Analysis of longer texts'),
    coder:t('Generowanie i objaśnianie kodu','Writing and explaining code')
  };
  const advice = {
    chat:t('Sprawdź odmianę słów i poprawność odpowiedzi na swoich pytaniach po polsku.','Test grammar and accuracy on your own Polish prompts.'),
    docs:t('Wklej tekst po OCR i porównaj odczytane kwoty z oryginałem.','Use extracted text and check amounts against the original.'),
    auto:t('Sprawdź poprawność JSON i obsługę nietypowych przypadków przed połączeniem z n8n.','Check JSON output and exception handling before connecting to n8n.'),
    code:t('Przetestuj wygenerowany kod w oddzielnym środowisku.','Test generated code in a separate environment.')
  };
  let catalog, expanded = false, report;
  const describe = h => (h.mode === 'gpu' ? h.gpu+' · '+h.vram+' GiB VRAM' : h.cpu+' · '+(h.mode==='cpu'?'CPU':'Metal'))+' · '+h.ram+' GiB RAM';
  presets.forEach((p,i) => f.preset.add(new Option(describe(p),i)));
  f.preset.add(new Option(t('Własna konfiguracja','Custom configuration'),'custom'));
  f.compare.add(new Option(t('Bez porównania','No comparison'),''));
  presets.forEach((p,i) => f.compare.add(new Option(describe(p),i)));

  function preset(i) {
    const p = presets[i];
    for (const k of ['cpu','os','ram','disk','mode','gpu','vram']) f[k].value = p[k] ?? '';
    f.preset.value = String(i);
  }
  function readNumber(field,min,max,precision=0) {
    const raw = field.value.trim().replace(',','.');
    const n = Number(raw);
    const ok = /^\d+(\.\d+)?$/.test(raw) && (raw.split('.')[1] || '').length <= precision && n>=min && n<=max;
    field.setAttribute('aria-invalid',String(!ok));
    return ok ? n : NaN;
  }
  function readHardware() {
    const h = Object.fromEntries(new FormData(hardware));
    h.ram = readNumber(f.ram,1,4096);
    h.disk = readNumber(f.disk,0,10000000);
    h.vram = 0;
    hardware.querySelector('.discrete').hidden = h.mode!=='gpu';
    if (h.mode==='gpu') h.vram = readNumber(f.vram,1,2048);
    h.cpu = h.cpu.trim();
    h.gpu = h.gpu.trim();
    f.cpu.setAttribute('aria-invalid',String(!h.cpu));
    f.gpu.setAttribute('aria-invalid',String(h.mode==='gpu' && !h.gpu));
    const valid = h.cpu && Number.isFinite(h.ram) && Number.isFinite(h.disk) &&
      (h.mode!=='gpu' || (Number.isFinite(h.vram) && h.gpu));
    el('hardwareError').textContent = valid ? '' : t('Sprawdź nazwy i liczby całkowite. RAM 1–4096, VRAM 1–2048, dysk 0–10 000 000.',
      'Check names and whole numbers. RAM 1–4096, VRAM 1–2048, disk 0–10,000,000.');
    return valid ? h : null;
  }

  function rank(h) {
    const tokens = Number(f.context.value);
    const order = priorities[f.task.value];
    return catalog.models.map(m => {
      const kv = tokens*m.layers*m.kvHeads*m.headDim*4 / 2**30;
      const need = Math.ceil((m.gb*1e9/2**30 + kv + 1)*10)/10;
      const disk = Math.round((m.gb+1)*10)/10;
      const fast = h.mode==='gpu' && h.vram>=need+1 && h.ram>=8;
      const inRam = h.ram>=need+4;
      const problem = tokens>m.context ? t('Za długi kontekst','Context too long') :
        h.disk<disk ? t('Za mało miejsca na dysku','Insufficient disk space') :
        !fast && !inRam ? t('Za mało pamięci','Insufficient memory') : '';
      const mode = fast ? 'GPU' : h.mode==='shared' ? 'Metal' : 'CPU';
      const status = problem || (mode==='CPU' && h.mode==='gpu' ? t('Tylko w RAM · CPU','RAM fallback · CPU') : mode);
      const load = need / (fast ? Math.max(1,h.vram-1) : Math.max(1,h.ram-4));
      const speed = mode==='CPU' ? (m.gb>=8 ? t('Duże obciążenie procesora','Heavy CPU workload') : t('Wolniejsze generowanie','Slower generation')) :
        load>.85 ? t('Mały zapas pamięci','Little memory headroom') : t('Możliwa akceleracja','Acceleration possible');
      return {...m,kv,need,disk,mode,status,problem,load,speed,priority:order.indexOf(m.profile)};
    }).sort((a,b)=> Number(!!a.problem)-Number(!!b.problem) || a.priority-b.priority ||
      Number(a.mode==='CPU')-Number(b.mode==='CPU') || Number(a.load>.85)-Number(b.load>.85) ||
      (h.mode==='cpu' ? a.gb-b.gb : b.gb-a.gb));
  }

  const line = (label,value) => '<div class="line"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';
  function bar(label,value,n,max,ok) {
    const width = Math.min(100,max>0 ? n/max*100 : 0);
    return line(label,value)+'<div class="meter '+(ok?'okbar':'')+'" aria-hidden="true"><span style="width:'+width+'%"></span></div>';
  }
  function memory(h,m) {
    const ram = m.mode==='GPU' ? 8 : m.need+4;
    const gauge = (label,n,max) => bar(label,fmt(n,1)+' / '+fmt(max)+' GiB',n,max,n<=max);
    return gauge(h.mode==='shared'?t('Wspólna pamięć','Unified memory'):'RAM',ram,h.ram)+
      (h.mode==='gpu' ? gauge(t('VRAM dla pełnego GPU','VRAM for full GPU'),m.need+1,h.vram) : '');
  }
  function command(m) {
    return '<div class="command"><code>ollama run '+esc(m.tag)+'</code><button type="button" class="copy">'+t('Kopiuj','Copy')+'</button></div>';
  }
  function renderPick(h,results,other) {
    const m=results[0];
    const count=results.filter(item=>!item.problem).length;
    el('pick').innerHTML = '<p class="kicker">'+t('Propozycja do testu','Suggested starting point')+' · '+count+'/'+results.length+'</p>'+
      '<strong class="big">'+(count?esc(m.name):t('Brak dopasowania','No match'))+'</strong>'+
      (count ? '<p class="ok">'+m.status+' · '+m.speed+'</p><p>'+roles[m.profile]+'. '+advice[f.task.value]+'</p>'+
        memory(h,m)+line(t('Pobranie','Download'),fmt(m.gb)+' GB · '+m.quant)+
        line(t('Pamięć kontekstu','Context cache'),fmt(m.kv)+' GiB')+command(m) :
        '<p>'+t('Skróć kontekst, zwiększ pamięć lub zwolnij miejsce. Sprawdź ograniczenia przy modelach.','Reduce context, add memory or free disk space. See the limits for each model below.')+'</p>')+
      '<p class="small">'+t('Szacunek pamięci i trybu pracy. Szybkość w tokenach na sekundę wymaga pomiaru na Twoim sprzęcie.','Estimated memory and execution mode. Tokens per second require a test on your hardware.')+'</p>';
    el('ctxCommand').textContent='/set parameter num_ctx '+f.context.value;
    const summary = (label,pc,items) => '<p><b>'+label+' · '+esc(describe(pc))+'</b><br>'+items.filter(i=>!i.problem).length+'/'+items.length+
      ' · '+(items[0].problem?t('Brak dopasowania','No match'):esc(items[0].name)+' · '+items[0].status)+'</p>';
    el('comparison').innerHTML = other ? '<h3>'+t('Porównanie sprzętu','Hardware comparison')+'</h3>'+
      summary('A',h,results)+summary('B',other.pc,other.results) : '';
  }
  function renderCards(results) {
    const shown = expanded ? results : results.slice(0,3);
    el('cards').innerHTML = shown.map(m=>{
      const url = catalog.source+m.tag;
      return '<article class="model"><strong class="'+(m.problem?'limit':'ok')+'">'+m.status+'</strong>'+
        '<h3>'+esc(m.name)+'</h3><p>'+roles[m.profile]+(m.problem?'':' · '+m.speed)+'</p>'+
        '<p>'+m.quant+' · '+fmt(m.gb)+' GB<br>'+t('Limit kontekstu','Context limit')+' '+fmt(m.context)+'</p>'+
        '<p>'+t('CPU lub Metal','CPU or Metal')+' ≥ '+fmt(m.need+4,1)+' GiB RAM<br>GPU ≥ '+fmt(m.need+1,1)+' GiB VRAM + 8 GiB RAM<br>'+
        t('Dysk','Disk')+' ≥ '+fmt(m.disk)+' GB</p>'+
        '<a href="'+url+'/blobs/'+m.blob+'" target="_blank" rel="noopener">'+t('Parametry Ollama','Ollama metadata')+' ↗</a>'+
        '<a href="'+url+'" target="_blank" rel="noopener">'+t('Karta modelu','Model page')+' ↗</a>'+command(m)+'</article>';
    }).join('');
    const button=el('more');
    button.hidden=results.length<=3;
    button.setAttribute('aria-expanded',String(expanded));
    button.textContent=expanded?t('Pokaż trzy modele','Show three models'):t('Pokaż wszystkie modele','Show all models')+' ('+results.length+')';
  }
  function costs() {
    const values={};
    for (const input of budget.querySelectorAll('input')) {
      const key=input.name;
      values[key]=readNumber(input,0,1000000,key==='requests'?0:key==='requestFee'?6:4);
    }
    const {requests,seconds,watts,kwh,requestFee,plan,maintenance,purchase}=values;
    const hours=requests*seconds/3600;
    let message='';
    if (Object.values(values).some(Number.isNaN)) message=t('Użyj liczb od 0 do 1 000 000. Zapytania muszą być całkowite. Do 6 miejsc po przecinku dla opłaty za zapytanie, do 4 dla pozostałych pól.',
      'Use numbers from 0 to 1,000,000. Enter whole requests, up to 6 decimals for their fee and 4 for other fields.');
    else if (hours>744) message=t('Ponad 744 h pracy w miesiącu. Sprawdź czas lub liczbę zapytań.','More than 744 hours per month. Check seconds and request count.');
    el('costError').textContent=message;
    if (message) { el('balance').replaceChildren(); return null; }
    const energy=hours*watts/1000;
    const local=energy*kwh+maintenance, cloud=plan+requests*requestFee;
    const delta=Number((cloud-local).toFixed(8));
    const max=Math.max(local,cloud);
    const months=delta>0 ? purchase/delta : null;
    const payback=!purchase?t('Bez zakupu','No purchase'):months===null?t('Brak zwrotu','No payback'):
      (months<.01?'< '+fmt(.01):fmt(months))+t(' mies.',' mo.');
    const heading=delta===0?t('Równe koszty','Equal costs'):delta>0?t('Taniej lokalnie','Local costs less'):t('Taniej w chmurze','Cloud costs less');
    const diff=Math.abs(delta)>0 && Math.abs(delta)<.005?'< '+money(.01):money(Math.abs(delta));
    el('balance').innerHTML='<h3>'+heading+'</h3><strong class="big">'+diff+t(' / mies.',' / month')+'</strong>'+
      '<p class="small">'+fmt(hours)+' h · '+fmt(energy)+' kWh'+t(' miesięcznie bez zakupu sprzętu',' per month before hardware purchase')+'</p>'+
      bar(t('Lokalnie / mies.','Local / month'),money(local),local,max,true)+bar(t('Chmura / mies.','Cloud / month'),money(cloud),cloud,max,false)+
      line(t('Lokalnie / rok','Local / year'),money(12*local))+line(t('Chmura / rok','Cloud / year'),money(12*cloud))+
      line(t('Pierwszy rok z zakupem','First year with hardware'),money(12*local+purchase))+
      line(t('Zwrot za sprzęt','Hardware payback'),payback);
    return {...values,energy,hours,local,cloud,delta,payback,heading,diff};
  }
  function download() {
    if (!report) return;
    const {h,items,other,c}=report;
    const page=document.createElement('canvas');
    page.width=1785;
    page.height=2526;
    const g=page.getContext('2d');
    g.scale(3,3);
    const ink='#192e30', red='#a52b23';
    function box(y,height,color) { g.fillStyle=color;g.fillRect(34,y,527,height); }
    function text(s,y,size=11,x=36,width=520,bold=false,color=ink) {
      g.fillStyle=color;
      g.font=(bold?'bold ':'')+size+'px Arial';
      g.fillText(String(s),x,y,width);
    }
    const section=(label,y)=>text(label,y,14,36,520,true,red);
    g.fillStyle='white';g.fillRect(0,0,595,842);
    box(28,4,red);
    text('3EN4ALL   /   '+t('LOKALNE AI','LOCAL AI'),53,11,36,320,true,red);
    text(new Date().toLocaleDateString(locale),53,11,475,82);
    text(t('Dobór modelu językowego','Language model selection'),88,25,36,520,true);
    text(f.task.selectedOptions[0].text+'   ·   '+fmt(+f.context.value)+t(' tokenów',' tokens'),111);
    text('A   '+h.os+' · '+(h.mode==='gpu'?h.cpu+' · ':'')+describe(h)+' · '+h.disk+' GB '+t('dysku','disk'),133);
    const m=items[0];
    text(m.problem?t('Brak dopasowania','No match'):m.name+'   /   '+m.status+'   /   '+m.speed,161,15,36,520,true);
    if (m.problem) {
      text(t('Sprawdź pamięć, kontekst i wolne miejsce.','Check memory, context and disk space.'),181);
    } else {
      text('1. Terminal   →   ollama run '+m.tag,181,10,36,250);
      text('2. Ollama   →   /set parameter num_ctx '+f.context.value,181,10,300,256);
    }
    if (other) {
      const alt=other.results[0];
      text('B   '+describe(other.pc)+'   →   '+(alt.problem?t('Brak dopasowania','No match'):alt.name+' · '+alt.status),201);
    }
    const columns=[44,193,253,320,387];
    const table=(values,y,bold=false)=>values.forEach((v,i)=>text(v,y,10,columns[i],(columns[i+1]||560)-columns[i]-6,bold));
    box(217,22,'#dbe8e4');
    table([t('Model','Model'),t('Plik GB','File GB'),'RAM¹','VRAM¹',t('Tryb / ograniczenie','Mode / limit')],232,true);
    items.slice(0,10).forEach((item,i)=>{
      const y=254+i*19;
      if (i%2===0) box(y-13,19,'#f1f5f4');
      table([item.name,fmt(item.gb),fmt(item.need+4,1),fmt(item.need+1,1),item.status],y);
    });
    text(t('¹ GiB dla CPU / Metal lub pełnego GPU (+ 8 GiB RAM). Szacunki z zapasem. Wszystkie modele Q4_K_M.',
      '¹ GiB for CPU / Metal or full GPU (+ 8 GiB RAM). Estimates include reserves. All models Q4_K_M.'),448,10);
    text(t('Jedna sesja, KV FP16. Potwierdź zgodność GPU i szybkość na swoim sprzęcie.',
      'One session, FP16 KV. Verify GPU support and speed on your hardware.'),465,10);
    section(t('Koszt pracy lokalnej i chmury','Local and cloud costs'),497);
    text(fmt(c.requests)+t(' zapytań/mies.',' requests/month')+' × '+fmt(c.seconds,4)+' s · '+fmt(c.hours)+' h · '+fmt(c.watts,4)+' W · '+fmt(c.energy)+' kWh · '+fmt(c.kwh,4)+' PLN/kWh',520);
    text(t('Obsługa','Upkeep')+' '+money(c.maintenance)+'   /   '+t('Chmura','Cloud')+' '+money(c.plan)+' + '+fmt(c.requestFee,6)+t(' PLN/zapytanie',' PLN/request'),540);
    text(t('Miesiąc','Month'),566,11,252,120,true);
    text(t('Rok','Year'),566,11,415,130,true);
    [c.local,c.cloud].forEach((v,i)=>{
      const y=591+i*25;
      const cheaper=i===0 ? c.delta>0 : c.delta<0;
      box(y-16,23,c.delta===0?'#f1f5f4':cheaper?'#ebf3ee':'#faf0ee');
      text(i?t('Chmura','Cloud'):t('Lokalnie','Local'),y,11,44,190,true);
      text(money(v),y,11,252,140);
      text(money(v*12),y,11,415,140);
    });
    text(c.heading+'   ·   '+c.diff+t(' / mies. bez zakupu',' / month before purchase'),651,13,36,520,true);
    const paybackLabel=c.purchase && c.delta>0 ? t('Zwrot ','Payback ') : '';
    text(t('Zakup sprzętu','Hardware purchase')+' '+money(c.purchase)+'   ·   '+paybackLabel+c.payback,674);
    text(t('Pierwszy rok z zakupem','Local first year including hardware')+'   '+money(12*c.local+c.purchase),695);
    text(t('Koszty wynikają z podanych założeń. Nie potwierdzają możliwości uruchomienia modelu.',
      'Costs reflect your inputs and do not establish that a model will run.'),720,10);
    box(746,1,'#aebfbb');
    text(t('Dane modeli','Model data')+' · ollama.com/library · '+catalog.checked,769,10);
    text('portfolio.3en4all.com/services/'+t('localAi.html','localAiEn.html'),789,11,36,520,true);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(a4Pdf(page));
    link.download=t('lokalneAi.pdf','localAi.pdf');
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  }

  function update() {
    const h=readHardware();
    const c=costs();
    report=null;
    if (h && catalog) {
      const items=rank(h);
      if (c && items[0].problem) {
        const warning=document.createElement('p');
        warning.className='limit';
        warning.textContent=t('To symulacja kosztów. Żaden model z bazy nie pasuje do tych ustawień.',
          'Cost simulation only. No model in the catalog fits the current settings.');
        el('balance').prepend(warning);
      }
      const pc=presets[f.compare.value];
      const other=pc ? {pc,results:rank(pc)} : null;
      renderPick(h,items,other);
      renderCards(items);
      if (c) report={h,items,other,c};
    } else {
      for (const id of ['pick','comparison','cards']) el(id).replaceChildren();
      el('more').hidden=true;
    }
    reports.forEach(btn=>btn.disabled=!report);
  }

  hardware.addEventListener('input',event=>{
    const key=event.target.name;
    if (key==='preset' && f.preset.value!=='custom') preset(+f.preset.value);
    else if (!['context','task','compare'].includes(key)) f.preset.value='custom';
    if (key==='mode' && f.mode.value==='shared') f.os.value='macOS';
    if (key==='os' && f.os.value!=='macOS' && f.mode.value==='shared') f.mode.value='cpu';
    update();
  });
  for (const form of [hardware,budget]) form.addEventListener('submit',e=>e.preventDefault());
  budget.addEventListener('input',update);
  el('reset').onclick=()=>{
    hardware.reset();budget.reset();preset(0);expanded=false;update();
  };
  el('more').onclick=()=>{ expanded=!expanded;renderCards(report?.items || rank(readHardware())); };
  el('main').addEventListener('click',async event=>{
    const button=event.target.closest('.copy');
    if (!button) return;
    const code=button.previousElementSibling;
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent=t('Skopiowano','Copied');
    } catch {
      getSelection().selectAllChildren(code);
      button.textContent=t('Skopiuj zaznaczenie','Copy selection');
    }
  });
  reports.forEach(btn=>btn.onclick=download);
  preset(0);
  update();
  fetch('localAiModels.json').then(response=>{
    if (!response.ok) throw Error(response.status);
    return response.json();
  }).then(data=>{
    if (!data.models?.length || !data.models.every(m=>/^[a-z0-9.:-]+$/.test(m.tag) &&
      /^[a-f0-9]+$/.test(m.blob) && roles[m.profile] && [m.gb,m.layers,m.kvHeads,m.headDim,m.context].every(n=>Number.isFinite(n)&&n>0)) ||
      data.source!=='https://ollama.com/library/') throw Error('catalog');
    catalog=data;
    el('catalog').textContent=t('Ollama · sprawdzono ','Ollama · checked ')+catalog.checked+
      t('. Rozmiary przybliżone. Modele oceniane osobno. Polecenie pobierze model przy pierwszym uruchomieniu.',
        '. Approximate sizes. Models are evaluated individually. The command downloads the model on first run.');
    update();
  }).catch(()=>{
    catalog=null;
    el('load').textContent=t('Nie udało się odczytać bazy modeli. Otwórz stronę przez HTTP lub HTTPS i odśwież.',
      'Could not load the model catalog. Open over HTTP or HTTPS and reload.');
    update();
  });
})();
