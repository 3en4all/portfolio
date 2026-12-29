// Text-to-video planning only. Use nominal clip seconds for billing, including discarded takes.
window.createVideoProfile=({el,t,fmt,esc,input,link})=>{
  const settings=['duration','fps','steps'];
  function defaults(a,b) {
    for(const key of settings) el('sp'+key).value=a[key]=b[key];
  }
  function validate(m,b,safe) {
    return [...settings.map(k=>b[k]),b.width,b.height,b.seconds,m.gb,m.vramGB].every(n=>Number.isFinite(n)&&n>0)&&
      m.promptLanguage==='en' && (b.kind==='under'||(b.kind==='approx'&&!!b.reference))&&(!b.config||safe(b.config));
  }
  function form(a) {
    return '<div class="pair">'+input('amount',t('Gotowe klipy / mies.','Final clips / month'),a.amount)+
      input('variants',t('Próby na klip','Takes per clip'),a.variants)+
      input('duration',t('Długość klipu (s)','Clip length (s)'),a.duration)+
      input('fps',t('Klatki / s','Frames / s'),a.fps)+
      input('steps',t('Kroki generowania','Inference steps'),a.steps)+'</div>'+
      '<p class="small">'+t('Wlicz wszystkie próby. Chmura jest rozliczana za każdą wygenerowaną sekundę. Rozdzielczość zależy od modelu. Po zmianie parametrów podaj własny czas. Kalkulator nie tworzy filmów.',
      'Include discarded takes. Cloud billing covers every generated second. Resolution depends on the model. Enter your own timing after changing settings. This calculator does not render video.')+'</p>'+
      '<button class="button secondary" type="button" id="imageDefaults">'+t('Przywróć ustawienia modelu','Restore model settings')+'</button>';
  }
  function estimate(db,m,h,lang,read,trial,clip,elapsed) {
    const b=m.bench, issues=[], bound=b.kind==='under', cog=m.id==='cog2';
    const count=read('amount',1,100000,0), variants=read('variants',1,1000,0);
    const duration=read('duration',0.1,600,2), fps=read('fps',1,120,0), steps=read('steps',1,500,0);
    const valid=Number.isFinite(count+variants+duration+fps+steps);
    const match=duration===b.duration&&fps===b.fps&&steps===b.steps;
    if(!match&&valid) el('measurement').open=true;
    const error=!valid?t('Sprawdź zakresy. Klipy 1–100 000, próby 1–1000, długość 0,1–600 s, klatki/s 1–120, kroki 1–500.',
      'Check ranges. Clips 1–100,000, takes 1–1,000, length 0.1–600 s, fps 1–120, steps 1–500.'):
      trial&&!Number.isFinite(clip+elapsed)?t('Podaj liczbę klipów i łączny czas obliczeń od 0,001 s.','Enter the clip count and total processing time of at least 0.001 s.'):
      !match&&!trial?t('Brak pomiaru dla tych ustawień. Wpisz wynik własnej próby lub przywróć ustawienia modelu.',
        'No benchmark for these settings. Enter a sample or restore the model settings.'):'';
    const takes=count*variants, amount=takes*duration, time=trial?elapsed/clip:b.seconds;
    const hours=takes*time/3600;
    const resolution=b.width+' × '+b.height+' px';
    const reference=b.reference||t('GPU konsumencka, model niepodany','Consumer GPU, model unspecified');
    const config=(d,f,s)=>resolution+' · '+fmt(d)+' s · '+f+' fps · '+t('kroki ','steps ')+s;
    const source=reference+' · '+config(b.duration,b.fps,b.steps)+(bound?' · < ':' · ≈ ')+fmt(b.seconds)+' s';
    const method=cog?t('Pomiar A100, 50 kroków. Minimum VRAM z oddzielnego testu Diffusers FP16 z optymalizacjami i przenoszeniem obliczeń na CPU. Czas na małej karcie może być dłuższy.',
      'A100 timing at 50 steps. Minimum VRAM comes from optimised Diffusers FP16 with CPU offload. Smaller cards may take longer.'):
      bound?t('Autorzy podają poniżej 9 minut. Do kosztorysu przyjmujemy 9 minut. Profil 24 GB z przenoszeniem na CPU pochodzi z osobnej instrukcji.',
      'The authors report under 9 minutes. This budget uses 9 minutes. The 24 GB CPU offload setup is documented separately.'):
      t('Szacunek autorów bez kwantyzacji. Wymagania pamięci i domyślne FPS oraz kroki podano osobno. Nie potwierdzono konfiguracji testu.',
      'Author estimate without quantisation. Memory requirements, default FPS and steps are listed separately. Exact test settings are unconfirmed.');
    const prompt=lang==='pl'?t('Brak testu promptów PL. Przetłumacz opis ruchu i kamery na angielski. Polskie napisy i głos dodaj w montażu.',
      'No Polish prompt benchmark. Translate motion and camera instructions into English. Add Polish subtitles and voice in editing.'):
      t('Użyj angielskiego opisu sceny, ruchu i kamery. Dźwięk i napisy policz oddzielnie.',
      'Describe the scene, motion and camera in English. Budget separately for audio and subtitles.');
    if(!h) issues.push(t('Sprawdź sprzęt w sekcji 01.','Check hardware in section 01.'));
    else {
      if(h.mode!=='gpu'||!/nvidia|geforce|\brtx\b|\bgtx\b/i.test(h.gpu)||h.os==='macOS')
        issues.push(t('Profil wymaga NVIDIA CUDA.','Profile requires NVIDIA CUDA.'));
      else if(h.vram*2**30<m.vramGB*1e9)
        issues.push(t('Za mało VRAM dla tego profilu.','Insufficient VRAM for this profile.'));
      if(h.disk<m.gb) issues.push(t('Za mało miejsca na pliki modelu.','Insufficient disk space for model files.'));
    }
    const warning=(issues.length?t('Tylko symulacja. ','Simulation only. '):'')+
      (trial?t('Pomiar własny. Sprawdź zgodność ustawień z modelem.','User timing. Verify model compatibility.'):
      bound?t('Przyjęto 540 s na próbę. Zmierz czas na swoim GPU.','Budgeted 540 s per take. Measure on your GPU.'):
      t('Czas referencyjny. Zmierz czas na swoim GPU.','Reference timing. Measure on your GPU.'));
    el('speechRef').innerHTML='<b>'+link(b.url,t('Dane autorów','Author data'))+'</b><p>'+esc(source)+'</p><p>'+
      fmt(m.vramGB)+' GB VRAM · '+link(m.url+'/tree/main',fmt(m.gb)+t(' GB plików',' GB files'))+
      (b.config?' · '+link(b.config,t('Konfiguracja','Settings')):'')+'</p><p class="small">'+method+'</p><p>'+prompt+
      '</p><p class="limit">'+issues.join(' ')+'</p>';
    const terms=t('Użycie komercyjne dozwolone. Przy dystrybucji zachowaj licencję, wymagane noty i NOTICE, jeśli dotyczy. Oznacz zmiany. Sprawdź prawa do treści i wizerunku.',
      'Commercial use permitted. When distributing, include the licence, required notices and applicable NOTICE content. Mark changes. Check content and likeness rights.');
    el('rights').innerHTML='<b>'+t('Użycie komercyjne','Commercial use')+'</b><p class="small">'+link(m.url,m.name)+' · '+
      link(db.terms,db.license)+'</p><p class="small">'+terms+'</p>';
    const workload=fmt(count)+' × '+fmt(variants)+' · '+config(duration,fps,steps)+
      (trial?' · '+fmt(elapsed,6)+' s / '+fmt(clip):'');
    return {hours,amount,count,source,warning,issues,terms,workload,error,prompt,
      heading:trial?t('Własny pomiar','Your measurement'):bound?t('Założenie do kosztorysu','Budget assumption'):t('Czas referencyjny','Reference timing'),
      rate:fmt(time,5)+t(' s / próbę',' s / take'),
      speed:[t('Gotowe / wygenerowane','Final / generated'),fmt(count*duration)+' s / '+fmt(amount)+' s']};
  }
  return {form,defaults,validate,estimate};
};
