window.websiteEstimate = (() => {
  const layouts = [
    ['architecture', 'jpg', 'Pracownia architektoniczna', 'Architecture studio'],
    ['coffee', 'jpg', 'Palarnia kawy', 'Coffee roaster'],
    ['forestCabins', 'jpg', 'Domki wypoczynkowe', 'Holiday cabins'],
    ['fitness', 'jpg', 'Studio treningowe', 'Fitness studio'],
    ['logistics', 'jpg', 'Firma transportowa', 'Transport company'],
    ['conference', 'jpg', 'Konferencja miejska', 'City conference'],
    ['kancelaria', 'png', 'Kancelaria prawna', 'Law firm'],
    ['serwis', 'png', 'Serwis komputerowy', 'Computer repair'],
    ['gabinet', 'png', 'Gabinet fizjoterapii', 'Physiotherapy practice'],
    ['eventy', 'png', 'Dekoracje i eventy', 'Event design'],
    ['remonty', 'png', 'Firma remontowa', 'Renovation company'],
    ['restauracja', 'png', 'Restauracja', 'Restaurant'],
    ['ksiegowosc', 'png', 'Biuro rachunkowe', 'Accounting firm'],
    ['fryzjer', 'png', 'Salon fryzjerski', 'Hair salon'],
    ['jezyki', 'png', 'Szkoła językowa', 'Language school']
  ].map(([slug, extension, pl, en]) => ({
    slug, pl, en, image: '../koncepcje/img/' + slug + '.' + extension
  }));

  const scopes = [
    ['small', 'Jedna strona do 5 sekcji', 'One page, up to 5 sections'],
    ['extended', 'Jedna strona powyżej 5 sekcji', 'One page, over 5 sections'],
    ['medium', '2–5 podstron', '2–5 pages'],
    ['large', '6–8 podstron', '6–8 pages'],
    ['more', 'Ponad 8 podstron', 'More than 8 pages']
  ];
  const features = [
    ['form', 'Formularz kontaktowy', 'Contact form'],
    ['gallery', 'Galeria zdjęć', 'Photo gallery'],
    ['map', 'Mapa dojazdu', 'Location map'],
    ['cms', 'Edycja treści w CMS', 'Content editing via CMS'],
    ['bilingual', 'Drugi język z własnym tłumaczeniem', 'Second language, translation supplied'],
    ['integration', 'Rezerwacje, sklep lub integracja', 'Bookings, shop or integration']
  ];

  function read(params, en) {
    const layout = layouts.find(item => item.slug === params.get('makieta'));
    const scope = scopes.find(item => item[0] === params.get('scope'));
    if (!layout || !scope) return null;

    const selected = features.filter(([key]) => params.get(key) === '1');
    const has = key => params.get(key) === '1';
    const label = en ? 2 : 1;
    const title = en ? layout.en : layout.pl;
    const details = [scope[label], ...selected.map(item => item[label])].join(', ');
    let plan, price, reason;
    if (scope[0] === 'more' || has('integration') || (has('gallery') && has('map'))) {
      plan = en ? 'Custom quote' : 'Wycena indywidualna';
      price = '';
      reason = en ? 'The requested scope exceeds the standard packages. We’ll confirm a price after reviewing it.'
                  : 'Zakres wykracza poza standardowe pakiety. Cenę ustalimy po omówieniu szczegółów.';
    } else if (scope[0] === 'large' || has('cms') || has('bilingual')) {
      plan = en ? 'Growth' : 'Rozwój';
      price = en ? 'PLN 2,990' : '2 990 zł';
      reason = en ? 'Up to 8 pages, a simple CMS or editing guide, a second language and two revisions. 8–12 business days.'
                  : 'Do 8 podstron, prosty CMS lub instrukcja edycji, drugi język i dwie rundy korekt. 8–12 dni roboczych.';
    } else if (scope[0] !== 'small' || selected.length) {
      plan = en ? 'Business' : 'Firma';
      price = en ? 'PLN 1,490' : '1 490 zł';
      reason = en ? 'Up to 5 pages or a longer single page, a tested form, a map or gallery and two revisions. 5–8 business days.'
                  : 'Do 5 podstron lub dłuższa strona, testowany formularz, mapa lub galeria i dwie rundy korekt. 5–8 dni roboczych.';
    } else {
      plan = 'Start';
      price = en ? 'PLN 690' : '690 zł';
      reason = en ? 'Up to 5 sections with phone and email links and one revision. 3–5 business days.'
                  : 'Do 5 sekcji, telefon i e-mail oraz jedna runda korekt. 3–5 dni roboczych.';
    }
    const summary = [
      (en ? 'Reference layout: ' : 'Układ referencyjny: ') + title,
      (en ? 'Scope: ' : 'Zakres: ') + details,
      (en ? 'Estimate: ' : 'Orientacyjna wycena: ') + plan + (price ? ' · ' + price : '')
    ].join('\n');
    return { title, summary, price, plan, reason, layout };
  }

  return { layouts, scopes, features, read };
})();
