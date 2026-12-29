// The estimates use durations and counts only. No audio or source text is read.
window.createSpeechSelector=({el,t,fmt,money,esc,readNumber,readHardware,pl})=>{
  const setup=el('speechSetup'), costs=el('speechCosts');
  const buttons=[...el('aiMode').querySelectorAll('button')];
  const saved={}, catalogs={};
  let mode='llm', result, lastHardware;
  const isStt=()=>mode==='stt';
  const video=()=>mode==='video';
  const generating=()=>mode==='image'||video();
  const visual=()=>generating()||mode==='ocr'||mode==='vision';
  const ocr=()=>mode==='ocr';
  const suffix=()=>video()?'Video':generating()?'Image':visual()?(ocr()?'Ocr':'Vision'):isStt()?'Stt':'Tts';
  const title=()=>video()?t('Generowanie wideo','Video generation'):generating()?t('Generowanie obrazów','Image generation'):visual()?images.title(ocr()):isStt()?t('Transkrypcja','Transcription'):t('Synteza mowy','Speech synthesis');
  const audioLang=()=>el('audioLang').value;
  const unit=()=>video()?t('sekundę','second'):visual()?images.unit(ocr()):isStt()?t('minutę','minute'):t('1000 znaków','1,000 characters');
  const link=(url,label)=>'<a target="_blank" rel="noopener" href="'+esc(url)+'">'+esc(label)+' ↗</a>';
  const input=(key,label,value)=>'<label>'+label+'<input autocomplete="off" inputmode="decimal" id="sp'+key+'" value="'+esc(value)+'"></label>';
  const profileTools={el,t,fmt,esc,input,link};
  const generators={image:window.createImageProfile(profileTools),video:window.createVideoProfile(profileTools)};
  const images=window.createVisualProfile({el,t,fmt,esc,input,link});
  const row=([a,b])=>'<div class="line"><span>'+esc(a)+'</span><strong>'+esc(b)+'</strong></div>';
  const cost=n=>n>0 && n<.01?'< '+money(.01):money(n);
  const seconds=n=>n<.001?'< '+fmt(.001,3)+' s':n<60?fmt(n,3)+' s':n<3600?fmt(n/60)+' min':fmt(n/3600)+' h';
  const current=()=>catalogs[mode].models.find(m=>m.id===el('speechModel').value);
  const state=()=>saved[mode] ||= {language:pl?'pl':'en',width:ocr()?2480:1024,height:generating()?1024:ocr()?3508:768,steps:video()?50:4,variants:video()?2:3,lines:30,duration:video()?5:3,fps:16,amount:video()?10:generating()?100:visual()?1000:isStt()?60:9000,pace:900,price:1.2,
    watts:generating()?400:100,fee:video()?0.5:generating()?0.2:visual()?0.05:isStt()?0.03:0.08,plan:0,purchase:0,maintenance:0};
  function renderOptions() {
    const models=catalogs[mode].models.filter(m=>m.languages.includes(audioLang()));
    el('speechModel').replaceChildren(...models.map(m=>new Option(
      [m.name,m.bench.precision,m.device.toUpperCase()].filter(Boolean).join(' · '),m.id)));
    if(models.some(m=>m.id===state().model)) el('speechModel').value=state().model;
    state().model=el('speechModel').value;
  }
  function draw() {
    const a=state();
    setup.innerHTML='<h2>02 &nbsp; '+title()+'</h2><label>'+(generating()?t('Język promptu','Prompt language'):visual()?(ocr()?t('Język dokumentu','Document language'):t('Język pytania','Question language')):t('Język nagrania','Audio language'))+
      '<select id="audioLang"><option value="pl">Polski</option><option value="en">English</option></select></label>'+
      '<label>'+t('Model i tryb','Model and mode')+'<select id="speechModel"></select></label>'+
      (generating()?generators[mode].form(a):visual()?images.form(ocr(),a):'<div class="pair">'+input('amount',isStt()?t('Minuty nagrań / mies.','Audio minutes / month'):t('Znaki / mies.','Characters / month'),a.amount)+
      (isStt()?'':input('pace',t('Tempo (znaki/min)','Pace (characters/min)'),a.pace))+'</div>'+
      '<p class="small">'+(isStt()?t('Podaj łączny czas wszystkich nagrań.','Use the total duration of all recordings.'):
      t('Tempo jest przykładowe. Podziel liczbę znaków ze spacjami przez minuty gotowego nagrania.','Pace is illustrative. Divide characters including spaces by minutes of finished audio.'))+'</p>')+
      '<div id="speechRef" class="ref"></div><details id="measurement"><summary>'+t('Użyj własnego pomiaru','Use your own measurement')+'</summary>'+
      '<p class="small">'+(video()?t('Podaj liczbę prób i łączny czas obliczeń. Zmiana modelu, języka, sprzętu lub parametrów klipu usuwa pomiar.',
        'Enter total takes and total processing time. Changing model, language, hardware or clip settings clears the sample.'):generating()?t('Policz wszystkie obrazy w próbce, także odrzucone. Zmiana modelu, języka, wymiarów, kroków lub sprzętu usuwa pomiar.',
        'Count every generated image, including rejected variants. Changing model, language, dimensions, steps or hardware clears the sample.'):visual()?t('Wpisz liczbę stron lub obrazów oraz czas całej próbki. Zmiana profilu, wymiarów lub sprzętu usuwa pomiar.','Enter pages or images and total sample time. Profile, dimension or hardware changes clear the measurement.'):t('Wpisz oba czasy dla tego modelu lub pozostaw oba pola puste. Zmiana modelu, języka lub sprzętu usuwa pomiar.','Enter both times for this model or leave both blank. Changing model, language or hardware clears the measurement.'))+'</p>'+
      '<div class="pair">'+input('clip',video()?t('Klipy w próbce','Sample clips'):visual()?(ocr()?t('Strony w próbce','Sample pages'):t('Obrazy w próbce','Sample images')):isStt()?t('Nagranie wejściowe (s)','Input audio (s)'):t('Gotowe nagranie (s)','Output audio (s)'),'')+
      input('elapsed',t('Czas obliczeń (s)','Processing time (s)'),'')+'</div></details>'+
      '<p role="alert" id="speechError"></p><div class="sources" id="rights"></div>';
    el('audioLang').value=a.language;
    renderOptions();
    if(generating()) el('imageDefaults').onclick=()=>{generators[mode].defaults(a,current().bench);clearTrial();refresh(readHardware());};
    costs.innerHTML='<h2>03 &nbsp; '+t('Czas i koszty miesięczne','Monthly time and costs')+'</h2>'+
      '<div class="layout"><div class="box"><p class="small">'+t('Przykładowe ceny w PLN. Wpisz swoje stawki i średni pobór mocy całego komputera.','Example prices in PLN. Enter your own rates and average whole-system power draw.')+'</p>'+
      '<div class="pair">'+input('watts',t('Pobór mocy (W)','Power (W)'),a.watts)+input('price',t('Prąd (PLN/kWh)','Energy (PLN/kWh)'),a.price)+
      input('fee',t('Chmura (PLN za ','Cloud (PLN per ')+unit()+')',a.fee)+input('plan',t('Abonament / mies.','Subscription / month'),a.plan)+
      input('maintenance',t('Obsługa lokalna / mies.','Local upkeep / month'),a.maintenance)+input('purchase',t('Zakup sprzętu','Hardware purchase'),a.purchase)+'</div>'+
      '<p id="speechCostError" role="alert"></p></div><div class="box highlight" id="speechResult" aria-live="polite"></div></div>'+
      '<p class="small">'+(visual()?t('Koszt lokalny obejmuje energię i obsługę. Zwrot zakłada stałe użycie i ceny.','Local cost includes energy and upkeep. Payback assumes constant usage and prices.'):t('RTF to czas obliczeń podzielony przez czas nagrania. Wartość poniżej 1 oznacza pracę szybszą od czasu rzeczywistego. Koszt lokalny obejmuje energię i obsługę. Zwrot zakłada stałe użycie i ceny.','RTF is processing time divided by audio duration. Below 1 is faster than real time. Local cost includes energy and upkeep. Payback assumes constant usage and prices.'))+'</p>'+
      '<div class="actions"><button id="speechPdf" class="button" disabled>'+t('Pobierz raport PDF','Download PDF report')+'</button>'+
      '<a class="button secondary" href="'+t('quote','quoteEn')+'.html?service=automation">'+t('Zapytaj o wdrożenie','Discuss deployment')+'</a></div>';
    if(generating()) {
      const preview=document.createElement('button');
      preview.className='button secondary';
      preview.id='imagePreview';
      preview.textContent=t('Podgląd raportu','Preview report');
      preview.onclick=()=>renderReport(true);
      el('speechPdf').before(preview);
    }
    el('speechPdf').onclick=()=>renderReport(false);
    function renderReport(preview) {
      try { download(preview); }
      catch(error) {
        el('speechCostError').textContent=t('Nie udało się utworzyć PDF. ','Could not create PDF. ')+error.message;
      }
    };
    refresh(readHardware());
  }
  function clearTrial() {
    el('spclip').value=el('spelapsed').value='';
    el('measurement').open=false;
  }
  function changed(e) {
    if(e.target.id==='audioLang'){
      state().language=audioLang();renderOptions();clearTrial();
    } else if(e.target.id==='speechModel'){
      state().model=e.target.value;clearTrial();
      if(generating()) generators[mode].defaults(state(),current().bench);
    } else if(e.target.tagName==='INPUT' && !['spclip','spelapsed'].includes(e.target.id)){
      if(['spwidth','spheight','splines','spsteps','spduration','spfps'].includes(e.target.id)) clearTrial();
      state()[e.target.id.slice(2)]=e.target.value;
    }
    refresh(readHardware());
  }
  setup.addEventListener('input',changed);
  costs.addEventListener('input',changed);

  function assess(h,m) {
    const gpu=m.device==='cuda', b=m.bench;
    const issues=[];
    if(!h) return [t('Sprawdź sprzęt w sekcji 01.','Check hardware in section 01.')];
    if(gpu && (h.mode!=='gpu' || !/nvidia|geforce|\brtx\b|\bgtx\b/i.test(h.gpu) || h.os==='macOS'))
      issues.push(t('Ten profil wymaga NVIDIA CUDA. Wybierz Small na CPU.','This profile requires NVIDIA CUDA. Select Small on CPU.'));
    else if(gpu && h.vram*1024<b.memoryMB)
      issues.push(t('Za mało VRAM względem pomiaru. Wybierz Small lub większą kartę.','VRAM below measured usage. Choose Small or a larger GPU.'));
    if(h.ram < 4+(!gpu?(b.memoryMB || b.weightsMB || 0)/1024:0))
      issues.push(t('Sprawdź wolną pamięć. Przyjmujemy 4 GiB zapasu na system.','Check free memory. We reserve 4 GiB for the OS.'));
    if(m.gb && h.disk<m.gb) issues.push(t('Zwolnij miejsce na pliki modelu.','Free space for the model files.'));
    return issues;
  }
  function speechInfo(h,db,m,b) {
    const stt=isStt(), issues=assess(h,m);
    const ref=stt?b.seconds/b.audioSeconds:(b.rtf ?? 1/b.realtime);
    const same=h && (m.device==='cuda'?h.gpu===b.reference && h.vram===8:h.cpu===b.reference);
    const hardwareNote=b.reference==='Desktop CPU'?t('CPU niepodany','CPU unspecified'):
      same?t('Ten sam typ sprzętu','Same hardware type'):t('Inny sprzęt','Different hardware');
    const source=b.reference+' · '+b.run.replace('threads',t('wątków','threads'))+' · '+hardwareNote;
    const memory=b.memoryMB?fmt(b.memoryMB)+' MB '+(m.device==='cuda'?'VRAM':'RAM'):
      b.weightsMB?fmt(b.weightsMB)+t(' MB samych wag',' MB weights only'):t('Brak pomiaru RAM','No RAM measurement');
    const note=stt?t('Test SYSTRAN na 13 min nagrania. Język testu niepodany. Sprawdź jakość na swojej próbce.','SYSTRAN tested 13 min of audio. Language unspecified. Check quality on your sample.'):
      audioLang()==='pl'?t('Test autora na 12 polskich zdaniach. Model CPU niepodany. INT8 wymaga quantize=True.','Author test on 12 Polish sentences. CPU unspecified. INT8 requires quantize=True.'):
      t('Kyutai podaje około 6× na dwóch rdzeniach CPU.','Kyutai reports about 6× on two CPU cores.');
    const caution=t('To punkt odniesienia. Zostaw zapas na środowisko i sprawdź czas na swoim sprzęcie.','Reference only. Allow room for dependencies and measure on your own hardware.');
    el('speechRef').innerHTML='<b>'+link(b.url,t('Pomiar źródłowy','Published test'))+' · RTF '+fmt(ref,4)+'</b>'+
      '<p>'+esc(source)+'</p><p>'+memory+(m.gb?' · '+fmt(m.gb,3)+t(' GB plików',' GB files'):'')+'</p>'+
      '<p class="small">'+note+' '+caution+'</p><p class="limit">'+esc(issues.join(' '))+'</p>';
    const terms=stt?t('Użycie komercyjne dozwolone. Przy dystrybucji zachowaj informacje o prawach autorskich i licencję MIT. Sprawdź uprawnienia do nagrania.','Commercial use permitted. Retain copyright and MIT notices when distributing. Confirm your rights to the recording.'):
      t('Użycie komercyjne dozwolone na warunkach CC BY 4.0. Przy udostępnianiu modelu podaj autorów, źródło, licencję i zmiany. Używaj głosu za zgodą i sprawdź prawa do tekstu.','Commercial use permitted under CC BY 4.0. When sharing the model, credit authors, source, licence and changes. Obtain voice consent and check rights to the text.');
    el('rights').innerHTML='<b>'+t('Użycie komercyjne','Commercial use')+'</b><p class="small">'+
      link(db.engineUrl,db.engine+' · '+db.engineLicense)+' · '+link(m.url,(m.author || 'SYSTRAN')+' · '+t('wagi','weights'))+' · '+link(db.terms,db.license)+'</p><p class="small">'+terms+'</p>';
    return {issues,source,terms,ref};
  }
  function refresh(h) {
    if(mode==='llm' || !catalogs[mode] || !el('speechModel')) return;
    const key=JSON.stringify(h && [h.cpu,h.gpu,h.mode,h.ram,h.vram,h.os,h.disk]);
    if(key!==lastHardware) clearTrial();
    lastHardware=key;
    el('imageSave')?.remove();
    el('imageSheet')?.remove();
    if(generating()) el('imagePreview').disabled=true;
    result=null;
    el('speechPdf').disabled=true;
    el('speechResult').replaceChildren();
    const db=catalogs[mode], m=current(), b=m.bench;
    const read=(id,min=0,max=1e7,d=6)=>readNumber(el('sp'+id),min,max,d);
    const stt=isStt();
    const audio=visual()?null:speechInfo(h,db,m,b);
    const audioAmount=visual()?0:read('amount',stt ? .01 : 1,stt?44640:1e8,stt?2:0);
    const pace=visual()||stt?1:read('pace',1,10000,0);
    const trial=!!(el('spclip').value.trim() || el('spelapsed').value.trim());
    if(!trial) for(const id of ['spclip','spelapsed']) el(id).removeAttribute('aria-invalid');
    const clip=trial?(visual()?read('clip',1,1e7,0):read('clip',.001)):1,elapsed=trial?read('elapsed',.001):1;
    const profile=generating()?generators[mode].estimate(db,m,h,audioLang(),read,trial,clip,elapsed):visual()?images.estimate(ocr(),db,m,h,audioLang(),read,trial,clip,elapsed):null;
    const {issues,source,terms}=profile||audio;
    const rtf=trial?elapsed/clip:audio?.ref, minutes=audioAmount/pace;
    const hours=profile?.hours??minutes*rtf/60, amount=profile?.amount??audioAmount;
    const watts=read('watts',1,100000),price=read('price'),fee=read('fee'),plan=read('plan');
    const purchase=read('purchase'),maintenance=read('maintenance');
    const invalid=[watts,price,fee,plan,purchase,maintenance].some(Number.isNaN);
    el('speechCostError').textContent=invalid?t('Sprawdź kwoty i pobór mocy. Wpisz liczby nieujemne i moc powyżej zera.','Check costs and power. Use non-negative amounts and positive power.'):'';
    const error=profile?.error||(!Number.isFinite(clip+elapsed)?t('Podaj oba czasy próbki w sekundach lub wyczyść oba pola.','Enter both sample times in seconds or clear both fields.'):
      !Number.isFinite(hours)?(stt?t('Podaj od 0,01 do 44 640 minut.','Enter 0.01 to 44,640 minutes.'):
      t('Wpisz całkowitą liczbę znaków i tempo od 1 do 10 000 znaków/min.','Enter whole characters and a pace from 1 to 10,000 characters/min.')):
      hours>744?t('Ponad 744 h obliczeń miesięcznie. Zmniejsz obciążenie lub sprawdź pomiar.','Over 744 processing hours per month. Reduce workload or check the measurement.'):'');
    el('speechError').textContent=error;
    if(invalid || error || !h) return;
    const kwh=hours*watts/1000, local=kwh*price+maintenance, cloud=plan+fee*(visual()||stt?amount:amount/1000);
    const delta=Number((cloud-local).toFixed(8));
    const payback=!purchase?t('Bez zakupu','No purchase'):delta<=0?t('Brak zwrotu','No payback'):
      (purchase/delta<.01?'< '+fmt(.01):fmt(purchase/delta))+t(' mies.',' mo.');
    const rate=profile?.rate||'RTF '+fmt(rtf,5);
    const heading=profile?profile.heading:trial?t('Własny pomiar','Your measurement'):t('Scenariusz referencyjny','Reference scenario');
    const rows=[
      profile?.speed||[t('Długość nagrania','Audio duration'),seconds(minutes*60)],
      [t('Czas obliczeń','Processing time'),seconds(hours*3600)],
      [t('Energia','Energy'),fmt(kwh,6)+' kWh'],
      [t('Lokalnie / mies.','Local / month'),cost(local)],
      [t('Chmura / mies.','Cloud / month'),cost(cloud)],
      [delta===0?t('Równe koszty','Equal costs'):delta>0?t('Taniej lokalnie','Local costs less'):t('Taniej w chmurze','Cloud costs less'),
       cost(Math.abs(delta))],
      [t('Zwrot za sprzęt','Hardware payback'),payback]
    ];
    const warning=profile?profile.warning:issues.length?t('Wyłącznie symulacja. Sprawdź ograniczenia sprzętu.','Simulation only. Check hardware limits.'):
      t('Szacunek bez ładowania modelu. Zweryfikuj pamięć i zgodność środowiska.','Estimate excludes model loading. Verify memory and runtime compatibility.');
    el('speechResult').innerHTML='<b class="kicker">'+heading+' · '+rate+'</b><strong class="big">'+
      seconds(hours*3600)+'</strong><p>'+t('Obliczenia w miesiącu','Monthly processing time')+'</p>'+
      rows.filter((_,i)=>i!==1).map(row).join('')+
      (generating()?row([video()?t('Lokalnie / gotowy klip','Local / final clip'):t('Lokalnie / gotową grafikę','Local / final image'),cost(local/profile.count)])+
      row([video()?t('Chmura / gotowy klip','Cloud / final clip'):t('Chmura / gotową grafikę','Cloud / final image'),cost(cloud/profile.count)])+ '<p class="small">'+esc(profile.workload)+'</p>':'')+'<p class="small">'+warning+'</p>';
    result={local,cloud,profile,rate,heading,rows,source,warning,terms,db,m,b,rtf,h,issues,trial,clip,elapsed,amount,pace,watts,price,fee,plan,purchase,maintenance};
    el('speechPdf').disabled=false;
    if(generating()) el('imagePreview').disabled=false;
  }
  function download(preview) {
    if(!result) return;
    const {local,cloud,profile,rate,heading,rows,source,warning,terms,db,m,b,rtf,h,issues,trial,clip,elapsed,amount,pace,watts,price,fee,plan,purchase,maintenance}=result;
    const page=document.createElement('canvas');
    page.width=1785;page.height=2526;
    const g=page.getContext('2d');
    g.scale(3,3);
    const red='#a52b23',ink='#192e30';
    const box=(y,height,color)=>{g.fillStyle=color;g.fillRect(36,y,523,height);};
    const text=(s,y,size=11,bold=false,x=38,w=517,color=ink)=>{
      g.fillStyle=color;g.font=(bold?'bold ':'')+size+'px Arial';g.fillText(s,x,y,w);
    };
    function lines(s,y) {
      g.font='10px Arial';
      let part='';
      for(const word of s.split(/\s+/)) {
        if(g.measureText(part+' '+word).width>510){text(part,y,10);part='';y+=14;}
        part+=(part?' ':'')+word;
      }
      text(part,y,10);
    }
    g.fillStyle='white';g.fillRect(0,0,595,842);
    box(28,4,red);
    text('3EN4ALL   /   '+mode.toUpperCase()+'     ·     '+new Date().toLocaleDateString(pl?'pl-PL':'en-GB'),54,11,true,38,510,red);
    text(title()+'   /   '+audioLang().toUpperCase(),94,25,true);
    text(m.name+' · '+m.device.toUpperCase()+' '+(b.precision||''),121,15,true);
    text([h.os,h.cpu,h.ram+' GiB RAM',h.mode==='gpu'?h.gpu+' '+h.vram+' GiB VRAM':'',h.disk+' GB'].filter(Boolean).join(' · '),145);
    text(heading+'   ·   '+rate,181,14,true,38,510,red);
    text(profile?source:trial?fmt(elapsed,6)+' s / '+fmt(clip,6)+' s':source,202);
    text(profile?profile.workload:isStt()?fmt(amount)+' min':fmt(amount)+t(' znaków',' characters')+' · '+fmt(pace)+t(' znaków/min',' characters/min'),223);
    rows.forEach(([a,b],i)=>{
      const y=257+31*i;
      box(y-17,28,i%2?'#f4f7f6':'#e5efeb');
      text(a,y,11,i===1 || i===5,45,280);text(b,y,12,true,333,215);
    });
    text(t('Założenia miesięczne','Monthly assumptions'),487,14,true,38,510,red);
    text(fmt(watts,6)+' W · '+fmt(price,6)+' PLN/kWh · '+t('obsługa ','upkeep ')+cost(maintenance)+' · '+t('zakup ','purchase ')+cost(purchase),510);
    text(t('Chmura ','Cloud ')+cost(plan)+' + '+fmt(fee,6)+' PLN / '+unit(),530);
    lines(warning+' '+issues.join(' '),552);
    text(t('Licencje i źródła','Licences and sources'),613,14,true,38,510,red);
    text(profile?(profile.license||db.license)+' · '+(ocr()?'PaddleOCR Det + Latin Rec':m.name):db.engine+' · '+db.engineLicense+'   /   '+(m.author || 'SYSTRAN')+' · '+db.license,637,11,true);
    lines(terms,659);
    if(generating()) {
      lines(profile.prompt,586);
      text((video()?t('Za gotowy klip','Per final clip'):t('Za gotową grafikę','Per final image'))+' · '+t('lokalnie ','local ')+cost(local/profile.count)+' · '+t('chmura ','cloud ')+cost(cloud/profile.count),704,10);
      if(m.encoderTerms) text(m.encoderTerms,740,10);
    } else if(profile) lines(ocr()?db.detector:t('Test wyboru, tabela 2. Czas zależy od sprzętu i długości odpowiedzi.','Multiple-choice test, table 2. Time depends on hardware and answer length.'),704);
    text(m.url,722,10);if(b.url!==m.url) text(b.url,740,10);text(db.terms,758,10);
    box(778,1,'#b5c6c1');
    text('portfolio.3en4all.com/services/'+(pl?'localAi.html':'localAiEn.html'),804,11,true);
    if(preview) {
      el('imageSheet')?.remove();
      page.id='imageSheet';
      page.setAttribute('aria-label',title()+' · '+m.name);
      costs.append(page);
      page.scrollIntoView({block:'start'});
      return;
    }
    const a=document.createElement('a');
    a.href=URL.createObjectURL(a4Pdf(page));
    a.download=(visual()?'localAi':'localAiSpeech')+suffix()+(pl?'Pl':'En')+'.pdf';
    if(generating()) {
      el('imageSave')?.remove();
      a.id='imageSave';
      a.textContent=t('Zapisz ponownie PDF','Save PDF again');
      el('speechPdf').after(a);
    }
    a.click();
    setTimeout(()=>{a.remove();URL.revokeObjectURL(a.href);},60000);
  }
  async function activate(next) {
    if(next===mode) return;
    mode=next;
    const active=mode!=='llm';
    el('main').classList.toggle('audio',active);
    for(const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.mode===mode));
    setup.hidden=costs.hidden=!active;
    setup.replaceChildren();costs.replaceChildren();result=null;
    if(!active) return;
    setup.textContent=t('Wczytywanie danych…','Loading data…');
    try {
      if(!catalogs[next]){
        const [db,tests]=await Promise.all(['Models','Benchmarks'].map(async part=>{
          const response=await fetch('localAi'+suffix()+part+'.json');
          if(!response.ok) throw Error();
          return response.json();
        }));
        const isImage=next==='ocr'||next==='vision'||!!generators[next];
        const safe=url=>/^https:\/\/(github\.com|huggingface\.co|creativecommons\.org|opensource\.org|www\.apache\.org|arxiv\.org|www\.paddleocr\.ai|paddlepaddle\.github\.io|modelsthatrun\.dev|openmdw\.ai)\//.test(url);
        if((!isImage&&!safe(db.engineUrl))||!safe(db.terms)||!['pl','en'].every(lang=>db.models.some(m=>m.languages.includes(lang)))) throw Error();
        for(const m of db.models) {
          m.bench=tests.find(b=>b.id===m.id);
          const b=m.bench;
          if(!b || !safe(m.url) || !safe(b.url) || !(generators[next]?generators[next].validate(m,b,safe):isImage?images.validate(next==='ocr',db,m,b,safe):next==='stt'?b.seconds>0 && b.audioSeconds>0:b.rtf>0 || b.realtime>0)) throw Error();
        }
        catalogs[next]=db;
      }
      if(mode===next) draw();
    } catch {
      if(mode===next) setup.textContent=t('Błąd danych modelu. Odśwież stronę przez HTTP lub HTTPS.','Model data unavailable. Reload over HTTP or HTTPS.');
    }
  }
  for(const button of buttons) button.onclick=()=>activate(button.dataset.mode);
  return {refresh,reset(){delete saved[mode];if(catalogs[mode]) draw();}};
};
