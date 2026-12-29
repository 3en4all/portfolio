// Per-image generation estimates. Never extrapolate time from pixels or step count.
window.createImageProfile=({el,t,fmt,esc,input,link})=>{
  const settings=['width','height','steps'];
  const dimensions=(w,h,s)=>w+' × '+h+' px · '+t('kroki ','steps ')+s;
  function form(a) {
    return '<div class="pair">'+input('amount',t('Gotowe grafiki / mies.','Final images / month'),a.amount)+
      input('variants',t('Warianty na grafikę','Variants per final image'),a.variants)+'</div>'+
      '<p class="small">'+t('Wlicz wszystkie próby, także odrzucone. Kalkulator nie generuje obrazów ani nie wysyła promptów.',
        'Include discarded attempts. This calculator does not generate images or send prompts.')+'</p>'+
      '<div class="pair">'+input('width',t('Szerokość (px)','Width (px)'),a.width)+
      input('height',t('Wysokość (px)','Height (px)'),a.height)+
      input('steps',t('Kroki generowania','Inference steps'),a.steps)+'</div>'+
      '<button class="button secondary" type="button" id="imageDefaults">'+t('Przywróć ustawienia modelu','Restore model settings')+'</button>';
  }
  function defaults(a,b) {
    for(const key of settings) el('sp'+key).value=a[key]=b[key];
  }
  function validate(m,b,safe) {
    const positive=n=>Number.isFinite(n)&&n>0;
    return settings.every(k=>Number.isInteger(b[k])&&b[k]>0)&&Number.isFinite(b.guidance)&&
      m.testedPrompts.includes('en')&&(b.scores?
        m.testedPrompts.includes('pl')&&positive(b.scores.pl)&&positive(b.scores.en)&&positive(b.approxVramGB)&&positive(m.encoderGB)&&
        safe(m.encoderTerms)&&m.encoderLicense==='OpenMDW-1.1':
        positive(b.seconds)&&positive(b.peakGiB)&&positive(m.gb)&&b.batch===1);
  }
  function estimate(db,m,h,lang,read,trial,clip,elapsed) {
    const b=m.bench, issues=[], timed=!b.scores;
    const count=read('amount',1,1e6,0), variants=read('variants',1,1000,0), amount=count*variants;
    const width=read('width',64,16384,0),height=read('height',64,16384,0),steps=read('steps',1,500,0);
    const match=width===b.width&&height===b.height&&steps===b.steps;
    const valid=Number.isFinite(width+height+steps+amount);
    const required=!timed||!match;
    if(required && valid) el('measurement').open=true;
    const duration=trial?elapsed/clip:required?NaN:b.seconds;
    const hours=duration*amount/3600;
    const error=!valid?t('Użyj liczb całkowitych. Grafiki 1–1 000 000, warianty 1–1000, wymiary 64–16 384 px, kroki 1–500.',
      'Use integers. Final images 1–1,000,000, variants 1–1,000, dimensions 64–16,384 px, steps 1–500.'):
      trial&&!Number.isFinite(duration)?t('Wpisz dodatnią liczbę obrazów i czas od 0,001 s.','Enter a positive image count and a time of at least 0.001 s.'):
      !Number.isFinite(duration)?t('Podaj liczbę wygenerowanych obrazów i czas próbki w sekundach. Brak czasu dla tych ustawień.',
      'Enter generated image count and total sample time in seconds. No timing is available for these settings.'):'';
    const vram=timed?b.peakGiB:b.approxVramGB*1e9/2**30;
    if(!h) issues.push(t('Sprawdź sprzęt w sekcji 01.','Check hardware in section 01.'));
    else {
      if(h.mode!=='gpu'||!/nvidia|geforce|\brtx\b|\bgtx\b/i.test(h.gpu)||h.os==='macOS')
        issues.push(t('Profil wymaga karty NVIDIA z CUDA.','This profile needs an NVIDIA CUDA GPU.'));
      else if(h.vram<vram) issues.push(!timed?t('Poniżej zaleceń autora dla VRAM.','Below the author’s VRAM recommendation.'):t('Za mało VRAM dla profilu. Sprawdź HomeIMG lub większą kartę.',
        'Below profile VRAM. Check HomeIMG or a larger GPU.'));
      if(h.disk<(m.gb||m.encoderGB)) issues.push(t('Za mało miejsca na wagi.','Insufficient disk space for weights.'));
    }
    const prompt=m.testedPrompts.includes(lang)?(lang==='pl'?
      t('Test PL na tłumaczonych opisach. Sprawdź tekst i polskie znaki na obrazie.',
        'Polish test uses translated captions. Verify spelling and diacritics in the image.'):
      t('Prompt EN. Sprawdź napisy na obrazie przed publikacją.','English prompt. Check lettering before publication.')):
      t('Brak wyniku dla polskich promptów. Porównaj z tłumaczeniem EN lub wybierz HomeIMG. Napisy PL dodaj w edytorze.',
        'No Polish prompt score. Try an English translation or choose HomeIMG. Add Polish lettering in an editor.');
    const config=dimensions(b.width,b.height,b.steps)+' · '+(b.scores?'CFG ':'guidance ')+fmt(b.guidance);
    const source=timed?'ModelsThatRun · '+b.reference+' · '+config+' · '+fmt(b.seconds)+' s · '+fmt(b.peakGiB)+' GiB VRAM':
      config+' · '+b.test+' '+lang.toUpperCase()+' '+b.scores[lang].toFixed(2).replace('.',t(',','.'))+' · ≈ '+b.approxVramGB+' GB VRAM';
    const method=timed?t('Pomiar niezależny, Diffusers 0.42.1, po jednym obrazie. Dwie próby rozgrzewkowe, 10 obrazów, mediana z 3 serii. Bez ładowania wag. Szczyt VRAM dotyczy tej konfiguracji.',
      'Independent test, Diffusers 0.42.1, batch 1. Two warm-ups, 10 images, median of 3 runs. Excludes model loading. Peak VRAM is specific to this setup.'):
      t('Test autora na 4096 opisach. Niższa wartość oznacza większe podobieństwo rozkładów obrazów w tym teście. To nie jest procent trafności. Autor nie podaje czasu generowania.',
        'Author test on 4,096 captions. Lower means closer image distributions in this test. This is not a percentage. No generation time reported.');
    const warning=(issues.length?t('Tylko symulacja. ','Simulation only. '):'')+
      (trial?t('Czas z próbki. Pamięć dotyczy ustawień źródłowych.','Sample timing. Memory refers to published settings.'):
      t('Czas z RTX 4090. Sprawdź własną kartę i zapas pamięci.','RTX 4090 timing. Check your GPU and memory headroom.'));
    const disk=timed?fmt(m.gb)+t(' GB wag',' GB weights'):t('Sam enkoder 4,1 GB. Sprawdź miejsce na cały model.','Encoder alone 4.1 GB. Check space for the full model.');
    el('speechRef').innerHTML='<b>'+link(b.url,timed?'ModelsThatRun':'HomeIMG')+'</b><p>'+esc(source)+'</p><p class="small">'+
      method+' '+disk+'</p><p>'+prompt+'</p><p class="limit">'+issues.join(' ')+'</p>';
    const terms=t('Użycie komercyjne dozwolone. Przy dystrybucji dołącz licencje, zachowaj wymagane informacje i NOTICE, jeśli dotyczy. Oznacz zmiany. Sprawdź prawa do treści i wizerunku.',
      'Commercial use permitted. When distributing, include licences, retain required notices and applicable NOTICE content, and mark changes. Check content and likeness rights.');
    const license=db.license+(m.encoder?' + '+m.encoderLicense+' ('+m.encoder+')':'');
    el('rights').innerHTML='<b>'+t('Użycie komercyjne','Commercial use')+'</b><p class="small">'+link(m.url,m.name)+' · '+
      link(db.terms,db.license)+(m.encoder?' · '+link(m.encoderTerms,m.encoder+' · '+m.encoderLicense):'')+'</p><p class="small">'+terms+'</p>';
    const heading=trial?t('Własny pomiar','Your measurement'):t('Pomiar referencyjny','Reference timing');
    const rate=fmt(duration,5)+t(' s / obraz',' s / image');
    const workload=fmt(count)+' × '+fmt(variants)+' = '+fmt(amount)+t(' szt.',' images')+' · '+dimensions(width,height,steps)+
      (trial?' · '+fmt(elapsed,6)+' s / '+fmt(clip):'');
    return {hours,amount,source,warning,issues,terms,heading,rate,workload,error,license,prompt,count,
      speed:[t('Generacje / mies.','Generations / month'),fmt(amount)]};
  }
  return {form,defaults,validate,estimate};
};
