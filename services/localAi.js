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
  const speech=window.createSpeechSelector?.({el,t,fmt,money,esc,readNumber,readHardware,pl});
  let presets=[],benchmarks,limits;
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
  function setupHardware() {
    presets.forEach((p,i) => f.preset.add(new Option(describe(p),i)));
    f.preset.add(new Option(t('Własna konfiguracja','Custom configuration'),'custom'));
    f.compare.add(new Option(t('Bez porównania','No comparison'),''));
    presets.forEach((p,i) => f.compare.add(new Option(describe(p),i)));
    preset(0);
  }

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
      const disk = Math.round((m.gb+limits.diskReserveGB)*10)/10;
      const fast = h.mode==='gpu' && h.vram>=need+limits.displayReserveGiB && h.ram>=limits.gpuHostGiB;
      const inRam = h.ram>=need+limits.systemReserveGiB;
      const problem = tokens>m.context ? t('Za długi kontekst','Context too long') :
        h.disk<disk ? t('Za mało miejsca na dysku','Insufficient disk space') :
        !fast && !inRam ? t('Za mało pamięci','Insufficient memory') : '';
      const mode = fast ? 'GPU' : h.mode==='shared' ? 'Metal' : 'CPU';
      const status = problem || (mode==='CPU' && h.mode==='gpu' ? t('Tylko w RAM · CPU','RAM fallback · CPU') : mode);
      const load = need / (fast ? Math.max(1,h.vram-limits.displayReserveGiB) : Math.max(1,h.ram-limits.systemReserveGiB));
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
    const ram = m.mode==='GPU' ? limits.gpuHostGiB : m.need+limits.systemReserveGiB;
    const gauge = (label,n,max) => bar(label,fmt(n,1)+' / '+fmt(max)+' GiB',n,max,n<=max);
    return gauge(h.mode==='shared'?t('Wspólna pamięć','Unified memory'):'RAM',ram,h.ram)+
      (h.mode==='gpu' ? gauge(t('VRAM dla pełnego GPU','VRAM for full GPU'),m.need+limits.displayReserveGiB,h.vram) : '');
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
        '<p>'+t('CPU lub Metal','CPU or Metal')+' ≥ '+fmt(m.need+limits.systemReserveGiB,1)+' GiB RAM<br>GPU ≥ '+fmt(m.need+limits.displayReserveGiB,1)+' GiB VRAM + 8 GiB RAM<br>'+
        t('Dysk','Disk')+' ≥ '+fmt(m.disk)+' GB</p>'+
        '<a href="'+url+'/blobs/'+m.blob+'" target="_blank" rel="noopener">'+t('Parametry Ollama','Ollama metadata')+' ↗</a>'+
        '<a href="'+url+'" target="_blank" rel="noopener">'+t('Karta modelu','Model page')+' ↗</a>'+command(m)+'</article>';
    }).join('');
    const button=el('more');
    button.hidden=results.length<=3;
    button.setAttribute('aria-expanded',String(expanded));
    button.textContent=expanded?t('Pokaż trzy modele','Show three models'):t('Pokaż wszystkie modele','Show all models')+' ('+results.length+')';
  }
  const samples=new Map();
  let selected, target, analysis;
  const missing=t('Brak danych','No data');
  const modelOptions=(items,value,optional=false)=>
    (optional?'<option value="">'+t('Bez modelu','None')+'</option>':'')+
    items.map(m=>'<option value="'+m.tag+'"'+(m.tag===value?' selected':'')+'>'+esc(m.name)+'</option>').join('');
  const rigFor=h=>h.mode==='gpu' && benchmarks.decode.find(r=>r.gpu===h.gpu && r.vram===h.vram);
  const reference=(rig,m)=>rig && !m.problem && m.mode==='GPU' && m.quant==='Q4_K_M' ? rig.rates[m.tag] : null;
  const rateText=n=>n ? fmt(n,2)+' tok/s' : missing;
  const seconds=n=>n ? fmt(+el('length').value/n,2)+' s' : '—';
  function upgradeFor(h,m,other) {
    const next=(sizes,n)=>sizes.find(x=>x>=n) || Math.ceil(n);
    const ram=next(limits.ramGiB,m.need+limits.systemReserveGiB);
    const vram=next(limits.vramGiB,m.need+limits.displayReserveGiB);
    if (+f.context.value>m.context) return t('Skróć kontekst do ','Reduce context to ')+fmt(m.context)+t(' tokenów. Zakup pamięci nie zmieni limitu modelu.',' tokens. Extra memory cannot change the model limit.');
    const notes=[];
    if(h.disk<m.disk) notes.push(t('Zwolnij ','Free up ')+fmt(m.disk-h.disk,1)+t(' GB na dysku.',' GB of disk space.'));
    const gpu=h.mode==='gpu';
    const inRam=h.ram>=m.need+limits.systemReserveGiB;
    const full=gpu && h.vram>=m.need+limits.displayReserveGiB && h.ram>=limits.gpuHostGiB;
    if(!inRam && !full) notes.push((h.mode==='shared'?t('Wybierz komputer z pamięcią współdzieloną ','Choose a system with unified memory of '):t('Dla CPU rozważ łącznie ','For CPU use consider a total of '))+ram+' GiB RAM.');
    if(inRam && gpu && !full) notes.push(t('Model mieści się w RAM. Najpierw przetestuj CPU.','The model fits in RAM. Test CPU execution first.'));
    if(gpu && !full) {
      const needs=[];
      if(h.vram<m.need+limits.displayReserveGiB) needs.push(vram+' GiB VRAM');
      if(h.ram<limits.gpuHostGiB) needs.push(limits.gpuHostGiB+' GiB RAM');
      notes.push(t('Dla pełnego GPU rozważ ','For full GPU execution consider ')+needs.join(' + ')+'.');
    }
    if(!notes.length) notes.push(t('Pamięć i dysk wystarczą według szacunku. Przed zakupem zmierz szybkość na tym komputerze.','Memory and storage fit the estimate. Measure speed on this computer before buying.'));
    if(other) {
      const b=other.results.find(x=>x.tag===m.tag);
      const a=rigFor(h), nextRig=rigFor(other.pc);
      const aRate=reference(a,m), bRate=reference(nextRig,b);
      const comparable=aRate && bRate && a.context && a.context===nextRig.context && a.build===nextRig.build;
      notes.push('B · '+b.status+' · '+rateText(bRate)+(comparable ? t(' · zmiana szybkości względem A ',' · speed change vs A ')+fmt((bRate/aRate-1)*100,1)+'%':''));
    }
    return notes.join('\n');
  }

  function renderLab(h,items,other) {
    el('lab').hidden=false;
    const rig=rigFor(h), q=benchmarks.quality, metric=q.metrics[f.task.value];
    for(const m of items) {
      const score=q.scores[m.tag]?.[metric];
      m.score=metric==='RULER'?score?.[f.context.value]:score;
      m.ref=reference(rig,m);
      m.localRate=!m.problem && samples.get(m.tag);
      m.rate=m.localRate || m.ref;
    }
    const fit=items.filter(m=>!m.problem);
    const fastest=fit.filter(m=>samples.size ? m.localRate : m.rate).sort((a,b)=>b.rate-a.rate)[0];
    const best=fit.filter(m=>m.score!=null).sort((a,b)=>b.score-a.score)[0];
    const leaders=[[t('Najszybszy w pomiarach','Fastest measured'),fastest],[t('Zrównoważony','Balanced'),fit[0]],[t('Najwyższy wynik','Highest score')+' · '+metric,best]];
    el('leaders').innerHTML=leaders.map(([label,m])=>'<div>'+label+'<strong>'+esc(m?.name || missing)+'</strong></div>').join('');
    const defaults=[...new Set([fastest,fit[0],best,...items].filter(Boolean))].slice(0,3);
    const chosen=selected || defaults.map(m=>m.tag);
    const models=chosen.map(tag=>items.find(m=>m.tag===tag));
    el('benchGrid').innerHTML=models.map((m,i)=>{
      const options=items.filter(x=>x===m || !chosen.includes(x.tag));
      return '<article class="model"><label>'+t('Model ','Model ')+(i+1)+'<select data-slot="'+i+'">'+modelOptions(options,m?.tag,i===2)+'</select></label>'+
        (m?'<strong class="rate">'+rateText(m.rate)+'</strong><p>'+esc(m.status)+' · '+(m.localRate?t('Własny pomiar','Your measurement'):m.ref?'FitMyLLM':t('Bez pomiaru','Unmeasured'))+'</p>'+
        line(el('length').value+' '+t('tokenów','tokens'),seconds(m.rate))+
        line(metric,m.score==null?'—':fmt(m.score)+'%')+
        line(t('Dysk','Disk'),fmt(m.disk)+' GB')+
        line('CPU / Metal',fmt(m.need+limits.systemReserveGiB,1)+' GiB RAM')+
        line('GPU',fmt(m.need+limits.displayReserveGiB,1)+' GiB VRAM'):'')+'</article>';
    }).join('');
    const link=(url,label)=>'<a target="_blank" rel="noopener" href="'+esc(url)+'">'+esc(label)+' ↗</a>';
    const sources=[rig,other && rigFor(other.pc)].filter(Boolean);
    el('sources').innerHTML=(sources.length?[...new Set(sources)].map(r=>link(r.url,'FitMyLLM · '+r.gpu)+' · '+r.date+' · llama.cpp '+r.build+' · '+t('kontekst ','context ')+(r.context || t('niepodany','unspecified'))).join('<br>')+
      t('. Jeden strumień, Q4_K_M. Wynik referencyjny może się różnić w Ollama i przy innym kontekście.','. Single stream, Q4_K_M. Results may vary in Ollama and with context length.'):
      t('Brak pomiarów referencyjnych dla tego sprzętu.','No reference measurements for this hardware.'))+
      '<br>'+link(q.url,'Qwen3 · '+q.tables.join(', '))+' · '+t('Tryb bez rozumowania. IFEval mierzy wykonywanie instrukcji, RULER pracę z kontekstem, LiveCodeBench kod. To wskaźniki pomocnicze. Nie oceniają bezpośrednio polszczyzny, faktur ani wersji Q4.','Non-thinking mode. IFEval tests instructions, RULER context handling and LiveCodeBench coding. These proxies do not directly evaluate Polish, invoices or Q4 builds.')+
      '<br>'+t('Porównujemy tylko pasujące modele z wynikami. Po imporcie ranking szybkości obejmuje tylko własne pomiary. Wariant zrównoważony stosuje reguły z sekcji 01.','Only fitting models with results compete for speed and score. After import, speed ranking uses only your measurements. Balanced uses the rules in section 01.');
    const m=items.find(x=>x.tag===target) || items[0];
    el('target').innerHTML=modelOptions(items,m.tag);
    const upgrade=upgradeFor(h,m,other);
    el('upgrade').textContent=upgrade;
    el('steps').innerHTML=m.problem?esc(m.problem):'<ol><li><a href="https://ollama.com/download">'+t('Zainstaluj Ollama','Install Ollama')+'</a> · '+esc(h.os)+'</li><li>'+t('Uruchom w terminalu','Run in a terminal')+command(m)+'</li><li>'+t('W sesji ustaw kontekst','In the session, set context')+' <code>/set parameter num_ctx '+f.context.value+'</code></li><li>'+t('Wyślij pytanie i sprawdź w drugim terminalu','Send a prompt and check in a second terminal')+' <code>ollama ps</code>.</li></ol>';
    analysis={models:models.filter(Boolean),metric,m,upgrade,chosen};
  }

  function clearMeasurements() {
    samples.clear();
    el('sample').value='';
    el('sampleStatus').textContent='';
  }
  el('benchGrid').onchange=e=>{
    const i=+e.target.dataset.slot;
    selected=analysis.chosen.slice();
    selected[i]=e.target.value;
    update();
    el('benchGrid').querySelectorAll('select')[i].focus();
  };
  el('length').onchange=update;
  el('target').onchange=e=>{target=e.target.value;update();};
  el('suggest').onclick=()=>{selected=target=null;update();};
  el('clearSample').onclick=()=>{clearMeasurements();update();};
  el('importSample').onclick=()=>{
    try {
      const {model,eval_count:count,eval_duration:ns}=JSON.parse(el('sample').value);
      if(!rank(readHardware()).some(m=>m.tag===model && !m.problem) || ![count,ns].every(x=>Number.isSafeInteger(x)&&x>0) ||
         count>+f.context.value || count*1e9/ns>100000 || count*1e9/ns<.01) throw Error();
      const rate=count*1e9/ns;
      selected=null;
      samples.set(model,rate);
      el('sampleStatus').textContent=model+' · '+rateText(rate);
      el('sample').value='';
      update();
    } catch {
      el('sampleStatus').textContent=t('Sprawdź JSON, dopasowanie i tag modelu, liczbę tokenów i czas w ns.','Check JSON, model fit and tag, token count and duration in ns.');
    }
  };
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
      table([item.name,fmt(item.gb),fmt(item.need+limits.systemReserveGiB,1),fmt(item.need+limits.displayReserveGiB,1),item.status],y);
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
    const {models,metric,m:goal,upgrade}=analysis;
    const names=models.map(x=>x.name+' '+(x.localRate?'*':'')+(x.rate?fmt(x.rate,1):'—')+' / '+(x.score==null?'—':fmt(x.score)+'%'));
    text('tok/s / '+metric+'   ·   '+names.join('   |   '),742,10);
    const adviceLines=[goal.name+'   ·'];
    g.font='9px Arial';
    for (const word of upgrade.split(/\s+/)) {
      const i=adviceLines.length-1, full=adviceLines[i]+' '+word;
      if(g.measureText(full).width>510) adviceLines.push(word);
      else adviceLines[i]=full;
    }
    text(adviceLines[0],755,9);
    text(adviceLines.slice(1).join(' '),767,9);
    text(t('Szybkość','Speed')+' · FitMyLLM Q4_K_M   /   * Ollama   ·   '+metric+' · Qwen3 (arXiv 2505.09388)',778,9);
    box(788,1,'#aebfbb');
    text(t('Dane modeli','Model data')+' · ollama.com/library · '+catalog.checked,805,10);
    text('portfolio.3en4all.com/services/'+t('localAi.html','localAiEn.html'),823,11,36,520,true);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(a4Pdf(page));
    link.download=t('lokalneAi.pdf','localAi.pdf');
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  }

  function update() {
    const h=readHardware();
    speech?.refresh(h);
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
      renderLab(h,items,other);
      if (c) report={h,items,other,c};
    } else {
      el('lab').hidden=true;
      for (const id of ['pick','comparison','cards']) el(id).replaceChildren();
      el('more').hidden=true;
    }
    reports.forEach(btn=>btn.disabled=!report);
  }

  hardware.addEventListener('input',event=>{
    const key=event.target.name;
    if(!['task','compare'].includes(key)) clearMeasurements();
    if (key==='preset' && f.preset.value!=='custom') preset(+f.preset.value);
    else if (!['context','task','compare'].includes(key)) f.preset.value='custom';
    if (key==='mode' && f.mode.value==='shared') f.os.value='macOS';
    if (key==='os' && f.os.value!=='macOS' && f.mode.value==='shared') f.mode.value='cpu';
    update();
  });
  for (const form of [hardware,budget]) form.addEventListener('submit',e=>e.preventDefault());
  budget.addEventListener('input',update);
  el('reset').onclick=()=>{
    clearMeasurements();selected=target=null;el('length').value='256';
    hardware.reset();budget.reset();preset(0);expanded=false;speech?.reset();update();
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
  hardware.inert=true;
  el('reset').disabled=true;
  reports.forEach(btn=>btn.disabled=true);
  Promise.all(['Models','Hardware','Benchmarks','Upgrades'].map(async name=>{
    const response=await fetch('localAi'+name+'.json');
    if (!response.ok) throw Error(response.status);
    return response.json();
  })).then(([data,pcs,tests,rules])=>{
    if(!pcs.length || !tests.decode.length || !tests.quality.scores || !rules.ramGiB.length || !rules.vramGiB.length) throw Error('data');
    presets=pcs;benchmarks=tests;limits=rules;
    if (!data.models?.length || !data.models.every(m=>/^[a-z0-9.:-]+$/.test(m.tag) &&
      /^[a-f0-9]+$/.test(m.blob) && roles[m.profile] && [m.gb,m.layers,m.kvHeads,m.headDim,m.context].every(n=>Number.isFinite(n)&&n>0)) ||
      data.source!=='https://ollama.com/library/') throw Error('catalog');
    catalog=data;
    setupHardware();
    hardware.inert=false;
    el('reset').disabled=false;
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
