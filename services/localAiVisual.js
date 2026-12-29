// Image profiles use the shared cost form and report. No files are read.
window.createVisualProfile=({el,t,fmt,esc,input,link})=>{
  const title=ocr=>ocr?t('Odczyt skanów','Scan recognition'):t('Analiza obrazów','Image analysis');
  const unit=ocr=>ocr?t('stronę','page'):t('obraz','image');
  function form(ocr,a) {
    return '<div class="pair">'+input('amount',ocr?t('Strony / mies.','Pages / month'):t('Obrazy / mies.','Images / month'),a.amount)+
      (ocr?input('lines',t('Wiersze tekstu / stronę','Text lines / page'),a.lines):
      input('duration',t('Założenie (s/obraz)','Assumption (s/image)'),a.duration))+
      input('width',t('Szerokość (px)','Width (px)'),a.width)+input('height',t('Wysokość (px)','Height (px)'),a.height)+'</div>'+
      '<p class="small">'+(ocr?t('Dla skanów A4 przy 300 dpi przyjmij 2480 × 3508 px. Policz wykryte fragmenty tekstu, także w tabelach.',
      'For A4 at 300 dpi use 2480 × 3508 px. Count detected text regions, including table cells.'):
      t('Czas to edytowalny przykład. Zmierz całą odpowiedź dla typowego pytania i długości opisu.',
      'Time is an editable example. Measure a full response for a typical question and caption length.'))+' '+
      t('Rozmiar opisuje próbkę. Czas nie skaluje się liniowo z liczbą pikseli. Nie przesyłasz plików.',
      'Dimensions describe the sample. Time does not scale linearly with pixels. No files are uploaded.')+'</p>';
  }
  function validate(ocr,db,m,b,safe) {
    const positive=n=>Number.isFinite(n)&&n>0;
    const percent=n=>positive(n)&&n<=100;
    return db.license==='Apache-2.0' && positive(m.gb) && (ocr?
      safe(db.detector)&&safe(db.languagesUrl)&&positive(b.detectMs)&&positive(b.lineMs)&&percent(b.latinAccuracy):
      percent(b.accuracy.pl)&&percent(b.accuracy.en));
  }
  function estimate(ocr,db,m,h,language,read,trial,clip,elapsed) {
    const b=m.bench,issues=[],gpu=m.device==='cuda';
    const width=read('width',1,100000,0),height=read('height',1,100000,0);
    const lines=ocr?read('lines',1,10000,0):0;
    const amount=read('amount',1,1e8,0);
    const assumed=ocr?(b.detectMs+b.lineMs*lines)/1000:trial?0:read('duration',.001,86400);
    if(!ocr) {
      el('spduration').disabled=trial;
      if(trial) el('spduration').removeAttribute('aria-invalid');
    }
    const duration=trial?elapsed/clip:assumed;
    const hours=duration*amount/3600;
    if(!h) issues.push(t('Sprawdź sprzęt w sekcji 01.','Check hardware in section 01.'));
    else {
      if(gpu && (h.mode!=='gpu'||!/nvidia|geforce|\brtx\b|\bgtx\b/i.test(h.gpu)||h.os==='macOS'))
        issues.push(ocr?t('CUDA wymaga NVIDIA. Wybierz CPU.','CUDA needs NVIDIA. Select CPU.'):
          t('Profil pełnych wag na jednej karcie wymaga NVIDIA CUDA.','This single-GPU full-weight profile requires NVIDIA CUDA.'));
      else if(gpu && h.vram<m.gb*1e9/2**30+2)
        issues.push(ocr?t('Sprawdź dostępną VRAM.','Check free VRAM.'):
          t('Mało VRAM. Rozważ większą kartę lub osobno przetestuj kwantyzację.','Low VRAM. Consider a larger GPU or test quantisation separately.'));
      if(h.disk<m.gb) issues.push(t('Zwolnij miejsce na modele.','Free space for models.'));
      if(h.ram<4) issues.push(t('Zostaw 4 GiB RAM na system.','Reserve 4 GiB RAM for the OS.'));
    }
    const source=ocr?b.reference+' · '+b.run+' · '+fmt(b.detectMs)+t(' ms/stronę + ',' ms/page + ')+fmt(b.lineMs)+t(' ms/wiersz',' ms/line'):
      b.test+' · '+language.toUpperCase()+' '+fmt(b.accuracy[language])+'%';
    const note=ocr?t('Suma czasów detekcji i kolejnych odczytów, bez przygotowania obrazu. Trafność odczytu na zbiorze łacińskim',
      'Detection plus sequential recognition, excluding image preparation. Recognition accuracy on the Latin set')+' '+fmt(b.latinAccuracy)+'%. '+
      t('Brak osobnego wyniku dla wybranego języka. Sprawdź znaki ą, ł, ź i kwoty na fakturach.','No separate result for this language. Check diacritics and invoice amounts.'):
      t('Poprawne odpowiedzi w teście wyboru NASK, tabela 2. Zmierz czas osobno. Sprawdź szczegóły opisów na własnych zdjęciach.',
      'Correct answers on the NASK multiple-choice test, table 2. Measure time separately. Verify captions on your own photos.');
    const warning=(issues.length?t('Tylko symulacja. ','Simulation only. '):'')+
      (ocr?t('Zweryfikuj czas całej strony na własnym sprzęcie.','Verify full-page time on your hardware.'):
      t('Próg VRAM to rozmiar plików + 2 GiB zapasu. Duże obrazy i długie odpowiedzi mogą wymagać więcej.',
      'VRAM estimate uses file size plus 2 GiB headroom. Large images and long answers may need more.'));
    const terms=t('Apache-2.0 pozwala na użycie komercyjne. Przy dystrybucji dołącz licencję, zachowaj wymagane informacje i NOTICE, jeśli dotyczy, oraz oznacz zmiany. Sprawdź prawa do obrazów i warunki środowiska.',
      'Apache-2.0 permits commercial use. When distributing, include the licence, retain required notices and applicable NOTICE content, and mark changes. Check image rights and runtime terms.');
    el('speechRef').innerHTML='<b>'+link(b.url,ocr?'PaddleX':'NASK')+' · '+esc(source)+'</b><p class="small">'+note+'</p><p>'+
      fmt(m.gb,4)+t(' GB plików',' GB files')+(ocr?'':' · ≈ '+fmt(m.gb*1e9/2**30+2)+' GiB VRAM')+'</p><p class="small">'+warning+'</p><p class="limit">'+issues.join(' ')+'</p>';
    el('rights').innerHTML='<b>'+t('Użycie komercyjne','Commercial use')+'</b><p class="small">'+
      (ocr?link(db.languagesUrl,'PL / EN')+' · '+link(db.detector,'PP-OCRv5 Mobile Det')+' · ':'')+
      link(m.url,ocr?'Latin Rec':m.name)+' · '+link(db.terms,db.license)+'</p><p class="small">'+terms+'</p>';
    const heading=trial?t('Własny pomiar','Your measurement'):ocr?t('Szacunek z czasów modułów','Component time estimate'):t('Przykład bez pomiaru','Illustrative timing');
    const rate=fmt(duration,5)+' s / '+unit(ocr);
    const workload=fmt(amount)+(ocr?t(' str.',' pages'):t(' obrazów',' images'))+' · '+width+' × '+height+' px · '+fmt(width*height/1e6,3)+' MP'+
      (ocr?' · '+lines+t(' wierszy/str.',' lines/page'):'')+(trial?' · '+fmt(elapsed,6)+' s / '+fmt(clip):'');
    const error=!Number.isFinite(clip+elapsed)?t('Podaj liczbę sztuk i czas próbki lub wyczyść oba pola.','Enter sample count and time or clear both fields.'):
      !Number.isFinite(hours+lines+width+height)?t('Sprawdź liczbę sztuk, wymiary i parametry. Użyj dodatnich liczb całkowitych, czas od 0,001 s.',
        'Check count, dimensions and settings. Use positive integers and time of at least 0.001 s.'):'';
    return {hours,amount,source,warning,issues,terms,heading,rate,workload,error,
      speed:[ocr?t('Strony / min','Pages / min'):t('Obrazy / min','Images / min'),fmt(60/duration,5)]};
  }
  return {title,unit,form,validate,estimate};
};
