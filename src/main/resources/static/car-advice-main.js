/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
// BilRådgivning — main form logic
// Loaded as external script to bypass WordPress inline-script restrictions

window.onerror = function(msg, src, line) {
  var d = document.getElementById('ca-js-error');
  if (d) { d.textContent = 'JS-fel rad ' + line + ': ' + msg; d.style.display = 'block'; }
};

window._ca = function(action, arg) {
  if (window._caFns && window._caFns[action]) window._caFns[action](arg);
};

var CA_API_BASE = window.CA_API_URL || 'https://caradvice.onrender.com';

// Auto-ladda uppstartssplashen om sidan inte redan inkluderar den — så WordPress-sidor
// som bara har <script> för denna fil får splashen utan att snippet-HTML:en ändras.
// Guard: hoppa över om taggen redan finns eller splashen redan körts (undviker dubbelladdning).
(function caLoadSplash() {
  if (window.caReplaySplash || document.querySelector('script[src*="car-advice-splash"]')) return;
  var s = document.createElement('script');
  s.src = CA_API_BASE + '/car-advice-splash.js';
  s.defer = true;
  (document.head || document.documentElement).appendChild(s);
})();

/**
 * Emoji-bilder som inte laddar blir emoji-text igen (2026-10-06).
 *
 * WordPress emoji-skript byter varje emoji mot en {@code <img class="emoji">} från s.w.org.
 * Svarar inte den värden (avbrott, annonsblockerare, nät som stoppar den) ska skriptet byta
 * tillbaka till texten — men dess onerror läser {@code twemoji.parentNode} i stället för
 * bildens, så ingenting händer och ALLA ikoner står som trasiga bilder. Sett i drift på
 * 💳/⚡-knapparna; med s.w.org blockerat stod 33 trasiga bilder kvar på sidan.
 *
 * Här görs det skriptet menade: bilden byts mot sin alt-text. {@code data-error="load-failed"}
 * sätts först, för det är just den markeringen som får skriptets egen MutationObserver att
 * låta bli att göra om texten till en ny bild som felar igen.
 */
(function caLagaTrasigaEmoji() {
  try {
    // Samma lagning ligger i de andra WP-sidornas skript; flaggan kopplar den en gång per sida
    if (window.elitrobbanEmojiLagad) return;
    window.elitrobbanEmojiLagad = true;
    function laga(img) {
      if (!img.parentNode || !img.alt) return;
      img.setAttribute('data-error', 'load-failed');
      img.parentNode.replaceChild(document.createTextNode(img.alt), img);
    }
    function arEmoji(el) {
      return el && el.tagName === 'IMG' && el.classList && el.classList.contains('emoji');
    }
    // error bubblar inte, men fångas på vägen ned i capture-fasen
    document.addEventListener('error', function (e) { if (arEmoji(e.target)) laga(e.target); }, true);
    // Bilder som hann fela innan lyssnaren fanns
    document.querySelectorAll('img.emoji').forEach(function (img) {
      if (img.complete && img.naturalWidth === 0) laga(img);
    });
  } catch (_) { /* utan lagningen ser sidan ut som förut */ }
})();

// Mobil-CSS för formuläret injiceras här (samma regler som @media(max-width:520px) i
// WP-snippeten) så befintliga WordPress-sidor får den kompaktare mobil-layouten utan att
// snippet-HTML:en klistras om. Läggs sist i <body> så den vinner över snippetens inline-<style>.
(function caMobileCss() {
  if (document.getElementById('ca-mobile-css')) return;
  var s = document.createElement('style');
  s.id = 'ca-mobile-css';
  s.textContent = '@media(max-width:520px){' +
    '#ca-wrap{padding:0 8px;margin:22px auto;}' +
    '.ca-grid{grid-template-columns:1fr;gap:12px;margin-bottom:12px;}' +
    '#ca-hero{padding:24px 15px;}' +
    '#ca-hero p.ca-sub{margin-bottom:20px;font-size:.95rem;color:rgba(255,255,255,.72);line-height:1.45;}' +
    '.ca-field label{margin-bottom:6px;font-size:.8rem;letter-spacing:.4px;color:rgba(255,255,255,.82);}' +
    '.ca-field select,.ca-field input[type="number"]{padding:13px 15px;font-size:1rem;border-radius:12px;}' +
    '.ca-fc-sub{color:rgba(255,255,255,.55);}.ca-fc-header{color:rgba(255,255,255,.9);}' +
    '.ca-history-label{color:rgba(255,255,255,.42);}' +
    '}';
  (document.body || document.documentElement).appendChild(s);
})();

// Mobilens fingermål och läsbarhet. Mätt på riktiga sidan (elitrobban.se/bilradgivning) i
// både 360 och 390 px: Köp/Leasing var 25 px höga, Jämför-knappen 33, tummarna 33 och
// prenumerationsknappen 38 — alla under de 44 px som är minsta träffsäkra fingermål.
// Kategorichipsen la sig 4+2 med dubbelbreda knappar på andra raden, och elbils-promons
// rubrik hade white-space:nowrap och klipptes 36 px utanför skärmkanten.
//
// Selektorerna är #ca-wrap-prefixade med flit: en del av reglerna de rättar bor i
// WP-sidans egen <style> och en del injiceras SENARE av kortkoden — id-specificitet
// vinner över båda oavsett ordning, medan en ren klassregel hade förlorat mot den ena
// eller den andra beroende på när den hamnade i dokumentet.
(function caMobilTouchCss() {
  if (document.getElementById('ca-mobil-touch-css')) return;
  var s = document.createElement('style');
  s.id = 'ca-mobil-touch-css';
  s.textContent = '@media(max-width:520px){' +
    // Fingermålen. min-height i stället för fast höjd: texten får fortfarande växa.
    '#ca-wrap .ca-mode-btn{min-height:40px;padding:9px 16px;font-size:.8rem;}' +
    // Köp/Leasing satt som float:right INUTI budgetetiketten. Med 40 px höjd föll floaten
    // nedanför etikettraden och skalstrecken (50k…1M) la sig BREDVID den i stället för under:
    // hela skalan pressades ihop till 123 av 264 px. På mobil får växeln därför en egen rad i
    // full bredd — två lika breda hälfter är också lättare att träffa än två små piller.
    '#ca-wrap #ca-budget-mode{float:none;display:flex;width:100%;margin:9px 0 0;gap:8px;}' +
    '#ca-wrap #ca-budget-mode .ca-mode-btn{flex:1 1 0;}' +
    '#ca-wrap .ca-slider-ticks{clear:both;}' +
    // Budgetreglaget var 24 px hogt - det enda reglaget i formularet, och det man MASTE dra.
    // Fingermalen sattes till 44 px i a09a460 men reglaget missades. Inmatningen ar genomskinlig
    // och bara tummen syns, sa en hogre ruta ar ren traffyta: inget flyttar sig visuellt.
    // Vaxer NEDAT (top oforandrat) for att Kop/Leasing-knapparna ligger 12 px ovanfor spåret,
    // och tummen dras tillbaka med negativ marginal sa den stannar mitt pa spåret.
    '#ca-wrap #ca-budget-slider{height:44px;}' +
    '#ca-wrap #ca-budget-slider::-webkit-slider-thumb{margin-top:-10px;}' +
    '#ca-wrap #ca-budget-slider::-moz-range-thumb{margin-top:-10px;}' +
    '#ca-wrap #ca-fc-btn{min-height:44px;padding:12px 20px;font-size:.82rem;}' +
    '#ca-wrap #ca-prenumerera-btn{min-height:44px;padding:12px 22px;font-size:.85rem;}' +
    '#ca-wrap .ca-fb-btn{min-width:56px;min-height:44px;}' +
    '#ca-wrap .ca-blocket-btn,#ca-wrap .ca-bytbil-btn{min-height:44px;}' +
    '#ca-wrap .ca-fc-input{min-height:44px;font-size:.85rem;}' +
    // Länken i jämförelsetabellen var 18 px hög — en radhöjd utan egen yta att träffa.
    '#ca-wrap .ca-cmp-lank{display:inline-block;padding:7px 0;}' +
    // Rutnät i stället för flex-wrap: auto-fit ger tre jämnbreda chips även på en 360 px-skärm
    // och två jämnbreda när gruppen bara har två (laddare hemma), i stället för att sista
    // raden sträcks ut till dubbel bredd.
    '#ca-wrap .ca-chips{display:grid;grid-template-columns:repeat(auto-fit,minmax(78px,1fr));gap:8px;}' +
    // Resultatknapparna ligger pa rubrikens rad. Pa en smal skarm ska de falla ned under den i
    // stallet for att klamma ihop "Dina rekommendationer" till tva ord per rad.
    '#ca-wrap .ca-result-actions{margin-left:0!important;width:100%;}' +
    '#ca-wrap .ca-chip{min-width:0;padding:11px 6px;font-size:.74rem;}' +
    // Promorutans rubrik: nowrap på en 228 px bred rad klipper alltid på mobil.
    '#ca-wrap .ca-ev-promo-title{display:block;white-space:normal;overflow-wrap:anywhere;margin-bottom:3px;}' +
  '}';
  (document.body || document.documentElement).appendChild(s);
})();

// Emblemet på bilkortet. Egen injektion av samma skäl som mobil-CSS:en ovan: WP-sidan är
// en manuell kopia och ska slippa klistras om för en ren stiländring.
//
// VIT platta. Logotyperna är gjorda för ljus botten — på en mörk blir Mercedes-stjärnan,
// VW-ringen och Audi-ringarna nästan osynliga. Mätt på kontaktark i Elbilsassistenten
// innan valet gjordes, och samma slutsats gäller här.
(function caEmblemCss() {
  if (document.getElementById('ca-emblem-css')) return;
  var s = document.createElement('style');
  s.id = 'ca-emblem-css';
  s.textContent = '.ca-title-rad{display:flex;align-items:center;gap:11px;}' +
    '.ca-title-rad h3{margin:0;}' +
    '.ca-emblem{width:38px;height:38px;flex-shrink:0;border-radius:10px;background:#fff;' +
    'border:1.5px solid rgba(255,255,255,.5);padding:5px;box-sizing:border-box;' +
    'display:flex;align-items:center;justify-content:center;' +
    'box-shadow:0 2px 10px rgba(0,0,0,.35);}' +
    '.ca-emblem img{width:100%;height:100%;object-fit:contain;display:block;}' +
    '@media(max-width:520px){.ca-emblem{width:32px;height:32px;padding:4px;}}' +
    // "Fler val": en rad som ser ut som en rad, inte som en knapp bland formulärets fält.
    '#ca-fler-btn,.ca-hopfall-btn{display:flex;align-items:center;gap:9px;width:100%;margin:2px 0 14px;'
    + 'padding:11px 14px;background:rgba(255,255,255,.04);border:1px dashed rgba(167,139,250,.35);'
    + 'border-radius:10px;color:rgba(226,232,240,.82);font-family:inherit;font-size:.8rem;'
    + 'font-weight:700;letter-spacing:.02em;cursor:pointer;transition:all .16s;text-align:left;}' +
    '#ca-fler-btn:hover,.ca-hopfall-btn:hover{background:rgba(139,92,246,.12);border-color:rgba(167,139,250,.6);color:#fff;}' +
    // Innehållsförteckningen på knappen: utan den vet man inte om det är värt att fälla ut.
    '.ca-fler-hint{font-weight:400;font-size:.72rem;color:rgba(226,232,240,.45);}' +
    '.ca-fler-pil{margin-left:auto;color:#a78bfa;transition:transform .2s;}' +
    '#ca-fler-btn.ca-fler-oppen .ca-fler-pil,.ca-hopfall-btn.ca-fler-oppen .ca-fler-pil{transform:rotate(180deg);}' +
    // Hopfallda lador: samma [hidden]-fälla som #ca-fler. Har ar det inte .ca-grid utan
    // rutornas egna display-regler som slar webblasarens [hidden], sa den maste sagas explicit.
    '#ca-freecompare[hidden],.ca-history-chips[hidden]{display:none!important;}' +
    // Fritt-jamfor-lådan har sin egen rubrik inuti; nar den ligger bakom en knapp med samma
    // text blir den en upprepning. Underrubriken far vara kvar - den forklarar.
    '#ca-freecompare .ca-fc-header{display:none;}' +
    '#ca-freecompare{margin-top:0;}' +
    '@media(max-width:520px){.ca-fler-hint{display:none;}}' +
    // hidden-ATTRIBUTET räcker inte: webbläsarens egen regel för [hidden] är display:none,
    // men .ca-grid sätter display:grid med högre specificitet och vinner. Lådan har därför
    // ALDRIG varit ihopfälld i drift — och mitt prov läste .hidden-EGENSKAPEN, som var true
    // hela tiden. Ett grönt prov som mäter fel sak är värre än inget prov.
    '#ca-fler[hidden]{display:none;}' +
    // Sammanfattningsraden: samma tysta ton som notiserna, men med värdet framhävt — det är
    // raden som ersätter en fråga, och då måste svaret gå att läsa i förbifarten.
    '#ca-fuel-sum{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin:0 0 12px;'
    + 'padding:9px 12px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.09);'
    + 'border-radius:10px;font-size:.78rem;}' +
    '.ca-fuel-sum-etikett{color:rgba(226,232,240,.5);font-weight:700;letter-spacing:.02em;'
    + 'text-transform:uppercase;font-size:.68rem;}' +
    '.ca-fuel-sum-varde{color:#e2e8f0;font-weight:700;}' +
    '.ca-fuel-sum-hjalp{margin-left:auto;color:rgba(226,232,240,.4);font-size:.72rem;}' +
    '@media(max-width:520px){.ca-fuel-sum-hjalp{margin-left:0;}}' +
    '#ca-fc-specs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;}' +
    '#ca-fc-specs:empty{display:none;}' +
    '#ca-fc-specs .ca-ev{margin:0;}' +
    '@media(max-width:640px){#ca-fc-specs{grid-template-columns:1fr;}}' +
    // Valknapparna. Ikonen först och etiketten under: i en rad om fem blir texten smal, och
    // en ikon ovanför läser snabbare än en ikon bredvid när bredden är knapp.
    '.ca-chips{display:flex;flex-wrap:wrap;gap:7px;}' +
    '.ca-chip{display:flex;flex-direction:column;align-items:center;gap:5px;flex:1 1 0;'
    + 'min-width:64px;padding:10px 8px;background:rgba(255,255,255,.045);'
    + 'border:1.5px solid rgba(255,255,255,.1);border-radius:12px;color:rgba(226,232,240,.62);'
    + 'font-family:inherit;font-size:.72rem;font-weight:700;cursor:pointer;'
    + 'transition:background .16s,border-color .16s,color .16s,transform .16s,box-shadow .16s;}' +
    '.ca-chip-ikon{font-size:1.15rem;line-height:1;filter:grayscale(.55) opacity(.75);transition:filter .16s,transform .16s;}' +
    // Kategoriernas SVG-ikoner (CA_KAT_IKON). Vilande ikoner tonas något men avfärgas
    // mindre än emojin gjorde — pärlvitt blir smutsgrått av grayscale(.55).
    '.ca-chip-ikon svg{display:block;width:32px;height:24px;overflow:visible;'
    + 'filter:drop-shadow(0 1.5px 1.5px rgba(20,6,50,.5));}' +
    '.ca-chip-ikon:has(svg){filter:saturate(.7) opacity(.82);}' +
    '.ca-chip:hover .ca-chip-ikon:has(svg),.ca-chip-aktiv .ca-chip-ikon:has(svg){filter:drop-shadow(0 0 6px rgba(196,181,253,.55));}' +
    '.ca-chip-txt{text-align:center;line-height:1.2;}' +
    // Prislappen: mindre och tystare an namnet, men inte sa tyst att den blir dekoration -
    // det ar den som talar om vad knappen faktiskt staller in.
    '.ca-chip-hint{font-size:.62rem;font-weight:600;letter-spacing:.01em;color:rgba(226,232,240,.5);'
    + 'white-space:nowrap;'
    + 'text-align:center;line-height:1.15;}' +
    '.ca-chip-aktiv .ca-chip-hint{color:rgba(226,232,240,.78);}' +
    '.ca-chip:hover{background:rgba(139,92,246,.12);border-color:rgba(167,139,250,.45);color:#fff;transform:translateY(-1px);}' +
    '.ca-chip:hover .ca-chip-ikon{filter:none;transform:scale(1.08);}' +
    // Det valda alternativet bär husets lila och en glöd, så det syns utan att man läser.
    '.ca-chip-aktiv{background:linear-gradient(135deg,rgba(139,92,246,.3),rgba(99,102,241,.18));'
    + 'border-color:rgba(167,139,250,.75);color:#fff;'
    + 'box-shadow:0 0 0 1px rgba(167,139,250,.3),0 4px 16px -4px rgba(139,92,246,.55);}' +
    '.ca-chip-aktiv .ca-chip-ikon{filter:none;}' +
    '.ca-chip:focus-visible{outline:2px solid rgba(167,139,250,.8);outline-offset:2px;}' +
    // Under 520 px ryms inte fem knappar på en rad utan att texten bryts mitt i ordet.
    '@media(max-width:520px){.ca-chip{min-width:56px;font-size:.68rem;padding:9px 5px;}'
    + '.ca-chip-ikon{font-size:1.05rem;}}' +
    // Bilväljaren i den fria jämförelsen. Lila i stället för Elbilsassistentens blå:
    // samma två steg, men husets färg är en annan här.
    // Panelen ankras mot RADEN och inte mot .ca-vp. Behållaren sitter som flexbarn bredvid
    // fältet och är i praktiken nollbred, så en panel med left:0;right:0 mot den hamnade
    // utanför kortet och klipptes av högerkanten — syntes direkt på Bil 2, som ligger längst
    // till höger. Raden är alltid lika bred som båda fälten tillsammans.
    '.ca-fc-pickers{position:relative;}' +
    '.ca-vp{display:contents;}' +
    // Fast position och ett z-index högt nog att stå över sidans glaslager. Bottnen är
    // helt ogenomskinlig — en panel man kan läsa igenom går inte att sikta i.
    '.ca-vp-panel{box-sizing:border-box;overflow:hidden;position:fixed;z-index:99999;background:#1a1235;border:1.5px solid rgba(139,92,246,.4);border-radius:13px;box-shadow:0 18px 44px rgba(0,0,0,.6);padding:11px;}' +
    '.ca-vp-sok{width:100%;box-sizing:border-box;padding:8px 11px;margin-bottom:9px;background:rgba(255,255,255,.06);border:1px solid rgba(139,92,246,.3);border-radius:9px;color:#e2e8f0;font-size:.8rem;outline:none;}' +
    '.ca-vp-steg{display:flex;width:200%;transition:transform .3s cubic-bezier(.22,1,.36,1);}' +
    '.ca-vp-steg.ca-vp-at-modeller{transform:translateX(-50%);}' +
    // Steget man inte är på göms, annars skymtar det i panelens kant.
    '.ca-vp-marken,.ca-vp-modeller{transition:visibility 0s;}.ca-vp-at-modeller .ca-vp-marken,.ca-vp-steg:not(.ca-vp-at-modeller) .ca-vp-modeller{visibility:hidden;transition-delay:.3s;}' +
    '.ca-vp-marken,.ca-vp-modeller{width:50%;flex-shrink:0;max-height:300px;overflow-y:auto;overscroll-behavior:contain;}' +
    '.ca-vp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:6px;padding:1px;}' +
    '.ca-vp-marke,.ca-vp-modell{display:flex;align-items:center;gap:8px;padding:7px;width:100%;background:rgba(139,92,246,.07);border:1.5px solid rgba(139,92,246,.18);border-radius:10px;color:#e2e8f0;font-family:inherit;text-align:left;cursor:pointer;transition:all .15s;}' +
    '.ca-vp-marke:hover,.ca-vp-modell:hover{background:rgba(139,92,246,.2);border-color:rgba(139,92,246,.6);}' +
    '.ca-vp-txt{display:flex;flex-direction:column;min-width:0;}' +
    '.ca-vp-namn{color:#fff;font-size:.78rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
    '.ca-vp-antal{font-size:.64rem;color:rgba(255,255,255,.45);}' +
    '.ca-vp-mono{width:30px;height:30px;flex-shrink:0;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:.62rem;font-weight:800;background:rgba(139,92,246,.22);color:#c4b5fd;border:1.5px solid rgba(139,92,246,.35);}' +
    // Emblemplattan är mindre här än på kortet — rutnätet rymmer fler märken då.
    '.ca-vp .ca-emblem{width:30px;height:30px;padding:4px;border-radius:8px;box-shadow:none;}' +
    '.ca-vp-lista{display:flex;flex-direction:column;gap:5px;padding:1px;}' +
    '.ca-vp-modell{font-size:.78rem;font-weight:600;justify-content:space-between;}.ca-vp-modell small{flex:none;font-size:.72rem;font-weight:600;color:#86efac;white-space:nowrap;}' +
    '.ca-vp-back-rad{display:flex;align-items:center;gap:9px;padding:0 2px 9px;position:sticky;top:0;background:#1a1235;z-index:2;}' +
    '.ca-vp-back{background:none;border:none;color:#a78bfa;font-size:.75rem;font-weight:700;cursor:pointer;font-family:inherit;padding:3px 5px 3px 0;}' +
    '.ca-vp-tom{padding:18px 8px;text-align:center;font-size:.78rem;color:rgba(255,255,255,.45);}';
  (document.body || document.documentElement).appendChild(s);
})();

// Polish-lager: mer glöd + glasmorphism + skiftande lila. Injiceras (som mobil-CSS:en)
// så WP-sidan slipper omklistring; läggs sist i <body> → vinner över snippetens inline-<style>.
(function caPolishCss() {
  if (document.getElementById('ca-polish-css')) return;
  var s = document.createElement('style');
  s.id = 'ca-polish-css';
  s.textContent = [
    // Skiftande lila nyansdrift + aurora-drift för glödlagren
    '@keyframes ca-hue{0%{filter:hue-rotate(-12deg)}50%{filter:hue-rotate(16deg)}100%{filter:hue-rotate(-12deg)}}',
    '@keyframes ca-aurora{from{opacity:.62;transform:scale(1)}to{opacity:1;transform:scale(1.06) translate(1.5%,-1.5%)}}',
    '@keyframes ca-btn-glow{from{box-shadow:0 6px 24px rgba(139,92,246,.5),0 0 40px rgba(167,139,250,.2),inset 0 1px 0 rgba(255,255,255,.25)}to{box-shadow:0 8px 34px rgba(167,139,250,.72),0 0 74px rgba(139,92,246,.4),inset 0 1px 0 rgba(255,255,255,.32)}}',
    '@keyframes ca-sheen{0%,58%{left:-60%}82%,100%{left:130%}}',
    // Hero: glödande lila kant + djupare glow, och en skiftande aurora i ::before
    '#ca-hero{border:1px solid rgba(167,139,250,.28);box-shadow:0 24px 60px rgba(0,0,0,.4),0 0 90px rgba(139,92,246,.22),inset 0 1px 0 rgba(255,255,255,.09);}',
    '#ca-hero h2{text-shadow:0 0 34px rgba(167,139,250,.4);}',
    '#ca-hero::before{',
      'background:',
        'radial-gradient(ellipse at 72% 12%,rgba(139,92,246,.28) 0%,transparent 55%),',
        'radial-gradient(ellipse at 12% 88%,rgba(99,102,241,.2) 0%,transparent 48%),',
        'radial-gradient(ellipse at 88% 92%,rgba(217,70,239,.14) 0%,transparent 50%);',
      'animation:ca-hue 20s ease-in-out infinite,ca-aurora 12s ease-in-out infinite alternate;}',
    // Fält: mer glas + lila fokus-glöd
    // Ingen backdrop-filter på fälten längre (2026-09-27): de ligger ovanpå kortet, som redan
    // har egen glasoskärpa, så deras oskärpa syntes inte - men nio fält räknade om den varje
    // bildruta under scroll. Uppmätt med 4x strypt CPU: 45 -> 61 fps utan backdrop på sidan.
    '.ca-field select,.ca-field input[type="number"]{border-color:rgba(167,139,250,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.06);}',
    '.ca-field input[type="number"]:focus,.ca-field select:focus{border-color:rgba(167,139,250,.7);box-shadow:0 0 0 3px rgba(139,92,246,.28),0 0 34px rgba(167,139,250,.4),inset 0 1px 0 rgba(255,255,255,.1);}',
    // Sök-knapp: ljusare skiftande lila, pulserande glöd + vandrande sheen
    // ca-hue ar BORTTAGEN har, av samma skal som den togs bort fran heron (se kommentaren
    // langre ned): animerad filter:hue-rotate tvingar fram en ny ritning varje bildruta.
    // Uppmatt med 4x strypt CPU: att pausa den ensam gav 32,3 -> 36,5 fps. Knappen behaller
    // sin glod och sitt svep - fargskiftet var det ingen sag men alla betalade for.
    '#ca-btn{position:relative;overflow:hidden;background:linear-gradient(135deg,#a855f7 0%,#8b5cf6 45%,#6366f1 100%);text-shadow:0 1px 8px rgba(30,10,60,.45);animation:ca-btn-glow 2.8s ease-in-out infinite alternate;}',
    '#ca-btn::after{content:"";position:absolute;top:0;left:-60%;width:45%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);transform:skewX(-18deg);pointer-events:none;animation:ca-sheen 5s ease-in-out infinite;}',
    '#ca-btn:hover{box-shadow:0 12px 40px rgba(167,139,250,.7),0 0 80px rgba(139,92,246,.4),inset 0 1px 0 rgba(255,255,255,.3);}',
    // Kort: glasigare + topp-highlight; starkare lila hover-glow på Bil 1
    '.ca-card{backdrop-filter:blur(12px) saturate(140%);-webkit-backdrop-filter:blur(12px) saturate(140%);box-shadow:0 2px 14px rgba(0,0,0,.22),inset 0 1px 0 rgba(255,255,255,.07);}',
    '.ca-card-1:hover{border-color:rgba(139,92,246,.65);box-shadow:0 16px 50px rgba(139,92,246,.3),0 0 54px rgba(167,139,250,.2),inset 0 1px 0 rgba(255,255,255,.08);}',
    '.ca-card-2:hover{box-shadow:0 16px 50px rgba(14,165,233,.24),0 0 50px rgba(56,189,248,.18),inset 0 1px 0 rgba(255,255,255,.08);}',
    '.ca-card-3:hover{box-shadow:0 16px 50px rgba(16,185,129,.22),0 0 50px rgba(52,211,153,.16),inset 0 1px 0 rgba(255,255,255,.08);}',
    // ── Vandrande färgkant, samma grepp som chattpanelens ────────────────────
    // Ringen ritas med conic-gradient + mask-composite och roteras via en registrerad
    // vinkelvariabel. Utan @property går vinkeln inte att animera och kanten står stilla
    // som en statisk färgring — degraderar alltså snyggt i äldre webbläsare.
    // Allt dekorativt pausas nar heron rullat ur bild. Ringar, aurora, vagscen och glod
    // snurrade vidare medan besokaren laste resultaten langre ned - alltsa under den del
    // av besoket som betyder nagot. Uppmatt med 4x strypt CPU: ringar, glod och hue
    // tillsammans kostade 20 fps (32,3 -> 52,6) medan de syntes.
    '.ca-vilar,.ca-vilar *{animation-play-state:paused!important;}',
    // Pseudoelementen följde inte med i regeln ovan: toppytans aurora och färgkant och
    // vägramens två glödlager bor i ::before/::after och animerade vidare ur bild (2026-09-27).
    '.ca-vilar::before,.ca-vilar::after,.ca-vilar *::before,.ca-vilar *::after{animation-play-state:paused!important;}',
    // Under en scroll står allt dekorativt still och vaknar 150 ms efter att den slutat - se
    // caPausVidScroll(). Uppmätt med 4x strypt CPU: 45 fps under scroll, 74 med bara vägscenen
    // pausad och 162 med allt pausat. Ingen ser att en aurora står still en halv sekund.
    'html.ca-scrollar #ca-hero,html.ca-scrollar #ca-hero *,html.ca-scrollar #ca-hero::before,html.ca-scrollar #ca-hero::after,' +
      'html.ca-scrollar #ca-hero *::before,html.ca-scrollar #ca-hero *::after,' +
      'html.ca-scrollar .ca-chip,html.ca-scrollar .ca-chip *,html.ca-scrollar .ca-chip::after,' +
      'html.ca-scrollar #ca-btn,html.ca-scrollar #ca-btn::after,html.ca-scrollar .ca-groq-badge,' +
      'html.ca-scrollar .ca-fab-scen::after,html.ca-scrollar .ca-chat-fab svg,html.ca-scrollar .ca-cmp,html.ca-scrollar .ca-cmp::before,' +
      'html.ca-scrollar .ca-cmp::after,html.ca-scrollar .ca-cmp-titel{animation-play-state:paused!important;}',
    '@property --ca-rim-ang{syntax:"<angle>";initial-value:0deg;inherits:false;}',
    '@keyframes ca-rim{to{--ca-rim-ang:360deg;}}',
    // Hero: hela färgskalan, som chattpanelen. ::before är upptaget av auroran, så ::after.
    '#ca-hero::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;',
      'border-radius:inherit;padding:2px;',
      'background:conic-gradient(from var(--ca-rim-ang),#a78bfa,#38bdf8,#22d3ee,#f472b6,#fbbf24,#a78bfa);',
      '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);',
      'mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);',
      '-webkit-mask-composite:xor;mask-composite:exclude;',
      'opacity:.85;filter:saturate(140%);animation:ca-rim 9s linear infinite;}',
    // Hero-innehållet över ringen — annars målas rubriken under pseudon
    '#ca-hero>*{position:relative;z-index:1;}',
    // Auroran får cyan, rosa och turkos utöver lila så skiftningen syns som färg och
    // inte bara som ljusstyrka (hue-rotate på enbart lila ger nästan ingen upplevd rörelse)
    '#ca-hero::before{',
      'background:',
        'radial-gradient(ellipse at 72% 12%,rgba(139,92,246,.3) 0%,transparent 55%),',
        'radial-gradient(ellipse at 18% 22%,rgba(56,189,248,.17) 0%,transparent 52%),',
        'radial-gradient(ellipse at 12% 88%,rgba(99,102,241,.2) 0%,transparent 48%),',
        'radial-gradient(ellipse at 88% 92%,rgba(244,114,182,.15) 0%,transparent 50%),',
        'radial-gradient(ellipse at 52% 62%,rgba(45,212,191,.1) 0%,transparent 46%);',
      // ca-hue är BORTTAGEN här med flit. Animerad filter:hue-rotate() på den här ytan
      // om-filtrerar hela heron varje bildruta: uppmätt 31,4 → 43,9 fps när den togs bort,
      // klart dyrast av allt på sidan. Den var ett billigt sätt att fejka färgrörelse på en
      // enfärgat lila gradient — överflödig nu när auroran har riktiga färger och ringen
      // ovan ger äkta färgvandring. Kvar på #ca-btn där ytan är liten (mätt till ~1 fps).
      'animation:ca-aurora 12s ease-in-out infinite alternate;}',
    // Korten: ringen håller sig i kortets egen färgfamilj så numreringen 1/2/3 fortfarande
    // går att läsa på färgen. ::before är upptaget av orben, ::after är fritt.
    // Långsammare och svagare än heron — tre samtidiga ringar ska inte stjäla blicken.
    '.ca-card::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;',
      'border-radius:inherit;padding:1.5px;',
      '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);',
      'mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);',
      '-webkit-mask-composite:xor;mask-composite:exclude;',
      'opacity:.55;animation:ca-rim 14s linear infinite;}',
    '.ca-card-1::after{background:conic-gradient(from var(--ca-rim-ang),#8b5cf6,#a78bfa,#c4b5fd,#6366f1,#8b5cf6);}',
    // Förskjutna starter så de tre korten inte pulserar i lockstep
    '.ca-card-2::after{background:conic-gradient(from var(--ca-rim-ang),#0ea5e9,#38bdf8,#67e8f9,#3b82f6,#0ea5e9);animation-delay:-4.6s;}',
    '.ca-card-3::after{background:conic-gradient(from var(--ca-rim-ang),#10b981,#34d399,#6ee7b7,#14b8a6,#10b981);animation-delay:-9.3s;}',
    // Kanten tänds tydligare när man hovrar kortet man läser
    '.ca-card:hover::after{opacity:.95;animation-duration:7s;}',
    // ── Groq-badgen: skenet som sveper fram och tillbaka ─────────────────────
    // Ljuset ligger i ::before med z-index:-1. Badgen har lös text ("Drivs av") som inte går
    // att lyfta med z-index — ett positivt z-index på skenet hade lagt sig ÖVER texten.
    // Negativt z-index målar ovanpå badgens bakgrund men under innehållet, och isolation
    // håller lagret inne i badgen.
    '@keyframes ca-groq-svep{0%{left:-32%}50%{left:96%}100%{left:-32%}}',
    // Färgerna kommer ur Groqs egen SVG: #f43e01 för märket, #f3f3ee för texten. Guldet som
    // låg här förut var husets eget och hörde inte till märket — nu andas plaketten i deras
    // orange i stället, så den ser ut att komma från samma ställe som logotypen i den.
    '@keyframes ca-groq-glod{0%,100%{box-shadow:0 0 16px -8px rgba(244,62,1,.8),inset 0 0 12px -9px rgba(244,62,1,.6)}',
      '50%{box-shadow:0 0 30px -5px rgba(244,62,1,.95),0 0 56px -14px rgba(251,146,60,.7),inset 0 0 18px -8px rgba(251,146,60,.75)}}',
    '.ca-groq-badge{position:relative;overflow:hidden;isolation:isolate;display:inline-flex;',
      'align-items:center;padding:8px 15px;gap:0;text-decoration:none;',
      'border:1px solid rgba(244,62,1,.42);border-radius:14px;',
      'background:linear-gradient(120deg,rgba(244,62,1,.13),rgba(15,12,41,.5) 55%,rgba(244,62,1,.1));',
      'animation:ca-groq-glod 3.4s ease-in-out infinite;transition:transform .16s,border-color .16s;}',
    // Nu när plaketten är en LÄNK ska den svara på att man pekar på den.
    '.ca-groq-badge:hover{transform:translateY(-1px);border-color:rgba(244,62,1,.85);}',
    '.ca-groq-badge:focus-visible{outline:2px solid rgba(244,62,1,.9);outline-offset:3px;}',
    // Logotypen rörs inte: ingen filter, ingen omfärgning, ingen skalning i höjdled. Det är
    // hela poängen med att använda deras fil i stället för en egen tolkning av den.
    '.ca-groq-logo{display:block;height:32px;width:auto;}',
    '.ca-groq-badge::before{content:"";position:absolute;top:-30%;bottom:-30%;left:-32%;width:34%;z-index:-1;',
      'pointer-events:none;border-radius:50%;',
      'background:linear-gradient(90deg,transparent,rgba(244,62,1,.45),rgba(255,214,190,.85),rgba(251,146,60,.45),transparent);',
      'filter:blur(4px);animation:ca-groq-svep 3.4s cubic-bezier(.45,.02,.55,.98) infinite;}',
    // Respektera reduced motion
    '@media(prefers-reduced-motion:reduce){#ca-hero::before,#ca-hero::after,#ca-btn,#ca-btn::after,.ca-card::after,',
      '.ca-groq-badge,.ca-groq-badge::before{animation:none!important;}',
      '.ca-groq-badge::before{display:none;}}'
  ].join('');
  (document.body || document.documentElement).appendChild(s);
})();

/**
 * Formulärets ÖVRE del: samma vandrande färg som bilkorten, och en tydligare läsordning.
 *
 * Heron hade redan en färgring och en aurora, men allt INUTI den var grålila — Demo-raden,
 * elbilspromon, sammanfattningarna och chipsen delade en och samma ton. Bilkorten längre ned
 * skiljer sig däremot åt på färgen (violett, blått, grönt), och det är den skillnaden som
 * saknades uppe i formuläret.
 *
 * Två regler håller det från att bli rörigt:
 *
 * 1. FÄRGEN VANDRAR BARA DÄR MAN KAN GÖRA NÅGOT. Demo-raden, elbilspromon och det valda
 *    chipset lever; notisraderna (Blocket-villkoren, drivmedelssammanfattningen) står stilla
 *    med en tyst färgkant i vänsterkanten. Rör sig allting blir ingenting viktigt.
 * 2. RINGARNA GÅR I OTAKT. Samma grepp som korten: förskjutna negativa delays, annars pulserar
 *    de i lockstep och läser som ett enda blinkande objekt.
 *
 * Ringen återanvänder {@code --ca-rim-ang} och {@code ca-rim} från polishlagret ovan — utan
 * @property står vinkeln stilla och kanten degraderar till en statisk färgring, vilket är ett
 * fullgott utseende i sig.
 *
 * <b>Paint order.</b> Ringen ligger i ::after med z-index 0 och innehållet lyfts till z-index 1.
 * Utan lyftet målas pseudon över texten — samma fälla som en gång tvättade ur bilkortens
 * statiska text när glöden låg i ett absolut ::before.
 *
 * Injiceras i stället för att skrivas i snippeten: WP-sidan är en manuell kopia, och en ren
 * stiländring ska aldrig kräva att den klistras om.
 */
(function caToppCss() {
  if (document.getElementById('ca-topp-css')) return;
  var s = document.createElement('style');
  s.id = 'ca-topp-css';
  // Ringen: en regel, tre värdar. padding = ringens tjocklek, masken skär ur mitten.
  var ring = 'content:"";position:absolute;inset:0;z-index:0;pointer-events:none;'
    + 'border-radius:inherit;padding:2px;'
    + '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);'
    + 'mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);'
    + '-webkit-mask-composite:xor;mask-composite:exclude;';
  s.textContent = [
    // ── Demo-raden: violett, kortens första familj ──────────────────────────
    '#ca-sub-bar{position:relative;isolation:isolate;}',
    '#ca-sub-bar>*{position:relative;z-index:1;}',
    // Färgerna måste spänna över HELA färghjulet för att rörelsen ska gå att se. Första
    // försöket höll varje ring inom en familj (#8b5cf6 → #a78bfa → #c4b5fd → #6366f1) — det är
    // 19 graders färgton totalt, alltså samma lila hela varvet, och en ring som byter mellan
    // fyra nyanser av samma färg mot en lila botten läser som stillastående även när den
    // bevisligen roterar. Heron har alltid spänt violett → cyan → rosa → bärnsten, och det är
    // därför DEN syns. Familjen bor nu i vilken färg ringen VILAR i (violett här, grönt på
    // promon) medan resan går genom hela hjulet.
    // Samma behandling som heron ger sin egen ring: full mättnad och nästan full opacitet.
    // Korten klarar sig på .55 för att de ligger på mörkt glas där en tunn ring redan har stark
    // kontrast — de övre rutorna ligger på heron egen lila botten, och där drunknar samma
    // inställning. Rutorna får också en svag glöd i familjens färg, samma grepp som kortens
    // hover, så ringen lyfter från bakgrunden i stället för att smälta in i den.
    '#ca-sub-bar{background:rgba(15,12,41,.42);box-shadow:0 6px 26px -12px rgba(139,92,246,.75);}',
    '#ca-sub-bar::after{' + ring + 'opacity:.95;filter:saturate(150%);',
      'background:conic-gradient(from var(--ca-rim-ang),#a78bfa,#38bdf8,#22d3ee,#f472b6,#a78bfa);',
      'animation:ca-rim 13s linear infinite;}',
    // Kvotraden byter till bärnsten när sökningarna tar slut (ca-sub-bar-limited). Ringen
    // måste följa med, annars säger kanten fortfarande "allt är som vanligt".
    '#ca-sub-bar.ca-sub-bar-limited::after{',
      'background:conic-gradient(from var(--ca-rim-ang),#f59e0b,#fbbf24,#fcd34d,#f97316,#f59e0b);}',
    // ── Elbilspromon: grön, samma familj som kort 3 och som rutans egen text ─
    '#ca-ev-promo{position:relative;isolation:isolate;}',
    '#ca-ev-promo>*{position:relative;z-index:1;}',
    '#ca-ev-promo{background:rgba(15,12,41,.42);box-shadow:0 6px 26px -12px rgba(16,185,129,.7);}',
    '#ca-ev-promo::after{' + ring + 'opacity:.95;filter:saturate(150%);',
      'background:conic-gradient(from var(--ca-rim-ang),#34d399,#22d3ee,#a3e635,#2dd4bf,#34d399);',
      'animation:ca-rim 13s linear infinite;animation-delay:-4.4s;}',
    // ── Det valda chipset: blått, kortens andra familj ───────────────────────
    // Bara det AKTIVA chipset ringas. Ringar på alla fem hade gjort valet omöjligt att se —
    // det är skillnaden mot grannarna som bär informationen, inte glansen i sig.
    '.ca-chip{position:relative;}',
    '.ca-chip-aktiv{isolation:isolate;}',
    '.ca-chip-aktiv>*{position:relative;z-index:1;}',
    '.ca-chip-aktiv::after{' + ring + 'opacity:.85;padding:1.5px;',
      'background:conic-gradient(from var(--ca-rim-ang),#38bdf8,#c4b5fd,#f472b6,#22d3ee,#38bdf8);',
      'animation:ca-rim 12s linear infinite;animation-delay:-3s;}',
    // ── Notisraderna: ingen låda alls, bara en färgkant ──────────────────────
    // De två raderna låg i varsin grå platta i exakt samma bredd och ton som fälten ovanför,
    // fast de inte går att ändra i — formuläret läste som nio likadana slabbar i rad. Utan
    // bakgrund faller de tillbaka dit de hör hemma: en anteckning intill det de förklarar.
    '#ca-fuel-sum{background:none;border:none;border-left:2px solid rgba(56,189,248,.55);',
      'border-radius:0;padding:2px 0 2px 11px;}',
    '.ca-blocket-note{font-size:.76rem;line-height:1.45;color:#8b93a7;',
      'padding:2px 0 2px 11px;border-left:2px solid rgba(167,139,250,.45);}',
    '.ca-blocket-note b{color:rgba(226,232,240,.85);font-weight:700;}',
    // ── Rubrikerna i samma ton ───────────────────────────────────────────────
    // "SNABBSTART" satt på .45 och .7rem medan "BILKATEGORI" satt på .65 och .78rem — samma
    // sorts rubrik i två olika styrkor, vilket läser som två olika nivåer utan att vara det.
    // Ett litet färgstreck före varje rubrik: sektionerna går att räkna i förbifarten, och
    // strecket knyter ihop rubrikerna med ringarnas palett. Inline-element i flödet, inte en
    // absolut pseudo — en sådan hade lagt sig över etiketten i stället för bredvid den.
    '#ca-hero .ca-field>label::before{content:"";display:inline-block;',
      'width:3px;height:.72em;margin-right:8px;vertical-align:-1px;border-radius:2px;',
      'background:linear-gradient(180deg,#a78bfa,#38bdf8);}',
    // ── Lodrät rytm: avstånd som grupperar i stället för att radas upp ───────
    // Allt utom rubriken låg på 16 px, vilket gör att ögat inte ser var ett stycke slutar och
    // nästa börjar. Nu är det tätt INOM en grupp och luftigt MELLAN dem. Marginaler mellan
    // syskon kollapsar, så talen nedan är avstånd och inte summor.
    '#ca-hero .ca-sub{margin-bottom:26px;}',
    '#ca-hero #ca-sub-bar{margin-bottom:11px;}',   // hör ihop med promon under
    '#ca-hero #ca-ev-promo{margin-bottom:26px;}',  // slut på "om tjänsten", början på formuläret
    '#ca-hero .ca-grid{margin-bottom:18px;}',
    // Tomma rutnät bär fortfarande sin marginal och lämnar luft mitt i formuläret
    '#ca-hero .ca-grid:empty{margin-bottom:0;}',
    // Notisen sitter ihop med fältet den förklarar, inte mitt emellan två
    '#ca-hero #ca-usedcar-note{margin-top:-6px;}',
    '#ca-hero #ca-fuel-sum{margin:0 0 18px;}',
    '#ca-hero #ca-fler-btn{margin-bottom:20px;}',
    // ── De två raderna sveps igenom när de kommer i bild ────────────────────
    // Ljuset ligger i ::before (ringen har ::after) och går EN gång per sidladdning, inte i
    // loop: en slinga i ögonvrån blir en flimrande skylt, medan ett svep som passerar när
    // raden dyker upp läser som att den slås på. Raderna får sitt svep 0,16 s isär så det
    // känns som en enda rörelse nedför sidan och inte som två samtidiga blixtar.
    //
    // Rutan lutar 14 grader, är suddad och bredare än sin bana, så kanterna aldrig går att
    // urskilja som en rektangel. Innehållet ligger på z-index 1, så ljuset passerar BAKOM
    // texten — samma paint order som ringen.
    '@keyframes ca-svep{from{transform:translateX(-130%) skewX(-14deg)}to{transform:translateX(340%) skewX(-14deg)}}',
    '#ca-sub-bar::before,#ca-ev-promo::before{content:"";position:absolute;top:-25%;bottom:-25%;',
      'left:0;width:40%;z-index:0;pointer-events:none;opacity:0;border-radius:44%;filter:blur(6px);',
      'background:linear-gradient(90deg,transparent,rgba(255,255,255,.44),rgba(196,181,253,.34),transparent);}',
    '#ca-sub-bar.ca-svept::before{opacity:1;animation:ca-svep 1.05s cubic-bezier(.36,0,.2,1) both;}',
    // Promons svep bär dess egen gröna ton, samma logik som ringarnas familjer.
    '#ca-ev-promo.ca-svept::before{opacity:1;animation:ca-svep 1.05s cubic-bezier(.36,0,.2,1) .16s both;',
      'background:linear-gradient(90deg,transparent,rgba(255,255,255,.4),rgba(110,231,183,.36),transparent);}',
    // Raden lyfter sig samtidigt en aning — svepet ensamt läser som en reflex, svepet plus
    // lyftet läser som att raden landar.
    '#ca-sub-bar.ca-svept,#ca-ev-promo.ca-svept{animation:ca-svep-lyft .5s cubic-bezier(.22,1,.36,1) both;}',
    '#ca-ev-promo.ca-svept{animation-delay:.16s;}',
    '@keyframes ca-svep-lyft{from{transform:translateY(7px);opacity:.35}to{transform:none;opacity:1}}',
    // ── Chipsen på mobil: tre per rad, som mobillagret redan syftade till ───
    // minmax(78px,1fr) skulle ge "tre jämnbreda chips även på en 360 px-skärm", men på 390 px
    // ryms fyra — och med fem kategorier blir raderna 4+1 med en ensam Småbil under. 95 px
    // tvingar fram tre kolumner och därmed 3+2, medan laddare-gruppens två chips fortfarande
    // får en halva var (auto-fit skapar aldrig fler kolumner än det finns barn).
    '@media(max-width:520px){#ca-wrap .ca-chips{grid-template-columns:repeat(auto-fit,minmax(82px,1fr));}}',
    // Reduced motion: ringarna står kvar som statiska färgkanter, bara rörelsen tas bort.
    '@media(prefers-reduced-motion:reduce){#ca-sub-bar::after,#ca-ev-promo::after,',
      '.ca-chip-aktiv::after,#ca-sub-bar.ca-svept,#ca-ev-promo.ca-svept,',
      '#ca-sub-bar.ca-svept::before,#ca-ev-promo.ca-svept::before{animation:none!important;}',
      '#ca-sub-bar::before,#ca-ev-promo::before{display:none;}}'
  ].join('');
  (document.body || document.documentElement).appendChild(s);
})();

// Jämförelsetabellens eget lager: glas, glöd och skiftande färg. Injiceras av samma skäl som
// polish-lagret ovan — WP-sidan är en manuell kopia och ska slippa klistras om för en ren
// stiländring. Klasser i stället för inline-stilar här: hover, sticky kolumn, animation och
// ::before/::after går inte att sätta inline, och tabellen har fler celler än något annat på
// sidan (rader × bilar) — inline hade blåst upp markupen i onödan.
(function caCompareCss() {
  if (document.getElementById('ca-compare-css')) return;
  var s = document.createElement('style');
  s.id = 'ca-compare-css';
  s.textContent = [
    '@keyframes ca-cmp-in{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}',
    '@keyframes ca-cmp-aurora{0%{transform:translate(0,0) scale(1);opacity:.7}50%{transform:translate(2.5%,-2%) scale(1.09);opacity:1}100%{transform:translate(0,0) scale(1);opacity:.7}}',
    '@keyframes ca-cmp-shift{to{background-position:200% 50%}}',
    // Stapeln fylls VÄNSTER→HÖGER med clip-path och inte med scaleX: en skalad stapel drar
    // ihop segmenten och färgfälten glider på plats, medan clip-path avtäcker dem där de
    // hör hemma. Glimten sveper förbi en gång efteråt, glöden andas sedan vidare.
    '@keyframes ca-cmp-fyll{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}',
    '@keyframes ca-cmp-glimt{from{transform:translateX(-130%)}to{transform:translateX(360%)}}',
    '@keyframes ca-cmp-glod{0%,100%{box-shadow:inset 0 1px 3px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.05),0 0 16px -7px rgba(167,139,250,.85)}' +
      '50%{box-shadow:inset 0 1px 3px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.09),0 0 28px -4px rgba(167,139,250,.95)}}',
    '@keyframes ca-cmp-puls{0%,100%{opacity:.55}50%{opacity:1}}',
    // ── Rutan ────────────────────────────────────────────────────────────────
    // isolation:isolate håller aurorans och ringens z-index inne i rutan — utan den
    // kryper de över det som ligger ovanför i det fria jämförelseflödet.
    '.ca-cmp{position:relative;margin-top:40px;border-radius:20px;overflow:hidden;overflow:clip;isolation:isolate;' +
      'background-color:#2a1f63;' +
      'background-image:linear-gradient(155deg,var(--ca-cmp-f1,rgba(139,92,246,.30)),' +
        'var(--ca-cmp-f2,rgba(56,189,248,.22)) 48%,var(--ca-cmp-f3,rgba(236,72,153,.16)));' +
      'border:1px solid rgba(167,139,250,.2);' +
      'box-shadow:0 26px 64px -22px rgba(0,0,0,.6),0 0 80px -34px rgba(139,92,246,.55),inset 0 1px 0 rgba(255,255,255,.07);}',
    // Aurora bakom allt: tre färgfält som driver långsamt. Färgerna är OLIKA (lila/cyan/rosa)
    // så rörelsen läses som färg och inte bara som ljusstyrka — samma lärdom som heron gav.
    '.ca-cmp::before{content:"";position:absolute;inset:-25%;z-index:0;pointer-events:none;' +
      'background:radial-gradient(ellipse at 22% 0%,var(--ca-cmp-f1,rgba(139,92,246,.3)),transparent 55%),' +
      'radial-gradient(ellipse at 86% 12%,var(--ca-cmp-f2,rgba(56,189,248,.22)),transparent 52%),' +
      'radial-gradient(ellipse at 62% 100%,var(--ca-cmp-f3,rgba(236,72,153,.16)),transparent 55%);' +
      'animation:ca-cmp-aurora 17s ease-in-out infinite;}',
    // Vandrande färgkant, samma grepp (och samma registrerade vinkel) som heron och korten.
    '.ca-cmp::after{content:"";position:absolute;inset:0;z-index:5;pointer-events:none;' +
      'border-radius:inherit;padding:1.5px;' +
      'background:conic-gradient(from var(--ca-rim-ang),#a78bfa,#38bdf8,#22d3ee,#f472b6,#fbbf24,#a78bfa);' +
      '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);' +
      'mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);' +
      '-webkit-mask-composite:xor;mask-composite:exclude;' +
      'opacity:.7;}',
    '.ca-cmp>*{position:relative;z-index:1;}',
    // ── Rubrikraden ──────────────────────────────────────────────────────────
    '.ca-cmp-head{display:flex;align-items:center;gap:9px;flex-wrap:wrap;padding:16px 18px 13px;border-bottom:1px solid rgba(255,255,255,.07);}',
    '.ca-cmp-titel{font-size:.74rem;font-weight:800;text-transform:uppercase;letter-spacing:.12em;' +
      'background:linear-gradient(90deg,#c4b5fd,#7dd3fc,#f9a8d4,#c4b5fd);background-size:200% 100%;' +
      '-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;' +
      'animation:ca-cmp-shift 9s linear infinite;}',
    // Utan background-clip:text blir texten OSYNLIG i stället för ofärgad — fallbacken är
    // alltså inte kosmetisk, den är skillnaden mellan en rubrik och ingen rubrik.
    '@supports not ((background-clip:text) or (-webkit-background-clip:text)){' +
      '.ca-cmp-titel{color:#c4b5fd;-webkit-text-fill-color:#c4b5fd;background:none;animation:none;}}',
    '.ca-cmp-ev{display:inline-flex;align-items:center;gap:5px;font-size:.66rem;font-weight:700;' +
      'letter-spacing:.05em;text-transform:uppercase;color:#7dd3fc;padding:3px 10px;border-radius:999px;' +
      'background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.32);' +
      'box-shadow:0 0 18px -5px rgba(56,189,248,.85),inset 0 1px 0 rgba(255,255,255,.08);}',
    '.ca-cmp-ev i{font-style:normal;animation:ca-cmp-puls 2.4s ease-in-out infinite;}',
    '.ca-cmp-legend{margin-left:auto;font-size:.67rem;color:rgba(226,232,240,.42);white-space:nowrap;}',
    '.ca-cmp-legend b{color:#fbbf24;font-weight:700;text-shadow:0 0 10px rgba(251,191,36,.8);}',
    '@media(max-width:640px){.ca-cmp-legend{margin-left:0;}}',
    // ── Bilderna i jämförelsen ───────────────────────────────────────────────
    // Samma tre nyanser som bilarnas, ett steg djupare: de ljusa (#a78bfa, #38bdf8, #34d399) gick
    // inte att skilja åt vid röd-grön färgblindhet. Talen skrivs i vitt, färgen sitter i pricken.
    '.ca-ton-0{--ca-ton:#8b5cf6;}.ca-ton-1{--ca-ton:#0ea5e9;}.ca-ton-2{--ca-ton:#10b981;}',
    '.ca-rum{padding:18px 18px 8px;background:radial-gradient(90% 70% at 50% 100%,rgba(99,102,241,.28),transparent 75%),rgba(13,10,38,.55);}',
    '.ca-rum-bilar{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 10px;margin-bottom:18px;}',
    '#ca-wrap .ca-rum-bil,.ca-rum-bil{display:flex;align-items:center;gap:9px;min-height:44px;margin:0;padding:6px 14px 6px 8px;border-radius:12px;cursor:pointer;text-align:left;' +
      'font:inherit;font-size:.82rem;font-weight:700;line-height:1.25;color:#fff;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-bottom:3px solid var(--ca-ton);transition:background .2s,transform .2s;}',
    '.ca-rum-bil small{display:block;font-size:.68rem;font-weight:600;color:rgba(226,232,240,.7);}',
    '.ca-rum-bil .ca-emblem,.ca-rum-bil .ca-cmp-mono{width:30px;height:30px;padding:3px;border-radius:8px;}',
    '.ca-rum-bil:hover{background:rgba(255,255,255,.13);transform:translateY(-2px);}.ca-rum-bil:focus-visible,.ca-cmp-fall:focus-visible{outline:2px solid #fff;outline-offset:2px;}',
    '.ca-rum-golv{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;perspective:1300px;}',
    '.ca-rum-kub{box-sizing:border-box;flex:0 1 calc((100% - 28px)/3);min-width:0;margin:0;padding:13px 12px 12px;border-radius:16px;' +
      'background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.1);transition:transform .45s cubic-bezier(.22,1,.36,1),border-color .25s;}',
    '.ca-rum-kub figcaption{text-align:center;margin:0;}.ca-rum-kub figcaption b{display:block;font-size:.88rem;color:#fff;}',
    '.ca-rum-kub figcaption span{font-size:.7rem;color:rgba(226,232,240,.68);}',
    // Bilderna (caFigur): färgen är bilens, storleken är talet.
    '.ca-rum-scen{margin-top:8px;}.ca-fig-svg{display:block;width:100%;height:auto;overflow:visible;}',
    '.ca-fig{transition:opacity .25s;}.ca-fig-golv{fill:rgba(0,0,0,.3);}.ca-fig-tom{fill:none;stroke:rgba(226,232,240,.45);stroke-width:1.5;stroke-dasharray:4 4;}',
    '.ca-fig-vag{fill:#2b2752;}.ca-fig-vinter{fill:#40507e;}.ca-fig-mittlinje{fill:none;stroke:rgba(255,255,255,.42);stroke-width:1.6;stroke-dasharray:9 8;}',
    '.ca-fig-spar{fill:none;stroke:var(--ca-ton);stroke-width:7;stroke-linecap:round;opacity:.75;stroke-dasharray:100;}',
    '.ca-fig-bil{transition:transform 1.2s cubic-bezier(.22,1,.36,1) calc(var(--i)*140ms);}.ca-fig-bil circle{fill:#0d0a26;stroke:#e2e8f0;stroke-width:1.6;}',
    '.ca-fig-kaross{fill:color-mix(in srgb,var(--ca-ton) 72%,#fff);stroke:#0d0a26;stroke-width:1;}.ca-fig-ruta{fill:#0d0a26;opacity:.75;}.ca-fig-flinga{fill:none;stroke:#e0f2fe;stroke-width:1.2;stroke-linecap:round;opacity:.8;}',
    '.ca-fig-bage{fill:none;stroke:rgba(255,255,255,.13);stroke-width:18;stroke-linecap:round;}.ca-fig-streck{stroke:rgba(255,255,255,.4);stroke-width:1.6;}.ca-fig-nav{fill:#e2e8f0;stroke:#0d0a26;stroke-width:3;}',
    '.ca-fig-visare{transform:rotate(var(--v));transition:transform 1.3s cubic-bezier(.3,1.5,.5,1) calc(var(--i)*140ms);fill:var(--ca-ton);}.ca-fig-visare circle{stroke:#fff;stroke-width:2;}',
    '.ca-fig-glas{fill:rgba(255,255,255,.07);}.ca-fig-kant{fill:none;stroke:color-mix(in srgb,var(--ca-ton) 60%,#fff);stroke-width:2;stroke-linejoin:round;}',
    '.ca-fig-niva{fill:var(--ca-ton);transition:transform 1.1s cubic-bezier(.22,1,.36,1) calc(var(--i)*140ms);}',
    '.ca-fig-pop{transform-box:fill-box;transform-origin:50% 100%;transition:transform .45s cubic-bezier(.3,1.5,.5,1),opacity .2s;transition-delay:calc(var(--k)*55ms);}',
    '.ca-fig-vaska{fill:var(--ca-ton);stroke:color-mix(in srgb,var(--ca-ton) 55%,#fff);stroke-width:1.2;}.ca-fig-rem{fill:none;stroke:rgba(13,10,38,.45);stroke-width:3;}.ca-fig-handtag{fill:none;stroke:#e2e8f0;stroke-width:2.4;}',
    '.ca-fig-mynt path{fill:color-mix(in srgb,var(--ca-ton) 65%,#0d0a26);}.ca-fig-mynt ellipse{fill:color-mix(in srgb,var(--ca-ton) 78%,#fff);stroke:var(--ca-ton);stroke-width:1.2;}',
    '.ca-fig-pase{fill:var(--ca-ton);stroke:color-mix(in srgb,var(--ca-ton) 55%,#fff);stroke-width:1.5;stroke-linejoin:round;}.ca-fig-snore{fill:none;stroke:#fbbf24;stroke-width:4.5;stroke-linecap:round;}',
    '.ca-fig-kr{fill:#fff;font-size:21px;font-weight:800;text-anchor:middle;}.ca-fig-kr-liten{fill:#0d0a26;font-size:10px;}',
    '.ca-rum-tal{display:grid;grid-template-columns:repeat(var(--ca-n),1fr);gap:4px;margin-top:8px;}',
    '.ca-rum-tal span{display:flex;align-items:center;justify-content:center;gap:4px;font-size:.84rem;font-weight:700;color:#fff;white-space:nowrap;font-variant-numeric:tabular-nums;transition:opacity .25s;}',
    '.ca-rum-tal span::before{content:"";width:8px;height:8px;border-radius:3px;flex:none;background:var(--ca-ton);}',
    '.ca-rum-tal em{order:3;font-style:normal;font-size:.76rem;color:#fbbf24;}',
    // Pekar man på en bil tonas de andra ner i alla bilder på en gång.
    '.ca-cmp[data-hov="0"] .ca-fig:not([data-kol="0"]),.ca-cmp[data-hov="1"] .ca-fig:not([data-kol="1"]),.ca-cmp[data-hov="2"] .ca-fig:not([data-kol="2"]){opacity:.2;}',
    '.ca-cmp[data-hov="0"] .ca-rum-tal span:not([data-kol="0"]),.ca-cmp[data-hov="1"] .ca-rum-tal span:not([data-kol="1"]),.ca-cmp[data-hov="2"] .ca-rum-tal span:not([data-kol="2"]){opacity:.4;}',
    '@media(min-width:800px){.ca-rum-kub:nth-child(3n+1){transform:rotateY(9deg);}.ca-rum-kub:nth-child(3n){transform:rotateY(-9deg);}.ca-rum-kub:hover{transform:translateZ(26px);border-color:rgba(167,139,250,.55);}}',
    '@media(max-width:799px){.ca-rum{padding:14px 10px 6px;}.ca-rum-golv{gap:10px;}.ca-rum-kub{flex-basis:calc((100% - 10px)/2);padding:11px 6px 10px;}' +
      '.ca-rum-tal span{font-size:.76rem;gap:3px;}.ca-rum-tal span::before{width:6px;height:6px;}}',
    '@media(max-width:520px){.ca-rum-tal span{gap:1px;padding-bottom:3px;border-bottom:3px solid var(--ca-ton);font-size:.72rem;}.ca-rum-tal span::before{display:none;}.ca-rum-tal em{font-size:.6rem;}' +
      '.ca-rum-bilar{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;}' +
      '#ca-wrap .ca-rum-bil,.ca-rum-bil{flex-direction:column;justify-content:flex-start;gap:5px;padding:8px 4px;text-align:center;font-size:.74rem;overflow-wrap:anywhere;}}',
    '.ca-cmp-fall{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:48px;margin:0;padding:10px;border:0;cursor:pointer;font:inherit;font-size:.84rem;font-weight:700;color:#ddd6fe;background:rgba(13,10,38,.55);}',
    '.ca-cmp-fall:hover{color:#fff;background:rgba(40,30,96,.7);}',
    '.ca-cmp-fall i{width:8px;height:8px;margin-top:-4px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .2s;}',
    '.ca-cmp-fall[aria-expanded="true"] i{transform:rotate(225deg);margin-top:4px;}',
    '@media(prefers-reduced-motion:reduce){.ca-fig *,.ca-rum-kub,.ca-rum-bil,.ca-cmp-fall i{transition:none;}}',
    // ── Tabellen ─────────────────────────────────────────────────────────────
    '.ca-cmp-mono{width:32px;height:32px;flex-shrink:0;border-radius:9px;display:flex;align-items:center;' +
      'justify-content:center;font-size:.66rem;font-weight:800;letter-spacing:.02em;color:var(--ca-acc,#a78bfa);' +
      'background:rgba(255,255,255,.06);border:1.5px solid var(--ca-acc,#a78bfa);' +
      'box-shadow:0 0 14px -4px var(--ca-acc,#a78bfa),inset 0 1px 0 rgba(255,255,255,.08);}',
    // ── Värdena ──────────────────────────────────────────────────────────────
    '.ca-cmp-chip{display:inline-block;font-size:.76rem;font-weight:700;padding:3px 10px;border-radius:999px;' +
      'white-space:nowrap;color:#f1f5f9;border:1px solid rgba(255,255,255,.1);' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.08);transition:transform .16s,box-shadow .16s;}',
    '.ca-cmp-tom{color:rgba(255,255,255,.22);}',
    '.ca-cmp-pris{color:#a5f3fc;font-weight:700;font-size:.85rem;text-shadow:0 0 14px rgba(165,243,252,.4);}',
    '.ca-cmp-lank{color:#7dd3fc;font-size:.82rem;font-weight:700;text-decoration:none;' +
      'border-bottom:1px solid rgba(125,211,252,.3);transition:color .16s,text-shadow .16s,border-color .16s;}',
    '.ca-cmp-lank:hover{color:#bae6fd;text-shadow:0 0 14px rgba(125,211,252,.85);border-color:rgba(125,211,252,.75);}',
    '.ca-cmp-lista{margin:0;padding-left:15px;}',
    '.ca-cmp-lista li{font-size:.78rem;line-height:1.45;color:rgba(226,232,240,.78);margin-bottom:3px;}',
    '.ca-cmp-lista li::marker{color:rgba(167,139,250,.75);}',
    '.ca-cmp-minus{color:#fca5a5;font-size:.8rem;line-height:1.45;}',
    '.ca-cmp-cit{font-size:.79rem;line-height:1.5;color:rgba(226,232,240,.78);font-style:italic;}',
    '.ca-cmp-txt{font-size:.79rem;color:rgba(226,232,240,.78);}',
    '.ca-cmp-sub{display:block;font-size:.7rem;color:rgba(226,232,240,.45);margin-top:2px;}',
    '.ca-cmp-stjarnor{font-size:.98rem;letter-spacing:.06em;color:#fcd34d;text-shadow:0 0 14px rgba(252,211,77,.55);}',
    '.ca-cmp-opt{display:inline-block;font-size:.72rem;color:rgba(226,232,240,.7);background:rgba(255,255,255,.06);' +
      'border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:2px 9px;margin:2px 3px 2px 0;}',
    '.ca-cmp-hjalp{border-bottom:1px dotted rgba(255,255,255,.35);cursor:help;}',
    // ── TCO-ringarna ─────────────────────────────────────────────────────────
    '.ca-cmp-tco{padding:15px 18px 17px;border-top:1px solid rgba(255,255,255,.07);}',
    '.ca-cmp-tco-rub{font-size:.64rem;font-weight:800;text-transform:uppercase;letter-spacing:.11em;' +
      'color:rgba(167,139,250,.8);margin-bottom:11px;text-shadow:0 0 16px rgba(167,139,250,.45);}',
    '.ca-ringar{display:flex;flex-wrap:wrap;justify-content:center;gap:16px 34px;}.ca-ring{margin:0;width:190px;max-width:44%;text-align:center;}',
    '.ca-ring-hjul{position:relative;}.ca-ring svg{display:block;width:100%;height:auto;}.ca-ring circle{fill:none;stroke-width:5.2;transition:stroke-width .2s;}.ca-ring circle:hover{stroke-width:6.4;}',
    '.ca-ring-mitt{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;pointer-events:none;}.ca-ring-mitt b{font-size:.86rem;color:#fff;white-space:nowrap;font-variant-numeric:tabular-nums;}',
    '.ca-ring-mitt .ca-emblem,.ca-ring-mitt .ca-cmp-mono{width:34px;height:34px;padding:4px;border-radius:9px;}',
    '.ca-ring figcaption{display:flex;flex-direction:column;align-items:center;gap:5px;margin-top:8px;font-size:.82rem;font-weight:700;line-height:1.3;color:#fff;}',
    '.ca-cmp-lag{font-size:.6rem;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#fbbf24;' +
      'background:rgba(251,191,36,.13);border:1px solid rgba(251,191,36,.4);border-radius:999px;padding:1px 8px;' +
      'white-space:nowrap;box-shadow:0 0 16px -5px rgba(251,191,36,.95);}',
    '.ca-cmp-legend-rad{display:flex;flex-wrap:wrap;gap:8px 14px;justify-content:center;margin-top:16px;}',
    '.ca-cmp-leg{display:inline-flex;align-items:center;gap:6px;font-size:.76rem;color:rgba(226,232,240,.8);}',
    '.ca-cmp-prick{width:9px;height:9px;border-radius:3px;flex-shrink:0;box-shadow:0 0 9px -1px currentColor;}',
    // Mobil (2026-09-27): etikettkolumnen tog ~40 % av bredden - långa ord som
    // "Expertrecension" och "batterialternativ" tvingade den bredare än de 118 px regeln bad om,
    // så bara drygt en bil syntes och ingenting sa att det fanns fler att svepa till. Priserna
    // bröts dessutom i "329 000" / "kr →". Nu: 92 px med avstavning, priser på en rad, och en
    // tonad högerkant som visar att tabellen fortsätter (bort när man nått sista bilen).
    '@media(max-width:520px){.ca-ringar{gap:16px 12px;}.ca-ring{max-width:46%;}.ca-ring-mitt{gap:3px;}.ca-ring-mitt b{font-size:.7rem;}.ca-ring-mitt .ca-emblem,.ca-ring-mitt .ca-cmp-mono{width:26px;height:26px;padding:3px;}' +
      '.ca-cmp{margin-top:28px;border-radius:16px;}' +
      '}',
    // animation:none tar bort clip-path-fyllningen också, och då står stapeln helt framme
    // direkt — den slocknar alltså inte, den slutar bara röra sig.
    '@media(prefers-reduced-motion:reduce){.ca-cmp,.ca-cmp::before,.ca-cmp::after,.ca-cmp-titel,.ca-cmp-ev i,' +
      '.ca-cmp-rad{animation:none!important;}.ca-ring circle{transition:none;}}'
  ].join('');
  (document.body || document.documentElement).appendChild(s);
})();

// Dagsaktuella bränslepriser från Bilresa-backenden (6 h localStorage-cache) —
// används i ägandekostnadskalkylen; värdena nedan är fallback om API:et inte svarar
var CA_FUEL_PRICES = { bensin: 18, diesel: 17.5 };
(function caLoadFuelPrices() {
  try {
    var c = localStorage.getItem('ca_fuel_prices');
    if (c) {
      var o = JSON.parse(c);
      if (Date.now() - o.ts < 6 * 60 * 60 * 1000) { CA_FUEL_PRICES = o.p; return; }
    }
  } catch(e) {}
  fetch('https://bilresa.onrender.com/api/fuel-price')
    .then(function(r) { return r.json(); })
    .then(function(d) {
      if (d && d.bensin95 > 0) {
        CA_FUEL_PRICES = { bensin: d.bensin95, diesel: (d.diesel > 0 ? d.diesel : 17.5) };
        try { localStorage.setItem('ca_fuel_prices', JSON.stringify({ ts: Date.now(), p: CA_FUEL_PRICES })); } catch(e) {}
      }
    })
    .catch(function() { /* fallback-priserna räcker */ });
})();

var caHasSearched = false;
var caInitialValues = {};
var caCurrentRecs = null, caKortRecs = null;   // caKortRecs är bilarna som korten visar just nu
var caSavedFromServer = [];
var caCurrentKm = 15000;
var caCurrentCategory = '';
// Sätts av sökningen när servern inte hittade en enda bil inom budgettaket
var caBudgetShortfall = null;
var caNarrowCriteria = null;   // {kvar, krav[]} nar vakterna gallrat bort bilar utan budgetdom
var caShortfallBudget = 0;
var caShortfallMaxAge = null;
var caShortfallNewCar = false;   // nybilssök: siffran är ett nypris, inte ett annonspris
var caShortfallPayload = null;   // preferenserna sökningen använde, för alternativuppslaget
var caIsLeasing = false;
var caKopBudget = 200000;
var caLeasingBudget = 3000;
var caLoadingMessages = [
  'AI:n analyserar dina behov…',
  'Kollar Bilprovningens statistik…',
  'J\xe4mf\xf6r driftkostnader…',
  'S\xf6ker p\xe5 svenska marknaden…',
  'V\xe4ger pris mot tillf\xf6rlitlighet…',
  'H\xe4mtar v\xe4lrecenserade alternativ…'
];
var caLoadingInterval = null;

var CA_HISTORY_KEY = 'ca-history';
var CA_HISTORY_MAX = 5;
var CA_CAT_NAMES = { smaabil: 'Sm\xe5bil', familjebil: 'Familjebil', elbil: 'Elbil', suv: 'SUV', laddhybrid: 'Laddhybrid' };

/**
 * Kategorivärden som inte längre finns i formuläret, översatta till det som ersatte dem.
 *
 * Ekonomibil slogs ihop med Småbil 2026-08-10, men värdet lever kvar i tre lager utanför vår
 * kontroll: delade länkar (?category=ekonomibil), localStorage hos alla som sökt förut, och
 * sparade sökningar i databasen. Utan översättningen sätts <select> till ett värde som inte
 * finns, och då blir fältet TOMT — samma fel som usage=familj gav i en delad länk 2026-08-10.
 */
var CA_CAT_ALIAS = { ekonomibil: 'smaabil' };
function caCanonCat(v) { return (v && CA_CAT_ALIAS[v]) || v; }

/**
 * Loggar ett svalt fel i stället för att tiga.
 *
 * Återställningsfunktionerna (sparad sökning, localStorage, URL-parametrar) ligger i ett enda
 * try/catch, så ett saknat element avbryter mitt i och lämnar formuläret HALVT ifyllt — utan
 * ett ljud. Det hände på riktigt 2026-08-10 när bagagefältet skulle återställas: kategorin hann
 * sättas, resten inte, och fixen såg trasig ut fast den var korrekt. Samma sorts tystnad gjorde
 * både AI:ns påhittade Blocket-siffra och rate limit-felet svåra att hitta samma dag.
 *
 * console.warn och inte throw: en trasig sparad sökning ska inte fälla hela sidan.
 */
function caWarn(vad, e) {
  try { console.warn('CarAdvice: ' + vad + ' avbröts — formuläret kan vara halvt ifyllt', e); } catch (x) {}
}
var CA_FUEL_NAMES = { bensin: 'Bensin', diesel: 'Diesel', hybrid: 'Hybrid' };
var CA_TRANSMISSION_NAMES = { manuell: 'Manuell', automat: 'Automat' };
// Kategorierna där budgeten kan gå FÖRBI segmentet — gränsen OCH rådet står på ett ställe.
// Varningen läste förut sitt eget tak (200 000/150 000) medan budgetrutan bytte nivå först vid
// 249 000/199 000. I glappet varnade den ena för att budgeten var för hög medan den andra sa
// att den räckte till precis rätt bil ("Ekonomibil brukar kosta max 200 000 kr" ovanför
// "Här räcker budgeten till en fabriksny småbil"), och de pekade dessutom vidare till olika
// kategorier — varningen till laddhybrid, rutan till elbil.
// Taket ligger PÅ reglagets rutnät (steg om 25 000 kr): 249 000 gick aldrig att ställa in och
// hade bara visats som en udda siffra i varningstexten.
var CA_OVER_CATEGORY = {
  // Ekonomibil och Småbil slogs ihop 2026-08-10: de överlappade redan i appens egen text
  // ("Prisvärda småbilar — Sandero, Fiesta, Fabia, Polo, Yaris" mot "Stadsbilar — up!, C1,
  // Picanto, Aygo"), och skillnaden supermini/stadsbil är inget en köpare väljer på. Småbil
  // överlevde: 85 av 89 insikter bar redan den etiketten, och namnet är konkret — "ekonomibil"
  // är en känsla om driftkostnad som lika gärna kan gälla en begagnad Passat.
  // Taket ärvdes från ekonomibil (250 000), eftersom den sammanslagna kategorin rymmer
  // superminis och inte bara stadsbilar.
  smaabil:    { over: 250000, byt: 'familjebil, SUV eller elbil' }
};

// ── Burnouten under sökningen ────────────────────────────────────────────────
// Den valda bilen står och river gummi, drar iväg förbi andra bilar och bromsar in igen, varv på varv tills svaret kommer.
//
// caBurnLage är hela förloppet som en ren funktion av tiden. Allt annat läser den: landskapets fart, hjulen, röken,
// varvräknaren och hur bilen lutar. Landskapet är CSS-animationer, och de får farten genom playbackRate, så att
// kompositorn fortfarande gör jobbet. Röken ritas på en canvas med tre färdiga puffar som bara skalas.
var CA_BURN_VARV = 9;

/** Läget efter s sekunder: fart (1 = lugn körning), spinn (bakhjulet, 0-1), varv (0-1) och lutning i grader. */
function caBurnLage(s) {
  var t = s % CA_BURN_VARV;
  function mjuk(a, b) { var k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); }
  var fart = 3.6 * mjuk(3.2, 5.2) * (1 - mjuk(7.7, 8.9));
  var spinn = mjuk(.1, .7) * (1 - mjuk(3.7, 4.5));
  var varv;
  if (t < 3.4) varv = .16 + .76 * mjuk(.1, 1) + (t > 1 ? .05 * Math.sin(t * 31) : 0);       // i rött, och studsar mot stoppet
  else if (t < 7.7) { var vaxel = (t - 3.4) / 1.43; varv = .5 + .42 * (vaxel - Math.floor(vaxel)); }  // tre växlar
  else varv = .16 + .5 * (1 - mjuk(7.7, 8.7));
  var lutning = -2.6 * mjuk(3.2, 3.6) * (1 - mjuk(4.2, 5.4)) + 1.3 * mjuk(7.7, 8) * (1 - mjuk(8.4, 8.9));
  return { fart: fart, spinn: spinn, varv: varv, lutning: lutning };
}

var caBurnStopp = null;

/** Startar burnouten i scenen ram. Ger tillbaka en funktion som stoppar den. */
function caBurnout(ram) {
  var scen = ram.querySelector('.ca-vag-scen'), bil = ram.querySelector('.ca-vag-bil');
  var duk = ram.querySelector('canvas'), visare = ram.querySelector('.ca-varv-visare'), tal = ram.querySelector('.ca-varv-tal');
  var c = duk && duk.getContext && duk.getContext('2d');
  if (!c || !scen.getAnimations) return function() {};
  var stilla = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (stilla) return function() {};

  var bredd = scen.offsetWidth, skala = Math.min(2, window.devicePixelRatio || 1);
  duk.width = bredd * skala; duk.height = 190 * skala;
  c.scale(skala, skala);

  function puff(rgb) {
    var d = document.createElement('canvas'); d.width = d.height = 96;
    var g = d.getContext('2d');
    // Fem mjuka klot i stället för ett, så att puffen får en ojämn kant.
    [[48, 48, 40], [34, 40, 26], [62, 38, 28], [38, 60, 27], [60, 60, 26]].forEach(function(k) {
      var f = g.createRadialGradient(k[0], k[1], 0, k[0], k[1], k[2]);
      f.addColorStop(0, 'rgba(' + rgb + ',.5)'); f.addColorStop(.55, 'rgba(' + rgb + ',.22)'); f.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = f; g.fillRect(0, 0, 96, 96);
    });
    return d;
  }
  var puffar = [puff('126,96,170'), puff('232,190,214'), puff('255,240,228')];

  // Hjulens animationer: det första hjulet i bilen är bakhjulet.
  var hjul = bil.querySelectorAll('.ca-vag-hjul');
  var bak = hjul[0] ? hjul[0].getAnimations() : [], fram = hjul[1] ? hjul[1].getAnimations() : [];
  var land = [], omkorda = [];
  scen.getAnimations({ subtree: true }).forEach(function(a) {
    var e = a.effect && a.effect.target;
    if (!e || !e.classList) return;
    if (e.classList.contains('ca-vag-lager') || e.classList.contains('ca-vag-linje')) land.push(a);
    // Långt fram i tiden, så att de kan köra ifrån oss (bakåt i animationen) medan vi står still.
    else if (e.classList.contains('ca-vag-omkord')) { a.currentTime = (a.currentTime || 0) + 440000; omkorda.push(a); }
  });

  var ax = bil.offsetLeft + bil.offsetWidth * .217, mark = bil.offsetTop + bil.offsetHeight * .985;
  var rok = [], gnistor = [], spar = [], start = performance.now(), forra = start, sistaHastighet = -1, id = 0;
  function slump(a, b) { return a + Math.random() * (b - a); }

  function ruta(nu) {
    id = requestAnimationFrame(ruta);
    var dt = Math.min(.05, (nu - forra) / 1000); forra = nu;
    var l = caBurnLage((nu - start) / 1000), px = l.fart * 128, dx = px * dt, i, p;
    land.forEach(function(a) { a.playbackRate = Math.max(.0001, l.fart); });
    omkorda.forEach(function(a) { a.playbackRate = l.fart * .5 - .35; });
    fram.forEach(function(a) { a.playbackRate = Math.max(.0001, l.fart * 1.3); });
    bak.forEach(function(a) { a.playbackRate = Math.max(.0001, l.fart * 1.3 + l.spinn * 5); });

    var skak = l.spinn * (1 - Math.min(1, l.fart / 2));
    bil.style.transform = 'translate(' + (skak * slump(-1.1, 1.1) + l.fart * 9).toFixed(2) + 'px,' + (skak * slump(-.7, .5)).toFixed(2) + 'px) rotate(' + (l.lutning + skak * slump(-.25, .25)).toFixed(2) + 'deg)';
    var bx = ax + l.fart * 9;

    // Gummispåren ligger på vägen och åker med den
    if (l.spinn > .25) spar.push([bx - 5, dx + 7]);
    // Röken: många små puffar nära däcket som växer och stiger
    var antal = l.spinn * 135 * dt, n = Math.floor(antal) + (Math.random() < antal % 1 ? 1 : 0);
    while (n--) rok.push({ x: bx + slump(-9, 5), y: mark - slump(1, 6), vx: slump(-170, -20), vy: slump(-62, -6), r: slump(7, 14), v: slump(20, 46), liv: 0, max: slump(1.4, 3.1), f: Math.random() < .3 ? 0 : Math.random() < .5 ? 1 : 2, rot: slump(0, 6), dr: slump(-.8, .8) });
    if (l.spinn > .5 && Math.random() < dt * 38) gnistor.push({ x: bx - 6, y: mark - 2, vx: slump(-300, -130), vy: slump(-110, -20), liv: slump(.18, .42) });

    c.clearRect(0, 0, bredd, 190);
    c.fillStyle = 'rgba(8,5,20,.5)';
    for (i = spar.length - 1; i >= 0; i--) { spar[i][0] -= dx; if (spar[i][0] < -60) spar.splice(i, 1); else c.fillRect(spar[i][0], mark - 3, spar[i][1], 3.5); }
    if (l.spinn > .1) {
      var glod = c.createRadialGradient(bx, mark, 0, bx, mark, 34);
      glod.addColorStop(0, 'rgba(255,150,80,' + (.55 * l.spinn).toFixed(2) + ')'); glod.addColorStop(1, 'rgba(255,110,80,0)');
      c.fillStyle = glod; c.fillRect(bx - 34, mark - 34, 68, 40);
    }
    for (i = rok.length - 1; i >= 0; i--) {
      p = rok[i]; p.liv += dt;
      if (p.liv > p.max || p.x < -90) { rok.splice(i, 1); continue; }
      p.vx *= 1 - .9 * dt; p.vy -= 5 * dt;
      p.x += p.vx * dt - dx; p.y += p.vy * dt; p.r += p.v * dt; p.rot += p.dr * dt;
      var k = p.liv / p.max;
      c.globalAlpha = Math.min(1, k * 7) * (1 - k) * (p.f ? .62 : .5);
      c.setTransform(skala * Math.cos(p.rot), skala * Math.sin(p.rot), -skala * Math.sin(p.rot), skala * Math.cos(p.rot), skala * p.x, skala * p.y);
      c.drawImage(puffar[p.f], -p.r, -p.r, p.r * 2, p.r * 2);
    }
    c.setTransform(skala, 0, 0, skala, 0, 0); c.globalAlpha = 1;
    c.strokeStyle = '#ffd08a'; c.lineWidth = 1.4;
    for (i = gnistor.length - 1; i >= 0; i--) {
      p = gnistor[i]; p.liv -= dt; if (p.liv <= 0) { gnistor.splice(i, 1); continue; }
      p.vy += 420 * dt; p.x += p.vx * dt - dx; p.y = Math.min(mark, p.y + p.vy * dt);
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .028, p.y - p.vy * .028); c.stroke();
    }

    visare.setAttribute('transform', 'rotate(' + (-120 + 240 * Math.min(1, l.varv)).toFixed(1) + ' 40 40)');
    visare.parentNode.style.setProperty('--v', Math.min(1, l.varv).toFixed(3));
    var kmh = Math.round(l.fart * 36);
    if (kmh !== sistaHastighet) { sistaHastighet = kmh; tal.textContent = kmh; }
  }
  id = requestAnimationFrame(ruta);
  return function() { cancelAnimationFrame(id); };
}

/** Varvräknaren i scenens hörn: rött fält sista femtedelen, farten i mitten. */
function caVarvraknare() {
  var streck = '';
  for (var i = 0; i <= 8; i++) streck += '<path d="M40 9v' + (i % 2 ? 4 : 7) + '" stroke="' + (i > 6 ? '#ff5470' : '#e9e4ff') + '" stroke-width="2" transform="rotate(' + (-120 + i * 30) + ' 40 40)"/>';
  return '<svg class="ca-varv" viewBox="0 0 80 80"><circle cx="40" cy="40" r="38" fill="rgba(18,11,42,.78)" stroke="rgba(255,214,170,.5)" stroke-width="1.5"/>' +
    '<path d="M69.5 57A34 34 0 0 0 72.3 29.5" fill="none" stroke="#ff5470" stroke-width="3" opacity=".45"/>' + streck +
    '<path class="ca-varv-bage" d="M10.56 57A34 34 0 1 1 69.44 57" pathLength="1" fill="none" stroke="color-mix(in srgb,#ff3d5e calc(var(--v,0)*var(--v,0)*100%),#ffb45c)" stroke-width="3.5"/>' +
    '<path class="ca-varv-visare" d="M38.4 46L40 13l1.6 33z" fill="#ff8a5c"/><circle cx="40" cy="40" r="4.5" fill="#fff"/>' +
    '<text class="ca-varv-tal" x="40" y="62" text-anchor="middle">0</text><text class="ca-varv-enhet" x="40" y="70" text-anchor="middle">km/h</text></svg>';
}

function caStartLoadingText() {
  var i = 0;
  document.getElementById('ca-loader-text').textContent = caLoadingMessages[0];
  caLoadingInterval = setInterval(function() {
    i = (i + 1) % caLoadingMessages.length;
    document.getElementById('ca-loader-text').textContent = caLoadingMessages[i];
  }, 2200);
  caSokScen(true);
}
function caStopLoadingText() {
  clearInterval(caLoadingInterval);
  caLoadingInterval = null;
  document.getElementById('ca-loader-text').textContent = caLoadingMessages[0];
  caSokScen(false);
}

// Vad budgeten räcker till på den svenska begagnatmarknaden, per kategori. KURERADE siffror
// — de åldras och behöver ses över, precis som tågprojektets resolveModel-lager.
// Nivåerna är kategorispecifika av nödvändighet: samma 150 000 kr köper en helt annan bil
// som elbil, kombi, SUV, laddhybrid och stadsbil. Alla sex kategorier i väljaren har egna
// nivåer. Modellnamn nämns bara där prisläget är mätt, och bara där annonsunderlaget
// räcker (minst ca 10 träffar). Nyckeln måste matcha option-värdet i snippeten exakt —
// småbil heter "smaabil" där.
//
// Mätta 2026-08-08 mot Blocket med SAMMA underlag som prisraden på korten: högst
// 10 000 mil och medianrelativ outlier-trimning (0,4×), annars lovar rutan en bil som
// bara finns som utsliten. Elbilstexterna låg då en nivå efter marknaden — "MG ZS EV
// kring 100 000 kr" var 129 900, ID.3 låg kvar på 299 000-nivån trots att den börjar vid
// 198 900, och Polestar 2/ID.4/Enyaq "börjar bli möjliga" först vid 399 000 fast de går att
// köpa för 209 000/229 500/279 000.
//
// Mät om med Blockets API (gratis, ingen Groq-kvot): sales_form=1&2, mileage_to=10000,
// sort=PRICE_ASC. Använd årsfönster per modell (year_from/year_to, ±1) — utan det matchar
// fritextsökningen fel bilar och ger orimliga golv: en Škoda Octavia 2025 för 75 600 kr och
// en "Volvo V90 från 2013", en modell som inte fanns då.
var CA_BUDGET_LEVELS = {
  // Ekonomibil och småbil är de enda kategorierna där budgeten kan gå FÖRBI segmentet:
  // en fabriksny Picanto kostar ca 150 000 kr, så 400 000 köper inte en bättre småbil
  // utan bara fel bil. Toppnivåerna pekar därför vidare till en annan kategori i stället
  // för att hitta på en dyrare modell.
  // Sammanslagen av Ekonomibil + Småbil (2026-08-10). Nivåerna är UNIONEN: stadsbilarna i
  // botten där de är billigast, superminis där de faktiskt kostar. Båda listornas modeller
  // finns kvar — de var poängen med respektive kategori och beskriver tillsammans hela
  // segmentet, från en 12 år gammal up! till en fabriksny Yaris.
  smaabil: { ikon: '🚘', nivaer: [
    { upTo:  99000, txt: 'Stadsbilar och \xe4ldre sm\xe5bilar, ca 8–12 \xe5r. VW up! fr\xe5n ca 45 000 kr, Dacia Sandero 45 000, Citro\xebn C1 och Peugeot 108 kring 59 000, Ford Fiesta 60 000, Kia Picanto 68 000 och VW Polo 75–80 000.' },
    { upTo: 149000, txt: 'Nyare exemplar, ca 2–8 \xe5r. Kia Picanto fr\xe5n ca 84 000 kr, Toyota Aygo X 100–135 000, Dacia Sandero fr\xe5n 100 000 och Toyota Yaris kring 125 000.' },
    { upTo: 199000, txt: 'N\xe4stan ny — Suzuki Swift fr\xe5n ca 155 000 kr, Toyota Yaris kring 180 000. Picanto och Aygo X g\xe5r att f\xe5 fabriksnya kring 150 000.' },
    { upTo: CA_OVER_CATEGORY.smaabil.over, txt: 'H\xe4r r\xe4cker budgeten till en fabriksny sm\xe5bil med full garanti.' },
    { upTo: Infinity, overCategory: true }
  ] },
  // Elbilsnivaerna delar sina siffror med GroqService.EV_PRICE_FLOORS, som ger AI:n samma golv
  // som prisankare — rutan sager vad pengarna racker till, prompten vad AI:n far foresla. Gar de
  // isar motsager sidan sig sjalv i samma vy: 2026-08-10 sa rutan "MG4 kring 195 000" medan
  // motorn foreslog EV6 for 316 990 och skrev att budgeten inte rackte. Mat om BADA samtidigt.
  elbil: { ikon: '⚡', nivaer: [
    { upTo:  99000, txt: 'De \xe4ldsta elbilarna — Renault Zoe fr\xe5n ca 55 000 kr och Nissan Leaf fr\xe5n ca 59 000. Kort r\xe4ckvidd och ett batteri som b\xf6rjar bli \xe5ldrat.' },
    { upTo: 149000, txt: 'Liten begagnad elbil, ca 6–10 \xe5r. MG ZS EV fr\xe5n ca 130 000 kr samt e-Golf och f\xf6rsta Hyundai Ioniq Electric kring 139 000 — Leaf och Zoe ligger under det.' },
    { upTo: 199000, txt: 'Kompaktelbil med riktig r\xe4ckvidd — Hyundai Kona Electric fr\xe5n ca 180 000 kr, elkombin MG5 185 000 och MG4 kring 190 000.' },
    { upTo: 249000, txt: 'Nyare begagnad elbil, ca 3–7 \xe5r. Tesla Model 3 och Renault Megane E-Tech fr\xe5n ca 210 000 kr, VW ID.3 och Kia Niro EV kring 220 000 och VW ID.4 fr\xe5n 245 000.' },
    { upTo: 299000, txt: 'Familjeelbil i begagnat skick — Polestar 2 fr\xe5n ca 289 000 kr, Škoda Enyaq 295 000 och Hyundai Ioniq 5 knappt 299 000.' },
    { upTo: 399000, txt: 'Nyare familjeelbil eller el-SUV — Kia EV6 fr\xe5n ca 300 000 kr, samt Enyaq, ID.4 och Polestar 2 med l\xe5g m\xe4tarst\xe4llning och full r\xe4ckvidd.' },
    { upTo: 549000, txt: 'Ny eller n\xe4stan ny familjeelbil, eller en st\xf6rre el-SUV n\xe5gra \xe5r gammal.' },
    { upTo: 749000, txt: 'Stor el-SUV eller premiumsedan, ny eller n\xe5got \xe5r gammal.' },
    { upTo: Infinity, txt: 'Premiumsegmentet — stora elbilar med l\xe5ng r\xe4ckvidd och snabb laddning. H\xe4r styr utrustningsniv\xe5n priset mer \xe4n modellvalet.' }
  ] },
  familjebil: { ikon: '🚗', nivaer: [
    { upTo:  99000, txt: 'De \xe4ldsta kombibilarna, ca 10–12 \xe5r. Ford Focus kombi fr\xe5n ca 60 000 kr och Peugeot 308 SW kring 75 000.' },
    { upTo: 149000, txt: 'Kombi, ca 8–10 \xe5r. Škoda Octavia kombi fr\xe5n ca 130 000 kr, Kia Ceed SW kring 140 000.' },
    { upTo: 199000, txt: 'Rymlig kombi, ca 6–9 \xe5r. VW Passat och Volvo V60 fr\xe5n ca 150 000 kr. Elkombin MG5 fr\xe5n ca 185 000.' },
    { upTo: 249000, txt: 'Nyare kombi, ca 5–7 \xe5r. Toyota Corolla Touring Sports fr\xe5n ca 209 000 kr, Volvo V90 kring 220 000 och Škoda Superb kombi 239 000.' },
    { upTo: 299000, txt: 'Volvo V60 av nyare \xe5rsmodell, eller b\xe4ttre exemplar av V90 och Superb.' },
    { upTo: 399000, txt: 'N\xe4stan ny kombi — l\xe5g m\xe4tarst\xe4llning, ofta laddhybrid.' },
    { upTo: 549000, txt: 'Ny eller n\xe4stan ny familjebil i mellanklassen.' },
    { upTo: 749000, txt: 'Stor kombi eller premiummellanklass, ny eller n\xe5got \xe5r gammal.' },
    { upTo: Infinity, txt: 'Premiumsegmentet — stora kombibilar med full utrustning. H\xe4r styr utrustningsniv\xe5n priset mer \xe4n modellvalet.' }
  ] },
  // Laddhybrid har ett tydligt golv: under ca 160 000 kr finns nästan inga annonser med
  // låg mätarställning. Mätt med fuel-fältet "Plug-in Bensin"/"Plug-in Diesel", eftersom
  // fritextsökningen på modellnamnet annars blandar in bensin- och dieselvarianterna.
  // Modeller med tunt underlag (Audi A3 e-tron n=2, Ioniq n=3) namnges inte.
  laddhybrid: { ikon: '🔌', nivaer: [
    { upTo: 149000, rubrik: 'r\xe4cker inte till en laddhybrid:',
      txt: 'De med l\xe5g m\xe4tarst\xe4llning b\xf6rjar kring 160 000 kr. F\xf6r pengarna f\xe5r du en nyare bensin- eller dieselbil i st\xe4llet.' },
    { upTo: 199000, txt: 'De f\xf6rsta laddhybriderna — Kia Niro plug-in fr\xe5n ca 166 000 kr, BMW 330e kring 189 000 och Ford Kuga PHEV 190 000.' },
    { upTo: 249000, txt: 'VW Passat GTE fr\xe5n ca 199 000 kr och Volvo V60 Twin Engine kring 209 000.' },
    { upTo: 299000, txt: 'Škoda Superb iV fr\xe5n ca 255 000 kr, och b\xe4ttre exemplar av Passat GTE och V60.' },
    { upTo: 399000, txt: 'Volvo V90 T8 kring 300 000 kr, XC60 T8 fr\xe5n 330 000 och Toyota RAV4 plug-in 335 000.' },
    { upTo: 549000, txt: 'Ny eller n\xe4stan ny laddhybrid-SUV.' },
    { upTo: 749000, txt: 'Stor laddhybrid-SUV, ny eller n\xe5got \xe5r gammal.' },
    { upTo: Infinity, txt: 'Premiumsegmentet — stora laddhybrider med l\xe5ng elr\xe4ckvidd. H\xe4r styr utrustningsniv\xe5n priset mer \xe4n modellvalet.' }
  ] },
  suv: { ikon: '🚙', nivaer: [
    { upTo:  99000, txt: 'De \xe4ldsta SUV:arna, ca 10 \xe5r. Nissan Qashqai fr\xe5n ca 69 000 kr.' },
    { upTo: 149000, txt: 'Kompakt-SUV, ca 8–9 \xe5r. Kia Sportage fr\xe5n ca 135 000 kr och Hyundai Tucson kring 139 000.' },
    { upTo: 199000, txt: 'VW Tiguan fr\xe5n ca 172 000 kr och Volvo XC60 kring 190 000 — b\xe5da ca 8 \xe5r gamla.' },
    { upTo: 249000, txt: 'Volvo XC40 fr\xe5n ca 232 000 kr, Toyota RAV4 och Škoda Kodiaq kring 249 000.' },
    { upTo: 299000, txt: 'Nyare exemplar av XC40, RAV4 och Kodiaq — l\xe4gre m\xe4tarst\xe4llning och mer utrustning.' },
    { upTo: 399000, txt: 'Volvo XC60 fr\xe5n ca 308 000 kr och Toyota RAV4 kring 329 000, b\xe5da n\xe5gra \xe5r gamla.' },
    { upTo: 549000, txt: 'Ny eller n\xe4stan ny mellanklass-SUV.' },
    { upTo: 749000, txt: 'Stor SUV med tre s\xe4tesrader eller premiummodell, ny eller n\xe5got \xe5r gammal.' },
    { upTo: Infinity, txt: 'Premiumsegmentet — stora SUV:ar med full utrustning. H\xe4r styr utrustningsniv\xe5n priset mer \xe4n modellvalet.' }
  ] }
};

// Leasingreglaget (1 000–15 000 kr/mån) hade ingen ruta alls — nivåerna ovan är köppriser och
// gick inte att återanvända, så det läge där siffran är SVÅRAST att översätta till en bil fick
// minst hjälp. En gemensam stege räcker: månadskostnaden skiljer sig långt mindre mellan
// kategorierna än köppriset gör, eftersom avtalstid och milpaket väger tyngre än karossen.
//
// OBS: de här nivåerna är INTE mätta mot annonser, till skillnad från köpnivåerna ovan. Därför
// nämns inga modellnamn — samma regel som gäller där. De två hållpunkter som finns i koden
// stämmer: Škoda Enyaq låg på 4 850–4 980 kr/mån (BlocketPriceServiceTest) och Kia EV6 GT-Line
// på 8 295 kr/mån. Mät resten med BlocketPriceService i leasingläge (årsfiltret av, annars töms
// träfflistan) innan någon skriver in modellnamn här.
var CA_LEASING_LEVELS = { ikon: '📄', nivaer: [
  { upTo:  1999, rubrik: 'r\xe4cker s\xe4llan till privatleasing:',
    txt: 'De flesta avtal b\xf6rjar kring 2 500 kr/m\xe5n. Under det handlar det om kampanjer p\xe5 de minsta stadsbilarna.' },
  { upTo:  2999, txt: 'De minsta stadsbilarna, korta avtal och l\xe5ga milpaket.' },
  { upTo:  3999, txt: 'Sm\xe5bil eller kompakt bensinbil, ibland en liten elbil p\xe5 kampanj.' },
  { upTo:  4499, txt: 'Kompakt elbil eller v\xe4lutrustad sm\xe5bil — h\xe4r b\xf6rjar utbudet bli brett.' },
  { upTo:  6999, txt: 'Familjebil, kombi eller familjeelbil.' },
  { upTo:  9999, txt: 'Mellanklass-SUV eller st\xf6rre elbil, ofta med generösare milpaket.' },
  { upTo: Infinity, txt: 'Premiumsegmentet — stora SUV:ar och premiumelbilar. Kolla milpaketet, det styr m\xe5nadskostnaden lika mycket som bilen.' }
] };

/**
 * Nivåstegen för vald kategori — men DRIVMEDLET går före när det pekar åt ett annat håll.
 *
 * Kategorierna ekonomibil/familjebil/SUV/småbil har prisnivåer mätta på förbränningsbilar,
 * eftersom det är det normala fallet. Väljer användaren drivmedel "el" är de siffrorna fel
 * marknad: familjebil + el visade 2026-08-10 "Toyota Corolla Touring Sports från ca 209 000 kr,
 * Volvo V90 kring 220 000" för en sökning som bara kan ge elbilar, alltså samma sorts
 * självmotsägelse inom en och samma vy som budgetrutan och kategorivarningen redan städat bort.
 * Elbil och laddhybrid är redan drivmedelsbestämda och rörs inte.
 */
function caBudgetLevelsFor(kategori) {
  if (!kategori) return null;
  var fuel = document.getElementById('ca-fuel');
  var drivmedelsbestamd = kategori === 'elbil' || kategori === 'laddhybrid';
  // DRIVMEDLET slår kategorin när det är entydigt. Gällde förut bara "el"; "laddhybrid" kom
  // in som eget val i drivmedelsrutan 2026-09-17 och behövde samma väg — en laddhybrid-SUV
  // hade annars mötts av bensin-SUV:arnas prisnivåer, alltså EXAKT samma fel som
  // suvModelsLine hade i backenden till samma dag: laddhybriden är den dyraste varianten av
  // samma kaross, så bensinnivåerna ligger konsekvent för lågt.
  var nyckel = kategori;
  if (fuel && !drivmedelsbestamd) {
    if (fuel.value === 'el') nyckel = 'elbil';
    else if (fuel.value === 'laddhybrid') nyckel = 'laddhybrid';
  }
  return CA_BUDGET_LEVELS[nyckel] || null;
}

// Elementet skapas från JS, inte i HTML-snippeten: WordPress-sidan är en manuell kopia och
// hade annars saknat rutan tills snippeten klistrades in på nytt.
function caRenderEvBudgetHint() {
  var slider = document.getElementById('ca-budget-slider');
  if (!slider) return;
  var cat = document.getElementById('ca-category');
  var hint = document.getElementById('ca-ev-budget-hint');
  // Kategorier utan egna nivåer får ingen ruta alls — hellre tyst än en gissning.
  // Leasing har en egen stege: samma för alla kategorier, och i kr/mån i stället för köppris.
  var niva = caIsLeasing ? CA_LEASING_LEVELS : caBudgetLevelsFor(cat ? cat.value : null);
  if (!niva) { if (hint) hint.style.display = 'none'; return; }

  if (!hint) {
    hint = document.createElement('div');
    hint.id = 'ca-ev-budget-hint';
    hint.setAttribute('style', 'margin-top:6px;padding:7px 10px;background:rgba(139,92,246,.09);' +
      'border:1px solid rgba(139,92,246,.28);border-radius:8px;font-size:.75rem;line-height:1.45;' +
      'color:rgba(255,255,255,.68)');
    var ticks = slider.closest('.ca-field');
    ticks = ticks ? ticks.querySelector('.ca-slider-ticks') : null;
    // Ankaret är takraden när den finns, annars skalstrecken. Båda elementen sätter sig
    // "direkt efter skalstrecken", så utan den här regeln avgjorde RENDERINGSORDNINGEN vem
    // som hamnade närmast skalan — och exempelrutan la sig mellan skalan och "Högre budget",
    // med ett dött glapp på mobilen som följd.
    var ankare = document.getElementById('ca-budget-takrad') || ticks;
    if (ankare && ankare.parentNode) ankare.parentNode.insertBefore(hint, ankare.nextSibling);
    else slider.parentNode.parentNode.appendChild(hint);
  }
  var val = parseInt(slider.value) || 0;
  // Köpnivåerna slutar på 199 000, 249 000 och så vidare. Ett jämnt belopp hör till nivån det avslutar:
  // "200 000 kr räcker till" ska inte räkna upp bilar från 210 000.
  var marginal = caIsLeasing ? 0 : 1000;
  var level = niva.nivaer[niva.nivaer.length - 1];
  for (var i = 0; i < niva.nivaer.length; i++) {
    if (val <= niva.nivaer[i].upTo + marginal) { level = niva.nivaer[i]; break; }
  }
  // Över kategorins tak talar varningen redan, med samma råd ur CA_OVER_CATEGORY och med
  // varningens egen gula stil. Rutan hade upprepat meningen ordagrant direkt under den —
  // två identiska råd på rad läser som ett renderingsfel, inte som eftertryck.
  if (level.overCategory) { hint.style.display = 'none'; return; }
  hint.style.display = 'block';
  // Rubriken hörde förut ihop med texten bara när nivån svarade på "vad får jag". Nivåer som
  // svarar "fel budget" gav självmotsägelser: "150 000 kr räcker till: För lite för en
  // laddhybrid" och "600 000 kr räcker till: Långt över vad kategorin kostar". Nivån bär
  // därför sin egen rubrik när standardformuleringen inte passar.
  var enhet = caIsLeasing ? '\xa0kr/m\xe5n ' : '\xa0kr ';
  // Tusentalsavgränsaren i nivåtexterna är ett vanligt mellanslag, så "MG4 kring 195 000"
  // kunde brytas mitt i talet vid radslut ("...kring 195" / "000, VW ID.3"). Hårdmellanslag
  // vid rendering i stället för i varje sträng: en regel att minnas i stället för fyrtio.
  // Reglagets egen siffra behöver det inte, toLocaleString('sv-SE') ger redan U+00A0.
  var txt = level.txt.replace(/(\d) (?=\d{3}(\D|$))/g, '$1\xa0');
  hint.innerHTML = '<strong style="color:#c4b5fd">' + caEsc(niva.ikon) + ' ' +
    caEsc(val.toLocaleString('sv-SE')) + enhet + caEsc(level.rubrik || 'r\xe4cker till:') +
    '</strong> ' + caEsc(txt);
}

/* ── Prisreglaget ─────────────────────────────────────────────────────────────
 *
 * Skalan gick förut 50 000–1 000 000 i ett enda linjärt svep med 25 000 kr per steg.
 * Det spann folk faktiskt handlar i — 100 000–300 000 kr, där 46 % av köparna ligger —
 * upptog då 21 % av skenan, alltså en tumme bred på en telefon. Bara 10 % planerar att
 * lägga över en halv miljon, så nio av tio fick kämpa i en femtedel av reglaget för att
 * resten skulle rymmas.
 *
 * Två grepp, båda med kronor kvar som reglagets värde (allt annat i appen läser
 * #ca-budget-slider.value direkt, och en omräknad skala hade brutit varenda läsare):
 *   1. Taket är 600 000 kr som standard. Då får 100–300k 36 % av skenan i stället för 21 %.
 *      Knappen "Högre budget" fäller ut skalan till en miljon för den som vill dit, och en
 *      sparad sökning eller delningslänk över taket fäller ut den automatiskt.
 *   2. Steget är 10 000 kr under 300 000 (25 000 därutöver, 50 000 över 600 000) — finare
 *      där valet står, grövre där det inte gör det.
 *
 * Snabbknapparna för 100k–300k togs bort 2026-09-20: reglaget ensamt är hela valet, och
 * "Högre budget →" är kvar eftersom den är enda vägen förbi 600 000 kr.
 */
var CA_BUDGET_TAK_NORMAL = 600000;
var CA_BUDGET_TAK_HOGT   = 1000000;
var caBudgetTak = CA_BUDGET_TAK_NORMAL;
/** Reglagets värde FÖRE den pågående ändringen — bär riktningen åt snäppningen. */
var caForraBudget = 0;

/** Finare steg där valet står, grövre där det inte gör det. */
function caBudgetSteg(v) {
  if (v <= 300000) return 10000;
  if (v <= 600000) return 25000;
  return 50000;
}

/**
 * Snäpper ett värde till zonens stege — uppåt när reglaget dras uppåt, nedåt när det dras
 * nedåt, närmast när riktningen är okänd.
 *
 * <p>Riktningen är inte pynt: vid zongränsen låg närmaste tal BAKÅT. Ett steg upp från
 * 300 000 gav 310 000, som hör till 25 000-zonen och rundades tillbaka till 300 000 —
 * reglaget satt fast på gränsen och gick inte att köra förbi med tangenterna.
 */
function caSnapBudget(v, uppat) {
  var steg = caBudgetSteg(v);
  var n = v / steg;
  var tal = (uppat === true ? Math.ceil(n) : (uppat === false ? Math.floor(n) : Math.round(n))) * steg;
  return Math.max(50000, tal);
}

/** Ett värde över taket fäller ut skalan i stället för att klippas ned till taket. */
function caSakraBudgetTak(v) {
  if (!caIsLeasing && v > caBudgetTak) caBudgetTak = CA_BUDGET_TAK_HOGT;
}

/** Tick-raden ligger i markupen som .ca-slider-ticks (inget id — getElementById gav null). */
function caTicksEl() {
  var s = document.getElementById('ca-budget-slider');
  var f = (s && s.closest) ? s.closest('.ca-field') : null;
  return (f && f.querySelector('.ca-slider-ticks')) || document.querySelector('.ca-slider-ticks');
}

/**
 * Tickarna sitter på RÄTT plats i skalan, inte utspridda jämnt.
 *
 * <p>Förut stod "200k" på en fjärdedel av skenan medan värdet i själva verket låg på 16 % —
 * etiketterna pekade alltså på fel ställe, vilket är värre än inga etiketter alls.
 */
function caRenderBudgetTicks() {
  var rad = caTicksEl();
  var slider = document.getElementById('ca-budget-slider');
  if (!rad || !slider) return;
  var min = parseInt(slider.min) || 0;
  var max = parseInt(slider.max) || 1;
  var varden = caIsLeasing ? [1000, 3000, 5000, 8000, 15000]
             : (caBudgetTak === CA_BUDGET_TAK_HOGT ? [50000, 200000, 400000, 700000, 1000000]
                                                   : [50000, 200000, 300000, 450000, 600000]);
  rad.style.position = 'relative';
  rad.style.height = '14px';
  rad.style.display = 'block';
  rad.innerHTML = varden.map(function (v, i) {
    var pct = (v - min) / (max - min) * 100;
    var skjut = i === 0 ? '0' : (i === varden.length - 1 ? '-100%' : '-50%');
    var txt = caIsLeasing ? Math.round(v / 1000) + 'k'
            : (v >= 1000000 ? '1M' : Math.round(v / 1000) + 'k');
    return '<span style="position:absolute;left:' + pct.toFixed(1) + '%;transform:translateX(' + skjut + ')">' + txt + '</span>';
  }).join('');
}

function caUpdateSliderFill() {
  var slider = document.getElementById('ca-budget-slider');
  if (!slider) return;
  if (window.caKmVisa) setTimeout(window.caKmVisa, 0);
  var val = parseInt(slider.value);
  // Läs skalan ur ELEMENTET. Hårdkodade 50 000/1 000 000 här betydde att fyllnaden pekade
  // fel så fort taket ändrades — och den visar hur mycket av skenan som är förbrukad.
  var min = parseInt(slider.min) || (caIsLeasing ? 1000 : 50000);
  var max = parseInt(slider.max) || (caIsLeasing ? 15000 : caBudgetTak);
  var pct = (val - min) / (max - min) * 100;
  // Fyllnaden slutar i pluppens MITT. Pluppen rör sig bara över (bredd − pluppbredd), så en
  // ren procentsats hamnar upp till en halv plupp fel: före mitten i vänstra halvan, efter i
  // högra. 64 px = bilen i caLyftFormular, 84 px = 3D-bilen i drombil-3d.js.
  var plupp = window.caDrom3d && window.caDrom3d.klar ? 84 : 64;
  var halv = plupp / 2 - pct / 100 * plupp;
  document.getElementById('ca-slider-fill').style.width = 'calc(' + pct + '% + ' + halv.toFixed(2) + 'px)';
  var text = caIsLeasing
    ? val.toLocaleString('sv-SE') + '\xa0kr/m\xe5n'
    : val.toLocaleString('sv-SE') + '\xa0kr';
  document.getElementById('ca-budget-display').textContent = text;
  // Samma text till skärmläsaren som till ögat — annars läses "200000" upp som ett naket tal.
  slider.setAttribute('aria-valuetext', text);
  caRenderEvBudgetHint();
}

function caSetBudgetMode(mode, value) {
  caIsLeasing = (mode === 'leasing');
  var s = document.getElementById('ca-budget-slider');
  if (!s) return;
  if (caIsLeasing) {
    s.min = 1000; s.max = 15000; s.step = 250;
    s.value = (value !== undefined) ? value : caLeasingBudget;
  } else {
    // Ett sparat värde över taket fäller ut skalan i stället för att klippas ned till den.
    caSakraBudgetTak((value !== undefined) ? value : caKopBudget);
    s.min = 50000; s.max = caBudgetTak;
    s.value = (value !== undefined) ? value : caKopBudget;
    // Steget följer zonen värdet HAMNADE i, annars kan första piltrycket efter ett lägesbyte
    // röra sig på fel stege.
    s.step = caBudgetSteg(parseInt(s.value) || 0);
  }
  caForraBudget = parseInt(s.value) || 0;
  caRenderBudgetTicks();
  caVisaBudgetTakKnapp();
  caUpdateSliderFill();
  // Utan den här hängde varningen kvar från köpläget efter ett byte till leasing
  caCheckMismatch();
  var kopBtn = document.getElementById('ca-mode-kop');
  var leaseBtn = document.getElementById('ca-mode-leasing');
  if (kopBtn) kopBtn.classList.toggle('ca-mode-active', !caIsLeasing);
  if (leaseBtn) leaseBtn.classList.toggle('ca-mode-active', caIsLeasing);
}

/**
 * Reglagets utseende och träffyta.
 *
 * <p>Injiceras i KOD av samma skäl som mobil-CSS:en: WP-sidan bär en manuell kopia av
 * snippeten, så en ändring i dess &lt;style&gt; syns inte förrän någon klistrar in den på
 * nytt. Selektorerna är #ca-wrap-prefixade så id-specificiteten vinner över snippetens
 * egna reglar oavsett i vilken ordning de hamnar i dokumentet.
 *
 * <p>Vad som ändras mot snippetens grundstil, och varför:
 *   • Spåret 4 → 8 px. Fyllnaden är hela återkopplingen på hur mycket av skalan som är
 *     förbrukad, och på fyra pixlar syntes den knappt på en telefon.
 *   • Tummen 22 → 24 px med en ljus kärna, så den syns mot den fyllda delen av spåret.
 *   • touch-action:pan-y. Reglaget ligger i ett formulär man skrollar förbi: utan den
 *     tolkade webbläsaren en snedställd dragning som en skrollning och tummen släppte.
 *   • :focus-visible-ring. Snippeten satte outline:none utan att ge något i stället —
 *     den som kör på tangentbord såg inte var fokus låg.
 *   • Talet blir ett piller i stället för lös text: det är reglagets svar och ska läsas
 *     som ett värde, inte som en del av etiketten.
 * Tummens LODRÄTA läge räknas ur elementets höjd: den centreras i inmatningsrutan, så
 * top måste flytta med när spåret blir tjockare (-10 → -8 ger mitten 4 px = nya spårets
 * mitt). Mobilens margin-top:-10px i caMobilTouchCss bygger på 44 px höjd och går ihop
 * med det nya top-värdet — rör inte det ena utan att räkna om det andra.
 */
function caBudgetReglageCss() {
  if (document.getElementById('ca-reglage-css')) return;
  var s = document.createElement('style');
  s.id = 'ca-reglage-css';
  s.textContent =
    '#ca-wrap .ca-slider-track{height:8px;border-radius:999px;background:rgba(255,255,255,.10);' +
      'box-shadow:inset 0 1px 2px rgba(0,0,0,.35);margin-top:14px;margin-bottom:6px;}' +
    '#ca-wrap #ca-slider-fill{border-radius:999px;box-shadow:0 0 12px rgba(99,102,241,.40);}' +
    '#ca-wrap #ca-budget-slider{top:-8px;height:24px;touch-action:pan-y;}' +
    '#ca-wrap #ca-budget-slider::-webkit-slider-thumb{width:24px;height:24px;' +
      'background:radial-gradient(circle,#fff 0 3.5px,rgba(255,255,255,0) 4px),' +
      'linear-gradient(135deg,#a78bfa,#6366f1);' +
      'border:2px solid rgba(255,255,255,.35);box-shadow:0 2px 10px rgba(79,70,229,.55);}' +
    '#ca-wrap #ca-budget-slider::-moz-range-thumb{width:24px;height:24px;' +
      'background:radial-gradient(circle,#fff 0 3.5px,rgba(255,255,255,0) 4px),' +
      'linear-gradient(135deg,#a78bfa,#6366f1);' +
      'border:2px solid rgba(255,255,255,.35);box-shadow:0 2px 10px rgba(79,70,229,.55);}' +
    '#ca-wrap #ca-budget-slider:active::-webkit-slider-thumb{transform:scale(1.15);' +
      'box-shadow:0 3px 18px rgba(99,102,241,.85);}' +
    '#ca-wrap #ca-budget-slider:active::-moz-range-thumb{transform:scale(1.15);' +
      'box-shadow:0 3px 18px rgba(99,102,241,.85);}' +
    '#ca-wrap #ca-budget-slider:focus-visible::-webkit-slider-thumb{' +
      'box-shadow:0 0 0 4px rgba(167,139,250,.45),0 2px 10px rgba(79,70,229,.55);}' +
    '#ca-wrap #ca-budget-slider:focus-visible::-moz-range-thumb{' +
      'box-shadow:0 0 0 4px rgba(167,139,250,.45),0 2px 10px rgba(79,70,229,.55);}' +
    '#ca-wrap .ca-budget-val{display:inline-block;padding:3px 11px;border-radius:999px;' +
      'font-size:1.02rem;line-height:1.35;background:rgba(139,92,246,.16);' +
      'border:1px solid rgba(139,92,246,.38);color:#ddd2ff;font-variant-numeric:tabular-nums;}' +
    '#ca-wrap .ca-slider-ticks span{color:rgba(255,255,255,.42);font-variant-numeric:tabular-nums;}' +
    '@media(max-width:520px){' +
      '#ca-wrap #ca-budget-slider::-webkit-slider-thumb{width:26px;height:26px;}' +
      '#ca-wrap #ca-budget-slider::-moz-range-thumb{width:26px;height:26px;}' +
    '}';
  (document.head || document.documentElement).appendChild(s);
}

/**
 * Raden under reglaget: bara knappen som fäller ut skalan till en miljon.
 *
 * <p>Byggs i KOD och inte i markupen: WP-blocket är en manuell kopia, och en ändring där
 * syns inte förrän någon klistrar in det på nytt (samma grepp som caGomUndanSmaval).
 * Finns raden redan görs ingenting.
 */
function caBudgetTakRad() {
  var slider = document.getElementById('ca-budget-slider');
  if (!slider || document.getElementById('ca-budget-takrad')) return;
  var ticks = caTicksEl();
  if (!ticks || !ticks.parentNode) return;

  if (!document.getElementById('ca-budget-takrad-style')) {
    var st = document.createElement('style');
    st.id = 'ca-budget-takrad-style';
    st.textContent =
      '#ca-budget-takrad{display:flex;align-items:center;margin-top:10px;}' +
      '#ca-budget-tak{margin-left:auto;background:none;border:none;color:rgba(255,255,255,.42);' +
        'font-family:inherit;font-size:.76rem;padding:6px 2px;cursor:pointer;text-decoration:underline;' +
        'text-decoration-color:rgba(255,255,255,.2);text-underline-offset:3px;white-space:nowrap;}' +
      '#ca-budget-tak:hover{color:rgba(255,255,255,.85);}' +
      // Telefon: 44 px är vedertaget fingermål, och höjden sätts i stället för att komma ur
      // mer vadd — vadd växer även i sidled. box-sizing här så de 44 blir hela knappen,
      // oberoende av sidans reset. Radens egen marginal går bort samtidigt: knappen bär
      // redan 44 px luft kring sin text, och med marginalen kvar flöt länken loss från
      // skalan den hör ihop med.
      '@media (max-width:520px){' +
        '#ca-budget-takrad{margin-top:0;}' +
        '#ca-budget-tak{box-sizing:border-box;min-height:44px;padding:0 2px;font-size:.8rem;' +
          'display:inline-flex;align-items:center;}' +
      '}';
    document.head.appendChild(st);
  }

  var rad = document.createElement('div');
  rad.id = 'ca-budget-takrad';
  var tak = document.createElement('button');
  tak.type = 'button';
  tak.id = 'ca-budget-tak';
  tak.textContent = 'Högre budget →';
  tak.addEventListener('click', function () {
    caBudgetTak = CA_BUDGET_TAK_HOGT;
    caSetBudgetMode(caIsLeasing ? 'leasing' : 'köp', parseInt(slider.value) || undefined);
  });
  rad.appendChild(tak);
  ticks.parentNode.insertBefore(rad, ticks.nextSibling);
}

/**
 * Göm knappen när den inte har något att göra — och RADEN med den, annars står en tom
 * flexrad kvar med sin marginal och knuffar ned resten av formuläret.
 */
function caVisaBudgetTakKnapp() {
  var dold = caIsLeasing || caBudgetTak === CA_BUDGET_TAK_HOGT;
  var rad = document.getElementById('ca-budget-takrad');
  if (rad) rad.style.display = dold ? 'none' : 'flex';
  var t = document.getElementById('ca-budget-tak');
  if (t) t.style.display = dold ? 'none' : '';
}

/**
 * Snäpper reglaget till ett jämnt tal — 10 000 kr under 300 000, grövre därutöver.
 *
 * <p>Elementets EGET step följer numera samma zoner. Förut låg det fast på 5 000 medan
 * snäppningen gick på 10 000: ett piltryck nedåt från 200 000 gav 195 000, som rundades
 * tillbaka till 200 000, och reglaget stod stilla fast tangenten tryckte. Med step = zonens
 * steg landar tangenter och drag på samma stege som snäppningen, och snäppningen behöver
 * bara gripa in vid zongränserna och vid värden som satts programmatiskt.
 *
 * <p>caForraBudget bär riktningen. Den läses om vid varje ny beröring (pointerdown/keydown/
 * focus) så att ett värde som satts av en sparad sökning eller en delningslänk inte lämnar
 * kvar en gammal riktning.
 */
function caInitBudgetReglage() {
  var s = document.getElementById('ca-budget-slider');
  if (!s || s.dataset.reglageKlart) return;
  s.dataset.reglageKlart = '1';
  caSakraBudgetTak(parseInt(s.value) || 0);
  s.min = 50000; s.max = caBudgetTak; s.step = caBudgetSteg(parseInt(s.value) || 0);
  // Skärmläsaren läste "200000" som ett naket tal. aria-valuetext ger den samma text som
  // rutan visar, och etiketten säger vad reglaget styr.
  if (!s.getAttribute('aria-label')) s.setAttribute('aria-label', 'Budget');
  caForraBudget = parseInt(s.value) || 0;
  ['pointerdown', 'keydown', 'focus'].forEach(function (ev) {
    s.addEventListener(ev, function () { caForraBudget = parseInt(s.value) || 0; });
  });
  s.addEventListener('input', function () {
    if (caIsLeasing) { caForraBudget = parseInt(s.value) || 0; return; }
    var v = parseInt(s.value) || 0;
    var snappat = caSnapBudget(v, v >= caForraBudget);
    var tak = parseInt(s.max) || caBudgetTak;
    if (snappat > tak) snappat = caSnapBudget(tak, false);
    if (snappat !== v) s.value = snappat;
    s.step = caBudgetSteg(snappat);
    caForraBudget = snappat;
  });
  caBudgetReglageCss();
  caBudgetTakRad();
  caRenderBudgetTicks();
  caVisaBudgetTakKnapp();
}

function caUpdateFuelVisibility() {
  var cat = document.getElementById('ca-category').value;
  var fuelField = document.getElementById('ca-fuel-field');
  var transField = document.getElementById('ca-transmission-field');
  var hide = (cat === 'elbil' || cat === 'laddhybrid');
  fuelField.style.display = hide ? 'none' : '';
  if (hide) {
    document.getElementById('ca-fuel').value = 'spelar ingen roll';
  } else {
    // FAMILJEBIL ÄR EL, med eller utan laddbox. Den som svarar nej laddar publikt, och servern
    // väljer då bilar med lång räckvidd. SUV och småbil är el bara med laddare hemma, annars bensin
    // eller hybrid. Raden under laddarfrågan visar drivmedlet.
    //
    // Rör aldrig ett eget val (dataset.rord) — samma regel som växellådan och åldern.
    var fuel = document.getElementById('ca-fuel');
    if (!caForvalPaus && fuel && !fuel.dataset.rord) {
      var chg = document.getElementById('ca-charger');
      fuel.value = cat === 'familjebil' || (chg && chg.value === 'true') ? 'el' : 'spelar ingen roll';
    }
  }

  // VÄXELLÅDAN följer numera drivmedlet också, inte bara kategorin. Kategorivägen dolde den
  // redan för "elbil"/"laddhybrid", men DRIVMEDELSRUTAN gjorde det inte: "Småbil" + "El"
  // lämnade frågan kvar, och en ren elbil har ingen växellåda att välja. Värre än onödig —
  // ett kvarglömt "Manuell" från ett tidigare bensinsök följde med i payloaden och blev
  // "rekommendera endast bilar med denna växellåda" på ett elbilssök. Därför nollställs den
  // också, inte bara göms.
  var fuelVal   = document.getElementById('ca-fuel').value;
  // Laddhybrid göms på samma grund som el: det finns ingen manuell laddhybrid att välja.
  // Sedan 2026-09-17 är det inte bara onödigt utan skadligt — requireTransmissionCars fäller
  // ett kort vars gearbox säger emot kravet, så ett kvarglömt "Manuell" från ett tidigare
  // bensinsök hade fällt varje riktig laddhybrid och bränt ett omförsök på det.
  var doljTrans = hide || fuelVal === 'el' || fuelVal === 'laddhybrid';
  if (transField) transField.style.display = doljTrans ? 'none' : '';
  if (doljTrans) { var tr = document.getElementById('ca-transmission'); if (tr) tr.value = 'spelar ingen roll'; }

  // LADDARE HEMMA används BARA till att styra bort från el: svaret "nej" blir texten "undvik
  // renodlad elbil (BEV) och laddhybrid (PHEV)" i buildPrompt. Har användaren redan valt
  // bensin, diesel eller hybrid är frågan meningslös. Svaret rörs INTE, bara frågan göms —
  // byter man tillbaka till el står det kvar som det stod.
  //
  // Rutan har inget eget id i markupen (till skillnad från #ca-fuel-field), därav closest().
  var chgEl    = document.getElementById('ca-charger');
  var chgField = (chgEl && chgEl.closest) ? chgEl.closest('.ca-field') : null;
  var laddbart = hide || fuelVal === 'el' || fuelVal === 'laddhybrid' || fuelVal === 'spelar ingen roll';
  if (chgField) chgField.style.display = laddbart ? '' : 'none';

  caUpdateMaxAgeVisibility();
  // Drivmedlet sätts här PROGRAMMATISKT (förvalet är "el"), och en tilldelning
  // i JS utlöser inget change-event. Utan de här anropen visade budgetrutan bensinkombiernas
  // priser — och bagagestegen bensinbilarnas ankare — för en sökning appen själv just gjort
  // till en elbilssökning.
  caRenderEvBudgetHint();
  caRenderCargoLevels();
  // Sist: fältet kan just ha gömts eller tvingats om, och förvalet läser det läget.
  caVaxelladeForval();
  caAlderForval();
  caSynkaChips();
  caDrivmedelsrad();
}

/**
 * Raden som säger vilket drivmedel sökningen faktiskt får.
 *
 * <p><b>Varför den behövs.</b> Drivmedelsrutan ligger sedan 2026-09-04 under "Fler val", och
 * laddarfrågan avgör värdet i båda riktningarna. Ja syntes redan (rutan sattes till El), men
 * NEJ syntes inte alls: chippet stod kvar på "Spelar ingen roll" medan payloaden
 * {@code charger:false} ger prompten "undvik renodlad elbil (BEV) och laddhybrid (PHEV) —
 * föreslå ENDAST elhybrid (HEV)". Appen hade alltså bestämt bensin/hybrid utan att säga det.
 *
 * <p>Raden ändrar ingenting i det som skickas. Den läser bara läget och skriver ut det, så att
 * ett förval aldrig är osynligt — samma princip som att ett eget klick (dataset.rord) alltid
 * vinner över förvalet.
 */
function caDrivmedelsrad() {
  var rad = document.getElementById('ca-fuel-sum');
  if (!rad) return;                          // körs före caFlerVal vid sidladdning
  var cat  = document.getElementById('ca-category');
  var fuel = document.getElementById('ca-fuel');
  var chg  = document.getElementById('ca-charger');
  if (!cat || !fuel) { rad.style.display = 'none'; return; }

  // Elbil och laddhybrid som KATEGORI svarar redan på frågan — då göms rutan, och då ska
  // raden inte upprepa den.
  var k = caCanonCat ? caCanonCat(cat.value) : cat.value;
  if (k === 'elbil' || k === 'laddhybrid') { rad.style.display = 'none'; return; }

  var v = fuel.value;
  var text;
  if (v === 'el')            text = caValIkon('el') + 'El';
  else if (v === 'laddhybrid') text = caValIkon('laddhybrid') + 'Laddhybrid';
  else if (v === 'bensin')   text = caValIkon('bensin') + 'Bensin';
  else if (v === 'diesel')   text = caValIkon('diesel') + 'Diesel';
  else if (v === 'hybrid')   text = caValIkon('hybrid') + 'Hybrid (ej laddbar)';
  else if (chg && chg.value === 'false' && k === 'familjebil') text = caValIkon('alla') + 'Bensin eller hybrid, och en elbil om budgeten räcker';
  else if (chg && chg.value === 'false') text = caValIkon('bensin') + 'Bensin eller hybrid';
  else                       text = caValIkon('alla') + 'Spelar ingen roll';

  rad.style.display = '';
  rad.innerHTML = '<span class="ca-fuel-sum-etikett">Drivmedel</span>'
    + '<span class="ca-fuel-sum-varde">' + text + '</span>'
    + '<span class="ca-fuel-sum-hjalp">ändra under Fler val</span>';
}

/**
 * Åldersrutan startar dold i markupen och visades bara när ny/begagnad stod på "begagnad".
 *
 * <p>När ny/begagnad togs bort ur formuläret föll den grinden ihop till "returnera tidigt",
 * och rutan blev ONÅBAR: inte gömd bakom "Fler val" utan borta även utfälld. Åldern gick
 * fortfarande med i sökningen — förvalet per kategori — men gick inte att ändra.
 *
 * <p>Nu är varje sökning begagnad, så rutan ska alltid vara framme. Kvar att göra är bara
 * att lyfta markupens style="display:none".
 */
function caUpdateMaxAgeVisibility() {
  var maxAgeField = document.getElementById('ca-maxage-field');
  if (!maxAgeField) return;
  maxAgeField.style.display = '';
}

// ── Ny/begagnad togs bort ur formuläret 2026-08-28 ───────────────────────────
// Frågan var ställd till användaren men besvarad av appen: rekommendationerna prisas mot
// Blockets BEGAGNATANNONSER, och budgettaket mäts mot billigaste annonsen. Ett "Ny" i rutan
// bytte måttstock till nypriset utan att någonstans säga det. Nu är svaret alltid "begagnad",
// och rutan är utbytt mot en notis som säger vad appen faktiskt visar.
//
// FÄLTET FÅR ALLTSÅ SAKNAS. Alla avläsningar av #ca-newcar går genom caIsNewCar(), som
// svarar false när elementet är borta — läser man .value direkt på ett borttaget element
// kastar sidan TypeError innan formuläret ens skickats.
function caIsNewCar() {
  var el = document.getElementById('ca-newcar');
  return !!el && el.value === 'true';
}

// Åldersfiltret satt förr fast i villkoret `el && nc && nc.value !== 'true'`. Utan #ca-newcar
// blev `nc` null, hela uttrycket false och maxAgeYears null — ålderskravet hade FÖRSVUNNIT
// tyst ur varje sökning. Samlat här så att båda anroparna (sparad sökning och den skarpa
// payloaden) får exakt samma svar.
function caMaxAgeYears() {
  if (caIsNewCar()) return null;
  var el = document.getElementById('ca-maxage');
  // SAKNAS rutan gäller förvalet — inte "inget ålderskrav". Rullgardinen togs bort ur
  // formuläret 2026-08-28 (man är nästan alltid ute efter en bil på högst fem år, och en
  // fråga vars svar är detsamma varje gång är en fråga för mycket), men årtalet används
  // fortfarande: det står som ÅLDERSKRAV i prompten och avgör vilka årsmodeller Blocket-
  // uppslaget mäter priset mot. Returnerades null här hade kravet försvunnit tyst med rutan
  // — exakt samma fälla som #ca-newcar bar, och den upptäcktes bara för att den letades upp.
  if (!el || !el.value) return parseInt(CA_MAXAGE_FORVAL);
  var n = parseInt(el.value);
  return isNaN(n) ? parseInt(CA_MAXAGE_FORVAL) : n;
}

// Nytt åldersförval: max 5 år (markupen hade 10). Körs FÖRE caReadUrlParams,
// så en sparad inställning och en delningslänk fortfarande vinner över förvalet.
//
// Byggs från JS och inte bara i HTML-snippeten av samma skäl som bagagefältet nedan:
// WordPress-sidan är en manuell kopia, så en ändring i snippeten syns inte förrän den
// klistrats in på nytt. Funktionen är idempotent och klarar båda kopiorna — den med rutan
// kvar och den utan.
var CA_MAXAGE_FORVAL = '5';

// Förvalet är 500 mil om året. Snittet, 1 243 mil, är samma siffra som Elbilsassistenten använder
// och står kvar som knapp under reglaget och i raden under fältet.
//
// step=1 hör ihop med snittet: markupen hade step=100, och 1243 är inte en multipel av det.
// Fältet blir då stepMismatch (alltså :invalid) och pilarna hoppar till 1200/1300.
var CA_KM_FORVAL = '500', CA_KM_SNITT = '1243';
function caForvalKorstracka() {
  var km = document.getElementById('ca-km');
  if (!km) return;
  km.step = '1';
  km.value = CA_KM_FORVAL;
  if (document.getElementById('ca-km-hint')) return;   // idempotent: snippeten kan bära den
  var hint = document.createElement('div');
  hint.id = 'ca-km-hint';
  hint.style.cssText = 'font-size:0.72rem;color:#8b93a7;margin-top:5px;line-height:1.4;';
  hint.innerHTML = 'Genomsnittssvensken kör <b>1 243 mil/år</b> — ändra till din egen siffra.';
  km.parentNode.insertBefore(hint, km.nextSibling);
}

// ── Val som knappar i stället för rullgardiner ───────────────────────────────
// En rullgardin döljer alternativen tills man öppnar den, och tvingar fram två klick för
// ett val mellan fem. Med fyra fält kvar i formuläret finns det plats att visa dem: ikonen
// säger vad valet ÄR innan man läst etiketten, och det aktiva valet syns utan att man
// öppnar något.
//
// SELECTEN BLIR KVAR och är fortfarande värdet — knapparna sätter .value och skickar
// change. Allt annat (caReadUrlParams, caCheckChanges, payloaden) läser
// selecten och behöver inte veta att den fått ett nytt ansikte. Samma grepp som
// märkesväljaren använder mot sin dolda select.
var caChipsRader = [];

// Karosserna, sedda från sidan med nosen åt höger i en ruta på 240 x 78. Varje form har sin kaross, sina rutor,
// taklinjens glans, hjulens lägen och radie, strålkastaren och baklyset. caVagBil ritar resten.
var CA_KAROSS = {
  sedan: { kropp: 'M9 57C5 50 7 42 14 38c11-5 27-7 42-9C74 16 95 8 123 8c28 0 46 8 63 21 20 2 36 6 43 13 5 5 5 12 2 17l-22 2a21 21 0 0 0-42 0H73a21 21 0 0 0-42 0l-17-1z',
    rutor: 'M65 30C82 19 98 13 120 13v17zM126 13c22 0 37 6 51 17h-51z', tak: 'M58 28C76 16 96 9.5 123 9.5c26 0 44 7 60 19', hjul: [52, 188], r: 17,
    dorr: 'M123 32v26M68 33c-3 8 1 15 6 21M178 33c-1 8-6 13-11 18', spegel: [176, 30], fram: [212, 40], bak: 'M9 43c2-3 5-4.5 11-5.5l-2 6.5-10 2z' },
  halvkombi: { kropp: 'M36 57C32 49 33 40 37 33 43 19 56 9 75 7c22-3 47-2 62 3 13 4 23 13 32 21 17 2 30 6 35 12 4 5 4 11 2 15l-14 2a20 20 0 0 0-40 0H92a20 20 0 0 0-40 0l-13-1z',
    rutor: 'M52 30c6-12 14-17 27-18h20v18zM105 12c18-1 29 2 38 8l12 10h-50z', tak: 'M54 15c7-5 14-7 23-7.5 22-2 44-1 59 3', hjul: [72, 172], r: 16,
    dorr: 'M102 32v26M156 33c-1 8-5 12-9 17', spegel: [154, 30], fram: [188, 40], bak: 'M37 36c3-2 6-3 10-3l-3 9-9 2z' },
  kombi: { kropp: 'M9 57C5 48 7 34 13 25 19 13 29 8 44 7c28-3 78-2 96 2 16 4 29 13 40 22 22 2 40 6 48 12 5 5 5 12 3 17l-22 1a21 21 0 0 0-42 0H73a21 21 0 0 0-42 0l-17-1z',
    rutor: 'M24 29c4-11 11-16 23-17h23v17zM76 12h42v17H76zM124 12c20 1 33 7 47 17h-47z', tak: 'M30 12c5-3 10-4 16-4 30-2 74-2 92 2', hjul: [52, 188], r: 17,
    dorr: 'M121 32v26M73 32v14M176 33c-1 8-5 12-9 18', spegel: [173, 30], fram: [212, 41], bak: 'M12 28c3-1 5-1 8 0l-4 14-8 1z', extra: '<path d="M46 6V3h86l6 4" fill="none" stroke="#dbe2f5" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' },
  suv: { kropp: 'M9 53C6 40 7 22 13 12 17 3 27-2 42-3c30-3 74-2 91 2 15 4 28 15 39 25 25 2 45 6 53 12 5 5 6 13 4 20l-18 2a23 23 0 0 0-46 0H75a23 23 0 0 0-46 0l-15-1z',
    rutor: 'M22 22c2-13 8-18 21-19h23v19zM72 3h42v19H72zM120 3c19 1 29 8 41 19h-41z', tak: 'M26 3c5-3 10-4 16-4 30-2 72-2 90 2', hjul: [52, 188], r: 19,
    dorr: 'M117 25v30M69 25v18M167 27c-1 8-4 14-8 20', spegel: [164, 24], fram: [210, 34], bak: 'M10 20c3-1 5-1 8 0l-2 17-9 1z',
    extra: '<path d="M44-4v-4h84l6 4" fill="none" stroke="#dbe2f5" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M27 58a25 25 0 0 1 50 0h86a25 25 0 0 1 50 0" fill="none" stroke="#1d1636" stroke-width="5"/>' }
};

/** Bilen från sidan. id skiljer gradienterna åt mellan bilarna, form är en nyckel i CA_KAROSS. */
function caVagBil(id, ljus, lack, mork, form) {
  var f = CA_KAROSS[form] || CA_KAROSS.sedan;
  function hjul(x) {
    var ekrar = '';
    for (var v = 0; v < 360; v += 72) ekrar += '<path d="M-2.2-3L-1.4-11.5h2.8L2.2-3z" transform="rotate(' + v + ')"/>';
    return '<g transform="translate(' + x + ' ' + (77 - f.r) + ') scale(' + (f.r / 17).toFixed(3) + ')"><circle r="17" fill="#120d22"/><g class="ca-vag-hjul"><circle r="12.5" fill="#4b5068"/><g fill="#eef2ff">' + ekrar + '</g><circle r="3.4" fill="#cbd5e1"/></g><circle r="12.5" fill="none" stroke="#dbe2f5" stroke-width="1.4"/></g>';
  }
  var lx = f.fram[0], ly = f.fram[1], a = f.hjul[0], b = f.hjul[1];
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 78" aria-hidden="true"><defs>' +
      '<linearGradient id="' + id + 'l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + ljus + '"/><stop offset=".5" stop-color="' + lack + '"/><stop offset="1" stop-color="' + mork + '"/></linearGradient>' +
      '<linearGradient id="' + id + 'r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc79a"/><stop offset=".35" stop-color="#5a3a86"/><stop offset="1" stop-color="#160f30"/></linearGradient>' +
      '<linearGradient id="' + id + 's"><stop offset="0" stop-color="#fff3c4" stop-opacity=".9"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient></defs>' +
    '<ellipse cx="' + (a + b) / 2 + '" cy="76" rx="' + (b - a) * .82 + '" ry="5" fill="#0b0718" opacity=".6"/>' +
    '<path class="ca-vag-ljus" d="M' + (lx + 17) + ' ' + (ly + 3) + 'l92-13v44l-92-24z" fill="url(#' + id + 's)"/>' +
    '<g class="ca-vag-kaross">' + (f.extra || '') + '<path d="' + f.kropp + '" fill="url(#' + id + 'l)"/>' +
      '<path d="' + f.rutor + '" fill="url(#' + id + 'r)"/>' +
      '<path d="' + f.tak + '" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".9"/><path d="M' + (a - 32) + ' ' + ly + 'q' + (b - a) * .7 + '-7 ' + (b - a + 62) + ' 0" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>' +
      '<path d="' + f.dorr + '" fill="none" stroke="' + mork + '" stroke-width="1.1" opacity=".75"/><path d="M' + ((a + b) / 2 - 16) + ' ' + (ly - 2) + 'h10" stroke="' + mork + '" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M' + (a + f.r + 4) + ' 58H' + (b - f.r - 4) + 'v3H' + (a + f.r + 4) + 'z" fill="#120d22" opacity=".6"/><path d="M' + f.spegel[0] + ' ' + f.spegel[1] + 'l7-5 5 1-3 5z" fill="' + lack + '"/>' +
      '<path d="M' + lx + ' ' + ly + 'c8 .5 14 2 18 6l-11 .6c-4-1-6-3-7-6.6z" fill="#fffbe0"/><path d="' + f.bak + '" fill="#ff3d5e"/></g>' +
    hjul(a) + hjul(b) + '</svg>';
}

// Kategoriernas bilar. De skiljer sig i form, så att man ser skillnaden utan att läsa, och i lack, så att de är lätta att minnas.
// Elbilen står vid en laddstolpe och laddhybriden bär både blixt och bensindroppe.
var CA_KAT_BIL = {
  smaabil: ['#ffd9cf', '#ff7f6b', '#b3264a', 'halvkombi'],
  familjebil: ['#ffffff', '#cfc1ff', '#6f55c7', 'kombi'],
  suv: ['#d6f0ff', '#4fb0f5', '#1d4fa3', 'suv'],
  elbil: ['#d8ffe9', '#3ddc97', '#0b7a5a', 'sedan'],
  laddhybrid: ['#fff1c9', '#ffb938', '#b5571a', 'halvkombi']
};
var CA_KAT_IKON = {
  smaabil: caKatBil('ca-ik-sm', 'smaabil'),
  familjebil: caKatBil('ca-ik-fa', 'familjebil'),
  suv: caKatBil('ca-ik-su', 'suv'),
  elbil: caKatBil('ca-ik-el', 'elbil')
    .replace('</svg>', '<g class="ca-kat-stolpe"><path d="M-14 20C6 22 2 48 13 44" fill="none" stroke="#0f2f2a" stroke-width="3.5" stroke-linecap="round"/><rect x="-40" y="-2" width="26" height="78" rx="6" fill="#eafff5"/><rect x="-35" y="4" width="16" height="17" rx="3" fill="#0b5c48"/><path d="M-25 6l-6 8h4l-2 6 6-8h-4z" fill="#7dffc6"/></g></svg>'),
  laddhybrid: caKatBil('ca-ik-ph', 'laddhybrid')
    .replace('</svg>', '<g transform="translate(206 2)"><circle r="17" fill="#0b7a5a"/><path d="M3-11L-7 2h6l-2 9L7-2H1z" fill="#d8ffe9"/></g><g transform="translate(232 27)"><circle r="14" fill="#7c2d12"/><path d="M0-9c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" fill="#ffd58a"/></g></svg>')
};

// Linjeikoner till de andra valen: [färg, former i en ruta på 24 x 24].
var CA_VAL_IKON = {
  hem: ['#7dffc6', '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><g style="color:#facc15;stroke:#facc15"><path class="ca-lev-glod" d="M12.8 10.5L10 14.5h4L11.2 18"/></g>'],
  publik: ['#7dd3fc', '<rect x="4" y="3.5" width="9" height="17" rx="2"/><path d="M2.5 20.5h12M6.5 7h4"/><g style="color:#4ade80;stroke:#4ade80"><path class="ca-lev-glod" d="M9 10.5L7.5 13h2.5L8.5 15.5"/></g><path d="M13 12h2.5a1.5 1.5 0 0 1 1.5 1.5V17a1.8 1.8 0 0 0 3.6 0V9.5L18 7"/>'],
  bensin: ['#fb923c', '<rect x="4" y="3.5" width="9" height="17" rx="2"/><path d="M2.5 20.5h12"/><path class="ca-lev-glod" d="M6.5 6.5h4v4h-4z"/><path d="M13 12h2.5a1.5 1.5 0 0 1 1.5 1.5V17a1.8 1.8 0 0 0 3.6 0V9.5L18 7"/>'],
  diesel: ['#fbbf24', '<g class="ca-lev-hopp"><path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/><path class="ca-lev-glod" d="M10 11v6h1.5a3 3 0 0 0 0-6z"/></g>'],
  hybrid: ['#a3e635', '<g class="ca-lev-gung" style="transform-origin:4px 21px"><path class="ca-lev-glod" d="M5 19C4 10 9 4.5 20 4c.5 10-4 15.5-12 15"/><path d="M4 21c2-5 5-8 9-10"/></g>'],
  laddhybrid: ['#facc15', '<path d="M8 3v4M14 3v4"/><path d="M5.5 7h11v4a5.5 5.5 0 0 1-11 0z"/><path d="M11 16.5V19a2 2 0 0 0 2 2h5"/><g style="color:#4ade80;stroke:#4ade80"><path class="ca-lev-glod" d="M20 12l-2 3h3l-2 3"/></g>'],
  el: ['#facc15', '<path class="ca-lev-glod" d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>'],
  alla: ['#c4b5fd', '<path class="ca-lev-glod" d="M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8z"/><path class="ca-lev-blink" d="M18.5 3.5v4M16.5 5.5h4"/><path class="ca-lev-blink ca-lev-blink2" d="M19 16v3M17.5 17.5h3"/>'],
  manuell: ['#a78bfa', '<circle cx="6" cy="5" r="1.8"/><circle cx="12" cy="5" r="1.8"/><circle cx="18" cy="5" r="1.8"/><circle cx="6" cy="19" r="1.8"/><circle cx="12" cy="19" r="1.8"/><path d="M6 7v10M12 7v10M6 12h12V7"/><circle class="ca-lev-vaxel" cx="12" cy="12" r="2.2"/>'],
  automat: ['#38bdf8', '<rect x="7.5" y="2.5" width="9" height="19" rx="4.5"/><path d="M10.5 6.5h3M10.5 9.5h3"/><g class="ca-lev-hopp"><circle class="ca-lev-glod" cx="12" cy="15.5" r="2.3"/></g>'],
  reglage: ['#c4b5fd', '<path d="M3 7h18M3 17h18" stroke-opacity=".5"/><circle class="ca-lev-fram" cx="15" cy="7" r="3" fill="#8b6cf0"/><circle class="ca-lev-bak" cx="9" cy="17" r="3" fill="#8b6cf0"/>'],
  jamfor: ['#ffb59b', '<path d="M12 4v16M7 20h10"/><g class="ca-lev-gung" style="transform-origin:12px 7px"><path d="M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z" fill="#ffb59b" fill-opacity=".3"/></g>'],
  konto: ['#c4b5fd', '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.5-4.5 3.5-6.5 7.5-6.5s7 2 7.5 6.5"/>'],
  verktyg: ['#f9a8d4', '<g class="ca-lev-gung" style="transform-origin:6px 18px"><path d="M15 3.5a5 5 0 0 0-4.6 6.8l-6.6 6.6a2.3 2.3 0 0 0 3.3 3.3l6.6-6.6a5 5 0 0 0 6.3-6.3l-3 3-3-.7-.7-3z" fill="#f9a8d4" fill-opacity=".25"/></g>'],
  mal: ['#7dffc6', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle class="ca-lev-glod" cx="12" cy="12" r="1.8"/>'],
  lista: ['#7dffc6', '<rect x="4.5" y="4" width="15" height="17" rx="2.5"/><path d="M9 3h6v3H9z"/><path class="ca-lev-blink" d="M8 11l1.2 1.2L11.5 10"/><path class="ca-lev-blink ca-lev-blink2" d="M8 16l1.2 1.2L11.5 15"/><path d="M14 11.5h2.5M14 16.5h2.5"/>'],
  underskattade: ['#fcd34d', '<path class="ca-lev-glod" d="M7 4h10l4 5.5L12 21 3 9.5z" fill="#fcd34d" fill-opacity=".22"/><path d="M3 9.5h18M9 9.5L12 21l3-11.500L12 4z"/>'],
  sok: ['#c4b5fd', '<g class="ca-lev-hopp"><circle cx="10.5" cy="10.5" r="6.5" fill="#c4b5fd" fill-opacity=".2"/><path d="M15.5 15.5L21 21"/></g>']
};
function caValIkon(namn) {
  var i = CA_VAL_IKON[namn];
  return i ? '<svg class="ca-val-ikon" style="color:' + i[0] + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + i[1] + '</svg>' : '';
}

var CA_IKONER = {
  'ca-category':     CA_KAT_IKON,
  'ca-fuel':         { 'spelar ingen roll': caValIkon('alla'), bensin: caValIkon('bensin'), diesel: caValIkon('diesel'),
                       hybrid: caValIkon('hybrid'), laddhybrid: caValIkon('laddhybrid'), el: caValIkon('el') },
  'ca-transmission': { 'spelar ingen roll': caValIkon('alla'), manuell: caValIkon('manuell'), automat: caValIkon('automat') },
  'ca-charger':      { 'true': caValIkon('hem'), 'false': caValIkon('publik') }
};

// Kategoriknapparnas ordning, minsta bil först. Den står HÄR och inte i HTML:ens
// option-ordning, eftersom selecten finns i två HTML-kopior varav en klistras in för hand
// i WordPress — en omordning där hade krävt en omklistring för en ren ordningsfråga.
// Selecten behåller Familjebil först, och det är den ordningen som avgör vad som är valt
// när sidan öppnas.
//
// En kategori som saknas här hamnar sist i stället för att försvinna: listan är en önskad
// ordning, inte ett filter.
var CA_KAT_ORDNING = ['smaabil', 'familjebil', 'suv', 'elbil', 'laddhybrid'];

/** Bygger en knapprad ur en selects egna options. Idempotent. */
function caChips(id) {
  var sel = document.getElementById(id);
  if (!sel || sel.dataset.chips) return;
  var ikoner = CA_IKONER[id] || {};
  sel.dataset.chips = '1';
  sel.style.display = 'none';

  var rad = document.createElement('div');
  rad.className = 'ca-chips';
  var ordning = Array.prototype.slice.call(sel.options);
  if (id === 'ca-category') {
    ordning.sort(function (a, b) {
      var ia = CA_KAT_ORDNING.indexOf(caCanonCat(a.value));
      var ib = CA_KAT_ORDNING.indexOf(caCanonCat(b.value));
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }
  ordning.forEach(function (o) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ca-chip';
    b.dataset.varde = o.value;
    // Prislappen st\u00e5r bara p\u00e5 kategoriknapparna: det \u00e4r de som b\u00e4r ett f\u00f6rval, och en
    // rad under "Ja"/"Nej" i laddboxfr\u00e5gan hade varit brus.
    var forval = id === 'ca-category' ? CA_KAT_FORVAL[caCanonCat(o.value)] : null;
    b.innerHTML = '<span class="ca-chip-ikon">' + (ikoner[o.value] || '\u2022') + '</span>'
      + '<span class="ca-chip-txt">' + caEsc(o.textContent) + '</span>'
      + (forval ? '<span class="ca-chip-hint">' + caEsc(forval.hint) + '</span>' : '');
    rad.appendChild(b);
  });
  sel.parentNode.insertBefore(rad, sel.nextSibling);

  function synka() {
    Array.prototype.forEach.call(rad.children, function (b) {
      b.classList.toggle('ca-chip-aktiv', b.dataset.varde === sel.value);
    });
  }
  rad.addEventListener('click', function (e) {
    var b = e.target.closest('.ca-chip');
    if (!b) return;
    sel.value = b.dataset.varde;
    // Växellådan slutar följa kategorin, och drivmedlet slutar följa laddboxen, så snart man
    // valt själv — se caVaxelladeForval och caUpdateFuelVisibility.
    if (id === 'ca-transmission' || id === 'ca-fuel') sel.dataset.rord = '1';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    synka();
  });
  caChipsRader.push(synka);
  synka();
}

/**
 * Håller knapparna i takt med selecten när NÅGON ANNAN ändrar den.
 *
 * <p>En tilldelning i JS utlöser inget change-event, och formuläret sätter värden
 * programmatiskt på flera ställen: sparade sökningar, delningslänkar, Nollställ, och
 * caUpdateFuelVisibility som tvingar drivmedlet till "spelar ingen roll" för elbil. Utan
 * den här skulle knapparna visa ett annat val än det som faktiskt skickas.
 */
function caSynkaChips() { caChipsRader.forEach(function (f) { f(); }); caBytVagBil(); }

/**
 * Växellådans förval följer kategorin: AUTOMAT överallt utom på Småbil, där manuell är
 * regel och inte undantag i det prisläget.
 *
 * <p>"Ekonomibil" är samma sak som Småbil — det är ett ALIAS (CA_CAT_ALIAS) från en äldre
 * version av formuläret, och lever kvar i sparade sökningar och delningslänkar. Därför
 * jämförs den kanoniserade kategorin, inte råvärdet.
 *
 * <p>Rör aldrig ett val användaren gjort själv (dataset.rord), och aldrig när fältet är
 * dolt: för elbil och laddhybrid tvingar caUpdateFuelVisibility värdet till "spelar ingen
 * roll", och ett förval ovanpå det hade skickat en växellåda på en bil som inte har någon.
 */
/**
 * Åldersförvalet följer kategorin.
 *
 * <p>Elbil och laddhybrid: 5 år. Tekniken och räckvidden rör sig snabbt, och batterigarantin
 * är det som avgör om en äldre bil är ett fynd eller en risk.
 *
 * <p>Familjebil och SUV: 5 år. De köps som bruksbilar och ska hålla några år till, så
 * garanti och servicehistorik väger tyngre än det sista prisavdraget.
 *
 * <p>Småbil/ekonomibil: 10 år. Där är en äldre bil ofta hela poängen — en tio år gammal
 * kombi är billig, driftsäker och väl beprövad, och ett femårstak hade stängt ute precis
 * det utbudet.
 *
 * <p>Samma två regler som växellådan: rör aldrig ett val användaren gjort själv, och jämför
 * den KANONISERADE kategorin — "ekonomibil" är ett alias för "smaabil" och lever kvar i
 * sparade sökningar.
 */
var CA_ALDER_PER_KATEGORI = { elbil: '5', laddhybrid: '5', familjebil: '5', suv: '5', smaabil: '10' };

/**
 * Prislappen på kategoriknappen — och förvalet den sätter.
 *
 * <p>Ersätter snabbstartsraden, som var fyra knappar ovanför fem kategoriknappar där båda
 * raderna gjorde nästan samma sak. Nu bär kategorin sitt eget förval, och formuläret blev en
 * rad kortare utan att något val försvann.
 *
 * <p><b>Beloppen är hämtade ur {@link CA_BUDGET_LEVELS}, inte påhittade.</b> Varje kategori
 * får den nivå där segmentets normala bilar faktiskt börjar: familjebil 300 000 (Enyaq från
 * 279 000 som elbil), SUV 350 000 (XC60 från 308 000), elbil 300 000, laddhybrid 250 000
 * (Passat GTE 199 000, V60 T8 209 000) och småbil 125 000 (Picanto 84 000, Yaris 125 000).
 * Alla ligger dessutom på reglagets rutnät — ett förval som inte går att ställa in för hand
 * hade sett ut som ett fel. Rutnätet är 10 000 kr under 300 000 och 25 000 därutöver, och
 * småbilens 125 000 låg mellan två steg: reglaget snäppte tyst till ett annat tal än det
 * knappen lovade. 130 000 är samma tal som snäppningen ändå landade på.
 *
 * <p>Kortformen "300k" är inte kosmetik. Fem lika breda knappar i heroens spalt ger 49 px
 * innanför kanterna, och "el · 300 000 kr" mätte 65 px — den spillde ut ur knappen medan de
 * andra låg på 48 av 49. Utskrivet belopp fick alltså plats bara så länge inget drivmedel stod
 * före det.
 *
 * <p>Familjebil och SUV bär el, småbilen inget: "bensin" på småbil hade varit en gissning
 * om en köpare vi inte vet något om.
 *
 * <p>SUV:en bar inget drivmedel förut men fick el ändå, eftersom laddbox hemma står på Ja
 * som förval och regeln "laddbox ⇒ el" gäller alla kategorier utom de två som redan svarat
 * på frågan. Chipset lovade alltså "350k" medan sökningen blev en elbilssökning. Nu står
 * det som det är.
 *
 * <p>Beloppen följer den svenska begagnatmarknaden 2026. Medianen för en begagnad SUV ligger
 * runt 230 000, men förvalet pekar på 250 000: med el på SUV namngav prisgolvstabellen bara
 * fyra modeller under 230 000, och en av dem låg 100 kr under taket. Ett förval ska peka på
 * ett belopp där det finns något att välja på, inte på medianen.
 * Familjebilen, som är startläget, står på 200 000 sedan 2026-12-26 på användarens begäran. Med el
 * räcker det till Kona Electric, MG5 och MG4.
 *
 * Bara familjebilen bär el. SUV och småbil är bensin eller hybrid tills man säger att man har
 * laddare hemma, se caUpdateFuelVisibility.
 */
var CA_KAT_FORVAL = {
  familjebil: { budget: 200000, drivmedel: 'el', hint: 'el · 200k' },
  suv:        { budget: 250000,                  hint: '250k' },
  elbil:      { budget: 300000,                  hint: '300k' },
  laddhybrid: { budget: 250000,                  hint: '250k' },
  smaabil:    { budget: 130000,                  hint: '130k' }
};

/**
 * Sätter kategorins förval — men aldrig över något användaren själv bestämt.
 *
 * <p>Samma regel som växellådan, åldern och drivmedlet: {@code dataset.rord} betyder att
 * människan valt själv, och då rör vi ingenting. Reglaget får sin flagga när man drar i det,
 * och {@code caForvalPaus} stänger av hela mekanismen medan en sparad sökning, en
 * delningslänk eller en historikpost återställs — de ÄR egna val, de sattes bara
 * programmatiskt.
 */
function caKategoriForval() {
  if (caForvalPaus) return;
  var kat = caCanonCat(document.getElementById('ca-category').value);
  var f = CA_KAT_FORVAL[kat];
  if (!f) return;
  var slider = document.getElementById('ca-budget-slider');
  if (slider && !slider.dataset.rord && String(slider.value) !== String(f.budget)) {
    slider.value = f.budget;
    // Eventet MÅSTE skickas under caUtanForval. Lyssnaren som märker "användaren drog
    // reglaget själv" lyssnar på input, så förvalet flaggade annars sig självt som ett eget
    // val och avstod för alltid efteråt: bara det FÖRSTA kategoriklicket flyttade budgeten,
    // och Småbil lovade 130k medan reglaget stod kvar på SUV:ens 230 000.
    caUtanForval(function () {
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    // Direkt, inte via eventet: vid sidladdning körs det här FÖRE caBindChangeListeners, så
    // ingen lyssnare fångade input-eventet. Pluppen stod på 250 000 medan fyllnaden och
    // beloppet visade markupens 200 000 — linjen slutade en bit till vänster om pluppen.
    caUpdateSliderFill();
  }
  var fuel = document.getElementById('ca-fuel');
  if (f.drivmedel && fuel && !fuel.dataset.rord && fuel.value !== f.drivmedel) {
    fuel.value = f.drivmedel;
    fuel.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

/**
 * Kör en återställning UTAN att de smarta förvalen får säga sitt.
 *
 * <p>De tre förvalen (drivmedel, växellåda, ålder) backar för ett eget val via dataset.rord.
 * En sparad sökning, en delningslänk och en historikpost ÄR egna val — de sattes bara
 * programmatiskt, och en JS-tilldelning bär ingen flagga. Utan skydd skrev förvalet över dem
 * i samma andetag som de återställdes: en sparad bensinsökning med laddbox hemma kom tillbaka
 * som elbilssökning.
 *
 * <p>FÖRSTA försöket satte dataset.rord vid återställningen, och det var värre än felet det
 * lagade: ca-prefs skrivs vid VARJE sökning, så alla som använt appen förut fick flaggan satt
 * redan vid sidladdning — och då slog laddbox-regeln aldrig till igen under hela besöket.
 * Skyddet måste gälla ÖGONBLICKET, inte resten av sessionen. dataset.rord betyder fortfarande
 * exakt en sak: människan klickade själv.
 */
var caForvalPaus = false;

function caUtanForval(fn) {
  caForvalPaus = true;
  try { fn(); } finally { caForvalPaus = false; }
}

/**
 * Startläget VARJE landning möter: Familjebil, El, laddare hemma <b>Nej</b>, 500 mil och 200 000 kr.
 *
 * <p><b>Varför Nej.</b> Förvalet är den som laddar publikt. El är förvalt ändå (se
 * caUpdateFuelVisibility), och då väljer servern bilar med lång räckvidd.
 *
 * <p><b>Beloppet kommer ur kategorin</b> (CA_KAT_FORVAL), inte ur markupen. Förut gällde
 * kategoriförvalet först när man BYTTE kategori, så reglaget och Familjebil-knappen kunde
 * visa olika belopp för den som inte rörde något. 46 % av bilköparna siktar på
 * 100 000–299 999 kr och bara 10 % på över en halv miljon, så förvalet ligger kvar i mitten
 * av det spannet. Formuläret söker dessutom begagnat, vilket är vad 47 % planerar att köpa.
 *
 * <p><b>Gäller varje landning, även för den som sökt förut</b> (sedan 2026-09-25). Förut
 * återställdes förra sökningens val ur ca-prefs och funktionen avstod då helt — så den som
 * en gång sökt på bensin och 150 000 landade där för alltid, aldrig på startläget.
 * Delningslänkar, sparade sökningar och historikposter vinner fortfarande: de sätts efter
 * det här anropet, och en parameter i länken får funktionen att avstå.
 */
function caForvalStartlage() {
  var chg = document.getElementById('ca-charger');
  if (!chg) return;
  try {
    var p = new URLSearchParams(window.location.search);
    if (p.has('charger') || p.has('fuelType') || p.has('category') || p.has('budget')) return;
  } catch (e) {}
  chg.value = 'false';
  // Kategorins förval gäller från FÖRSTA bildrutan, inte först när man byter kategori.
  // Annars står reglaget på markupens belopp medan Familjebil-knappen lovar sitt eget, och
  // knappen ljuger för den som inte rör något.
  caKategoriForval();
  // Utan det här anropet står drivmedlet kvar på "spelar ingen roll": en tilldelning i JS
  // utlöser inget change-event, och det är lyssnaren som sätter el.
  //
  // Anropet låg förut efter en retur på `chg.value === "true"` med motiveringen "markupen
  // är redan omklistrad — inget att göra". Men det fanns något att göra, och sedan sidan
  // klistrades om med Ja förvalt hoppade funktionen över precis det den fanns till för.
  caUpdateFuelVisibility();
}

/** Nollställ ska ge ett JUNGFRULIGT formulär — annars sitter förra sökningens egna val kvar för alltid. */
function caSlappEgnaVal() {
  ['ca-fuel', 'ca-transmission', 'ca-maxage', 'ca-budget-slider'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) delete el.dataset.rord;
  });
}

function caAlderForval() {
  var a = document.getElementById('ca-maxage');
  if (caForvalPaus || !a || a.dataset.rord) return;
  var kat = caCanonCat(document.getElementById('ca-category').value);
  var v = CA_ALDER_PER_KATEGORI[kat];
  if (!v) return;
  a.value = v;
}

function caVaxelladeForval() {
  var t = document.getElementById('ca-transmission');
  var falt = document.getElementById('ca-transmission-field');
  if (caForvalPaus || !t || t.dataset.rord) return;
  if (falt && falt.style.display === 'none') return;
  var kat = caCanonCat(document.getElementById('ca-category').value);
  t.value = (kat === 'smaabil') ? 'manuell' : 'automat';
  caSynkaChips();
}

/**
 * Fyra fält framme, resten under "Fler val".
 *
 * <p>Formuläret hade nio rutor, och de flesta har ett förval som stämmer för nästan alla.
 * Det som verkligen styr svaret är kategori, budget, laddmöjlighet och drivmedel — resten är
 * finjustering. Nio frågor läser som ett formulär man ska fylla i; fyra läser som en fråga
 * man ska svara på.
 *
 * <p><b>Ihopfällt, inte borttaget.</b> Varje ruta här styr något riktigt: körsträckan sätter
 * milprofilen och driftkostnadsregeln, växellådan och bagaget har egna kodvakter, och åldern
 * avgör vilka årsmodeller Blocket mäts mot. Raderade hade de tagit sina vakter med sig — se
 * vad som nästan hände när #ca-newcar försvann och maxAgeYears tyst blev null.
 *
 * <p>Rutorna FLYTTAS in i behållaren i stället för att döljas, så rutnätet inte får hål.
 * Körs efter caEnsureCargoField, eftersom bagagefältet injiceras därifrån.
 */
function caFlerVal() {
  if (document.getElementById('ca-fler')) return;

  // PASSAGERARE bort ur formuläret HELT, inte in under Fler val. Behöver man en större bil
  // väljer man kategorin Familjebil, och den tänder samma vakt: requiresFamilySizedCar är
  // "kategori innehåller familj ELLER användning innehåller familj ELLER passagerare >= 5".
  // Värdet (4, markupens förval) skickas fortfarande, så prompten och cachenyckeln ser
  // likadana ut. Kvar utan väg in är bara "icke-familjekategori OCH 5+ passagerare" — en
  // liten bil till sex personer, och det svaret vore ändå fel.
  var pass = document.getElementById('ca-passengers');
  var passRuta = pass && pass.closest ? pass.closest('.ca-field') : null;
  if (passRuta) passRuta.style.display = 'none';

  // ANVÄNDNING bort ur formuläret på samma sätt (2026-09-04). Fältet matar en enda mening i
  // prompten ("Användning: pendling"), och den vakt det en gång fanns för — usage som
  // innehåller "familj" i requiresFamilySizedCar — kan inte tändas av rullgardinens
  // alternativ (pendling/blandat/landsväg/stad). Kategorin Familjebil tänder samma vakt.
  // Markupens förval skickas fortfarande, så prompten och cachenyckeln ser likadana ut.
  var usage = document.getElementById('ca-usage');
  var usageRuta = usage && usage.closest ? usage.closest('.ca-field') : null;
  if (usageRuta) usageRuta.style.display = 'none';

  // DRIVMEDLET flyttar in hit (2026-09-04). Laddarfrågan avgör det i båda riktningarna —
  // Ja ger El, Nej ger bensin/elhybrid — och den som vill säga "diesel" hittar rutan här.
  // Raden #ca-fuel-sum nedanför visar alltid vad valet blev, så inget sker i det tysta.
  var ids = ['ca-fuel', 'ca-cargo', 'ca-transmission', 'ca-maxage'];
  var rutor = [];
  ids.forEach(function (id) {
    var el = document.getElementById(id);
    var ruta = el && el.closest ? el.closest('.ca-field') : null;
    if (ruta && rutor.indexOf(ruta) === -1) rutor.push(ruta);
  });
  if (!rutor.length) return;

  var knapp = document.createElement('button');
  knapp.type = 'button';
  knapp.id = 'ca-fler-btn';
  knapp.setAttribute('aria-expanded', 'false');
  knapp.innerHTML = caValIkon('reglage') + '<span>Fler val</span><span class="ca-fler-hint">drivmedel, bagage, växellåda, ålder</span><span class="ca-fler-pil">▾</span>';

  var box = document.createElement('div');
  box.id = 'ca-fler';
  box.className = 'ca-grid';
  box.hidden = true;

  // Knappen och lådan läggs EFTER den rutnätsrad där första flyttade fältet satt — inte
  // inuti den. Ett .ca-grid som barn till ett annat .ca-grid blir en cell som i sin tur är
  // ett rutnät, och då hamnar de utfällda fälten i EN kolumn medan cellen bredvid gapar tom.
  // Det syntes först när provet fällde ut lådan; hopfälld såg allt rätt ut.
  var ankare = rutor[0];
  var rad = ankare.closest('.ca-grid') || ankare.parentNode;
  rad.parentNode.insertBefore(knapp, rad.nextSibling);
  knapp.parentNode.insertBefore(box, knapp.nextSibling);
  rutor.forEach(function (r) { box.appendChild(r); });

  // Sammanfattningsraden står MELLAN de synliga fälten och knappen: drivmedlet är inte
  // längre en fråga på skärmen, och då måste svaret synas någonstans.
  var sum = document.createElement('div');
  sum.id = 'ca-fuel-sum';
  knapp.parentNode.insertBefore(sum, knapp);
  caDrivmedelsrad();

  // Rader som blev helt tomma när fälten flyttades ska inte lämna en lucka i formuläret.
  Array.prototype.forEach.call(document.querySelectorAll('#ca-wrap .ca-grid'), function (g) {
    if (g.id === 'ca-fler') return;
    var kvar = g.querySelectorAll('.ca-field');
    var synliga = Array.prototype.filter.call(kvar, function (f) { return f.style.display !== 'none'; });
    if (!synliga.length) g.style.display = 'none';
  });

  knapp.addEventListener('click', function () {
    var oppet = box.hidden;
    box.hidden = !oppet;
    knapp.setAttribute('aria-expanded', oppet ? 'true' : 'false');
    knapp.classList.toggle('ca-fler-oppen', oppet);
  });
}

function caAnpassaBegagnatFormular() {
  var maxAge = document.getElementById('ca-maxage');
  if (maxAge) maxAge.value = CA_MAXAGE_FORVAL;

  // Åldersrutan göms inte längre — den flyttar in under "Fler val" tillsammans med de andra
  // sällanfrågorna (se caFlerVal). Förvalet 5 år står kvar, men den som vill ha en äldre bil
  // kan fortfarande säga det: att gömma ett val är sämre än att fälla ihop det.

  // Notisen kan redan stå i markupen (snippeten omklistrad) ELLER byggas ur ny/begagnad-rutan.
  // BÅDA vägarna måste kompakteras, annars ser WordPress-sidan annorlunda ut än test.html —
  // och den skillnaden syns inte förrän någon klistrar om snippeten.
  var befintlig = document.getElementById('ca-usedcar-note');
  if (befintlig) { caKompaktNotis(befintlig); return; }

  var sel = document.getElementById('ca-newcar');
  if (!sel) return;
  sel.value = 'false';
  var falt = sel.closest ? sel.closest('.ca-field') : null;
  if (!falt) { sel.style.display = 'none'; return; }
  falt.id = 'ca-usedcar-note';
  caKompaktNotis(falt);
}

/**
 * Notisen "Bilarna vi visar" som en smal rad över hela bredden.
 *
 * <p>Etiketten är borta sedan 2026-09-04: notisen är ingen fråga, och när drivmedelsrutan
 * flyttade ned under "Fler val" blev notisen ensam kvar i sin rutnätsrad — en halvbred ruta
 * med en tom cell bredvid. Idempotent, så den tål att köras på båda markupvarianterna.
 */
function caKompaktNotis(falt) {
  falt.style.gridColumn = '1 / -1';
  falt.innerHTML =
    // Neutral vit genomskinlighet i stället för en blå ram: sidans tema är violett, och en
    // blåtonad ruta läste som ett främmande element mitt i formuläret. Utseendet flyttat till
    // klassen i caToppCss — inline vinner alltid över en stilregel, så notisen gick inte att
    // ge en vänsterkant så länge ramen stod här.
    '<div class="ca-blocket-note">' +
    'Vi visar begagnade bilar från <b>Blocket</b>, <b>högst 5 år gamla</b>.' +
    '</div>';
}

// ── Bagagefiltret ────────────────────────────────────────────────────────────
// Byggs från JS och inte i HTML-snippeten: WordPress-sidan är en manuell kopia, så ett nytt
// fält i snippeten syns inte förrän den klistrats in på nytt. Injektionen är idempotent
// (returnerar direkt om #ca-cargo redan finns), så snippeten kan bära fältet också utan att
// det dubbleras — samma grepp som budgetrutan och burnout-laddaren.
// Rullgardin och inte reglage, trots att en fri siffra vore exaktare: ALL slider-styling i
// snippeten är bunden till #ca-budget-slider (ID-selektorer, inklusive ::-webkit-slider-thumb
// som inte går att sätta inline), och ett injicerat <style> blockeras av sidans CSP — samma
// begränsning som burnout-laddaren fick kringgå med Web Animations API. En select ärver
// .ca-field select automatiskt och ser rätt ut på WP-sidan utan att snippeten klistras om.
// Nivåerna bär exempelbilar av samma skäl som budgetrutan gör det: "400 l" säger ingenting
// förrän det står bredvid en bil man känner igen.
// Nivåerna är satta efter KAROSSTYP och inte efter jämna hundratal: det är karossen som avgör
// vad som får plats, och intervallen nedan är typiska för respektive klass. Modellnamnen står
// kvar som ankare — "500 l" säger ingenting förrän det står bredvid en bil man känner igen.
//
// EGEN STEGE FÖR ELBIL (2026-08-20). Ett batteri höjer golvet, så samma kaross rymmer olika
// mycket beroende på drivlina, och en stege med bensinbilar som ankare ljuger för den som sökt
// elbil. Laddhybrid och hybrid ligger kvar på bensinstegen: de bygger på samma karosser.
//
// ALLA ANKARE ÄR UPPMÄTTA UR cargo_spec, inte valda ur minnet — och det var nödvändigt, för
// den gamla listan var fel i tre av fem steg: Yaris stod som "minst 300" på 286 l, Golf som
// "minst 400" på 381, Niro som "minst 500" på 475, och sämst av allt bar 700-steget V90 (560)
// och EV9 (333), alltså två bilar som inte ens är i närheten. Ändras ett ankare: läs av
// GET /api/admin/cargo-specs igen, hitta inte på en siffra.
//
// Talen i kommentarerna nedan är avläsningen 2026-08-20 och står där för att nästa läsare ska
// kunna se att ankaret ligger ÖVER sin nivå utan att slå upp något.
var CA_CARGO_LEVELS = {
  // Elbilar: 600-steget är tunt med flit — mellan Model 3 (594) och Model Y (854) finns nästan
  // inga folkliga elbilar, och det är en sann sak om marknaden, inte en lucka i datan.
  el: [
    { v: 0,   txt: 'Spelar ingen roll' },
    { v: 300, txt: 'Minst 300 l — halvkombi (EX30, Zoe)' },                  // 318, 338
    { v: 400, txt: 'Minst 400 l — kompakt-SUV (Leaf, Kona Electric)' },      // 435, 466
    { v: 500, txt: 'Minst 500 l — mellanklass (IONIQ 5, ID.4)' },            // 527, 543
    { v: 600, txt: 'Minst 600 l — stor SUV (XPENG G9, Smart #5)' },          // 660, 630
    { v: 700, txt: 'Minst 700 l — stor SUV eller sk\xe5pbil (Model Y, \xeb-Berlingo)' } // 854, 775
  ],
  ovrigt: [
    { v: 0,   txt: 'Spelar ingen roll' },
    { v: 300, txt: 'Minst 300 l — halvkombi (Corolla, Golf)' },              // 361, 381
    { v: 400, txt: 'Minst 400 l — kompakt-SUV (Kamiq, Astra)' },             // 400, 422
    { v: 500, txt: 'Minst 500 l — mellankombi (XC60, V60)' },                // 505, 529
    { v: 600, txt: 'Minst 600 l — stor kombi eller stor SUV (Octavia, Tiguan)' }, // 600, 615
    { v: 700, txt: 'Minst 700 l — stor SUV eller sk\xe5pbil (Kodiaq, Sorento)' }  // 765, 898
  ]
};

/**
 * Stegen som gäller för nuvarande val — elbilsstegen bara när sökningen ÄR en elbilssökning.
 *
 * Samma villkor som caBudgetLevelsFor använder, och av samma skäl: drivmedelsrutan göms när
 * kategorin är "elbil" eller "laddhybrid" och nollställs då till "spelar ingen roll", så
 * kategorin måste läsas med. Laddhybrid räknas som bensin här — karossen är densamma.
 */
function caCargoLevels() {
  var cat = document.getElementById('ca-category');
  var fuel = document.getElementById('ca-fuel');
  var elbilssok = (cat && cat.value === 'elbil') || (fuel && fuel.value === 'el');
  return CA_CARGO_LEVELS[elbilssok ? 'el' : 'ovrigt'];
}

/**
 * Ritar om alternativen utan att tappa användarens val.
 *
 * Nivåernas VÄRDEN är identiska i båda stegarna — bara texten skiljer — så det valda talet
 * överlever alltid bytet. Vore de olika hade fältet tyst nollställts när drivmedlet ändrades,
 * alltså samma sorts osynliga återställning som bagagefältet redan drabbats av en gång.
 */
function caRenderCargoLevels() {
  var sel = document.getElementById('ca-cargo');
  if (!sel) return;
  var valt = sel.value;
  sel.innerHTML = caCargoLevels().map(function(n) {
    return '<option value="' + n.v + '">' + n.txt + '</option>';
  }).join('');
  sel.value = valt;
}
function caEnsureCargoField() {
  if (document.getElementById('ca-cargo')) return;
  var pass = document.getElementById('ca-passengers');
  if (!pass) return;
  var rad = pass.closest('.ca-grid');
  if (!rad) return;
  var opts = caCargoLevels().map(function(n) {
    return '<option value="' + n.v + '">' + n.txt + '</option>';
  }).join('');
  var wrap = document.createElement('div');
  wrap.className = 'ca-grid';
  wrap.innerHTML =
    '<div class="ca-field">' +
      '<label>Minsta bagageutrymme</label>' +
      '<select id="ca-cargo">' + opts + '</select>' +
    '</div>';
  rad.parentNode.insertBefore(wrap, rad.nextSibling);
}
/** Kravet i liter, eller null när "Spelar ingen roll" är valt. */
function caCargoValue() {
  var el = document.getElementById('ca-cargo');
  var v = el ? parseInt(el.value) : 0;
  return v > 0 ? v : null;
}
// Kategorin heter "Elbil" och betyder rena elbilar. Etiketten rättas också från JS eftersom
// WP-sidans snippet är en manuell kopia — annars stod "Elektrisk bil" kvar till nästa inklistring.
function caFixCategoryLabels() {
  var sel = document.getElementById('ca-category');
  if (!sel) return;
  for (var i = 0; i < sel.options.length; i++) {
    if (sel.options[i].value === 'elbil') sel.options[i].textContent = 'Elbil';
  }
}
/**
 * Trappan: var du står nu och vad en prenumeration ger.
 *
 * TVÅ steg sedan 2026-08-22, inte tre. Mellansteget "gratiskonto" är borta: alla utan
 * prenumeration har samma pott, och ett konto skapas för att prenumerera. Trattmätningen
 * bakom beslutet står i CarControllers kommentar — 13 sökningar på sju dygn från EN nyckel
 * och noll organiska konton, alltså en spärr som aldrig hade någon att omvända.
 *
 * Byggs från JS och inte i HTML-snippeten av två skäl: WP-sidan är en manuell kopia, så ett
 * nytt stycke i snippeten syns inte förrän den klistras om, och stegen bär INLINE-stilar
 * eftersom ett injicerat <style> blockeras av sidans CSP — samma begränsning som budgetrutan
 * och burnout-laddaren fick kringgå.
 *
 * Siffran kommer från CA_SEARCHES_PER_HOUR, som speglar CarControllers konstant. Hårdkodas
 * den här glider de isär vid nästa gränsändring.
 */
function caTrappanHtml(harRad) {
  var rad = function(etikett, text, stark) {
    return '<div style="display:flex;gap:8px;align-items:baseline;margin-top:6px">'
         + '<span style="flex:0 0 auto;font-weight:700;color:' + (stark ? '#fcd34d' : 'rgba(255,255,255,.55)') + '">'
         + etikett + '</span>'
         + '<span style="color:rgba(255,255,255,.8)">' + text + '</span></div>';
  };
  return (harRad ? '<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(245,158,11,.25)"></div>' : '')
       + rad('Utan konto', CA_SEARCHES_PER_HOUR + ' sökningar per timme — kostar ingenting', false)
       + rad('Med konto', CA_SEARCHES_INLOGGAD + ' sökningar per timme — kostar ingenting', false)
       + rad('29 kr/mån', '<b>obegränsat</b>, plus AI EV Laddassistent', true);
}

/**
 * Fyller rutan som visas när kvoten tagit slut.
 *
 * Rubriken kommer från SERVERNS 429-svar när det finns — den vet de riktiga gränserna och
 * pekar redan på nästa steg. Den statiska texten i snippeten sa "10 gratis sökningar den här
 * timmen", vilket var sant före 2026-08-16 och fel efteråt; att låta servern tala är enda
 * sättet att slippa den sortens glidning igen.
 */
function caFyllKvotrutan(serverMeddelande) {
  var box = document.getElementById('ca-rate-limit-box');
  if (!box) return;
  var rubrik = serverMeddelande || ('Du har använt dina ' + CA_SEARCHES_PER_HOUR + ' sökningar denna timme.');
  box.innerHTML = '<div style="font-weight:600">⏱ ' + rubrik + '</div>'
    + caTrappanHtml(true)
    // rel="opener" och inte noopener: target="_blank" implicerar noopener i alla moderna
    // webbläsare sedan 2021, och utan en opener-referens kan subscribe.html inte skicka
    // tillbaka CA_LOGIN. Då skapas kontot utan att appen någonsin får veta det. Se
    // meddelandelyssnaren nedan — den kontrollerar avsändarens origin.
    + '<div style="margin-top:10px"><a id="ca-rate-limit-link" href="' + CA_API_BASE
    + '/subscribe.html?from=bilradgivning" target="_blank" rel="opener">Prenumerera – 29 kr/mån →</a></div>';
}


function caReadUrlParams() {
  try {
    var p = new URLSearchParams(window.location.search);
    if (p.get('category'))   document.getElementById('ca-category').value   = caCanonCat(p.get('category'));
    // BARA när länken faktiskt bär en budget. Anropet stod förut utan villkor, och då
    // körde det med value=undefined på VARJE sidladdning — vilket satte reglaget till
    // caKopBudget (200 000) och kastade den budget caLoadPrefs just hade återställt. En
    // sparad sökning på 125 000 kom alltså alltid tillbaka som 200 000. Uppmätt, inte gissat.
    if (p.has('budget') || p.has('budgetMode')) {
      caSetBudgetMode(p.get('budgetMode') || 'köp', p.get('budget') ? parseInt(p.get('budget')) : undefined);
    }
    if (p.get('charger'))    document.getElementById('ca-charger').value     = p.get('charger');
    if (p.get('km'))         document.getElementById('ca-km').value          = p.get('km');
    if (p.get('usage'))      document.getElementById('ca-usage').value       = p.get('usage');
    if (p.get('passengers')) document.getElementById('ca-passengers').value  = p.get('passengers');
    if (p.get('newcar'))   { var ncEl3 = document.getElementById('ca-newcar'); if (ncEl3) ncEl3.value = p.get('newcar'); }
    if (p.get('fuelType'))    document.getElementById('ca-fuel').value        = p.get('fuelType');
    if (p.get('transmission')) { var t = document.getElementById('ca-transmission'); if (t) t.value = p.get('transmission'); }
    if (p.get('maxage')) { var ma = document.getElementById('ca-maxage'); if (ma) ma.value = p.get('maxage'); }
    if (p.get('cargo')) { var cg = document.getElementById('ca-cargo'); if (cg) cg.value = p.get('cargo'); }
    if (p.has('category') || p.has('budget')) { caUtanForval(caUpdateFuelVisibility); caCheckMismatch(); }
  } catch(e) { caWarn('länkens parametrar', e); }
}

function caSnapshotValues() {
  var t = document.getElementById('ca-transmission');
  var maSnap = document.getElementById('ca-maxage');
  caInitialValues = {
    category:     document.getElementById('ca-category').value,
    budget:       document.getElementById('ca-budget-slider').value,
    budgetMode:   caIsLeasing ? 'leasing' : 'köp',
    charger:      document.getElementById('ca-charger').value,
    km:           document.getElementById('ca-km').value,
    usage:        document.getElementById('ca-usage').value,
    passengers:   document.getElementById('ca-passengers').value,
    newcar:       caIsNewCar() ? 'true' : 'false',
    fuelType:     document.getElementById('ca-fuel').value,
    transmission: t ? t.value : 'spelar ingen roll',
    maxage:       maSnap ? maSnap.value : '',
    cargo:        (function(){ var c = document.getElementById('ca-cargo'); return c ? c.value : '0'; })()
  };
}

function caCheckChanges() {
  if (!caHasSearched) return;
  var ids  = ['ca-category','ca-budget-slider','ca-charger','ca-km','ca-usage','ca-passengers','ca-newcar','ca-fuel','ca-transmission','ca-maxage','ca-cargo'];
  var keys = ['category','budget','charger','km','usage','passengers','newcar','fuelType','transmission','maxage','cargo'];
  var anyChanged = false;
  ids.forEach(function(id, i) {
    var el = document.getElementById(id);
    if (!el) return;
    var field = el.closest('.ca-field');
    if (!field) return;
    var changed = el.value !== caInitialValues[keys[i]];
    field.classList.toggle('changed', changed);
    if (changed) anyChanged = true;
  });
  if ((caIsLeasing ? 'leasing' : 'köp') !== caInitialValues.budgetMode) anyChanged = true;
  var btn = document.getElementById('ca-btn');
  if (!btn) return;
  btn.classList.toggle('has-changes', anyChanged);
  // Under avsvalningen BÄR knappen sin nedräkning. Utan undantaget skrev varje ändring i
  // formuläret över texten med "Uppdatera resultat →" tills nästa sekundtick skrev tillbaka
  // siffran — en knapp som blinkar mellan "klicka på mig" och "vänta", medan den är låst.
  if (!caCooldownTimer) btn.textContent = anyChanged ? 'Uppdatera resultat →' : caSokIgenText();
}

function caBindChangeListeners() {
  var ids = ['ca-category','ca-budget-slider','ca-charger','ca-km','ca-usage','ca-passengers','ca-newcar','ca-fuel','ca-transmission','ca-maxage','ca-cargo'];
  ids.forEach(function(id) {
    var el = document.getElementById(id);
    if (!el) return;
    // Har användaren rört åldern själv slutar den följa kategorin — samma regel som
    // växellådan, och samma flagga.
    if (id === 'ca-maxage') el.addEventListener('change', function () { el.dataset.rord = '1'; });
    // Ett draget reglage ar ett eget val: kategoriforvalet ska inte kasta om det efterat.
    // Men BARA ett draget: förvalet skickar samma event för att rita om fyllnaden, och utan
    // caForvalPaus-villkoret flaggade det sig självt som ett mänskligt val.
    if (id === 'ca-budget-slider') el.addEventListener('input', function () {
      if (!caForvalPaus) el.dataset.rord = '1';
    });
    el.addEventListener('change', caCheckChanges);
    el.addEventListener('input', caCheckChanges);
  });
  ['ca-category','ca-budget-slider'].forEach(function(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', caCheckMismatch);
    el.addEventListener('input', caCheckMismatch);
  });
  var cat = document.getElementById('ca-category');
  var bud = document.getElementById('ca-budget-slider');
  var nc  = document.getElementById('ca-newcar');
  var chg = document.getElementById('ca-charger');
  // Forst forvalet, sedan de som laser vad forvalet satte.
  if (cat) cat.addEventListener('change', caKategoriForval);
  if (cat) cat.addEventListener('change', caUpdateFuelVisibility);
  if (cat) cat.addEventListener('change', caRenderEvBudgetHint);
  // Bagagestegen byter ankarbilar med drivmedlet (se caCargoLevels). Kategorin måste vara med
  // eftersom "elbil" göms drivmedelsrutan och nollställer den — utan den här raden hade en
  // elbilssökning fått bensinbilar som exempel.
  if (cat) cat.addEventListener('change', caRenderCargoLevels);
  if (chg) chg.addEventListener('change', caUpdateFuelVisibility);
  // Drivmedlet styr numera VILKEN nivåstege rutan läser (se caBudgetLevelsFor) — utan den här
  // raden byttes texten först när budgeten eller kategorin rördes, alltså oftast aldrig.
  var fuel = document.getElementById('ca-fuel');
  if (fuel) fuel.addEventListener('change', caRenderEvBudgetHint);
  if (fuel) fuel.addEventListener('change', caRenderCargoLevels);
  // Utan den här raden reagerade växellåde- och laddarrutan bara när KATEGORIN byttes —
  // drivmedelsrutan kunde stå på "El" med växellådefrågan kvar synlig hur länge som helst.
  if (fuel) fuel.addEventListener('change', caUpdateFuelVisibility);
  if (bud) bud.addEventListener('input', caUpdateSliderFill);
  if (nc)  nc.addEventListener('change', caUpdateMaxAgeVisibility);
}

function caCheckMismatch() {
  var warn = document.getElementById('ca-warning');
  if (!warn) return;
  var cat = document.getElementById('ca-category').value;
  var budget = parseInt(document.getElementById('ca-budget-slider').value) || 0;
  // Leasing undantas: där är budgeten kr/mån och taket är ett köppris, så jämförelsen
  // hade varnat för fel sak (eller aldrig utlöst, vilket den inte gjorde i praktiken).
  var over = caIsLeasing ? null : CA_OVER_CATEGORY[cat];
  if (over && budget > over.over) {
    warn.style.display = 'block';
    warn.textContent = '⚠️ ' + (CA_CAT_NAMES[cat] || cat) + ' kostar s\xe4llan mer \xe4n ' +
      over.over.toLocaleString('sv-SE') + ' kr. Byt till ' + over.byt +
      ' f\xf6r att f\xe5 ut n\xe5got av pengarna.';
  } else {
    warn.style.display = 'none';
  }
}

function caSaveHistory(recommendations) {
  try {
    var tEl = document.getElementById('ca-transmission');
    var entry = {
      category:        document.getElementById('ca-category').value,
      budget:          document.getElementById('ca-budget-slider').value,
      charger:         document.getElementById('ca-charger').value,
      km:              document.getElementById('ca-km').value,
      usage:           document.getElementById('ca-usage').value,
      passengers:      document.getElementById('ca-passengers').value,
      newcar:          caIsNewCar() ? 'true' : 'false',
      fuelType:        document.getElementById('ca-fuel').value,
      transmission:    tEl ? tEl.value : 'spelar ingen roll',
      budgetMode:      caIsLeasing ? 'leasing' : 'köp',
      timestamp:       Date.now(),
      recommendations: recommendations || []
    };
    var history = caGetHistory();
    var key = entry.category + '|' + entry.budget + '|' + entry.fuelType + '|' + entry.transmission + '|' + entry.km + '|' + entry.usage + '|' + entry.newcar;
    history = history.filter(function(h) {
      return (h.category + '|' + h.budget + '|' + h.fuelType + '|' + (h.transmission||'') + '|' + h.km + '|' + h.usage + '|' + h.newcar) !== key;
    });
    history.unshift(entry);
    history = history.slice(0, CA_HISTORY_MAX);
    localStorage.setItem(CA_HISTORY_KEY, JSON.stringify(history));
    caRenderHistory();
  } catch(e) { caWarn('att spara historik', e); }
}

function caGetHistory() {
  try {
    var raw = localStorage.getItem(CA_HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch(e) { return []; }
}

function caHistoryLabel(entry) {
  var cat = CA_CAT_NAMES[entry.category] || entry.category;
  var isLease = entry.budgetMode === 'leasing';
  var budget = parseInt(entry.budget).toLocaleString('sv-SE') + (isLease ? '\xa0kr/m\xe5n' : '\xa0kr');
  var fuel = (entry.fuelType && entry.fuelType !== 'spelar ingen roll') ? ' \xb7 ' + (CA_FUEL_NAMES[entry.fuelType] || entry.fuelType) : '';
  var trans = (entry.transmission && entry.transmission !== 'spelar ingen roll') ? ' \xb7 ' + (CA_TRANSMISSION_NAMES[entry.transmission] || entry.transmission) : '';
  var mode = isLease ? ' \xb7 Leasing' : '';
  return cat + ' \xb7 ' + budget + mode + fuel + trans;
}

function caTimeAgo(ts) {
  var diff = Date.now() - ts;
  var mins = Math.floor(diff / 60000);
  if (mins < 1) return 'nyss';
  if (mins < 60) return mins + ' min sedan';
  var hours = Math.floor(mins / 60);
  if (hours < 24) return hours + ' tim sedan';
  var days = Math.floor(hours / 24);
  return days === 1 ? 'ig\xe5r' : days + ' dagar sedan';
}

/**
 * Fäller ihop en låda bakom en klickbar rad — samma rad som "Fler val".
 *
 * <p>Under sökknappen låg två fullstora block som ingen bad om: den fria jämförelsen och
 * tidigare sökningar. De är bra att ha och dåliga att alltid se, vilket är precis vad en
 * hopfällbar rad är till för.
 *
 * <p><b>Öppet läge minns per flik</b> (sessionStorage, inte localStorage): den som fällt ut
 * jämförelsen för att använda den vill inte fälla ut den igen efter varje sökning, men nästa
 * besök ska börja lugnt igen.
 *
 * <p>Lådan göms med {@code hidden}-attributet OCH en explicit display-regel. Webbläsarens egen
 * {@code [hidden]}-regel förlorar mot vilken display-regel som helst med högre specificitet —
 * exakt samma fälla som gjorde att #ca-fler aldrig var ihopfälld i drift.
 */
/**
 * Rullar ned till appen när splashen är klar.
 *
 * <p><b>Varför.</b> På elitrobban.se ligger formuläret långt ned under sidans egen text och
 * bild — uppmätt låg Demo-raden 543 px under vikningen vid {@code scrollY 0}. Den som klickar
 * sig hit kommer för bilrådgivaren, och splashen har dessutom just lovat att den startar.
 * Utan den här raden möttes man av rubriken "Bilrådgivning" och fick leta själv.
 *
 * <p><b>Tre saker den aldrig gör.</b>
 * <ul>
 *   <li>Rör inte en läsare som redan tagit över. Hjul, touch, tangent eller en egen rullning
 *       under väntan avbryter — den som börjat läsa sidans text ska inte ryckas därifrån.</li>
 *   <li>Rullar inte om appen redan syns. Landar man med appen i bild finns inget att göra.</li>
 *   <li>Rullar inte förbi splashen. Den ligger som ett heltäckande lager och äter ändå rullningen;
 *       vi väntar tills den plockats bort ur DOM:en.</li>
 * </ul>
 *
 * <p>Splashen visas bara en gång per webbläsare ({@code SEEN_KEY} i splashskriptet), så för en
 * återvändare finns ingen splash att vänta på — därför rullar vi ändå efter en kort frist.
 * Taket på 25 s finns för det fall splashen fastnar: hellre en sen rullning än ingen alls.
 *
 * <p>Följer prefers-reduced-motion: samma slutposition, utan glidningen.
 */
function caRullaTillAppen() {
  var mal = document.getElementById('ca-wrap');
  if (!mal || window.location.hash) return;   // en ankarlänk vet bättre än vi
  var avbrutet = false;
  var startY = window.scrollY || 0;
  function taOver() { avbrutet = true; }
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (t) {
    window.addEventListener(t, taOver, { once: true, passive: true });
  });

  var start = Date.now();
  (function vanta() {
    if (avbrutet || Math.abs((window.scrollY || 0) - startY) > 40) return;
    var splash = document.querySelector('.ca-splash');
    var vantat = Date.now() - start;
    // Splashen kvar: vänta ut den. Ingen splash inom 1,2 s: det finns ingen att vänta på.
    if ((splash || vantat < 1200) && vantat < 25000) { setTimeout(vanta, 150); return; }
    var r = mal.getBoundingClientRect();
    var h = window.innerHeight || document.documentElement.clientHeight;
    if (r.top >= 0 && r.top < h * 0.5) return;  // appen syns redan
    var stilla = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { mal.scrollIntoView({ behavior: stilla ? 'auto' : 'smooth', block: 'start' }); } catch (_) {}
  })();
}

/**
 * Slår ihop resultatrubriken och dess knappar till EN rad.
 *
 * <p>"Dina rekommendationer" låg på en rad och "Kopiera lista / Dela länk / Spara sökning" på
 * nästa, direkt ovanför bilkorten. Två rader för en rubrik och tre knappar, precis där man vill
 * komma åt svaret.
 *
 * <p><b>Ihopslagna, inte gömda.</b> Knapparna är sådant man gör i samma andetag som man läser
 * svaret — bakom ett extra klick hade de blivit osynliga i praktiken. Rubriken tar vänsterkanten,
 * knapparna högerkanten, och på en smal skärm bryter de till egen rad av sig själva:
 * {@code .ca-result-header} har redan {@code flex-wrap:wrap}.
 *
 * <p>Flyttas i DOM:en i stället för att styras med CSS — de är syskon, och två syskon går inte
 * att lägga på samma flexrad utan att den ena blir barn till den andra. Idempotent, och
 * knapparnas egen visning ({@code style.display}) rörs inte: den sätts och nollställs på
 * knapparna själva, inte på behållaren.
 */
/**
 * Gömmer undan "Dela sökning" och "Nollställ" ur huvudknappraden.
 *
 * <p>De satt som två fyrkantiga knappar bredvid "Hitta min bil" och tog plats från sidans enda
 * viktiga knapp. Nu ligger de som små textlänkar på egen rad under den — undanstoppade men
 * fortfarande nåbara. Delning finns dessutom kvar i resultatpanelen.
 *
 * <p><b>Varför i kod och inte bara i markupen.</b> Blocket är omklistrat i WordPress-sidan, och
 * en ändring i wordpress-snippet.html syns inte förrän någon klistrar in det på nytt. Samma
 * grepp som evFixPromoText i ev-charging.js: skriptet laddas på sidan och uppdateras vid deploy,
 * så det kan flytta knapparna direkt. Har blocket redan den nya raden gör funktionen ingenting.
 *
 * <p>Stilen skrivs med TVÅ id-selektorer. Blockets egen CSS ligger i en {@code <style>} i
 * body:n, alltså senare i dokumentordningen än ett injicerat huvud-style — vid samma
 * specificitet hade blockets gamla knappstil vunnit.
 */
function caGomUndanSmaval() {
  var dela = document.getElementById('ca-share-search-btn');
  var noll = document.getElementById('ca-reset-btn');
  if (!dela && !noll) return;

  if (!document.getElementById('ca-smaval-style')) {
    var st = document.createElement('style');
    st.id = 'ca-smaval-style';
    st.textContent =
      '#ca-smaval{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:10px;}' +
      '#ca-smaval .ca-smaval-sep{color:rgba(255,255,255,0.18);font-size:0.8rem;}' +
      '#ca-smaval #ca-share-search-btn,#ca-smaval #ca-reset-btn{' +
        'background:none;border:none;padding:7px 6px;font-family:inherit;font-size:0.82rem;' +
        'color:rgba(255,255,255,0.4);cursor:pointer;white-space:nowrap;text-decoration:underline;' +
        'text-decoration-color:rgba(255,255,255,0.16);text-underline-offset:3px;' +
        'transition:color 0.2s,text-decoration-color 0.2s;border-radius:0;box-shadow:none;}' +
      '#ca-smaval #ca-share-search-btn:hover,#ca-smaval #ca-reset-btn:hover{' +
        'color:rgba(255,255,255,0.85);text-decoration-color:rgba(255,255,255,0.45);}' +
      '#ca-smaval #ca-share-search-btn.copied{color:#34d399;text-decoration-color:rgba(52,211,153,0.45);}';
    document.head.appendChild(st);
  }

  var rad = document.getElementById('ca-smaval');
  if (!rad) {
    var area = document.getElementById('ca-btn-area');
    if (!area) return;
    rad = document.createElement('div');
    rad.id = 'ca-smaval';
    area.parentNode.insertBefore(rad, area.nextSibling);
  }
  if (dela && dela.parentNode !== rad) rad.appendChild(dela);
  if (dela && noll && !rad.querySelector('.ca-smaval-sep')) {
    var sep = document.createElement('span');
    sep.className = 'ca-smaval-sep';
    sep.setAttribute('aria-hidden', 'true');
    sep.textContent = '·';
    rad.appendChild(sep);
  }
  if (noll && noll.parentNode !== rad) rad.appendChild(noll);
}

function caResultatradIhop() {
  var head = document.querySelector('#ca-results .ca-result-header');
  var akt  = document.querySelector('#ca-results .ca-result-actions');
  if (!head || !akt || akt.parentNode === head) return;
  akt.style.marginBottom = '0';
  akt.style.marginLeft = 'auto';
  head.appendChild(akt);
}

function caHopfallbar(box, titel, hint, nyckel) {
  if (!box || box.dataset.hopfalld) return null;
  box.dataset.hopfalld = '1';
  var knapp = document.createElement('button');
  knapp.type = 'button';
  knapp.className = 'ca-hopfall-btn';
  knapp.innerHTML = caValIkon(nyckel) + '<span>' + caEsc(titel) + '</span>'
    + (hint ? '<span class="ca-fler-hint">' + caEsc(hint) + '</span>' : '')
    + '<span class="ca-fler-pil">▾</span>';
  box.parentNode.insertBefore(knapp, box);

  var oppet = false;
  try { oppet = sessionStorage.getItem('ca_oppen_' + nyckel) === '1'; } catch (_) {}
  function stall(nyOppet) {
    oppet = nyOppet;
    box.hidden = !oppet;
    knapp.classList.toggle('ca-fler-oppen', oppet);
    knapp.setAttribute('aria-expanded', oppet ? 'true' : 'false');
    try { sessionStorage.setItem('ca_oppen_' + nyckel, oppet ? '1' : '0'); } catch (_) {}
  }
  stall(oppet);
  knapp.addEventListener('click', function () { stall(box.hidden); });
  return knapp;
}

function caRenderHistory() {
  var area = document.getElementById('ca-history-area');
  if (!area) return;
  var history = caGetHistory();
  // Tom historik ska inte lämna en knapp som fäller ut ingenting.
  if (history.length === 0) { area.innerHTML = ''; return; }
  var chips = history.map(function(entry, i) {
    return '<button class="ca-history-chip" onclick="window._ca(\'history\',' + i + ')">' +
      '<span class="ca-history-chip-text">' + caEsc(caHistoryLabel(entry)) + '</span>' +
      '<span class="ca-history-chip-time">\xb7 ' + caTimeAgo(entry.timestamp) + '</span>' +
      '<span class="ca-history-chip-del" onclick="event.stopPropagation();window._ca(\'delHistory\',' + i + ')" title="Ta bort">\xd7</span>' +
      '</button>';
  }).join('');
  // Rubriken ar sjalv knappen som faller ihop listan. Antalet star i hinten, sa man ser om
  // det ar vart att oppna utan att oppna.
  area.innerHTML = '<div class="ca-history-chips">' + chips + '</div>';
  var lada = area.querySelector('.ca-history-chips');
  delete lada.dataset.hopfalld;
  caHopfallbar(lada, 'Tidigare s\xf6kningar',
    history.length + (history.length === 1 ? ' sparad' : ' sparade'), 'historik');
}

function caDeleteHistory(index) {
  try {
    var history = caGetHistory();
    history.splice(index, 1);
    localStorage.setItem(CA_HISTORY_KEY, JSON.stringify(history));
    caRenderHistory();
  } catch(e) {}
}

function caLoadFromHistory(index) {
  var history = caGetHistory();
  var entry = history[index];
  if (!entry) return;
  if (entry.category)   document.getElementById('ca-category').value   = caCanonCat(entry.category);
  if (entry.budget)   { document.getElementById('ca-budget-slider').value = entry.budget; caUpdateSliderFill(); }
  if (entry.charger)    document.getElementById('ca-charger').value     = entry.charger;
  if (entry.km)         document.getElementById('ca-km').value          = entry.km;
  if (entry.usage)      document.getElementById('ca-usage').value       = entry.usage;
  if (entry.passengers) document.getElementById('ca-passengers').value  = entry.passengers;
  if (entry.newcar)   { var ncEl4 = document.getElementById('ca-newcar'); if (ncEl4) ncEl4.value = entry.newcar; }
  caSetBudgetMode(entry.budgetMode || 'köp', entry.budget ? parseInt(entry.budget) : undefined);
  if (entry.fuelType)    document.getElementById('ca-fuel').value        = entry.fuelType;
  if (entry.transmission) { var tEl = document.getElementById('ca-transmission'); if (tEl) tEl.value = entry.transmission; }
  caUtanForval(caUpdateFuelVisibility);
  caCheckMismatch();

  if (entry.recommendations && entry.recommendations.length > 0) {
    document.getElementById('ca-divider').style.display = 'block';
    document.getElementById('ca-results').style.display = 'block';
    document.getElementById('ca-cache-badge').style.display = 'none';
    caBudgetShortfall = null;   // historikposten bär ingen budgetdom — visa aldrig en gammal
    caNarrowCriteria = null;
    caShortfallPayload = null;
    caRenderCards(entry.recommendations);
    document.getElementById('ca-copy-btn').style.display = 'inline-block';
    document.getElementById('ca-share-result-btn').style.display = 'inline-block';
    var age = Math.round((Date.now() - entry.timestamp) / 60000);
    var ageText = age < 1 ? 'nyss' : age < 60 ? age + ' min sedan' : Math.floor(age / 60) + ' tim sedan';
    var hbadge = document.getElementById('ca-history-badge');
    hbadge.textContent = '📋 Sparad s\xf6kning (' + ageText + ')';
    hbadge.style.display = 'inline-block';
    caHasSearched = true;
    caSnapshotValues();
    document.getElementById('ca-btn').textContent = caSokIgenText();
  } else {
    caGetRecommendation();
  }
}

/** Kilometer som mil: "53" för 528 km, "4,8" för 48 km. */
/** Verklig räckvidd i km: WLTP minus 15 %, samma avdrag som i Elbilsladdning. */
function caVerkligKm(ev) { return ev && ev.wltpKm > 0 ? ev.wltpKm * 0.85 : 0; }

function caMil(km) {
  var mil = km / 10;
  return (mil < 10 ? Math.round(mil * 10) / 10 : Math.round(mil)).toLocaleString('sv-SE');
}

/**
 * Skriver om km till mil i löpande text (AI:ns motiveringar, motorlistan, chatten).
 * Hastigheter ("0-100 km/h", "0-100 km på 7 s") lämnas som de är.
 */
function caKmTillMil(text) {
  function tal(s) { return parseFloat(String(s).replace(/[\s\u00a0]/g, '').replace(',', '.')); }
  return String(text)
    .replace(/(\d+(?:[.,]\d+)?)\s*(kWh|liter|l)\s*(?:\/|per )\s*100\s*km(?![a-zåäö])/gi, function(hel, n, enhet) {
      return (Math.round(tal(n) * 10) / 100).toLocaleString('sv-SE') + ' ' + enhet + '/mil';
    })
    .replace(/(^|[^\d.,])(\d{1,3}(?:[ \u00a0\u2009\u202f]\d{3})+|\d+(?:[.,]\d+)?)(?:(\s*[–\u2011-]\s*|\s+till\s+)(\d{1,3}(?:[ \u00a0\u2009\u202f]\d{3})+|\d+(?:[.,]\d+)?))?[ \u00a0\u2009\u202f]*km(?![a-zåäö\/]|\s*i\s+timmen)(\s*\(\d+(?:,\d)? mil\))?/gi,
      function(hel, fore, fran, streck, till) {
        if (streck && tal(fran) === 0) return hel;
        // 455–460 km avrundas till samma mil. Då räcker ett tal.
        var a = caMil(tal(fran)), b = streck ? caMil(tal(till)) : a;
        return fore + a + (a === b ? '' : streck + b) + ' mil';
      });
}

/** Alla texter på en rekommendation i mil. Ändrar på plats och tål att köras flera gånger. */
function caRecIMil(r) {
  ['whyRecommended', 'con', 'fitSummary', 'expertOpinion', 'engineOptions'].forEach(function(f) { if (r[f]) r[f] = caKmTillMil(r[f]); });
  if (Array.isArray(r.pros)) r.pros = r.pros.map(caKmTillMil);
  return r;
}
window.caKmTillMil = caKmTillMil;

var caFigurNr = 0;   // unika id:n för klippmaskerna, även när två jämförelser ligger på sidan

/**
 * Bilden till ett mått i jämförelsen. Storleken bär talet, precis som staplarna gjorde: bilen har
 * kört längre på vägen, resväskorna är fler, droppen är fullare. Allt räknas från noll.
 */
function caFigur(m) {
  var n = m.staplar.length, B = 300, W = B / n;
  function mitt(i) { return W * (i + 0.5); }
  function grupp(s, i, inre) { return '<g class="ca-fig ca-ton-' + i + '" data-kol="' + i + '" style="--i:' + i + '">' + inre + '</g>'; }
  // Bäst av bilarna får en flagga, så att man ser vem som vann utan att läsa talen.
  function flagga(x, y) { return '<g transform="translate(' + x.toFixed(1) + ' ' + y + ')"><path class="ca-fig-flagga" d="M0 0V-22M0-22h13l-3 4.500 3 4.500H0"/></g>'; }
  function tom(i, y) { return '<circle class="ca-fig-tom" cx="' + mitt(i) + '" cy="' + (y || 100) + '" r="18"/>'; }
  function perBil(rita) {
    return '<ellipse class="ca-fig-golv" cx="150" cy="141" rx="142" ry="8"/>' +
      m.staplar.map(function(s, i) { return grupp(s, i, s.hojd === null ? tom(i) : rita(s, i, mitt(i))); }).join('');
  }
  // En form som fylls underifrån till bilens andel av det största värdet.
  function fylld(form, hojd) {
    return perBil(function(s, i, x) {
      var id = 'ca-fig-' + (++caFigurNr);
      return '<g transform="translate(' + x + ' 138)"><clipPath id="' + id + '"><path d="' + form + '"/></clipPath>' +
        '<path class="ca-fig-glas" d="' + form + '"/><g clip-path="url(#' + id + ')"><rect class="ca-fig-niva" x="-50" y="' + (-hojd * s.hojd).toFixed(1) + '" width="100" height="' + (hojd + 4) + '"/></g>' +
        '<path class="ca-fig-kant" d="' + form + '"/></g>';
    });
  }
  function vag() {
    var fil = 132 / n, vinter = /vinter/i.test(m.etikett), ut = '';
    m.staplar.forEach(function(s, i) {
      var y = 10 + fil * (i + 0.5), slut = s.hojd === null ? 0 : 6 + s.hojd * 226;
      ut += '<rect class="ca-fig-vag' + (vinter ? ' ca-fig-vinter' : '') + '" x="4" y="' + (y - 13) + '" width="292" height="26" rx="13"/>' +
        '<path class="ca-fig-mittlinje" d="M16 ' + y + 'H284"/>' +
        grupp(s, i, s.hojd === null ? '<circle class="ca-fig-tom" cx="24" cy="' + y + '" r="8"/>' :
          '<path class="ca-fig-spar" pathLength="100" style="--h:' + s.hojd.toFixed(3) + '" d="M14 ' + y + 'H' + (slut + 14).toFixed(1) + '"/>' + (s.bast ? flagga(slut + 48, y + 9) : '') +
          '<g transform="translate(' + slut.toFixed(1) + ' ' + (y - 9) + ')"><g class="ca-fig-bil" style="--h:' + s.hojd.toFixed(3) + ';--fran:' + (-slut).toFixed(0) + 'px"><g class="ca-fig-gung">' +
            '<path class="ca-fig-kaross" d="M1 11.5c0-3.3 2-4.6 5.5-5.2l5-3.9C13 1 14.6.5 17 .5h7c2.6 0 4.2.8 5.8 2.3l4 3.7c5 .5 7.2 1.9 7.2 5V13H1z"/>' +
            '<path class="ca-fig-ruta" d="M11 6.3l3.3-2.6c.8-.7 1.6-1 2.9-1H19v3.6zM21 2.7h3c1.8 0 2.9.5 4 1.5l2.3 2.1H21z"/>' +
            '<circle cx="10.5" cy="13" r="4"/><circle cx="32" cy="13" r="4"/><path class="ca-fig-eker" d="M7.500 13h6m-3-3v6"/><path class="ca-fig-eker" d="M29 13h6m-3-3v6"/></g></g></g>');
    });
    if (vinter) ut += [[40, 14], [96, 70], [150, 20], [205, 104], [262, 58], [280, 126], [70, 118]].map(function(p, k) {
      return '<path class="ca-fig-flinga" style="--k:' + k + '" d="M' + p[0] + ' ' + (p[1] - 4) + 'v8m-3.5-6l7 4m0-4l-7 4"/>'; }).join('');
    return ut;
  }
  function matare() {
    var streck = '';
    for (var g = 0; g <= 10; g++) streck += '<path d="M42 0h' + (g % 5 ? 7 : 12) + '" transform="translate(150 134) rotate(' + (180 + g * 18) + ') translate(' + (g % 5 ? 53 : 48) + ' 0)"/>';
    return '<path class="ca-fig-bage" d="M42 134a108 108 0 0 1 216 0"/><g class="ca-fig-streck">' + streck + '</g>' +
      m.staplar.map(function(s, i) {
        return s.hojd === null ? '' : grupp(s, i, '<g transform="translate(150 134)"><g class="ca-fig-visare" style="--v:' + (s.hojd * 162 - 180).toFixed(1) + 'deg">' +
          '<path d="M-8 -3.5L84 -1.2v2.4L-8 3.5z"/><circle cx="108" cy="0" r="8"/></g></g>');
      }).join('') + '<circle class="ca-fig-nav" cx="150" cy="134" r="9"/>';
  }
  function vaskor() {
    return perBil(function(s, i, x) {
      var antal = Math.min(12, parseFloat(s.text) / 100), ut = '', id = 'ca-fig-' + (++caFigurNr);
      for (var k = 0; k < antal; k++) {
        var del = Math.min(1, antal - k), vx = x + (k % 2 ? 2 : -40), vy = 114 - Math.floor(k / 2) * 27;
        ut += (del < 1 ? '<clipPath id="' + id + '"><rect x="' + vx + '" y="' + (vy - 6) + '" width="' + (38 * del).toFixed(1) + '" height="34"/></clipPath>' : '') +
          '<g class="ca-fig-pop ca-fig-packas" style="--k:' + k + '"' + (del < 1 ? ' clip-path="url(#' + id + ')"' : '') + '><path class="ca-fig-handtag" d="M' + (vx + 13) + ' ' + (vy + 2) + 'v-4h12v4"/>' +
          '<rect class="ca-fig-vaska" x="' + vx + '" y="' + (vy + 1) + '" width="38" height="23" rx="4"/><path class="ca-fig-rem" d="M' + (vx + 9) + ' ' + (vy + 1) + 'v23M' + (vx + 29) + ' ' + (vy + 1) + 'v23"/></g>';
      }
      return ut;
    });
  }
  function mynt() {
    return perBil(function(s, i, x) {
      var antal = Math.max(1, Math.round(s.hojd * 14)), ut = '';
      for (var k = 0; k < antal; k++) {
        var cx = x + [0, 2, -1.5, 1, -2][k % 5], y = 132 - k * 7.5;
        ut += '<g class="ca-fig-pop ca-fig-mynt" style="--k:' + k + '"><path d="M' + (cx - 24) + ' ' + (y - 6) + 'v6a24 7 0 0 0 48 0v-6z"/><ellipse cx="' + cx + '" cy="' + (y - 6) + '" rx="24" ry="7"/></g>';
      }
      return ut + '<text class="ca-fig-kr ca-fig-kr-liten ca-fig-pop" style="--k:' + (antal - 1) + '" x="' + (x + [0, 2, -1.5, 1, -2][(antal - 1) % 5]) + '" y="' + (132 - (antal - 1) * 7.5 - 2.5) + '">kr</text>';
    });
  }
  // Ytan, inte höjden, bär talet: därför roten ur andelen.
  function pasar() {
    return perBil(function(s, i, x) {
      return '<g transform="translate(' + x + ' 140) scale(' + (Math.sqrt(s.hojd) * 1.25).toFixed(3) + ')"><g class="ca-fig-pop" style="--k:' + i * 3 + '">' +
        '<path class="ca-fig-pase" d="M-13-88l6 5 7-6 7 6 6-5-6 20C27-54 38-36 38-19 38-5 26 0 0 0s-38-5-38-19c0-17 11-35 31-49z"/><path class="ca-fig-snore" d="M-9-68H9"/><text class="ca-fig-kr" x="0" y="-21">kr</text></g>' +
        [-15, 1, 16].map(function(mx, k) { return '<ellipse class="ca-fig-gnista" style="--k:' + (i * 2 + k) + ';--x:' + mx + 'px" cx="0" cy="-90" rx="6" ry="6"/>'; }).join('') + '</g>';
    });
  }
  var rita = /räckvidd/i.test(m.etikett) ? vag : m.etikett === 'Effekt' ? matare : m.etikett === 'Bagage' ? vaskor : m.etikett === 'Pris' ? mynt :
    m.etikett === 'Totalkostnad' ? pasar :
    m.etikett === 'Förbrukning' ? function() { return fylld('M0-116C24-82 38-62 38-40A38 38 0 0 1-38-40C-38-62-24-82 0-116z', 116); } :
    function() { return fylld('M12-122L-34-52H-7L-17 0 34-72H6z', 122); };
  return '<svg class="ca-fig-svg" viewBox="0 0 300 150" focusable="false">' + rita() + '</svg>';
}

function caEsc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/** ar: årsmodellerna priset gäller, "2019–2021" eller "från 2022". */
function caBlocketUrl(title, ar) {
  var yearMatch = title.match(/\((\d{4})\+?\)\s*$/);
  var q = title.replace(/\s*\(\d{4}\+?\)\s*$/, '').trim();
  var url = 'https://www.blocket.se/mobility/search/car?q=' + encodeURIComponent(q);
  if (yearMatch) {
    var y = parseInt(yearMatch[1]);
    url += '&year_from=' + (y - 1) + '&year_to=' + (y + 1);
  } else if (ar) {
    var grans = ar.match(/\d{4}/g);
    url = 'https://www.blocket.se/mobility/search/car?q=' + encodeURIComponent(q.replace(/\s+(\d+([.,]\d+)?\s*kWh|(Long|Standard|Extended) Range).*$/i, ''))
      + '&year_from=' + grans[0] + (grans[1] ? '&year_to=' + grans[1] : '');
  }
  return url;
}

function caBytbilUrl(title) {
  var q = title.replace(/\s*\(\d{4}\)\s*$/, '').trim();
  var parts = q.split(' ');
  var make = parts[0].toLowerCase();
  var model = parts[1] ? parts[1].toLowerCase() : '';
  return model
    ? 'https://www.bytbil.com/bil/' + make + '/' + model
    : 'https://www.bytbil.com/bil/' + make;
}

/** Riddermarks märkes- och modellsidor ur deras sitemap 2026-12-30. * = märket har en egen sida. */
var CA_RIDDERMARK = {
  'audi': '* a1 a3 a4 a5 a6 e-tron q2 q3 q4-e-tron q5 q7',
  'bmw': '* 1-serien 2-serien 3-serien 4-serien 5-serien 7-serien i3 i5 ix3 x1 x2 x3 x5',
  'chevrolet': '*',
  'citroen': 'berlingo jumpy',
  'cupra': '* born formentor',
  'dacia': 'duster',
  'fiat': '500',
  'ford': '* fiesta focus kuga mondeo puma ranger transit transit-connect transit-custom',
  'honda': '* accord civic cr-v hr-v',
  'hyundai': '* i10 i20 i30 ioniq kona santa-fe tucson',
  'isuzu': '* d-max',
  'iveco': '* daily',
  'jaguar': '*',
  'jeep': '* compass renegade',
  'kia': '* ceed ceed-sw ev6 niro optima picanto rio sorento sportage xceed',
  'land-rover': '*',
  'lexus': '* ct nx ux',
  'lynk-co': '* 01',
  'maxus': '* t90-ev',
  'mazda': '3',
  'mercedes-benz': '* a-klass b-klass c-klass cla e-klass eqa gla glc gle s-klass sprinter t-klass vito x-class',
  'mg': '* ehs mg4 mg5',
  'mini': '* countryman hatch',
  'mitsubishi': 'l200 outlander',
  'nissan': '* leaf navara nv200 qashqai',
  'opel': 'combo insignia vivaro',
  'peugeot': '* 208 3008 308 5008 expert partner',
  'polestar': '* 2 4',
  'porsche': '911 porsche',
  'ram': '* 1500',
  'renault': '* captur clio kangoo megane trafic zoe',
  'seat': 'leon',
  'skoda': '* enyaq fabia kamiq karoq kodiaq octavia superb',
  'subaru': '* levorg outback xv',
  'suzuki': '* swace vitara',
  'tesla': '* model-3 model-s model-x model-y',
  'toyota': '* auris avensis aygo c-hr corolla corolla-cross hilux prius rav4 verso yaris yaris-cross',
  'volkswagen': '* amarok caddy crafter golf id3 id4 id7 passat polo t-cross t-roc tiguan touareg transporter up',
  'volvo': '* c40 ex30 ex40 ex60 s60 s90 v40 v60 v70 v90 xc40 xc60 xc90'
};

/**
 * Riddermark Bil: begagnat med hemleverans. En okänd adress ger "Sidan kunde inte hittas", så bara sidor
 * som finns länkas: modellen, annars märket, annars alla elbilar eller hela utbudet.
 */
function caRiddermarkUrl(title, elbil) {
  var ord = title.replace(/\s*\(\d{4}\+?\)\s*$/, '').toLowerCase().replace(/[éèë]/g, 'e').replace(/š/g, 's').replace(/å|ä/g, 'a').replace(/ö/g, 'o')
    .replace(/^(vw)\b/, 'volkswagen').replace(/^mercedes(-benz)?\b/, 'mercedes-benz').replace(/^land rover/, 'land-rover').replace(/^lynk\s*&\s*co/, 'lynk-co').replace(/^(mg)(\d)/, '$1 $1$2')
    .replace(/\./g, '').trim().split(/\s+/);
  var bas = 'https://www.riddermarkbil.se/bilar/', marke = ord.shift(), sidor = (CA_RIDDERMARK[marke] || '').split(' ');
  if (marke === 'bmw' && /^[1-7]\d\d/.test(ord[0] || '')) ord[0] = ord[0].charAt(0) + '-serien';
  if (marke === 'mercedes-benz' && /^[abcegs]\s?\d{3}/.test(ord[0] || '')) ord[0] = ord[0].charAt(0) + '-klass';
  if (marke === 'mg' && /^\d$/.test(ord[0] || '')) ord[0] = 'mg' + ord[0];
  for (var n = Math.min(3, ord.length); n > 0; n--) {
    var del = ord.slice(0, n), traff = [del.join('-').replace(/-serie$/, '-serien'), del.join('')].filter(function(x) { return x !== '*' && sidor.indexOf(x) >= 0; })[0];
    if (traff) return bas + marke + '/' + traff + '/';
  }
  return sidor.indexOf('*') >= 0 ? bas + marke + '/' : elbil ? bas + 'elbil/' : 'https://www.riddermarkbil.se/kopa-bil/';
}

function caResetForm() {
  // Samma läge som en ny besökare möter (se caForvalStartlage) — Nollställ ska ge appens
  // förval, inte ett tredje läge som varken är förvalet eller det man hade.
  //
  // Beloppet läses ur CA_KAT_FORVAL och står inte hårdkodat här. Det gjorde det förut, på
  // två ställen, och när nybesökarläget flyttades till kategorins belopp blev Nollställ
  // kvar på 200 000 medan Familjebil-knappen lovade 250k. Två sanningar om vad förvalet är.
  var startKat = 'familjebil';
  var startBudget = (CA_KAT_FORVAL[startKat] || {}).budget || 200000;
  document.getElementById('ca-category').value   = startKat;
  document.getElementById('ca-budget-slider').value = startBudget;
  document.getElementById('ca-charger').value    = 'false';
  document.getElementById('ca-km').value         = CA_KM_FORVAL;
  document.getElementById('ca-usage').value      = 'pendling';
  document.getElementById('ca-passengers').value = 4;
  var ncEl5 = document.getElementById('ca-newcar'); if (ncEl5) ncEl5.value = 'false';
  document.getElementById('ca-fuel').value       = 'spelar ingen roll';
  var tEl = document.getElementById('ca-transmission'); if (tEl) tEl.value = 'spelar ingen roll';
  var maEl = document.getElementById('ca-maxage'); if (maEl) maEl.value = CA_MAXAGE_FORVAL;
  caSlappEgnaVal();
  caSetBudgetMode('köp', startBudget);
  caUpdateFuelVisibility();
  caCheckMismatch();
  if (caHasSearched) caCheckChanges();
}

/** Väntläget har scenens form, så att sidan inte hoppar när bilarna kommer. */
function caSkeletonHTML() {
  function rad(stil) { return '<span class="ca-skeleton-line" style="display:block;' + stil + '"></span>'; }
  var kort = [1, 2, 3, 4, 5].map(function(n) {
    return '<span class="ca-scenkort ca-scenkort-' + n + '"><span class="ca-scen-skal"><span class="ca-scen-bild"></span>' +
      '<span class="ca-scen-info">' + rad('width:78%;height:15px') + rad('width:50%;height:11px;margin-bottom:22px') +
      rad('height:10px') + rad('height:10px') + rad('width:80%;height:10px') + '</span></span></span>';
  }).join('');
  return '<div class="ca-scen ca-scen-vantar" aria-hidden="true"><div class="ca-scen-spar" style="overflow:hidden">' + kort + '</div></div>';
}

/**
 * Bilens uppgifter i små sektioner: [{rubrik, bred, rader: [{etikett, varde, tips}]}].
 *
 * Rubriken är frågan man har ("Hur ofta ladda?"), så att talen inte behöver förklara sig själva.
 * Bara det som finns kommer med: en sektion utan rader försvinner.
 */
function caSpecSektioner(r) {
  var ev = r.evSpec, motor = caIceSpec(r), bagage = r.cargoSpec;
  var ut = [];
  function sektion(rubrik, rader, bred) {
    rader = rader.filter(Boolean);
    if (rader.length) ut.push({ rubrik: rubrik, bred: !!bred, rader: rader });
  }
  function rad(finns, etikett, varde, tips) { return finns ? { etikett: etikett, varde: varde, tips: tips || '' } : null; }
  function tal(n) { return String(n).replace('.', ','); }
  // "Bra prisvärdhet" under rubriken Prisvärdhet säger samma sak två gånger.
  function omdome(s) { return String(s || '').replace(/\s*prisvärdhet$/i, ''); }

  if (ev) {
    sektion(ev.carType === 'PHEV' ? 'Räckvidd på el' : 'Räckvidd', [
      rad(ev.wltpKm > 0, 'Verklig räckvidd', '~' + caMil(caVerkligKm(ev)) + ' mil', 'WLTP minus 15 %, samma avdrag som i Elbilsladdning.'),
      rad(ev.winterKm > 0, 'Vinter', '~' + caMil(ev.winterKm) + ' mil'),
      rad(ev.wltpKm > 0, 'WLTP', caMil(ev.wltpKm) + ' mil', 'Det officiella testvärdet.')], true);
    var ofta = String(ev.daysLabel || '').replace(/^ladda\s+/i, '');
    sektion('Hur ofta ladda?', [rad(ofta, 'Ladda', ofta, (ev.carType === 'PHEV' ? 'Räknat på att batteriet körs tomt varje gång, och ' : 'Räknat på att du laddar från 20 till 80 % på sommaren, och ') +
      Math.round(caCurrentKm / 10).toLocaleString('sv-SE') + ' mil om året.')]);
    // Tipsen upprepar kortversionen av brasklappen i caRenderChargingNotice: AC-talet missförstås
    // rutinmässigt som "kräver 22 kW-box".
    sektion('Hur snabbt laddar den?', [
      rad(ev.maxDcKw > 0, 'Snabbladdare', ev.maxDcKw + ' kW', 'Toppeffekt vid publik snabbladdare. Verklig effekt beror på batteriets temperatur och laddnivå, och på vad stolpen klarar.'),
      rad(ev.maxAcKw > 0, 'Laddbox', String(ev.maxAcKw).replace('.', ',') + ' kW', 'Toppeffekt från laddbox. Taket sitter i bilens ombordladdare - en kraftigare laddbox ger ändå inte mer än så här mycket.')]);
    sektion('Batteri', [
      rad(ev.batteryKwh > 0, 'Storlek', tal(ev.batteryKwh) + ' kWh'),
      rad(ev.chemistry, 'Typ', ev.chemistry)]);
  }
  if (motor) {
    var lada = String(motor.gearbox || '').replace(/\s*\(.*?\)/g, '').trim();
    sektion('Förbrukning', [rad(motor.consumptionLiterPerMil > 0, ev ? 'Bensin/diesel' : 'Per mil',
      (motor.consumptionLiterPerMil / 10).toFixed(2).replace('.', ',') + ' liter')]);
    sektion('Motor och växellåda', [
      rad(motor.engineVolumeLiters > 0, 'Volym', motor.engineVolumeLiters > 0 ? tal(motor.engineVolumeLiters.toFixed(1)) + ' liter' +
        (/turbo|tsi|tdi|gti|gdi|crdi|vtec.*t|t-gdi/i.test(motor.gearbox || '') ? ' turbo' : '') : ''),
      rad(lada, 'Växellåda', lada)]);
  }
  var hk = r.horsepower || (motor && motor.horsepower) || 0;
  sektion('Motorkraft', [rad(hk > 0, 'Effekt', hk + ' hk')]);
  var dom = omdome(ev && ev.valueLabel || (motor && caValueLabelCombustion(motor, caParsePrice(r.price))));
  sektion('Prisvärdhet', [rad(dom, 'Omdöme', dom)]);
  sektion('Bagageutrymme', [
    rad(bagage && bagage.cargoLiters > 0, 'Utan fällt säte', bagage ? bagage.cargoLiters + ' liter' : ''),
    rad(bagage && bagage.cargoMaxLiters > 0, 'Med fällt säte', bagage ? bagage.cargoMaxLiters + ' liter' : '')]);
  return ut;
}

// Linjeikoner, 24x24, i rutans egen färg. Nyckeln är rubriken eller etiketten; saknas den blir det ingen ikon.
var CA_SPEC_IKON = {
  'Räckvidd': ['#38bdf8', '<circle cx="6" cy="18" r="2.5"/><path d="M8.5 18H16a2.5 2.5 0 0 0 0-5h-5a2.5 2.5 0 0 1 0-5h1"/><g class="ca-lev-hopp"><path d="M18 3.5a3.5 3.5 0 0 1 3.5 3.5c0 2.4-3.5 6-3.5 6s-3.5-3.6-3.5-6A3.5 3.5 0 0 1 18 3.5z" fill="#38bdf8" fill-opacity=".4"/></g>'],
  'Hur ofta ladda?': ['#a78bfa', '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><g style="--ca-ik:#facc15;stroke:#facc15"><path class="ca-lev-glod" d="M12.8 11.8L10 15.8h3.4L11.2 19.4"/></g>'],
  'Hur snabbt laddar den?': ['#facc15', '<path class="ca-lev-glod" d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>'],
  'Batteri': ['#4ade80', '<rect x="2.5" y="7" width="16" height="10" rx="2.5"/><path d="M21.5 10.5v3"/><rect class="ca-lev-cell" style="--c:0" x="4.6" y="9.2" width="2.4" height="5.6" rx=".7" fill="#facc15"/><rect class="ca-lev-cell" style="--c:1" x="7.7" y="9.2" width="2.4" height="5.6" rx=".7" fill="#c3dd2c"/><rect class="ca-lev-cell" style="--c:2" x="10.8" y="9.2" width="2.4" height="5.6" rx=".7" fill="#86e04f"/><rect class="ca-lev-cell" style="--c:3" x="13.9" y="9.2" width="2.4" height="5.6" rx=".7" fill="#34d399"/>'],
  'Motorkraft': ['#fb7185', '<path d="M4.2 18a9 9 0 1 1 15.6 0"/><path d="M5.5 13.5h1M17.5 13.5h1M12 6.5v1"/><path class="ca-lev-nal" d="M12 14l4-5"/><circle cx="12" cy="14" r="1.6" fill="#fb7185"/>'],
  'Prisvärdhet': ['#fbbf24', '<g class="ca-lev-gung" style="transform-origin:17px 6px"><path d="M12.6 3H20a1 1 0 0 1 1 1v7.4a2 2 0 0 1-.6 1.4l-7.6 7.6a2 2 0 0 1-2.8 0l-6.4-6.4a2 2 0 0 1 0-2.8l7.6-7.6a2 2 0 0 1 1.4-.6z" fill="#fbbf24" fill-opacity=".28"/><circle cx="16.5" cy="7.5" r="1.4"/></g>'],
  'Bagageutrymme': ['#fb923c', '<g class="ca-lev-hopp"><rect x="3" y="8" width="18" height="12" rx="2.5" fill="#fb923c" fill-opacity=".25"/><path d="M8.5 8V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M8 8v12M16 8v12"/></g>'],
  'Förbrukning': ['#38bdf8', '<g class="ca-lev-hopp"><path class="ca-lev-glod" d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/></g>'],
  'Motor och växellåda': ['#a78bfa', '<circle cx="6" cy="5.5" r="2"/><circle cx="12" cy="5.5" r="2"/><circle cx="18" cy="5.5" r="2"/><circle cx="6" cy="18.5" r="2"/><circle cx="12" cy="18.5" r="2"/><path d="M6 7.5v9M12 7.5v9M6 12h10a2 2 0 0 0 2-2V7.5"/><circle class="ca-lev-vaxel" cx="12" cy="12" r="2.3"/>'],
  'WLTP': ['#7dd3fc', '<path d="M8 3L4 21M16 3l4 18"/><path class="ca-lev-vag" d="M12 3.5v3M12 10v3M12 16.5v0"/>'],
  'Sommar': ['#fcd34d', '<circle class="ca-lev-glod" cx="12" cy="12" r="4"/><path class="ca-lev-snurr" d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7"/>'],
  'Vinter': ['#bae6fd', '<path class="ca-lev-snurr" d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>']
};
CA_SPEC_IKON['Fördelar'] = ['#7dffc6', '<circle cx="12" cy="12" r="9"/><path class="ca-lev-blink" d="M8 12.2l3 3 5.5-6"/>'];
CA_SPEC_IKON['Nackdel'] = ['#fca5a5', '<path d="M12 3.5L2.5 20h19z"/><path class="ca-lev-blink" d="M12 10v4.5M12 17v.3"/>'];
CA_SPEC_IKON['Expert'] = ['#c4b5fd', '<path d="M4 5h16v11h-9l-4 4v-4H4z"/><path class="ca-lev-blink" d="M8 9h8"/><path class="ca-lev-blink ca-lev-blink2" d="M8 12h5"/>'];
CA_SPEC_IKON['Passar dig'] = ['#f0abfc', '<circle cx="12" cy="7.5" r="4"/><path d="M4 21c.6-4.600 3.800-7 8-7s7.400 2.400 8 7"/><path class="ca-lev-blink" d="M17.500 4.500l1.500 1.500 2.800-3"/>'];
CA_SPEC_IKON['Säkerhet'] = ['#7dd3fc', '<path d="M12 3l8 3v6c0 5-3.5 8-8 9.5C7.5 20 4 17 4 12V6z"/><path class="ca-lev-blink" d="M8.5 12l2.5 2.5 4.5-5"/>'];
CA_SPEC_IKON['Kostnad'] = ['#fbbf24', '<ellipse class="ca-lev-hopp" cx="12" cy="6" rx="7.5" ry="3" fill="#fbbf24" fill-opacity=".45"/><path d="M4.5 6v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6"/>'];
CA_SPEC_IKON['Värdeminskning'] = ['#a78bfa', '<path d="M3 4v16h18"/><g class="ca-lev-hopp"><path d="M7 7l4 4 3-2.500 5 5.500M19 10v4h-4"/></g>'];
CA_SPEC_IKON['Drivmedel'] = ['#fb923c', CA_VAL_IKON.bensin[1]];
CA_SPEC_IKON['Ström'] = ['#fb923c', CA_VAL_IKON.el[1]];
CA_SPEC_IKON['Service och slitdelar'] = ['#38bdf8', CA_VAL_IKON.verktyg[1].replace('#f9a8d4', '#38bdf8')];
CA_SPEC_IKON['Fordonsskatt'] = ['#4ade80', '<path d="M12 3L3.500 8.500h17zM5 20.500h14"/><path class="ca-lev-blink" d="M7 11.500v6"/><path class="ca-lev-blink ca-lev-blink2" d="M12 11.500v6"/><path class="ca-lev-blink" d="M17 11.500v6"/>'];
CA_SPEC_IKON['Halvförsäkring'] = ['#f472b6', CA_SPEC_IKON['Säkerhet'][1]];
CA_SPEC_IKON['Leasingavgifter'] = ['#a78bfa', CA_VAL_IKON.lista[1]];
CA_SPEC_IKON['Räckvidd på el'] = CA_SPEC_IKON['Räckvidd'];
CA_SPEC_IKON['Verklig räckvidd'] = CA_SPEC_IKON['Räckvidd'];

function caSpecIkon(namn) {
  var i = CA_SPEC_IKON[namn];
  return i ? '<svg class="ca-spec-ikon" style="--ca-ik:' + i[0] + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + i[1] + '</svg>' : '';
}

/**
 * Den levande figuren i en av bilkortets rutor, ritad av bilens egna tal: { svg, not }.
 * Stillastående visar den samma sak, för rörelsen är avstängd hos den som bett om det.
 */
function caLevandeFigur(rubrik, r) {
  var ev = r.evSpec || {}, motor = caIceSpec(r) || {}, bagage = r.cargoSpec || {}, ut = '', k, n;
  // Eget nummer per figur: en toning i ett dolt kort går inte att låna från ett synligt.
  var id = 'ca-lf-' + (caLevandeFigur.nr = (caLevandeFigur.nr || 0) + 1);
  var sken = '<radialGradient id="' + id + '"><stop offset="0" stop-color="var(--b)"/><stop offset="1" stop-color="var(--b)" stop-opacity="0"/></radialGradient>';
  function svg(bredd, hojd, inre) { return '<svg class="ca-lf" viewBox="0 0 ' + bredd + ' ' + hojd + '" aria-hidden="true" focusable="false">' + inre + '</svg>'; }

  if (/^Räckvidd/.test(rubrik) && ev.wltpKm > 0) {
    // Bilen kör genom ett landskap som rullar förbi. Mätaren under är 600 km lång: vitt är vintern, blått det verkliga och svagt WLTP.
    var skala = 196 / Math.max(ev.wltpKm, ev.carType === 'PHEV' ? 100 : 600), verklig = caVerkligKm(ev) * skala, vinter = Math.min(ev.winterKm > 0 ? ev.winterKm * skala : 0, verklig);
    var matt = function(b, farg, klass) { return b > 0 ? '<rect class="ca-lf-vax' + (klass || '') + '" x="2" y="55" width="' + b.toFixed(1) + '" height="9" rx="4.500" fill="' + farg + '"/>' : ''; };
    ut = '<clipPath id="' + id + '"><rect width="200" height="48" rx="9"/></clipPath><g clip-path="url(#' + id + ')"><rect width="200" height="48" fill="#132a5e"/><circle cx="164" cy="12" r="6" fill="#fff3c4"/>' +
      '<path class="ca-lf-rulla" style="--t:14s" fill="#2b4a8f" d="M0 36l25-18 22 14 28-20 30 22 24-12 26 10 24-14 21 18 25-18 22 14 28-20 30 22 24-12 26 10 24-14 21 18V48H0z"/>';
    if (vinter) for (k = 0; k < 9; k++) ut += '<circle class="ca-lf-flinga" style="--c:' + (k * .37 % 1).toFixed(2) + '" cx="' + (10 + k * 23) + '" cy="-3" r="' + (1.3 + k % 3 * .4).toFixed(1) + '" fill="#fff"/>';
    ut += '<rect y="37" width="200" height="11" fill="#1a1238"/><path class="ca-lf-rulla" style="--t:1.6s" d="M0 43H400" stroke="#fde68a" stroke-width="1.800" stroke-dasharray="14 11"/>' +
      '<g transform="translate(66 6)"><g class="ca-lf-gung"><path d="M60 27l52-7v17z" fill="#fff3c4" opacity=".4"/><path d="M4 33V24q0-4 5-5l9-2 9-10q2-2 5-2h11q3 0 5 2l8 10 4 2q3 1 3 5v9z" fill="var(--b)"/><path d="M4 33v-4h59v4z" fill="var(--m)"/><path d="M22 17l7-8q1-1 3-1h4v9zM39 8h5q2 0 3 1l6 8H39z" fill="#10204a"/></g>' +
      [17, 50].map(function(x) { return '<g transform="translate(' + x + ' 34)"><circle r="6" fill="#0b0722"/><g class="ca-lf-hjul"><circle r="3.400" fill="#cfd8f7"/><path d="M-3.400 0h6.800M0-3.400v6.800" stroke="#0b0722" stroke-width="1.200"/></g></g>'; }).join('') + '</g></g>' +
      '<rect x="2" y="55" width="196" height="9" rx="4.500" fill="#0d0826"/>' + matt(ev.wltpKm * skala, '#2f5f8f') + matt(verklig, 'var(--b)', ' ca-lf-vax2') + matt(vinter, '#fff', ' ca-lf-vax3');
    return { svg: svg(200, 66, ut), not: 'Vitt: vinter. Blått: verklig räckvidd' };
  }
  if (rubrik === 'Hur ofta ladda?' && ev.daysPerCharge > 0) {
    // Fyra veckor, en ruta per dag. Ljuset går genom dagarna och laddningarna lyser upp.
    var dagar = Math.max(1, Math.round(ev.daysPerCharge));
    for (k = 0; k < 28; k++) {
      var dx = (k % 7) * 28.6, dy = Math.floor(k / 7) * 17, laddar = (k + 1) % dagar === 0;
      ut += '<g transform="translate(' + dx.toFixed(1) + ' ' + dy + ')"><rect class="' + (laddar ? 'ca-lf-dag ca-lf-laddag' : 'ca-lf-dag') + '" style="--c:' + k + '" width="25" height="14" rx="4" fill="' + (laddar ? '#facc15' : '#4b3b8f') + '"/>' +
        (laddar ? '<path class="ca-lf-dagblixt" style="--c:' + k + '" d="M14.500 1.500L8.500 8h3.500l-1.500 4.500L16.500 6H13z" fill="#3b1a5a"/>' : '') + '</g>';
    }
    return { svg: svg(200, 66, ut), not: 'En ruta är en dag' };
  }
  if (rubrik === 'Hur snabbt laddar den?' && (ev.maxDcKw > 0 || ev.maxAcKw > 0)) {
    // Batteriet laddas från 10 till 80 % om och om igen. En minut i verkligheten är en tiondels sekund här.
    var laddMin = caSnabbladdMin(ev) || 60, fyll = 'style="--t:' + (Math.max(1.5, Math.min(9, laddMin / 10)) + 1.2).toFixed(1) + 's"';
    ut = '<linearGradient id="' + id + '"><stop offset="0" stop-color="#fb7185"/><stop offset=".45" stop-color="#facc15"/><stop offset="1" stop-color="#4ade80"/></linearGradient><clipPath id="' + id + 'k"><rect x="9" y="9" width="166" height="48" rx="8"/></clipPath>' +
      '<rect x="4" y="4" width="176" height="58" rx="13" fill="#0d0826" stroke="#cfc6f7" stroke-width="3"/><rect x="183" y="22" width="11" height="22" rx="4" fill="#cfc6f7"/>' +
      '<g clip-path="url(#' + id + 'k)"><g class="ca-lf-ladda" ' + fyll + '><rect x="9" y="9" width="133" height="48" fill="url(#' + id + ')"/><rect x="9" y="12" width="133" height="11" fill="#fff" opacity=".28"/><path class="ca-lf-strom" style="--fart:.7s" d="M12 44H140"/></g></g>' +
      '<path d="M50 9v48M92 9v48M134 9v48" stroke="#0d0826" stroke-width="3" opacity=".55"/><path class="ca-lf-blixt" d="M98 10L76 37h14l-6 20 24-28H93z"/>';
    return { svg: svg(200, 66, ut), not: caSnabbladdMin(ev) ? '10 till 80 % på ' + laddMin + ' min' : '' };
  }
  if (rubrik === 'Batteri' && ev.batteryKwh > 0) {
    // Ett större batteri blir längre. Cellerna går från rött till grönt, som när det laddas.
    var celler = ev.batteryKwh / 10, cb = 166 / Math.max(10, Math.ceil(celler)), langd = celler * cb + 10;
    n = Math.ceil(celler - .05);
    ut = sken + '<ellipse class="ca-lf-sken" fill="url(#' + id + ')" cx="' + (6 + langd / 2) + '" cy="40" rx="' + (langd / 2 + 26) + '" ry="48"/><path d="M' + (langd + 6) + ' 34h6q3 0 3 3v14q0 3-3 3h-6z" fill="#3c9a6b"/>' +
      '<rect x="6" y="22" width="' + langd + '" height="46" rx="9" fill="#14532f"/><rect x="6" y="16" width="' + langd + '" height="46" rx="9" fill="#0d0826" stroke="#6ee7a8" stroke-width="2.500"/>';
    for (k = 0; k < n; k++) {
      var cw = Math.min(1, celler - k) * cb - 2.4, ton = n > 1 ? k / (n - 1) : 1;
      ut += '<g class="ca-lf-cell" style="--c:' + (k / n).toFixed(2) + '"><rect x="' + (12.2 + k * cb).toFixed(1) + '" y="22" width="' + Math.max(2, cw).toFixed(1) + '" height="34" rx="2.500" fill="hsl(' + Math.round(8 + ton * 140) + ' 85% 56%)"/><rect x="' + (12.2 + k * cb).toFixed(1) + '" y="24" width="' + Math.max(2, cw).toFixed(1) + '" height="7" rx="2" fill="#fff" opacity=".38"/></g>';
    }
    ut += '<path class="ca-lf-blixt" d="M' + (12 + langd / 2) + ' 6L' + (langd / 2 - 7) + ' 42h12l-6 30 21-39h-13z"/>';
    return { svg: svg(200, 76, '<g transform="translate(' + ((188 - langd) / 2 - 5).toFixed(1) + ' 0)">' + ut + '</g>'), not: 'En cell är 10 kWh' };
  }
  if (rubrik === 'Motorkraft') {
    var hk = r.horsepower || motor.horsepower || 0, grad = Math.min(1, hk / 400) * 180;
    if (!hk) return null;
    ut = '<path d="M30 78a70 70 0 0 1 140 0" fill="none" stroke="#0d0826" stroke-width="19" transform="translate(0 5)"/>';
    for (k = 0; k < 16; k++) {
      var tand = (k + .5) * 11.25 <= grad;
      ut += '<path d="M' + (tand ? 22 : 24) + ' 78h' + (tand ? 16 : 13) + '" transform="rotate(' + ((k + .5) * 11.25).toFixed(1) + ' 100 78)" stroke="' + (tand ? 'hsl(' + Math.round(150 - k * 9.5) + ' 85% 60%)' : '#40347a') + '" stroke-width="9"' + (tand ? ' class="ca-lf-tand" style="--c:' + k + '"' : '') + '/>';
    }
    ut += '<g transform="rotate(' + grad.toFixed(1) + ' 100 78)"><path class="ca-lf-visare" style="--fran:-' + grad.toFixed(1) + 'deg" d="M44 78l56-5v10z"/></g><circle cx="100" cy="78" r="10" fill="#2a2058" stroke="#ffd0d8" stroke-width="2.500"/>';
    return { svg: svg(200, 90, ut), not: 'Mätaren går till 400 hk' };
  }
  if (rubrik === 'Prisvärdhet') {
    var dom = String(ev.valueLabel || caValueLabelCombustion(motor, caParsePrice(r.price)) || ''), niva = /^Utmärkt/i.test(dom) ? 3 : /^Bra/i.test(dom) ? 2 : 1;
    for (k = 0; k < 3; k++) {
      var pa = k < niva;
      ut += '<g' + (pa ? ' class="ca-lf-hog" style="--c:' + k + '"' : ' class="ca-u-slackt"') + '>';
      for (n = 0; n < (pa ? 2 + k : 1); n++) ut += '<g transform="translate(' + (40 + k * 60) + ' ' + (62 - n * 10) + ')"><path class="ca-u-guldsida" d="M-24 0v8a24 8.500 0 0 0 48 0V0z"/><ellipse class="ca-u-guld" rx="24" ry="8.500"/></g>';
      ut += (pa ? '<path class="ca-lf-glimt" d="M0-9l2.200 6.800L9 0 2.200 2.200 0 9-2.200 2.200-9 0-2.200-2.200z" transform="translate(' + (56 + k * 60) + ' ' + (42 - k * 10) + ')"/>' : '') + '</g>';
    }
    return dom ? { svg: svg(200, 82, ut), not: 'Tre högar är bäst' } : null;
  }
  if (rubrik === 'Bagageutrymme' && bagage.cargoLiters > 0) {
    var med = Math.round(bagage.cargoLiters / 100), falld = Math.max(med, Math.round((bagage.cargoMaxLiters || 0) / 100));
    var perRad = Math.max(8, Math.ceil(falld / 2)), vb = 188 / perRad;
    // Bakre raden först, så att den främre ligger överst.
    for (var rad = falld > perRad ? 1 : 0; rad >= 0; rad--) for (k = rad * perRad; k < Math.min(falld, (rad + 1) * perRad); k++) {
      var x = 5 + (k % perRad) * vb, y = rad ? 12 : 46, fylld = k < med;
      ut += '<g' + (fylld ? ' class="ca-lf-vaska" style="--c:' + k + '"' : '') + '><path d="M' + (x + vb * .28).toFixed(1) + ' ' + y + 'v-5h' + (vb * .3).toFixed(1) + 'v5" fill="none" stroke="' + (fylld ? '#ffe3c7' : '#5a4c9c') + '" stroke-width="2"/>' +
        '<rect x="' + x.toFixed(1) + '" y="' + (y + 4) + '" width="' + (vb - 3.5).toFixed(1) + '" height="22" rx="3.500" fill="' + (fylld ? '#9a4a10' : '#2a2058') + '"/><rect x="' + x.toFixed(1) + '" y="' + y + '" width="' + (vb - 3.5).toFixed(1) + '" height="22" rx="3.500" fill="' + (fylld ? '#fb923c' : '#40347a') + '"/><path d="M' + (x + 1).toFixed(1) + ' ' + (y + 8) + 'h' + (vb - 5.5).toFixed(1) + '" stroke="' + (fylld ? '#ffd3a6' : '#5a4c9c') + '" stroke-width="2"/></g>';
    }
    return { svg: svg(200, 76, ut), not: 'En väska är 100 liter' + (falld > med ? ', mörka med fällt säte' : '') };
  }
  if (rubrik === 'Förbrukning' && motor.consumptionLiterPerMil > 0) {
    // consumptionLiterPerMil är liter per 100 km. Dunken rymmer 10 liter.
    var niv = Math.min(1, motor.consumptionLiterPerMil / 10), topp = 72 - 56 * niv;
    ut = '<clipPath id="' + id + '"><rect x="62" y="12" width="76" height="62" rx="9"/></clipPath><rect x="62" y="17" width="76" height="62" rx="9" fill="#0d0826"/><rect x="62" y="12" width="76" height="62" rx="9" fill="#2a2058"/>' +
      '<g clip-path="url(#' + id + ')"><path class="ca-lf-vag" d="M10 ' + topp.toFixed(1) + 'q9.500-5 19 0t19 0 19 0 19 0 19 0 19 0 19 0 19 0v70H10z"/></g><rect x="62" y="12" width="76" height="62" rx="9" fill="none" stroke="#7dd3fc" stroke-width="2.500"/><rect x="69" y="18" width="7" height="48" rx="3.500" fill="#fff" opacity=".22"/><path d="M78 11V4h20v7" fill="none" stroke="#7dd3fc" stroke-width="4"/>';
    return { svg: svg(200, 82, ut), not: 'Full dunk är 1 liter per mil' };
  }
  if (rubrik === 'Motor och växellåda') {
    var hjul = function(x, y, rad, tander, klass) {
      var g = '<g transform="translate(' + x + ' ' + y + ')"><g class="' + klass + '">';
      for (var t = 0; t < tander; t++) g += '<rect x="-4" y="' + (-rad - 6) + '" width="8" height="10" rx="2" transform="rotate(' + (t * 360 / tander) + ')"/>';
      return g + '<circle r="' + rad + '"/><circle r="' + (rad * .62) + '" fill="#1d1444"/><path d="M0-' + (rad * .6) + 'V' + (rad * .6) + 'M-' + (rad * .6) + ' 0H' + (rad * .6) + '" stroke="var(--b)" stroke-width="5"/><circle r="5"/></g></g>';
    };
    return { svg: svg(200, 82, '<g fill="var(--m)" transform="translate(0 5)">' + hjul(76, 40, 26, 12, 'ca-lf-kugg') + hjul(129, 48, 17, 8, 'ca-lf-kugg ca-lf-kugg2') + '</g><g fill="var(--b)">' + hjul(76, 40, 26, 12, 'ca-lf-kugg') + hjul(129, 48, 17, 8, 'ca-lf-kugg ca-lf-kugg2') + '</g>'), not: '' };
  }
  return null;
}

/** Det viktigaste i varje ruta, som i elbilsappen: ett stort tal och en kort rad. Resten blir små rader under. */
function caStortTal(d, r) {
  var ev = r.evSpec || {}, varde = {}, kvar;
  d.rader.forEach(function(x) { varde[x.etikett] = x.varde; });
  function svar(etikett, text, utom) {
    kvar = d.rader.filter(function(x) { return x.etikett !== etikett && (utom || []).indexOf(x.etikett) < 0; });
    return { stor: varde[etikett], text: text, rader: kvar };
  }
  if (/^Räckvidd/.test(d.rubrik)) {
    var wltp = varde.WLTP ? 'WLTP ' + varde.WLTP : '';
    if (varde['Verklig räckvidd']) return svar('Verklig räckvidd', [varde.Vinter ? varde.Vinter + ' på vintern' : '', wltp].filter(Boolean).join(', '), ['Vinter', 'WLTP']);
    if (varde.Vinter) return svar('Vinter', 'på vintern' + (wltp ? ', ' + wltp : ''), ['WLTP']);
    return svar('WLTP', 'enligt WLTP');
  }
  if (d.rubrik === 'Hur ofta ladda?') return svar('Ladda', 'en ruta är en dag');
  if (d.rubrik === 'Hur snabbt laddar den?' && caSnabbladdMin(ev)) return { stor: caSnabbladdMin(ev) + ' min', text: '10 till 80\u00a0%', rader: d.rader };
  if (d.rubrik === 'Bagageutrymme' && varde['Utan fällt säte']) return svar('Utan fällt säte', 'utan fällt säte' + (varde['Med fällt säte'] ? ', ' + varde['Med fällt säte'].replace(' liter', '') + ' med' : ''), ['Med fällt säte']);
  if (d.rubrik === 'Motor och växellåda' && varde['Växellåda']) return svar('Växellåda', varde.Volym || '', ['Volym']);
  return svar(d.rader[0].etikett, '');
}

/** Strömmen under laddeffekten: 250 kW fyller raden, och högre effekt rinner snabbare. */
function caStromrad(x) {
  var kw = /^(Snabbladdare|Laddbox)$/.test(x.etikett) ? parseFloat(x.varde.replace(',', '.')) : 0;
  return kw > 0 ? '<i class="ca-stromrad" aria-hidden="true"><u style="width:' + Math.max(7, Math.min(100, kw / 2.5)).toFixed(0) + '%;--fart:' + Math.max(.35, 2 - kw / 110).toFixed(2) + 's"></u></i>' : '';
}

/** Rutorna med bilens uppgifter: bild, ett stort tal och en kort rad. */
function caSpecHtml(r, delar) {
  if (!delar.length) return '';
  return '<div class="ca-tal">' + delar.map(function(d) {
    var fig = caLevandeFigur(d.rubrik, r), ton = (CA_SPEC_IKON[d.rubrik] || ['#a78bfa'])[0], t = caStortTal(d, r);
    var tips = d.rader.map(function(x) { return x.tips; }).filter(Boolean).join(' ');
    return '<section data-del="' + d.rubrik + '" class="ca-spec-del' + (t.rader.length > 1 ? ' ca-tal-bred' : '') + '"' + (tips ? ' title="' + caEsc(tips) + '"' : '') + ' style="--b:' + ton + ';--m:color-mix(in srgb,' + ton + ' 48%,#0d0826)">' +
      '<h4>' + caSpecIkon(d.rubrik) + '<span>' + d.rubrik.replace('utrymme', '&shy;utrymme') + '</span></h4>' +
      (fig ? '<div class="ca-lf-ruta">' + fig.svg + '</div>' : '') +
      '<strong>' + caEsc(t.stor) + '</strong>' + (t.text ? '<p>' + caEsc(t.text) + '</p>' : '') +
      (t.rader.length ? '<dl>' + t.rader.map(function(x) { return '<div><dt>' + caEsc(x.etikett) + '</dt><dd>' + caEsc(x.varde) + '</dd>' + caStromrad(x) + '</div>'; }).join('') + '</dl>' : '') + '</section>';
  }).join('') + '</div>';
}

/** Det som inte säger något om just den här bilen, och tal som redan står på kortet. */
function caOnodig(text) {
  return !text || /^(Finns till salu inom din budget|Tillräckligt stor för en familj|Uppfyller kraven i din sökning|Utrustning och motor skiljer sig)|^Kostar ofta runt/i.test(text) ||
    /\d\s*(l|liter|mm|hk|hästkrafter|kWh?|km|mil|min|minuter)(?![a-zåäö])/i.test(text) && !/\b(under|över)\s+\d/i.test(text);
}

/** "Långsam DC-laddning (87 kW)" säger det kortet redan visar: orden behålls, parentesen faller. */
function caUtanTal(text) { return String(text || '').replace(/\s*\([^)]*\d[^)]*\)/g, '').trim(); }

function caValueLabelCombustion(fuel, price) {
  if (!fuel || !price || price < 30000) return '';
  var hp    = fuel.horsepower > 0 ? fuel.horsepower : 0;
  var fuelL = fuel.consumptionLiterPerMil > 0 ? fuel.consumptionLiterPerMil : 0;
  if (!hp || !fuelL) return '';
  var hpPerKr  = hp / price * 10000;
  var effBonus = Math.max(0, 8 - fuelL);
  var score = hpPerKr + effBonus;
  if (score > 10) return 'Utmärkt prisvärdhet';
  if (score > 7)  return 'Bra prisvärdhet';
  if (score > 5)  return 'Ok prisvärdhet';
  return '';
}

/**
 * Förbränningsspecen för en bil, eller null när bilen är en REN elbil.
 *
 * <p>Prompten säger redan "Elbil/laddhybrid: fuelSpec=null", men en instruktion är ingen vakt:
 * en Kia EV6 kom tillbaka med "DSG-automatik" och fick den utskriven som spec. En elbil har
 * varken växellåda, motorvolym eller l/100 km.
 *
 * <p>Vakten sitter i VISNINGEN och inte bara i backenden med flit: svar som redan ligger
 * cachade i databasen rättas då utan omkörning.
 *
 * <p>Laddhybrider behåller sin fuelSpec — de HAR en förbränningsmotor med växellåda.
 */
function caIceSpec(r) {
  if (!r || !r.fuelSpec) return null;
  if (r.evSpec && r.evSpec.carType !== 'PHEV') return null;
  return r.fuelSpec;
}

// Kategori-brasklapp för laddhybrider. Visas EN gång ovanför korten, inte per kort — identisk
// text på tre kort läser som ett renderingsfel, och varningen gäller kategorin och inte den
// enskilda bilen. Sätts som syskon före #ca-cards eftersom kortlistan är ett grid: en banner
// som första barn hade tagit en egen kolumnruta.
function caRenderPhevTaxNotice() {
  var host = document.getElementById('ca-cards');
  if (!host) return;
  var existing = document.getElementById('ca-phev-tax-notice');
  if (caCurrentCategory !== 'laddhybrid') { if (existing) existing.parentNode.removeChild(existing); return; }
  if (existing) return;
  var el = document.createElement('div');
  el.id = 'ca-phev-tax-notice';
  el.setAttribute('style', 'margin:0 0 16px;padding:12px 14px;background:rgba(251,191,36,.08);' +
    'border:1px solid rgba(251,191,36,.35);border-radius:10px;font-size:.82rem;line-height:1.5;' +
    'color:rgba(255,255,255,.8)');
  el.innerHTML =
    '<strong style="color:#fbbf24">&#x26A0; Ny laddhybridsskatt fr\xe5n 2027</strong><br>' +
    'EU:s ber\xe4kning av laddhybriders koldioxidutsl\xe4pp sk\xe4rps 1 januari 2027 — f\xf6rbrukningen ' +
    'm\xe4ts d\xe5 med b\xe5de fulladdat och n\xe4stan tomt batteri, s\xe5 samma bil f\xe5r ett h\xf6gre ' +
    'officiellt CO₂-v\xe4rde och d\xe4rmed h\xf6gre fordonsskatt. Det g\xe4ller <strong>nya</strong> ' +
    'laddhybrider som registreras fr\xe5n 2027 — en redan registrerad bil beh\xe5ller sin skatt. ' +
    'Bilar med litet batteri och under ca 5–6 mils elr\xe4ckvidd drabbas h\xe5rdast. ' +
    '<a href="https://carup.se/chocken-bilskatt-kan-oka-med-1300/" target="_blank" rel="noopener" ' +
    'style="color:#fbbf24;text-decoration:underline">K\xe4lla: CarUp &#x2192;</a>';
  host.parentNode.insertBefore(el, host);
}
// Budgetbanderoll. Servern har redan gjort ett omförsök och ändå inte hittat en enda bil
// inom taket — då är kriterierna omöjliga, typiskt låg budget plus hårt ålderskrav. Utan
// den här raden läser tre bilar till dubbla priset som en trasig rekommendation i stället
// för som ett svar på en omöjlig fråga. Samma placering som laddhybridsnotisen.
function caRenderBudgetNotice() {
  var host = document.getElementById('ca-cards');
  if (!host) return;
  var existing = document.getElementById('ca-budget-notice');
  if (existing) existing.parentNode.removeChild(existing);
  if (!caBudgetShortfall) return;

  var kr = function(n) { return Number(n).toLocaleString('sv-SE') + '\xa0kr'; };
  // Nybilssök mäts mot nypriset, inte mot annonserna — då är "på Blocket just nu" fel besked,
  // och rådet "tillåt äldre bilar" är meningslöst när användaren bett om en ny bil
  var nybil = caShortfallNewCar;
  var orsak = nybil
    ? 'Din budget p\xe5 ' + kr(caShortfallBudget) + ' r\xe4cker inte till en NY bil i den h\xe4r kategorin.'
    : caShortfallMaxAge
      ? 'Din budget p\xe5 ' + kr(caShortfallBudget) + ' r\xe4cker inte till en bil som \xe4r max ' +
        caShortfallMaxAge + ' \xe5r gammal.'
      : 'Din budget p\xe5 ' + kr(caShortfallBudget) + ' r\xe4cker inte till n\xe5gon bil i den h\xe4r kategorin.';
  var kalla = nybil ? ' som ny. ' : ' p\xe5 Blocket just nu. ';
  var rad = nybil
    ? 'H\xf6j budgeten, v\xe4lj en billigare kategori — eller s\xf6k begagnat, d\xe4r r\xe4cker pengarna l\xe4ngre.'
    : caShortfallMaxAge
      ? 'H\xf6j budgeten, till\xe5t \xe4ldre bilar eller v\xe4lj en billigare kategori.'
      : 'H\xf6j budgeten eller v\xe4lj en billigare kategori.';

  var el = document.createElement('div');
  el.id = 'ca-budget-notice';
  el.setAttribute('style', 'margin:0 0 16px;padding:12px 14px;background:rgba(248,113,113,.08);' +
    'border:1px solid rgba(248,113,113,.35);border-radius:10px;font-size:.82rem;line-height:1.55;' +
    'color:rgba(255,255,255,.8)');
  el.innerHTML =
    '<strong style="color:#fca5a5">&#x26A0; F\xf6rslagen ligger \xf6ver din budget</strong><br>' +
    caEsc(orsak) + ' Billigaste bilen som matchar dina \xf6vriga krav b\xf6rjar p\xe5 ' +
    '<strong>' + caEsc(kr(caBudgetShortfall)) + '</strong>' + kalla +
    'Korten nedan visas \xe4nd\xe5 s\xe5 du ser vad som finns — men de \xe4r allts\xe5 dyrare \xe4n du angav. ' +
    caEsc(rad) +
    '<div id="ca-budget-alts" style="margin-top:9px"></div>';
  host.parentNode.insertBefore(el, host);
  caFetchBudgetAlternatives();
}

// Banderoll för snäva krav. Prompten kräver tre bilar, men regelvakterna får fälla — och gör
// det rätt: familjeelbil + 400 l bagage + 200 000 kr gav live 2026-08-10 ett enda kort (MG5),
// eftersom MG4 (363 l) och Niro EV (349 l) inte klarade bagagekravet. Utan den här raden läser
// ett ensamt kort som att appen krånglar i stället för som ett svar på en hård fråga.
// Visas ALDRIG samtidigt som budgetbanderollen: servern skickar bara det ena beskedet, och två
// rutor med överlappande budskap läser som ett renderingsfel (samma lärdom som budgetrutan gav).
function caRenderNarrowNotice() {
  var host = document.getElementById('ca-cards');
  if (!host) return;
  var existing = document.getElementById('ca-narrow-notice');
  if (existing) existing.parentNode.removeChild(existing);
  if (!caNarrowCriteria || !caNarrowCriteria.krav || !caNarrowCriteria.krav.length) return;

  var n = caNarrowCriteria.kvar;
  // Noll bilar är inte ett fel utan ett svar: servern returnerar tomt när ingen bil klarade
  // kraven, i stället för det tekniska "AI:n föreslog en bilmodell som inte kunde verifieras"
  // som skyllde på AI:n för en hård fråga.
  var rubrik = n === 0 ? 'Ingen bil matchade alla dina krav'
             : n === 1 ? 'Bara en bil matchade alla dina krav'
                       : n + ' bilar matchade alla dina krav';
  var el = document.createElement('div');
  el.id = 'ca-narrow-notice';
  el.setAttribute('style', 'margin:0 0 16px;padding:12px 14px;background:rgba(251,191,36,.08);' +
    'border:1px solid rgba(251,191,36,.35);border-radius:10px;font-size:.82rem;line-height:1.55;' +
    'color:rgba(255,255,255,.8)');
  el.innerHTML =
    // &#x2139; ensamt renderas som ett vanligt serif-"i" och läser som en stray bokstav —
    // variantväljaren FE0F tvingar emojiformen, samma som budgetrutans &#x26A0; får gratis
    '<strong style="color:#fcd34d">&#x2139;&#xFE0F; ' + caEsc(rubrik) + '</strong><br>' +
    (n === 0
      ? 'Alla f\xf6rslag f\xf6ll p\xe5 minst ett av kraven, s\xe5 vi visar hellre inget \xe4n en bil som inte st\xe4mmer. '
      : 'Vi visar hellre f\xe4rre bilar som st\xe4mmer \xe4n fler d\xe4r n\xe5gra inte g\xf6r det. ') +
    'Kraven som gallrade: ' + caEsc(caNarrowCriteria.krav.join(' \xb7 ')) + '. ' +
    'L\xe4tta p\xe5 ett av dem f\xf6r fler alternativ.';
  host.parentNode.insertBefore(el, host);
}

// Vad räcker budgeten faktiskt till? Hämtas lazy och bara när banderollen visas, eftersom
// svaret kostar ett eget Groq-anrop plus Blocket-uppslag. Poängen: "100 000 kr räcker inte"
// är korrekt men torftigt när svaret "för de pengarna är det 5–10 år gamla elbilar, till
// exempel MG ZS EV från 99 000 kr" går att räkna fram ur riktiga annonser.
function caFetchBudgetAlternatives() {
  var box = document.getElementById('ca-budget-alts');
  if (!box || !caShortfallPayload) return;
  var headers = { 'Content-Type': 'application/json' };
  var t = localStorage.getItem('ca_token') || '';
  if (t) headers['Authorization'] = 'Bearer ' + t;

  fetch(CA_API_BASE + '/api/budget-alternatives', {
    method: 'POST', headers: headers, body: JSON.stringify(caShortfallPayload)
  })
    .then(function(res) { return res.ok ? res.json() : null; })
    .then(function(d) {
      if (!d || !d.alternatives || !d.alternatives.length) return;
      var nu = new Date().getFullYear();
      var alder = [];
      var items = d.alternatives.map(function(a) {
        var m = /\((\d{4})\)/.exec(a.title || '');
        if (m) alder.push(nu - parseInt(m[1], 10));
        return '<li style="margin:2px 0"><strong>' + caEsc(a.title) + '</strong> fr\xe5n ' +
               caEsc(Number(a.fromKr).toLocaleString('sv-SE')) + '\xa0kr</li>';
      }).join('');
      var spann = '';
      if (alder.length) {
        var min = Math.min.apply(null, alder), max = Math.max.apply(null, alder);
        spann = ' Det \xe4r ' + (min === max ? 'ca ' + min : 'ca ' + min + '–' + max) +
                ' \xe5r gamla bilar — \xe4ldre \xe4n ditt krav, men de finns i din prisklass.';
      }
      box.innerHTML =
        '<div style="font-weight:600;color:rgba(255,255,255,.85)">Det h\xe4r r\xe4cker budgeten till:</div>' +
        '<ul style="margin:4px 0 0;padding-left:18px;color:rgba(255,255,255,.72)">' + items + '</ul>' +
        (spann ? '<div style="margin-top:4px;color:rgba(255,255,255,.6)">' + caEsc(spann.trim()) + '</div>' : '');
    })
    .catch(function() {});
}

// ── Märkesemblem på bilkorten ────────────────────────────────────────────────
// Samma filer som Elbilsassistenten använder, och de serveras redan härifrån
// (/ev-emblem/*.svg) — appen behöver alltså varken ny fil eller nytt beroende.
//
// Public domain på Wikimedia Commons, och sedan 2026-12-25 även Simple Icons (CC0). Commons märker dem samtidigt "trademarked":
// det är varumärket och inte licensen, och att visa märket intill just den bilen är den
// beskrivande användning varje bilsajt gör.
//
// Listan är de slugs som FAKTISKT finns i katalogen. Alternativet — att gissa filnamnet ur
// märket och låta 404:an bli fallbacken — hade gett en misslyckad förfrågan per okänt märke
// vid varje sökning, och CarAdvices bildatabas har långt fler märken än elbilstabellen.
var CA_EMBLEM = ['alpine', 'audi', 'bmw', 'byd', 'citroen', 'cupra', 'dacia', 'fiat', 'ford',
  'geely', 'gwm', 'honda', 'jac', 'jeep', 'kgm', 'kia', 'lexus', 'mazda', 'mercedes', 'mg',
  'mini', 'mitsubishi', 'nio', 'nissan', 'opel', 'polestar', 'renault', 'rollsroyce', 'skoda',
  'smart', 'subaru', 'suzuki', 'tesla', 'toyota', 'vinfast', 'volkswagen', 'volvo',
  'astonmartin', 'bentley', 'cadillac', 'chevrolet', 'chrysler', 'ds', 'ferrari', 'hyundai',
  'infiniti', 'lamborghini', 'lucid', 'maserati', 'peugeot', 'porsche', 'saab', 'seat',
  'dodge', 'leapmotor', 'maxus', 'xpeng', 'zeekr', 'abarth', 'lancia'];

/**
 * Emblemet för en biltitel, eller tom sträng när märket saknar fil.
 *
 * <p>Titeln börjar med märket ("Volkswagen ID.4 (2022)"), men inte alltid med ETT ord:
 * "Alfa Romeo" och "Land Rover" är två. Därför prövas tvåordsprefixet först.
 *
 * <p>Diakriterna kokas bort innan uppslaget — "Škoda" och "Citroën" heter skoda.svg och
 * citroen.svg. Samma sorts avkodning som insiktsmatchningen i backenden behövde.
 */
function caEmblemHtml(title) {
  var t = String(title || '').trim();
  if (!t) return '';
  var ord = t.split(/\s+/);
  // Sist utan siffror: "MG4 Trophy" och "Mazda3" skriver ihop märket med modellen.
  var kandidater = [ord.slice(0, 2).join(' '), ord[0], ord[0].replace(/\d+$/, '')];
  for (var i = 0; i < kandidater.length; i++) {
    var slug = String(kandidater[i] || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9]/g, '');
    if (slug && CA_EMBLEM.indexOf(slug) !== -1) {
      return '<span class="ca-emblem"><img src="' + CA_API_BASE + '/ev-emblem/' + slug + '.svg"'
        + ' alt="" loading="lazy" onerror="this.parentNode.style.display=\'none\'"></span>';
    }
  }
  return '';
}

// ── Bilscenen: de tre förslagen i 3D, ett i taget i detalj ───────────────────
// Förut låg tre fulla bilkort staplade på varandra. Bil 3 började flera skärmar ned, och man
// fick minnas bil 1 för att kunna jämföra. Nu står alla tre bredvid varandra i en böjd scen
// (samma grepp som Elbilsassistentens väggar), den valda kliver fram, och bara dess detaljkort
// visas under. Korten själva finns kvar i DOM:en, så kopiera listan, chatten, insikterna och
// videorna fungerar som förut.
(function caScenCss() {
  if (document.getElementById('ca-scen-css')) return;
  var s = document.createElement('style');
  s.id = 'ca-scen-css';
  s.textContent = [
    '.ca-scen{--ca-ton:#a78bfa;position:relative;margin:0 0 18px;border-radius:20px;border:1px solid rgba(167,139,250,.18);',
      'background:radial-gradient(75% 60% at 50% 100%,color-mix(in srgb,var(--ca-ton) 26%,transparent),transparent 72%),',
      'radial-gradient(120% 80% at 50% 0%,rgba(99,102,241,.22),rgba(10,8,32,.62) 78%);}',
    '.ca-scen-spar{display:grid;grid-template-columns:repeat(var(--ca-antal,3),minmax(0,1fr));gap:14px;padding:26px 20px 24px;}',
    // Knappen står stilla och bär klicket och perspektivet. Det som vrids är skalet inuti: annars
    // glider kortets kant undan för pekaren när det rör sig och hovringen börjar flimra.
    '.ca-scenkort{position:relative;display:block;min-width:0;width:100%;margin:0;padding:0;border:0;background:none;color:#fff;',
      'font:inherit;text-align:left;cursor:pointer;perspective:1000px;-webkit-tap-highlight-color:transparent;}',
    '.ca-scenkort-1{--ca-ton:#a78bfa;}.ca-scenkort-2{--ca-ton:#38bdf8;}.ca-scenkort-3{--ca-ton:#34d399;}.ca-scenkort-4{--ca-ton:#fb7185;}.ca-scenkort-5{--ca-ton:#fbbf24;}',
    '.ca-scenkort[aria-selected="true"]{z-index:3;}.ca-scenkort:hover{z-index:4;}',
    '.ca-scen-skal{position:relative;display:flex;flex-direction:column;height:100%;box-sizing:border-box;border-radius:16px;overflow:hidden;',
      'pointer-events:none;background:#17123a;border:1px solid rgba(255,255,255,.13);box-shadow:0 10px 22px rgba(0,0,0,.42);',
      'transition:transform .5s cubic-bezier(.22,1,.36,1),opacity .35s,border-color .25s,box-shadow .3s;}',
    '.ca-scenkort[aria-selected="true"] .ca-scen-skal{border-color:var(--ca-ton);',
      'box-shadow:0 0 0 1px var(--ca-ton),0 0 34px 4px color-mix(in srgb,var(--ca-ton) 48%,transparent),0 20px 38px rgba(0,0,0,.6);}',
    '.ca-scenkort[aria-selected="false"] .ca-scen-skal{opacity:.8;}',
    '.ca-scenkort:hover .ca-scen-skal{opacity:1;border-color:var(--ca-ton);}',
    '.ca-scenkort:focus-visible{outline:3px solid #fff;outline-offset:6px;border-radius:16px;}',
    // Skimret sveper en gång när man pekar eller väljer.
    '@keyframes ca-scen-skimmer{from{transform:translateX(-110%)}to{transform:translateX(110%)}}',
    '.ca-scen-skal::after{content:"";position:absolute;inset:0;transform:translateX(-110%);',
      'background:linear-gradient(105deg,transparent 32%,rgba(255,255,255,.2) 50%,transparent 68%);}',
    '.ca-scenkort:hover .ca-scen-skal::after,.ca-scenkort[aria-selected="true"] .ca-scen-skal::after{animation:ca-scen-skimmer .9s ease-out 1;}',
    // Fotoytan har fast höjd, så korten är lika höga innan och efter att bilderna kommit.
    '.ca-scen-bild{position:relative;display:block;aspect-ratio:3/2;overflow:hidden;',
      'background:linear-gradient(160deg,color-mix(in srgb,var(--ca-ton) 34%,#17123a),#120d2e);}',
    '.ca-scen-bild>.ca-scen-tom{position:absolute;inset:0;display:grid;place-items:center;font-size:2.4rem;font-weight:800;color:rgba(255,255,255,.28);}',
    '.ca-scen-tom .ca-emblem{width:64px;height:64px;padding:9px;opacity:.9;}',
    '.ca-scen-foto{position:absolute;inset:0;background:#120d2e;}',
    '.ca-scen-foto img{display:block;width:100%;height:100%;object-fit:cover;object-position:center 60%;}',
    '.ca-scen-foto img.ca-scen-bred{object-fit:contain;}',
    '.ca-scen-nr{position:absolute;left:9px;top:9px;padding:3px 10px;border-radius:99px;font-size:.72rem;font-weight:800;color:#0d0a26;background:var(--ca-ton);}',
    '.ca-scen-info{display:flex;flex-direction:column;flex:1;gap:4px;padding:13px 14px 13px;}',
    '.ca-scen-namn{display:block;font-size:1rem;line-height:1.28;font-weight:800;color:#fff;overflow-wrap:anywhere;text-wrap:balance;}',
    '.ca-scen-pris{display:block;font-size:.88rem;font-weight:700;color:color-mix(in srgb,var(--ca-ton) 70%,#fff);}',
    '.ca-scen-fakta{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin-top:auto;padding-top:11px;}',
    '.ca-scen-rad{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:.78rem;color:rgba(226,232,240,.74);}',
    '.ca-scen-rad b{font-weight:700;color:#fff;white-space:nowrap;font-variant-numeric:tabular-nums;}',
    '.ca-scen-rad{flex-wrap:wrap;row-gap:3px;}@keyframes ca-scen-streck{from{transform:scaleX(0)}}',
    '.ca-scen-bast b{color:#fcd34d;}.ca-scen-bast b::before{content:"\\2605\\00a0";font-size:.85em;}',
    '.ca-scen-val{display:block;margin-top:11px;padding:8px 6px;border-radius:9px;text-align:center;font-size:.8rem;font-weight:700;',
      'color:#fff;background:rgba(255,255,255,.08);transition:background .25s,color .25s;}',
    '.ca-scenkort:hover .ca-scen-val{background:rgba(255,255,255,.15);}',
    '.ca-scenkort[aria-selected="true"] .ca-scen-val{background:var(--ca-ton);color:#0d0a26;}',
    // Bilens uppgifter i små sektioner.
    '#ca-cards .ca-elapp{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 150px;align-items:center;gap:6px;padding:14px 10px 15px 16px;border-radius:14px;background:linear-gradient(115deg,#0b5f5c 0%,#13407e 62%,#3b2a8c 100%);box-shadow:0 5px 0 #071d33;color:#fff;text-decoration:none;overflow:hidden;transition:transform .16s,box-shadow .16s;}#ca-cards .ca-elapp:hover{transform:translateY(-2px);box-shadow:0 7px 0 #071d33;}#ca-cards .ca-elapp:active{transform:translateY(4px);box-shadow:0 1px 0 #071d33;}#ca-cards .ca-elapp:focus-visible{outline:3px solid #5eead4;outline-offset:3px;}',
    '#ca-cards .ca-card-body>.ca-elapp{margin:16px 0 20px;}',
    '#ca-cards .ca-bilresa{background:linear-gradient(115deg,#8a3a12 0%,#6b2461 58%,#3b2a8c 100%);box-shadow:0 5px 0 #240d33;}#ca-cards .ca-bilresa:hover{box-shadow:0 7px 0 #240d33;}#ca-cards .ca-bilresa:active{box-shadow:0 1px 0 #240d33;}#ca-cards .ca-bilresa:focus-visible{outline-color:#fde047;}.ca-bilresa .ca-elapp-text small{color:#fed7aa;}.ca-bilresa .ca-elapp-text>span{color:#ffe9dc;}.ca-bilresa .ca-elapp-text em{background:#fbbf24;box-shadow:0 3px 0 #92400e;color:#2b1600;}',
    '.ca-elapp-text{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-width:0;}.ca-elapp-text small{display:flex;align-items:center;gap:5px;font-size:.78rem;font-weight:700;color:#99f6e4;}.ca-elapp-text .ca-val-ikon{width:16px;height:16px;}.ca-elapp-text b{font-size:1.06rem;line-height:1.2;color:#fff;}.ca-elapp-text>span{font-size:.84rem;line-height:1.35;color:#d5e9ff;}.ca-elapp-text em{display:inline-flex;gap:6px;margin-top:6px;padding:7px 12px;border-radius:9px;background:#5eead4;box-shadow:0 3px 0 #0f766e;font-style:normal;font-size:.84rem;font-weight:800;color:#06302e;white-space:nowrap;}.ca-elapp-text i{font-style:normal;}',
    '.ca-elapp-scen{position:relative;display:block;width:150px;}.ca-elapp-scen svg{display:block;width:100%;height:auto;}#ca-cards .ca-elapp-scen img{position:absolute;left:-14px;bottom:8px;width:134px;height:auto;max-width:none;transition:transform .3s;}#ca-cards .ca-elapp:hover .ca-elapp-scen img{transform:translateX(4px);}.ca-elapp-strom{animation:ca-elapp-strom 1s linear infinite;}@keyframes ca-elapp-strom{to{stroke-dashoffset:-10;}}@media(prefers-reduced-motion:reduce){.ca-elapp-strom{animation:none;}#ca-cards .ca-elapp,#ca-cards .ca-elapp-scen img{transition:none;}}',
    '.ca-spec{margin:0 0 16px;}.ca-spec .ca-ev-badge{display:inline-block;margin-bottom:10px;}',
    '.ca-spec-rutor{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}',
    '.ca-spec-del{min-width:0;margin:0;padding:11px 13px 12px;border-radius:12px;background:rgba(15,12,44,.42);border:1px solid rgba(255,255,255,.1);}',
    '.ca-spec-bred{grid-column:1/-1;}',
    '#ca-wrap .ca-spec-del h4,.ca-spec-del h4{margin:0 0 7px;padding:0;font-size:.8rem;font-weight:700;line-height:1.3;letter-spacing:0;text-transform:none;color:#c4b5fd;}',
    '#ca-wrap .ca-spec-del h4,.ca-spec-del h4{display:flex;align-items:center;gap:9px;}',
    // Fasta mått med !important: temat sätter egna svg-regler.
    '.ca-spec-ikon{flex:none;display:inline-block;fill:none!important;stroke:var(--ca-ik);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;overflow:visible;}',
    '.ca-spec-del h4 .ca-spec-ikon{box-sizing:border-box;width:30px!important;height:30px!important;padding:6px;border-radius:9px;background:color-mix(in srgb,var(--ca-ik) 16%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ca-ik) 38%,transparent);}',
    '.ca-spec-del dt .ca-spec-ikon{width:14px!important;height:14px!important;margin-right:5px;vertical-align:-2px;stroke-width:2;}',
    '.ca-spec-del dl,.ca-spec-del dd,.ca-spec-del dt{margin:0;padding:0;}',
    '.ca-spec-del dl{display:grid;gap:4px;}',
    '.ca-spec-del dl>div{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:0 8px;}',
    '.ca-spec-del dt{font-size:.78rem;font-weight:400;color:rgba(226,232,240,.75);}',
    '.ca-spec-del dd{font-size:.9rem;font-weight:700;color:#fff;font-variant-numeric:tabular-nums;}',
    '.ca-spec-bred dl{grid-template-columns:repeat(3,minmax(0,1fr));}.ca-spec-bred dl>div{display:block;}.ca-spec-bred dd{font-size:1.05rem;}',
    '@media(max-width:520px){.ca-spec-del dl>div{display:block;}.ca-spec-del dl{gap:6px;}' +
      '#ca-wrap .ca-spec-del:not(.ca-spec-bred) h4,.ca-spec-del:not(.ca-spec-bred) h4{flex-direction:column;align-items:flex-start;gap:7px;}}',
    // Upphöjda plattor: ljus överkant, tjock nederkant och skugga under.
    '#ca-cards .ca-platta,.ca-kort-spalter .ca-spec-del{box-sizing:border-box;min-width:0;margin:0;border-radius:13px;border:1px solid rgba(196,181,253,.2);border-top-color:rgba(255,255,255,.34);' +
      'background:linear-gradient(165deg,#322766,#1b1544);box-shadow:0 5px 0 #0f0b2b,0 15px 22px -6px rgba(0,0,0,.6);transition:transform .25s cubic-bezier(.22,1,.36,1),box-shadow .25s;}',
    '#ca-cards .ca-platta{padding:13px 15px 14px;}#ca-cards .ca-platta .ca-section-label{margin:0 0 7px;color:#c4b5fd;}#ca-cards .ca-platta .ca-pros,#ca-cards .ca-platta .ca-con,#ca-cards .ca-platta .ca-fit{margin:0;}#ca-cards .ca-platta .ca-fit,#ca-cards .ca-platta .ca-expert-text{color:rgba(237,233,254,.92);}',
    '@media(hover:hover){#ca-cards .ca-platta:hover,.ca-kort-spalter .ca-spec-del:hover{transform:translateY(-4px);box-shadow:0 9px 0 #0f0b2b,0 24px 28px -6px rgba(0,0,0,.65);}}',
    // Plattorna reser sig när bilen väljs. Kortet går från display:none, så animationen börjar om av sig själv.
    '@keyframes ca-platta-in{from{opacity:0;transform:perspective(700px) translateY(26px) rotateX(-38deg)}}',
    '.ca-har-scen .ca-platta,.ca-har-scen .ca-kort-spalter .ca-spec-del{animation:ca-platta-in .55s cubic-bezier(.22,1,.36,1) backwards;transform-origin:50% 100%;}.ca-har-scen .ca-spec-del:nth-child(even),.ca-har-scen .ca-platta:nth-child(even){animation-delay:80ms;}',
    // minmax(0,1fr): en grid utan den blir så bred som videons rubrik, och på mobil hamnade halva kostnaden utanför kortet.
    '.ca-kort-under{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;margin-top:22px;}.ca-kort-under>div:empty{display:none;}.ca-kort-under>div>div{margin-top:0!important;margin-bottom:0!important;}',
    '#ca-cards .ca-tco{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:12px 20px;font-size:.88rem;color:rgba(237,233,254,.9);}.ca-tco-text strong{display:flex;align-items:center;margin:1px 0 3px;font-size:1.5rem;color:#a5f3fc;white-space:nowrap;}.ca-tco-rad{font-variant-numeric:tabular-nums;}',
    '.ca-tco-delar{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;}#ca-cards .ca-tco-delar button{display:inline-flex;align-items:center;gap:7px;min-height:44px;margin:0;padding:5px 13px;border:0;border-radius:9px;background:#33276d;box-shadow:0 2px 0 #0d0826;color:#ece8ff;font:inherit;font-size:.82rem;font-weight:600;cursor:pointer;}.ca-tco-delar button::before{content:"";width:11px;height:11px;border-radius:3px;background:var(--s);}#ca-cards .ca-tco-delar button[aria-pressed=true]{background:#5a47ab;color:#fff;}#ca-cards .ca-tco-delar button:focus-visible{outline:3px solid #a5f3fc;outline-offset:2px;}',
    '.ca-tco-delar small{flex-basis:100%;font-size:.76rem;color:#bdb3e6;}.ca-tco .ca-ring-bit{cursor:pointer;transition:opacity .2s;}.ca-tco .ca-ring-bit.ca-tco-dov{opacity:.3;}',
    '.ca-tco-ring{display:block;width:150px!important;height:auto!important;overflow:visible;}',
    // Kostnadens delar som myntrullar, alla i samma skala.
    '.ca-lf-mynt{animation:ca-lf-mynt-in .5s cubic-bezier(.22,1,.36,1) backwards,ca-lf-mynt 7s ease-in-out infinite;animation-delay:calc(var(--c)*28ms),calc(1.6s + var(--c)*55ms);}@keyframes ca-lf-mynt-in{from{transform:translateY(-9px);opacity:.35}}@keyframes ca-lf-mynt{0%,9%,100%{transform:none}4%{transform:translateY(-3.5px)}}',
    // Experternas ord och videon på samma sorts plattor som resten av kortet.
    '.ca-under-rub{display:flex;align-items:center;gap:8px;padding:0 0 10px;font-size:.88rem;font-weight:700;color:#ddd6fe;}.ca-under-rub .ca-spec-ikon{width:22px!important;height:22px!important;}',
    '.ca-citat-rad{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;}#ca-cards .ca-citat{display:flex;flex-direction:column;gap:10px;}.ca-citat-text{position:relative;flex:1;padding-left:27px;font-size:.88rem;line-height:1.5;color:rgba(237,233,254,.94);overflow-wrap:anywhere;}',
    '.ca-citat-text::before{content:"\\201D";position:absolute;left:-2px;top:-5px;font:800 2.9rem/1 Georgia,serif;color:#fbbf24;}',
    '.ca-citat-fot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px;padding-left:27px;font-size:.8rem;font-weight:700;color:#c4b5fd;}.ca-citat-betyg{display:flex;align-items:center;gap:8px;color:#fcd34d;}.ca-citat-betyg .ca-lf{width:88px;margin:0;}',
    '#ca-cards .ca-film{padding:0;overflow:hidden;}.ca-film-lank{display:flex;align-items:center;gap:14px;padding:12px;color:#fff;text-decoration:none!important;}.ca-film-lank:focus-visible{outline:3px solid #fff;outline-offset:-3px;border-radius:13px;}',
    '.ca-film-bild{position:relative;flex:none;width:168px;aspect-ratio:16/9;border-radius:9px;overflow:hidden;background:#120d2e;}.ca-film-bild img{display:block;width:100%!important;height:100%!important;object-fit:cover;transition:transform .5s cubic-bezier(.22,1,.36,1);}.ca-film-lank:hover img{transform:scale(1.06);}',
    '.ca-film-bild .ca-lf{position:absolute;inset:0;width:46px!important;height:46px!important;margin:auto;}.ca-film-puls{fill:#ff3b3b;transform-origin:23px 23px;animation:ca-film-puls 2.4s ease-out infinite;}@keyframes ca-film-puls{0%{transform:scale(.7);opacity:.75}70%,100%{transform:scale(1.400);opacity:0}}',
    '.ca-film-text{min-width:0;}.ca-film-text>span{display:block;}.ca-film-rub{font-size:.8rem;font-weight:700;color:#ff9d9d;}.ca-film-titel{margin:3px 0;font-size:.92rem;font-weight:600;line-height:1.35;overflow-wrap:anywhere;}.ca-film-kanal{font-size:.78rem;color:#bdb3e6;}',
    '.ca-film-dom{padding:10px 14px 13px;border-top:1px solid rgba(196,181,253,.16);background:rgba(8,5,26,.3);}.ca-film-dom small{font-size:.78rem;color:#bdb3e6;}#ca-cards .ca-film-dom p{margin:6px 0 0;font-size:.86rem;line-height:1.5;color:rgba(237,233,254,.92);}',
    '@media(max-width:520px){.ca-tco-ring{width:100px!important;}#ca-cards .ca-tco{gap:12px 14px;}.ca-tco-text strong{font-size:1.15rem;}#ca-cards .ca-elapp{grid-template-columns:minmax(0,1fr) 122px;padding-right:8px;}.ca-elapp-scen{width:122px;}#ca-cards .ca-elapp-scen img{width:110px;left:-12px;bottom:6px;}#ca-cards .ca-kort-under{margin-left:-14px;margin-right:-14px;}.ca-film-lank{gap:11px;padding:10px;}.ca-film-bild{width:112px;}.ca-film-titel{font-size:.86rem;}}',
    '.ca-kort-gor{display:flex;flex-wrap:wrap;align-items:stretch;gap:12px;}#ca-cards .ca-kort-gor>*{margin:0!important;}#ca-cards .ca-kort-gor .ca-ask-btn{flex:1 1 260px;width:auto;}.ca-kort-gor .ca-market-links{display:flex;gap:10px;align-items:stretch;}.ca-kort-gor .ca-market-links a{display:flex;align-items:center;}.ca-kort-gor .ca-fb{flex:1 1 230px;gap:10px;}',
    // Omdömet: rubriker som i sifferrutorna, grön kant för fördelar och gul för det man ska tänka på.
    '#ca-wrap #ca-cards .ca-platt-rub{display:flex;align-items:center;gap:9px;margin:0 0 9px;padding:0;font-size:.9rem;font-weight:700;line-height:1.3;letter-spacing:0;text-transform:none;color:#ddd6fe;}' +
      '.ca-platt-rub .ca-spec-ikon{box-sizing:border-box;width:30px!important;height:30px!important;padding:6px;border-radius:9px;background:color-mix(in srgb,var(--ca-ik) 16%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ca-ik) 38%,transparent);}',
    '#ca-cards .ca-why{padding:0;border:0;font-size:1.05rem;font-style:normal;font-weight:600;line-height:1.5;color:#fff;}',
    '#ca-cards .ca-platta-plus{background:linear-gradient(165deg,#1d5a56,#1b1544 72%);border-color:rgba(52,211,153,.34);}#ca-cards .ca-platta-minus .ca-spec-ikon{--ca-ik:#fbbf24!important;}#ca-cards .ca-platta-minus{background:linear-gradient(165deg,#5d4424,#1f1640 72%);border-color:rgba(251,191,36,.34);}',
    '#ca-cards .ca-pros li{align-items:flex-start;gap:10px;font-size:.93rem;color:#fff;}#ca-cards .ca-pros li::before{display:grid;place-items:center;box-sizing:border-box;width:20px;height:20px;margin-top:1px;border-radius:50%;font-size:.72rem;line-height:1;color:#06281d;background:#34d399;}',
    '#ca-cards .ca-platta .ca-con{padding:0;border:0;background:none;font-size:.93rem;color:#fde9b8;}#ca-cards .ca-platta .ca-fit,#ca-cards .ca-platta .ca-expert-text{padding:0;font-size:.93rem;font-style:normal;line-height:1.55;}',
    '.ca-ncap-topp{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;}.ca-ncap-topp svg{flex:none;width:124px!important;height:23px!important;overflow:visible;}.ca-ncap-topp b{font-size:.95rem;color:#fff;}.ca-ncap-topp small{margin-left:auto;font-size:.78rem;color:#bdb3e6;}',
    '.ca-ncap-st{fill:#3b2f78;}.ca-ncap-pa{fill:#fbbf24;}.ca-ncap-rad{display:grid;grid-template-columns:86px minmax(0,1fr) 42px;align-items:center;gap:10px;margin-top:9px;font-size:.84rem;color:#ddd6fe;}.ca-ncap-rad i{display:block;height:8px;border-radius:4px;overflow:hidden;background:rgba(8,5,26,.55);}.ca-ncap-rad u{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,#0ea5e9,#7dd3fc);}.ca-ncap-rad b{text-align:right;color:#fff;font-variant-numeric:tabular-nums;}',
    '#ca-omgang{margin:0 0 16px;padding:12px 16px;border-radius:14px;background:rgba(255,255,255,.07);color:#e4defb;font-size:.92rem;line-height:1.5;}#ca-omgang p{margin:0;}.ca-fler{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin:10px 0 14px;}#ca-wrap .ca-fler button{min-height:46px;margin:0;padding:0 22px;border:0;border-radius:13px;font:inherit;font-size:1rem;font-weight:800;color:#2b1a63;background:linear-gradient(180deg,#fff,#ddd3ff);box-shadow:0 4px 0 #6d54c4;cursor:pointer;}#ca-wrap .ca-fler button:active{transform:translateY(3px);}#ca-wrap .ca-fler button:disabled{opacity:.7;cursor:progress;}#ca-wrap .ca-fler button[hidden]{display:none;}#ca-wrap .ca-fler button:focus-visible{outline:3px solid #fff;outline-offset:3px;}.ca-fler span:empty{display:none;}@media(min-width:700px){.ca-scen-manga .ca-scen-spar{display:flex;gap:10px;padding-left:12px;padding-right:12px;overflow-x:auto;scrollbar-width:thin;scrollbar-color:#a78bfa transparent;}.ca-scen-manga .ca-scenkort{flex:0 0 calc(20% - 10px);min-width:158px;}}#ca-omgang p+p{margin-top:8px;}#ca-omgang strong{color:#fff;}#ca-omgang a{color:#fde047;font-weight:700;}' +
    '#ca-cmp-val{margin:18px 0 10px;}#ca-cmp-val p{margin:0 0 8px;color:#e4defb;font-weight:700;font-size:.95rem;}#ca-cmp-val div{display:flex;flex-wrap:wrap;gap:8px;}#ca-cmp-val button{min-height:44px;margin:0;padding:8px 14px;border:0;border-radius:12px;background:rgba(255,255,255,.1);color:#d6d0f3;font:inherit;font-size:.9rem;font-weight:700;cursor:pointer;box-shadow:none;}#ca-cmp-val button[aria-pressed="true"]{background:#ede9fe;color:#2b1a63;}#ca-cmp-val button:focus-visible{outline:2px solid #fff;outline-offset:2px;}' +
    '.ca-scen[style*="--ca-antal:5"] .ca-scen-spar,.ca-scen[style*="--ca-antal:4"] .ca-scen-spar{gap:10px;padding-left:12px;padding-right:12px;}' +
    // Vägen vidare: annonserna är det man ska trycka på och ser ut så.
    '#ca-cards .ca-kort-gor .ca-market-links{flex:1 1 100%;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}#ca-cards .ca-kort-gor .ca-market-links a{justify-content:space-between;gap:10px;min-height:60px;padding:9px 17px;border:0;border-radius:15px;font-size:1.12rem;font-weight:800;line-height:1.2;color:#fff;text-decoration:none;' +
      'background:linear-gradient(180deg,#a855f7,#6d4be8);box-shadow:inset 0 2px 0 rgba(255,255,255,.32),0 6px 0 #3d1b80,0 18px 26px -12px rgba(139,92,246,.8);transition:transform .18s,box-shadow .18s,filter .18s;}#ca-cards .ca-kort-gor .ca-market-links .ca-bytbil-btn{background:linear-gradient(180deg,#2f7fe0,#2456b8);box-shadow:inset 0 2px 0 rgba(255,255,255,.3),0 6px 0 #14316e,0 18px 26px -12px rgba(56,130,246,.75);}',
    '.ca-market-links a small{display:block;margin-bottom:1px;font-size:.78rem;font-weight:600;color:rgba(255,255,255,.88);}.ca-market-links a i{font-style:normal;font-size:1.25rem;}#ca-cards .ca-market-links a:hover{filter:brightness(1.1);transform:translateY(-2px);}#ca-cards .ca-market-links a:active{transform:translateY(4px);}#ca-cards .ca-kort-gor a:focus-visible,#ca-cards .ca-kort-gor button:focus-visible{outline:3px solid #fff;outline-offset:3px;}',
    '#ca-cards .ca-kort-gor .ca-ask-btn{display:flex;align-items:center;justify-content:center;gap:10px;min-height:52px;font-size:.92rem;color:#fff;border-color:rgba(196,181,253,.4);background:linear-gradient(165deg,rgba(76,58,150,.8),rgba(30,21,70,.9));}.ca-ask-btn .ca-spec-ikon{width:20px!important;height:20px!important;}',
    '@media(prefers-reduced-motion:no-preference){.ca-har-scen .ca-ncap-pa{animation:ca-ncap-in .5s cubic-bezier(.3,1.6,.5,1) backwards;animation-delay:calc(.35s + var(--c)*80ms);}@keyframes ca-ncap-in{from{opacity:0}}.ca-har-scen .ca-ncap-rad u{transform-origin:0 50%;animation:ca-ncap-vax .8s .5s cubic-bezier(.22,1,.36,1) backwards;}@keyframes ca-ncap-vax{from{transform:scaleX(0)}}}',
    // Detaljkorten: ett i taget, i två spalter där det finns plats.
    '#ca-cards .ca-kort-dold{display:none;}',
    '#ca-cards.ca-har-scen .ca-card{margin-bottom:22px!important;}',
    '@media(max-width:799px){#ca-cards.ca-har-scen .ca-kort-spalter{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;padding-top:14px;margin:0 -14px;}' +
      '#ca-cards.ca-har-scen .ca-kort-spalter>div{display:contents;}.ca-kort-spalter .ca-spec-mer{order:3;}.ca-kort-spalter>div:last-child>.ca-spec{order:2;}.ca-kort-spalter .ca-spec-del{padding:11px 11px 13px;}}',
    '@media(max-width:520px){.ca-spec-del:has(.ca-lf) h4 .ca-spec-ikon{display:none!important;}}',
    '@media(min-width:800px){',
      '#ca-cards.ca-har-scen .ca-kort-spalter{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 18px;padding-top:18px;perspective:1500px;}',
      // Spalterna viks in mot mitten, som en öppen bok, och rätas ut när man pekar på dem.
      '#ca-cards.ca-har-scen .ca-kort-spalter>div{transition:transform .5s cubic-bezier(.22,1,.36,1);}',
      '#ca-cards.ca-har-scen .ca-kort-spalter>div:first-child{transform:rotateY(5deg);transform-origin:100% 50%;}#ca-cards.ca-har-scen .ca-kort-spalter>div:last-child{transform:rotateY(-5deg);transform-origin:0 50%;}',
      '#ca-cards.ca-har-scen .ca-kort-spalter>div:hover,#ca-cards.ca-har-scen .ca-kort-spalter>div:focus-within{transform:none;}',
      '#ca-cards .ca-tco{grid-template-columns:auto auto minmax(0,1fr);gap:12px 26px;}.ca-tco-delar{grid-column:auto;}.ca-tco-ring{width:180px!important;}',
      '.ca-citat-rad{grid-template-columns:repeat(2,minmax(0,1fr));}.ca-citat:last-child:nth-child(odd){grid-column:1/-1;}',
    '}',
    // Smal skärm: en bil i taget i mitten och grannarna vikta bakåt i kanterna. Svep byter bil.
    '@media(max-width:699px){',
      '.ca-scen{margin-left:-6px;margin-right:-6px;}',
      '.ca-scen-spar{display:flex;gap:6px;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scrollbar-width:none;padding:24px 17% 22px;}',
      '.ca-scen-spar::-webkit-scrollbar{display:none;}',
      '.ca-scenkort{flex:0 0 100%;scroll-snap-align:center;}',
      // Lutningen följer fingret här, så den får inte släpa efter med en övergång.
      '.ca-scen-skal{transition:opacity .25s,border-color .25s,box-shadow .3s;}',
      '.ca-scen-namn{font-size:1.1rem;}.ca-scen-rad{font-size:.78rem;gap:5px;}',
    '}',
    '.ca-scen-vantar .ca-scenkort{cursor:default;}.ca-scen-vantar .ca-scen-skal{padding-bottom:14px;}',
    '@media(prefers-reduced-motion:reduce){.ca-scen-skal,.ca-platta,.ca-spec-del,.ca-kort-spalter>div{transition:none!important;animation:none!important;}',
      '.ca-scenkort .ca-scen-skal::after{animation:none!important;}.ca-film-bild img{transition:none!important;}}',
    // Kvällssolen bakom korten, och en figur till varje tal.
    '.ca-scen{overflow:hidden;background:radial-gradient(46% 42% at 50% 104%,rgba(255,196,110,.62),rgba(249,115,82,.36) 45%,transparent 100%),radial-gradient(90% 60% at 50% 100%,rgba(190,60,140,.42),transparent 75%),linear-gradient(180deg,#171040,#2b1a63 62%,#4a2268);}',
    '.ca-scen-info{padding:14px 14px 14px;}.ca-scen-pris b{display:block;font-size:1rem;font-weight:800;color:#fff;}.ca-scen-pris small{display:block;font-size:.76rem;font-weight:600;color:#c9c0ee;}.ca-scen-pris{min-height:62px;}',
    '.ca-pris-spann{position:relative;display:block;height:8px;margin:11px 9px 5px;border-radius:8px;background:#33286b;}.ca-pris-spann u{position:absolute;left:var(--a);width:var(--b);top:0;bottom:0;border-radius:8px;background:linear-gradient(90deg,#fbbf24,#f97316);box-shadow:0 0 12px rgba(251,191,36,.65);transform-origin:0 50%;}.ca-pris-spann s{position:absolute;left:var(--a);top:50%;width:20px;height:20px;margin:-10px 0 0 -9px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3b0,#fbbf24 55%,#b7791f);box-shadow:0 2px 0 #7a4a0c,0 0 12px rgba(251,191,36,.6);font-size:.62rem;font-weight:800;line-height:20px;text-align:center;text-decoration:none;color:#5b3408;}',
    '.ca-scen-fakta{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:0;padding-top:9px;}.ca-scen-val{margin-top:auto;}.ca-scen-fakta{padding-bottom:11px;}.ca-scen-rad{grid-column:1/-1;box-sizing:border-box;min-width:0;padding:8px 10px;border-radius:12px;background:rgba(8,5,26,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.08);color:#cfc7f0;}.ca-scen-rad.ca-scen-halv{grid-column:auto;}.ca-scen-halv b{font-size:.94rem;}.ca-scen-bred b{font-size:1rem;}.ca-scen-fakta{container-type:inline-size;}@container (max-width:185px){.ca-scen-rad.ca-scen-halv{grid-column:1/-1;}#ca-wrap .ca-scen-stor b{font-size:1.02rem;white-space:nowrap;}}',
    '.ca-scen-stor b{font-size:1.3rem;font-weight:800;}.ca-scen-batteri{background:radial-gradient(90% 120% at 40% 80%,rgba(34,197,94,.3),rgba(8,5,26,.55) 75%);box-shadow:inset 0 0 0 1px rgba(110,231,168,.34),0 0 22px -4px rgba(74,222,128,.5);}.ca-scen-batteri b{color:#b9ffd5;text-shadow:0 0 14px rgba(74,222,128,.75);}.ca-scen-batteri.ca-scen-bast b{color:#fcd34d;text-shadow:0 0 14px rgba(252,211,77,.6);}',
    '.ca-scen-rad .ca-sf{flex:0 0 100%;display:block;width:100%!important;max-width:none;height:auto!important;margin:2px 0 0;overflow:visible;}.ca-scen-val{min-height:44px;display:grid;place-items:center;box-sizing:border-box;}',
    // Räckvidd, bagage och effekt i små rutor: figuren bredvid talet där det får plats, annars låg under det
    '.ca-scen-fakta{gap:6px;}.ca-scen-rad.ca-scen-bred,.ca-scen-rad.ca-scen-halv{align-content:start;padding:6px 9px;row-gap:1px;}.ca-scen-rad.ca-scen-bred .ca-sf,.ca-scen-rad.ca-scen-halv .ca-sf{flex:0 0 auto;width:auto!important;max-width:100%;height:20px!important;margin:3px 0 1px;}.ca-scen-rad.ca-scen-bred .ca-sf{height:15px!important;}@container (min-width:155px){.ca-scen-rad.ca-scen-bred{display:grid;grid-template-columns:auto minmax(0,1fr);}.ca-scen-bred>span{grid-column:1/-1;}.ca-scen-bred b{grid-column:1;}.ca-scen-rad.ca-scen-bred .ca-sf{grid-column:2;grid-row:2;align-self:center;justify-self:end;margin:0;}}@container (min-width:155px) and (max-width:185px){.ca-scen-rad.ca-scen-halv{display:grid;grid-template-columns:auto minmax(0,1fr);}.ca-scen-halv>span,.ca-scen-halv b{grid-column:1;}.ca-scen-rad.ca-scen-halv .ca-sf{grid-column:2;grid-row:1/3;align-self:center;justify-self:end;height:26px!important;margin:0;}}',
    // Det som läses vid behov ligger bakom ett tryck.
    '.ca-roster summary{display:flex;align-items:center;gap:9px;min-height:48px;box-sizing:border-box;padding:8px 15px;font-size:.9rem;font-weight:700;color:#ddd6fe;cursor:pointer;list-style:none;border-radius:13px;}.ca-roster summary::-webkit-details-marker{display:none;}.ca-roster summary::after{content:"";width:8px;height:8px;margin:-4px 4px 0 auto;border:solid #c4b5fd;border-width:0 2.500px 2.500px 0;transform:rotate(45deg);transition:transform .2s;}.ca-roster[open] summary::after{transform:translateY(4px) rotate(225deg);}.ca-roster summary:focus-visible{outline:3px solid #fff;outline-offset:-3px;}',
    '.ca-roster{margin-top:12px!important;}.ca-roster summary{background:rgba(255,255,255,.07);}.ca-roster[open] summary{margin-bottom:12px;}.ca-citat-rad>.ca-citat:only-child{grid-column:1/-1;}',
    // En ensam uppgift i en ruta: rubriken säger redan vad det är, så värdet får stå stort.
    '.ca-spec-del dl>div:only-child{display:block;text-align:center;}.ca-spec-del dl>div:only-child dd{font-size:1.12rem;font-weight:800;}.ca-spec-del:not([data-del=Bagageutrymme]) dl>div:only-child dt{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);}.ca-spec-bred dl{grid-template-columns:repeat(auto-fit,minmax(84px,1fr));}',
    '.ca-spec-del .ca-lf-ruta{background:radial-gradient(closest-side,color-mix(in srgb,var(--b) 30%,transparent),transparent);}',
    '@media(max-width:799px){.ca-kort-spalter .ca-ncap{order:3;}}@media(max-width:520px){.ca-scen-rad.ca-scen-halv{padding:8px;}.ca-scen-halv b{font-size:.86rem;}#ca-cards .ca-spec-del dl>div:only-child dd{font-size:1rem;}}',
    '@media(prefers-reduced-motion:no-preference){.ca-scenkort[aria-selected="true"] .ca-pris-spann u{animation:ca-scen-streck .8s cubic-bezier(.22,1,.36,1) backwards;}.ca-scenkort[aria-selected="true"] .ca-sf-bil{animation:ca-sf-in 1.3s cubic-bezier(.22,1,.36,1) backwards;}.ca-scenkort[aria-selected="true"] .ca-sf-visare{transform-origin:60px 37px;animation:ca-sf-visa 1.2s cubic-bezier(.3,1.4,.5,1) backwards;}@keyframes ca-sf-in{from{transform:translateX(var(--fran))}}@keyframes ca-sf-visa{from{transform:rotate(var(--fran))}}}',
    // Bara den valda bilens figurer rör sig hela tiden.
    '.ca-scenkort[aria-selected="false"] .ca-sf *{animation:none!important;}'
  ].join('');
  (document.body || document.documentElement).appendChild(s);
})();

/** Ägandekostnaden för en bil med samma kalkyl som detaljkortet och jämförelsetabellen. */
function caScenTco(r) {
  return caIsLeasing
    ? caTcoLeasingCalc(r, caCurrentKm, parseInt(document.getElementById('ca-budget-slider').value) || 0)
    : caTcoCalc(r, caCurrentKm);
}

/**
 * De siffror som skiljer bilarna åt, per bil: [{etikett, varde, bast}].
 *
 * Bara det som faktiskt finns visas - en bil utan uppgift får ingen rad. "Bäst" kommer ur
 * caCmpVinnare, så scenen och jämförelsetabellen kan aldrig utse olika vinnare. Laddhybridens
 * literförbrukning är med flit inte med: den gäller bara när batteriet är fullt och hade slagit
 * varje bensinbil.
 */
function caScenMatt() {
  function elbil(r) { return r.evSpec && r.evSpec.carType !== 'PHEV' ? caVerkligKm(r.evSpec) : 0; }
  function liter(r) { return !r.evSpec && r.fuelSpec ? r.fuelSpec.consumptionLiterPerMil || 0 : 0; }
  return [
    { etikett: 'Totalkostnad', enhet: 'kr/mån', rikt: 'lag', tal: function(r) { var t = caScenTco(r); return t ? t.perMonth : 0; },
      text: function(n) { return n.toLocaleString('sv-SE') + ' kr/mån'; } },
    { etikett: 'Verklig räckvidd', enhet: 'mil', rikt: 'hog', tal: elbil, text: function(n) { return caMil(n) + ' mil'; } },
    { etikett: 'Räckvidd el', enhet: 'mil i verkligheten', rikt: 'hog',
      tal: function(r) { return r.evSpec && r.evSpec.carType === 'PHEV' ? caVerkligKm(r.evSpec) : 0; },
      text: function(n) { return caMil(n) + ' mil'; } },
    { etikett: 'Förbrukning', enhet: 'l/mil', rikt: 'lag', tal: liter,
      text: function(n) { return (n / 10).toFixed(2).replace('.', ',') + ' l/mil'; } },
    { etikett: 'Bagage', enhet: 'liter', rikt: 'hog', tal: function(r) { return r.cargoSpec ? r.cargoSpec.cargoLiters || 0 : 0; },
      text: function(n) { return n + ' liter'; } },
    { etikett: 'Effekt', enhet: 'hk', rikt: 'hog',
      tal: function(r) { var f = caIceSpec(r); return r.horsepower || (f && f.horsepower) || 0; },
      text: function(n) { return n + ' hk'; } }
  ];
}

function caScenFakta(recs) {
  var ut = recs.map(function() { return []; });
  // Kostnaden står på bilkortet. Här säger batteriets storlek mer om elbilen.
  [{ etikett: 'Batteri', rikt: 'hog', tal: function(r) { return r.evSpec && r.evSpec.carType !== 'PHEV' ? r.evSpec.batteryKwh || 0 : 0; },
    text: function(n) { return String(n).replace('.', ',') + ' kWh'; } }].concat(caScenMatt().filter(function(m) { return m.etikett !== 'Totalkostnad'; })).forEach(function(m) {
    var vinnare = caCmpVinnare(recs, m.tal, m.rikt);
    recs.forEach(function(r, i) {
      var n = m.tal(r);
      if (n > 0) ut[i].push({ etikett: m.etikett, tal: n, varde: m.text(n), bast: i === vinnare });
    });
  });
  return ut;
}

/**
 * Figuren till ett tal på bilscenens kort. Skalan är fast, så samma längd betyder samma sak på alla bilar:
 * en battericell är 10 kWh av 120, vägen 80 mil (15 på el för laddhybrider), en väska 100 liter, mätaren 400 hk
 * och en droppe 0,1 liter per mil.
 */
function caScenFigur(etikett, tal) {
  var id = 'ca-sf-' + (caScenFigur.nr = (caScenFigur.nr || 0) + 1), ut = '', k, del;
  function svg(b, h, inre) { return '<svg class="ca-lf ca-sf" viewBox="0 0 ' + b + ' ' + h + '" aria-hidden="true" focusable="false">' + inre + '</svg>'; }
  // Så stor del av figur k som är tänd
  function tand(k, antal) { return Math.max(0, Math.min(1, antal - k)); }
  if (etikett === 'Batteri') {
    var celler = Math.min(12, tal / 10), slut = 11 + celler * 17.4;
    ut = '<defs><radialGradient id="' + id + '"><stop offset="0" stop-color="#4ade80"/><stop offset=".55" stop-color="#22c55e" stop-opacity=".35"/><stop offset="1" stop-color="#22c55e" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse class="ca-lf-sken" cx="' + (slut / 2 + 6).toFixed(1) + '" cy="35" rx="' + (slut / 2 + 22).toFixed(1) + '" ry="44" fill="url(#' + id + ')"/>' +
      '<path d="M224 25h6q4 0 4 4v13q0 4-4 4h-6z" fill="#3c9a6b"/><rect x="5" y="15" width="220" height="48" rx="11" fill="#0c3b25"/><rect x="5" y="9" width="220" height="48" rx="11" fill="#0d0826" stroke="#6ee7a8" stroke-width="2.500"/>';
    for (k = 0; k < 12; k++) {
      var x = 11 + k * 17.4; del = tand(k, celler);
      ut += '<rect x="' + x.toFixed(1) + '" y="15" width="15" height="36" rx="3" fill="#2a2058"/>';
      if (del > .02) ut += '<g class="ca-lf-cell" style="--c:' + (k / 12).toFixed(2) + '"><rect x="' + x.toFixed(1) + '" y="15" width="' + (15 * del).toFixed(1) + '" height="36" rx="3" fill="hsl(' + Math.round(14 + k * 12.5) + ' 88% 56%)"/><rect x="' + x.toFixed(1) + '" y="17" width="' + (15 * del).toFixed(1) + '" height="8" rx="2.500" fill="#fff" opacity=".4"/></g>';
    }
    var mitt = 11 + celler * 8.7;
    return svg(240, 70, ut + '<g transform="translate(' + mitt.toFixed(1) + ' 33)"><path class="ca-lf-blixt" d="M4-31L-14 5H-2L-7 32 14-6H2z"/></g>');
  }
  if (etikett === 'Verklig räckvidd' || etikett === 'Räckvidd el') {
    var till = 34 + Math.min(1, tal / (etikett === 'Räckvidd el' ? 150 : 800)) * 196;
    return svg(240, 34, '<path d="M4 22l7-8h222l3 8z" fill="#2a2058"/><path d="M4 22h232v5H4z" fill="#161040"/><path d="M4 22l7-8h' + (till - 14).toFixed(1) + 'l-3 8z" fill="#38bdf8"/><path d="M4 22h' + (till - 4).toFixed(1) + 'v5H4z" fill="#1c6f9e"/>' +
      '<path class="ca-lf-streck" d="M14 18H' + till.toFixed(1) + '"/><g transform="translate(' + (till - 32).toFixed(1) + ' 0)"><g class="ca-sf-bil" style="--fran:' + (32 - till).toFixed(0) + 'px"><path d="M30 14l22-4v12z" fill="#ffe9a8" opacity=".45"/>' +
      '<path d="M0 19v-6q0-3 4-3.500l4-.5 5-5q2-2 4-2h5q3 0 4 2l4 5 2 1q2 1 2 4v5z" fill="#f472b6"/><path d="M10 9l4-4h3v4zM19 5h3q2 0 2 1l2 3h-7z" fill="#1d1444"/><circle cx="8" cy="19" r="4" fill="#120c30" stroke="#cfc6f7" stroke-width="1.500"/><circle cx="26" cy="19" r="4" fill="#120c30" stroke="#cfc6f7" stroke-width="1.500"/></g></g>');
  }
  if (etikett === 'Bagage') {
    for (k = 0; k < 8; k++) {
      var vx = 2 + k * 14.6; del = tand(k, tal / 100);
      ut += '<path d="M' + (vx + 3.5).toFixed(1) + ' 14v-5h5v5" fill="none" stroke="' + (del ? '#ffe3c7' : '#5a4c9c') + '" stroke-width="1.800"/><rect x="' + vx.toFixed(1) + '" y="13" width="12.500" height="21" rx="3" fill="#33286b"/>' +
        (del ? '<g class="ca-lf-vaska" style="--c:' + k + '"><rect x="' + vx.toFixed(1) + '" y="13" width="' + (12.5 * del).toFixed(1) + '" height="21" rx="3" fill="#fb923c"/><path d="M' + vx.toFixed(1) + ' 20h' + (12.5 * del).toFixed(1) + '" stroke="#ffd3a6" stroke-width="2"/></g>' : '');
    }
    return svg(120, 40, ut);
  }
  if (etikett === 'Effekt') {
    var grad = Math.min(1, tal / 400) * 180;
    for (k = 0; k < 14; k++) {
      var v = (k + .5) * 180 / 14, pa = v <= grad;
      ut += '<path d="M24 37h10" transform="rotate(' + v.toFixed(1) + ' 60 37)" stroke="' + (pa ? 'hsl(' + Math.round(150 - k * 11) + ' 88% 60%)' : '#40347a') + '" stroke-width="5.500"' + (pa ? ' class="ca-lf-tand" style="--c:' + k + '"' : '') + '/>';
    }
    return svg(120, 40, ut + '<g transform="rotate(' + grad.toFixed(1) + ' 60 37)"><path class="ca-sf-visare" style="--fran:-' + grad.toFixed(1) + 'deg" d="M36 37l24-3v6z" fill="#fff"/></g><circle cx="60" cy="37" r="5" fill="#2a2058" stroke="#ffd0d8" stroke-width="2"/>');
  }
  if (etikett === 'Förbrukning') {
    ut = '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="#f97316"/></linearGradient></defs>';
    for (k = 0; k < 10; k++) {
      var form = 'M0-22C7-11 10-5 10 1A10 10 0 0 1-10 1C-10-5-7-11 0-22z'; del = tand(k, tal);
      ut += '<g transform="translate(' + (13 + k * 23.8).toFixed(1) + ' 41)"><path d="' + form + '" fill="#2a2058" stroke="#5a4c9c" stroke-width="1.500"/>' +
        (del > .02 ? '<clipPath id="' + id + '-' + k + '"><rect x="-11" y="' + (11 - 33 * del).toFixed(1) + '" width="22" height="34"/></clipPath><g class="ca-lf-cell" style="--c:' + (k / 10).toFixed(2) + '" clip-path="url(#' + id + '-' + k + ')"><path d="' + form + '" fill="url(#' + id + ')"/><ellipse cx="-4" cy="1" rx="2" ry="4" fill="#fff" opacity=".5"/></g>' : '') + '</g>';
    }
    return svg(240, 70, ut);
  }
  return '';
}

/** Priset i en text: { text, not, fran, till }. "148 800 – 339 900 kr (50+ annonser)" får antalet i en egen not. */
function caPrisSpann(text) {
  var m = String(text || '').match(/^(.*?)\s*\(([^)]*)\)\s*$/), huvud = m ? m[1] : String(text || '');
  var tal = (huvud.match(/\d[\d\s\u00a0\u202f]*/g) || []).map(function(t) { return +t.replace(/\D/g, ''); }).filter(function(n) { return n >= 500; });
  return { text: huvud, not: m ? m[2] : '', fran: tal[0] || 0, till: tal[1] > tal[0] ? tal[1] : tal[0] || 0 };
}

/** Prisets spann på samma skala för alla förslag, med ett mynt där det börjar. */
function caPrisHtml(p, max, not) {
  var a = p.fran / max * 100, b = p.till / max * 100;
  return '<b>' + caEsc(p.text) + '</b>' + (not ? '<small>' + caEsc(not) + '</small>' : '') +
    (max > 0 && p.fran > 0 ? '<i class="ca-pris-spann" aria-hidden="true" style="--a:' + Math.min(94, a).toFixed(1) + '%;--b:' + Math.max(b - a, 1).toFixed(1) + '%"><u></u><s>kr</s></i>' : '');
}

function caScenRader(fakta) {
  return fakta.map(function(f, nr) {
    return '<span class="ca-scen-rad ca-scen-' + ({ 'Batteri': 'stor ca-scen-batteri', 'Förbrukning': 'stor', 'Bagage': 'halv', 'Effekt': 'halv' }[f.etikett] || 'bred') + (f.bast ? ' ca-scen-bast" title="Bäst av bilarna' : '') + '" style="--i:' + nr + '"><span>' + f.etikett + '</span><b>' + f.varde + '</b>' + caScenFigur(f.etikett, f.tal) + '</span>';
  }).join('');
}

/**
 * Bilkortets rutor. Talen som redan står på bilscenens kort upprepas inte: { delar, typ }, där typ är
 * batteritypen när batteriets ruta har fallit bort.
 */
function caKortDelar(r, fakta) {
  var visat = {}, typ = '', dom = '';
  (fakta || []).forEach(function(f) { visat[{ 'Batteri': 'Storlek', 'Räckvidd el': 'Verklig räckvidd', 'Förbrukning': 'Per mil' }[f.etikett] || f.etikett] = true; });
  var delar = caSpecSektioner(r).map(function(d) {
    if (d.rubrik === 'Batteri' && visat.Storlek) { typ = (d.rader.filter(function(x) { return x.etikett === 'Typ'; })[0] || {}).varde || ''; return null; }
    // Ett ord utan tal räcker under "Passar den dig?"
    if (d.rubrik === 'Prisvärdhet' && fakta && fakta.length) { dom = d.rader[0].varde; return null; }
    d.rader = d.rader.filter(function(x) { return !visat[x.etikett]; });
    return d.rader.length ? d : null;
  }).filter(Boolean);
  return { delar: delar, typ: typ, dom: dom };
}

function caScenHtml(recs) {
  var fakta = caScenFakta(recs);
  function pristext(r) { return r.blocketPrice || (caIsLeasing && !caParseLeaseMonthly(r.price) ? 'Ingen leasing hittad' : r.price); }
  var priser = recs.map(function(r) { return caPrisSpann(pristext(r)); }), dyrast = Math.max.apply(null, priser.map(function(p) { return p.till; }));
  return '<div class="ca-scen' + (recs.length > 5 ? ' ca-scen-manga' : '') + '" style="--ca-antal:' + recs.length + '">' +
    '<div class="ca-scen-spar" role="tablist" aria-label="Dina bilförslag">' +
    recs.map(function(r, i) {
      var not = r.blocketPrice ? (priser[i].not ? priser[i].not + ' på Blocket' : 'på Blocket') : priser[i].not;
      return '<button type="button" class="ca-scenkort ca-scenkort-' + (i % 5 + 1) + '" role="tab" id="ca-scenkort-' + i + '"' +
          ' aria-controls="ca-kort-' + i + '" aria-selected="' + (i === 0) + '" tabindex="' + (i === 0 ? 0 : -1) + '">' +
        '<span class="ca-scen-skal">' +
          '<span class="ca-scen-bild">' +
            '<span class="ca-scen-tom" aria-hidden="true">' + (caEmblemHtml(r.title) || caEsc(String(r.title || '?').charAt(0))) + '</span>' +
            // caFetchOneImage visar och döljer omslaget med display, precis som på korten förut.
            '<span class="ca-scen-foto" id="ca-img-wrap-' + i + '" style="display:none"><img id="ca-img-' + i + '" alt=""></span>' +
            '<span class="ca-scen-nr">Bil ' + (i + 1) + '</span>' +
          '</span>' +
          '<span class="ca-scen-info">' +
            '<span class="ca-scen-namn">' + caEsc(r.title) + '</span>' +
            '<span class="ca-scen-pris">' + caPrisHtml(priser[i], dyrast, not) + '</span>' +
            '<span class="ca-scen-fakta">' + caScenRader(fakta[i]) + '</span>' +
            '<span class="ca-scen-val"></span>' +
          '</span>' +
        '</span></button>';
    }).join('') + '</div></div>';
}

/**
 * Kopplar scenen: klick, piltangenter och svep väljer bil, och bara den valda bilens kort visas.
 *
 * Lutningen räknas på avståndet till det valda kortet (bred skärm) eller till mitten av
 * svepytan (smal skärm), så korten vänder sig alltid in mot bilen man tittar på.
 */
function caKopplaScen(container, forst) {
  var scen = container.querySelector('.ca-scen');
  if (!scen) return;
  var spar = scen.querySelector('.ca-scen-spar');
  var flikar = Array.prototype.slice.call(scen.querySelectorAll('.ca-scenkort'));
  var skal = flikar.map(function(f) { return f.querySelector('.ca-scen-skal'); });
  var toner = ['#a78bfa', '#38bdf8', '#34d399', '#fb7185', '#fbbf24'];
  var lugnt = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var vald = 0, peka = -1, lutX = 0, lutY = 0, ram = 0, svepslut = 0;

  function rullbar() { return spar.scrollWidth > spar.clientWidth + 2; }
  // Bara mobilens svep fäster kort i mitten. På datorn rullar raden fritt när det är fler än fem bilar.
  function svepbar() { return rullbar() && getComputedStyle(spar).scrollSnapType !== 'none'; }
  function luta() {
    ram = 0;
    if (lugnt) return;
    var svep = svepbar(), mitt = spar.scrollLeft + spar.clientWidth / 2;
    // Läs alla mått innan något skrivs.
    var lagen = flikar.map(function(f, i) {
      return svep ? (f.offsetLeft + f.offsetWidth / 2 - mitt) / (f.offsetWidth + 6) : i - vald;
    });
    lagen.forEach(function(lage, i) {
      var langt = Math.min(Math.abs(lage), 1.6);
      var ry = Math.max(-1.6, Math.min(1.6, lage)) * (svep ? -24 : -15);
      var rx = 0;
      if (i === peka) { ry = ry * 0.4 + lutX * 7; rx = -lutY * 5; }
      skal[i].style.transform = 'translateZ(' + (langt < 0.5 && !svep ? 38 : (svep ? -40 : -70) * langt).toFixed(0) + 'px) rotateX(' +
        rx.toFixed(1) + 'deg) rotateY(' + ry.toFixed(1) + 'deg)';
    });
  }
  function bestall() { if (!ram) ram = requestAnimationFrame(luta); }

  function valj(i, rulla) {
    vald = i;
    flikar.forEach(function(f, n) {
      f.setAttribute('aria-selected', String(n === i));
      f.tabIndex = n === i ? 0 : -1;
      f.querySelector('.ca-scen-val').textContent = n === i ? 'Mer om bilen ↓' : 'Välj bilen';
      var kort = document.getElementById('ca-kort-' + n);
      if (kort) kort.classList.toggle('ca-kort-dold', n !== i);
    });
    scen.style.setProperty('--ca-ton', toner[i % toner.length]);
    forvalj(i);
    if (rulla && rullbar()) {
      var f = flikar[i];
      spar.scrollTo({ left: f.offsetLeft + f.offsetWidth / 2 - spar.clientWidth / 2, behavior: lugnt || rulla === 'genast' ? 'auto' : 'smooth' });
    }
    bestall();
  }

  // Räkna om jämförelserna först när man stannat på en bil, inte för varje kort man sveper förbi
  var jamforTid = 0;
  function forvalj(i) {
    clearTimeout(jamforTid);
    jamforTid = setTimeout(function() {
      var r = (caKortRecs || [])[i];
      if (!r || !scen.isConnected) return;
      caForvaldJamforelse(r.title);
      if (caKortRecs.length > 3) caRitaJamforval(caKortRecs, i);
    }, 350);
  }

  flikar.forEach(function(f, i) {
    f.addEventListener('click', function() { valj(i, true); });
    f.addEventListener('keydown', function(e) {
      var n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: flikar.length - 1 }[e.key];
      if (n === undefined) return;
      e.preventDefault();
      n = (n + flikar.length) % flikar.length;
      valj(n, true);
      flikar[n].focus({ preventScroll: true });
    });
    f.addEventListener('pointermove', function(e) {
      if (e.pointerType === 'touch' || lugnt) return;
      var b = f.getBoundingClientRect();
      peka = i;
      lutX = (e.clientX - b.left) / b.width * 2 - 1;
      lutY = (e.clientY - b.top) / b.height * 2 - 1;
      bestall();
    });
    f.addEventListener('pointerleave', function() { if (peka === i) { peka = -1; bestall(); } });
    // Panoramabilder visas hela i stället för att beskäras till en dörr.
    var img = f.querySelector('.ca-scen-foto img');
    img.addEventListener('load', function() {
      img.classList.toggle('ca-scen-bred', img.naturalWidth > img.naturalHeight * 2);
    });
  });
  spar.addEventListener('scroll', function() {
    bestall();
    // Bilen i mitten blir vald först när svepet stannat, annars byts detaljkortet under fingret.
    clearTimeout(svepslut);
    svepslut = setTimeout(function() {
      if (!svepbar()) return;
      var mitt = spar.scrollLeft + spar.clientWidth / 2, narmast = 0, minst = Infinity;
      flikar.forEach(function(f, i) {
        var d = Math.abs(f.offsetLeft + f.offsetWidth / 2 - mitt);
        if (d < minst) { minst = d; narmast = i; }
      });
      if (narmast !== vald) valj(narmast, false);
    }, 120);
  }, { passive: true });
  if (window.ResizeObserver) new ResizeObserver(bestall).observe(spar);
  caIkonVila(flikar);

  // Entrén: korten svänger in från djupet, ett i taget.
  if (!lugnt) {
    skal.forEach(function(k, i) {
      k.style.transition = 'none';
      k.style.opacity = '0';
      k.style.transform = 'translateZ(-420px) rotateY(' + (i === 0 ? 50 : -50) + 'deg)';
      void k.offsetWidth;
      k.style.transition = 'transform .8s cubic-bezier(.22,1,.36,1) ' + i * 90 + 'ms,opacity .4s ' + i * 90 + 'ms';
      k.style.opacity = '';
    });
    setTimeout(function() { skal.forEach(function(k) { k.style.transition = ''; }); }, 1100);
  }
  valj(forst || 0, forst ? 'genast' : false);
}

var CA_PROV_LACK = ['#a894ff', '#2f9df2', '#1fd08a', '#f0647c', '#f2b01e'];
/** Stor bokstav först: AI:ns meningar börjar ofta med liten. */
function caStor(s) { s = String(s || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }

function caStillaRorelse() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

/** Rubriken på en textplatta: samma ikon och storlek som i bilens sifferrutor. */
function caPlattRubrik(ikon, text) {
  return '<h4 class="ca-platt-rub">' + caSpecIkon(ikon) + text + '</h4>';
}

/** Länken till Elbilsladdning med samma bil och körsträcka. Batteri och räckvidd pekar ut rätt version av modellen. */
function caElappLank(r) {
  return 'https://elitrobban.se/elbilsladdning/?bil=' + encodeURIComponent(r.title.replace(/\s*\(\d{4}\)\s*$/, '')) +
    (r.evSpec.batteryKwh > 0 ? '&kwh=' + r.evSpec.batteryKwh : '') + (r.evSpec.wltpKm > 0 ? '&km=' + r.evSpec.wltpKm : '') + '&mil=' + Math.round(caCurrentKm / 10);
}

/**
 * Länken till Bränslekostnad: bilen på kortet per år, mot en bil av andra sorten (2026-12-30). Elbilen ställs mot
 * samma Skoda Kamiq som i elbilsappen, bensin- och dieselbilen mot en MG5 Long Range. En laddhybrid går på båda, så den får ingen.
 * consumptionLiterPerMil är trots namnet liter per 100 km; kalkylatorn räknar i liter per mil.
 */
function caBilresaLank(r) {
  var namn = r.title.replace(/\s*\(\d{4}\)\s*$/, ''), p = new URLSearchParams();
  p.set('ar', String(Math.max(50, Math.round(caCurrentKm / 10))));
  if (r.evSpec) {
    if (r.evSpec.carType === 'PHEV' || !(r.evSpec.batteryKwh > 0 && r.evSpec.wltpKm > 0)) return '';
    p.set('mode', 'bensin');
    p.set('bil', 'Skoda Kamiq 1.0 TSI 110 hk DSG');
    p.set('mot', namn);
    p.set('motkwh', (r.evSpec.batteryKwh / (r.evSpec.wltpKm * 0.085)).toFixed(2));   // 85 % av WLTP, som i elbilsappen
  } else {
    var f = r.fuelSpec;
    if (!f || !(f.consumptionLiterPerMil > 0) || /etanol|e85|gas/i.test(f.fuel || '')) return '';
    p.set('mode', caIsDiesel(f) ? 'diesel' : 'bensin');
    p.set('bil', namn);
    p.set('cons', (f.consumptionLiterPerMil / 10).toFixed(2));
    p.set('mot', 'MG5 Long Range');
    p.set('motkwh', '1.68');
  }
  return 'https://elitrobban.se/branslekostnad-berakning/#bc=' + p.toString();
}

/** Bannern under kostnadsrutan, i samma form som den till elbilsappen. */
function caBilresaBanner(r) {
  var lank = caBilresaLank(r);
  if (!lank) return '';
  var bil = function(x, y, farg) {
    return '<g transform="translate(' + x + ' ' + y + ')" color="' + farg + '"><path d="M4 23v-6q1-4 8-5l9-8q2-2 5-2h13q4 0 7 3l7 7q8 1 8 6v5z" fill="currentColor"/><path d="M19 12l6-6q1-1 3-1h3v7zM34 5h5q2 0 4 2l5 5H34z" fill="#1c1235"/><circle cx="17" cy="23" r="5.5" fill="#1c1235" stroke="#f1f5f9" stroke-width="2"/><circle cx="48" cy="23" r="5.5" fill="#1c1235" stroke="#f1f5f9" stroke-width="2"/></g>';
  };
  return '<a class="ca-elapp ca-bilresa" href="' + caEsc(lank) + '" target="_blank" rel="noopener" data-klar="1">' +
    '<span class="ca-elapp-text"><small>' + caValIkon('bensin') + 'Bränslekostnad</small><b>' + (r.evSpec ? 'Vad sparar du per år mot bensin?' : 'Vad skulle du spara med en elbil?') + '</b>' +
      '<span>' + caEsc(r.title.replace(/\s*\(\d{4}\)\s*$/, '')) + ' mot ' + (r.evSpec ? 'Skoda Kamiq' : 'MG5 Long Range') + ', med din körsträcka</span><em>Räkna per år<i aria-hidden="true">&#x2197;</i></em></span>' +
    '<span class="ca-elapp-scen" aria-hidden="true"><svg viewBox="0 0 150 96" focusable="false"><path d="M4 45h142M4 86h142" stroke="#fff" stroke-opacity=".28" stroke-width="2" stroke-linecap="round" stroke-dasharray="9 7"/>' +
      bil(58, 14, '#4ade80') + bil(16, 55, '#fb923c') + '</svg></span></a>';
}

/** Bannern högst upp på elbilens kort. Elbilsladdning har bara rena elbilar, så en laddhybrid får ingen. */
function caElappBanner(r, i) {
  if (!r.evSpec || r.evSpec.carType === 'PHEV') return '';
  var namn = r.title.replace(/\s*\(\d{4}\)\s*$/, '');
  return '<a class="ca-elapp" href="' + caEsc(caElappLank(r)) + '" target="_blank" rel="noopener" data-idx="' + i + '">' +
    '<span class="ca-elapp-text"><small>' + caValIkon('el') + 'Elbilsladdning</small><b>Allt om ' + caEsc(namn) + '</b>' +
      '<span>Räckvidd i olika väder, laddkostnad och priser</span><em>Öppna i elbilsappen<i aria-hidden="true">&#x2197;</i></em></span>' +
    '<span class="ca-elapp-scen" aria-hidden="true"><svg viewBox="0 0 150 96" focusable="false"><ellipse cx="72" cy="80" rx="70" ry="14" fill="#063d3a"/><ellipse cx="72" cy="76" rx="70" ry="14" fill="#0f766e"/><ellipse cx="72" cy="76" rx="58" ry="10" fill="none" stroke="#5eead4" stroke-width="1.5" opacity=".6"/>' +
      '<path d="M122 20l6-5v52l-6 5z" fill="#94a3b8"/><rect x="102" y="20" width="20" height="52" rx="3" fill="#f1f5f9"/><path d="M102 20l6-5h20l-6 5z" fill="#fff"/><rect x="105" y="25" width="14" height="14" rx="2" fill="#0d0826"/><path class="ca-elapp-blixt" d="M113 26.500l-5 6.500h3.500l-1 5 5-6.500H112z" fill="#4ade80"/>' +
      '<path d="M104 52c-10 2-8 16-20 12" fill="none" stroke="#0d0826" stroke-width="3" stroke-linecap="round"/><path class="ca-elapp-strom" d="M104 52c-10 2-8 16-20 12" fill="none" stroke="#4ade80" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="3 7"/></svg></span></a>';
}

/** Bilen själv på bannerns platta, när 3D-scenen kommit i gång. */
function caVisaElappBilar() {
  if (!window.caDrom3d || !window.caDrom3d.klar) return;
  document.querySelectorAll('.ca-elapp:not([data-klar])').forEach(function(a) {
    var r = caKortRecs && caKortRecs[+a.dataset.idx];
    if (!r) return;
    a.dataset.klar = '1';
    var namn = r.title.replace(/\s*\(\d{4}\)\s*$/, '');
    window.caDrom3d.forbered(namn, function() {
      var bild = window.caDrom3d.bild(namn, 'elbil', CA_PROV_LACK[+a.dataset.idx % 5], .72, 420);
      if (bild) a.querySelector('.ca-elapp-scen').insertAdjacentHTML('beforeend', '<img src="' + bild + '" alt="">');
    });
  });
}
document.addEventListener('ca-3d-klar', caVisaElappBilar);

// Tryck på en del av kostnadsringen eller dess etikett: beloppet visas och resten av ringen tonas ned.
document.addEventListener('click', function(e) {
  var mal = e.target.closest && e.target.closest('.ca-tco [data-n]'), ruta = mal && mal.closest('.ca-tco');
  if (!ruta) return;
  var n = ruta.dataset.vald === mal.dataset.n ? '' : mal.dataset.n, rad = ruta.querySelector('.ca-tco-rad');
  if (n) ruta.dataset.vald = n; else delete ruta.dataset.vald;
  rad.textContent = rad.dataset.fore;
  ruta.querySelectorAll('[data-n]').forEach(function(d) {
    var pa = d.dataset.n === n;
    d.classList.toggle('ca-tco-dov', !!n && !pa);
    if (d.tagName !== 'BUTTON') return;
    d.setAttribute('aria-pressed', String(pa));
    if (pa) rad.textContent = d.dataset.kr;
  });
});

/**
 * Euro NCAP-raden ("★★★★☆ · 91% vuxna · 85% barn · Euro NCAP 2020") som stjärnor och staplar.
 * En text utan stjärnor visas som den är.
 */
function caSakerhetHtml(rating) {
  var delar = String(rating).split(' · '), stjarnor = (delar[0].match(/[★☆]+/) || [''])[0];
  if (!stjarnor) return '<div class="ca-platta ca-ncap">' + caPlattRubrik('Säkerhet', 'Krocktest') + '<div class="ca-fit">' + caEsc(rating) + '</div></div>';
  var antal = (stjarnor.match(/★/g) || []).length, svg = '', staplar = '', ovrigt = [];
  for (var k = 0; k < 5; k++) {
    svg += '<path class="ca-ncap-st' + (k < antal ? ' ca-ncap-pa' : '') + '" style="--c:' + k + '" transform="translate(' + k * 26 + ' 0)" d="M12 1.800l3.100 6.500 7.100.9-5.200 4.900 1.300 7.100L12 17.700l-6.300 3.500L7 14.100 1.800 9.200l7.100-.9z"/>';
  }
  delar.slice(1).forEach(function(d) {
    var m = d.match(/^(\d{1,3})% (.+)$/);
    if (!m) { ovrigt.push(d); return; }
    var namn = m[2].charAt(0).toUpperCase() + m[2].slice(1), n = Math.min(100, +m[1]);
    staplar += '<div class="ca-ncap-rad"><span>' + caEsc(namn) + '</span><i><u style="width:' + n + '%"></u></i><b>' + m[1] + ' %</b></div>';
  });
  return '<div class="ca-platta ca-ncap">' + caPlattRubrik('Säkerhet', 'Krocktest') +
    '<div class="ca-ncap-topp"><svg viewBox="0 0 128 23" aria-hidden="true" focusable="false">' + svg + '</svg><b>' + antal + ' av 5</b><small>' + caEsc(ovrigt.join(' · ') || 'Euro NCAP') + '</small></div>' +
    staplar + '</div>';
}

/** @param vald bilen som ska vara vald från början, annars den första */
function caRenderCards(recommendations, vald) {
  var omgang = document.getElementById('ca-omgang');
  if (omgang) omgang.remove();
  recommendations.forEach(caRecIMil);
  caKortRecs = recommendations;
  caLasKm();
  recommendations.forEach(function(r) { caSattLaddning(r.evSpec, caCurrentKm); });
  caRestoreResults();
  var container = document.getElementById('ca-cards');
  container.classList.add('fading');
  caRenderPhevTaxNotice();
  caRenderBudgetNotice();
  caRenderNarrowNotice();
  setTimeout(function() {
    container.classList.remove('fading');
    // Ett ensamt förslag har inget att stå bredvid: då visas kortet som det är, med fotot i kortet.
    var harScen = recommendations.length > 1;
    container.classList.toggle('ca-har-scen', harScen);
    var fakta = caScenFakta(recommendations);
    container.innerHTML = !recommendations.length ? '<div class="ca-card"><div class="ca-raw">Ingen bil klarade alla krav. Höj budgeten eller ändra årsmodell, bagage eller drivmedel och sök igen.</div></div>' : (harScen ? caScenHtml(recommendations) : '') + recommendations.map(function(r, i) {
      var prosHtml = (r.pros || []).map(caUtanTal).filter(function(p) { return !caOnodig(p); }).map(function(p) { return '<li>' + caEsc(caStor(p)) + '</li>'; }).join('');
      // Leasing: verkliga privatleasingannonser (blocketPrice är kr/mån här), annars AI:ns
      // kr/mån. Saknas båda sägs det rakt ut — förr räknades listpris/85 fram i stället.
      // Köp: Blocket-priset är sanningen när det finns; AI-priset bara som fallback.
      var priceRow;
      if (caIsLeasing) {
        priceRow = '<div class="ca-price"><span style="font-size:.74rem;font-weight:600;color:#cfc6f7;margin-right:7px">Leasing</span>' +
          (r.blocketPrice ? caEsc(r.blocketPrice)
            : caParseLeaseMonthly(r.price) ? caEsc(r.price)
            : '<span style="color:rgba(255,255,255,.45)">ingen leasing hittad</span>') + '</div>';
      } else if (r.blocketPrice) {
        priceRow = '<div class="ca-price"><span style="font-size:.74rem;font-weight:600;color:#cfc6f7;margin-right:7px">Pris på Blocket</span>' + caEsc(r.blocketPrice) + '</div>';
      } else {
        priceRow = '<div class="ca-price"><span style="font-size:.74rem;font-weight:600;color:#cfc6f7;margin-right:7px">Pris</span>' + caEsc(r.price) + '</div>';
      }
      var egna = caKortDelar(r, harScen ? fakta[i] : []), con = caUtanTal(r.con), kortnamn = r.title.replace(/\s*\(\d{4}\)\s*$/, '');
      var mer = (r.fitSummary ? '<div class="ca-fit">' + caEsc(caStor(r.fitSummary)) + '</div>' : '') +
        (r.expertOpinion ? '<div class="ca-expert-text"><b>Bilexperten</b>' + caEsc(caStor(r.expertOpinion)) + '</div>' : '') + (egna.dom ? '<div class="ca-fit ca-fit-kort"><b>Prisvärdhet</b>' + caEsc(egna.dom) + '</div>' : '') + (egna.typ ? '<div class="ca-fit ca-fit-kort"><b>Batterityp</b>' + caEsc(egna.typ) + '</div>' : '');
      return '<div class="ca-card ca-card-'+(i % 5 + 1)+'" id="ca-kort-'+i+'"' + (harScen ? ' role="tabpanel" aria-labelledby="ca-scenkort-'+i+'"' : '') + '>' +
        // Remsan var 80 px hög med en egen ljus platta som bakgrund. Med object-fit:contain
        // blev ett 16:9-foto ~142 px brett i ett 814 px brett fält — 83 % av ytan var tom
        // platta, vilket läste som ett fel snarare än ett designval. Nu: dubbelt så hög remsa
        // (fotot blir ~2× större) och genomskinlig bakgrund så överskottsytan smälter in i
        // kortet i stället för att bilda ett eget grått band. contain behålls — Wikipedia-
        // bilderna har vitt spretiga proportioner och cover hade beskurit bilar på måfå.
        (harScen ? '' : '<div id="ca-img-wrap-'+i+'" style="width:100%;height:150px;overflow:hidden;border-radius:inherit;background:transparent;margin-bottom:0;display:none">' +
          '<img id="ca-img-'+i+'" src="" alt="'+caEsc(r.title)+'" style="width:100%;height:100%;object-fit:contain;object-position:center center;transition:opacity .4s">' +
        '</div>') +
        '<div class="ca-card-head">' +
          '<span class="ca-card-num">Bil ' + (i + 1) + '</span>' +
          '<div class="ca-title-rad">' + caEmblemHtml(r.title) + '<h3>' + caEsc(r.title) + '</h3></div>' +
          // Priset står redan på bilscenens kort
          (harScen ? '' : priceRow) +
        '</div>' +
        '<div class="ca-card-body">' +
          (caOnodig(r.whyRecommended) ? '' : '<div class="ca-why">' + caEsc(caStor(r.whyRecommended)) + '</div>') +
          caElappBanner(r, i) +
          (prosHtml || !caOnodig(con) ? '<div class="ca-dom">' + (prosHtml ? '<ul class="ca-pros" aria-label="Fördelar">' + prosHtml + '</ul>' : '') +
          (caOnodig(con) ? '' : '<div class="ca-dom-minus">' + caSpecIkon('Nackdel') + '<div class="ca-con" aria-label="Nackdel">' + caEsc(caStor(con)) + '</div></div>') + '</div>' : '') +
          (mer ? '<div class="ca-passar"><h4>' + caSpecIkon('Passar dig') + 'Passar den dig?</h4><div>' + mer + '</div></div>' : '') +
          caSpecHtml(r, egna.delar) +
          '<div class="ca-kort-par">' + (r.safetyRating ? caSakerhetHtml(r.safetyRating) : '') + '</div>' +
          '<div class="ca-kort-under">' + caTcoHtml(r, caCurrentKm) + caBilresaBanner(r) +
          '<div id="ca-insights-'+i+'"></div>' +
          '<div id="ca-video-' + i + '"></div>' +
          '<div class="ca-kort-gor">' +
          '<div class="ca-market-links">' +
            '<a class="ca-blocket-btn" href="' + caBlocketUrl(r.title) + '" target="_blank" rel="noopener"><span><small>Annonser på</small>Blocket</span><i>&#x2197;</i></a>' +
            '<a class="ca-bytbil-btn" href="' + caBytbilUrl(r.title) + '" target="_blank" rel="noopener"><span><small>Annonser på</small>Bytbil</span><i>&#x2197;</i></a>' +
            '<a class="ca-ridd-btn" href="' + caRiddermarkUrl(r.title, r.evSpec && !caIceSpec(r)) + '" target="_blank" rel="noopener"><span><small>Byt bil med hemleverans</small>Riddermark</span><i>&#x2197;</i></a>' +
          '</div>' +
          '<button class="ca-ask-btn" data-idx="' + i + '" data-title="' + caEsc(r.title) + '">' + caSpecIkon('Expert') + 'Fr\xe5ga om ' + caEsc(r.title.replace(/\s*\(\d{4}\)\s*$/, '')) + '</button>' +
          '<div class="ca-fb" data-title="' + caEsc(r.title) + '" style="margin-top:12px;padding:10px 12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:10px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
            '<span style="font-size:.8rem;font-weight:600;color:rgba(255,255,255,.7)">Var f\xf6rslaget bra?</span>' +
            '<div style="display:flex;gap:8px">' +
              '<button class="ca-fb-btn" data-vote="up" title="Bra f\xf6rslag" aria-label="Bra f\xf6rslag" style="min-width:52px;min-height:44px;background:rgba(52,211,153,.1);border:1px solid rgba(52,211,153,.35);border-radius:8px;padding:5px 14px;cursor:pointer;font-size:1rem;line-height:1.3;transition:transform .15s,background .15s">&#x1F44D;</button>' +
              '<button class="ca-fb-btn" data-vote="down" title="D\xe5ligt f\xf6rslag" aria-label="D\xe5ligt f\xf6rslag" style="min-width:52px;min-height:44px;background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.35);border-radius:8px;padding:5px 14px;cursor:pointer;font-size:1rem;line-height:1.3;transition:transform .15s,background .15s">&#x1F44E;</button>' +
            '</div>' +
          '</div>' +
          '</div></div>' +
        '</div>' +
        '</div>';
    }).join('') +
      '<p class="ca-ai-disclaimer" style="grid-column:1/-1;margin:14px 0 0;padding:0 4px;font-size:.8rem;color:#bdb3e6;line-height:1.5">' +
        'Förslagen är skrivna av AI. Jämför med annonsen och kolla firmans omdöme på ' +
        '<a href="https://se.trustpilot.com/categories/cars_trucks" target="_blank" rel="noopener" style="color:#9bdcff;text-decoration:underline">Trustpilot</a> innan du köper.</p>';
    caKopplaScen(container, vald);
    recommendations.forEach(function(r, i) {
      var bild = document.getElementById('ca-img-' + i), kort = document.getElementById('ca-kort-' + i);
      var huvud = kort && kort.querySelector('.ca-card-head');
      if (harScen && bild && huvud) bild.addEventListener('load', function() { huvud.style.setProperty('--ca-foto', 'url("' + bild.src.replace(/"/g, '%22') + '")'); });
    });
    caFetchCarImages(recommendations);
    caFetchInsights(recommendations);
    caFetchVideos(recommendations);
    caRitaJamforval(recommendations);
    caIkonVila(container.querySelectorAll('.ca-spec-del'));
    caWireFeedback(container);
    caVisaElappBilar();
    container.querySelectorAll('.ca-ask-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var title = btn.dataset.title;
        var shortTitle = title.replace(/\s*\(\d{4}\)\s*$/, '');
        container.querySelectorAll('.ca-card').forEach(function(c) { c.classList.remove('ca-card-selected'); });
        container.querySelectorAll('.ca-ask-btn').forEach(function(b) {
          b.classList.remove('ca-ask-btn-active');
          b.innerHTML = caSpecIkon('Expert') + 'Fr\xe5ga om ' + caEsc(b.dataset.title.replace(/\s*\(\d{4}\)\s*$/, ''));
        });
        btn.closest('.ca-card').classList.add('ca-card-selected');
        btn.classList.add('ca-ask-btn-active');
        btn.innerHTML = '&#x2713; Vald &mdash; fr\xe5ga mig om ' + caEsc(shortTitle);
        if (window.caChatFocusCar) window.caChatFocusCar(parseInt(btn.dataset.idx), title);
      });
    });
    caScrollaTillForstaBilen(container.querySelector('.ca-scen') || container.querySelector('.ca-card-1'));
  }, 250);
}

/**
 * Rullar ned till bilscenen när ett resultat ritats (sökning, historik eller sparad sökning).
 *
 * Laddaren står mitt i bild när svaret kommer, och korten ritas under den — förr fick man själv
 * leta sig ned till resultatet. Rullar bara när det behövs: står scenens överkant redan i övre
 * delen av skärmen sitter sidan still. 16 px luft ovanför kortet så att kanten syns.
 */
function caScrollaTillForstaBilen(kort) {
  if (!kort) return;
  try {
    var r = kort.getBoundingClientRect();
    var h = window.innerHeight || document.documentElement.clientHeight;
    if (r.top >= 0 && r.top < h * 0.35) return;
    var stilla = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: r.top + (window.scrollY || 0) - 16, behavior: stilla ? 'auto' : 'smooth' });
  } catch (_) { /* en utebliven rullning får aldrig fälla resultatet */ }
}

// Hämtar DB-insikter (Teknikens Värld, Vi Bilägare, car.info-ägare, Folksam m.fl.) per bilkort
// och visar dem med källhänvisning under expertblocket. Inline-styles (ingen CSS i WP-snippeten
// behövs). Tomt svar = sektionen visas inte alls.
/** Expertens betyg som tio streck, de tända är betyget. */
function caBetygSvg(betyg) {
  var ut = '';
  for (var k = 0; k < 10; k++) {
    var pa = k < Math.round(betyg);
    ut += '<rect x="' + k * 10 + '" y="' + (12 - k) + '" width="7" height="' + (6 + k) + '" rx="2" fill="' + (pa ? '#fbbf24' : '#4a3d8a') + '"' + (pa ? ' class="ca-lf-tand" style="--c:' + k + '"' : '') + '/>';
  }
  return '<svg class="ca-lf" viewBox="0 0 97 18" aria-hidden="true" focusable="false">' + ut + '</svg>';
}

function caFetchInsights(recommendations) {
  recommendations.forEach(function(r, i) {
    var box = document.getElementById('ca-insights-' + i);
    if (!box || !r.title) return;
    fetch(CA_API_BASE + '/api/insights?car=' + encodeURIComponent(r.title))
      .then(function(res) { return res.ok ? res.json() : []; })
      .then(function(list) {
        if (!list || !list.length) return;
        box.innerHTML = '<div class="ca-under-rub">' + caSpecIkon('Expert') + 'Vad experterna säger</div>' + (function(roster) {
          return '<div class="ca-citat-rad">' + roster[0] + '</div>' + (roster.length > 1 ? '<details class="ca-roster"><summary>Fler röster (' + (roster.length - 1) + ')</summary><div class="ca-citat-rad">' + roster.slice(1).join('') + '</div></details>' : '');
        })(list.map(function(ins) {
          return '<div class="ca-platta ca-citat"><div class="ca-citat-text">' + caEsc(caKmTillMil(ins.insight)) + '</div>' +
            '<div class="ca-citat-fot"><span>' + caEsc(ins.expert) + '</span>' + (ins.rating ? '<span class="ca-citat-betyg">' + caBetygSvg(ins.rating) + caEsc(String(ins.rating)) + '/10</span>' : '') + '</div></div>';
        }));
        caIkonVila([box]);
      })
      .catch(function() {});
  });
}

// Bilrecension på YouTube, hämtad efter att korten renderats — samma lazy-mönster som
// insikterna. Saknas video (eller API-nyckel) ritas ingen ruta alls, aldrig en tom platshållare.
// Thumbnailen ligger på i.ytimg.com och laddas lazy så den inte konkurrerar med bilbilderna.
function caFetchVideos(recommendations) {
  recommendations.forEach(function(r, i) {
    var box = document.getElementById('ca-video-' + i);
    if (!box || !r.title) return;
    fetch(CA_API_BASE + '/api/car-video?car=' + encodeURIComponent(r.title))
      .then(function(res) { return res.ok ? res.json() : null; })
      .then(function(v) {
        if (!v || !v.videoId) return;
        // Ett block: klickbar videorad överst, betyget som en avdelad rad under. Två
        // separata rutor tog för mycket höjd längst ned på ett redan innehållstungt kort.
        box.innerHTML = '<div class="ca-platta ca-film"><a class="ca-film-lank" href="' + caEsc(v.url) + '" target="_blank" rel="noopener">' +
            '<span class="ca-film-bild"><img src="' + caEsc(v.thumbnail) + '" alt="" loading="lazy">' +
              '<svg class="ca-lf" viewBox="0 0 46 46" aria-hidden="true" focusable="false"><circle class="ca-film-puls" cx="23" cy="23" r="17"/><circle cx="23" cy="23" r="16" fill="#e11d2e" stroke="#fff" stroke-width="2"/><path d="M19 15.500l12 7.500-12 7.500z" fill="#fff"/></svg></span>' +
            '<span class="ca-film-text"><span class="ca-film-rub">Se bilrecension på YouTube</span><span class="ca-film-titel">' + caEsc(v.title) + '</span>' +
              (v.channel ? '<span class="ca-film-kanal">' + caEsc(v.channel) + '</span>' : '') + '</span>' +
          '</a>' + caSentimentHTML(v.sentiment) + '</div>';
        caIkonVila([box]);
      })
      .catch(function() {});
  });
}

// YouTube-betyg: vad kommentarerna under recensionen säger om BILEN (inte om videon).
// Rutan ritas bara när Groq hittat tillräckligt många bilrelaterade kommentarer —
// ett betyg byggt på en handfull kommentarer är sämre än inget betyg.
function caSentimentHTML(s) {
  if (!s || !s.verdict) return '';
  var tone = s.verdict === 'bra'
        ? { col: '#6ee7b7', pill: 'rgba(52,211,153,.14)', icon: '👍' }
      : s.verdict === 'daligt'
        ? { col: '#fca5a5', pill: 'rgba(248,113,113,.14)', icon: '👎' }
        : { col: '#fcd34d', pill: 'rgba(251,191,36,.14)', icon: '⚖️' };
  return '<div class="ca-film-dom">' +
      '<div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap">' +
        '<span style="font-size:.82rem;font-weight:700;color:' + tone.col + ';background:' + tone.pill +
              ';border-radius:999px;padding:2px 9px;white-space:nowrap">' +
          tone.icon + '\xa0' + caEsc(s.label) + '</span>' +
        '<small>i ' + caEsc(String(s.commentCount)) + ' kommentarer om bilen</small>' +
      '</div>' +
      (s.summary ? '<p>' + caEsc(caKmTillMil(s.summary)) + '</p>' : '') +
    '</div>';
}

// Tumme upp/ner per bilkort — en röst per bil sparas i localStorage så samma bil inte röstas om
function caWireFeedback(container) {
  container.querySelectorAll('.ca-fb').forEach(function(box) {
    var title = box.dataset.title;
    function markVoted(v) {
      box.innerHTML = '<span style="font-size:.8rem;color:' +
        (v === 'up' ? '#6ee7b7' : 'rgba(255,255,255,.55)') + '">' +
        (v === 'up' ? '&#x1F44D;' : '&#x1F44E;') + ' Tack f\xf6r din feedback!</span>';
    }
    var voted = null;
    try { voted = localStorage.getItem('ca_fb_' + title); } catch (e) {}
    if (voted) { markVoted(voted); return; }
    box.querySelectorAll('.ca-fb-btn').forEach(function(btn) {
      btn.addEventListener('mouseenter', function() { btn.style.transform = 'scale(1.12)'; });
      btn.addEventListener('mouseleave', function() { btn.style.transform = 'scale(1)'; });
      btn.addEventListener('click', function() {
        var vote = btn.dataset.vote;
        fetch(CA_API_BASE + '/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ carTitle: title, vote: vote })
        }).catch(function() {});
        try { localStorage.setItem('ca_fb_' + title, vote); } catch (e) {}
        markVoted(vote);
      });
    });
  });
}

/**
 * Emblemet för jämförelsetabellen, med monogram som reservväg.
 *
 * <p>caEmblemHtml ger tom sträng för de märken som saknar SVG-fil, och en tom lucka mitt i
 * en kolumnrubrik ser ut som ett fel. Två bokstäver i kolumnens färg gör samma jobb: de
 * ankrar kolumnen visuellt så man hittar tillbaka till rätt bil när tabellen sidscrollar.
 */
function caCmpEmblem(title, accent) {
  var e = caEmblemHtml(title);
  if (e) return e;
  var ord = String(title || '').trim().split(/\s+/);
  var bok = (ord[0] || '?').replace(/[^\wåäöÅÄÖ]/g, '').slice(0, 2).toUpperCase();
  return '<span class="ca-cmp-mono" style="--ca-acc:' + accent + '">' + caEsc(bok || '?') + '</span>';
}

/**
 * Index för bilen som vinner raden, eller -1.
 *
 * <p>Två spärrar med flit: färre än två mätbara värden är ingen jämförelse, och delad
 * förstaplats markeras inte alls. En stjärna på två av tre celler säger ingenting — och en
 * stjärna på båda bilarna i den fria jämförelsen (som alltid är två) hade varit rent brus.
 */
function caCmpVinnare(recs, tal, rikt) {
  var v = recs.map(function(r) {
    var n = 0;
    try { n = tal(r); } catch (e) { n = 0; }
    return (typeof n === 'number' && isFinite(n) && n > 0) ? n : null;
  });
  var giltiga = v.filter(function(n) { return n !== null; });
  if (giltiga.length < 2) return -1;
  var bast = rikt === 'lag' ? Math.min.apply(null, giltiga) : Math.max.apply(null, giltiga);
  var antal = giltiga.filter(function(n) { return n === bast; }).length;
  if (antal !== 1) return -1;
  for (var i = 0; i < v.length; i++) if (v[i] === bast) return i;
  return -1;
}

/**
 * Staplarna i jämförelsen: [{etikett, enhet, rikt, staplar: [{hojd, text, bast}]}].
 *
 * Bara mått som minst två bilar har - en ensam stapel jämför ingenting. Höjden räknas från noll
 * mot radens största värde, så en dubbelt så hög stapel är ett dubbelt så stort tal. Saknas
 * uppgiften är hojd null och texten ett streck. Vinnaren kommer ur caCmpVinnare, samma dom som i
 * tabellen och scenen.
 */
function caStapelData(recs) {
  function ev(falt) { return function(r) { return r.evSpec ? r.evSpec[falt] || 0 : 0; }; }
  var matt = caScenMatt();
  // I leasingläget är priset en månadsavgift och ingår redan i totalkostnaden.
  if (!caIsLeasing) matt.unshift({ etikett: 'Pris', enhet: 'tusen kr', rikt: 'lag',
    tal: function(r) { return caParsePrice(r.blocketPrice || r.price); },
    text: function(n) { return String(Math.round(n / 1000)); } });
  matt.push({ etikett: 'Räckvidd vinter', enhet: 'mil', rikt: 'hog', tal: ev('winterKm'), text: caMil });
  matt.push({ etikett: 'Snabbladdning', enhet: 'kW', rikt: 'hog', tal: ev('maxDcKw'), text: String });
  return matt.map(function(m) {
    var tal = recs.map(function(r) { var n = m.tal(r); return isFinite(n) && n > 0 ? n : 0; });
    if (tal.filter(Boolean).length < 2) return null;
    var storst = Math.max.apply(null, tal);
    var vinnare = caCmpVinnare(recs, m.tal, m.rikt);
    return { etikett: m.etikett, enhet: m.enhet, rikt: m.rikt, staplar: tal.map(function(n, i) {
      // Enheten står i rubriken; under stapeln räcker talet.
      return { hojd: n ? n / storst : null, text: n ? m.text(n).replace(' ' + m.enhet, '') : '–', bast: i === vinnare };
    }) };
  }).filter(Boolean).slice(0, 6);
}

/** Hur många mått varje bil är bäst på, och vem som leder. Delad ledning ger -1. */
function caStallning(data, antal) {
  var poang = [];
  for (var i = 0; i < antal; i++) poang.push(data.filter(function(m) { return m.staplar[i].bast; }).length);
  var mest = Math.max.apply(null, poang);
  return { poang: poang, ledare: mest && poang.filter(function(p) { return p === mest; }).length === 1 ? poang.indexOf(mest) : -1 };
}

/** Vad bilen är bäst på, i ord, som etiketterna i Elbilsladdnings topplista. Första måttet den vinner. */
function caBastPa(data, i) {
  var vinst = data.filter(function(m) { return m.staplar[i].bast; })[0];
  return !vinst ? '' : { 'Pris': 'Lägst pris', 'Totalkostnad': 'Lägst kostnad', 'Leasing': 'Lägst kostnad', 'Verklig räckvidd': 'Längst räckvidd', 'Räckvidd el': 'Längst på el',
    'Bagage': 'Störst bagage', 'Effekt': 'Starkast motor', 'Förbrukning': 'Snålast', 'Räckvidd vinter': 'Längst på vintern', 'Snabbladdning': 'Laddar snabbast' }[vinst.etikett] || 'Bäst: ' + vinst.etikett.toLowerCase();
}

/**
 * Högst två fördelar och en nackdel under bilens foto i jämförelsen. Tal som redan står i scenerna eller bland
 * uppgifterna upprepas inte, och inte heller det som gäller varje bil i sökningen.
 */
function caSummering(r, fri, recs) {
  var plus = (r.pros || []).map(caUtanTal).filter(function(p) {
    return !caOnodig(p);
  }).slice(0, 2);
  // En nackdel som gäller alla bilarna skiljer dem inte åt
  var con = caOnodig(caUtanTal(r.con)) || (recs || []).length > 1 && recs.every(function(x) { return x.con === r.con; }) ? '' : caUtanTal(r.con);
  function stor(t) { return caEsc(String(t).charAt(0).toUpperCase() + String(t).slice(1)); }
  var rader = plus.map(function(p) { return '<li>' + caSpecIkon('Fördelar') + '<span>' + stor(p) + '</span></li>'; }).join('') +
    (con ? '<li>' + caSpecIkon('Nackdel') + '<span>' + stor(con) + '</span></li>' : '');
  return '<div class="ca-sum">' + (rader ? '<ul>' + rader + '</ul>' : '') + (fri && r.expertOpinion ? '<details class="ca-omdome"><summary><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path class="ca-omdome-cit" d="M7.500 13V10.500c0-1.700.9-2.800 2.700-3v1.400c-.7.2-1.100.7-1.100 1.500h1.300V13zM13 13V10.500c0-1.700.9-2.800 2.700-3v1.400c-.7.2-1.100.7-1.100 1.500h1.300V13z"/></svg><span>Omdöme</span><i aria-hidden="true"></i></summary><p>' + caEsc(r.expertOpinion) + '</p></details>' : '') + '</div>';
}

/** Pris och månadskostnad står sist i jämförelsen, tillsammans med kostnaden under 5 år. */
function caArKostnad(m) { return /^(Pris|Totalkostnad|Leasing)$/.test(m.etikett); }

function caJamforNamn(recs) {
  return recs.map(function(r) { return caModellNamn(String(r.title || '').replace(/\s*\(\d{4}\)\s*$/, '')); });
}

function caKuberHtml(recs, data) {
  var namn = caJamforNamn(recs);
  return !data.length ? '' : '<div class="ca-rum-golv">' + data.map(function(m) {
      return '<figure class="ca-rum-kub" style="--ca-n:' + recs.length + '" aria-label="' + m.etikett + ' i ' + m.enhet + ': ' +
          caEsc(m.staplar.map(function(s, i) { return namn[i] + ' ' + (s.hojd === null ? 'uppgift saknas' : s.text) + (s.bast ? ' (bäst)' : ''); }).join(', ')) + '">' +
        '<figcaption><b>' + m.etikett + '</b><span>' + m.enhet + (m.etikett === 'Bagage' ? ', utan fällt säte' : '') + '</span></figcaption>' +
        '<div class="ca-rum-scen" aria-hidden="true">' + caFigur(m) + '</div>' +
        '<div class="ca-rum-tal" aria-hidden="true">' + m.staplar.map(function(s, i) {
          return '<span class="ca-ton-' + i + (s.bast ? ' ca-rum-bast' : '') + '" data-kol="' + i + '">' + (s.bast ? '<em>★</em>' : '') + '<b>' + caEsc(s.text) + '</b></span>';
        }).join('') + '</div></figure>';
    }).join('') + '</div>';
}

function caStapelHtml(recs, id, data, fri) {
  var namn = caJamforNamn(recs);
  var st = caStallning(data, recs.length);
  var pokal = '<svg class="ca-tavla-pokal" viewBox="0 0 34 34" aria-hidden="true"><path d="M8 7H3c0 7 3 10 7 10M26 7h5c0 7-3 10-7 10" fill="none" stroke="#fbbf24" stroke-width="2.6"/><path d="M8 4h18v9c0 6-4 9-9 9s-9-3-9-9z" fill="#fbbf24"/><path d="M11 6h4v11c-3-1-4-3-4-6z" fill="#fff3c4"/><path d="M15 21h4v5h-4zM10 26h14v4H10z" fill="#d97706"/></svg>';
  return '<div class="ca-rum">' +
    '<div class="ca-rum-bilar">' + recs.map(function(r, i) {
      var n = caEsc(namn[i]);
      return '<div class="ca-rum-plats ca-plats-' + i + '"><div class="ca-rum-bil ca-ton-' + i + (i === st.ledare ? ' ca-tavla-ledare' : '') + '" data-kol="' + i + '">' + (i === st.ledare ? pokal : '') +
        (st.poang[i] ? '<span class="ca-tavla-poang">' + caBastPa(data, i) + '</span>' : '') +
        '<span class="ca-tavla-foto"><span id="' + id + '-ram-' + i + '" style="display:none"><img id="' + id + '-bild-' + i + '" alt=""></span></span>' +
        '<span class="ca-tavla-rad">' + caCmpEmblem(r.title, 'var(--ca-ton)') + '<span>' + n + '</span></span></div>' + caSummering(r, fri, recs) + '</div>';
    }).join('') + '</div>' +
    caKuberHtml(recs, data.filter(function(m) { return !caArKostnad(m); })) + '</div>';
}

// Om tabellen under staplarna är utfälld. Lever kvar när kortens priser uppdateras och rutan ritas om.
var caCmpTabOppen = false;

// Uppgifternas grupper, med priset sist intill kostnaderna. Allt utan egen grupp hör till bilen.
var CA_UPPGIFT_GRUPPER = [['strom', 'Räckvidd och batteri'], ['ladda', 'Laddning'], ['bil', 'Bilen'], ['pris', 'Pris']];
function caUppgiftGrupp(ikon) {
  return { 'Prisvärdhet': 'pris', 'Kostnad': 'pris', 'Räckvidd': 'strom', 'Vinter': 'strom', 'WLTP': 'strom', 'Batteri': 'strom',
    'Hur ofta ladda?': 'ladda', 'Hur snabbt laddar den?': 'ladda' }[ikon] || 'bil';
}

/** En bils ruta i en rad: bilden överst och talet under. Spalten står rakt under bilens namn. */
function caUppgiftCell(i, bild, varde, bast) {
  return '<div class="ca-u-cell ca-u-k' + i + (bast ? ' ca-u-bast' : '') + '" data-kol="' + i + '">' + bild + '<div class="ca-u-varde">' + varde + '</div></div>';
}

function caUppgiftSvg(hojd, inre) {
  return '<svg class="ca-u-fig" viewBox="0 0 200 ' + hojd + '" aria-hidden="true" focusable="false">' + inre + '</svg>';
}

/** En låda i 3D: framsida, lock och högersida i var sin ton. */
function caUppgiftLada(x, y, b, h, klass) {
  var d = 7;
  return '<g class="' + klass + '"><path class="ca-u-lock" d="M' + x + ' ' + y + 'l' + d + ' ' + -d + 'h' + b + 'l' + -d + ' ' + d + 'z"/><path class="ca-u-sida" d="M' + (x + b) + ' ' + y + 'l' + d + ' ' + -d + 'v' + h + 'l' + -d + ' ' + d + 'z"/>' +
    '<rect class="ca-u-fram" x="' + x + '" y="' + y + '" width="' + b + '" height="' + h + '"/></g>';
}

/** Fyra veckor som en väg, med en laddstolpe för varje laddning. Glest mellan stolparna är bra. */
function caLaddVag(dagar) {
  var d = Math.max(1, Math.round(dagar)), antal = Math.floor(28 / d), steg = 168 / 28 * d, b = Math.max(4, Math.min(13, steg * .55)), h = 20 + b, ut = '';
  ut += '<path fill="#5a4c9c" d="M22 52h172l-14 22H4z"/><path fill="#2a2058" d="M4 74h176l14-22v7l-14 22H4z"/><path fill="none" stroke="#efeaff" stroke-width="2.500" stroke-dasharray="9 8" opacity=".75" d="M14 63h172"/>';
  for (var v = 1; v < 4; v++) ut += '<path stroke="#c4b5fd" stroke-width="1.500" opacity=".5" d="M' + (22 + v * 43) + ' 52l-15.500 22"/>';
  for (var k = 1; k <= Math.max(1, antal); k++) {
    var x = 12 + Math.min(28, k * d) * 6 - b / 2, y = 56 - h, m = b / 13;
    ut += '<g class="ca-lf-laddag' + (antal ? '' : ' ca-u-slackt') + '" style="--k:' + k + '"><ellipse cx="' + (x + b / 2 + 2).toFixed(1) + '" cy="57" rx="' + (b * .95).toFixed(1) + '" ry="3.500" fill="#0d0826" opacity=".6"/>' +
      '<path fill="var(--m)" d="M' + (x + b).toFixed(1) + ' ' + y.toFixed(1) + 'l' + (4 * m).toFixed(1) + '-3v' + h.toFixed(1) + 'l-' + (4 * m).toFixed(1) + ' 3z"/><rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + b.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + (2.5 * m).toFixed(1) + '" fill="var(--b)"/>' +
      '<path fill="#fff" d="M7.500 0L1.500 9h4L4 16l7-10H7z" transform="translate(' + x.toFixed(1) + ' ' + (y + 5 * m).toFixed(1) + ') scale(' + m.toFixed(2) + ')"/></g>';
  }
  return caUppgiftSvg(84, ut);
}

/** Effektmätaren från elbilsappen: bågen och visaren visar laddeffekten, i samma skala för alla bilar. */
function caLaddMatare(kw, tak) {
  function p(v, r) { var g = Math.PI * (1 - Math.min(1, v / tak)); return (100 + r * Math.cos(g)).toFixed(1) + ' ' + (78 - r * Math.sin(g)).toFixed(1); }
  function bage(v) { return 'M' + p(0, 60) + 'A60 60 0 0 1 ' + p(v, 60); }
  var ut = '<path d="' + bage(tak) + '" transform="translate(0 4)" fill="none" stroke="#150f38" stroke-width="13" stroke-linecap="round"/><path d="' + bage(tak) + '" fill="none" stroke="#40347a" stroke-width="13" stroke-linecap="round"/>' +
    '<path class="ca-lf-bage" pathLength="100" d="' + bage(kw) + '" fill="none" stroke="var(--b)" stroke-width="13" stroke-linecap="round"/>';
  for (var k = 0; k <= 5; k++) ut += '<path stroke="#cfc6f7" stroke-width="2" opacity=".7" d="M' + p(tak * k / 5, 47) + 'L' + p(tak * k / 5, 42) + '"/>';
  return caUppgiftSvg(90, ut + '<path d="M100 78L' + p(kw, 45) + '" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="78" r="8" fill="#fff"/><path fill="var(--m)" d="M102 71.500l-6 7.500h4l-2 6 6.500-8h-4z"/>');
}

/** Minuter från 10 till 80 % på en snabbladdare. Samma laddkurva som i elbilsappen: full effekt till hälften, sedan avtagande. */
function caSnabbladdMin(ev) {
  return ev && ev.batteryKwh > 0 && ev.maxDcKw > 0 ? Math.round(ev.batteryKwh / ev.maxDcKw * (.4 / .85 + .3 / .65) * 60) : 0;
}

/** Räckvidden som en karta med hemmet i mitten: radien är avståndet, i samma skala för alla bilar. */
function caRackviddKarta(e, langst) {
  function skiva(km, y, klass) {
    if (!(km > 0)) return '';
    var rx = 92 * km / langst, ry = (44 * km / langst).toFixed(1);
    return '<g class="' + klass + '"><path class="ca-u-sida" d="M' + (100 - rx).toFixed(1) + ' ' + y + 'v9a' + rx.toFixed(1) + ' ' + ry + ' 0 0 0 ' + (2 * rx).toFixed(1) + ' 0v-9z"/><ellipse class="ca-u-lock" cx="100" cy="' + y + '" rx="' + rx.toFixed(1) + '" ry="' + ry + '"/></g>';
  }
  return caUppgiftSvg(124, skiva(e.wltpKm, 68, 'ca-u-glas') + skiva(caVerkligKm(e), 58, 'ca-u-full ca-u-mark') + skiva(e.winterKm, 48, 'ca-u-sno') +
    '<ellipse class="ca-u-ring" cx="100" cy="58" rx="' + (92 * caVerkligKm(e) / langst).toFixed(1) + '" ry="' + (44 * caVerkligKm(e) / langst).toFixed(1) + '"/>' +
    '<path class="ca-u-hus" d="M100 25l17 14h-4v14H87V39h-4z"/><path class="ca-u-dorr" d="M96 53V43h8v10z"/>');
}

/** Bilden till en uppgift: { rita(bil), not }. Utan rita räcker talet. */
function caUppgiftBild(row, recs, tal, lika) {
  var storst = Math.max.apply(null, tal);
  if (!(storst > 0)) return {};
  if (row.ikon === 'Räckvidd') {
    var langst = Math.max.apply(null, recs.map(function(r) { return r.evSpec && r.evSpec.wltpKm || 0; }));
    return { not: 'vitt är vinter, ytterst WLTP', rita: function(i) { return caRackviddKarta(recs[i].evSpec, langst); } };
  }
  if (row.ikon === 'Säkerhet') return { rita: function(i) {
    var form = 'M0-15l4.4 9.6 10.4 1.2-7.7 7.1 2.1 10.3L0 8l-9.2 5.2 2.1-10.3-7.7-7.1 10.4-1.2z', ut = '';
    for (var k = 0; k < 5; k++) ut += '<g transform="translate(' + (20 + k * 36) + ' 19)" style="--k:' + k + '"' + (k < tal[i] ? '' : ' class="ca-u-slackt"') + '><path class="ca-u-guldsida" d="' + form + '" transform="translate(0 5)"/><path class="ca-u-guld" d="' + form + '"/></g>';
    return caUppgiftSvg(42, ut);
  } };
  if (row.ikon === 'Hur ofta ladda?') return { not: 'fyra veckor, en stolpe är en laddning', rita: function(i) {
    return tal[i] ? caLaddVag(tal[i]) : '';
  } };
  if (/DC max/.test(row.label)) return { rita: function(i) { return tal[i] ? caLaddMatare(tal[i], 250) : ''; } };
  if (row.label === 'Blocket nu') {
    var spann = recs.map(function(r) {
      return ((r.blocketPrice || r.price || '').replace(/\(.*$/, '').match(/\d[\d\s\u00a0\u202f]*/g) || []).map(function(t) { return parseInt(t.replace(/\D/g, '')); }).filter(function(t) { return t > 9999; });
    }), alla = [].concat.apply([], spann);
    if (!alla.length) return {};
    // Vägen går från hela hundratusental till hela hundratusental, i samma skala för alla bilar
    var steg = Math.max.apply(null, alla) > 9e5 ? 2e5 : 1e5, start = Math.floor(Math.min.apply(null, alla) / steg) * steg, slut = Math.ceil(Math.max.apply(null, alla) / steg) * steg;
    if (slut === start) slut += steg;
    return { not: 'myntet är billigast, ett streck är ' + steg / 1000 + ' 000 kr', rita: function(i) {
      if (!spann[i].length) return '';
      var x = function(kr) { return 14 + 172 * (kr - start) / (slut - start); }, a = x(spann[i][0]), z = Math.max(a + 8, x(spann[i][spann[i].length - 1])), ut = '';
      for (var kr = start; kr <= slut; kr += steg) ut += '<path class="ca-u-streck" d="M' + x(kr).toFixed(1) + ' 41v7"/>';
      return caUppgiftSvg(52, '<defs><linearGradient id="ca-u-guldvag"><stop offset="0" stop-color="#ffe27a"/><stop offset=".55" stop-color="#ff9a3d"/><stop offset="1" stop-color="#f0509a"/></linearGradient></defs>' +
        '<rect class="ca-u-rannabotten" x="6" y="19" width="188" height="18" rx="9"/><rect class="ca-u-ranna" x="6" y="15" width="188" height="18" rx="9"/>' + ut +
        '<rect class="ca-u-glod" x="' + a.toFixed(1) + '" y="13" width="' + (z - a).toFixed(1) + '" height="22" rx="10"/><rect class="ca-u-prisvag" x="' + a.toFixed(1) + '" y="18" width="' + (z - a).toFixed(1) + '" height="12" rx="6" fill="url(#ca-u-guldvag)"/>' +
        '<path class="ca-u-blank" d="M' + (a + 14).toFixed(1) + ' 21H' + Math.max(a + 14, z - 5).toFixed(1) + '"/>' +
        '<g transform="translate(' + a.toFixed(1) + ' 24)"><circle class="ca-u-myntsida" cy="3.500" r="13"/><circle class="ca-u-mynt" r="13"/><circle class="ca-u-myntring" r="9.800"/><text class="ca-u-myntkr" y="4">kr</text><path class="ca-u-gnista" d="M8-13l1.300 3.700 3.700 1.300-3.700 1.300L8-3l-1.300-3.700L3-8l3.700-1.300z"/></g>');
    } };
  }
  // Publik laddare till vänster för DC, laddbox på väggen för bilens ombordladdare. Pilarna är effekten.
  if (/DC max|Ombordladdare/.test(row.label)) {
    var ac = /Ombordladdare/.test(row.label), perPil = ac ? 3.7 : 25;
    return { not: 'en pil är ' + String(perPil).replace('.', ',') + ' kW', rita: function(i) {
      var antal = Math.max(ac ? 6 : 4, Math.ceil(storst / perPil - .05)), b = Math.min(24, 146 / antal), ut = ac
        ? '<rect class="ca-u-vagg" x="2" y="4" width="38" height="52" rx="6"/><rect class="ca-u-boxsida" x="9" y="15" width="24" height="31" rx="7"/><rect class="ca-u-box" x="9" y="11" width="24" height="31" rx="7"/><circle class="ca-u-boxljus" cx="21" cy="22" r="6"/><path class="ca-u-blixt" d="M22 17.500l-4.500 5.500h3l-1 4 5-5.700h-3z"/><path class="ca-u-kabel" d="M21 41c0 14 18 12 23-7"/>'
        : caUppgiftLada(4, 10, 26, 44, 'ca-u-full') + '<rect x="9" y="15" width="16" height="12" rx="2" fill="#0d0826"/><path class="ca-u-skarm" d="M12 21h10"/><path class="ca-u-blixt" d="M18.500 30l-7 9h5l-2 8 8-10h-5z"/><path class="ca-u-kabel" d="M37 22c9 0 5 14 14 14"/>';
      for (var k = 0; k < antal; k++) {
        var del = Math.max(0, Math.min(1, tal[i] / perPil - k)), v = (b * .42).toFixed(1), pil = 'M0 0h' + v + 'l' + v + ' 13-' + v + ' 13H0l' + v + '-13z';
        ut += '<g transform="translate(' + (56 + k * b).toFixed(1) + ' 21)"><path class="ca-u-pilbotten" d="' + pil + '" transform="translate(0 5)"/><path class="ca-u-pil" d="' + pil + '"/>' +
          (del > .03 ? '<path class="ca-u-pil-full" d="' + pil + '" style="--k:' + k + ';opacity:' + (del < .97 ? (.25 + del * .5).toFixed(2) : 1) + '"/>' : '') + '</g>';
      }
      return caUppgiftSvg(58, ut);
    } };
  }
  if (lika) return {};
  if (row.ikon === 'Batteri') return { not: 'en cell är 10 kWh', rita: function(i) {
    var antal = Math.ceil(storst / 10), b = 178 / antal, ut = '';
    for (var k = antal - 1; k >= 0; k--) {
      var del = Math.max(0, Math.min(1, tal[i] / 10 - k)), x = 4 + k * b;
      ut += caUppgiftLada(x, 10, b - 3, 34, 'ca-u-glas');
      if (del > 0) ut += caUppgiftLada(x, 44 - 34 * del, b - 3, 34 * del, 'ca-u-full ca-u-cell-el" style="--k:' + k);
    }
    return caUppgiftSvg(48, ut);
  } };
  if (row.ikon === 'Förbrukning') return { not: 'en droppe är 0,1 liter per mil', rita: function(i) {
    var ut = '';
    for (var k = 0; k < Math.min(12, tal[i]); k++) ut += '<g transform="translate(' + (12 + k * 16) + ' 6)" style="--k:' + k + '"><path class="ca-u-droppe" d="M0 0c5 7 7 10 7 14a7 7 0 0 1-14 0c0-4 2-7 7-14z" style="opacity:' + (tal[i] - k < 1 ? (.3 + .5 * (tal[i] - k)).toFixed(2) : 1) + '"/></g>';
    return caUppgiftSvg(32, ut);
  } };
  // Resten säger talet bättre än en stapel.
  return {};
}

/** Fler än tre bilar bredvid varandra går inte att läsa på en telefon. Man väljer vilka tre som jämförs. */
function caRitaJamforval(recs, vald) {
  var cmp = document.getElementById('ca-compare'), gammal = document.getElementById('ca-cmp-val');
  if (gammal) gammal.remove();
  if (!cmp) return;
  if (recs.length <= 3) { caRenderCompare(recs); return; }
  // Bilen man valt i korten står först, med MG5 bredvid när den finns bland förslagen
  vald = vald || 0;
  var mg5 = recs.findIndex(function(r, i) { return i !== vald && caArMg5(r.title); });
  var valda = [vald, mg5 >= 0 ? mg5 : vald ? 0 : 1], ruta = document.createElement('div');
  ruta.id = 'ca-cmp-val';
  ruta.setAttribute('role', 'group');
  ruta.setAttribute('aria-label', 'Välj bilar att jämföra');
  ruta.innerHTML = '<p>Jämför två eller tre av bilarna</p><div>' + recs.map(function(r, i) {
    return '<button type="button" data-i="' + i + '">' + caEsc(caModellNamn(r.title.replace(/\s*\(\d{4}\)\s*$/, ''))) + '</button>';
  }).join('') + '</div>';
  cmp.parentNode.insertBefore(ruta, cmp);
  ruta._rita = rita;
  function rita() {
    ruta.dataset.vald = valda[0];
    ruta.querySelectorAll('button').forEach(function(b) { b.setAttribute('aria-pressed', String(valda.indexOf(+b.dataset.i) >= 0)); });
    caRenderCompare(valda.map(function(i) { return recs[i]; }));
  }
  ruta.addEventListener('click', function(e) {
    var b = e.target.closest('button');
    if (!b) return;
    var i = +b.dataset.i, plats = valda.indexOf(i);
    if (plats >= 0) { if (valda.length > 2) valda.splice(plats, 1); }
    else { if (valda.length > 2) valda.shift(); valda.push(i); }
    rita();
  });
  rita();
}

/** Motorvalen i korthet, högst tre: "61.1 kWh (40 mil) · Long Range" blir "61 kWh, 40 mil". */
function caMotorval(text) {
  // Elbilens version står efter en punkt mitt på raden, men bensinbilens motorer skiljs åt av den.
  return String(text).split(/kWh/i.test(text) ? /,\s*(?!\d\s*(?:kWh|l))/ : /,\s*(?!\d\s*(?:kWh|l))|\s*·\s*/).map(function(del) {
    var kwh = del.match(/(\d+(?:[.,]\d+)?)\s*kWh/i), mil = del.match(/(\d+)\s*mil/i);
    return kwh ? Math.round(parseFloat(kwh[1].replace(',', '.'))) + ' kWh' + (mil ? ', ' + mil[1] + ' mil' : '') : del.replace(/\s+DSG\b/, '').trim();
  }).filter(function(d, i, alla) { return d && alla.indexOf(d) === i; }).slice(0, 3);
}

function caRenderCompare(recs, targetEl) {
  var cmp = targetEl || document.getElementById('ca-compare');
  if (!cmp || !recs || recs.length < 2) return;
  recs.forEach(caRecIMil);
  recs.forEach(function(r) { caSattLaddning(r.evSpec, caCurrentKm); });
  var hasEv   = recs.some(function(r){ return r.evSpec; });
  var hasFuel = recs.some(function(r){ return caIceSpec(r); });
  // Kolumnfärgerna är desamma som bilkortens 1/2/3 — samma bil ska bära samma färg hela vägen
  var accent = ['#a78bfa', '#38bdf8', '#34d399'];
  var TOM = '<span class="ca-cmp-tom">&#x2013;</span>';

  function chip(text, color) { return '<span class="ca-cmp-chip" style="background:' + color + '">' + text + '</span>'; }
  function ev(r, fn) { return r.evSpec ? fn(r.evSpec) : TOM; }
  function hk(r) { var f = caIceSpec(r); return r.horsepower || (f && f.horsepower) || 0; }
  function stjarnor(r) { return r.safetyRating ? (r.safetyRating.match(/★/g) || []).length : 0; }

  var r0El = recs.every(function(r) { return r.evSpec && !caIceSpec(r); });

  // Varje rad kan bära en dom: tal() ger det jämförbara värdet och rikt säger åt vilket håll
  // som är bättre. Rader utan tal() (fördelar, expertomdöme, motoralternativ) döms inte —
  // där finns ingen ordning som går att mäta.
  var rows = [
    // Prisraden (AI:ns kalkyl) borttagen — Blocket nu är sanningen; AI-priset visas bara som fallback
    { ikon: 'Prisvärdhet', label: 'Blocket nu', rikt: 'lag',
      tal: function(r){ return caParsePrice(r.blocketPrice || r.price); },
      fn: function(r){
        if (!r.blocketPrice) return '<span class="ca-cmp-pris">' + caEsc(r.price) + '</span>';
        return '<a class="ca-cmp-lank" href="' + caBlocketUrl(r.title, (r.blocketPrice.match(/årsmodell ([^)]*)/) || [])[1]) + '" target="_blank" rel="noopener">'
          + r.blocketPrice.replace(/\s*\(.*$/, '').split(/\s*[–-]\s*/).map(function(p, i, alla) {
              return '<span class="ca-u-hel">' + caEsc(p) + (i < alla.length - 1 ? '–' : '<i>&#xA0;&#x2192;</i>') + '</span>'; }).join('<wbr>') + '</a>'
          + '<span class="ca-cmp-sub">' + caEsc((r.blocketPrice.match(/\(([^)]*)\)/) || ['', 'begagnad'])[1]) + '</span>';
      }},
    { ikon: 'Säkerhet', label: 'Euro NCAP', rikt: 'hog', tal: stjarnor, fn: function(r){
      if (!r.safetyRating) return TOM;
      var parts = r.safetyRating.split(' · ');
      var stars = (parts[0].match(/[★☆]+/) || [''])[0];
      // Vuxna och barn räcker. Texten står som "96% vuxna" eller "Vuxen 83%".
      var details = [['vuxna', /(\d+)\s*%\s*vux|vux\S*\s*(\d+)\s*%/i], ['barn', /(\d+)\s*%\s*barn|barn\S*\s*(\d+)\s*%/i]].map(function(d) {
        var m = r.safetyRating.match(d[1]);
        return m ? d[0] + ' ' + (m[1] || m[2]) + ' %' : '';
      }).filter(Boolean).join('<br>');
      return '<span>' + (stars ? stjarnor(r) + ' av 5' : '') + '</span>' +
        (details ? '<span class="ca-cmp-sub">' + details + '</span>' : '');
    }},
    { ikon: 'Bagageutrymme', label: '<span class="ca-cmp-hjalp">Bagage<small>utan fällt säte</small></span>', rikt: 'hog',
      tal: function(r){ return r.cargoSpec ? r.cargoSpec.cargoLiters : 0; },
      fn: function(r){
        if (!r.cargoSpec || r.cargoSpec.cargoLiters <= 0) return TOM;
        var txt = chip(r.cargoSpec.cargoLiters + ' liter', 'rgba(251,191,36,.16)');
        if (r.cargoSpec.cargoMaxLiters > 0) txt += '<span class="ca-cmp-sub">' + r.cargoSpec.cargoMaxLiters + ' med fällt säte</span>';
        return txt;
      }},
    { ikon: 'Motor och växellåda', label: r0El ? 'Finns med batteri' : 'Finns med motor', fn: function(r){
      if (!r.engineOptions) return TOM;
      return caMotorval(r.engineOptions).map(function(opt) {
        return '<span class="ca-cmp-opt">' + caEsc(opt.trim()) + '</span>';
      }).join('');
    }}
  ];
  if (hasFuel) {
    rows.push({ ikon: 'Förbrukning', label: 'F\xf6rbrukning', rikt: 'lag',
      tal: function(r){ var f = caIceSpec(r); return f ? f.consumptionLiterPerMil : 0; },
      fn: function(r){
        var f = caIceSpec(r);
        if (!f || f.consumptionLiterPerMil <= 0) return TOM;
        return chip((f.consumptionLiterPerMil / 10).toFixed(2).replace('.', ',') + ' l/mil', 'rgba(251,146,60,.18)');
      }});
    rows.push({ ikon: 'Motor och växellåda', label: 'V\xe4xell\xe5da', fn: function(r){
      var f = caIceSpec(r);
      if (!f || !f.gearbox) return TOM;
      return '<span class="ca-cmp-txt">' + caEsc(f.gearbox) + '</span>';
    }});
    rows.push({ ikon: 'Motorkraft', label: 'Motorvolym', rikt: 'hog',
      tal: function(r){ var f = caIceSpec(r); return f ? f.engineVolumeLiters : 0; },
      fn: function(r){
        var f = caIceSpec(r);
        if (!f || f.engineVolumeLiters <= 0) return TOM;
        return chip(f.engineVolumeLiters.toFixed(1).replace('.', ',') + ' L', 'rgba(56,189,248,.14)');
      }});
  }
  if (hasEv) {
    rows.push({ ikon: 'Räckvidd', label: 'Verklig räckvidd', rikt: 'hog',
      tal: function(r){ return caVerkligKm(r.evSpec); },
      fn: function(r){ return ev(r, function(e){ return e.wltpKm > 0 ? chip('~' + caMil(caVerkligKm(e)) + ' mil', 'rgba(56,189,248,.24)') +
        '<span class="ca-cmp-sub">' + (e.winterKm > 0 ? 'vinter ~' + caMil(e.winterKm) + ' mil<br>' : '') + 'WLTP ' + caMil(e.wltpKm) + ' mil</span>' : TOM; }); }});
    rows.push({ ikon: 'WLTP', label: 'Räckvidd enligt WLTP', rikt: 'hog', tal: function(r){ return r.evSpec ? r.evSpec.wltpKm : 0; },
      fn: function(r){ return ev(r, function(e){ return e.wltpKm > 0 ? caMil(e.wltpKm) + ' mil' : TOM; }); }});
    rows.push({ ikon: 'Hur ofta ladda?', label: 'Så ofta laddar du', rikt: 'hog', tal: function(r){ return r.evSpec ? r.evSpec.daysPerCharge : 0; },
      fn: function(r){ return ev(r, function(e){ return e.daysLabel ? caEsc(e.daysLabel.replace(/^ladda\s+/i, '').replace(/^./, function(b) { return b.toUpperCase(); })) : TOM; }); }});
    rows.push({ ikon: 'Hur snabbt laddar den?', label: '<span class="ca-cmp-hjalp" title="Toppeffekt vid publik snabbladdare. Avg\xf6r hur korta pauserna blir p\xe5 l\xe5ngresa - h\xf6gre \xe4r b\xe4ttre, f\xf6rutsatt att stolpen klarar lika mycket.">DC max<small>publik laddare</small></span>',
      rikt: 'hog', tal: function(r){ return r.evSpec ? r.evSpec.maxDcKw : 0; },
      fn: function(r){ return ev(r, function(e){ return e.maxDcKw > 0 ? chip(e.maxDcKw + ' kW', 'rgba(34,197,94,.16)') + (caSnabbladdMin(e) ? '<span class="ca-cmp-sub">10–80 % på ' + caSnabbladdMin(e) + ' min</span>' : '') : '<span class="ca-cmp-tom">ingen DC</span>'; }); }});
    rows.push({ ikon: 'Hur snabbt laddar den?', label: '<span class="ca-cmp-hjalp" title="AC max: s\xe5 mycket tar bilens ombordladdare emot fr\xe5n en laddbox eller en vanlig publik laddstolpe. S\xe4llan avg\xf6rande: 11 kW fyller batteriet \xf6ver natten \xe4nd\xe5, och de flesta hemmainstallationer ger inte mer.">Ombordladdare<small>publik laddare eller laddbox</small></span>',
      rikt: 'hog', tal: function(r){ return r.evSpec ? r.evSpec.maxAcKw : 0; },
      fn: function(r){ return ev(r, function(e){ return e.maxAcKw > 0 ? chip(String(e.maxAcKw).replace('.', ',') + ' kW', 'rgba(139,92,246,.18)') : TOM; }); }});
    rows.push({ ikon: 'Batteri', label: 'Batteri', rikt: 'hog',
      tal: function(r){ return r.evSpec ? r.evSpec.batteryKwh : 0; },
      fn: function(r){ return ev(r, function(e){ return e.batteryKwh > 0 ? chip(String(e.batteryKwh).replace('.', ',') + ' kWh', 'rgba(56,189,248,.14)') + (e.chemistry ? '<span class="ca-cmp-sub">' + caEsc(e.chemistry) + '</span>' : '') : TOM; }); }});
  }
  // Hästkrafter och prisvärdhet gäller ALLA drivlinor och ligger därför utanför båda
  // grindarna. Tidigare låg hästkrafterna i bensin- OCH elgrenen, vilket gav TVÅ rader med
  // samma etikett så fort en blandad lista jämfördes, och prisvärdheten låg i elgrenen och
  // föll bort helt för en ren bensinjämförelse — trots att caValueLabelCombustion räknar den.
  rows.push({ ikon: 'Motorkraft', label: 'H\xe4stkrafter', rikt: 'hog', tal: hk, fn: function(r) {
    var v = hk(r);
    return v > 0 ? chip(v + ' hk', 'rgba(251,191,36,.16)') : TOM;
  }});
  rows.push({ ikon: 'Prisvärdhet', label: 'Prisv\xe4rdhet', fn: function(r) {
    if (r.evSpec && r.evSpec.valueLabel) return chip(caEsc(r.evSpec.valueLabel.replace(/\s*prisvärdhet/i, '')), 'rgba(52,211,153,.16)');
    var cl = caValueLabelCombustion(caIceSpec(r), caParsePrice(r.price));
    return cl ? chip(caEsc(cl.replace(/\s*prisvärdhet/i, '')), 'rgba(52,211,153,.16)') : TOM;
  }});
  rows.push({ ikon: 'Kostnad', label: 'Kostnad 5 \xe5r', rikt: 'lag',
    tal: function(r) {
      var t = caIsLeasing
        ? caTcoLeasingCalc(r, caCurrentKm, parseInt(document.getElementById('ca-budget-slider').value) || 0)
        : caTcoCalc(r, caCurrentKm);
      return t ? t.total : 0;
    },
    fn: function(r) {
      var tco = caIsLeasing
        ? caTcoLeasingCalc(r, caCurrentKm, parseInt(document.getElementById('ca-budget-slider').value) || 0)
        : caTcoCalc(r, caCurrentKm);
      if (!tco) return TOM;
      return '<span class="ca-cmp-pris">~' + tco.total.toLocaleString('sv-SE') + ' kr</span>' +
        '<span class="ca-cmp-sub">' + tco.perMonth.toLocaleString('sv-SE') + ' kr/m\xe5n</span>';
    }});

  // Det som scenerna och kostnadsdiagrammet redan visar upprepas inte bland uppgifterna.
  var data = caStapelData(recs), visade = data.map(function(m) { return m.etikett; });
  rows = rows.filter(function(row) {
    var scen = row.tal === hk ? /^Effekt$/ : { 'Bagageutrymme': /^Bagage$/, 'Räckvidd': /^(Verklig räckvidd|Räckvidd el)$/, 'Förbrukning': /^Förbrukning$/ }[row.ikon] || (/DC max/.test(row.label) ? /^Snabbladdning$/ : null);
    if (scen && visade.some(function(m) { return scen.test(m); })) return false;
    // Priset och räckvidden står redan i scenerna
    if (row.ikon === 'WLTP' && visade.some(function(m) { return /räckvidd/i.test(m); })) return false;
    if (row.ikon === 'WLTP' && !visade.some(function(m) { return /räckvidd/i.test(m); })) return false;
    if (row.label === 'Prisvärdhet' && recs.every(function(r) { return row.fn(r) === row.fn(recs[0]); })) return false;
    if (row.ikon === 'Kostnad') return caIsLeasing;
    return recs.some(function(r) { return row.fn(r) !== TOM; });
  });
  var rowsHtml = rows.map(function(row, ri) {
    var vinnare = row.tal ? caCmpVinnare(recs, row.tal, row.rikt) : -1;
    var tal = recs.map(function(r) { return row.tal ? Number(row.tal(r)) || 0 : 0; });
    // Lika värden behöver ingen bild var: ett ord säger samma sak.
    var kanda = tal.filter(function(t) { return t > 0; });
    var lika = kanda.length > 1 && kanda.every(function(t) { return t === kanda[0]; });
    var bild = caUppgiftBild(row, recs, tal, lika);
    var bilder = recs.map(function(r, i) { return bild.rita && tal[i] > 0 ? bild.rita(i) : ''; });
    // En bil utan uppgift får samma luft, så att numren står i rad.
    var hojd = (bilder.join('').match(/viewBox="0 0 200 (\d+)/) || [])[1];
    // Samma svar för alla bilar skrivs en gång.
    var svar = recs.map(row.fn);
    if (svar.every(function(v) { return v === svar[0]; })) return { grupp: caUppgiftGrupp(row.ikon), html: '<div class="ca-u-rad ca-u-en"><div class="ca-u-namn">' + caSpecIkon(row.ikon) + '<span>' + row.label.replace(/&shy;/g, '') + '</span></div><div class="ca-u-varde">' + svar[0] + '<small>samma för alla</small></div></div>' };
    var cells = recs.map(function(r, i) {
      var varde = row.fn(r), sub = varde.indexOf('<span class="ca-cmp-sub"');
      if (sub < 0) sub = varde.length;
      return caUppgiftCell(i, bilder[i] || (hojd ? caUppgiftSvg(hojd, '') : ''),
        '<span class="ca-u-tal">' + varde.slice(0, sub) + (i === vinnare ? '<em title="B\xe4st">&#x2605;</em>' : '') + '</span>' + varde.slice(sub), i === vinnare);
    }).join('');
    return { grupp: caUppgiftGrupp(row.ikon), html: '<div class="ca-u-rad' + (bild.rita ? '' : ' ca-u-tat') + '"><div class="ca-u-namn">' + caSpecIkon(row.ikon) + '<span>' + row.label.replace(/&shy;/g, '') + '</span>' +
      '</div><div class="ca-u-par">' + cells + '</div></div>' };
  });
  var namnen = recs.map(function(r) { return caModellNamn(r.title.replace(/\s*\(\d{4}\)\s*$/, '')); });
  // Namnen står en gång och följer med när man rullar. Varje bil har sin spalt rakt under namnet.
  var nyckel = '<div class="ca-u-nyckel" style="--u-n:' + recs.length + '">' + namnen.map(function(n, i) { return '<span class="ca-u-k' + i + '"><span>' + caEsc(n.split(' ').slice(0, 4).join(' ')) + '</span></span>'; }).join('') + '</div>';
  var plattor = CA_UPPGIFT_GRUPPER.map(function(g) {
    var inne = rowsHtml.filter(function(r) { return r.grupp === g[0]; });
    return inne.length ? '<section class="ca-u-platta"><h4>' + g[1] + '</h4>' + inne.map(function(r) { return r.html; }).join('') + '</section>' : '';
  }).join('');
  // Staplarna visar det som går att mäta. Plattorna med alla uppgifter är infällda i resultatet, där
  // korten redan säger det mesta, och öppna i den fria jämförelsen, där de är det man bad om.
  var fotoId = targetEl ? 'ca-tavla-fri' : 'ca-tavla';
  var ledare = caStallning(data, recs.length), oppen = !data.length || !!targetEl || caCmpTabOppen;
  // Annonspriset står redan på bilen, och totalkostnaden per månad i diagrammet
  var diagram = caTcoDiagram(recs), prisPaBilen = recs.some(function(r) { return r.blocketPrice; });
  var kostnad = data.filter(function(m) { return caArKostnad(m) && !(m.etikett === 'Pris' && prisPaBilen) && !(m.etikett === 'Totalkostnad' && diagram); });
  cmp.innerHTML =
    '<div class="ca-cmp">' +
      '<div class="ca-cmp-head">' +
        '<span class="ca-cmp-titel">J\xe4mf\xf6r bilar</span>' +
        (data.length ? '<p class="ca-tavla-dom">' + (ledare.ledare >= 0 ? '<b>' + caEsc(namnen[ledare.ledare]) + '</b> är bäst på ' + ledare.poang[ledare.ledare] + ' av ' + data.length + ' punkter' : 'Det är jämnt mellan bilarna') + '</p>' : '') +
      '</div>' +
      caStapelHtml(recs, fotoId, data, !!targetEl) +
      (data.length ? '<button type="button" class="ca-cmp-fall" aria-expanded="' + oppen + '"><span></span><i aria-hidden="true"></i></button>' : '') +
      '<div class="ca-u' + (recs.length > 2 ? ' ca-u-tre' : '') + '"' + (oppen ? '' : ' hidden') + '><div>' + nyckel + '<div class="ca-u-plattor">' + plattor + '</div></div></div>' +
      (kostnad.length ? '<div class="ca-rum ca-rum-kostnad">' + caKuberHtml(recs, kostnad) + '</div>' : '') +
      diagram +
    '</div>';

  recs.forEach(function(r, i) { caFetchOneImage(r.title, fotoId + '-ram-' + i, fotoId + '-bild-' + i); });

  caIkonVila(document.querySelectorAll('#ca-cards .ca-spec-del, .ca-u-platta, .ca-form-rad'));

  // Kolumnen man pekar på tänds hela vägen ner. Ett mouseover på rutan i stället för en
  // lyssnare per cell: tabellen har rader × bilar celler, och alla bär redan data-kol.
  var ruta = cmp.querySelector('.ca-cmp');
  if (ruta) {
    ruta.addEventListener('mouseover', function(e) {
      var t = e.target;
      var kol = null;
      while (t && t !== ruta) {
        if (t.getAttribute && t.getAttribute('data-kol') !== null) { kol = t.getAttribute('data-kol'); break; }
        t = t.parentNode;
      }
      if (kol !== null) ruta.setAttribute('data-hov', kol);
      else ruta.removeAttribute('data-hov');
    });
    ruta.addEventListener('mouseleave', function() { ruta.removeAttribute('data-hov'); });
    caSpelaScener(ruta);
    caKopplaDiagram(ruta);
  }

  var alla = cmp.querySelector('.ca-u'), fall = cmp.querySelector('.ca-cmp-fall');
  if (fall) {
    var visaFall = function() {
      fall.setAttribute('aria-expanded', String(!alla.hidden));
      fall.firstChild.textContent = alla.hidden ? 'Visa alla uppgifter' : 'D\xf6lj uppgifterna';
    };
    fall.addEventListener('click', function() {
      alla.hidden = !alla.hidden;
      if (!targetEl) caCmpTabOppen = !alla.hidden;
      visaFall();
    });
    visaFall();
  }
}

/** Räknar upp talen under en scen till sina riktiga värden. Texten som stod där skrivs tillbaka sist. */
function caRaknaUpp(kub) {
  Array.prototype.forEach.call(kub.querySelectorAll('.ca-rum-tal b'), function(b) {
    var text = b._tal || (b._tal = b.textContent), mal = parseFloat(text.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'));
    if (!(mal > 0)) return;
    var dec = (text.split(',')[1] || '').length, start = performance.now(), varv = b._varv = (b._varv || 0) + 1;
    (function steg(nu) {
      if (b._varv !== varv) return;
      var t = Math.max(0, Math.min(1, (nu - start) / 1300));
      b.textContent = t < 1 ? (mal * (1 - Math.pow(1 - t, 3))).toLocaleString('sv-SE', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : text;
      if (t < 1) requestAnimationFrame(steg);
    })(start);
  });
}

/**
 * Scenerna i jämförelsen spelas när de rullas fram, när man trycker på dem, och sedan en i taget så
 * länge de syns. Grundläget är alltid det rätta värdet, så utan rörelse stämmer bilden ändå.
 */
function caSpelaScener(ruta) {
  if (caStillaRorelse() || typeof IntersectionObserver === 'undefined') return;
  var scener = Array.prototype.slice.call(ruta.querySelectorAll('.ca-rum-kub,.ca-dia')), tur = 0;
  function spela(el) {
    el.classList.remove('ca-spel');
    void el.offsetWidth;
    el.classList.add('ca-spel');
    caRaknaUpp(el);
  }
  var vakt = new IntersectionObserver(function(poster) {
    poster.forEach(function(p) {
      p.target.classList.toggle('ca-syns', p.isIntersecting);
      if (p.isIntersecting && !p.target._spelad && p.target.matches('.ca-rum-kub,.ca-dia')) { p.target._spelad = true; spela(p.target); }
    });
  }, { threshold: 0.25 });
  scener.concat(Array.prototype.slice.call(ruta.querySelectorAll('.ca-u-platta'))).forEach(function(el) { vakt.observe(el); });
  scener.forEach(function(el) { if (el.matches('.ca-rum-kub')) el.addEventListener('click', function() { spela(el); }); });
  var klocka = setInterval(function() {
    if (!ruta.isConnected) { clearInterval(klocka); vakt.disconnect(); return; }
    if (document.hidden) return;
    var syns = scener.filter(function(el) { return el.classList.contains('ca-syns') && el.classList.contains('ca-rum-kub'); });
    if (syns.length) spela(syns[tur++ % syns.length]);
  }, 3200);
}

/**
 * En ring i 3D sedd snett uppifrån: ytan, framkanten utåt och bakkanten in i hålet.
 * delar är [{andel, farg, text}] där andelarna är 1 tillsammans. Bakre bitar ritas först.
 */
function caRing3d(delar) {
  var RX = 92, RY = 50, HAL = 0.56, H = 26, CX = 100, CY = 56, start = -Math.PI / 2;
  function p(v, k, ner) { return (CX + RX * k * Math.cos(v)).toFixed(1) + ' ' + (CY + RY * k * Math.sin(v) + ner).toFixed(1); }
  function bage(a, b, k, ner, bak) { return 'A' + (RX * k).toFixed(1) + ' ' + (RY * k).toFixed(1) + ' 0 ' + (b - a > Math.PI ? 1 : 0) + ' ' + (bak ? 0 : 1) + ' ' + p(bak ? a : b, k, ner); }
  // Väggen syns bara där den vetter mot betraktaren: ytterkanten nedtill och hålets kant upptill.
  function vagg(a, b, k, fran, till) {
    var ut = '';
    [-2, 0, 2].forEach(function(varv) {
      var x = Math.max(a, fran + varv * Math.PI), y = Math.min(b, till + varv * Math.PI);
      if (y - x > 0.002) ut += 'M' + p(x, k, 0) + bage(x, y, k, 0) + 'L' + p(y, k, H) + bage(x, y, k, H, true) + 'z';
    });
    return ut;
  }
  var bitar = delar.map(function(d) {
    var a = start, b = start + Math.min(d.andel, 0.9999) * 2 * Math.PI, mitt = (a + b) / 2;
    start = b;
    return { d: d, a: a, b: b, djup: Math.sin(mitt), dx: (Math.cos(mitt) * 7).toFixed(1), dy: (Math.sin(mitt) * 5).toFixed(1) };
  }).filter(function(x) { return x.b - x.a > 0.004; });
  function lager(rita) { return bitar.map(rita).join(''); }
  return '<ellipse cx="100" cy="98" rx="88" ry="38" fill="#0a0620" opacity=".45"/>' +
    lager(function(x) { return '<path class="ca-ring-in" style="--s:' + x.d.farg + '" d="' + vagg(x.a, x.b, HAL, Math.PI, 2 * Math.PI) + '"/>'; }) +
    bitar.sort(function(x, y) { return x.djup - y.djup; }).map(function(x) {
      return '<g class="ca-ring-bit"' + (x.d.nr >= 0 ? ' data-n="' + x.d.nr + '"' : '') + ' style="--s:' + x.d.farg + ';--dx:' + x.dx + 'px;--dy:' + x.dy + 'px"><title>' + caEsc(x.d.text) + '</title>' +
        '<path class="ca-ring-ut" d="' + vagg(x.a, x.b, 1, 0, Math.PI) + '"/>' +
        '<path class="ca-ring-yta" d="M' + p(x.a, 1, 0) + bage(x.a, x.b, 1, 0) + 'L' + p(x.b, HAL, 0) + bage(x.a, x.b, HAL, 0, true) + 'z"/></g>';
    }).join('') +
    '<ellipse cx="100" cy="56" rx="91" ry="49" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="1"/>';
}

/**
 * Kostnaden under fem år: en stapel per bil, delad i det pengarna går till. Trycker man på en del lyser den i alla
 * bilar och beloppet står vid varje. Färgerna är kontrollerade för färgblindhet mot den mörka bakgrunden.
 */
function caTcoDiagram(recs) {
  if (caIsLeasing) return '';
  var tcos = recs.map(function(r) { return caTcoCalc(r, caCurrentKm); });
  var valid = tcos.filter(Boolean);
  if (valid.length < 2) return '';
  var minTotal = Math.min.apply(null, valid.map(function(t) { return t.total; }));
  var billigast = valid.filter(function(t) { return t.total === minTotal; }).length === 1 ? minTotal : null;
  var segments = [
    { key: 'depreciation', label: 'V\xe4rdeminskning', color: '#8b5cf6' },
    { key: 'fuel',         label: 'Drivmedel',           color: '#d97706' },
    { key: 'service',      label: 'Service',              color: '#0ea5e9' },
    { key: 'tax',          label: 'Fordonsskatt',         color: '#16a34a' },
    { key: 'insurance',    label: 'Halv\xadförs\xe4kring', color: '#ec4899' }
  ];
  var namn = recs.map(function(r) { return r.title.replace(/\s*\(\d{4}\)\s*$/, '').replace(/^MG\s+(?=MG)/, ''); });
  function kr(n) { return Math.round(n).toLocaleString('sv-SE') + ' kr'; }
  var storst = Math.max.apply(null, valid.map(function(t) { return t.total; }));
  var tag = recs.map(function(r, i) {
    var tco = tcos[i];
    if (!tco) return '';
    // Som i Bilresa: allt mäts mot den första bilen.
    var bas = tcos[0], d = bas ? tco.total - bas.total : 0, pct = bas ? Math.round(Math.abs(d) / bas.total * 100) : 0;
    var skillnad = !i || !bas ? '' : pct < 2 ? '<small>ungefär som ' + caEsc(namn[0]) + '</small>' : '<small class="' + (d < 0 ? 'ca-dia-mindre' : 'ca-dia-mera') + '">' + kr(Math.abs(d)) + (d < 0 ? ' billigare' : ' dyrare') + ' än ' + caEsc(namn[0]) + '</small>';
    return '<div class="ca-dia-rad" style="--i:' + i + '"><div class="ca-dia-namn"><span>' + caEsc(namn[i]) + '</span>' +
        (billigast !== null && tco.total === billigast ? '<em class="ca-cmp-lag">Lägst</em>' : '') + '<strong>' + kr(tco.total) + '<small>' + kr(Math.round(tco.total / 6000) * 100) + '/mån</small></strong></div>' +
      '<div class="ca-dia-bana"><div class="ca-dia-stapel" style="width:' + (100 * tco.total / storst).toFixed(1) + '%">' + segments.map(function(g) {
        var del = tco[g.key] / storst;
        return tco[g.key] > 0 ? '<span class="ca-dia-del" data-del="' + g.key + '" data-kr="' + kr(tco[g.key]) + '" style="--s:' + g.color + ';flex-grow:' + (1000 * tco[g.key] / tco.total).toFixed(0) + '">' +
          (del > .2 ? Math.round(tco[g.key] / 1000) + ' 000' : '') + '</span>' : '';
      }).join('') + '</div></div><div class="ca-dia-not">' + (skillnad || '<small>&nbsp;</small>') + '</div></div>';
  }).join('');
  // Delarna i kronor, en kolumn per bil. Den lägsta summan i varje rad lyser.
  var legend = segments.map(function(s) {
    var belopp = tcos.map(function(t) { return t ? Math.round(t[s.key]) : null; });
    var lagst = Math.min.apply(null, belopp.filter(function(n) { return n !== null; }));
    var ensam = belopp.filter(function(n) { return n === lagst; }).length === 1;
    return '<div class="ca-tco-rad"><span class="ca-tco-del"><i style="background:' + s.color + '"></i>' + s.label.replace(/\xad/g, '') + '</span>' + belopp.map(function(n) {
      return '<span class="ca-tco-kr' + (ensam && n === lagst ? ' ca-tco-lagst' : '') + '">' + (n === null ? '–' : kr(n)) + '</span>';
    }).join('') + '</div>';
  }).join('');
  return '<div class="ca-cmp-tco">' +
    '<div class="ca-cmp-tco-rub">Kostnad under 5\xa0\xe5r</div>' +
    '<div class="ca-dia">' + tag +
      '<div class="ca-dia-val" role="group" aria-label="Visa en del av kostnaden">' + segments.map(function(g) { return '<button type="button" data-del="' + g.key + '" aria-pressed="false"><i style="background:' + g.color + '"></i>' + g.label.replace(/\xad/g, '') + '</button>'; }).join('') + '</div></div>' +
    '<details class="ca-dia-mer"><summary>Visa alla belopp</summary><div class="ca-tco-lista" style="--k:' + recs.length + '">' + legend + '</div></details>' +
  '</div>';
}

// Fotot per bil. Samma bil visas i scenen, på kortet och på poängtavlan, och tavlan ritas om när priserna kommer.
var caFotoMinne = {};

/** Tryck eller peka på en kostnadsdel: den lyser i alla staplar och beloppet står under varje. */
function caKopplaDiagram(ruta) {
  var dia = ruta.querySelector('.ca-dia');
  if (!dia) return;
  var knappar = Array.prototype.slice.call(dia.querySelectorAll('.ca-dia-val button')), vald = '';
  var noter = Array.prototype.map.call(dia.querySelectorAll('.ca-dia-rad'), function(rad) { var not = rad.querySelector('.ca-dia-not'); return { rad: rad, not: not, fore: not.innerHTML }; });
  function visa(del) {
    if (del) dia.setAttribute('data-vald', del); else dia.removeAttribute('data-vald');
    var knapp = knappar.filter(function(k) { return k.dataset.del === del; })[0];
    Array.prototype.forEach.call(dia.querySelectorAll('.ca-dia-del'), function(d) { d.classList.toggle('ca-dia-dov', !!del && d.dataset.del !== del); });
    noter.forEach(function(n) {
      var d = del && n.rad.querySelector('.ca-dia-del[data-del="' + del + '"]');
      n.not.innerHTML = del ? '<small class="ca-dia-belopp">' + knapp.textContent + ' ' + (d ? d.dataset.kr : '0 kr') + '</small>' : n.fore;
    });
  }
  dia.addEventListener('click', function(e) {
    var mal = e.target.closest('[data-del]');
    if (!mal) return;
    vald = vald === mal.dataset.del ? '' : mal.dataset.del;
    knappar.forEach(function(k) { k.setAttribute('aria-pressed', k.dataset.del === vald ? 'true' : 'false'); });
    visa(vald);
  });
  dia.addEventListener('pointerover', function(e) {
    if (e.pointerType !== 'mouse') return;
    var mal = e.target.closest('[data-del]');
    visa(mal ? mal.dataset.del : vald);
  });
  dia.addEventListener('pointerleave', function() { visa(vald); });
}

function caFetchOneImage(title, wrapId, imgId) {
  var q = title.replace(/\s*\([^)]*\)\s*$/, '').trim();
  var base = q
    // Elbilens version ("Standard Range", "e+ 62 kWh", "iV 60", "Pro 77 kWh") har ingen egen artikel. "MG MG4" är MG4.
    .replace(/^MG\s+(?=MG)/i, '')
    .replace(/\s+((Standard|Extended|Short|Premium|Comfort)\s+(Extended\s+|Long\s+|Standard\s+)?Range|(Single|Dual|Twin)\s+Motor|XPOWER\b|Pro\s+\d|iV\b|e\+|\d+([.,]\d+)?\s*(kWh|Ah)\b)(.*)$/i, '')
    // Karosseri/variant (tar med allt som följer efter)
    .replace(/\s+(Kombi|Estate|SW|Break|Wagon|Touring|Hatchback|Sedan|Coupe|Cabriolet|Cabrio|Avant|Sportback|Allroad|Shooting\s*Brake|Fastback|Cross\s*Country)(\s.*)?$/i, '')
    // EV/PHEV-varianter
    .replace(/\s+(PHEV|HEV|Recharge|e-tron|Plug.?in|GTE|EV|Electric|T[4-9]|B[3-9]|xDrive\d*|quattro|AWD|4WD|Hybrid|Long\s*Range|Performance)(\s.*)?$/i, '')
    // Motorkod + resten (1.0 TSI 110hk, 2.0 TDI osv)
    .replace(/\s+\d+[.,]?\d*\s*(TSI|TDI|TFSI|TCI|HDi|CDi|CDTi|GTI|GTD|GTS|Turbo|EcoBoost|SkyActiv|VTi|THP|dCi|TCe|SCe|GTe)(\s.*)?$/i, '')
    // Kvar motorvolym utan motorkod (1.0, 2.0 osv)
    .replace(/\s+\d+[.,]\d+(\s.*)?$/, '')
    .trim();
  // Överskridande Wikipedia-artikelnamn för bilar som krockar med annat (vapen, emblem m.m.)
  var WIKI_OVERRIDES = {
    'MG4':              'MG4_EV',
    'MG 4':             'MG4_EV',
    // en-wikis "BMW i3" handlar numera om nya Neue Klasse-sedanen (2026) — gamla
    // hatchbacken (2013–2022, den som rekommenderas begagnad) har egen artikel
    'BMW i3':           'BMW_i3_(hatchback)',
    'MG ZS EV':         'MG_ZS_EV',
    'MG ZS':            'MG_ZS',
    'Smart 1':          'Smart_#1',
    'Smart 3':          'Smart_#3',
    'Smart 5':          'Smart_#5',
    'Fiat Grande Panda':'Fiat_Grande_Panda',
    'Alpine A290':      'Alpine_A290'
  };
  var wikiQ = (WIKI_OVERRIDES[base] || base.replace(/\s+/g, '_'));
  var titleCaseQ = base.split(' ').map(function(w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }).join('_');
  var origQ = q.replace(/\s+/g, '_');
  // Fånga elementen VID ANROPET — vid ny sökning ersätts korten (samma id:n) och en
  // sen bildträff från förra sökningen skrev annars in FEL bils foto i det nya kortet.
  // Frånkopplade element är ofarliga att skriva till.
  var wrapEl = document.getElementById(wrapId);
  var imgEl  = document.getElementById(imgId);
  if (!wrapEl || !imgEl) return;
  // Elkombin MG5 har ingen egen Wikipediasida: "MG5 (automobile)" är en bensinsedan med samma namn,
  // och "MG5 EV" leder till Roewe i5. Därför ett fast foto. MoCars, CC0, Wikimedia Commons.
  var FASTA_FOTON = [[/^MG\s?5\b/i, 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/2023_MG_5_SW_Trophy_Long_Range_in_Arctic_White_%28Front%29.jpg/500px-2023_MG_5_SW_Trophy_Long_Range_in_Arctic_White_%28Front%29.jpg'],
    // Wikipedia har bilen under det kinesiska namnet Maxus D60, och den sidan avvisas som fel bil. Jengtingchen, CC BY-SA 4.0.
    [/^Maxus Euniq\s?6\b/i, 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/84/Maxus_D60_001.jpg/500px-Maxus_D60_001.jpg', 'Foto: Jengtingchen, CC BY-SA 4.0'],
    // Wikipedias "MG ZS EV" leder till bensinbilen. Äldre bilen före 2022: Cannonball walk. Från 2022: Alexander Migl. Båda CC BY-SA 4.0.
    [/^MG ZS EV\b/i, /\((2019|202[01])\)/.test(title)
      ? 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/MG_ZS_EV_in_France_%28front_left_quarter%29.jpg/500px-MG_ZS_EV_in_France_%28front_left_quarter%29.jpg'
      : 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/MG_ZS_EV_Facelift_1X7A5867.jpg/500px-MG_ZS_EV_Facelift_1X7A5867.jpg',
      /\((2019|202[01])\)/.test(title) ? 'Foto: Cannonball walk, CC BY-SA 4.0' : 'Foto: Alexander Migl, CC BY-SA 4.0']];
  function setImg(src) {
    imgEl.onerror = function() { wrapEl.style.display = 'none'; };
    imgEl.src = src;
    wrapEl.style.display = 'block';
    caFotoMinne[title] = src;
  }
  if (caFotoMinne[title]) { setImg(caFotoMinne[title]); return; }
  var fast = FASTA_FOTON.filter(function(f) { return f[0].test(q.replace(/^MG\s+(?=MG)/i, '')); })[0];
  if (fast) { if (fast[2]) imgEl.title = fast[2]; setImg(fast[1]); return; }
  // Avvisa logotyper/emblem/vapen/interiörer: för smala, extremt porträttformat, eller icke-foto
  var BAD_THUMB_KEYWORDS = ['logo', 'emblem', 'badge', 'gun', 'weapon', 'flag', 'coat_of_arms', 'icon',
                            '.svg', 'interior', 'cockpit', 'dashboard', 'seats'];
  // Modellord (utan märket, diakritik/skiljetecken normaliserade) — används för att avvisa
  // redirects till FEL bil: en-wiki redirectar t.ex. "Dacia Spring" → "Renault Kwid"
  function caNormTokens(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
            .replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
  }
  var modelTokens = caNormTokens(base).slice(1);
  if (!modelTokens.length) modelTokens = caNormTokens(base);
  function fetchThumb(url) {
    return fetch(url).then(function(resp) {
      if (!resp.ok) throw new Error('not ok');
      return resp.json();
    }).then(function(data) {
      var pageTitle = (data.titles && data.titles.normalized) || data.title || '';
      if (pageTitle) {
        var pageTokens = caNormTokens(pageTitle);
        if (!modelTokens.some(function(t) { return pageTokens.indexOf(t) !== -1; }))
          throw new Error('fel artikel (redirect till annan bil)');
      }
      if (!data.thumbnail || !data.thumbnail.source) throw new Error('no thumb');
      var src = data.thumbnail.source;
      var srcLower = src.toLowerCase();
      if (BAD_THUMB_KEYWORDS.some(function(kw) { return srcLower.indexOf(kw) !== -1; })) throw new Error('bad image');
      var w = data.thumbnail.width  || 0;
      var h = data.thumbnail.height || 1;
      if (w < 120 || h > w * 1.8) throw new Error('bad aspect');
      // Bild vars FILNAMN innehåller bilens namn prioriteras: "2018_Nissan_Leaf_Tekna.jpg"
      // slår "Geneva_Motor_Show_1134.jpg" även när båda ligger i rätt artikel
      var fileName = src.split('/').pop();
      try { fileName = decodeURIComponent(fileName); } catch (e) {}
      var fileTokens = caNormTokens(fileName);
      var nameInFile = caNormTokens(base).some(function(t) {
        return t.length >= 2 && fileTokens.indexOf(t) !== -1;
      });
      return { src: src, nameInFile: nameInFile };
    });
  }
  function summaryUrl(lang, title) {
    return 'https://' + lang + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/\s+/g, '_'));
  }
  // Kandidattitlar utöver basnamnet:
  // 1. EV-prefixet "ë-"/"e-" framför modellkoden saknar ofta egen artikel ("Citroën ë-C3" → "Citroën C3")
  // 2. Trimnivå som sista ord ("... Urban") gör alla varianter till 404 — prova utan
  var EV_PREFIX = /(^|\s)[eë]-(?=[A-Z]?\d)/gi;
  var titles = [wikiQ, wikiQ + '_automobile'];
  function addCandidate(t) { if (t && titles.indexOf(t) === -1) titles.push(t); }
  addCandidate(base.replace(EV_PREFIX, '$1'));
  var words = base.split(/\s+/);
  if (words.length >= 3) {
    var dropped = words.slice(0, -1).join(' ');
    addCandidate(dropped);
    addCandidate(dropped.replace(EV_PREFIX, '$1'));
  }
  // Wikipedia stavar märket med diakritik där vår databas skriver ASCII. För de flesta modeller
  // spelar det ingen roll — "Skoda Octavia" är en redirect till "Škoda Octavia" — men redirecten
  // finns inte alltid: "Skoda Enyaq" är 404 på en-wiki medan "Škoda Enyaq" är 200, och kortet
  // blev därför helt utan bild. Diakritikformen läggs till som EGEN kandidat i stället för att
  // ersätta ASCII-formen: den kostar en parallell hämtning och rör inte modellerna som fungerar.
  //
  // Riktningen är alltså den MOTSATTA mot auto-data-uppslaget, som måste fälla ë till e för att
  // träffa märkessluggen. Samma märkesnamn, två källor, två stavningar — håll dem isär.
  var WIKI_MARKEN = { 'Skoda': 'Škoda' };
  Object.keys(WIKI_MARKEN).forEach(function(ascii) {
    titles.slice().forEach(function(t) {
      if (t.indexOf(ascii) !== 0) return;
      addCandidate(WIKI_MARKEN[ascii] + t.slice(ascii.length));
    });
  });
  // de-wiki har utmärkt biltäckning och egna artiklar där en-wiki bara har redirects (Dacia Spring)
  var urls = [];
  titles.forEach(function(t) { urls.push(summaryUrl('en', t)); });
  titles.forEach(function(t) { urls.push(summaryUrl('sv', t)); urls.push(summaryUrl('de', t)); });
  // Deterministisk prioritetsordning (inte race): alla kandidater hämtas parallellt men
  // utvärderas i ordning — en-wiki före sv/de, och en bild med bilens namn i filnamnet
  // vinner över en godkänd bild utan (samma bil får alltid samma bild).
  function runOrdered() {
    var pending = urls.map(function(u) { return fetchThumb(u).catch(function() { return null; }); });
    Promise.all(pending).then(function(results) {
      var named = null, first = null;
      results.forEach(function(res) {
        if (!res) return;
        if (res.nameInFile && !named) named = res;
        if (!first) first = res;
      });
      if (named || first) { setImg((named || first).src); return; }
      // Sista utväg: fritextsökning — fetchThumbs vakter gäller även dessa träffar
      fetch('https://en.wikipedia.org/w/api.php?action=opensearch&search=' + encodeURIComponent(base + ' electric car') + '&limit=3&format=json&origin=*')
        .then(function(r) { return r.ok ? r.json() : null; })
        .then(function(srData) {
          if (!srData || !srData[1]) return;
          return Promise.any(srData[1].map(function(t) {
            return fetchThumb('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(t.replace(/ /g, '_')));
          }));
        })
        .then(function(res) { if (res) setImg(res.src); })
        .catch(function() {});
    });
  }
  // Generationsfällor: en-wikis huvudartikel visar NYASTE generationen. För äldre årsmodeller
  // hämtas fotot från en källa med rätt generation FÖRST; nyare årsmodeller kör vanliga flödet
  // (en Leaf 2026 SKA visa nya generationen). beforeYear = nya generationens första årsmodell.
  var GEN_TRAPS = {
    'Nissan Leaf': { beforeYear: 2025, lang: 'sv', title: 'Nissan_Leaf' }
  };
  var yearMatch = title.match(/\((\d{4})\)/);
  var carYear = yearMatch ? parseInt(yearMatch[1], 10) : null;
  var trap = GEN_TRAPS[base];
  if (trap && carYear && carYear < trap.beforeYear) {
    fetchThumb(summaryUrl(trap.lang, trap.title))
      .then(function(res) { setImg(res.src); })
      .catch(runOrdered);
  } else {
    runOrdered();
  }
}
window.caFetchOneImage = caFetchOneImage;

function caFetchCarImages(recs) {
  recs.forEach(function(r, i) {
    caFetchOneImage(r.title, 'ca-img-wrap-' + i, 'ca-img-' + i);
  });
}

// ── Sparade sökningar (server-side) ──────────────────────────────────────────

function caSavedLabel(prefs) {
  var cat = CA_CAT_NAMES[prefs.carCategory] || prefs.carCategory || '';
  var isLease = prefs.budgetType === 'leasing';
  var budget = prefs.budget ? parseInt(prefs.budget).toLocaleString('sv-SE') + (isLease ? '\xa0kr/m\xe5n' : '\xa0kr') : '';
  var fuel = (prefs.fuelType && prefs.fuelType !== 'spelar ingen roll') ? ' \xb7 ' + (CA_FUEL_NAMES[prefs.fuelType] || prefs.fuelType) : '';
  var trans = (prefs.transmission && prefs.transmission !== 'spelar ingen roll') ? ' \xb7 ' + (CA_TRANSMISSION_NAMES[prefs.transmission] || prefs.transmission) : '';
  var mode = isLease ? ' \xb7 Leasing' : '';
  return [cat, budget].filter(Boolean).join(' \xb7 ') + mode + fuel + trans;
}

function caRenderSaved() {
  var area = document.getElementById('ca-saved-area');
  if (!area) return;
  if (caSavedFromServer.length === 0) { area.innerHTML = ''; return; }
  var chips = caSavedFromServer.map(function(s) {
    return '<button class="ca-history-chip" onclick="caLoadSavedEntry(\'' + s.id + '\')">' +
      '<span class="ca-history-chip-text">♥ ' + caEsc(s.label || 'Sparad sökning') + '</span>' +
      '<span class="ca-history-chip-del" onclick="event.stopPropagation();caDeleteSaved(' + s.id + ')" title="Ta bort">\xd7</span>' +
      '</button>';
  }).join('');
  area.innerHTML = '<div class="ca-history-label">Sparade s\xf6kningar</div><div class="ca-history-chips">' + chips + '</div>';
}

function caLoadSavedEntry(id) {
  var s = caSavedFromServer.find(function(x) { return String(x.id) === String(id); });
  if (!s) return;
  try {
    var prefs = JSON.parse(s.prefsJson);
    if (prefs.carCategory) document.getElementById('ca-category').value = caCanonCat(prefs.carCategory);
    if (prefs.budget)    { document.getElementById('ca-budget-slider').value = prefs.budget; caUpdateSliderFill(); }
    if (prefs.hasCharger !== undefined) document.getElementById('ca-charger').value = prefs.hasCharger ? 'true' : 'false';
    if (prefs.kmPerYear) document.getElementById('ca-km').value = Math.round(prefs.kmPerYear / 10);
    if (window.caKmVisa) window.caKmVisa();
    if (prefs.usage)     document.getElementById('ca-usage').value = prefs.usage;
    if (prefs.passengers) document.getElementById('ca-passengers').value = prefs.passengers;
    if (prefs.newCar !== undefined) { var ncEl2 = document.getElementById('ca-newcar'); if (ncEl2) ncEl2.value = prefs.newCar ? 'true' : 'false'; }
    caSetBudgetMode(prefs.budgetType === 'leasing' ? 'leasing' : 'köp', prefs.budget ? parseInt(prefs.budget) : undefined);
    if (prefs.fuelType)    document.getElementById('ca-fuel').value = prefs.fuelType;
    if (prefs.transmission) { var tEl2 = document.getElementById('ca-transmission'); if (tEl2) tEl2.value = prefs.transmission; }
    if (prefs.maxAgeYears) { var maEl2 = document.getElementById('ca-maxage'); if (maEl2) maEl2.value = prefs.maxAgeYears; }
    // caSaveSearch skickar med minCargoLiters — utan raden här sparas kravet men återställs
    // aldrig, så en sparad sökning ger ett ANNAT resultat än den gjorde när den sparades.
    // Samma asymmetri som delningslänken hade tills den lagades tidigare idag.
    if (prefs.minCargoLiters) { var cgEl = document.getElementById('ca-cargo'); if (cgEl) cgEl.value = prefs.minCargoLiters; }
    caUtanForval(caUpdateFuelVisibility); caCheckMismatch();
    var recs = JSON.parse(s.recommendationsJson || '[]');
    if (recs.length > 0) {
      document.getElementById('ca-divider').style.display = 'block';
      document.getElementById('ca-results').style.display = 'block';
      document.getElementById('ca-cache-badge').style.display = 'none';
      caBudgetShortfall = null;   // sparad sökning bär ingen budgetdom
      caNarrowCriteria = null;
      caShortfallPayload = null;
      caRenderCards(recs);
      caCurrentRecs = recs;
      caShowSaveBtn(true);
      document.getElementById('ca-copy-btn').style.display = 'inline-block';
      document.getElementById('ca-share-result-btn').style.display = 'inline-block';
      var hbadge = document.getElementById('ca-history-badge');
      if (hbadge) { hbadge.textContent = '♥ Sparad s\xf6kning'; hbadge.style.display = 'inline-block'; }
      caHasSearched = true; caSnapshotValues();
      document.getElementById('ca-btn').textContent = caSokIgenText();
    } else {
      caGetRecommendation();
    }
  } catch(e) { caWarn('sparad sökning', e); }
}

async function caDeleteSaved(id) {
  var token = localStorage.getItem('ca_token');
  if (!token) return;
  try {
    var r = await fetch(CA_API_BASE + '/api/user/saved-searches/' + id, {
      method: 'DELETE',
      headers: { 'Authorization': 'Bearer ' + token }
    });
    if (r.ok) {
      caSavedFromServer = caSavedFromServer.filter(function(s) { return s.id !== id; });
      caRenderSaved();
    }
  } catch(e) {}
}

async function caLoadSavedFromServer() {
  var token = localStorage.getItem('ca_token');
  if (!token) return;
  try {
    var r = await fetch(CA_API_BASE + '/api/user/saved-searches', {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    if (!r.ok) return;
    caSavedFromServer = await r.json();
    caEnsureSavedArea();
    caRenderSaved();
  } catch(e) {}
}

function caEnsureSavedArea() {
  if (document.getElementById('ca-saved-area')) return;
  var histArea = document.getElementById('ca-history-area');
  if (!histArea) return;
  var div = document.createElement('div');
  div.id = 'ca-saved-area';
  histArea.parentNode.insertBefore(div, histArea);
}

function caShowSaveBtn(show) {
  var token = localStorage.getItem('ca_token');
  if (!token) return;
  var btn = document.getElementById('ca-save-btn');
  if (!btn) {
    var ref = document.getElementById('ca-share-result-btn');
    if (!ref) return;
    btn = document.createElement('button');
    btn.id = 'ca-save-btn';
    btn.className = ref.className;
    btn.style.cssText = 'margin-left:6px';
    btn.textContent = 'Spara s\xf6kning';
    btn.addEventListener('click', caSaveSearch);
    ref.parentNode.insertBefore(btn, ref.nextSibling);
  }
  btn.style.display = show ? 'inline-block' : 'none';
}

async function caSaveSearch() {
  var token = localStorage.getItem('ca_token');
  if (!token || !caCurrentRecs) return;
  var btn = document.getElementById('ca-save-btn');
  if (btn) { btn.textContent = 'Sparar…'; btn.disabled = true; }
  try {
    var prefs = {
      budget: parseInt(document.getElementById('ca-budget-slider').value),
      carCategory: document.getElementById('ca-category').value,
      hasCharger: document.getElementById('ca-charger').value === 'true',
      kmPerYear: parseInt(document.getElementById('ca-km').value) * 10,
      usage: document.getElementById('ca-usage').value,
      passengers: parseInt(document.getElementById('ca-passengers').value),
      newCar: caIsNewCar(),
      fuelType:     document.getElementById('ca-fuel').value,
      transmission: (function(){ var t = document.getElementById('ca-transmission'); return t ? t.value : 'spelar ingen roll'; })(),
      budgetType:   caIsLeasing ? 'leasing' : 'köp',
      maxAgeYears:  caMaxAgeYears(),
      minCargoLiters: caCargoValue()
    };
    var label = caSavedLabel(prefs);
    var r = await fetch(CA_API_BASE + '/api/user/saved-searches', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefsJson: JSON.stringify(prefs), recommendationsJson: JSON.stringify(caCurrentRecs), label: label })
    });
    if (r.ok) {
      var saved = await r.json();
      caSavedFromServer.unshift({ id: saved.id, label: label, prefsJson: JSON.stringify(prefs), recommendationsJson: JSON.stringify(caCurrentRecs) });
      caEnsureSavedArea();
      caRenderSaved();
      if (btn) { btn.textContent = '♥ Sparad!'; setTimeout(function() { btn.textContent = 'Spara s\xf6kning'; btn.disabled = false; }, 2500); }
    } else {
      if (btn) { btn.textContent = 'Spara s\xf6kning'; btn.disabled = false; }
    }
  } catch(e) {
    if (btn) { btn.textContent = 'Spara s\xf6kning'; btn.disabled = false; }
  }
}

// ── TCO-kalkyl (5-år, uppskattning) ─────────────────────────────────────────

function caParsePrice(priceStr) {
  if (!priceStr) return 0;
  // strip whitespace, thousands separators (. and ,) and "kr"
  var s = priceStr.replace(/[\s.,]/g, '').replace(/kr/gi, '');
  var m = s.match(/(\d+)[–\-—](\d+)/);
  if (m) return (parseInt(m[1]) + parseInt(m[2])) / 2;
  m = s.match(/(\d{4,7})/);
  return m ? parseInt(m[1]) : 0;
}

function caVehicleTaxPerYear(r) {
  var isEv   = r.evSpec && r.evSpec.carType !== 'PHEV';
  var isPhev = r.evSpec && r.evSpec.carType === 'PHEV';
  var cat    = (r.category || '').toLowerCase();
  var title  = (r.title || '').toLowerCase();
  var isHybrid = !isEv && !isPhev && (title.indexOf('hybrid') !== -1);
  if (isEv) return 360;
  if (isPhev) return 1500;
  if (isHybrid) return cat.indexOf('suv') !== -1 ? 3200 : 2000;
  if (cat.indexOf('suv') !== -1) return 4500;
  // 'ekonomibil' �r ett legacy-v�rde efter sammanslagningen 2026-08-10 - kan fortfarande komma
  // ur ett cachat svar eller en gammal sparad s�kning, s� kontrollen st�r kvar
  if (cat.indexOf('smaabil') !== -1 || cat.indexOf('ekonomibil') !== -1) return 1200;
  return 3000;
}

function caInsurancePerYear(r) {
  var isEv   = r.evSpec && r.evSpec.carType !== 'PHEV';
  var isPhev = r.evSpec && r.evSpec.carType === 'PHEV';
  var cat    = (r.category || '').toLowerCase();
  var price  = caParsePrice(r.price);
  var base = 5500;
  if (cat.indexOf('suv') !== -1) base = 7000;
  else if (cat.indexOf('smaabil') !== -1 || cat.indexOf('ekonomibil') !== -1) base = 3500;
  if (isEv)   base += 1500;
  if (isPhev) base += 500;
  if (price > 600000) base += 2000;
  else if (price < 200000) base -= 1000;
  return Math.round(base / 500) * 500;
}

// Ska ägandekostnaden räkna med dieselpris? Använder det VERIFIERADE drivmedlet från
// ice_consumption när backend skickar med det (fältet fuelSpec.fuel, tillkom 2026-08-14).
//
// Tidigare gissade båda TCO-funktionerna på förbrukningen: "> 7 l/100 km ≈ dieselbil".
// Det gjorde en Kia Sportage 1.6 T-GDI (8,0 l/100 km, bensin) till diesel och en snål
// diesel under 7 till bensin — fel åt båda hållen. Tröskeln står kvar som fallback för
// kort utan DB-träff, där vi inte har något bättre, men den ska aldrig vinna över ett
// verifierat värde.
function caIsDiesel(fuelSpec) {
  if (!fuelSpec) return false;
  if (fuelSpec.fuel) return /diesel/i.test(fuelSpec.fuel);
  return fuelSpec.consumptionLiterPerMil > 7;
}

// Service och slitdelar över fem år, uppdelat på år 1–3 (bilen servas på märkesverkstad under
// garantin) och år 4–5 (fri verkstad + första bromsjobbet). Kronor per år, 2026 års nivå.
//
// Tidigare stod det 3 000 / 6 000 / 8 000 kr per år för el / laddhybrid / övrigt, utan källa
// (kom in med TCO-kalkylatorn 2026-06-21) — ungefär dubbelt mot allt som publicerats, och en
// självladdande hybrid räknades som bensinbil fast den är dyrast att serva.
//
// År 1–3: VW, Kia och Volvo tar "från" 3 950–5 150 kr/år för bensinbil i serviceabonnemang
//   (Moveabout 2026-03-25), därav 4 000. Förhållandet mellan drivlinor ur Vi Bilägares snitt
//   för 3 år / 6 000 mil (2023-10): elbil 6 019, bensin/diesel drygt 9 000, hybrid och
//   laddhybrid över 13 000 kr — alltså 0,67 : 1 : 1,44. Elbilen sätts till 2 000 och inte
//   2 700, för abonnemangen 2026 ligger på 830–2 870 kr/år och KVD mäter 1 300–1 900.
// År 4–5: KVD + Autoexperten 2026-05-19 (årsmodell 2021–22, 4 500 mil, kommande tre år):
//   median elbil 1 700, bensin/diesel 4 000, laddhybrid 4 100 kr/år. Därtill slitdelar ur
//   Moveabout 2026: bromsskivor + belägg 4 000–6 000 kr (5 000, en gång, fördelat på två år)
//   för allt utom elbilen, vars regenerering sparar bromsarna — elbilen får AC-servicen
//   (1 595 kr, en gång) i stället.
var CA_SERVICE_AR_1_3 = { el: 2000, bensin: 4000, hybrid: 5800 };
var CA_SERVICE_AR_4_5 = { el: 1700, bensin: 4000, hybrid: 4100 };
var CA_SLITDELAR_AR_4_5 = { el: 800, bensin: 2500, hybrid: 2500 };

// Vi Bilägares snitt per märke, 3 år / 6 000 mil på märkesverkstad, minst fem testade modeller
// per märke (2024-01-03). Snittet över alla 19 är 10 176 kr.
//
// Tabellen blandar märke och drivlina: Toyota är dyrt delvis för att det säljer hybrider, Tesla
// billigt för att det bara säljer elbilar. Drivlinan räknas redan i grundbeloppet, så faktorn
// är ROTEN ur kvoten mot snittet — halva utslaget, så samma skillnad inte räknas två gånger.
// Toyota blir 1,19 i stället för 1,41, Audi 0,83 i stället för 0,68. Märken som saknas
// (MG, BYD, Polestar, Cupra, Lynk & Co …) får 1, alltså rent drivlinesnitt.
var CA_SERVICE_MARKE = {
  'audi': 6960, 'renault': 7310, 'tesla': 7369, 'bmw': 8037, 'nissan': 8093,
  'skoda': 8332, 'seat': 8420, 'opel': 8909, 'volkswagen': 9128, 'citroen': 9821,
  'mazda': 10085, 'honda': 10451, 'hyundai': 11044, 'mercedes': 11966, 'volvo': 12089,
  'ford': 12768, 'kia': 13671, 'toyota': 14356, 'peugeot': 14541
};
var CA_SERVICE_MARKE_SNITT = 10176;
var CA_SERVICE_MARKE_ALIAS = { 'vw': 'volkswagen', 'škoda': 'skoda', 'citro\xebn': 'citroen', 'mercedes-benz': 'mercedes' };

// Märkets faktor ur kortets rubrik ("Volkswagen ID.4 Pro (2023)"), 1 när märket saknas.
function caServiceMarkesfaktor(title) {
  var ord = String(title || '').trim().toLowerCase().split(/\s+/)[0] || '';
  ord = CA_SERVICE_MARKE_ALIAS[ord] || ord;
  var kr = CA_SERVICE_MARKE[ord];
  return kr ? Math.sqrt(kr / CA_SERVICE_MARKE_SNITT) : 1;
}

// Drivlinan för servicen: 'el', 'hybrid' (även laddhybrid) eller 'bensin' (även diesel).
function caServiceDrivlina(r) {
  if (r.evSpec) return r.evSpec.carType === 'PHEV' ? 'hybrid' : 'el';
  if (r.fuelSpec && /hybrid/i.test(r.fuelSpec.fuel || '')) return 'hybrid';
  return 'bensin';
}

// Fem års service + slitdelar i kr. Källornas körsträcka är 6 000 mil på tre år, alltså
// 2 000 mil/år; under det styr tiden intervallen, över det skalar kostnaden med milen.
function caServiceCost(r, kmPerYear) {
  var dl = caServiceDrivlina(r);
  var marke = caServiceMarkesfaktor(r.title);
  var mil = Math.max(1, (kmPerYear || 15000) / 20000);
  var ar13 = CA_SERVICE_AR_1_3[dl] * marke * mil * 3;
  var ar45 = (CA_SERVICE_AR_4_5[dl] * marke + CA_SLITDELAR_AR_4_5[dl]) * mil * 2;
  return ar13 + ar45;
}

function caTcoCalc(r, kmPerYear) {
  var price = caParsePrice(r.price);
  if (!price) return null;
  var km = kmPerYear || 15000;
  var years = 5;
  var isEv   = r.evSpec && r.evSpec.carType !== 'PHEV';
  var isPhev = r.evSpec && r.evSpec.carType === 'PHEV';

  // Drivmedelskostnad
  var fuelCost = 0;
  if (isEv && r.evSpec.batteryKwh > 0 && r.evSpec.wltpKm > 0) {
    var kwhPerKm = r.evSpec.batteryKwh / r.evSpec.wltpKm;
    fuelCost = kwhPerKm * km * years * 1.5;
  } else if (isPhev) {
    // el: 0.20 kWh/km × km × 0.5 × years × 1.50 kr/kWh
    // bensin: ~4.5 l/100km × (km×0.5/100) × years × dagsaktuellt bensinpris
    fuelCost = (0.20 * km * 0.5 * years * 1.5) + (4.5 * (km * 0.5 / 100) * years * CA_FUEL_PRICES.bensin);
  } else if (r.fuelSpec && r.fuelSpec.consumptionLiterPerMil > 0) {
    // AI returnerar l/100km trots fältnamnet "PerMil"
    var fuelPrice = caIsDiesel(r.fuelSpec) ? CA_FUEL_PRICES.diesel : CA_FUEL_PRICES.bensin;
    fuelCost = r.fuelSpec.consumptionLiterPerMil * (km / 100) * years * fuelPrice;
  } else {
    fuelCost = 6.5 * (km / 100) * years * CA_FUEL_PRICES.bensin; // schablonbensin 6.5 l/100km
  }

  // Servicekostnad — källorna och modellen står vid caServiceCost
  var serviceCost = caServiceCost(r, km);

  // Värdeminskning (billiga begagnade tappar ~40% i värde, dyra nya ~52–58%)
  var deprRate = isEv ? 0.58 : price < 80000 ? 0.35 : price < 150000 ? 0.42 : 0.52;
  var depreciation = price * deprRate;

  // Fordonsskatt + försäkring (halvförsäkring)
  var taxCost       = caVehicleTaxPerYear(r) * years;
  var insuranceCost = caInsurancePerYear(r) * years;

  var total = Math.round((fuelCost + serviceCost + depreciation + taxCost + insuranceCost) / 1000) * 1000;
  return {
    total:       total,
    fuel:        Math.round(fuelCost / 1000) * 1000,
    service:     Math.round(serviceCost / 1000) * 1000,
    depreciation:Math.round(depreciation / 1000) * 1000,
    tax:         Math.round(taxCost / 1000) * 1000,
    insurance:   Math.round(insuranceCost / 1000) * 1000,
    perMonth:    Math.round(total / (years * 12) / 100) * 100
  };
}

function caParseLeaseMonthly(priceStr) {
  if (!priceStr) return 0;
  if (!/m[åa]n/i.test(priceStr)) return 0;
  var s = priceStr.replace(/[\s ]/g, '').replace(/kr\/m[åa]n/gi, '').replace(/\/m[åa]n/gi, '').replace(/kr/gi, '');
  var m = s.match(/(\d+)[–\-—](\d+)/);
  if (m) return (parseInt(m[1]) + parseInt(m[2])) / 2;
  m = s.match(/(\d{3,6})/);
  return m ? parseInt(m[1]) : 0;
}

/**
 * Månadskostnad för leasing, i tur och ordning: riktiga leasingannonser (blocketPrice är
 * kr/mån i leasingläge sedan backend hämtar sales_form=5), annars AI:ns kr/mån-pris.
 *
 * Tidigare fanns ett tredje steg: listpris/85, backendens leasingfaktor baklänges. Det var en
 * påhittad siffra utan källa — en Škoda Enyaq iV 80 (2023) fick "~2 000 kr/mån" räknat på ett
 * begagnatpris, för en bil som inte ens går att privatleasa. Finns ingen leasinguppgift ska
 * kortet säga det, inte räkna fram ett tal.
 */
function caLeaseMonthlyEstimate(r) {
  var fromAds = caParseLeaseMonthly(r.blocketPrice);
  if (fromAds) return Math.round(fromAds / 100) * 100;
  var direct = caParseLeaseMonthly(r.price);
  return direct ? Math.round(direct / 100) * 100 : 0;
}

function caTcoLeasingCalc(r, kmPerYear, monthlyFallback) {
  var monthly = caLeaseMonthlyEstimate(r) || monthlyFallback || 0;
  if (!monthly || monthly < 500) return null;
  var km = kmPerYear || 15000;
  var years = 5;
  var isEv   = r.evSpec && r.evSpec.carType !== 'PHEV';
  var isPhev = r.evSpec && r.evSpec.carType === 'PHEV';

  var fuelCost = 0;
  if (isEv && r.evSpec.batteryKwh > 0 && r.evSpec.wltpKm > 0) {
    fuelCost = (r.evSpec.batteryKwh / r.evSpec.wltpKm) * km * years * 1.5;
  } else if (isPhev) {
    fuelCost = (0.20 * km * 0.5 * years * 1.5) + (4.5 * (km * 0.5 / 100) * years * CA_FUEL_PRICES.bensin);
  } else if (r.fuelSpec && r.fuelSpec.consumptionLiterPerMil > 0) {
    var fp = caIsDiesel(r.fuelSpec) ? CA_FUEL_PRICES.diesel : CA_FUEL_PRICES.bensin;
    fuelCost = r.fuelSpec.consumptionLiterPerMil * (km / 100) * years * fp;
  } else {
    fuelCost = 6.5 * (km / 100) * years * CA_FUEL_PRICES.bensin;
  }

  var leaseCost = monthly * 12 * years;
  var total = Math.round((leaseCost + fuelCost) / 1000) * 1000;
  return {
    total:    total,
    lease:    Math.round(leaseCost / 1000) * 1000,
    fuel:     Math.round(fuelCost / 1000) * 1000,
    monthly:  monthly,
    perMonth: Math.round(total / (years * 12) / 100) * 100
  };
}

function caTcoDot(perMonth) {
  var color, glow, label;
  if (perMonth <= 4500)      { color = '#22c55e'; glow = '#22c55e66'; label = 'L\xe5g TCO'; }
  else if (perMonth <= 8000) { color = '#eab308'; glow = '#eab30866'; label = 'Medel TCO'; }
  else                       { color = '#ef4444'; glow = '#ef444466'; label = 'H\xf6g TCO'; }
  return '<span title="' + label + '" style="display:inline-block;width:10px;height:10px;border-radius:50%;' +
    'background:' + color + ';box-shadow:0 0 7px ' + glow + ';margin-left:7px;vertical-align:middle;flex-shrink:0"></span>';
}

function caTcoHtml(r, kmPerYear) {
  function kr(n) { return n.toLocaleString('sv-SE') + ' kr'; }
  function panel(rubrik, tco, delar, not) {
    var summa = delar.reduce(function(a, d) { return a + d[2]; }, 0);
    return '<section class="ca-tco ca-platta">' +
      '<svg class="ca-tco-ring" viewBox="0 -4 200 142" aria-hidden="true" focusable="false">' + caRing3d(delar.map(function(d, n) { return { andel: d[2] / summa, farg: d[0], text: d[1] + ': ' + kr(d[2]), nr: n }; })) + '</svg>' +
      '<div class="ca-tco-text"><span class="ca-section-label">' + rubrik + '</span><strong>~' + kr(tco.total) + caTcoDot(tco.perMonth) + '</strong>' +
        '<span class="ca-tco-rad" aria-live="polite" data-fore="ungefär ' + kr(tco.perMonth) + '/mån">ungefär ' + kr(tco.perMonth) + '/mån</span></div>' +
      '<div class="ca-tco-delar">' + delar.map(function(d, n) {
        return '<button type="button" data-n="' + n + '" aria-pressed="false" data-kr="' + d[1] + ' ' + kr(d[2]) + '" style="--s:' + d[0] + '">' + d[1] + '</button>';
      }).join('') + '<small>' + not + '</small></div></section>';
  }
  var drivmedel = r.evSpec && r.evSpec.carType !== 'PHEV' ? 'Laddning' : 'Drivmedel';
  if (caIsLeasing) {
    var tcoL = caTcoLeasingCalc(r, kmPerYear, parseInt(document.getElementById('ca-budget-slider').value) || 0);
    return !tcoL ? '' : panel('Leasing i 5 år', tcoL, [['#8b5cf6', 'Leasingavgifter', tcoL.lease], ['#f97316', drivmedel, tcoL.fuel]],
      'Service och försäkring ingår ofta i leasing.');
  }
  var tco = caTcoCalc(r, kmPerYear);
  return !tco ? '' : panel('Kostnad i 5 år', tco, [['#8b5cf6', 'Värdeminskning', tco.depreciation], ['#f97316', drivmedel, tco.fuel],
    ['#38bdf8', 'Service och slitdelar', tco.service], ['#22c55e', 'Fordonsskatt', tco.tax], ['#ec4899', 'Halvförsäkring', tco.insurance]],
    'Uppskattning. Tryck på en del för beloppet.');
}

function caFallbackCopy(text) {
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
  document.body.appendChild(ta);
  ta.focus(); ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
}

function caCopyResult() {
  var cards = document.querySelectorAll('.ca-card');
  var lines = ['Mina bilrekommendationer – elitrobban.se/bilradgivning\n'];
  cards.forEach(function(card, i) {
    var title = card.querySelector('h3') ? card.querySelector('h3').textContent : '';
    var prisfalt = card.querySelector('.ca-price') || document.querySelector('#ca-scenkort-' + card.id.replace('ca-kort-', '') + ' .ca-scen-pris b'), price = prisfalt ? prisfalt.textContent : '';
    var pros = Array.from(card.querySelectorAll('.ca-pros li')).map(function(li) {
      return '  ✓ ' + li.textContent.trim();
    }).join('\n');
    var con = card.querySelector('.ca-con') ? '⚠ ' + card.querySelector('.ca-con').textContent.trim() : '';
    lines.push((i + 1) + '. ' + title + '\n' + price + '\n' + pros + '\n' + con);
  });
  var text = lines.join('\n\n');
  var btn = document.getElementById('ca-copy-btn');
  function confirm() {
    btn.textContent = '✓ Kopierat!'; btn.classList.add('copied');
    setTimeout(function() { btn.textContent = 'Kopiera lista'; btn.classList.remove('copied'); }, 2500);
  }
  if (navigator.clipboard) { navigator.clipboard.writeText(text).then(confirm).catch(function() { caFallbackCopy(text); confirm(); }); }
  else { caFallbackCopy(text); confirm(); }
}

function caShareSearch() {
  var params = new URLSearchParams({
    budget:     document.getElementById('ca-budget-slider').value,
    category:   document.getElementById('ca-category').value,
    charger:    document.getElementById('ca-charger').value,
    km:         document.getElementById('ca-km').value,
    usage:      document.getElementById('ca-usage').value,
    passengers: document.getElementById('ca-passengers').value,
    newcar:     caIsNewCar() ? 'true' : 'false',
    fuelType:     document.getElementById('ca-fuel').value,
    transmission: (function(){ var t = document.getElementById('ca-transmission'); return t ? t.value : 'spelar ingen roll'; })(),
    budgetMode:   caIsLeasing ? 'leasing' : 'köp',
    maxage:       (function(){ var el = document.getElementById('ca-maxage'); return el ? el.value : ''; })(),
    // Utan den här raden tappar en delad länk bagagekravet, och mottagaren får en ANNAN sökning
    // än avsändaren gjorde — tyst, eftersom formuläret ser rätt ut och bara resultatet skiljer.
    // Samma asymmetri fanns åt andra hållet i caReadUrlParams.
    cargo:        (function(){ var c = document.getElementById('ca-cargo'); return c ? c.value : '0'; })()
  });
  var url = window.location.origin + window.location.pathname + '?' + params.toString();
  var btns = [document.getElementById('ca-share-search-btn'), document.getElementById('ca-share-result-btn')];
  function confirmBtn(btn) {
    if (!btn) return;
    var orig = btn.textContent;
    btn.textContent = '✓ L\xe4nk kopierad!'; btn.classList.add('copied');
    setTimeout(function() { btn.textContent = orig; btn.classList.remove('copied'); }, 2500);
  }
  var clicked = event && event.target ? event.target : btns[0];
  if (navigator.share) {
    navigator.share({ title: 'AI Bilr\xe5dgivning', url: url }).catch(function() {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(function() { confirmBtn(clicked); }).catch(function() { caFallbackCopy(url); confirmBtn(clicked); });
  } else {
    caFallbackCopy(url); confirmBtn(clicked);
  }
}

// ── Avsvalningen efter en sökning ────────────────────────────────────────────
// Knappen var låst UNDER sökningen men släpptes i samma sekund som svaret kom, och då
// klickar man igen. Groqs minuttak är per modell och kedjan har tre, men EN sökning kan
// kosta flera anrop (fallback vid 429, reservmodellen vid parse- eller regelfel, plus
// budget- och regelomförsöken) — två-tre klick i rad tömmer alltså hela kedjan, och
// eftersom varje fallbacksteg är en egen rundtur till Groq slog klienttimeouten till innan
// felet ens hann formuleras. Användaren fick "timeout" när svaret var "vänta 20 sekunder".
//
// Nedräkningen är därför inte en artighet utan spärren: det andra klicket kan inte inträffa.
// Vid ett AI-tak räknar den ner exakt så länge Groq själv säger (retryAfterSeconds), annars
// den korta grundtiden nedan.
var CA_COOLDOWN_SECONDS = 12;
var caCooldownTimer = null;

function caKnappNedrakning(btn, sekunder, etikett) {
  if (caCooldownTimer) { clearInterval(caCooldownTimer); caCooldownTimer = null; }
  var kvar = Math.max(1, Math.round(sekunder || 0));
  btn.disabled = true;
  btn.textContent = etikett + ' ' + kvar + ' s…';
  caCooldownTimer = setInterval(function () {
    kvar--;
    if (kvar <= 0) {
      clearInterval(caCooldownTimer);
      caCooldownTimer = null;
      btn.disabled = false;
      btn.textContent = caSokIgenText();
      // Har användaren ändrat något medan den räknade ner ska knappen säga "Uppdatera
      // resultat" — caCheckChanges vet, och den avstod just för att nedräkningen ägde texten.
      caCheckChanges();
      return;
    }
    btn.textContent = etikett + ' ' + kvar + ' s…';
  }, 1000);
}

/**
 * Låter ljuset svepa genom Demo-raden och elbilspromon när de kommer i bild.
 *
 * <p>Svepet går EN gång per sidladdning. En slinga i ögonvrån blir en flimrande skylt; ett
 * svep som passerar precis när raden dyker upp läser i stället som att raden slås på.
 *
 * <p><b>Varför en observatör och inte bara vid start.</b> På en telefon ligger promon ofta
 * redan under vikningen när sidan laddas, och ett svep man aldrig ser är samma sak som inget
 * svep. Tröskeln 0,35 gör att raden måste vara påtagligt i bild — annars fyrar den av när
 * bara överkanten skymtar, och rörelsen är över innan man hunnit titta.
 *
 * <p>Faller tillbaka på att bara sätta klassen direkt om {@code IntersectionObserver} saknas,
 * och hoppar över hela effekten vid reduced motion.
 */
/**
 * Pausar allt dekorativt när heron rullat ur bild.
 *
 * <p>Ringarna, auroran, vägscenen och glöden snurrade vidare medan besökaren läste
 * resultaten längre ned. Uppmätt med 4x strypt CPU kostade ringar + glöd + hue 20 fps
 * (32,3 mot 52,6) medan de syntes — och exakt lika mycket när ingen såg dem.
 *
 * <p>Marginalen gör att de vaknar strax INNAN heron kommer tillbaka i bild: en ring som
 * startar mitt i bilden läser som ett hack, inte som liv.
 *
 * <p>Saknas {@code IntersectionObserver} händer ingenting — då är allt igang som förut,
 * vilket är rätt fallback för en ren optimering.
 */
function caVilaUtanforBild() {
  try {
    if (!('IntersectionObserver' in window)) return;
    var hero = document.getElementById('ca-hero');
    if (!hero) return;
    var obs = new IntersectionObserver(function (poster) {
      poster.forEach(function (p) {
        p.target.classList.toggle('ca-vilar', !p.isIntersecting);
      });
    }, { rootMargin: '150px' });
    obs.observe(hero);
  } catch (e) {
    try { console.warn('CarAdvice: vilolaget kunde inte kopplas', e); } catch (x) {}
  }
}

/**
 * Pausar det dekorativa medan sidan scrollas (2026-09-27).
 *
 * <p>Vilolägesskyddet ovan hjälper bara när toppytan är UR bild. Hacket kändes när den var i
 * bild: vägscenens ~30 animationer, auroran och ringarna ritades om i varje bildruta samtidigt
 * som sidan skulle flyttas. Klassen sätts EN gång när scrollningen börjar och tas bort EN gång
 * 150 ms efter att den slutat - inte per scrollhändelse, så stilomräkningen sker två gånger per
 * scroll och inte sextio. Lyssnaren är passive, så den kan aldrig själv fördröja scrollningen.
 */
function caPausVidScroll() {
  try {
    var rot = document.documentElement, timer = null;
    window.addEventListener('scroll', function () {
      if (!rot.classList.contains('ca-scrollar')) rot.classList.add('ca-scrollar');
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { rot.classList.remove('ca-scrollar'); timer = null; }, 150);
    }, { passive: true });
  } catch (_) { /* utan pausen scrollar sidan som förut */ }
}

function caSvepVidSyn() {
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var mal = ['ca-sub-bar', 'ca-ev-promo']
      .map(function (id) { return document.getElementById(id); })
      .filter(function (el) { return el && !el.classList.contains('ca-svept'); });
    if (!mal.length) return;
    if (!('IntersectionObserver' in window)) {
      mal.forEach(function (el) { el.classList.add('ca-svept'); });
      return;
    }
    var obs = new IntersectionObserver(function (poster) {
      poster.forEach(function (p) {
        if (!p.isIntersecting) return;
        p.target.classList.add('ca-svept');
        obs.unobserve(p.target); // en gång räcker
      });
    }, { threshold: 0.35 });
    mal.forEach(function (el) { obs.observe(el); });
  } catch (_) { /* utan svep ser raderna ut precis som förut */ }
}

/**
 * Byter ut den hemmagjorda Groq-plaketten mot Groqs egen.
 *
 * Den gamla var en {@code <span>} med en generisk blixt och texten "Drivs av Groq AI" — inte
 * Groqs märke, inte deras färg, och framför allt ingen länk. Deras dokumentation
 * (console.groq.com/docs/badge) ber om just tre saker: deras SVG oförändrad, en länk till
 * groq.com med {@code target="_blank"} och {@code rel="noopener noreferrer"}, och alt-texten
 * ordagrant. Nu uppfylls alla tre.
 *
 * <b>Varför i JS och inte bara i snippeten.</b> Sidan i WordPress är en manuell kopia som
 * släpar — den 2026-09-10 låg den en månad efter repot. Markupen finns därför på båda
 * ställena: i snippeten som facit, och här så att den WP-sida som INTE klistrats om ändå får
 * den riktiga badgen vid nästa sidladdning.
 *
 * Idempotent: har sidans egen markup redan bilden gör funktionen ingenting, så en omklistrad
 * sida inte får två badgar.
 */
function caGroqBadge() {
  var gammal = document.querySelector('.ca-groq-badge');
  if (!gammal || gammal.querySelector('.ca-groq-logo')) return;
  var lank = document.createElement('a');
  lank.className = 'ca-groq-badge';
  lank.href = 'https://groq.com';
  lank.target = '_blank';
  lank.rel = 'noopener noreferrer';
  var bild = document.createElement('img');
  bild.className = 'ca-groq-logo';
  // Bilden serveras av oss och inte av console.groq.com: en tredjepartsvärd som ligger nere
  // eller byter sökväg tar annars badgen med sig. CA_API_BASE pekar på samma värd som JS:en.
  bild.src = CA_API_BASE + '/powered-by-groq-dark.svg';
  bild.alt = 'Powered by Groq for fast inference.';
  bild.width = 53;
  bild.height = 32;
  lank.appendChild(bild);
  gammal.parentNode.replaceChild(lank, gammal);
}

/**
 * Rullar ned till snurran när sökningen startar.
 *
 * Knappen sitter längst ned i ett formulär som är över tusen pixlar högt, och laddaren ritas
 * NEDANFÖR den. På en vanlig skärm hamnade den därför under vikningen: man tryckte, ingenting
 * syntes hända, och de sekunder AI:n tänker såg ut som en död sida.
 *
 * Rullar bara när det behövs. Ligger snurran redan helt i bild står sidan still — att rycka
 * till i en vy användaren redan tittar på är värre än att låta bli. Marginalen på 24 px gör att
 * en snurra som nätt och jämnt skymtar i underkanten ändå räknas som dold.
 *
 * Följer prefers-reduced-motion: samma slutdestination, men utan den glidande rörelsen.
 */
function caScrollaTillLastning(el) {
  if (!el) return;
  try {
    var r = el.getBoundingClientRect();
    var h = window.innerHeight || document.documentElement.clientHeight;
    if (r.top >= 0 && r.bottom <= h - 24) return;
    var stilla = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: stilla ? 'auto' : 'smooth', block: 'center' });
  } catch (_) { /* en utebliven rullning får aldrig fälla sökningen */ }
}

/**
 * Bilarna man redan fått på samma sökning. De skickas med nästa gång, så att "Sök igen" ger nya bilar i
 * stället för samma svar. Samma sökning är samma kategori, budget, drivmedel och köpsätt. Glöms efter ett dygn.
 */
var CA_VISADE_KEY = 'ca_visade_bilar', CA_VISADE_MS = 24 * 60 * 60 * 1000;
function caSokNyckel(p) { return [p.carCategory, p.budget, p.fuelType, p.budgetType, p.newCar].join('|'); }
function caVisadeBilar(p) {
  try {
    var v = JSON.parse(localStorage.getItem(CA_VISADE_KEY) || 'null');
    return v && v.nyckel === caSokNyckel(p) && Date.now() - v.tid < CA_VISADE_MS && Array.isArray(v.bilar) ? v.bilar : [];
  } catch (e) { return []; }
}
function caSparaVisade(p, bilar) {
  try { localStorage.setItem(CA_VISADE_KEY, JSON.stringify({ nyckel: caSokNyckel(p), tid: Date.now(), bilar: bilar.slice(-60) })); } catch (e) { /* privat läge: då kan samma bilar komma igen */ }
}
function caSokIgenText() { return 'Visa nya förslag →'; }

/** Raden ovanför korten: att man kan få nya bilar, när de är slut, och elbilspremien när en elbil är med. */
function caRitaOmgang(recs, omgang, slut, sokt) {
  var host = document.getElementById('ca-cards'), gammal = document.getElementById('ca-omgang');
  if (gammal) gammal.remove();
  if (!host) return;
  var el = document.createElement('div'), elbil = recs.some(function(r) { return r.evSpec && r.evSpec.carType !== 'PHEV'; });
  // Nybil och leasing har inga begagnatpriser att fylla på ur, och ligger korten över budgeten finns inget mer inom den
  var fler = sokt && !slut && recs.length && recs.length < CA_MAX_FORSLAG && !sokt.newCar && sokt.budgetType !== 'leasing' && !caBudgetShortfall;
  el.id = 'ca-omgang';
  el.innerHTML = '<p>' + (slut
      ? (recs.length ? 'Nu har du sett de flesta bilar som passar.' : '<strong>Du har sett alla bilar vi hittar för de här valen.</strong>') + ' Nästa sökning börjar om från början. Ändra budgeten eller kategorin för att se andra bilar.'
      : (omgang > 1 ? '<strong>Här är nya förslag.</strong> ' : '') + (fler ? 'Vill du ha fler att välja på för samma pengar?' : 'Vill du se andra bilar för samma pengar? Tryck på Visa nya förslag.')) + '</p>' +
    (fler ? '<div class="ca-fler"><button type="button">Visa fem till</button><span role="status"></span></div>' : '') +
    (elbil ? '<p><strong>Byter du till elbil?</strong> Hushåll på landsbygden med lägre inkomst kan få upp till 64 800 kr i elbilspremie, även för en begagnad elbil. <a href="https://www.naturvardsverket.se/bidrag/elbilspremien" target="_blank" rel="noopener">Se om du kan få den</a></p>' : '');
  host.parentNode.insertBefore(el, host);
  if (fler) el.querySelector('button').addEventListener('click', function() { caVisaFemTill(sokt, recs, el); });
}

/** Så många bilar får stå bredvid varandra. Fler än så går inte att överblicka. */
var CA_MAX_FORSLAG = 20;

/** Fem bilar till efter dem som redan visas, ur våra prismätningar. AI:n är inte inblandad, så det går fort. */
async function caVisaFemTill(sokt, recs, rad) {
  var knapp = rad.querySelector('button'), besked = rad.querySelector('[role=status]');
  var visade = (sokt.undvik || []).concat(recs.map(function(r) { return r.title; }));
  knapp.disabled = true;
  knapp.textContent = 'Letar…';
  besked.textContent = '';
  function klar(text, igen) {
    besked.textContent = text;
    knapp.disabled = false;
    knapp.textContent = 'Visa fem till';
    knapp.hidden = !igen;
  }
  var headers = { 'Content-Type': 'application/json' }, token = localStorage.getItem('ca_token');
  if (token) headers['Authorization'] = 'Bearer ' + token;
  try {
    var r = await fetch(CA_API_BASE + '/api/recommend/fler', { method: 'POST', headers: headers, body: JSON.stringify(Object.assign({}, sokt, { undvik: visade.slice(-60) })) });
    var d = await r.json();
    if (caCurrentRecs !== recs) return;   // en ny sökning hann före
    if (!d.success) { klar(d.error || 'Det gick inte att hämta fler bilar just nu.', !d.rateLimited); return; }
    caUpdateSubBar(!!d.subscriber, !!d.subscriber || !!d.loggedIn, d.subscriber ? null : d.remainingSearches);
    if (!d.recommendations.length) { klar('Det finns inga fler bilar som passar. Ändra budgeten eller årsmodellen för att se andra.', false); return; }
    var alla = recs.concat(d.recommendations);
    caRenderCards(alla, recs.length);
    caCurrentRecs = alla;
    caRitaOmgang(alla, 1, false, sokt);
    caSparaVisade(sokt, visade.concat(d.recommendations.map(function(x) { return x.title; })));
    caSaveHistory(alla);
  } catch (e) {
    if (caCurrentRecs === recs) klar('Det gick inte att nå servern. Försök igen.', true);
  }
}

/** Spelar man medan bilarna blir klara får man välja att köra vidare. Svaret läses först, så att inget går förlorat under tiden. */
async function caVantaPaSpelet(r) {
  var spel = window.caDrom3d && window.caDrom3d.klarMedSok;
  if (!r.ok || !spel) return r;
  var text = await r.text(), d = null;
  try { d = JSON.parse(text); } catch (e) { /* felet visas som vanligt */ }
  var korning = d && d.success && d.recommendations && d.recommendations.length ? window.caDrom3d.klarMedSok() : null;
  if (korning) {
    clearInterval(caLoadingInterval);
    document.getElementById('ca-loader-text').textContent = 'Dina bilar är klara. De visas när du har kört färdigt.';
    await korning;
  }
  return new Response(text, { status: r.status, headers: { 'Content-Type': 'application/json' } });
}

async function caGetRecommendation() {
  var btn = document.getElementById('ca-btn');
  var loader = document.getElementById('ca-loader');
  var results = document.getElementById('ca-results');
  var divider = document.getElementById('ca-divider');

  btn.disabled = true;
  btn.textContent = 'H\xe4mtar…';
  document.getElementById('ca-copy-btn').style.display = 'none';
  document.getElementById('ca-share-result-btn').style.display = 'none';
  document.getElementById('ca-cache-badge').style.display = 'none';
  document.getElementById('ca-history-badge').style.display = 'none';
  divider.style.display = 'block';
  results.style.display = 'block';
  document.getElementById('ca-cards').innerHTML = caSkeletonHTML();
  // Förra sökningens jämförelse får inte ligga kvar under de nya bilarna
  var gammalJamforelse = document.getElementById('ca-compare'), gammaltVal = document.getElementById('ca-cmp-val');
  if (gammalJamforelse) gammalJamforelse.innerHTML = '';
  if (gammaltVal) gammaltVal.remove();
  loader.style.display = 'block';
  caStartLoadingText();
  caScrollaTillLastning(loader);

  var fuelVal = document.getElementById('ca-fuel').value;
  caCurrentKm = parseInt(document.getElementById('ca-km').value) * 10;
  caCurrentCategory = document.getElementById('ca-category').value;
  var payload = {
    budget:      parseInt(document.getElementById('ca-budget-slider').value),
    carCategory: document.getElementById('ca-category').value,
    hasCharger:  document.getElementById('ca-charger').value === 'true',
    kmPerYear:   caCurrentKm,
    usage:       document.getElementById('ca-usage').value,
    passengers:  parseInt(document.getElementById('ca-passengers').value),
    newCar:      caIsNewCar(),
    fuelType:     fuelVal,
    transmission: (function(){ var t = document.getElementById('ca-transmission'); return t ? t.value : 'spelar ingen roll'; })(),
    budgetType:   caIsLeasing ? 'leasing' : 'köp',
    maxAgeYears:  caMaxAgeYears(),
    minCargoLiters: caCargoValue()
  };
  var visade = caVisadeBilar(payload);
  if (visade.length) payload.undvik = visade;
  var gammalOmgang = document.getElementById('ca-omgang');
  if (gammalOmgang) gammalOmgang.remove();

  // Höjt från 35 s till 75 s 2026-08-28. En sökning är inte ETT anrop: kedjan provar tre
  // modeller i tur och ordning vid 429, servern kan dessutom sova upp till 25 s när alla tre
  // är fulla, och ovanpå det ligger reservmodellen och budget-/regelomförsöken. 35 s räckte
  // inte för den kedjan, så den vanligaste "timeouten" var i själva verket en väntan som
  // klienten klippte av — användaren fick "servern svarade inte" när svaret var "vänta".
  // Taket måste alltså vara större än serverns paus plus rundturerna, annars byter man bara
  // ett ärligt besked mot ett missvisande.
  var controller = new AbortController();
  var timeoutId = setTimeout(function() { controller.abort(); }, 75000);
  var caToken = localStorage.getItem('ca_token') || '';
  var headers = { 'Content-Type': 'application/json' };
  if (caToken) headers['Authorization'] = 'Bearer ' + caToken;

  try {
    var r = await fetch(CA_API_BASE + '/api/recommend', {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    r = await caVantaPaSpelet(r);
    caStopLoadingText();
    loader.style.display = 'none';

    if (r.status === 429) {
      // Servern vet de riktiga gränserna och pekar redan på nästa steg i trappan — läs dess
      // text i stället för att upprepa en siffra här. Ett trasigt svar får inte fälla rutan.
      var kvotData = null, kvotSvar = null;
      try { kvotData = await r.json(); kvotSvar = kvotData && kvotData.error; } catch (e) { /* rubriken faller tillbaka */ }

      // TVÅ HELT OLIKA 429. `aiBusy` är Groqs minuttak — det släpper av sig självt och har
      // inget med användarens pott att göra. Att svara på det med prenumerationsrutan vore
      // både fel och oärligt: pengar hjälper inte mot ett tak som lyfter om 20 sekunder.
      if (kvotData && kvotData.aiBusy) {
        document.getElementById('ca-rate-limit-box').style.display = 'none';
        document.getElementById('ca-cards').innerHTML =
          '<div class="ca-card"><div class="ca-raw">⏳ ' +
          caEsc(kvotSvar || 'AI-tj\xe4nsten \xe4r upptagen just nu — f\xf6rs\xf6k strax igen.') +
          '</div></div>';
        caKnappNedrakning(btn, kvotData.retryAfterSeconds || CA_COOLDOWN_SECONDS, 'V\xe4nta');
        return;
      }

      document.getElementById('ca-cards').innerHTML = '';
      caFyllKvotrutan(kvotSvar);
      document.getElementById('ca-rate-limit-box').style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Prenumerera och s\xf6k →';
      return;
    }

    document.getElementById('ca-rate-limit-box').style.display = 'none';
    var d = await r.json();

    if (d.success && d.recommendations) {
      // Sätts före renderingen: caRenderCards ritar banderollen ovanför korten
      caBudgetShortfall = d.budgetShortfallFromKr || null;
      caNarrowCriteria = d.narrowCriteria || null;
      caShortfallBudget = payload.budget;
      caShortfallMaxAge = payload.maxAgeYears;
      caShortfallNewCar = !!payload.newCar;
      caShortfallPayload = payload;
      caRenderCards(d.recommendations);
      caCurrentRecs = d.recommendations;
      caRitaOmgang(d.recommendations, visade.length ? 2 : 1, !!d.slutPaNya, payload);
      caSparaVisade(payload, d.slutPaNya ? [] : visade.concat(d.recommendations.map(function(r) { return r.title; })));
      document.getElementById('ca-copy-btn').style.display = 'inline-block';
      document.getElementById('ca-share-result-btn').style.display = 'inline-block';
      caShowSaveBtn(true);
      if (d.cached) {
        var age = d.cachedAgeMinutes;
        var ageText = age < 1 ? 'precis' : age < 60 ? age + ' min sedan' : age < 2880 ? Math.floor(age / 60) + ' tim sedan' : Math.floor(age / 1440) + ' dagar sedan';
        var badge = document.getElementById('ca-cache-badge');
        badge.textContent = '⚡ Cachat svar (' + ageText + ')';
        badge.style.display = 'inline-block';
      }
      if (d.subscriber) caUpdateSubBar(true, false, null);
      else if (d.loggedIn) caUpdateSubBar(false, true, d.remainingSearches);
      else caUpdateSubBar(false, false, d.remainingSearches);
      caSaveHistory(d.recommendations);
    } else {
      document.getElementById('ca-cards').innerHTML =
        '<div class="ca-card"><div class="ca-raw">⚠️ ' + caEsc(d.error || 'Ok\xe4nt fel') + '</div></div>';
    }

    caHasSearched = true;
    caSnapshotValues();
    document.querySelectorAll('.ca-field.changed').forEach(function(f) { f.classList.remove('changed'); });
    btn.classList.remove('has-changes');
    // Ett cachat svar kostade inga Groq-tokens, alltså finns inget att svalna från — då vore
    // nedräkningen bara i vägen.
    if (d.cached) {
      btn.disabled = false;
      btn.textContent = caSokIgenText();
    } else {
      caKnappNedrakning(btn, CA_COOLDOWN_SECONDS, 'Klar om');
    }

  } catch (e) {
    clearTimeout(timeoutId);
    caStopLoadingText();
    loader.style.display = 'none';
    var msg = e.name === 'AbortError'
      ? '⏱ Servern svarade inte inom 75 sekunder – försök igen om en stund.'
      : '🔌 Kunde inte n\xe5 servern: ' + e.message;
    document.getElementById('ca-cards').innerHTML =
      '<div class="ca-card"><div class="ca-raw">' + msg + '</div></div>';
    // Även ett avbrutet försök har hunnit kosta tokens hos Groq — utan avsvalning klickar
    // man rakt in i taket som just fällde sökningen.
    caKnappNedrakning(btn, CA_COOLDOWN_SECONDS, 'F\xf6rs\xf6k igen om');
  }
}

function caOpenSubscribe() {
  window.open(CA_API_BASE + '/subscribe.html?from=bilradgivning', '_blank', 'width=480,height=650,resizable=yes');
}

/* Måste spegla CarController.SEARCHES_PER_HOUR. Baren räknar ner mot det här talet, så ändras
   gränsen i backend måste den ändras här. /api/search-status skickar numera med limit +
   period, och när de finns vinner de över konstanten nedan.

   Inloggade har en större pott sedan 2026-12-26, räknad per konto. Dygnstaken (100 och 300) står MEDVETET inte här — det är en
   kostnadsbroms mot skript, inte ett erbjudande, och en besökare når det aldrig. */
var CA_SEARCHES_PER_HOUR = 50, CA_SEARCHES_INLOGGAD = 100;

/* "Senast använda inställningar" återställs inte längre (2026-09-25): varje landning börjar
   på startläget, se caForvalStartlage. Båda generationerna av nyckeln städas bort så de inte
   ligger kvar som död data. Sparade sökningar och historiken har egna nycklar och rörs inte. */
(function caStadaGamlaPrefs() {
  try { localStorage.removeItem('ca-prefs'); localStorage.removeItem('ca-prefs-v2'); } catch (e) {}
})();

function caUpdateSubBar(isSubscriber, isLoggedIn, remaining, limit, period) {
  var bar = document.getElementById('ca-sub-bar');
  var title = document.getElementById('ca-sub-title');
  var desc = document.getElementById('ca-sub-desc');
  var loginLink = document.getElementById('ca-login-link');
  var prenBtn = document.getElementById('ca-prenumerera-btn');
  var emailEl = document.getElementById('ca-sub-email');
  var caEmail = localStorage.getItem('ca_email');

  if (!bar || !title || !desc || !prenBtn) return;
  // Tva lagen, inte ett: "borjar ta slut" och "ar slut" maste se olika ut, annars sager
  // signalen samma sak i bada och slutar betyda nagot.
  bar.classList.remove('ca-sub-bar-limited');
  bar.classList.remove('ca-sub-bar-slut');
  // Speglas av den runda 💳-knappen (caRundaKnappar): grön för prenumeranter.
  bar.classList.toggle('ca-sub-bar-prenumerant', !!isSubscriber);
  var slut = remaining === 0;
  if (isSubscriber) {
    title.textContent = '✓ Prenumerant';
    desc.textContent = ' – obegr\xe4nsade s\xf6kningar';
    prenBtn.style.display = 'none';
    loginLink.style.display = 'inline';
    loginLink.textContent = 'Konto';
    loginLink.href = CA_API_BASE + '/subscribe.html?from=bilradgivning';
    loginLink.dataset.action = 'subscribe';
    if (caEmail) { emailEl.textContent = caEmail; emailEl.style.display = 'inline'; }
  } else if (isLoggedIn || caEmail) {
    title.textContent = 'Inloggad';
    var inLim = limit || CA_SEARCHES_INLOGGAD;
    var inPer = (period === 'day') ? 'i dag' : 'denna timme';
    desc.textContent = remaining !== null ? ' – ' + remaining + ' av ' + inLim + ' s\xf6kningar kvar ' + inPer : ' – ' + inLim + ' s\xf6kningar per timme';
    if (remaining !== null && remaining <= 5) bar.classList.add('ca-sub-bar-limited');
    if (slut) bar.classList.add('ca-sub-bar-slut');
    prenBtn.style.display = 'inline-block';
    prenBtn.textContent = 'Prenumerera – 29\xa0kr/m\xe5n';
    loginLink.style.display = 'inline';
    loginLink.textContent = 'Logga ut';
    loginLink.href = '#';
    loginLink.dataset.action = 'logout';
    if (caEmail) { emailEl.textContent = caEmail; emailEl.style.display = 'inline'; }
  } else {
    title.textContent = 'Demo';
    var anonLim = limit || CA_SEARCHES_PER_HOUR;
    var anonPer = (period === 'day') ? 'i dag' : 'denna timme';
    // Nästa steg står med i baren, inte bara i väggen: den som ser "12 av 30 kvar" utan att
    // veta vad en prenumeration ger har ingen anledning att skaffa en. Sedan gratiskontot
    // avskaffades är det obegränsat som ÄR erbjudandet — inte en större gratispott.
    var anonKvar = remaining !== null
      ? ' – ' + remaining + ' av ' + anonLim + ' s\xf6kningar kvar ' + anonPer
      : ' – ' + anonLim + ' gratis s\xf6kningar per timme';
    desc.textContent = anonKvar + ' \xb7 prenumerant: obegr\xe4nsat';
    if (remaining !== null && remaining <= 2) bar.classList.add('ca-sub-bar-limited');
    if (slut) bar.classList.add('ca-sub-bar-slut');
    prenBtn.style.display = 'inline-block';
    prenBtn.textContent = 'Prenumerera / Logga in';
    loginLink.style.display = 'none';
    emailEl.style.display = 'none';
  }
  caUpdateEvPromo(isSubscriber);
}

/**
 * Vägen till elbilsassistenten ska synas för ALLA.
 *
 * Rutan var dold i två av tre grenar och visades bara för prenumeranter, så den som inte
 * betalade fick aldrig veta att assistenten fanns. Underrubriken sa dessutom "Ingår också i
 * din prenumeration", vilket läst av en utloggad är ett prisbesked och inte en inbjudan.
 *
 * Sedan 2026-08-22 behövs varken konto eller prenumeration för att använda den: 30 frågor i
 * timmen är gratis, obegränsat kräver prenumeration. Rubriken måste säga just det.
 *
 * Texten byggs från JS och inte i snippeten: WP-sidan är en manuell kopia, så en ändrad
 * text där syns inte förrän någon klistrar om blocket.
 */
function caUpdateEvPromo(isSubscriber) {
  var promo = document.getElementById('ca-ev-promo');
  if (!promo) return;
  promo.style.display = 'flex';
  var sub = promo.querySelector('.ca-ev-promo-sub');
  if (sub) sub.textContent = isSubscriber
    ? 'Ing\xe5r i din prenumeration'
    : 'Prova gratis – 30 fr\xe5gor i timmen, inget konto beh\xf6vs';
}

function caLogoutBar() {
  var token = localStorage.getItem('ca_token');
  fetch(CA_API_BASE + '/api/auth/logout', { method: 'POST', headers: { 'Authorization': 'Bearer ' + (token || '') } });
  localStorage.removeItem('ca_token'); localStorage.removeItem('ca_email'); localStorage.removeItem('ca_status');
  caUpdateSubBar(false, false, null);
}

// Tillbaka från Stripe-kassan: popupen hinner inte alltid skicka CA_SUBSCRIBED (kopplingen till
// den här sidan bryts på vägen via Stripe, och på mobilen är popupen en egen flik). Fråga
// servern igen när fliken blir synlig. Bara 401/403 loggar ut — en 502 under omdeploy ska inte
// kasta ut någon som just betalat.
document.addEventListener('visibilitychange', function() {
  if (document.visibilityState !== 'visible') return;
  var token = localStorage.getItem('ca_token');
  if (!token || localStorage.getItem('ca_status') === 'active') return;
  fetch(CA_API_BASE + '/api/auth/me', { headers: { 'Authorization': 'Bearer ' + token } })
    .then(function(r) {
      if (r.status === 401 || r.status === 403) {
        localStorage.removeItem('ca_token'); localStorage.removeItem('ca_email'); localStorage.removeItem('ca_status');
        caUpdateSubBar(false, false, null);
        return null;
      }
      return r.ok ? r.json() : null;
    }).then(function(d) {
      if (!d) return;
      localStorage.setItem('ca_status', d.subscriptionStatus || 'inactive');
      var active = d.subscriptionStatus === 'active';
      caUpdateSubBar(active, !active, null);
    }).catch(function() {});
});

window.addEventListener('focus', function() {
  if (localStorage.getItem('ca_scroll_to_app')) {
    localStorage.removeItem('ca_scroll_to_app');
    var el = document.getElementById('ca-wrap');
    if (el) setTimeout(function() { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 100);
  }
});

window.addEventListener('storage', function(ev) {
  if (ev.key === 'ca_status') {
    if (ev.newValue === null) {
      caUpdateSubBar(false, false, null);
    } else {
      var isActive = ev.newValue === 'active';
      caUpdateSubBar(isActive, !isActive, null);
    }
  }
});

window.addEventListener('message', function(ev) {
  if (!ev.data || !ev.data.type) return;
  // Avsändaren måste vara vårt eget API eller sidan själv. Meddelandet bär ett inloggnings-
  // token som skrivs rakt in i localStorage, så utan den här kontrollen kunde vilket annat
  // skript som helst på WordPress-sidan logga in en användare som någon annan. Kontrollen
  // blev nödvändig när länkarna till subscribe.html fick rel="opener".
  if (ev.origin !== CA_API_BASE && ev.origin !== window.location.origin) return;
  if (ev.data.type === 'CA_SCROLL_TO_APP') {
    var el = document.getElementById('ca-wrap');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  if (ev.data.type === 'CA_LOGIN' || ev.data.type === 'CA_SUBSCRIBED') {
    if (ev.data.token) localStorage.setItem('ca_token', ev.data.token);
    if (ev.data.email) localStorage.setItem('ca_email', ev.data.email);
    if (ev.data.status) localStorage.setItem('ca_status', ev.data.status);
    var isActive = ev.data.status === 'active';
    caUpdateSubBar(isActive, !isActive, null);
  }
  if (ev.data.type === 'CA_LOGOUT') {
    localStorage.removeItem('ca_token'); localStorage.removeItem('ca_email'); localStorage.removeItem('ca_status');
    caUpdateSubBar(false, false, null);
  }
});

// ── Fri bilj\xe4mf\xf6relse ─────────────────────────────────────────────────────────

var caFcLoading = false;

var caFcCarsFetched = false;
function caFcFetchCars() {
  if (caFcCarsFetched) return;
  caFcCarsFetched = true;
  var datalist = document.getElementById('ca-fc-datalist');
  fetch(CA_API_BASE + '/api/bilval')
    .then(function(r) { return r.json(); })
    .then(function(cars) {
      if (datalist) {
        datalist.innerHTML = cars.map(function(b) { return '<option value="' + caEsc(b.namn) + '">'; }).join('');
      }
    })
    .catch(function() {});
}

// ── Märkesväljaren i den fria jämförelsen ────────────────────────────────────
// Rutorna var fritextfält med en datalist på 815 bilnamn. En datalist visar bara det man
// redan börjat skriva, alltså måste man VETA vad bilen heter för att hitta den — och stavar
// man "Skoda" utan hake, eller "VW", får man inget. Samma två steg som Elbilsassistenten
// använder: märke först, modeller sedan.
//
// Fältet blir kvar och är fortfarande värdet. Väljaren skriver i det och lämnar datalisten
// orörd, så den som hellre skriver kan fortsätta göra det — och caFcCompare, som läser
// .value, behöver inte veta att något ändrats.
var caBilarCache = null;

// Samma märke stavas olika i källorna: "Skoda" och "Škoda", "MG4" och "MG MG4".
var CA_MARKE_NAMN = { skoda: 'Škoda', citroen: 'Citroën', mercedes: 'Mercedes-Benz', 'mercedes-benz': 'Mercedes-Benz',
  'lynk&co': 'Lynk & Co', lynk: 'Lynk & Co', range: 'Land Rover', land: 'Land Rover', alfa: 'Alfa Romeo', aston: 'Aston Martin' };

function caMarkeAv(namn) {
  var forsta = String(namn || '').trim().split(/\s+/)[0] || '';
  // Modellen sitter ihop med märket: MG4, MG5, Mazda3.
  var ihop = forsta.match(/^(MG|Mazda)\d/i);
  if (ihop) return /^mg/i.test(forsta) ? 'MG' : 'Mazda';
  return CA_MARKE_NAMN[forsta.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')] || forsta;
}

/** Bilens namn i väljaren, utan dubblerat märke: "MG MG4 XPOWER" blir "MG4 XPOWER". */
function caModellNamn(namn) {
  return String(namn).trim().replace(/^MG\s+(?=MG)/i, '').replace(/^mg(\d)/i, 'MG$1').replace(/^MG 4\b/, 'MG4');
}

/** Modellerna i ordning, och var bil en gång även när två källor stavar den olika. */
function caModellLista(bilar) {
  var sedda = {};
  return bilar.map(function(b) { return { namn: b, visa: caModellNamn(b) }; })
    .sort(function(a, b) { return a.visa.localeCompare(b.visa, 'sv', { numeric: true }) || a.namn.length - b.namn.length; })
    .filter(function(b) {
      var k = b.visa.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return sedda[k] ? false : (sedda[k] = true);
    });
}

/** Emblemet för ett MÄRKE (caEmblemHtml tar en biltitel). Tom sträng när filen saknas. */
function caMarkeEmblem(marke) {
  return caEmblemHtml(marke + ' x');
}

/** Batteri och räckvidd efter namnet i väljaren, som i elbilsappen. Tomt för bilar utan sladd. */
function caBilvalFakta(b) {
  if (!b || !(b.kwh > 0)) return '';
  return (/kwh/i.test(b.namn) ? '' : String(b.kwh).replace('.', ',') + ' kWh') +
    (b.km > 0 ? (/kwh/i.test(b.namn) ? '' : ' · ') + '~' + caMil(caVerkligKm({ wltpKm: b.km })) + ' mil' : '');
}

function caFcValjare(input) {
  if (!input || input.dataset.valjare) return;
  input.dataset.valjare = '1';
  input.setAttribute('readonly', 'readonly');   // panelen är vägen in; datalisten blir kvar för den som tar bort attributet
  input.style.cursor = 'pointer';

  // Panelen bor i <body>, inte bredvid fältet. Som barn till kortet hamnade den i samma
  // stackningssammanhang som sidans glaslager, och de målades ÖVER den: texten under lyste
  // igenom och klicken tog i fel element. Ett z-index räcker inte mot ett sammanhang som
  // ligger högre upp — elementet måste ut ur det.
  //
  // Priset är att positionen måste räknas fram, och att den måste räknas OM när sidan rullar.
  var rot = document.createElement('div');
  rot.className = 'ca-vp';
  (document.body || document.documentElement).appendChild(rot);
  rot.innerHTML = '<div class="ca-vp-panel" hidden>'
    + '<input type="text" class="ca-vp-sok" placeholder="Sök märke eller modell">'
    + '<div class="ca-vp-steg"><div class="ca-vp-marken"></div><div class="ca-vp-modeller"></div></div>'
    + '</div>';
  var panel = rot.querySelector('.ca-vp-panel');
  var sok = rot.querySelector('.ca-vp-sok');
  var steg = rot.querySelector('.ca-vp-steg');
  var gridEl = rot.querySelector('.ca-vp-marken');
  var listEl = rot.querySelector('.ca-vp-modeller');
  var marken = [], aktivt = null;

  function bygg(cars) {
    var karta = {};
    cars.forEach(function (namn) {
      var m = caMarkeAv(namn);
      var k = m.toLowerCase();
      if (!karta[k]) karta[k] = { stavning: {}, bilar: [] };
      karta[k].stavning[m] = (karta[k].stavning[m] || 0) + 1;
      karta[k].bilar.push(namn);
    });
    marken = Object.keys(karta).map(function (k) {
      var st = karta[k].stavning;
      var vanligast = Object.keys(st).sort(function (a, b) { return st[b] - st[a]; })[0];
      return { marke: vanligast, bilar: caModellLista(karta[k].bilar) };
    }).sort(function (a, b) { return a.marke.localeCompare(b.marke, 'sv'); });
  }

  function ritaMarken(f) {
    f = (f || '').trim().toLowerCase();
    var träffar = marken.filter(function (m) {
      if (!f) return true;
      if (f.length === 1) return m.marke.toLowerCase().charAt(0) === f;
      return m.marke.toLowerCase().indexOf(f) !== -1
        || m.bilar.some(function (b) { return b.visa.toLowerCase().indexOf(f) !== -1; });
    });
    gridEl.innerHTML = träffar.length
      ? '<div class="ca-vp-grid">' + träffar.map(function (m) {
          return '<button type="button" class="ca-vp-marke" data-marke="' + caEsc(m.marke) + '">'
            + (caMarkeEmblem(m.marke) || '<span class="ca-vp-mono">' + caEsc(m.marke.slice(0, 2).toUpperCase()) + '</span>')
            + '<span class="ca-vp-txt"><span class="ca-vp-namn">' + caEsc(m.marke) + '</span>'
            + '<span class="ca-vp-antal">' + m.bilar.length + (m.bilar.length === 1 ? ' modell' : ' modeller') + '</span></span>'
            + '</button>';
        }).join('') + '</div>'
      : '<div class="ca-vp-tom">Ingen bil matchar.</div>';
  }

  function ritaModeller(marke, f) {
    var g = marken.filter(function (m) { return m.marke === marke; })[0];
    if (!g) return;
    aktivt = marke;
    f = (f || '').trim().toLowerCase();
    var fakta = function (b) { return caBilvalFakta(caBilarCache && caBilarCache[b.namn]); };
    var lista = g.bilar.filter(function (b) { return !f || (b.visa + ' ' + fakta(b)).toLowerCase().indexOf(f) !== -1; });
    listEl.innerHTML = '<div class="ca-vp-back-rad"><button type="button" class="ca-vp-back">‹ Alla märken</button>'
      + '<span class="ca-vp-namn">' + caEsc(marke) + '</span></div>'
      + '<div class="ca-vp-lista">' + lista.map(function (b) {
          return '<button type="button" class="ca-vp-modell" data-namn="' + caEsc(b.namn) + '"><span>' + caEsc(b.visa) + '</span>' + (fakta(b) ? '<small>⚡ ' + caEsc(fakta(b)) + '</small>' : '') + '</button>';
        }).join('') + '</div>';
  }

  function visa(n) { steg.classList.toggle('ca-vp-at-modeller', n === 2); }

  // Panelen läggs över hela fältraden, inte bara över det klickade fältet: 815 bilar blir
  // många märken, och en panel lika smal som rutan hade gett en enkolumns pelare.
  function placera() {
    var rad = input.closest('.ca-fc-pickers') || input;
    var r = rad.getBoundingClientRect();
    panel.style.left = Math.round(r.left) + 'px';
    // Under raden om den ryms, annars så långt upp att hela panelen syns.
    panel.style.top = Math.round(Math.max(10, Math.min(r.bottom + 7, window.innerHeight - 385))) + 'px';
    panel.style.width = Math.round(r.width) + 'px';
  }
  var placeraOm = function () { if (!panel.hidden) placera(); };
  window.addEventListener('scroll', placeraOm, true);
  window.addEventListener('resize', placeraOm);

  function stang() { panel.hidden = true; rot.classList.remove('ca-vp-open'); }

  // Ett tryck ger både focus och click. Utan spärren hämtas listan två gånger, och det andra
  // svaret nollställer det man hunnit söka på.
  var oppnar = false;
  function oppna() {
    if (oppnar) return;
    oppnar = true;
    fetch(CA_API_BASE + '/api/bilval').then(function (r) { return r.json(); }).then(function (cars) {
      caBilarCache = {};
      cars.forEach(function (b) { caBilarCache[b.namn] = b; });
      bygg(cars.map(function (b) { return b.namn; }));
      panel.hidden = false;
      placera();
      rot.classList.add('ca-vp-open');
      sok.value = ''; aktivt = null; ritaMarken(''); visa(1);
      setTimeout(function () { sok.focus({ preventScroll: true }); }, 30);
    }).catch(function () {}).then(function () { oppnar = false; });
  }

  input.addEventListener('click', function () { if (panel.hidden) oppna(); else stang(); });
  input.addEventListener('focus', function () { if (panel.hidden) oppna(); });

  panel.addEventListener('click', function (e) {
    var b = e.target.closest('.ca-vp-marke');
    if (b) { sok.value = ''; ritaModeller(b.dataset.marke, ''); visa(2); sok.focus({ preventScroll: true }); return; }
    if (e.target.closest('.ca-vp-back')) { sok.value = ''; aktivt = null; ritaMarken(''); visa(1); return; }
    var m = e.target.closest('.ca-vp-modell');
    if (m) {
      input.value = m.dataset.namn;
      stang();
      caFcVisaSpec(input);
      caDuellFoto(input);
      if (typeof caCheckChanges === 'function') caCheckChanges();
    }
  });
  sok.addEventListener('input', function () {
    if (aktivt && steg.classList.contains('ca-vp-at-modeller')) {
      if (!this.value.trim()) { aktivt = null; ritaMarken(''); visa(1); return; }
      ritaModeller(aktivt, this.value); return;
    }
    ritaMarken(this.value);
  });
  sok.addEventListener('keydown', function (e) { if (e.key === 'Escape') { stang(); input.focus(); } });
  document.addEventListener('click', function (e) {
    if (!panel.hidden && !rot.contains(e.target) && e.target !== input) stang();
  });
}

// Specarna för en vald bil, nyckel = bilnamnet. Väljaren är gjord för att bläddras i, och
// utan cache blev det ett nätanrop per klick på samma bil.
var caFcSpecCache = {};
var caFcSpec = [null, null];
var caFcPris = [null, null];
var caFcPrisCache = {};

/** Måttbandet ur det som hunnit komma: elbilens siffror och Blocketpriset laddas var för sig. */
function caFcRitaTejp() {
  var rad = document.getElementById('ca-fc-specs');
  if (!rad) return;
  // Raderna gäller elbilar, och när jämförelsen är klar står samma tal där.
  if (!caFcSpec[0] || !caFcSpec[1] || caFcRecs) { rad.innerHTML = ''; return; }
  caLasKm();
  var bilar = [0, 1].map(function(i) {
    return caFcSpec[i] || caFcPris[i] ? Object.assign({}, caSattLaddning(caFcSpec[i], caCurrentKm), { blocketKr: caFcPris[i] ? caFcPris[i].minKr : 0 }) : null;
  });
  rad.innerHTML = caTejpHtml(bilar[0], bilar[1]);
}

/** Vad bilen kostar på Blocket just nu, på fotot och i måttbandet. */
function caFcVisaPris(input) {
  var plats = input.id === 'ca-fc-car2' ? 1 : 0, namn = (input.value || '').trim();
  function visa(p) {
    if ((input.value || '').trim() !== namn) return;
    caFcPris[plats] = p && p.minKr > 0 ? p : null;
    caDuellPris(plats + 1, caFcPris[plats] ? p.minKr.toLocaleString('sv-SE') + '–' + p.maxKr.toLocaleString('sv-SE') + ' kr' : '', caFcPris[plats] && p.ar ? 'årsmodell ' + p.ar : '');
    caFcRitaTejp();
  }
  if (!namn || caFcPrisCache[namn] !== undefined) { visa(caFcPrisCache[namn]); return; }
  visa(null);
  fetch(CA_API_BASE + '/api/blocket-pris?car=' + encodeURIComponent(namn))
    .then(function(r) { return r.ok ? r.json() : null; })
    .then(function(p) { caFcPrisCache[namn] = p; visa(p); })
    .catch(function() { /* utan pris saknas bara raden */ });
}

// Senaste fria jämförelsen, så att den kan räknas om när körsträckan ändras.
var caFcRecs = null;

/** Körsträckan som står i formuläret gäller allt som visas. */
function caLasKm() {
  var falt = document.getElementById('ca-km'), km = falt ? parseInt(falt.value) * 10 : 0;
  if (km >= 1000) caCurrentKm = km;
}

/**
 * Hur ofta bilen laddas på en viss körsträcka. Samma uträkning som EvSpecService.toDto: 80 ner till 20 %
 * av sommarräckvidden, och hela batteriet för en laddhybrid. Räknas här så att ett sparat svar aldrig
 * visar intervallet för en annan körsträcka.
 */
function caSattLaddning(ev, km) {
  var sommar = ev ? ev.summerKm || Math.floor((ev.wltpKm || 0) * 0.85) : 0;
  if (!(sommar > 0) || !(km > 0)) return ev;
  var d = Math.max(1, Math.round(sommar * (ev.carType === 'PHEV' ? 1 : 0.6) / (km / 365)));
  ev.daysPerCharge = d;
  ev.daysLabel = d === 1 ? 'ladda varje dag' : d === 2 ? 'ladda varannan dag' : 'ladda var ' + d + ':e dag';
  return ev;
}

/** Bilkortens laddintervall och kostnad på den nya körsträckan. Resten av korten rörs inte. */
function caKortNyKm() {
  var recs = caKortRecs;
  if (!recs || !document.getElementById('ca-kort-0')) return;
  recs.forEach(function(r) { caSattLaddning(r.evSpec, caCurrentKm); });
  var fakta = caScenFakta(recs);
  function byt(gammal, html) {
    if (!gammal || !html) return;
    var ny = document.createElement('div');
    ny.innerHTML = html;
    ny = ny.querySelector('.ca-spec-del') || ny.firstElementChild;
    gammal.replaceWith(ny);
    if (ny.classList.contains('ca-spec-del')) caIkonVila([ny]);
  }
  recs.forEach(function(r, i) {
    var kort = document.getElementById('ca-kort-' + i), rader = document.querySelector('#ca-scenkort-' + i + ' .ca-scen-fakta');
    if (rader) rader.innerHTML = caScenRader(fakta[i]);
    if (!kort) return;
    var elapp = kort.querySelector('.ca-elapp:not(.ca-bilresa)'), bilresa = kort.querySelector('.ca-bilresa');
    if (elapp) elapp.href = caElappLank(r);
    if (bilresa) bilresa.href = caBilresaLank(r);
    byt(kort.querySelector('.ca-tco'), caTcoHtml(r, caCurrentKm));
    byt(kort.querySelector('.ca-spec-del[data-del="Hur ofta ladda?"]'),
      caSpecHtml(r, caSpecSektioner(r).filter(function(d) { return d.rubrik === 'Hur ofta ladda?'; })));
  });
  var val = document.getElementById('ca-cmp-val');
  if (val && val._rita) val._rita(); else if (recs.length <= 3) caRenderCompare(recs);
}

/** Ny körsträcka i formuläret: laddintervall och kostnader räknas om direkt, på korten och i jämförelserna. */
function caKmAndrad() {
  caLasKm();
  caFcRitaTejp();
  caKortNyKm();
  if (caFcRecs) caFcRenderResult(caFcRecs, true);
}

/**
 * Visar räckvidd, batteri och laddeffekt direkt när en modell valts — utan att man först
 * måste göra en jämförelse.
 *
 * <p>Siffrorna kommer från /api/ev-spec, som går genom samma formatForTitle som
 * rekommendationskorten, och renderas med samma siffror. Två vägar till samma bil får
 * inte kunna visa olika tal.
 *
 * <p>Bensinbilar och elbilar vi inte har specar för ger tomt svar och därmed ingen ruta —
 * inget felmeddelande, för det är inte ett fel att en bil saknar elbilsdata.
 */
function caFcVisaSpec(input) {
  var pickers = document.querySelector('.ca-fc-pickers');
  if (!pickers) return;
  var rad = document.getElementById('ca-fc-specs');
  if (!rad) {
    rad = document.createElement('div');
    rad.id = 'ca-fc-specs';
    pickers.parentNode.insertBefore(rad, pickers.nextSibling);
  }
  var plats = input.id === 'ca-fc-car2' ? 1 : 0;
  function visa(d) {
    caFcSpec[plats] = d && d.wltpKm > 0 ? d : null;
    caFcRitaTejp();
  }

  var namn = (input.value || '').trim();
  if (!namn) { visa(null); return; }

  // Laddintervallet räknas när rutan ritas (caSattLaddning), så svaret gäller för alla körsträckor.
  var nyckel = namn;
  if (caFcSpecCache[nyckel] !== undefined) { visa(caFcSpecCache[nyckel]); return; }

  fetch(CA_API_BASE + '/api/ev-spec?car=' + encodeURIComponent(namn))
    .then(function (r) { return r.json(); })
    .then(function (d) {
      caFcSpecCache[nyckel] = d;
      // Hann man byta bil medan svaret var i luften vinner det senare valet.
      if ((input.value || '').trim() === namn) visa(d);
    })
    .catch(function () { if ((input.value || '').trim() === namn) visa(null); });
}

/** Raderna i duellens måttband. rikt säger åt vilket håll som är bättre, precis som i jämförelsen. */
function caTejpRader(a, b) {
  function dagar(n) { return 'var ' + n + (/(^|[^1])[12]$/.test(String(n)) ? ':a' : ':e') + ' dag'; }
  return [
    ['Verklig räckvidd', caVerkligKm, 'hog', function(n) { return '~' + caMil(n) + ' mil'; }, 'Räckvidd'],
    ['Räckvidd på vintern', 'winterKm', 'hog', function(n) { return '~' + caMil(n) + ' mil'; }, 'Vinter'],
    ['Ladda', 'daysPerCharge', 'hog', dagar, 'Hur ofta ladda?'],
    ['Snabbladdning', 'maxDcKw', 'hog', function(n) { return n + ' kW'; }, 'Hur snabbt laddar den?'],
    ['Batteri', 'batteryKwh', 'hog', function(n) { return String(n).replace('.', ',') + ' kWh'; }],
    ['Pris på Blocket', 'blocketKr', 'lag', function(n) { return 'fr. ' + Math.round(n / 1000) + ' 000 kr'; }, 'Prisvärdhet']
  ].map(function(r) {
    var tal = [a, b].map(function(d) { var n = d ? Number(typeof r[1] === 'function' ? r[1](d) : d[r[1]]) : 0; return n > 0 ? n : 0; });
    if (!tal[0] && !tal[1]) return null;
    var storst = Math.max(tal[0], tal[1]);
    var bast = !tal[0] || !tal[1] || tal[0] === tal[1] ? -1 : (tal[0] > tal[1]) === (r[2] === 'hog') ? 0 : 1;
    return { etikett: r[0], ikon: r[4] || r[0], bast: bast, sidor: tal.map(function(n) { return { andel: n / storst, text: n ? r[3](n) : '–' }; }) };
  }).filter(Boolean);
}

function caTejpHtml(a, b) {
  return caTejpRader(a, b).map(function(r) {
    return '<div class="ca-tejp-rad"><span class="ca-tejp-namn">' + caSpecIkon(r.ikon) + r.etikett + '</span>' + r.sidor.map(function(s, i) {
      return '<span class="ca-tejp-sida ca-tejp-' + i + (r.bast === i ? ' ca-tejp-bast' : '') + '"><b>' + (r.bast === i ? '<em title="Bäst">★</em>' : '') + s.text + '</b><i style="--n:' + s.andel.toFixed(3) + '"></i></span>';
    }).join('') + '</div>';
  }).join('');
}

/** Pausar de levande ikonerna i en ruta så länge den är utanför skärmen. */
function caIkonVila(rutor) {
  if (!('IntersectionObserver' in window)) return;
  caIkonVila.oga = caIkonVila.oga || new IntersectionObserver(function(l) {
    l.forEach(function(e) { e.target.classList.toggle('ca-ikon-paus', !e.isIntersecting); });
  }, { rootMargin: '120px' });
  Array.prototype.forEach.call(rutor, function(r) { caIkonVila.oga.observe(r); });
}

/** Prislappen på duellrutans foto. Tom text tar bort den. */
function caDuellPris(nr, text, ar) {
  var ruta = document.querySelector('.ca-duell-' + nr);
  if (!ruta) return;
  var lapp = ruta.querySelector('.ca-duell-pris');
  if (lapp) lapp.remove();
  if (!text) return;
  lapp = document.createElement('span');
  lapp.className = 'ca-duell-pris';
  lapp.textContent = String(text).replace(/\s*\(.*\)\s*$/, '');
  if (ar) {
    var rad = document.createElement('small');
    rad.textContent = ar;
    lapp.appendChild(rad);
  }
  ruta.querySelector('.ca-duell-plats').appendChild(lapp);
}

/**
 * "Jämför bilar fritt" som en duell: två bilar nos mot nos på var sin uppfart, med VS emellan.
 *
 * Fälten är samma fält som förut och ligger kvar i sin rad, så väljaren och caFcCompare hittar dem. Hela rutan går att
 * klicka på. När en bil valts ersätts den ritade bilen av ett foto, om det finns något.
 */
function caByggDuell() {
  var rad = document.querySelector('.ca-fc-pickers'), knapp = document.getElementById('ca-fc-btn');
  if (!rad || !knapp || rad.querySelector('.ca-duell-ruta')) return;
  ['ca-fc-car1', 'ca-fc-car2'].forEach(function(id, i) {
    var falt = document.getElementById(id);
    if (!falt) return;
    var ruta = document.createElement('div');
    ruta.className = 'ca-duell-ruta ca-duell-' + (i + 1);
    ruta.innerHTML = '<div class="ca-duell-plats" aria-hidden="true"><div class="ca-duell-bil">' + caKatBil('ca-du' + i, i ? 'elbil' : 'smaabil') + '</div>' +
      '<div id="' + id + '-fotoruta" class="ca-duell-foto" style="display:none"><img id="' + id + '-foto" alt=""></div></div>' +
      '<label class="ca-duell-namn" for="' + id + '">Bil ' + (i + 1) + '</label>';
    falt.parentNode.insertBefore(ruta, falt);
    var text = document.createElement('div');
    text.className = 'ca-duell-text';
    text.innerHTML = '<span class="ca-duell-val" aria-hidden="true">Välj bil</span>';
    text.appendChild(falt);
    ruta.appendChild(text);
    falt.placeholder = 'Välj bil';
    ruta.querySelector('.ca-duell-plats').addEventListener('click', function(e) { e.stopPropagation(); falt.click(); });
  });
  rad.parentNode.insertBefore(knapp, rad.nextSibling);
}

/** Fotot i duellrutan. Den ritade bilen står kvar tills fotot kommit, och för bilar utan foto. */
function caDuellFoto(falt) {
  var ram = document.getElementById(falt.id + '-fotoruta'), bild = document.getElementById(falt.id + '-foto');
  if (!ram || !bild) return;
  var val = falt.parentNode.querySelector('.ca-duell-val');
  var fel = document.getElementById('ca-fc-fel');
  if (fel) fel.remove();
  var namn = document.querySelector('label.ca-duell-namn[for="' + falt.id + '"]');
  if (namn) namn.textContent = falt.id === 'ca-fc-car1' ? (falt.value === CA_EXEMPELBIL ? 'Exempelbil, byt till din' : 'Din bil') : 'Bil 2';
  if (val) val.textContent = falt.value.replace(/^MG\s+(?=MG)/, '') || 'Välj bil';
  caFcVisaPris(falt);
  ram.style.display = 'none';
  // En ny bild varje gång: ett sent svar för den förra bilen hamnar då i ett element som inte längre visas.
  var ny = bild.cloneNode();
  ny.removeAttribute('src');
  bild.parentNode.replaceChild(ny, bild);
  if (falt.value) caFetchOneImage(falt.value, ram.id, ny.id);
}

function caFcInit() {
  caByggDuell();
  var btn = document.getElementById('ca-fc-btn');
  if (btn) btn.addEventListener('click', caFcCompare);
  ['ca-fc-car1','ca-fc-car2'].forEach(function(id) {
    var el = document.getElementById(id);
    if (el) {
      el.addEventListener('focus', caFcFetchCars);
      caFcValjare(el);
      el.addEventListener('keydown', function(e) { if (e.key === 'Enter') caFcCompare(); });
    }
  });
}

// Elbilar som ofta glöms bort (2026-12-26, listan är Roberts). tal = det bilen utmärker sig på.
// Fotona är fasta: fyra sökningar på en gång fick Wikipedia att neka, och "Kia e-Niro" gav nya Niro.
var CA_UNDERSKATTADE = [
  { namn: 'Renault Megane E-Tech', foto: '4/42/Renault_M%C3%A9gane_E-Tech_IMG_4064.jpg', fotograf: 'Alexander-93, CC BY-SA 4.0',
    tal: '50 mil', enhet: 'WLTP, 67 kWh', text: 'Bortglömd i kompaktklassen. Smidiga 4,20 meter lång, med Google inbyggt i skärmen.' },
  { namn: 'Kia e-Niro', foto: 'b/bf/2020_Kia_Niro_EV.jpg', fotograf: 'Vauxford, CC BY-SA 4.0',
    tal: 'Under 200 000 kr', enhet: 'begagnad, runt 14 000 mil', text: 'Tryggt familjeköp: 45,5 mil WLTP med 64 kWh och 451 liters bagage.' },
  { namn: 'Hyundai Ioniq Electric', foto: '1/1a/Hyundai_IONIQ_electric_Premium_%E2%80%93_Frontansicht%2C_7._Mai_2017%2C_D%C3%BCsseldorf.jpg', fotograf: 'M 93, CC BY-SA 3.0 de',
    tal: '14,4 kWh/100 km', enhet: 'ägarnas snitt, Spritmonitor', text: 'En av de snålaste elbilarna i verklig trafik. Lätt att missa när alla tittar på SUV:ar. Finns begagnad.' },
  { namn: 'Kia EV6', foto: 'd/d9/2021_Kia_EV6_GT-Line_S.jpg', fotograf: 'Vauxford, CC BY-SA 4.0',
    tal: '58 mil', enhet: 'WLTP, 84 kWh bakhjulsdrift', text: 'Ägarna berömmer den på långresan och för förarstöden, men den hamnar ofta i skuggan av andra.' }
];

/** Rutan "Underskattade elbilar" under den fria jämförelsen. Fotona hämtas först när den öppnas. */
function caByggUnderskattade() {
  var commons = 'https://upload.wikimedia.org/wikipedia/commons/thumb/';
  var efter = document.getElementById('ca-freecompare');
  if (!efter || document.getElementById('ca-underskattade')) return;
  var stil = document.createElement('style');
  stil.textContent =
    '.ca-us-rad{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:0 0 24px;}.ca-us-rad[hidden]{display:none;}' +
    '.ca-us-kort{display:flex;flex-direction:column;overflow:hidden;border-radius:16px;color:#ede9fe;background:linear-gradient(165deg,#33276b,#1a1240);border:1px solid rgba(196,181,253,.24);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 5px 0 #110c2b;transition:transform .2s;}' +
    '.ca-us-kort:hover{transform:translateY(-3px);}.ca-us-bild small{position:absolute;right:0;bottom:0;padding:2px 7px;border-radius:8px 0 0 0;font-size:.64rem;color:#fff;background:rgba(10,6,30,.7);}.ca-us-bild{position:relative;height:150px;background:radial-gradient(90% 90% at 50% 100%,rgba(139,92,246,.45),transparent);}.ca-us-foto{height:100%;}.ca-us-foto img{display:block;width:100%;height:100%;object-fit:cover;}' +
    '.ca-us-text{display:flex;flex:1;flex-direction:column;padding:12px 14px 14px;}.ca-us-text h4{margin:0 0 6px;font-size:1rem;font-weight:800;color:#fff;}.ca-us-tal{font-size:1.12rem;font-weight:800;line-height:1.2;color:#fcd34d;}.ca-us-enhet{font-size:.78rem;color:#cfc6f7;}' +
    '#ca-wrap .ca-us-text h4{margin:0 0 6px;}#ca-wrap .ca-us-text p{flex:1;margin:8px 0 14px;font-size:.86rem;line-height:1.5;color:#ddd6fe;}' +
    '#ca-wrap .ca-us-knapp{min-height:44px;padding:9px 12px;border-radius:11px;cursor:pointer;font:inherit;font-size:.88rem;font-weight:700;color:#fff;background:rgba(139,92,246,.35);border:1px solid rgba(196,181,253,.45);}#ca-wrap .ca-us-knapp:hover{background:rgba(139,92,246,.6);}#ca-wrap .ca-us-knapp:focus-visible{outline:3px solid #fcd34d;outline-offset:2px;}' +
    '@media(max-width:560px){.ca-us-rad{grid-template-columns:minmax(0,1fr);}}@media(prefers-reduced-motion:reduce){.ca-us-kort{transition:none;}.ca-us-kort:hover{transform:none;}}';
  document.head.appendChild(stil);
  var ruta = document.createElement('div');
  ruta.id = 'ca-underskattade'; ruta.className = 'ca-us-rad';
  ruta.innerHTML = CA_UNDERSKATTADE.map(function(b, i) {
    return '<article class="ca-us-kort"><div class="ca-us-bild"><div id="ca-us-foto' + i + '" class="ca-us-foto" style="display:none"><img id="ca-us-img' + i + '" alt=""></div><small>Foto: ' + caEsc(b.fotograf) + '</small></div>' +
      '<div class="ca-us-text"><h4>' + caEsc(b.namn) + '</h4><span class="ca-us-tal">' + caEsc(b.tal) + '</span><span class="ca-us-enhet">' + caEsc(b.enhet) + '</span><p>' + caEsc(b.text) + '</p>' +
      '<button type="button" class="ca-us-knapp" data-bil="' + caEsc(b.namn) + '" aria-label="Lägg ' + caEsc(b.namn) + ' i jämförelsen">Lägg i jämförelsen</button></div></article>';
  }).join('');
  efter.parentNode.insertBefore(ruta, efter.nextSibling);
  var knapp = caHopfallbar(ruta, 'Underskattade elbilar', 'fyra att ha koll på', 'underskattade'), hamtat = false;
  function foton() {
    if (hamtat || ruta.hidden) return;
    hamtat = true;
    CA_UNDERSKATTADE.forEach(function(b, i) {
      caFotoMinne[b.namn] = commons + b.foto + '/500px-' + b.foto.split('/').pop();
      caFetchOneImage(b.namn, 'ca-us-foto' + i, 'ca-us-img' + i);
    });
  }
  if (knapp) knapp.addEventListener('click', foton);
  foton();
  ruta.addEventListener('click', function(e) {
    var val = e.target.closest('.ca-us-knapp');
    if (val) caTillJamforelsen(val.dataset.bil);
  });
}

/** Lägger bilen på första lediga plats i den fria jämförelsen, annars på den andra, och visar den. */
function caTillJamforelsen(namn) {
  var a = document.getElementById('ca-fc-car1'), b = document.getElementById('ca-fc-car2'), ruta = document.getElementById('ca-freecompare');
  if (!a || !b || !ruta) return;
  a.dataset.exempel = '1';
  if (!a.value && namn !== CA_EXEMPELBIL) { a.value = CA_EXEMPELBIL; caFcVisaSpec(a); caDuellFoto(a); }
  if (a.value !== namn && b.value !== namn) {
    var falt = a.value ? b : a;
    falt.value = namn;
    caFcVisaSpec(falt);
    caDuellFoto(falt);
  }
  if (ruta.hidden && ruta.previousElementSibling) ruta.previousElementSibling.click();
  ruta.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'center' });
}

function caArMg5(titel) { return /^(MG\s+)?MG\s?5\b/i.test(titel || ''); }

/**
 * Bilen man valt i korten fylls i som bil 1 i den fria jämförelsen, mot MG5 (eller Kamiq om man valt MG5).
 * Har man själv skrivit något annat i ett fält rörs inget av dem.
 */
function caForvaldJamforelse(titel) {
  var falt = [document.getElementById('ca-fc-car1'), document.getElementById('ca-fc-car2')];
  if (!falt[0] || !falt[1] || !titel) return;
  if (falt.some(function(f) { return f.value && f.value !== f.dataset.forval && f.value !== CA_EXEMPELBIL; })) return;
  var namn = titel.replace(/\s*\(\d{4}\)\s*$/, '');
  falt[0].dataset.exempel = '1';
  [namn, caArMg5(namn) ? CA_EXEMPELBIL : 'MG5'].forEach(function(n, i) {
    falt[i].value = falt[i].dataset.forval = n;
    caFcVisaSpec(falt[i]);
    caDuellFoto(falt[i]);
  });
}

/** Skoda Kamiq står som exempel på bil 1 tills man väljer sin egen, så att det räcker att välja en bil. */
var CA_EXEMPELBIL = 'Skoda Kamiq';
function caExempelbil() {
  var ruta = document.getElementById('ca-freecompare'), a = document.getElementById('ca-fc-car1');
  if (!ruta || !a || ruta.hidden || a.dataset.exempel) return;
  a.dataset.exempel = '1';
  if (a.value) return;
  a.value = CA_EXEMPELBIL;
  caFcVisaSpec(a);
  caDuellFoto(a);
}

function caFcCompare() {
  if (caFcLoading) return;
  var car1 = (document.getElementById('ca-fc-car1').value || '').trim();
  var car2 = (document.getElementById('ca-fc-car2').value || '').trim();
  function fel(text) {
    document.getElementById('ca-fc-result').innerHTML = '<p id="ca-fc-fel" role="alert">' + text + '</p>';
  }
  if (!car1 || !car2) { fel('V\xe4lj tv\xe5 bilar att j\xe4mf\xf6ra.'); return; }
  if (car1.toLowerCase() === car2.toLowerCase()) { fel('V\xe4lj tv\xe5 olika bilar.'); return; }

  caFcLoading = true;
  var btn = document.getElementById('ca-fc-btn');
  var loader = document.getElementById('ca-fc-loader');
  var result = document.getElementById('ca-fc-result');
  // Jämförelsens kostnad och laddintervall ska räknas på formulärets körsträcka, precis som rutan ovanför.
  var mil = document.getElementById('ca-km');
  if (mil && parseInt(mil.value) > 0) caCurrentKm = parseInt(mil.value) * 10;
  btn.disabled = true; btn.textContent = 'H\xe4mtar…';
  loader.style.display = 'block'; result.innerHTML = ''; caFcRecs = null;
  var pickers = document.querySelector('.ca-fc-pickers');
  function varva(pa) { if (pickers) pickers.classList.toggle('ca-duell-varvar', pa); }
  varva(true);

  var token = localStorage.getItem('ca_token');
  var hdrs = { 'Content-Type': 'application/json' };
  if (token) hdrs['Authorization'] = 'Bearer ' + token;

  fetch(CA_API_BASE + '/api/compare-cars', {
    method: 'POST', headers: hdrs,
    body: JSON.stringify({ car1: car1, car2: car2, kmPerYear: String(caCurrentKm) })
  })
  .then(function(r) { return r.json(); })
  .then(function(data) {
    varva(false); caFcLoading = false; btn.disabled = false; btn.textContent = 'J\xe4mf\xf6r →';
    loader.style.display = 'none';
    if (!data.success) {
      result.innerHTML = '<div style="color:#fca5a5;font-size:.8rem;padding:10px 0">' + caEsc(data.error || 'N\xe5got gick fel.') + '</div>';
      return;
    }
    caFcRenderResult(data.recommendations);
  })
  .catch(function() {
    varva(false); caFcLoading = false; btn.disabled = false; btn.textContent = 'J\xe4mf\xf6r →';
    loader.style.display = 'none';
    result.innerHTML = '<div style="color:#fca5a5;font-size:.8rem;padding:10px 0">N\xe5got gick fel. F\xf6rs\xf6k igen.</div>';
  });
}

// Minimerar den gamla "Dina rekommendationer"-sektionen till en klickbar rad när en
// fri jämförelse visas ovanför den — annars ser man både 3 bilkort + kompakt jämförelse
// staplat. Klick på raden återställer sektionen. Samma mönster som stationslistan i Elbilsladdning.
function caMinimizeResults() {
  var results = document.getElementById('ca-results');
  var cards = document.getElementById('ca-cards');
  if (!results || !cards) return;
  var count = cards.querySelectorAll('.ca-card').length;
  if (!count) return;
  if (results.style.display === 'none') return;
  results.style.display = 'none';

  var bar = document.getElementById('ca-results-collapsed');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'ca-results-collapsed';
    results.parentNode.insertBefore(bar, results);
    bar.addEventListener('click', function() {
      document.getElementById('ca-results').style.display = 'block';
      bar.style.display = 'none';
    });
  }
  bar.style.cssText = 'cursor:pointer;padding:10px 16px;margin-bottom:14px;background:rgba(255,255,255,.04);' +
    'border:1px solid rgba(255,255,255,.12);border-radius:10px;font-size:.82rem;color:rgba(255,255,255,.65);' +
    'display:flex;align-items:center;justify-content:space-between;gap:10px';
  bar.innerHTML = '<span>Dina rekommendationer (' + count + ' bilar)</span><span style="color:#7ec8ff;white-space:nowrap">visa &#x25BE;</span>';
}

// Tar bort en ev. minimerad rad och visar resultatsektionen igen — körs innan nya
// bilkort renderas så inget föråldrat minimerat läge blir kvar från en tidigare fri jämförelse.
function caRestoreResults() {
  var bar = document.getElementById('ca-results-collapsed');
  if (bar) bar.style.display = 'none';
  var results = document.getElementById('ca-results');
  if (results) results.style.display = 'block';
}

function caFcRenderResult(recs, omrakning) {
  var result = document.getElementById('ca-fc-result');
  if (!result || !recs || recs.length < 2) return;

  if (!omrakning) caMinimizeResults();
  caLasKm();
  caFcRecs = recs;
  caFcRitaTejp();

  result.innerHTML = '';

  var cmpDiv = document.createElement('div');
  result.appendChild(cmpDiv);
  caRenderCompare(recs, cmpDiv);

  var chatBtn = document.createElement('button');
  chatBtn.className = 'ca-fc-chat-btn';
  var n1 = recs[0].title.replace(/\s*\(\d{4}\)\s*$/, '');
  var n2 = recs[1].title.replace(/\s*\(\d{4}\)\s*$/, '');
  chatBtn.textContent = '💬 Fr\xe5ga chatboten om ' + n1 + ' vs ' + n2;
  chatBtn.addEventListener('click', function() {
    var panel = document.getElementById('ca-chat-panel');
    if (panel) panel.style.display = 'flex';
    if (window.caChatFocusCar) window.caChatFocusCar(0, recs[0].title);
  });
  result.appendChild(chatBtn);

  window._caRecommendations = recs;
  if (omrakning) return;
  if (window.caChatSetRecsContext) window.caChatSetRecsContext(recs);

  setTimeout(function() { result.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 150);
}

// ── Vägen vid rubriken ───────────────────────────────────────────────────────
// En elbil som kör längs havet i solnedgången, under "Hitta din drömbil".
//
// Byggs från JS av samma skäl som allt annat i den här filen: WP-sidan är en manuell kopia
// och ska slippa klistras om för en ren utsmyckning. Rubriken flyttas in i en flexrad
// tillsammans med vägen — h2:an behåller sin identitet och därmed sina stilar.
//
// Bilen står stilla och VÄGEN rullar. Att i stället köra bilen över ytan hade krävt att den
// försvinner ut i kanten och dyker upp igen, och just den hoppen är vad "aldrig tar slut"
// inte får se ut som. Varje lager förskjuts exakt en ruta per varv, så
// slingan går ihop utan synligt skarvsteg.
//
// Bilen är en inline-SVG och inte 🚗: emojin pekar åt VÄNSTER i de flesta teckensnitt, och en
// bil som kör baklänges längs en väg som rullar åt höger var det första jag såg.
(function caVagCss() {
  if (document.getElementById('ca-vag-css')) return;
  var s = document.createElement('style');
  s.id = 'ca-vag-css';
  s.textContent = [
    // Rubrikraden: h2:an tar sin plats, vägen resten
    // Remsan ar hogre an rubriken, sa raden far sin egen bottenmarginal: h2:ns egen
    // marginal ligger INNE i flexraden och ger noll luft ned till underrubriken.
    // En KOLUMN, inte en rad: rubriken uppe till vänster, remsan i full bredd under den.
    // Som rad fick remsan dela bredden med rubriken — därav min-width och mobilens
    // nedskalning. Ensam på sin rad behöver den ingetdera.
    '.ca-rubrikrad{display:flex;flex-direction:column;align-items:stretch;gap:12px;',
      'margin-bottom:14px;}',
    '.ca-rubrikrad h2{margin-bottom:0!important;align-self:flex-start;text-align:left;}',
    // Underrubriken centreras under remsan.
    '#ca-hero p.ca-sub{text-align:center;margin-bottom:16px;}',
    // 3D-bilen före rubriken (se caRubrikBil). Den vaggar i perspektiv som chattens bilar;
    // pekaren över rubriken får den att rycka till och köra — hjulen snurrar, helljuset tänds.
    // Spannet bär perspektivet, SVG:n vridningen: samma uppdelning som i chattrubriken.
    '.ca-rubrik-bil{display:inline-block;width:1.6em;height:.94em;margin-right:.32em;',
      'vertical-align:-.06em;perspective:160px;}',
    '.ca-rubrik-bil svg{width:100%;height:100%;overflow:visible;transform-origin:50% 70%;',
      'filter:drop-shadow(0 2px 2px rgba(20,6,50,.55)) drop-shadow(0 0 8px rgba(196,181,253,.35));',
      'animation:ca-rubrik-vagga 6s ease-in-out infinite;}',
    '@keyframes ca-rubrik-vagga{0%,100%{transform:rotateY(-20deg) rotateX(6deg)}',
      '50%{transform:rotateY(20deg) rotateX(-2deg) translateY(-1px)}}',
    '.ca-rubrik-hjul{transform-box:fill-box;transform-origin:center;}',
    '#ca-hero h2:hover .ca-rubrik-bil svg{animation:ca-rubrik-ryck .7s cubic-bezier(.3,1.6,.5,1);}',
    '#ca-hero h2:hover .ca-rubrik-hjul{animation:ca-vag-snurr .3s linear infinite;}',
    '#ca-hero h2:hover .ca-rubrik-lampa{fill:#fffef5;}',
    '@keyframes ca-rubrik-ryck{0%{transform:none}30%{transform:translate(3px,-3px) rotate(-5deg)}',
      '65%{transform:translate(-1px,1px) rotate(1.5deg)}100%{transform:none}}',
    // Två runda ikonknappar i stället för de två breda raderna. 44 px är fingermålet —
    // samma mått som resten av appens knappar fick när de mättes på telefon.
    '.ca-hero-knappar{display:flex;justify-content:center;gap:13px;margin:0 0 28px;}',
    '.ca-rundknapp{width:44px;height:44px;border-radius:50%;display:inline-flex;',
      'align-items:center;justify-content:center;font-size:1.15rem;line-height:1;',
      'text-decoration:none;background:rgba(15,12,41,.55);',
      'border:1px solid rgba(167,139,250,.38);',
      'box-shadow:0 6px 20px -10px rgba(139,92,246,.85);',
      'transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease;}',
    '.ca-rundknapp:hover{transform:translateY(-2px) scale(1.07);',
      'border-color:rgba(167,139,250,.75);box-shadow:0 11px 28px -10px rgba(167,139,250,1);}',
    '.ca-rundknapp:focus-visible{outline:2px solid rgba(167,139,250,.85);outline-offset:3px;}',
    '.ca-rundknapp.ca-rund-ev{border-color:rgba(52,211,153,.45);',
      'box-shadow:0 6px 20px -10px rgba(16,185,129,.9);}',
    '.ca-rundknapp.ca-rund-ev:hover{border-color:rgba(52,211,153,.8);',
      'box-shadow:0 11px 28px -10px rgba(52,211,153,1);}',
    // Grön för prenumeranter — samma familj som ⚡-knappen bredvid, och samma som elbilssidans
    // knapp (.ev-rund-prenumerant i ev-charging.js). Syns redan innan man klickat.
    '.ca-rundknapp.ca-rund-prenumerant{border-color:rgba(52,211,153,.8);background:rgba(6,78,59,.6);',
      'box-shadow:0 6px 22px -9px rgba(16,185,129,1);}',
    '.ca-rundknapp.ca-rund-prenumerant:hover{border-color:rgba(52,211,153,1);',
      'box-shadow:0 11px 28px -10px rgba(52,211,153,1);}',
    // Bärnsten när sökningarna BÖRJAR ta slut — samma signal som den breda raden bar, så
    // den inte försvinner med raden.
    '.ca-rundknapp.ca-rund-larm{border-color:rgba(251,191,36,.8);',
      'box-shadow:0 6px 22px -9px rgba(251,191,36,.95);}',
    // Och ett EGET läge när kvoten är slut: knappen lyser och pulsar. Ringen ligger i ett
    // pseudo-element och animeras med opacity och transform — en pulsande box-shadow hade
    // ritat om knappen varje bildruta, och det är precis den fällan heroens hue-rotate gick
    // i en gång.
    '.ca-rundknapp.ca-rund-slut{border-color:rgba(248,113,113,.9);',
      'background:rgba(69,10,10,.55);}',
    '.ca-rundknapp.ca-rund-slut::after{content:"";position:absolute;inset:-5px;',
      'border-radius:50%;pointer-events:none;',
      'box-shadow:0 0 20px 5px rgba(248,113,113,.75),0 0 40px 10px rgba(239,68,68,.35);',
      'animation:ca-rund-puls 1.9s ease-in-out infinite;}',
    '@keyframes ca-rund-puls{0%,100%{opacity:.45;transform:scale(.94)}',
      '50%{opacity:1;transform:scale(1.06)}}',
    // Knappen måste vara ett eget rum för ringen, annars läggs den relativt heron.
    '.ca-rundknapp{position:relative;}',
    '#ca-sub-bar,#ca-ev-promo{display:none!important;}',
    // Scenen ritas alltid 190 px hög och skalas som en enhet med --vs.
    '.ca-vagram{position:relative;width:100%;transform:perspective(1100px) rotateY(calc(var(--lx,0)*3deg)) rotateX(calc(var(--ly,0)*-3.5deg));transition:transform .25s ease-out;border-radius:18px;box-shadow:0 22px 50px -20px rgba(255,122,92,.6),0 0 0 1px rgba(255,214,170,.28);}',
    '.ca-vag{--vs:1;position:relative;height:calc(190px*var(--vs));overflow:hidden;border-radius:inherit;isolation:isolate;}',
    '.ca-vag-scen{position:absolute;left:0;top:0;width:calc(100%/var(--vs));height:190px;transform:scale(var(--vs));transform-origin:0 0;overflow:hidden;',
      'background:linear-gradient(180deg,#1a1047 0,#4a2480 26px,#a13d84 58px,#f0705f 86px,#ffc47d 104px);}',
    '.ca-vag-scen>*{position:absolute;pointer-events:none;}',
    // Lagren är SVG-rutor som upprepas i sidled. De flyttas exakt en ruta per varv, så skarven syns inte,
    // och ju närmare betraktaren desto fortare: det är skillnaden i fart som ger djupet.
    '.ca-vag-lager{left:-24px;width:calc(100% + var(--w) + 48px);translate:calc(var(--lx,0)*var(--d)*1px) 0;transition:translate .25s ease-out;background-repeat:repeat-x;background-size:var(--w) 100%;animation:ca-vag-dra var(--t) linear infinite;will-change:transform;}',
    '@keyframes ca-vag-dra{to{transform:translateX(calc(var(--w)*-1))}}',
    '.ca-vag-sol{left:68%;top:62px;width:84px;height:84px;margin-left:-42px;border-radius:50%;background:linear-gradient(180deg,#fffbe6,#ffe08a 38%,#ff9f5c);box-shadow:0 0 30px 10px rgba(255,214,130,.65),0 0 90px 40px rgba(255,140,90,.45);}',
    '.ca-vag-hav{left:0;right:0;top:104px;height:42px;background:linear-gradient(180deg,#ffb27a 0,#d8648a 16%,#7a3f98 50%,#33215f);}',
    '.ca-vag-solgata{left:68%;top:104px;width:150px;height:42px;margin-left:-75px;background:repeating-linear-gradient(180deg,rgba(255,240,190,.95) 0 1.5px,rgba(255,240,190,.12) 1.5px 5px);',
      'clip-path:polygon(36% 0,64% 0,100% 100%,0 100%);-webkit-mask:linear-gradient(90deg,transparent,#000 50%,transparent);mask:linear-gradient(90deg,transparent,#000 50%,transparent);animation:ca-vag-glimma 3.2s ease-in-out infinite alternate;}',
    '@keyframes ca-vag-glimma{from{opacity:.55;transform:scaleX(.8)}to{opacity:1;transform:scaleX(1.08)}}',
    '.ca-vag-bana{left:0;right:0;top:144px;height:46px;background:radial-gradient(190px 40px at 68% 0,rgba(255,176,110,.5),transparent),linear-gradient(180deg,#4a3d63,#2b2341 45%,#1a1530);border-top:2px solid rgba(255,226,190,.75);box-sizing:border-box;}',
    '.ca-vag-linje{left:0;top:166px;width:calc(100% + 96px);height:4px;border-radius:2px;background:repeating-linear-gradient(90deg,#ffe7b8 0 48px,transparent 48px 96px);animation:ca-vag-rull .75s linear infinite;will-change:transform;}',
    '@keyframes ca-vag-rull{to{transform:translateX(-96px)}}',
    // Bilen står stilla i bild och fjädrar. Den röda kör om i närmaste filen: större, längre ner och framför.
    '.ca-vag-bil{left:30%;top:112px;width:166px;height:54px;}.ca-vag-bil svg{display:block;width:100%;height:100%;overflow:visible;}',
    '.ca-vag-kaross{animation:ca-vag-gupp .9s ease-in-out infinite alternate;}@keyframes ca-vag-gupp{from{transform:translateY(0)}to{transform:translateY(-1.6px)}}',
    '.ca-vag-hjul{transform-box:fill-box;transform-origin:center;animation:ca-vag-snurr .5s linear infinite;}@keyframes ca-vag-snurr{to{transform:rotate(360deg)}}',
    '.ca-vag-ljus{transform-box:fill-box;transform-origin:0 50%;animation:ca-vag-lyse 2.6s ease-in-out infinite alternate;}@keyframes ca-vag-lyse{from{opacity:.6}to{opacity:.95}}',
    '.ca-vag-sport{left:0;top:127px;width:186px;height:60px;animation:ca-vag-omkorning 15s linear infinite;}',
    '@keyframes ca-vag-omkorning{0%,30%{transform:translateX(-260px)}62%,100%{transform:translateX(1500px)}}',
    '.ca-vag-stjarnfall{left:82%;top:-6px;width:70px;height:1.5px;border-radius:2px;background:linear-gradient(90deg,#fff,transparent);opacity:0;animation:ca-vag-stjarnfall 19s ease-in 4s infinite;}@keyframes ca-vag-stjarnfall{0%{opacity:0;transform:rotate(-24deg) translateX(0)}1%{opacity:1}5%,100%{opacity:0;transform:rotate(-24deg) translateX(-330px)}}',
    // Sökningen: allt går fortare, och de andra bilarna ligger i filen bortom och blir omkörda
    // Scenen under rubriken visas inte sedan 2026-12-30: sidan börjar med formuläret, och bilscenen hör till väntan.
    '#ca-hero .ca-rubrikrad .ca-vagram{display:none;}',
    '#ca-sok-scen{margin:4px 0 0;text-align:left;}.ca-vag-fort .ca-vag-kaross{animation-duration:.16s;}.ca-vag-rok{left:0;top:0;width:100%;height:190px;}.ca-varv{position:absolute;right:14px;top:12px;width:78px;height:78px;filter:drop-shadow(0 6px 10px rgba(10,4,30,.5));}.ca-varv-bage{stroke-dasharray:var(--v,0) 2;}.ca-varv-tal{fill:#fff;font:800 13px system-ui,sans-serif;}.ca-varv-enhet{fill:#cfc6f7;font:600 7px system-ui,sans-serif;}#ca-wrap #ca-loader-text{margin:16px 0 4px;font-size:1.05rem;font-weight:700;color:#fff;}',
    '.ca-vag-omkord{left:0;top:110px;width:122px;height:40px;transform:translateX(1500px);animation:ca-vag-omkord 4.4s linear infinite;}.ca-vag-omkord svg{display:block;width:100%;height:100%;overflow:visible;}@keyframes ca-vag-omkord{from{transform:translateX(1000px)}to{transform:translateX(-240px)}}',
    '#ca-sok-scen .ca-vag-bil{left:38%;top:118px;width:198px;height:64px;transform-origin:22% 95%;}',
    '@media(max-width:560px){.ca-vag{--vs:.74;}#ca-sok-scen .ca-vag-bil{left:24%;}.ca-varv{width:62px;height:62px;right:9px;top:8px;}.ca-vag-bil{left:12%;}.ca-rubrikrad{gap:9px;margin-bottom:11px;}}',
    '@media(prefers-reduced-motion:reduce){.ca-vag-scen *,.ca-rubrik-bil svg,.ca-rubrik-hjul{animation:none!important;}.ca-vag-sport,.ca-vag-omkord,.ca-vag-stjarnfall,.ca-varv{display:none;}',
      '.ca-rundknapp.ca-rund-slut::after{animation:none!important;opacity:.9;}}'
  ].join('');
  (document.body || document.documentElement).appendChild(s);
})();

/**
 * Bygger de två runda ikonknapparna som ersätter kvotraden och elbilspromon.
 *
 * <p>Raderna GOMS, de tas inte bort: {@code caUpdateSubBar} returnerar tidigt om något av
 * dess fält saknas, och kvotraden bär tre lägen plus en larmklass när sökningarna tar
 * slut. En MutationObserver flyttar radens text till knappens {@code title} och speglar
 * larmklassen, så både siffran och varningen finns kvar åt den som håller kvar pekaren.
 *
 * <p>Utloggning fanns bara i den dolda raden. Knappen går till subscribe.html, som bär
 * inloggning, utloggning och avslut — ingen väg försvinner, den blir ett klick längre.
 */
function caRundaKnappar() {
  try {
    if (document.querySelector('.ca-hero-knappar')) return;
    var sub = document.querySelector('#ca-hero p.ca-sub');
    var bar = document.getElementById('ca-sub-bar');
    var promo = document.getElementById('ca-ev-promo');
    if (!sub) return;

    var rad = document.createElement('div');
    rad.className = 'ca-hero-knappar';

    function knapp(klass, ikon, href, etikett) {
      var a = document.createElement('a');
      a.className = 'ca-rundknapp' + (klass ? ' ' + klass : '');
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener';
      a.innerHTML = ikon;
      a.title = etikett;
      a.setAttribute('aria-label', etikett);
      return a;
    }

    var pren = knapp('', caValIkon('konto') + 'Mitt konto', CA_API_BASE + '/subscribe.html?from=bilradgivning', 'Prenumeration och konto');
    pren.id = 'ca-rund-pren';
    rad.appendChild(pren);

    var evLank = promo ? promo.querySelector('a') : null;
    var ev = knapp('ca-rund-ev', caValIkon('el') + 'Elbilsladdning',
      evLank ? evLank.href : 'https://elitrobban.se/elbilsladdning/',
      'AI EV Laddassistent — prova gratis');
    ev.id = 'ca-rund-ev';
    rad.appendChild(ev);
    rad.appendChild(knapp('ca-rund-bransle', caValIkon('bensin') + 'Bränslekostnad', 'https://elitrobban.se/branslekostnad-berakning/', 'Räkna ut vad en resa eller ett år kostar'));

    sub.parentNode.insertBefore(rad, sub.nextSibling);

    // Titeln följer kvotraden. Utan det här står det "Prenumeration och konto" även när
    // raden säger "2 av 30 sökningar kvar" — och just då är siffran det enda som betyder
    // något.
    if (!bar) return;
    function synka() {
      // Bara VÄNSTRA halvan: högra halvan är radens egna knappar ("Logga in",
      // "Prenumerera"), och de hamnade i tooltipen som "… Logga in Prenumerera / Logga in"
      // — brus framför den siffra som är hela anledningen att titta.
      var kalla = document.getElementById('ca-sub-left') || bar;
      var txt = (kalla.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) {
        pren.title = txt;
        pren.setAttribute('aria-label', txt);
      }
      pren.classList.toggle('ca-rund-larm', bar.classList.contains('ca-sub-bar-limited'));
      pren.classList.toggle('ca-rund-slut', bar.classList.contains('ca-sub-bar-slut'));
      pren.classList.toggle('ca-rund-prenumerant', bar.classList.contains('ca-sub-bar-prenumerant'));
    }
    synka();
    if ('MutationObserver' in window) {
      new MutationObserver(synka).observe(bar, {
        childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class']
      });
    }
  } catch (e) {
    try { console.warn('CarAdvice: de runda knapparna kunde inte byggas', e); } catch (x) {}
  }
}

/**
 * Byter 🚗 före "Hitta din drömbil" mot samma pärlvita 3D-bil som chatten har.
 *
 * <p>Emojin pekade åt VÄNSTER medan bilen i vägscenen under kör åt höger. Den bor i WP-sidans
 * manuella HTML-kopia, så den byts här från JS i stället för att sidan ska klistras om. WP:s
 * emoji-skript kan redan ha gjort den till en {@code <img class="emoji" alt="🚗">} — båda
 * formerna tas bort. Hittas ingen emoji läggs bilen ändå först, en gång.
 */
function caRubrikBil(h2) {
  if (h2.querySelector('.ca-rubrik-bil')) return;
  var nod = h2.firstChild;
  while (nod && nod.nodeType === 3 && !nod.nodeValue.trim()) nod = nod.nextSibling;
  if (nod && nod.nodeType === 3 && nod.nodeValue.indexOf('🚗') !== -1) {
    nod.nodeValue = nod.nodeValue.replace('🚗', '').replace(/^\s+/, '');
  } else if (nod && nod.nodeType === 1 && nod.tagName === 'IMG' && nod.getAttribute('alt') === '🚗') {
    var efter = nod.nextSibling;
    nod.parentNode.removeChild(nod);
    if (efter && efter.nodeType === 3) efter.nodeValue = efter.nodeValue.replace(/^\s+/, '');
  }
  var bil = document.createElement('span');
  bil.className = 'ca-rubrik-bil';
  bil.setAttribute('aria-hidden', 'true');
  bil.innerHTML =
    '<svg viewBox="2 8 53 31" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
        '<linearGradient id="ca-rub-lack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="42%" stop-color="#ece6ff"/><stop offset="100%" stop-color="#9f8fe0"/></linearGradient>' +
        '<linearGradient id="ca-rub-skugga" x1="0" y1="0" x2="0" y2="1"><stop offset="55%" stop-color="#2e1065" stop-opacity="0"/><stop offset="100%" stop-color="#2e1065" stop-opacity=".38"/></linearGradient>' +
        '<linearGradient id="ca-rub-ruta" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4b5fd"/><stop offset="55%" stop-color="#5b21b6"/><stop offset="100%" stop-color="#2e1065"/></linearGradient>' +
        '<radialGradient id="ca-rub-falg" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset="60%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/></radialGradient>' +
        '<radialGradient id="ca-rub-golv" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<ellipse cx="28" cy="37.2" rx="23" ry="1.8" fill="url(#ca-rub-golv)"/>' +
      '<path d="M4 27 Q4 21.2 10 20.2 L17 19.2 Q21.5 11.2 27.5 10.6 L35.5 10.6 Q41 11.2 45 18.6 L49.5 19.6 Q53 20.6 53 25 L53 29 Q53 31 51 31 L6 31 Q4 31 4 29 Z" fill="url(#ca-rub-lack)" stroke="#7c6bc4" stroke-width=".7"/>' +
      '<path d="M4 27 Q4 21.2 10 20.2 L17 19.2 Q21.5 11.2 27.5 10.6 L35.5 10.6 Q41 11.2 45 18.6 L49.5 19.6 Q53 20.6 53 25 L53 29 Q53 31 51 31 L6 31 Q4 31 4 29 Z" fill="url(#ca-rub-skugga)"/>' +
      '<path d="M19.5 17.6 Q23 12.4 27.8 11.9 L34.6 11.9" stroke="#fff" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
      '<path d="M8 22.4 Q18 20.9 30 20.9 L48 21.2" stroke="#fff" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".8"/>' +
      '<path d="M19.2 19 Q22.6 13 27.6 12.6 L30.2 12.6 L30.2 19 Z" fill="url(#ca-rub-ruta)"/>' +
      '<path d="M32 12.6 L35.4 12.6 Q39.4 13.1 42.6 19 L32 19 Z" fill="url(#ca-rub-ruta)"/>' +
      '<path d="M23.5 18.4 L27.4 13.4 L28.8 13.4 L24.9 18.4 Z" fill="#fff" opacity=".45"/>' +
      '<path d="M25.6 21.2 L23.6 25.4 L25.4 25 L24.4 28.6 L27.4 23.8 L25.5 24.2 Z" fill="#facc15" stroke="#ca8a04" stroke-width=".35" stroke-linejoin="round"/>' +
      '<rect x="3.8" y="21.8" width="2.4" height="2.6" rx="1" fill="#f43f5e"/>' +
      '<rect class="ca-rubrik-lampa" x="49.6" y="21.2" width="3.4" height="2.4" rx="1.1" fill="#fef08a"/>' +
      '<path d="M8.2 31 A6.8 6.8 0 0 1 21.8 31 Z" fill="#2e1065"/>' +
      '<path d="M35.2 31 A6.8 6.8 0 0 1 48.8 31 Z" fill="#2e1065"/>' +
      '<g class="ca-rubrik-hjul"><circle cx="15" cy="31" r="5.6" fill="#17122e"/><circle cx="15" cy="31" r="3.3" fill="url(#ca-rub-falg)"/><path d="M15 27.9 V34.1 M11.9 31 H18.1" stroke="#64748b" stroke-width=".9"/><circle cx="15" cy="31" r="1.1" fill="#475569"/></g>' +
      '<g class="ca-rubrik-hjul"><circle cx="42" cy="31" r="5.6" fill="#17122e"/><circle cx="42" cy="31" r="3.3" fill="url(#ca-rub-falg)"/><path d="M42 27.9 V34.1 M38.9 31 H45.1" stroke="#64748b" stroke-width=".9"/><circle cx="42" cy="31" r="1.1" fill="#475569"/></g>' +
    '</svg>';
  h2.insertBefore(bil, h2.firstChild);
}

/** Landskapets lager som [topp, höjd, rutans bredd, sekunder per varv, SVG, hur många px de följer pekaren]. */
function caVagLager() {
  function moln(x, y, s, o) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" opacity="' + o + '"><path d="M0 14c4-7 14-8 19-4 5-9 21-11 28-2 8-5 20-2 22 6z" fill="#ffd0b5"/><path d="M0 14c4-7 14-8 19-4 5-9 21-11 28-2 8-5 20-2 22 6z" fill="#8b3f93" opacity=".45" transform="translate(0 -2.5) scale(1 .88)"/></g>';
  }
  var stjarnor = '', i, x;
  for (i = 0; i < 34; i++) stjarnor += '<circle cx="' + (i * 97 % 640) + '" cy="' + (3 + i * 29 % 38) + '" r="' + (0.5 + i % 3 * 0.3) + '" fill="#fff" opacity="' + (0.35 + i % 4 * 0.15).toFixed(2) + '"/>';
  // Husen: höjd och bredd ur en fast talföljd, så staden ser likadan ut varje gång.
  var stad = '', hojder = [18, 30, 24, 44, 21, 35, 52, 27, 16, 38, 25, 46, 31, 20, 40, 23], n = 0;
  for (x = 24; x < 470; n++) {
    var h = hojder[n % 16], b = 14 + n * 7 % 13, lampor = '';
    for (var r = 0; r < Math.floor((h - 6) / 6); r++) for (var k = 0; k < Math.floor((b - 4) / 5); k++)
      if ((r * 5 + k * 3 + n * 7) % 4 < 2) lampor += 'M' + (x + 3 + k * 5) + ' ' + (62 - h + r * 6) + 'h2.2v2.6h-2.2z';
    stad += '<path d="M' + x + ' 60V' + (58 - h) + 'h' + b + 'V60z" fill="' + (n % 2 ? '#3d2166' : '#4b2a75') + '"/>' + (h > 43 ? '<path d="M' + (x + b / 2) + ' ' + (58 - h) + 'v-7" stroke="#4b2a75" stroke-width="1.5"/>' : '') + '<path d="' + lampor + '" fill="#ffd98a"/>';
    x += b + n * 5 % 7;
  }
  function gran(gx, s) {
    return '<g transform="translate(' + gx + ' 74) scale(' + s + ')"><path d="M-2 0v-9h4v9z" fill="#1a0f33"/><path d="M0-62l10 19H5l11 17H8l12 19h-40l12-19h-8l11-17h-5z" fill="#25143f"/><path d="M0-62l10 19H5l11 17H8l12 19H8L3-26z" fill="#ff9a6b" opacity=".28"/></g>';
  }
  function lykta(lx) {
    return '<path d="M' + lx + ' 74V16q0-7 8-7h9" fill="none" stroke="#1c1236" stroke-width="2.6"/><circle cx="' + (lx + 18) + '" cy="11" r="13" fill="#ffdf9a" opacity=".22"/><path d="M' + (lx + 12) + ' 8.5h12l-2 4h-8z" fill="#fff1c4"/>';
  }
  return [
    [0, 44, 640, 400, stjarnor, -2],
    [12, 50, 720, 130, moln(40, 18, 1.5, .8) + moln(230, 4, 1, .55) + moln(400, 22, 1.8, .75) + moln(610, 8, 1.1, .6), -4],
    [58, 48, 900, 110, '<path d="M0 48V30l70-20 60 16 80-24 90 28 70-14 80 18 90-32 100 28 80-12 90 18 90-14v26z" fill="#a34a8c"/><path d="M210 2l90 28-40-4-22 6-12-14-30 8zM540 2l100 28-44-6-20 6-14-12-32 6z" fill="#ffb08a" opacity=".5"/>', -6],
    [46, 60, 900, 62, stad + '<path d="M470 60c40-26 90-34 140-20 40-22 100-26 150 0 40-10 90-4 140 20z" fill="#55287a"/>', -9],
    [108, 34, 300, 16, '<g fill="none" stroke="#ffe3c2" stroke-linecap="round"><path d="M12 5h26M96 9h18M170 4h30M250 8h20" stroke-width="1" opacity=".6"/><path d="M40 18h38M140 15h26M214 20h44" stroke-width="1.4" opacity=".42"/><path d="M4 29h50M110 28h40M196 31h56" stroke-width="1.8" opacity=".26"/></g>', -11],
    [72, 74, 760, 6.5, '<path d="M0 74v-6q60-7 130-3t150-2 160 2 150-3 170 6v6z" fill="#25143f"/>' + gran(70, .8) + gran(98, 1.05) + gran(128, .68) + lykta(210) + gran(330, .92) + gran(356, .62) + gran(500, .75) + gran(526, 1) + lykta(590) + gran(700, .7) +
      '<path d="M0 62h760" stroke="#e9d5ff" stroke-width="2.2" opacity=".6"/><path d="M19 61v13M57 61v13M95 61v13M133 61v13M171 61v13M209 61v13M247 61v13M285 61v13M323 61v13M361 61v13M399 61v13M437 61v13M475 61v13M513 61v13M551 61v13M589 61v13M627 61v13M665 61v13M703 61v13M741 61v13" stroke="#cdb4f0" stroke-width="1.8" opacity=".5"/>', -18]
  ];
}

/** Vägscenens innehåll. id skiljer gradienterna åt när scenen står på två ställen, vid rubriken och under sökningen. */
function caVagScen(id, andra) {
  var lager = caVagLager().map(function(l) {
    var ruta = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + l[2] + ' ' + l[1] + '" width="' + l[2] + '" height="' + l[1] + '">' + l[4] + '</svg>';
    return '<div class="ca-vag-lager" style="top:' + l[0] + 'px;height:' + l[1] + 'px;--w:' + l[2] + 'px;--t:' + l[3] + 's;--d:' + l[5] + ';background-image:url(&quot;data:image/svg+xml,' + encodeURIComponent(ruta) + '&quot;)"></div>';
  });
  // Ordningen är djupet: solen bakom bergen, havet framför dem, träden framför havet.
  return '<div class="ca-vag-scen">' + lager[0] + '<div class="ca-vag-stjarnfall"></div><div class="ca-vag-sol"></div>' + lager[1] + lager[2] + lager[3] +
    '<div class="ca-vag-hav"></div><div class="ca-vag-solgata"></div>' + lager[4] + lager[5] +
    '<div class="ca-vag-bana"></div>' + (andra || '') + '<div class="ca-vag-linje"></div>' +
    '<div class="ca-vag-bil">' + caKatBil(id + '-1', caValdKat()) + '</div>' +
    (andra ? '' : '<div class="ca-vag-bil ca-vag-sport">' + caVagBil(id + '-2', '#ffb0a0', '#ef3b45', '#7d0f2a') + '</div>') + '</div>';
}

function caValdKat() {
  var el = document.getElementById('ca-category');
  return el && CA_KAT_BIL[el.value] ? el.value : 'familjebil';
}
function caKatBil(id, kat) {
  var b = CA_KAT_BIL[kat];
  return caVagBil(id, b[0], b[1], b[2], b[3]);
}

/**
 * Bilen i scenen och bilen på budgetreglaget är den biltyp man valt. Vid ett byte kör den gamla ut åt höger
 * och den nya in från vänster. Körs från caSynkaChips, så att även sparade sökningar och Nollställ byter bil.
 */
function caBytVagBil() {
  var kat = caValdKat();
  var regel = document.getElementById('ca-budget-slider');
  if (regel && regel.dataset.bil !== kat) {
    regel.dataset.bil = kat;
    document.getElementById('ca-hero').style.setProperty('--ca-tumme', 'url("data:image/svg+xml,' + encodeURIComponent(caKatBil('t', kat).replace('viewBox="0 0 240 78"', 'width="240" height="88" viewBox="0 -10 240 88"')) + '")');
  }
  // 3D-scenen har egna bilar och byter även bilden på reglaget.
  if (window.caDrom3d && window.caDrom3d.klar) { window.caDrom3d.byt(kat); return; }
  var plats = document.querySelector('#ca-hero .ca-rubrikrad .ca-vag-bil:not(.ca-vag-sport)');
  if (!plats) return;
  var forst = !plats.dataset.bil;
  if (plats.dataset.bil === kat) return;
  plats.dataset.bil = kat;
  var stilla = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ny() { plats.innerHTML = caKatBil('ca-vb1-' + kat, kat); }
  if (forst || stilla || !plats.animate) { ny(); return; }
  plats.getAnimations().forEach(function(a) { a.cancel(); });
  var bredd = plats.parentNode.offsetWidth;
  var ut = plats.animate([{ transform: 'none' }, { transform: 'translateX(-12px)', offset: .2 }, { transform: 'translateX(' + bredd + 'px)' }], { duration: 620, easing: 'cubic-bezier(.6,0,.9,.6)' });
  ut.onfinish = function() {
    ny();
    plats.animate([{ transform: 'translateX(' + -(plats.offsetLeft + 260) + 'px)' }, { transform: 'translateX(16px)', offset: .8 }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.15,.7,.3,1)' });
  };
}

/** Hämtar 3D-scenerna när formuläret redan står klart. Uteblir de fungerar allt med SVG-scenerna. */
function caLaddaDrom3d() {
  if (window.caDrom3d || !document.head || !window.WebGL2RenderingContext) return;
  var s = document.createElement('script');
  s.src = CA_API_BASE + '/drombil-3d.js';
  s.async = true;
  document.head.appendChild(s);
}
window.caBurnLage = caBurnLage;
window.caVarvraknare = caVarvraknare;
window.caUpdateSliderFill = caUpdateSliderFill;
/** Tillbaka till SVG-bilarna när 3D-ytan försvunnit. */
window.caDromSvg = function() {
  ['ca-category', 'ca-charger'].forEach(function(id) {
    var rad = document.getElementById(id) && document.getElementById(id).nextSibling;
    Array.prototype.forEach.call(rad && rad.children || [], function(b) { b.firstChild.innerHTML = CA_IKONER[id][b.dataset.varde] || ''; });
  });
  var regel = document.getElementById('ca-budget-slider');
  if (regel) regel.dataset.bil = '';
  caBytVagBil();
  caUpdateSliderFill();
};

/** Scenen under sökningen, med burnouten i. */
function caSokScen(visa) {
  var loader = document.getElementById('ca-loader');
  var ram = document.getElementById('ca-sok-scen');
  if (!visa) { if (caBurnStopp) caBurnStopp(); caBurnStopp = null; if (ram) ram.remove(); return; }
  if (!loader || ram) return;
  var andra = ['suv', 'smaabil', 'laddhybrid', 'elbil', 'familjebil'].filter(function(k) { return k !== caValdKat(); }).map(function(k, i) {
    return '<div class="ca-vag-omkord" style="animation-delay:' + (i * 1.1 - .6).toFixed(1) + 's">' + caKatBil('ca-om' + i, k) + '</div>';
  }).join('');
  ram = document.createElement('div');
  ram.id = 'ca-sok-scen';
  ram.className = 'ca-vagram';
  ram.setAttribute('aria-hidden', 'true');
  if (window.caDrom3d && window.caDrom3d.klar) {
    ram.innerHTML = '<div class="ca-vag">' + caVarvraknare() + '</div>';
    loader.insertBefore(ram, loader.firstChild);
    caBurnStopp = window.caDrom3d.sok(ram);
    return;
  }
  ram.innerHTML = '<div class="ca-vag ca-vag-fort">' + caVagScen('ca-sok', andra) + '</div>';
  ram.querySelector('.ca-vag-scen').appendChild(document.createElement('canvas')).className = 'ca-vag-rok';
  ram.firstChild.insertAdjacentHTML('beforeend', caVarvraknare());
  loader.insertBefore(ram, loader.firstChild);
  caBurnStopp = caBurnout(ram);
}
/**
 * Blir 3D klart medan sökningen redan pågår byts SVG-scenen mot 3D-scenen, för spelet finns bara där.
 * På en mobil hinner man ofta trycka på Sök innan grafiken är byggd, och då kom "Kör medan du väntar" aldrig.
 */
function caSokScenTill3d() {
  var ram = document.getElementById('ca-sok-scen');
  if (!ram || ram.classList.contains('ca-3d')) return;
  caSokScen(false);
  caSokScen(true);
}
document.addEventListener('ca-3d-klar', caSokScenTill3d);

/** Scenen och bilrutorna lutar sig efter muspekaren. Bara med riktig pekare, och aldrig vid reducerad rörelse. */
function caLutaEfterPekaren() {
  if (!window.matchMedia || !window.matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches) return;
  function luta(yta, valj) {
    var mal = null, x = 0, y = 0, vantar = false;
    function slapp() { if (mal) { ['--lx', '--ly'].forEach(function(p) { mal.style.removeProperty(p); }); mal = null; } }
    yta.addEventListener('pointermove', function(e) {
      var ny = valj(e.target);
      if (ny !== mal) slapp();
      mal = ny; x = e.clientX; y = e.clientY;
      if (!mal || vantar) return;
      vantar = true;
      requestAnimationFrame(function() {
        vantar = false;
        if (!mal) return;
        var r = mal.getBoundingClientRect();
        mal.style.setProperty('--lx', Math.max(-1, Math.min(1, (x - r.left) / r.width * 2 - 1)).toFixed(3));
        mal.style.setProperty('--ly', Math.max(-1, Math.min(1, (y - r.top) / r.height * 2 - 1)).toFixed(3));
      });
    });
    yta.addEventListener('pointerleave', slapp);
  }
  var ram = document.querySelector('#ca-hero .ca-rubrikrad .ca-vagram');
  if (ram) luta(ram, function() { return ram; });
  var rad = document.querySelector('.ca-kat-panel .ca-chips');
  if (rad) luta(rad, function(t) { return t.closest('.ca-chip'); });
}

/**
 * Sätter vägen under rubriken.
 *
 * <p>Idempotent: körs om utan att dubblera, eftersom WP-sidan kan ladda skriptet en gång till
 * vid mjuka sidbyten. Saknas rubriken händer ingenting — hellre ingen väg än ett undantag som
 * stoppar resten av initieringen.
 *
 * <p>Raden är en KOLUMN: rubriken överst till vänster, remsan i full bredd under.
 */
function caByggVag() {
  try {
    if (document.querySelector('.ca-vag')) return;
    var hero = document.getElementById('ca-hero');
    var h2 = hero && hero.querySelector('h2');
    if (!h2) return;

    var rad = document.createElement('div');
    rad.className = 'ca-rubrikrad';
    h2.parentNode.insertBefore(rad, h2);
    rad.appendChild(h2);
    caRubrikBil(h2);

    // Bäraren tar aria-hidden för hela stycket: ramen och scenen är en dekoration, och en
    // skärmläsare ska inte hitta två tomma lådor i stället för en.
    var ram = document.createElement('div');
    ram.className = 'ca-vagram';
    ram.setAttribute('aria-hidden', 'true');

    var vag = document.createElement('div');
    vag.className = 'ca-vag';
    vag.innerHTML = caVagScen('ca-vb');
    ram.appendChild(vag);
    rad.appendChild(ram);
  } catch (e) {
    try { console.warn('CarAdvice: vägen vid rubriken kunde inte byggas', e); } catch (x) {}
  }
}

// ── Litet liv i knapparna ────────────────────────────────────────────────────
// Kategorichipsen stod helt still tills man förde muspekaren över dem. Nu andas ikonerna
// och den valda kategorin glöder långsamt.
//
// Förskjutna starter (nth-child) med flit: rör sig alla i takt läses det som ett fel i
// renderingen snarare än som liv. Samma skäl som de tre kortens färgkanter fick olika
// startlägen.
//
// Bara transform, opacity och box-shadow — de kostar ingen omritning av layouten. Ytorna är
// dessutom små, till skillnad från heron där en animerad filter:hue-rotate mätte 31,4 mot
// 43,9 fps och därför togs bort.
(function caRorelseCss() {
  if (document.getElementById('ca-rorelse-css')) return;
  var s = document.createElement('style');
  s.id = 'ca-rorelse-css';
  var d = '';
  // Ikonerna: en kategori i taget, var och en en bit in i cykeln
  for (var i = 1; i <= 6; i++) {
    d += '.ca-chips .ca-chip:nth-child(' + i + ') .ca-chip-ikon{animation-delay:-' + (i * 0.62).toFixed(2) + 's;}';
  }
  s.textContent = [
    '@keyframes ca-ikon-liv{0%,100%{transform:translateY(0) rotate(0deg)}',
      '50%{transform:translateY(-1.6px) rotate(-4deg)}}',
    '@keyframes ca-chip-glod{0%,100%{box-shadow:0 0 0 1px rgba(167,139,250,.3),0 4px 16px -4px rgba(139,92,246,.55)}',
      '50%{box-shadow:0 0 0 1px rgba(167,139,250,.6),0 7px 26px -3px rgba(139,92,246,.95)}}',
    '.ca-chip-ikon{animation:ca-ikon-liv 3.4s ease-in-out infinite;}',
    // animation:none och inte play-state:paused — en pausad animation fortsätter skriva sitt
    // värde och vinner då över hover-transformen, som därmed aldrig syntes.
    '.ca-chip:hover .ca-chip-ikon{animation:none;transform:scale(1.12);}',
    '.ca-chip-aktiv{animation:ca-chip-glod 2.8s ease-in-out infinite;}',
    d,
    '@media(prefers-reduced-motion:reduce){.ca-chip-ikon,.ca-chip-aktiv{animation:none!important;}}'
  ].join('');
  (document.body || document.documentElement).appendChild(s);
})();

/**
 * Formuläret som upphöjda paneler: bilkategorin överst i full bredd, budgeten till vänster och laddaren till höger.
 *
 * Panelen till höger är en egen låda runt laddarfrågan, drivmedelsraden och notisen. Laddarfrågan göms när man valt
 * bensin eller diesel, och då står de andra två kvar i stället för att lämna ett tomt hål.
 */
/** Reglaget går till 4 000 mil. Fältet bredvid tar mer än så. */
var CA_MIL_MIN = 100, CA_MIL_MAX = 4000;

/**
 * Frågan om körsträckan: ett reglage som budgetens, med talet i ett fält som går att skriva i.
 * Fältet är värdet. Reglaget och märkena under skriver i det och skickar samma händelser.
 */
function caKmPanel(ruta, km) {
  var etikett = ruta.querySelector('label'), hint = document.getElementById('ca-km-hint');
  if (hint) hint.remove();
  km.inputMode = 'numeric';
  var topp = document.createElement('div'), falt = document.createElement('span'), dag = document.createElement('p');
  topp.className = 'ca-km-topp';
  falt.className = 'ca-km-falt';
  ruta.insertBefore(topp, ruta.firstChild);
  if (etikett) { etikett.textContent = 'Mil per år'; etikett.htmlFor = 'ca-km'; topp.appendChild(etikett); }
  topp.appendChild(falt);
  falt.appendChild(km);
  falt.insertAdjacentHTML('beforeend', '<span>mil</span>');

  var reglage = document.createElement('input');
  reglage.type = 'range';
  reglage.id = 'ca-km-reglage';
  reglage.min = CA_MIL_MIN;
  reglage.max = CA_MIL_MAX;
  reglage.step = 50;
  reglage.setAttribute('aria-label', 'Körsträcka per år i mil');
  ruta.appendChild(reglage);

  function satt(mil, klar) {
    km.value = mil;
    km.dispatchEvent(new Event('input', { bubbles: true }));
    if (klar) km.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function andel(mil) { return Math.max(0, Math.min(1, (mil - CA_MIL_MIN) / (CA_MIL_MAX - CA_MIL_MIN))); }
  var marken = document.createElement('div');
  marken.className = 'ca-km-val';
  [[500], [CA_KM_SNITT, 'snitt'], [2500], [3500]].forEach(function(v) {
    var k = document.createElement('button');
    k.type = 'button';
    k.dataset.mil = v[0];
    k.style.setProperty('--p', andel(v[0]));
    k.textContent = v[1] || Number(v[0]).toLocaleString('sv-SE');
    k.setAttribute('aria-label', Number(v[0]).toLocaleString('sv-SE') + ' mil per år' + (v[1] ? ', snittet' : ''));
    k.addEventListener('click', function() { satt(v[0], true); });
    marken.appendChild(k);
  });
  ruta.appendChild(marken);
  dag.className = 'ca-km-dag';
  ruta.appendChild(dag);

  // Medan man drar äger reglaget sitt läge. Annars hoppar det till närmaste steg.
  var drar = false;
  reglage.addEventListener('input', function() { drar = true; satt(reglage.value); drar = false; });
  reglage.addEventListener('change', function() { km.dispatchEvent(new Event('change', { bubbles: true })); });
  var vanta;
  function visa() {
    var n = parseInt(km.value);
    Array.prototype.forEach.call(marken.children, function(k) { k.setAttribute('aria-pressed', String(k.dataset.mil === String(n))); });
    if (n >= 0) {
      if (!drar) reglage.value = n;
      reglage.style.setProperty('--p', andel(n));
      reglage.setAttribute('aria-valuetext', n.toLocaleString('sv-SE') + ' mil');
    }
    dag.innerHTML = n >= 100 ? '<b>Ungefär ' + caMil(n * 10 / 365) + ' mil om dagen.</b>' : 'Fyll i minst 100 mil om året.';
  }
  km.addEventListener('input', function() {
    visa();
    clearTimeout(vanta);
    vanta = setTimeout(caKmAndrad, 350);
  });
  km.addEventListener('change', visa);
  // Förval och sparade sökningar sätter fältet utan händelse. caUpdateSliderFill körs i samma veva.
  window.caKmVisa = visa;
  visa();
}

function caLyftFormular() {
  if (document.getElementById('ca-form-css')) return;
  var kat = document.getElementById('ca-category'), chg = document.getElementById('ca-charger');
  var budget = document.getElementById('ca-budget-slider');
  if (!kat || !chg || !budget || !kat.closest) return;
  var katRuta = kat.closest('.ca-field'), chgRuta = chg.closest('.ca-field'), budRuta = budget.closest('.ca-field');
  if (!katRuta || !chgRuta || !budRuta || !katRuta.parentNode) return;

  var plugg = 'width:64px;height:44px;margin-top:0;border:0;border-radius:12px;box-shadow:none;background:var(--ca-tumme) 50% 50%/64px 23.5px no-repeat;';
  var panel = 'background:linear-gradient(165deg,rgba(76,58,150,.55),rgba(24,17,58,.82));border:1px solid rgba(196,181,253,.2);border-radius:18px;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 6px 0 #110c2b,0 20px 34px -16px rgba(0,0,0,.75);';
  var s = document.createElement('style');
  s.id = 'ca-form-css';
  s.textContent = [
    '#ca-hero .ca-panel{' + panel + 'padding:18px;box-sizing:border-box;min-width:0;}',
    '#ca-hero .ca-form-rad{display:grid;grid-template-columns:1fr 1fr;gap:20px 16px;margin-bottom:24px;}',
    '#ca-hero .ca-kat-panel{grid-column:1/-1;}',
    '#ca-hero .ca-panel .ca-field{margin:0;}#ca-hero .ca-hoger{display:flex;flex-direction:column;gap:14px;}',
    '#ca-hero .ca-hoger #ca-fuel-sum,#ca-hero .ca-hoger #ca-usedcar-note{margin:0;}',
    '#ca-hero .ca-panel>label,#ca-hero .ca-panel .ca-field>label{color:#fff;font-size:.86rem;letter-spacing:.02em;text-transform:none;}',
    '.ca-val-ikon{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;display:block;}',
    // Bilkategorierna: en liten scen per bil. Bara den valda bilen rullar och har ljuset tänt.
    '#ca-wrap .ca-kat-panel .ca-chips{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;}',
    '#ca-wrap .ca-kat-panel .ca-chip{--a:#ff9f7a;--b:#7b2a6b;padding:0 0 10px;gap:0;border:0;border-radius:15px;overflow:hidden;background:#1b1442;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 5px 0 #0e0925;font-size:.84rem;color:#e9e4ff;min-width:0;transition:transform .2s cubic-bezier(.3,1.5,.5,1),box-shadow .2s;}',
    '#ca-wrap .ca-kat-panel .ca-chip:nth-child(2){--a:#f7a8c4;--b:#5b2f9c;}#ca-wrap .ca-kat-panel .ca-chip:nth-child(3){--a:#9ad7ff;--b:#23418f;}',
    '#ca-wrap .ca-kat-panel .ca-chip:nth-child(4){--a:#b5f5c8;--b:#0f5c5c;}#ca-wrap .ca-kat-panel .ca-chip:nth-child(5){--a:#ffe08f;--b:#8a3d3d;}',
    '#ca-wrap .ca-kat-panel .ca-chip-ikon{display:block;width:100%;box-sizing:border-box;padding:26px 11% 7px;margin-bottom:9px;filter:none;animation:none;transform:none;overflow:hidden;',
      'background:linear-gradient(0deg,#211a3a 0 17px,rgba(255,235,205,.75) 17px 18.5px,transparent 18.5px),radial-gradient(circle at 74% 62%,#fff6d8 0 9px,rgba(255,246,216,.35) 10px 20px,transparent 34px),linear-gradient(180deg,var(--b),var(--a));opacity:.72;transition:opacity .2s;}',
    '#ca-wrap .ca-kat-panel .ca-chip-ikon svg{width:100%;height:auto;aspect-ratio:240/78;filter:none;transition:transform .45s cubic-bezier(.2,.9,.3,1);}',
    '#ca-wrap .ca-kat-panel .ca-chip[data-varde=elbil] .ca-chip-ikon{padding-left:21%;padding-right:7%;}',
    '#ca-wrap .ca-kat-panel .ca-chip .ca-vag-hjul,#ca-wrap .ca-kat-panel .ca-chip .ca-vag-kaross{animation-play-state:paused;}#ca-wrap .ca-kat-panel .ca-chip .ca-vag-ljus{opacity:0;animation:none;}',
    '#ca-wrap .ca-kat-panel .ca-chip:hover,#ca-wrap .ca-kat-panel .ca-chip-aktiv{transform:perspective(500px) translateY(-4px) rotateY(calc(var(--lx,0)*11deg)) rotateX(calc(var(--ly,0)*-9deg));background:#2a1f63;box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 9px 0 #0e0925,0 18px 28px -10px var(--a);}',
    '#ca-wrap .ca-kat-panel .ca-chip:active{transform:translateY(2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 3px 0 #0e0925;}',
    '#ca-wrap .ca-kat-panel .ca-chip:hover .ca-chip-ikon,#ca-wrap .ca-kat-panel .ca-chip-aktiv .ca-chip-ikon{opacity:1;}',
    '#ca-wrap .ca-kat-panel .ca-chip-aktiv .ca-vag-hjul,#ca-wrap .ca-kat-panel .ca-chip-aktiv .ca-vag-kaross{animation-play-state:running;}#ca-wrap .ca-kat-panel .ca-chip-aktiv .ca-vag-ljus{opacity:.85;}',
    '#ca-wrap .ca-kat-panel .ca-chip-aktiv[data-varde=elbil] .ca-vag-hjul,#ca-wrap .ca-kat-panel .ca-chip-aktiv[data-varde=elbil] .ca-vag-kaross{animation-play-state:paused;}',
    '#ca-wrap .ca-kat-panel .ca-chip:hover .ca-chip-ikon svg{transform:translateX(5px);}#ca-wrap .ca-kat-panel .ca-chip[data-varde=elbil]:hover .ca-chip-ikon svg{transform:none;}',
    '#ca-wrap .ca-kat-panel .ca-chip-hint{margin-top:5px;font-size:.72rem;color:#cfc6f7;}',
    // De små valen: ikon bredvid text, samma tryckbara kant
    '#ca-hero .ca-hoger .ca-chips{display:grid;grid-template-columns:1fr 1fr;gap:10px;}',
    '#ca-hero .ca-hoger .ca-chip{flex-direction:row;justify-content:center;gap:10px;min-height:52px;font-size:.9rem;border-radius:13px;box-shadow:0 4px 0 #0e0925;}',
    '#ca-hero .ca-chip-ikon:has(.ca-val-ikon){filter:none;opacity:.8;}#ca-hero .ca-chip-aktiv .ca-chip-ikon:has(.ca-val-ikon){opacity:1;}',
    '#ca-hero .ca-chip-ikon svg.ca-val-ikon{width:26px;height:26px;filter:none;}',
    '#ca-fuel-sum .ca-val-ikon{width:18px;height:18px;}#ca-fuel-sum .ca-fuel-sum-varde{display:inline-flex;align-items:center;gap:6px;}#ca-hero .ca-fuel-sum-etikett{text-transform:none;font-size:.76rem;color:#b9b1dc;}#ca-hero .ca-fuel-sum-hjalp{color:#a9a1cf;}#ca-hero .ca-blocket-note{color:#b9b1dc;}',
    // Budgeten är en väg, och handtaget är bilen som kör på den
    '#ca-wrap .ca-slider-track{height:18px;margin:26px 0 12px;border-radius:9px;background:linear-gradient(180deg,#2b2347,#171129);box-shadow:inset 0 2px 4px rgba(0,0,0,.6),0 1px 0 rgba(255,255,255,.14);}',
    '#ca-wrap .ca-slider-track::before{content:"";position:absolute;left:10px;right:10px;top:8px;height:2px;border-radius:2px;background:repeating-linear-gradient(90deg,rgba(255,231,184,.55) 0 12px,transparent 12px 24px);}',
    '#ca-wrap #ca-slider-fill{height:18px;border-radius:9px;background:repeating-linear-gradient(90deg,#fff3d1 0 12px,transparent 12px 24px) 10px 8px/100% 2px no-repeat,linear-gradient(90deg,#6d3fd1,#e0528b 60%,#ff9f5c);box-shadow:0 0 18px -2px rgba(255,130,100,.6);}',
    '#ca-wrap #ca-budget-slider{top:-20px;height:44px;}',
    '#ca-wrap #ca-budget-slider::-webkit-slider-thumb{' + plugg + '}#ca-wrap #ca-budget-slider::-moz-range-thumb{' + plugg + '}',
    '#ca-wrap #ca-budget-slider:active::-webkit-slider-thumb{box-shadow:none;transform:scale(1.08) rotate(-2deg);}#ca-wrap #ca-budget-slider:active::-moz-range-thumb{box-shadow:none;transform:scale(1.08) rotate(-2deg);}',
    '#ca-wrap #ca-budget-slider:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 3px rgba(196,181,253,.8);}#ca-wrap #ca-budget-slider:focus-visible::-moz-range-thumb{box-shadow:0 0 0 3px rgba(196,181,253,.8);}',
    '#ca-wrap .ca-slider-ticks{margin:0 32px;}#ca-wrap .ca-slider-ticks span{transform:translateX(-50%)!important;color:#a9a1cf;}',
    '#ca-wrap .ca-budget-val{font-size:1.2rem;background:linear-gradient(180deg,#fff,#ffd9b0);color:#3b1a5a;border:0;font-weight:800;box-shadow:0 3px 0 #a8573f;}',
    // Knapparna under scenen, med text
    // Knapparna överst: ikonen på en egen platta i appens färg (--k). På mobilen tre lika breda, med ikonen över namnet.
    // Kontots lägen (prenumerant, börjar ta slut, slut) byter färg på samma sätt.
    '#ca-hero .ca-rundknapp{--k:#a78bfa;--b:#4c3a96;width:auto;height:46px;box-sizing:border-box;gap:9px;padding:0 13px 0 7px;border:0;border-radius:15px;font-size:.86rem;font-weight:700;line-height:1.2;color:#fff;background:linear-gradient(170deg,var(--b),color-mix(in srgb,var(--b) 45%,#120b2e));box-shadow:0 4px 0 #0d0826;}#ca-hero .ca-rundknapp.ca-rund-ev{--k:#34d399;--b:#0b6b58;}#ca-hero .ca-rundknapp.ca-rund-bransle{--k:#fb923c;--b:#9a4318;}#ca-hero .ca-rundknapp.ca-rund-prenumerant{--k:#22d3ee;--b:#0e5f86;}#ca-hero .ca-rundknapp.ca-rund-larm{--k:#fbbf24;--b:#86600a;}#ca-hero .ca-rundknapp.ca-rund-slut{--k:#f87171;--b:#8f1d2c;}',
    '#ca-hero .ca-rundknapp .ca-val-ikon{flex:none;width:33px;height:33px;box-sizing:border-box;padding:6px;border-radius:10px;color:#160d33!important;background:var(--k)!important;filter:none!important;}#ca-hero .ca-rundknapp:hover{transform:translateY(-2px);box-shadow:0 6px 0 #0d0826;}#ca-hero .ca-rundknapp:active{transform:translateY(3px);box-shadow:0 1px 0 #0d0826;}#ca-hero .ca-rundknapp:focus-visible{outline:3px solid #fff;outline-offset:3px;}#ca-hero .ca-rundknapp.ca-rund-slut::after{border-radius:19px;}',
    '#ca-hero .ca-hopfall-btn,#ca-hero #ca-fler-btn{border-style:solid;border-color:rgba(196,181,253,.24);border-radius:14px;min-height:50px;}#ca-hero .ca-fler-hint{color:#b3abd6;}',
    // Sökknappen går att trycka ner
    '#ca-hero #ca-btn{min-height:60px;border-radius:16px;font-size:1.12rem;font-weight:800;box-shadow:inset 0 2px 0 rgba(255,255,255,.35),0 7px 0 #4a1d8f,0 22px 36px -12px rgba(168,85,247,.8)!important;transition:transform .12s,box-shadow .12s;}',
    '#ca-hero #ca-btn:hover{transform:translateY(-2px);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 9px 0 #4a1d8f,0 26px 40px -12px rgba(168,85,247,.95)!important;}#ca-hero #ca-btn:active{transform:translateY(5px);box-shadow:inset 0 2px 0 rgba(255,255,255,.2),0 2px 0 #4a1d8f!important;}#ca-hero #ca-smaval{margin-top:14px;}',
    '#ca-hero #ca-fler:not([hidden]){' + panel + 'padding:18px;margin-bottom:24px;}#ca-hero #ca-fler .ca-field{margin:0;min-width:0;}#ca-hero #ca-fler .ca-field>label{color:#fff;font-size:.86rem;letter-spacing:.02em;text-transform:none;}#ca-hero #ca-fler .ca-chips{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;}#ca-hero #ca-km-hint{color:#b9b1dc!important;}',
    // Sidans tema ger listorna 20 px luft uppe och nere. I en 44 px hög ruta försvann texten helt.
    '#ca-wrap #ca-hero #ca-fler select{height:52px;padding-top:0!important;padding-bottom:0!important;font-weight:600;}',
    // Duellen
    '#ca-hero #ca-freecompare{' + panel + 'padding:18px;margin-bottom:24px;}#ca-hero .ca-fc-sub{margin:0 0 14px;color:#cfc6f7;font-size:.86rem;}',
    '#ca-hero .ca-fc-pickers{display:grid;grid-template-columns:minmax(0,1fr) 62px minmax(0,1fr);align-items:center;gap:16px 0;}',
    '.ca-duell-ruta{min-width:0;border-radius:16px;overflow:hidden;background:#1b1442;box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 5px 0 #0e0925;transition:transform .2s cubic-bezier(.3,1.5,.5,1);}.ca-duell-ruta:hover{transform:translateY(-3px);}',
    '.ca-duell-plats{position:relative;height:150px;cursor:pointer;overflow:hidden;background:linear-gradient(0deg,#211a3a 0 34px,rgba(255,235,205,.75) 34px 36px,transparent 36px),radial-gradient(circle at 50% 66%,rgba(255,240,200,.75),transparent 46%),linear-gradient(180deg,#5b2f9c,#ff9f7a);}.ca-duell-2 .ca-duell-plats{background:linear-gradient(0deg,#211a3a 0 34px,rgba(255,235,205,.75) 34px 36px,transparent 36px),radial-gradient(circle at 50% 66%,rgba(235,255,240,.7),transparent 46%),linear-gradient(180deg,#0f3f78,#8fd6ff);}',
    '.ca-duell-bil{position:absolute;left:50%;bottom:15px;width:min(74%,230px);transform:translateX(-50%);}.ca-duell-2 .ca-duell-bil{transform:translateX(-50%) scaleX(-1);}.ca-duell-bil svg{display:block;width:100%;height:auto;overflow:visible;}.ca-duell-bil .ca-vag-hjul{animation-play-state:paused;}',
    // Medan jämförelsen hämtas varvar bilarna mot varandra
    '#ca-hero .ca-duell-varvar .ca-vag-hjul{animation-play-state:running;animation-duration:.18s;}#ca-hero .ca-duell-varvar .ca-vag-kaross{animation-duration:.09s;}#ca-hero .ca-duell-varvar .ca-fc-vs{animation:ca-duell-puls .6s ease-in-out infinite alternate;}@keyframes ca-duell-puls{to{transform:rotate(-8deg) scale(1.18);}}',
    '.ca-duell-foto{position:absolute;inset:0;}.ca-duell-foto img{width:100%;height:100%;object-fit:cover;object-position:50% 60%;display:block;}',
    '#ca-hero .ca-duell-namn{display:block;margin:11px 14px 0;font-size:.76rem;font-weight:700;color:#c4b5fd;text-transform:none;letter-spacing:.02em;}#ca-hero .ca-duell-2 .ca-duell-namn{color:#7dd3fc;}#ca-hero .ca-duell-1{box-shadow:inset 0 -5px 0 #a78bfa,0 7px 0 #0e0925;}#ca-hero .ca-duell-2{box-shadow:inset 0 -5px 0 #38bdf8,0 7px 0 #0e0925;}',
    '#ca-wrap #ca-hero .ca-fc-input{display:block;width:100%;box-sizing:border-box;min-height:44px;margin:0;padding:4px 34px 10px 14px;border:0;border-radius:0;font-size:1.02rem;font-weight:800;color:#fff;text-overflow:ellipsis;background:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 12 8\' fill=\'none\' stroke=\'%23cfc6f7\' stroke-width=\'2\' stroke-linecap=\'round\'%3E%3Cpath d=\'M1.5 1.5L6 6l4.5-4.5\'/%3E%3C/svg%3E") calc(100% - 14px) 45%/12px 8px no-repeat;}#ca-hero .ca-fc-input::placeholder{color:#cfc6f7;opacity:1;}#ca-hero .ca-duell-ruta:focus-within{outline:2px solid rgba(196,181,253,.85);outline-offset:3px;}#ca-hero .ca-fc-input:focus{outline:none;box-shadow:none;}',
    '#ca-hero .ca-fc-vs{position:relative;z-index:2;justify-self:center;display:grid;place-items:center;width:58px;height:58px;margin:0 -8px;border-radius:50%;font-size:1.15rem;font-weight:900;font-style:italic;color:#3b1a5a;background:linear-gradient(180deg,#fff,#ffc88a);box-shadow:0 4px 0 #a8573f,0 0 0 6px rgba(27,20,66,.9),0 0 34px 4px rgba(255,160,110,.55);}',
    '#ca-wrap #ca-hero #ca-fc-btn{grid-column:1/-1;width:100%;min-height:54px;margin:16px 0 6px;border-radius:15px;font-size:1.05rem;font-weight:800;box-shadow:inset 0 2px 0 rgba(255,255,255,.3),0 6px 0 #4a1d8f;}#ca-wrap #ca-hero #ca-fc-btn:active{transform:translateY(4px);box-shadow:inset 0 2px 0 rgba(255,255,255,.2),0 2px 0 #4a1d8f;}',
    '#ca-fc-fel{margin:8px 0 0;font-size:.88rem;font-weight:600;color:#ffb4b4;}#ca-fc-loader{margin-top:12px;text-align:center;font-weight:700;color:#fff;}',
    // Utfällningsraderna: ikon före, tydlig pil efter
    '#ca-hero .ca-hopfall-btn,#ca-hero #ca-fler-btn{font-size:.95rem;color:#fff;background:linear-gradient(165deg,rgba(76,58,150,.55),rgba(24,17,58,.82));box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 4px 0 #110c2b;}#ca-hero .ca-fler-pil{font-size:1.3rem;line-height:1;}#ca-hero .ca-hopfall-btn .ca-val-ikon,#ca-hero #ca-fler-btn .ca-val-ikon{width:22px;height:22px;flex:none;}',
    // Resultatets rubrik
    '#ca-hero .ca-result-header{align-items:center;gap:12px;margin:26px 0 18px;}#ca-hero .ca-result-label{font-size:clamp(1.35rem,4vw,1.8rem);font-weight:800;letter-spacing:-.015em;text-transform:none;line-height:1.15;color:transparent;background:linear-gradient(90deg,#fff 20%,#ffc99b);-webkit-background-clip:text;background-clip:text;}',
    '#ca-hero .ca-action-btn{min-height:42px;padding:0 15px;border-radius:12px;font-size:.82rem;font-weight:700;color:#efeaff;border:1px solid rgba(196,181,253,.24);background:linear-gradient(165deg,rgba(76,58,150,.7),rgba(24,17,58,.9));box-shadow:0 4px 0 #110c2b;}',
    // Bilkortets huvud: fotot tonar in från höger i stället för en tom yta
    '#ca-hero .ca-har-scen .ca-card-head{position:relative;min-height:128px;}#ca-hero .ca-har-scen .ca-card-head>*{position:relative;z-index:1;}#ca-hero .ca-har-scen .ca-card-head::after{content:"";position:absolute;z-index:0;top:0;right:0;bottom:0;width:56%;background:var(--ca-foto) 50% 62%/cover no-repeat;-webkit-mask:linear-gradient(90deg,transparent,#000 55%);mask:linear-gradient(90deg,transparent,#000 55%);border-top-right-radius:inherit;}',
    '@media(max-width:560px){.ca-duell-plats{height:104px;}#ca-hero .ca-fc-pickers{grid-template-columns:minmax(0,1fr) 34px minmax(0,1fr);}#ca-hero .ca-fc-vs{width:44px;height:44px;font-size:.92rem;}#ca-wrap #ca-hero .ca-fc-input{font-size:.86rem;padding-left:11px;padding-right:26px;background-position:calc(100% - 9px) 45%;}#ca-hero .ca-duell-namn{margin-left:11px;}#ca-hero #ca-freecompare{padding:14px 12px;}#ca-hero .ca-har-scen .ca-card-head::after{width:62%;opacity:.38;}}',
    // Telefon: fotot är ett band ovanför namnet, så att priset inte ligger på bilen.
    '@media(max-width:560px){#ca-hero .ca-har-scen .ca-card-head{padding-top:104px;}#ca-hero .ca-har-scen .ca-card-head .ca-card-num{position:absolute;left:14px;top:14px;}#ca-hero .ca-har-scen .ca-card-head::after{bottom:auto;width:100%;height:128px;opacity:1;-webkit-mask:linear-gradient(180deg,#000 45%,transparent);mask:linear-gradient(180deg,#000 45%,transparent);border-top-left-radius:inherit;}' +
      '#ca-hero .ca-har-scen .ca-price{font-size:1.02rem;}#ca-hero .ca-tavla-rad>span:last-child{font-size:.74rem!important;}#ca-hero .ca-rum-bil .ca-tavla-rad{padding-left:7px!important;padding-right:5px!important;}#ca-hero .ca-tco-kr{white-space:nowrap;font-size:.8rem;}#ca-hero .ca-rum-kub figcaption{padding-left:6px;padding-right:6px;}}',
    // Måttbandet: staplarna växer ut från mitten åt var sitt håll
    '#ca-hero #ca-fc-specs{display:block;margin:6px 0 16px;padding:6px 14px 12px;border-radius:14px;background:rgba(13,9,36,.55);}#ca-hero #ca-fc-specs:empty{display:none;}',
    '.ca-tejp-rad{display:grid;grid-template-columns:1fr 1fr;gap:4px 6px;padding:10px 0;}.ca-tejp-rad+.ca-tejp-rad{border-top:1px solid rgba(196,181,253,.12);}.ca-tejp-namn{grid-column:1/-1;text-align:center;font-size:.8rem;font-weight:600;color:#cfc6f7;}',
    '.ca-tejp-sida{display:grid;grid-template-columns:132px 1fr;align-items:center;gap:10px;min-width:0;}.ca-tejp-1{grid-template-columns:1fr 132px;}.ca-tejp-1 b{order:2;text-align:right;}.ca-tejp-sida b{font-size:.98rem;font-weight:700;color:#cfc6f7;white-space:nowrap;font-variant-numeric:tabular-nums;}.ca-tejp-bast b{color:#fff;font-weight:800;}.ca-tejp-sida em{font-style:normal;color:#fbbf24;margin-right:4px;}',
    '.ca-tejp-sida i{display:block;height:14px;width:calc(var(--n)*100%);border-radius:7px 2px 2px 7px;justify-self:end;background:linear-gradient(180deg,#c9b8ff,#a78bfa 45%);box-shadow:0 4px 0 #5b35b5;opacity:.6;animation:ca-tejp-in .7s cubic-bezier(.22,1,.36,1) backwards;transform-origin:100% 50%;}.ca-tejp-1 i{justify-self:start;border-radius:2px 7px 7px 2px;background:linear-gradient(180deg,#9bdffc,#38bdf8 45%);box-shadow:0 4px 0 #0f6fa8;transform-origin:0 50%;}.ca-tejp-bast i{opacity:1;}@keyframes ca-tejp-in{from{transform:scaleX(0)}}',
    '.ca-duell-pris{position:absolute;right:10px;top:10px;padding:6px 11px;border-radius:9px;font-size:.86rem;font-weight:800;color:#3b1a5a;background:linear-gradient(180deg,#fff,#ffd9b0);box-shadow:0 3px 0 #a8573f,0 8px 18px -6px rgba(10,4,30,.7);}',
    // Namnet står i en egen rad som får brytas. Fältet ligger genomskinligt ovanpå och tar klicken.
    '.ca-duell-text{position:relative;padding:0 34px 14px 14px;min-height:46px;}.ca-duell-val{display:block;font-size:1.02rem;font-weight:800;line-height:1.25;color:#fff;overflow-wrap:anywhere;}#ca-wrap #ca-hero .ca-duell-text .ca-fc-input{position:absolute;inset:-28px 0 0;width:100%;height:auto;color:transparent;-webkit-text-fill-color:transparent;caret-color:transparent;}#ca-hero .ca-duell-text .ca-fc-input::placeholder{color:transparent;}',
    '@media(max-width:560px){.ca-duell-text{padding:0 24px 12px 11px;}.ca-duell-val{font-size:.9rem;}.ca-duell-pris{right:6px;top:6px;padding:4px 7px;font-size:.68rem;}.ca-tejp-sida{grid-template-columns:1fr;gap:5px;}.ca-tejp-1 b{order:0;}.ca-tejp-0 b{text-align:left;}.ca-tejp-sida b{font-size:.88rem;}#ca-hero #ca-fc-specs{padding:4px 11px 10px;}}',
    // Poängtavlan över jämförelsen
    '#ca-hero .ca-cmp-head{padding:20px 20px 16px;}#ca-hero .ca-cmp-titel{font-size:clamp(1.25rem,3.5vw,1.6rem);letter-spacing:-.015em;text-transform:none;line-height:1.15;}#ca-hero .ca-cmp-legend{font-size:.8rem;color:#cfc6f7;}',
    '#ca-hero .ca-rum-bilar{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));gap:14px;}#ca-hero .ca-rum-bil{position:relative;display:block;width:auto;max-width:none;min-width:0;padding:0;overflow:hidden;text-align:left;border:0;border-radius:16px;background:#1b1442;box-shadow:inset 0 -4px 0 var(--ca-ton),0 5px 0 #0e0925;}',
    '#ca-hero .ca-rum-bil:hover{transform:translateY(-3px);background:#251b58;}.ca-tavla-foto{position:relative;display:block;height:128px;background:linear-gradient(180deg,#3b2a7c,var(--ca-ton));}.ca-tavla-foto>span{position:absolute;inset:0;}.ca-tavla-foto img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 60%;}.ca-tavla-foto::after{content:"";position:absolute;inset:40% 0 0;background:linear-gradient(0deg,#1b1442,transparent);}',
    '#ca-hero .ca-rum-bil .ca-tavla-rad{display:flex;align-items:center;gap:10px;padding:4px 13px 15px;}#ca-hero .ca-tavla-rad>span:last-child{display:block;min-width:0;font-size:.95rem;font-weight:800;line-height:1.25;color:#fff;}#ca-hero .ca-tavla-rad small{display:block;font-size:.8rem;font-weight:600;color:#cfc6f7;}',
    '.ca-tavla-poang{position:absolute;z-index:2;left:10px;top:10px;padding:5px 11px;border-radius:9px;font-size:.8rem;font-weight:800;color:#fff;background:rgba(18,11,42,.82);}.ca-tavla-ledare .ca-tavla-poang{color:#3b1a5a;background:linear-gradient(180deg,#fff3c4,#fbbf24);box-shadow:0 3px 0 #9a6212;}#ca-hero .ca-tavla-ledare{box-shadow:inset 0 -4px 0 #fbbf24,0 5px 0 #0e0925,0 0 0 2px #fbbf24,0 0 34px -4px rgba(251,191,36,.6);}.ca-tavla-pokal{position:absolute;z-index:2;right:10px;top:8px;width:34px;height:34px;filter:drop-shadow(0 3px 5px rgba(10,4,30,.6));animation:ca-pokal 3.2s ease-in-out infinite;}@keyframes ca-pokal{0%,80%,100%{transform:none}86%{transform:rotate(-12deg) scale(1.12)}93%{transform:rotate(9deg)}}',
    '.ca-tavla-dom{margin:0 0 16px;padding-top:6px;text-align:center;font-size:1.02rem;font-weight:700;color:#fff;}',
    '#ca-hero .ca-rum-kub{border:0;background:linear-gradient(180deg,color-mix(in srgb,var(--k) 42%,#1b1442),#1b1442 62%);box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 5px 0 #0e0925;}#ca-hero .ca-rum-kub{--k:#c2456b;}#ca-hero .ca-rum-kub:nth-child(2){--k:#c98a1b;}#ca-hero .ca-rum-kub:nth-child(3){--k:#2f86d6;}#ca-hero .ca-rum-kub:nth-child(4){--k:#1f9d7a;}#ca-hero .ca-rum-kub:nth-child(5){--k:#8b5cf6;}#ca-hero .ca-rum-kub:nth-child(6){--k:#4f74d9;}#ca-hero .ca-rum-kub figcaption b{font-size:1rem;}#ca-hero .ca-rum-kub figcaption span{color:#d9d2fb;}',
    '#ca-hero .ca-rum-tal .ca-rum-bast{color:#fff;font-weight:800;}',
    // Tabellen
    '#ca-hero .ca-cmp-lista li,#ca-hero .ca-cmp-cit,#ca-hero .ca-cmp-txt,#ca-hero .ca-cmp-minus{font-size:.86rem;}#ca-hero .ca-cmp-tco-rub{font-size:1.15rem;font-weight:800;letter-spacing:-.01em;text-transform:none;color:#fff;margin-bottom:14px;text-align:center;}',
    '@media(max-width:640px){#ca-hero .ca-rum-bilar{gap:9px;}.ca-tavla-foto{height:88px;}#ca-hero .ca-rum-bil .ca-tavla-rad{display:block;padding:3px 9px 12px;}#ca-hero .ca-tavla-rad .ca-emblem,#ca-hero .ca-tavla-rad .ca-cmp-mono{display:none;}#ca-hero .ca-tavla-rad>span:last-child{font-size:.8rem;}.ca-tavla-poang{left:6px;top:6px;padding:3px 7px;font-size:.68rem;}.ca-tavla-pokal{width:24px;height:24px;right:6px;top:5px;}',
    '}',
    '@media(prefers-reduced-motion:reduce){.ca-tejp-sida i,.ca-tavla-pokal,.ca-duell-ruta *{animation:none!important;}}',
    // Alla uppgifter som upphöjda plattor. Inga filter och inget som rör sig utom ikonerna, så det är snabbt att rulla.
    '.ca-u{padding:16px;}.ca-u[hidden]{display:none;}.ca-u-plattor{columns:2;column-gap:16px;}.ca-u-platta{box-sizing:border-box;min-width:0;margin:0 0 20px;padding:15px 16px 9px;break-inside:avoid;border-radius:16px;background:linear-gradient(165deg,#33276c,#19123e 70%);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 7px 0 #0d0826,0 18px 22px -10px rgba(0,0,0,.6);}',
    '#ca-wrap .ca-u-platta h4{display:flex;align-items:center;gap:11px;margin:0 0 10px;padding:0;font-size:1.08rem;font-weight:800;letter-spacing:-.01em;line-height:1.25;text-transform:none;color:#fff;}',
    '.ca-u-k0{--b:#a78bfa;--m:#5b35b5;}.ca-u-k1{--b:#38bdf8;--m:#0f6fa8;}.ca-u-k2{--b:#34d399;--m:#0d7a59;}',
    '.ca-u-nyckel{position:sticky;top:0;z-index:6;display:flex;gap:8px;margin:0 0 16px;padding:9px;border-radius:14px;background:#120c30;box-shadow:0 5px 0 #0a061f,0 14px 18px -8px rgba(0,0,0,.6);}.ca-u-nyckel>span{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:9px;padding:7px 10px;border-radius:9px;background:color-mix(in srgb,var(--m) 55%,#19123e);font-size:.9rem;font-weight:700;line-height:1.2;color:#fff;}',
    '#ca-wrap .ca-u-nr{flex:none;display:grid;place-items:center;width:21px;height:21px;border-radius:6px;background:var(--b);box-shadow:0 3px 0 var(--m);font-size:.78rem;font-weight:800;line-height:1;color:#120c30;}',
    '.ca-u-par{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:14px;}',
    '.ca-u-rad{padding:11px 0 13px;border-top:1px solid rgba(196,181,253,.15);}.ca-u-namn{display:flex;align-items:center;gap:8px;margin-bottom:6px;font-size:.84rem;font-weight:600;color:#cfc6f7;}.ca-u-namn .ca-spec-ikon{width:19px;height:19px;}',
    '.ca-u-namn small{margin-left:auto;font-size:.76rem;font-weight:500;color:#bdb3e6;text-align:right;}.ca-u-cell{min-width:0;transition:opacity .2s;}.ca-u-svar{display:flex;align-items:flex-start;gap:9px;}.ca-u-svar .ca-u-varde{flex:1;min-width:0;}#ca-wrap .ca-u-svar .ca-u-nr{margin-top:2px;}.ca-u-rad.ca-u-tat{padding:9px 0 10px;}',
    '.ca-u-varde{font-size:1.04rem;font-weight:700;line-height:1.35;color:#e4defc;font-variant-numeric:tabular-nums;overflow-wrap:break-word;}.ca-u-varde em{margin-left:6px;font-style:normal;color:#fbbf24;}.ca-u-bast .ca-u-varde{color:#fff;font-weight:800;}.ca-u-hel,#ca-wrap .ca-u .ca-cmp-pris{white-space:nowrap!important;}.ca-u-hel i{font-style:normal;}.ca-u .ca-cmp-tom{color:#a99fd6;}',
    '.ca-u-fig{display:block;width:100%;max-width:250px;height:auto;margin:4px 0 10px;overflow:visible;transition:transform .6s cubic-bezier(.22,1.3,.36,1),opacity .35s;}.ca-u-k1 .ca-u-fig{transition-delay:.09s;}.ca-u-k2 .ca-u-fig{transition-delay:.18s;}',
    '.ca-u-full .ca-u-fram{fill:var(--b);}.ca-u-full .ca-u-lock{fill:color-mix(in srgb,var(--b) 62%,#fff);}.ca-u-full .ca-u-sida{fill:var(--m);}.ca-u-glas .ca-u-fram{fill:#40347a;}.ca-u-glas .ca-u-lock{fill:#5a4c9c;}.ca-u-glas .ca-u-sida{fill:#2a2058;}.ca-u-dag .ca-u-lock{fill:#4b3f88;}.ca-u-dag .ca-u-sida{fill:#251c50;}.ca-u-sno .ca-u-lock{fill:#f3f7ff;}.ca-u-sno .ca-u-sida{fill:#a9b8dc;}',
    '.ca-u-mark .ca-u-lock{fill:var(--b);}.ca-u-hus{fill:#fbbf24;stroke:#7a4a08;stroke-width:1.5;stroke-linejoin:round;}.ca-u-dorr{fill:#7a4a08;}.ca-u-blixt{fill:#fde68a;stroke:#3b1a5a;stroke-width:.8;}.ca-u-kabel{fill:none;stroke:#cfc6f7;stroke-width:4;stroke-linecap:round;}.ca-u-pilbotten{fill:#0d0826;}.ca-u-pil{fill:#40347a;}.ca-u-pil-full{fill:var(--b);}.ca-u-guld{fill:#fbbf24;stroke:#fff0b8;stroke-width:1;stroke-linejoin:round;}.ca-u-guldsida{fill:#9a6212;}.ca-u-slackt .ca-u-guld{fill:#40347a;stroke:#5a4c9c;}.ca-u-slackt .ca-u-guldsida{fill:#251c50;}',
    // Blocketpriset som en glödande väg med ett guldmynt, och laddboxen på sin vägg
    '.ca-u-rannabotten{fill:#0d0826;}.ca-u-ranna{fill:#35296e;stroke:#5a4c9c;stroke-width:1;}.ca-u-streck{stroke:#8f82c9;stroke-width:1.600;stroke-linecap:round;}.ca-u-glod{fill:#ff9a3d;opacity:.24;}.ca-u-blank{fill:none;stroke:#fff;stroke-width:1.800;stroke-linecap:round;opacity:.5;}.ca-u-myntsida{fill:#9a6212;}.ca-u-mynt{fill:#fbbf24;stroke:#fff0b8;stroke-width:1;}.ca-u-myntring{fill:#ffd65c;stroke:#c98a14;stroke-width:1.200;}.ca-u-myntkr{font:800 10px/1 system-ui,sans-serif;text-anchor:middle;fill:#7a4a08;}.ca-u-gnista{fill:#fff;transform-box:fill-box;transform-origin:center;}.ca-u-vagg{fill:#2a2058;}.ca-u-boxsida{fill:#8d85b5;}.ca-u-box{fill:#f3f0ff;}.ca-u-boxljus{fill:var(--m);stroke:var(--b);stroke-width:2;}.ca-u-skarm{stroke:var(--b);stroke-width:3;stroke-linecap:round;}@media(prefers-reduced-motion:no-preference){.ca-syns .ca-u-gnista{animation:ca-u-gnist 3.200s ease-in-out infinite;}}@keyframes ca-u-gnist{0%,62%,100%{transform:scale(0) rotate(0);opacity:0;}78%{transform:scale(1.150) rotate(45deg);opacity:1;}}',
    // Omdömet och knapparna under bilen: samma färg som bilen har i resten av jämförelsen
    '.ca-plats-0{--p:#a78bfa;--pm:#5b35b5;}.ca-plats-1{--p:#38bdf8;--pm:#0f6fa8;}.ca-plats-2{--p:#34d399;--pm:#0d7a59;}#ca-wrap .ca-omdome{margin-top:12px;border-radius:13px;background:linear-gradient(165deg,color-mix(in srgb,var(--pm) 42%,#1d1545),#19123e 75%);box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 4px 0 #0d0826;overflow:hidden;}#ca-wrap .ca-omdome summary{display:flex;align-items:center;gap:9px;min-height:44px;padding:0 13px;list-style:none;cursor:pointer;font-weight:800;color:#fff;}#ca-wrap .ca-omdome summary::-webkit-details-marker{display:none;}.ca-omdome summary svg{flex:none;width:22px;height:22px;fill:var(--p);}.ca-omdome .ca-omdome-cit{fill:#19123e;}.ca-omdome summary i{width:8px;height:8px;margin:-4px 3px 0 auto;border:solid var(--p);border-width:0 2.500px 2.500px 0;transform:rotate(45deg);transition:transform .2s;}.ca-omdome[open] summary i{transform:translateY(4px) rotate(225deg);}#ca-wrap .ca-omdome p{margin:0 13px 13px;padding:2px 0 2px 12px;border-left:3px solid var(--p);border-radius:0;background:none;font-size:.9rem;line-height:1.55;color:#ece7ff;}#ca-wrap .ca-omdome summary:focus-visible{outline:3px solid #c4b5fd;outline-offset:-3px;border-radius:13px;}',
    '@media(prefers-reduced-motion:no-preference){}@media(max-width:640px){#ca-wrap #ca-hero .ca-rum-plats .ca-rum-bil{grid-row:1;}}#ca-hero .ca-u .ca-u-par{align-items:start;}#ca-wrap .ca-u .ca-cmp-opt{white-space:normal!important;max-width:100%;}.ca-u-cell,.ca-u-tal{min-width:0;max-width:100%;}#ca-wrap .ca-u-namn .ca-cmp-hjalp{border:0;}#ca-wrap .ca-u-namn .ca-cmp-hjalp small{display:block;margin:1px 0 0;text-align:left;font-size:.76rem;line-height:1.3;}',
    '#ca-wrap .ca-rum-kostnad .ca-rum-golv{grid-template-columns:repeat(2,minmax(0,1fr));}',
    // Rutorna i kortet: bild, stort tal, en rad. Alla på samma rad är lika höga.
    '#ca-cards .ca-passar{margin:12px 0 0;padding:11px 14px 13px;border-radius:13px;background:linear-gradient(100deg,rgba(112,52,128,.8),#1b1544 62%);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 4px 0 #0f0b2b;}#ca-wrap .ca-passar h4{display:flex;align-items:center;gap:8px;margin:0 0 6px;padding:0;font-size:.92rem;font-weight:800;line-height:1.3;color:#fff;}.ca-passar h4 .ca-spec-ikon{width:22px!important;height:22px!important;}.ca-passar>div{display:grid;gap:8px 18px;}#ca-cards .ca-passar .ca-fit,#ca-cards .ca-passar .ca-expert-text{margin:0;padding:0;border:0;background:none;font-size:.9rem;font-style:normal;line-height:1.5;color:#efeaff;}.ca-passar b{display:block;font-size:.8rem;color:#f5c2fb;}.ca-fit-kort b{display:inline-block;margin-right:8px;}@media(min-width:800px){.ca-passar>div{grid-template-columns:repeat(2,minmax(0,1fr));}}',
    // Små rutor med rörlig figur: fyra i bredd på dator, två i bredd på mobil
    '.ca-tal{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0 0;}.ca-tal>.ca-spec-del{flex:1 1 150px;}#ca-cards .ca-tal .ca-spec-del{box-sizing:border-box;display:flex;flex-direction:column;min-width:0;margin:0;padding:9px 11px 11px;border-radius:13px;border:1px solid color-mix(in srgb,var(--b) 48%,transparent);background:linear-gradient(170deg,color-mix(in srgb,var(--b) 17%,#1d1545),#17103a 62%);box-shadow:0 4px 0 #0f0b2b;}#ca-wrap .ca-tal h4{display:block;margin:0 0 7px;font-size:.82rem;line-height:1.25;color:#fff;}#ca-cards .ca-tal h4 .ca-spec-ikon{display:none!important;}#ca-cards .ca-tal .ca-lf-ruta{display:flex;align-items:center;height:46px;margin:0 0 6px;background:none;}.ca-tal .ca-lf{width:auto;max-width:100%;height:46px;margin:0;}' +
      '#ca-cards .ca-tal .ca-spec-del>strong{font-size:1.15rem;font-weight:800;line-height:1.2;color:color-mix(in srgb,var(--b) 72%,#fff);overflow-wrap:anywhere;}#ca-wrap .ca-tal p{margin:2px 0 0;padding:0;font-size:.8rem;line-height:1.35;color:#d9d2f5;}#ca-cards .ca-tal dl{display:grid;gap:6px;margin:8px 0 0!important;padding:0!important;border:0;}#ca-cards .ca-tal .ca-spec-del dl>div{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:1px 6px;text-align:left;}#ca-cards .ca-tal .ca-spec-del dt{position:static;width:auto;height:auto;clip-path:none;font-size:.78rem;line-height:1.3;color:#d9d2f5;}#ca-cards .ca-tal .ca-spec-del dd{font-size:.84rem;font-weight:700;white-space:nowrap;}' +
      '.ca-stromrad{flex:1 0 100%;height:5px;border-radius:3px;overflow:hidden;background:rgba(8,5,26,.7);}.ca-stromrad u{display:block;height:100%;border-radius:3px;background:repeating-linear-gradient(90deg,#facc15 0 9px,#fff3a8 9px 14px) 0 0/14px 100%;animation:ca-stromrad var(--fart) linear infinite;}@keyframes ca-stromrad{to{background-position:14px 0;}}.ca-ikon-paus .ca-stromrad u{animation-play-state:paused;}',
    '.ca-lf-rulla{animation:ca-lf-rulla var(--t) linear infinite;}@keyframes ca-lf-rulla{to{transform:translateX(-200px)}}.ca-lf-flinga{animation:ca-lf-flinga 3.4s linear infinite;animation-delay:calc(var(--c)*-3.4s);}@keyframes ca-lf-flinga{to{transform:translate(-34px,46px)}}.ca-lf-gung{animation:ca-lf-gung .5s ease-in-out infinite alternate;}@keyframes ca-lf-gung{to{transform:translateY(-1.200px)}}.ca-lf-hjul{animation:ca-lf-hjul .5s linear infinite;}@keyframes ca-lf-hjul{to{transform:rotate(360deg)}}' +
      '.ca-lf-vax{transform-box:fill-box;transform-origin:0 50%;animation:ca-lf-vax 6s cubic-bezier(.2,.8,.2,1) infinite;}.ca-lf-vax2{animation-delay:.15s;}.ca-lf-vax3{animation-delay:.3s;}@keyframes ca-lf-vax{0%{transform:scaleX(0)}22%,94%{transform:none;opacity:1}100%{transform:none;opacity:0}}.ca-lf-dag{animation:ca-lf-dag 5.6s linear infinite;animation-delay:calc(var(--c)*.12s);}@keyframes ca-lf-dag{0%,9%,100%{opacity:.62}3%{opacity:1}}.ca-lf-dag.ca-lf-laddag,.ca-lf-dagblixt{transform-box:fill-box;transform-origin:50% 50%;animation:ca-lf-laddag 5.6s ease-out infinite;animation-delay:calc(var(--c)*.12s);}@keyframes ca-lf-laddag{0%,14%,100%{transform:none}4%{transform:scale(1.35)}}' +
      '.ca-lf-ladda{transform-box:fill-box;transform-origin:0 50%;animation:ca-lf-ladda var(--t) linear infinite;}@keyframes ca-lf-ladda{0%{transform:scaleX(.125)}84%,96%{transform:none;opacity:1}100%{transform:none;opacity:0}}@media(prefers-reduced-motion:reduce){.ca-stromrad u{animation:none!important;}}',
    '.ca-kort-par{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;margin:14px 0 0;}.ca-kort-par:empty{display:none;}@media(max-width:699px){.ca-tal>.ca-spec-del{flex-basis:calc(50% - 5px);}}@media(min-width:800px){.ca-tal>.ca-tal-bred{flex-grow:2.1;}#ca-cards .ca-tal .ca-tal-bred{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:auto auto auto 1fr;column-gap:16px;}.ca-tal-bred>h4{grid-column:1/-1;}#ca-cards .ca-tal .ca-tal-bred dl{grid-column:2;grid-row:2/5;align-content:center;gap:14px;margin:0!important;}}',
    // Fördelar och nackdel i ett enda tätt band över hela kortet
    '#ca-cards .ca-dom{display:grid;gap:8px 18px;margin:12px 0 0;padding:11px 14px;border-radius:13px;background:linear-gradient(100deg,rgba(29,90,86,.85),#1b1544 62%);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 4px 0 #0f0b2b;}#ca-cards .ca-dom .ca-pros{display:flex;flex-wrap:wrap;gap:6px 18px;margin:0;padding:0;}#ca-cards .ca-dom .ca-pros li{margin:0;padding:0;gap:8px;font-size:.9rem;line-height:1.4;border:0;}.ca-dom-minus{display:flex;align-items:flex-start;gap:8px;}.ca-dom-minus .ca-spec-ikon{flex:none;width:20px!important;height:20px!important;margin-top:1px;}#ca-cards .ca-dom .ca-con{margin:0;padding:0;border:0;background:none;font-size:.9rem;line-height:1.4;color:#fde9b8;}@media(min-width:800px){#ca-cards .ca-dom:has(.ca-pros):has(.ca-con){grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);}.ca-dom .ca-pros+.ca-dom-minus{padding-left:18px;border-left:1px solid rgba(251,191,36,.35);}}#ca-cards .ca-spec-del{padding:10px 12px 11px;}.ca-spec-del h4 .ca-spec-ikon{width:26px!important;height:26px!important;padding:5px;}.ca-kort-spalter>div:first-child>.ca-platta{flex:0 0 auto!important;}.ca-spec-bred[data-del=Bagageutrymme] .ca-lf{max-width:230px;margin-inline:auto;}.ca-kort-spalter .ca-spec-rutor{align-content:start;}.ca-lf-bage{stroke-dasharray:100;}@media(prefers-reduced-motion:no-preference){.ca-lf-bage{animation:ca-lf-bage 1.1s cubic-bezier(.22,1,.36,1) backwards;}@keyframes ca-lf-bage{from{stroke-dashoffset:100;}}}',
    // Värdena delar kod med de gamla cellerna men står här som ren text
    '#ca-wrap .ca-u .ca-cmp-chip,#ca-wrap .ca-u .ca-cmp-lank,#ca-wrap .ca-u .ca-cmp-pris,#ca-wrap .ca-u .ca-cmp-txt{display:inline;padding:0;border:0;background:none!important;box-shadow:none;text-shadow:none;color:inherit!important;font-size:inherit;font-weight:inherit!important;white-space:normal;}#ca-wrap .ca-u .ca-cmp-lank{color:#9bdcff!important;}#ca-wrap .ca-u .ca-cmp-lank:hover{text-decoration:underline;}',
    '#ca-wrap .ca-u .ca-cmp-sub{display:block!important;margin-top:2px;font-size:.78rem;font-weight:500;line-height:1.4;color:#bdb3e6;}#ca-wrap .ca-u .ca-cmp-opt{display:block;margin:0 0 5px;padding:0;border:0;background:none;font-size:.84rem;font-weight:600;line-height:1.35;color:#e4defc;white-space:normal;}',
    '.ca-cmp[data-hov="0"] .ca-u-cell:not(.ca-u-k0),.ca-cmp[data-hov="1"] .ca-u-cell:not(.ca-u-k1),.ca-cmp[data-hov="2"] .ca-u-cell:not(.ca-u-k2){opacity:.6;}',
    '@media(prefers-reduced-motion:reduce){.ca-u-fig,.ca-u-cell{transition:none;}}',
    '@media(max-width:700px){.ca-u{padding:12px 10px;}.ca-u-plattor{columns:1;}.ca-u-platta{padding:14px 13px 8px;}.ca-u-varde{font-size:.95rem;}.ca-u-par{gap:10px;}.ca-u-svar{gap:7px;}.ca-u-namn{flex-wrap:wrap;}.ca-u-namn small{margin:0;}.ca-u-hel i{display:none;}#ca-wrap .ca-u .ca-cmp-lank{text-decoration:underline;text-underline-offset:3px;}.ca-u-namn{gap:3px 8px;}.ca-u-nyckel{gap:6px;padding:7px;}.ca-u-nyckel>span{padding:6px 7px;gap:7px;font-size:.8rem;}#ca-wrap .ca-u-nr{width:18px;height:18px;font-size:.72rem;}}',
    // Tre bilar bredvid varandra: numret ovanför i stället för bredvid, så att talen får hela bredden.
    '@media(max-width:700px){.ca-u-varde em{position:absolute;left:12px;top:-9px;margin:0;font-size:.82rem;line-height:1;}}@media(max-width:430px){.ca-u-varde{font-size:.86rem;letter-spacing:-.01em;}.ca-u-svar{gap:6px;}.ca-u-platta{padding-left:11px;padding-right:11px;}}@media(max-width:380px){.ca-u-svar{display:block;}#ca-wrap .ca-u-svar .ca-u-nr{margin:0 0 7px;}#ca-wrap .ca-u-varde em{left:25px;top:3px;}}.ca-u-svar{position:relative;}.ca-u-tre .ca-u-varde em{position:absolute;left:25px;top:4px;margin:0;font-size:.9rem;line-height:1;}@media(min-width:701px){.ca-cmp .ca-ring:first-child:nth-last-child(3),.ca-cmp .ca-ring:first-child:nth-last-child(3)~.ca-ring{max-width:30%;}}',
    '.ca-u-tre .ca-u-svar{display:block;}#ca-wrap .ca-u-tre .ca-u-svar .ca-u-nr{margin:0 0 7px;}.ca-u-tre .ca-u-varde{font-size:.92rem;}@media(max-width:700px){.ca-u-tre .ca-u-varde{font-size:.8rem;letter-spacing:-.01em;}.ca-u-tre .ca-u-nyckel>span{font-size:.72rem;}}',
    // hidden på yttre rutan skulle hindra namnlisten från att följa med. clip klipper lika.
    '#ca-hero{overflow:clip!important;}',
    // Poängtavlan och scenen i samma material och samma bilfärg som plattorna
    '#ca-wrap .ca-rum .ca-tavla-dom{margin:2px 0 22px;padding:0;font-size:1.12rem;font-weight:800;line-height:1.3;}#ca-hero .ca-rum-bil{--b:#a78bfa;--m:#5b35b5;background:#19123e;box-shadow:inset 0 -5px 0 var(--b),0 7px 0 #0d0826,0 18px 22px -10px rgba(0,0,0,.6);}#ca-hero .ca-rum-bil.ca-ton-1{--b:#38bdf8;--m:#0f6fa8;}#ca-hero .ca-rum-bil.ca-ton-2{--b:#34d399;--m:#0d7a59;}#ca-hero .ca-tavla-ledare{box-shadow:inset 0 -5px 0 var(--b),0 0 0 2px #fbbf24,0 8px 0 1px #9a6212,0 20px 24px -10px rgba(0,0,0,.6);}#ca-hero .ca-rum-bilar{margin-bottom:26px;}.ca-tavla-pokal{filter:none;}',
    '#ca-hero .ca-rum-kub,#ca-hero .ca-rum-kub:nth-child(n){background:linear-gradient(165deg,#33276c,#19123e 70%);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 7px 0 #0d0826,0 18px 22px -10px rgba(0,0,0,.6);}#ca-hero .ca-rum-golv{gap:18px 14px;padding-bottom:14px;}@media(max-width:799px){#ca-hero .ca-rum-golv{gap:16px 10px;}}',
    // Körsträckan: samma väg som budgeten, i en annan färg
    '.ca-km-topp{display:flex;align-items:center;gap:10px;min-height:38px;}#ca-hero .ca-km-topp label::before{content:"";display:inline-block;width:3px;height:.8em;margin-right:8px;border-radius:2px;background:#5eb1ff;}#ca-hero .ca-km-topp label{margin:0;color:#fff;font-size:1rem;font-weight:800;letter-spacing:.02em;text-transform:none;}.ca-km-falt{display:inline-flex;align-items:center;gap:5px;padding:0 12px 0 4px;height:36px;box-sizing:border-box;border-radius:11px;background:linear-gradient(180deg,#fff,#c9fff0);box-shadow:0 3px 0 #1d7f78;color:#123a4a;font-weight:800;}.ca-km-falt:focus-within{outline:3px solid #c4b5fd;outline-offset:2px;}',
    '#ca-wrap #ca-hero .ca-km-falt #ca-km{width:66px;height:34px;min-height:0;margin:0;padding:0 2px 0 6px;border:0;background:none;box-shadow:none;outline:0;text-align:right;font-size:1.2rem;font-weight:800;color:#123a4a;font-variant-numeric:tabular-nums;-moz-appearance:textfield;}#ca-km::-webkit-inner-spin-button,#ca-km::-webkit-outer-spin-button{-webkit-appearance:none;margin:0;}',
    '#ca-wrap #ca-hero #ca-km-reglage{--b:64px;-webkit-appearance:none;appearance:none;display:block;width:100%;height:48px;margin:15px 0 0;padding:0;border:0;outline:0;background:none;box-shadow:none;cursor:pointer;touch-action:pan-y;}#ca-wrap #ca-hero.ca-3d-pa #ca-km-reglage{--b:84px;}',
    ['webkit-slider-runnable', 'moz-range'].map(function(m) { return '#ca-hero #ca-km-reglage::-' + m + '-track{height:24px;border:0;border-radius:9px;background:repeating-linear-gradient(90deg,rgba(255,243,209,.8) 0 12px,transparent 12px 24px) 10px 11px/calc(100% - 20px) 2px no-repeat,linear-gradient(90deg,#1c9c8f,#38bdf8) 0 0/calc(var(--b)/2 + var(--p,0)*(100% - var(--b))) 100% no-repeat,linear-gradient(180deg,#4a3f6b,#2a2147 30%,#1d1636);box-shadow:inset 0 2px 0 rgba(255,255,255,.25),0 6px 0 #0b0722;}'; }).join(''),
    ['webkit-slider', 'moz-range'].map(function(m) { return '#ca-hero #ca-km-reglage::-' + m + '-thumb{-webkit-appearance:none;width:var(--b);height:48px;margin-top:-20px;border:0;border-radius:12px;background:var(--ca-tumme) 50% 30%/contain no-repeat;transition:transform .15s;}#ca-hero #ca-km-reglage:active::-' + m + '-thumb{transform:scale(1.08) rotate(-2deg);}#ca-hero #ca-km-reglage:focus-visible::-' + m + '-thumb{box-shadow:0 0 0 3px rgba(196,181,253,.8);}'; }).join(''),
    '.ca-km-val{--b:64px;position:relative;height:32px;margin-top:2px;}.ca-3d-pa .ca-km-val{--b:84px;}#ca-hero .ca-km-val button{position:absolute;left:calc(var(--b)/2 + var(--p)*(100% - var(--b)));transform:translateX(-50%);min-width:44px;height:32px;padding:0 5px;border:0;border-radius:8px;background:none;color:#c3bbe6;font:inherit;font-size:.8rem;font-weight:600;cursor:pointer;}#ca-hero .ca-km-val button:hover{color:#fff;background:rgba(196,181,253,.14);}#ca-hero .ca-km-val button[aria-pressed=true]{color:#9ff5e2;font-weight:800;}#ca-hero .ca-km-val button:focus-visible{outline:3px solid #c4b5fd;}',
    '#ca-hero .ca-km-dag{margin:8px 0 0;padding:9px 12px;border-radius:10px;background:rgba(13,9,36,.35);font-size:.8rem;line-height:1.45;color:#cfc6f7;}.ca-km-dag b{color:#fff;}',
    // Tätare: rubriken delar rad med knapparna, laddfrågan ligger på en låg rad och luften mellan rutorna är mindre
    '.ca-rubrik-topp{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;}#ca-hero .ca-rubrik-topp .ca-hero-knappar{margin:0;gap:9px;}#ca-hero .ca-rubrikrad{gap:10px;margin-bottom:12px;}#ca-hero p.ca-sub{margin:0 0 14px;text-wrap:balance;}',
    '#ca-hero .ca-panel{padding:14px 16px;}#ca-hero.ca-3d-pa .ca-form-rad,#ca-hero .ca-form-rad{gap:20px 14px;margin-bottom:20px;}#ca-hero #ca-ev-budget-hint{margin-bottom:0;}',
    '#ca-hero .ca-hoger{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);align-items:center;gap:6px 20px;}#ca-hero .ca-hoger>*{grid-column:2;}#ca-hero .ca-hoger>.ca-field:has(#ca-charger){grid-area:1/1/3/2;}#ca-hero .ca-hoger>#ca-fuel-sum{grid-row:1;align-self:end;}#ca-hero .ca-hoger>#ca-usedcar-note{grid-area:2/2!important;align-self:start;}',
    '#ca-hero #ca-fler-btn,#ca-hero .ca-hopfall-btn{min-height:50px!important;margin-bottom:16px!important;}#ca-hero #ca-smaval{margin-top:12px;margin-bottom:8px;}',
    '@media(max-width:700px){#ca-hero .ca-hoger{grid-template-columns:minmax(0,1fr);}#ca-hero .ca-hoger>*,#ca-hero .ca-hoger>.ca-field:has(#ca-charger),#ca-hero .ca-hoger>#ca-fuel-sum,#ca-hero .ca-hoger>#ca-usedcar-note{grid-area:auto!important;}.ca-km-dag span{display:none;}#ca-hero .ca-rubrik-topp .ca-hero-knappar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;width:100%;margin-top:4px;}#ca-hero .ca-rundknapp{flex-direction:column;justify-content:center;gap:7px;height:auto;min-height:76px;padding:10px 2px 9px;font-size:clamp(.62rem,2.95vw,.86rem);text-align:center;}#ca-hero .ca-rundknapp .ca-val-ikon{width:35px;height:35px;}#ca-hero p.ca-sub{font-size:.88rem;margin-bottom:12px;}#ca-hero.ca-3d-pa .ca-form-rad,#ca-hero .ca-form-rad{gap:18px;}}',
    // Kostnadsringarna i 3D
    '.ca-cmp .ca-ring{width:270px;max-width:46%;}.ca-ring-hjul svg{overflow:visible;}.ca-ring-in{fill:color-mix(in srgb,var(--s) 45%,#0d0726);}.ca-ring-ut{fill:color-mix(in srgb,var(--s) 62%,#0d0726);}.ca-ring-yta{fill:var(--s);stroke:rgba(255,255,255,.25);stroke-width:.7;stroke-linejoin:round;}.ca-ring-bit{transition:transform .28s cubic-bezier(.22,1.5,.36,1);cursor:default;}.ca-ring-bit:hover{transform:translate(var(--dx),calc(var(--dy) - 5px));}.ca-ring-bit:hover .ca-ring-yta{filter:brightness(1.18);}',
    '.ca-cmp .ca-ring-mitt{inset:0 0 auto;height:83%;}.ca-cmp .ca-ring figcaption{font-size:.95rem;margin-top:2px;}.ca-cmp .ca-ring figcaption b{font-size:1.35rem;font-weight:800;letter-spacing:-.01em;font-variant-numeric:tabular-nums;}',
    // Scenerna i jämförelsen. Bara transform, opacity och streckets start rör sig.
    '#ca-hero .ca-tavla-dom{flex:1 1 220px;margin:0!important;padding:0;text-align:right;font-size:.95rem!important;font-weight:600!important;line-height:1.35;color:#d9d2fb;}.ca-tavla-dom b{color:#fff;}#ca-hero .ca-rum-bil{cursor:default;}.ca-rum-plats{min-width:0;display:flex;flex-direction:column;gap:14px;}.ca-rum-plats .ca-rum-bil{flex:none;}.ca-sum{flex:1;font-size:.9rem;line-height:1.45;color:#ece7ff;}#ca-wrap .ca-sum ul{display:grid;gap:8px;margin:0;padding:0;list-style:none;}#ca-wrap .ca-sum li{display:flex;gap:8px;margin:0;padding:0;}#ca-wrap .ca-sum li::before,#ca-wrap .ca-sum li::marker{content:none;}.ca-sum .ca-spec-ikon{flex:none;width:19px;height:19px;margin-top:1px;}#ca-wrap .ca-sum summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-weight:700;color:#c4b5fd;}#ca-wrap .ca-sum p{margin:0;padding:10px 12px;border-radius:10px;background:rgba(10,6,32,.45);font-size:.86rem;line-height:1.5;color:#d9d2fb;}' +
    '' +
    '#ca-hero .ca-rum-kub{cursor:pointer;}@media(min-width:641px){#ca-hero .ca-rum-golv:has(>:nth-child(4):last-child)>.ca-rum-kub{flex:0 0 calc((100% - 14px)/2);max-width:none;}}#ca-hero .ca-rum-kub figcaption{padding-top:12px;}#ca-hero .ca-rum-tal span{position:relative;}.ca-rum-scen{overflow:hidden;border-radius:10px;}#ca-hero .ca-rum-tal span{font-size:1rem;}#ca-hero .ca-rum-tal .ca-rum-bast{padding:2px 6px;border-radius:8px;background:rgba(251,191,36,.18);color:#ffe9a8;}.ca-rum-tal b{font-weight:inherit;}',
    '.ca-fig-flagga{fill:#fbbf24;stroke:#fff3c4;stroke-width:1.600;stroke-linejoin:round;transform-box:fill-box;transform-origin:0 100%;}.ca-fig-eker{stroke:#e2e8f0;stroke-width:1.1;transform-box:fill-box;transform-origin:50% 50%;}.ca-fig-gnista{fill:#fbbf24;stroke:#fff3c4;stroke-width:1.2;opacity:0;}',
    '@keyframes ca-s-kor{from{transform:translateX(var(--fran))}to{transform:none}}@keyframes ca-s-spar{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}@keyframes ca-s-snurr{to{transform:rotate(360deg)}}@keyframes ca-s-gung{50%{transform:translateY(-1.2px)}}@keyframes ca-s-flagga{0%,70%{transform:scale(0)}85%{transform:scale(1.35) rotate(9deg)}100%{transform:none}}' +
    '.ca-spel .ca-fig-bil{transition:none;animation:ca-s-kor calc(var(--h)*2.4s) cubic-bezier(.35,.1,.55,1) both;}.ca-spel .ca-fig-spar{animation:ca-s-spar calc(var(--h)*2.4s) cubic-bezier(.35,.1,.55,1) both;}.ca-spel .ca-fig-eker{animation:ca-s-snurr .5s linear 5;}.ca-syns .ca-fig-gung{animation:ca-s-gung .55s ease-in-out infinite;}.ca-spel .ca-fig-flagga{animation:ca-s-flagga 3s both;}',
    '@keyframes ca-s-sno{0%{transform:translateY(-34px);opacity:0}25%,75%{opacity:.9}100%{transform:translateY(38px) rotate(40deg);opacity:0}}.ca-fig-flinga{transform-box:fill-box;transform-origin:50% 50%;}.ca-syns .ca-fig-flinga{animation:ca-s-sno 3.6s linear calc(var(--k)*-.7s) infinite;}' +
    '@keyframes ca-s-fall{0%{transform:translateY(-130px);opacity:0}15%{opacity:1}60%{transform:none}75%{transform:translateY(-6px)}100%{transform:none}}@keyframes ca-s-packa{0%{transform:translate(-46px,-110px) rotate(-50deg);opacity:0}20%{opacity:1}65%{transform:none}78%{transform:translateY(-7px) rotate(4deg)}100%{transform:none}}' +
    '.ca-spel .ca-fig-pop{animation:ca-s-fall .8s cubic-bezier(.4,0,.6,1) calc(var(--k)*75ms) both;}.ca-spel .ca-fig-packas{animation:ca-s-packa .9s cubic-bezier(.4,0,.5,1) calc(var(--k)*110ms) both;}' +
    '@keyframes ca-s-gnista{0%{transform:none;opacity:0}15%{opacity:1}55%{transform:translate(var(--x),-34px)}100%{transform:translate(calc(var(--x)*2.200),30px);opacity:0}}.ca-spel .ca-fig-gnista{animation:ca-s-gnista 1.1s ease-out calc(.75s + var(--k)*110ms) 2 both;}',
    '@keyframes ca-s-visare{0%{transform:rotate(-180deg)}30%{transform:rotate(-8deg)}48%{transform:rotate(-26deg)}58%{transform:rotate(-8deg)}82%{transform:rotate(calc(var(--v) - 9deg))}92%{transform:rotate(calc(var(--v) + 4deg))}100%{transform:rotate(var(--v))}}.ca-spel .ca-fig-visare{transition:none;animation:ca-s-visare 2s ease-in-out calc(var(--i)*180ms) both;}' +
    '@keyframes ca-s-niva{from{transform:translateY(126px)}60%{transform:translateY(-5px)}to{transform:none}}.ca-spel .ca-fig-niva{transition:none;animation:ca-s-niva 1.4s ease-out calc(var(--i)*160ms) both;}',
    // Alla uppgifter: lever så länge plattan syns
    '.ca-u-en{display:flex;align-items:center;justify-content:space-between;gap:14px;}.ca-u-en .ca-u-namn{margin:0;}.ca-u-en .ca-u-varde{text-align:right;}.ca-u-en small{display:block;font-size:.76rem;font-weight:500;color:#bdb3e6;}.ca-u-droppe{fill:var(--b);}.ca-u-skutt{fill:#fff;stroke:var(--m);stroke-width:2;}.ca-u-ring{fill:none;stroke:#fff;stroke-width:2;opacity:0;transform-box:fill-box;transform-origin:50% 50%;}.ca-u-blixt,.ca-u-guld,.ca-u-droppe{transform-box:fill-box;transform-origin:50% 50%;}',
    '@keyframes ca-u-ring{0%{transform:scale(.15);opacity:.9}80%,100%{transform:none;opacity:0}}.ca-syns .ca-u-ring{animation:ca-u-ring 2.6s ease-out infinite;}@keyframes ca-u-cell{0%,60%,100%{transform:none}30%{transform:translateY(-6px)}}.ca-syns .ca-u-cell-el{animation:ca-u-cell 2.6s ease-in-out calc(var(--k)*130ms) infinite;}' +
    '@keyframes ca-u-pil{0%,50%,100%{transform:none}25%{transform:translateX(6px)}}.ca-syns .ca-u-pil-full{animation:ca-u-pil 1.3s ease-in-out calc(var(--k)*110ms) infinite;}@keyframes ca-u-slag{0%,30%,100%{transform:none}12%{transform:scale(1.700)}}.ca-syns .ca-lf-laddag .ca-u-blixt{animation:ca-u-slag 3.6s ease-out calc(var(--k)*120ms) infinite;}' +
    '@keyframes ca-u-stjarna{0%,40%,100%{transform:none}20%{transform:scale(1.250) rotate(72deg)}}.ca-syns g:not(.ca-u-slackt)>.ca-u-guld{animation:ca-u-stjarna 3.4s ease-in-out calc(var(--k)*170ms) infinite;}@keyframes ca-u-droppe{0%,45%,100%{transform:none}20%{transform:translateY(5px) scale(1.150,.8)}}.ca-syns .ca-u-droppe{animation:ca-u-droppe 2.4s ease-in-out calc(var(--k)*90ms) infinite;}@keyframes ca-u-skutt{50%{transform:translateX(var(--till))}}.ca-syns .ca-u-skutt{animation:ca-u-skutt 4s ease-in-out infinite;}',
    // Kostnadsdiagrammet
    '.ca-dia{display:grid;gap:14px;max-width:760px;margin:0 auto;padding:20px 22px 18px;border-radius:16px;background:#1a1240;box-shadow:inset 0 1px 0 rgba(255,255,255,.16);}.ca-dia-namn{display:flex;align-items:baseline;gap:10px;margin-bottom:7px;font-size:1rem;font-weight:700;color:#fff;}.ca-dia-namn strong{margin-left:auto;font-size:1.25rem;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums;}.ca-dia-namn em{font-style:normal;}' +
    '.ca-dia-bana{border-radius:6px;background:rgba(196,181,253,.1);}.ca-dia-stapel{display:flex;gap:2px;height:34px;}.ca-dia-del{flex:1 1 0;min-width:4px;display:grid;place-items:center;overflow:hidden;background:var(--s);font-size:.82rem;font-weight:800;color:#fff;white-space:nowrap;cursor:pointer;transition:opacity .2s;}.ca-dia-del:first-child{border-radius:6px 0 0 6px;}.ca-dia-del:last-child{border-radius:0 6px 6px 0;}.ca-dia-dov{opacity:.22;}',
    '.ca-dia-not small{display:block;margin-top:5px;min-height:1.3em;font-size:.86rem;font-weight:600;line-height:1.3;color:#d9d2fb;}.ca-dia-not .ca-dia-mindre{color:#86efac;}.ca-dia-not .ca-dia-mera{color:#fdba74;}.ca-dia-not .ca-dia-belopp{color:#fff;}' +
    '.ca-dia-val{display:flex;flex-wrap:wrap;gap:6px;padding-top:12px;border-top:1px solid rgba(196,181,253,.16);}#ca-hero .ca-dia-val button{display:flex;align-items:center;gap:7px;min-height:44px;margin:0;padding:6px 12px;border:0;border-radius:10px;background:transparent;box-shadow:none;font:inherit;font-size:.86rem;font-weight:600;color:#e4defc;cursor:pointer;}#ca-hero .ca-dia-val button:hover,#ca-hero .ca-dia-val button[aria-pressed=true]{background:rgba(196,181,253,.18);color:#fff;}.ca-dia-val i{width:12px;height:12px;border-radius:3px;}',
    '.ca-dia-mer{max-width:760px;margin:6px auto 0;}.ca-dia-mer summary{display:flex;align-items:center;justify-content:center;min-height:44px;cursor:pointer;list-style:none;font-size:.88rem;font-weight:700;color:#c4b5fd;text-decoration:underline;text-underline-offset:3px;}.ca-dia-mer summary::-webkit-details-marker{display:none;}#ca-hero .ca-dia-mer .ca-tco-lista{margin-top:4px;}@keyframes ca-d-vax{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0)}}.ca-spel .ca-dia-stapel{animation:ca-d-vax 1.1s cubic-bezier(.22,1,.36,1) calc(var(--i)*160ms) both;}',
    // Alla uppgifter: en spalt per bil rakt under namnet, så rutorna behöver inga nummer
    '.ca-u{--u-vanster:190px;}#ca-hero .ca-u-plattor{columns:auto;display:grid;gap:16px;}#ca-hero .ca-u-platta{margin:0;padding:16px 18px 6px;background:#1a1240;box-shadow:inset 0 1px 0 rgba(255,255,255,.16);}#ca-hero .ca-u-nyckel{display:grid;grid-template-columns:repeat(var(--u-n),minmax(0,1fr));gap:12px;padding:9px 18px 9px calc(18px + var(--u-vanster));}#ca-hero .ca-u-nyckel>span{justify-content:center;padding:8px;background:none;border-bottom:3px solid var(--b);border-radius:0;text-align:center;}' +
    '.ca-u-rad{display:grid;grid-template-columns:var(--u-vanster) minmax(0,1fr);align-items:center;padding:13px 0;}.ca-u-rad .ca-u-namn{margin:0;padding-right:14px;font-size:.9rem;}.ca-u-par{gap:12px;align-items:end;}.ca-u-cell{text-align:center;}.ca-u-cell .ca-u-fig{max-width:176px;margin:2px auto 7px;}.ca-u-varde{font-size:1rem;}.ca-u-varde .ca-cmp-sub{margin-top:2px;font-weight:500;line-height:1.35;}.ca-u-tal{display:inline-block;padding:2px 9px;border-radius:8px;}.ca-u-tat .ca-u-par{align-items:start;}.ca-u-bast .ca-u-tal{background:rgba(251,191,36,.18);color:#ffe9a8;}#ca-hero .ca-u-varde em{position:static;margin-left:5px;font-size:.86em;}#ca-hero .ca-u-en .ca-u-varde{text-align:center;}.ca-u-en small{display:inline;margin-left:9px;font-size:.84rem;}.ca-u .ca-cmp-opt{display:block;padding:0;background:none;border:0;font-weight:600;}',
    '@media(max-width:700px){.ca-u{--u-vanster:0px;}#ca-hero .ca-u-platta{padding:14px 12px 4px;}#ca-hero .ca-u-nyckel{gap:8px;padding:7px 12px;}#ca-hero .ca-u-nyckel>span{padding:6px 2px;font-size:.8rem;}.ca-u-rad{display:block;padding:12px 0;}.ca-u-rad .ca-u-namn{margin-bottom:9px;padding:0;}.ca-u-par{gap:8px;}.ca-u-varde{font-size:.9rem;}#ca-hero .ca-u-tal{padding:2px 5px;}#ca-hero .ca-u-cell .ca-u-varde em{display:none;}#ca-hero .ca-u .ca-cmp-opt{font-size:.78rem;white-space:nowrap;letter-spacing:-.02em;}#ca-hero .ca-u-en{display:flex;}#ca-hero .ca-u-en .ca-u-namn{flex-wrap:nowrap;}#ca-hero .ca-u-en small{display:block;margin:0;}#ca-hero .ca-u-en .ca-u-varde{text-align:right;}.ca-u-en .ca-u-namn{margin:0;}.ca-dia{padding:16px 14px 12px;}.ca-dia-namn{font-size:.92rem;}.ca-dia-namn strong{font-size:1.1rem;}#ca-hero .ca-dia-val{gap:2px;}#ca-hero .ca-dia-val button{padding:6px 9px;}}',
    '@media(max-width:640px){#ca-hero .ca-cmp-head{padding:16px 14px 12px;gap:4px 10px;}#ca-hero .ca-tavla-dom{text-align:left;flex-basis:100%;font-size:.9rem!important;}.ca-rum-plats{gap:12px;}#ca-hero .ca-rum-bilar{grid-auto-flow:row;grid-auto-columns:auto;grid-template-columns:minmax(0,1fr);gap:20px;}.ca-rum-plats{display:grid;grid-template-columns:minmax(0,43%) minmax(0,1fr);grid-template-rows:1fr auto;gap:8px 12px;}.ca-rum-plats .ca-rum-bil{grid-row:1/3;align-self:start;}.ca-sum{font-size:.86rem;}#ca-hero .ca-rum-plats .ca-tavla-foto{height:92px;}#ca-hero .ca-rum-plats .ca-tavla-rad{padding:3px 10px 13px;}#ca-hero .ca-rum-plats .ca-tavla-rad>span:last-child{font-size:.9rem!important;}#ca-hero .ca-rum-tal span{font-size:.86rem;}#ca-hero .ca-rum-tal .ca-rum-bast{padding:2px 3px;}#ca-hero .ca-rum-tal em{position:absolute;top:-13px;left:0;right:0;text-align:center;font-size:.8rem;}#ca-hero .ca-rum-tal{margin-top:14px;}}' +
    '@media(prefers-reduced-motion:reduce){.ca-cmp *{animation:none!important;}}',
    '.ca-tco-lista{max-width:640px;margin:18px auto 0;padding:4px 16px;border-radius:14px;background:rgba(13,9,36,.5);}.ca-tco-rad{display:grid;grid-template-columns:minmax(0,1.3fr) repeat(var(--k),minmax(0,1fr));align-items:center;gap:4px 12px;padding:10px 0;font-size:.9rem;}.ca-tco-rad+.ca-tco-rad{border-top:1px solid rgba(196,181,253,.13);}.ca-tco-del{color:#d9d2fb;font-weight:600;}.ca-tco-del i{display:inline-block;width:13px;height:13px;margin-right:9px;border-radius:4px;vertical-align:-2px;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 2px 0 rgba(0,0,0,.45);}.ca-tco-kr{text-align:right;color:#fff;font-weight:600;font-variant-numeric:tabular-nums;}.ca-tco-lagst{color:#86efac;font-weight:800;}',
    '@media(max-width:560px){.ca-cmp .ca-ring{max-width:48%;}.ca-cmp .ca-ringar{gap:18px 2%;}.ca-tco-rad{grid-template-columns:repeat(var(--k),minmax(0,1fr));}.ca-tco-del{grid-column:1/-1;}.ca-tco-kr{text-align:center;}.ca-cmp .ca-ring figcaption{font-size:.84rem;}.ca-cmp .ca-ring figcaption b{font-size:1.08rem;}}@media(prefers-reduced-motion:reduce){.ca-ring-bit{transition:none;}}',
    '@media(max-width:560px){.ca-cmp .ca-ring-mitt .ca-emblem,.ca-cmp .ca-ring-mitt .ca-cmp-mono{width:22px;height:22px;padding:2px;border-radius:6px;}.ca-duell-pris{font-size:.62rem!important;}}',
    // Levande ikoner. Bara transform och opacity rör sig, och de vilar när de är utanför skärmen (caIkonVila).
    // Skenet är en bakgrund och inte ett filter: ett filter räknas om för varje bildruta när något rör sig i ikonen.
    '.ca-val-ikon,.ca-tejp-namn .ca-spec-ikon,.ca-u-namn .ca-spec-ikon,.ca-u-omdome li .ca-spec-ikon{background:radial-gradient(circle,color-mix(in srgb,var(--ca-ik,currentColor) 42%,transparent),transparent 70%)!important;}.ca-lev-glod{fill:var(--ca-ik,currentColor);animation:ca-lev-glod 1.9s ease-in-out infinite;}@keyframes ca-lev-glod{0%,100%{fill-opacity:.3}45%{fill-opacity:1}58%{fill-opacity:.55}70%{fill-opacity:.95}}',
    '.ca-lev-cell{stroke:none;animation:ca-lev-cell 3.6s linear infinite;animation-delay:calc(var(--c)*.45s);}@keyframes ca-lev-cell{0%{opacity:.14}7%,62%{opacity:1}74%,100%{opacity:.14}}',
    '.ca-lev-snurr{transform-origin:12px 12px;animation:ca-lev-snurr 14s linear infinite;}@keyframes ca-lev-snurr{to{transform:rotate(360deg)}}',
    '.ca-lev-hopp{animation:ca-lev-hopp 2.2s cubic-bezier(.4,0,.3,1) infinite;}@keyframes ca-lev-hopp{0%,55%,100%{transform:none}28%{transform:translateY(-2.4px)}}',
    '.ca-lev-nal{transform-origin:12px 14px;animation:ca-lev-nal 3.4s ease-in-out infinite;}@keyframes ca-lev-nal{0%,100%{transform:rotate(-78deg)}45%{transform:rotate(12deg)}52%{transform:rotate(5deg)}60%{transform:rotate(11deg)}}',
    '.ca-lev-gung{transform-origin:12px 4px;animation:ca-lev-gung 2.8s ease-in-out infinite;}@keyframes ca-lev-gung{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}',
    '.ca-lev-blink{animation:ca-lev-blink 1.8s ease-in-out infinite;}.ca-lev-blink2{animation-delay:-.9s;}@keyframes ca-lev-blink{0%,100%{opacity:1}50%{opacity:.25}}',
    '.ca-lev-vag{animation:ca-lev-vag 1s linear infinite;}@keyframes ca-lev-vag{to{transform:translateY(6.5px)}}',
    '.ca-lev-fram{animation:ca-lev-fram 2.6s ease-in-out infinite;}.ca-lev-bak{animation:ca-lev-fram 2.6s ease-in-out infinite reverse;}@keyframes ca-lev-fram{0%,100%{transform:translateX(-2px)}50%{transform:translateX(2px)}}',
    '.ca-lev-vaxel{fill:var(--ca-ik,currentColor);stroke:none;animation:ca-lev-vaxel 4.8s cubic-bezier(.6,0,.3,1) infinite;}@keyframes ca-lev-vaxel{0%,12%{transform:translate(0,-6.5px)}24%,30%{transform:none}40%,52%{transform:translate(0,6.5px)}64%,68%{transform:none}74%{transform:translate(6px,0)}84%,94%{transform:translate(6px,-6.5px)}100%{transform:translate(0,-6.5px)}}',
    '.ca-ikon-paus .ca-spec-ikon *,.ca-ikon-paus .ca-val-ikon *,.ca-ikon-paus .ca-lf *{animation-play-state:paused!important;}@media(prefers-reduced-motion:reduce){.ca-spec-ikon *,.ca-val-ikon *,.ca-lf *{animation:none!important;}}',
    // Tätare kort och jämförelse (2026-12-30): samma innehåll på mindre yta. Knapparna är minst 34 px höga.
    '#ca-hero #ca-fler-btn,#ca-hero .ca-hopfall-btn{min-height:44px!important;margin-bottom:9px!important;}#ca-hero .ca-groq-badge{padding:5px 9px;}.ca-groq-badge .ca-groq-logo{height:22px;}#ca-hero .ca-result-header{margin:16px 0 12px;}' +
      '#ca-wrap #ca-omgang{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:10px 14px;}#ca-omgang>p:first-child{flex:1 1 150px;}#ca-omgang>p:not(:first-child){flex:1 1 100%;font-size:.82rem;line-height:1.45;color:#cfc7f0;}#ca-wrap .ca-fler{margin:0;}#ca-wrap .ca-fler button{min-height:42px;}',
    '#ca-wrap #ca-cards .ca-why{margin-bottom:0;}#ca-wrap #ca-cards .ca-card-body>.ca-elapp{margin:10px 0 14px;}#ca-wrap #ca-cards .ca-elapp{grid-template-columns:minmax(0,1fr) 104px;gap:10px;padding:8px 8px 9px 14px;}#ca-wrap #ca-cards .ca-elapp-scen{width:104px;}#ca-wrap #ca-cards .ca-elapp-scen img{width:93px;left:-10px;bottom:5px;}' +
      '.ca-elapp .ca-elapp-text{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:1px 14px;}.ca-elapp-text>*{grid-column:1;}#ca-wrap #ca-cards .ca-elapp-text>em{grid-column:2;grid-row:1/4;margin:0;}',
    '#ca-wrap #ca-cards .ca-ncap{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:8px 18px;padding:10px 14px 12px;}#ca-wrap .ca-ncap>h4{margin:0;}.ca-ncap>:nth-child(n+3){grid-column:1/-1;margin:0;}@media(min-width:800px){#ca-wrap #ca-cards .ca-ncap{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px 28px;}.ca-ncap>:nth-child(n+3){grid-column:auto;}}',
    '#ca-wrap #ca-cards .ca-kort-under{gap:12px;}#ca-wrap #ca-cards .ca-tco-delar button{min-height:34px;padding:3px 10px;}#ca-wrap .ca-tco-text p{margin:0;}@media(min-width:800px){#ca-wrap .ca-tco-ring{width:132px!important;}#ca-wrap #ca-cards .ca-film:has(.ca-film-dom){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);}#ca-wrap .ca-film-dom{border-top:0;border-left:1px solid rgba(196,181,253,.16);}.ca-film-dom~*{grid-column:1/-1;}}' +
      '#ca-wrap #ca-cards .ca-kort-gor{gap:12px 10px;}#ca-wrap #ca-cards .ca-kort-gor .ca-market-links a{min-height:50px;padding:6px 15px;}#ca-wrap #ca-cards .ca-kort-gor .ca-ask-btn{min-height:46px;padding-top:6px;padding-bottom:6px;}#ca-wrap #ca-cards .ca-kort-gor .ca-fb{padding-top:4px;padding-bottom:4px;}#ca-wrap #ca-cards .ca-fb button{min-height:38px;height:38px;}',
    '#ca-wrap #ca-cmp-val{margin:14px 0 8px;}#ca-wrap #ca-cmp-val div{flex-wrap:nowrap;gap:7px;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:thin;scrollbar-color:#a78bfa transparent;}#ca-wrap #ca-cmp-val button{flex:none;min-height:38px;padding:5px 12px;font-size:.84rem;white-space:nowrap;}#ca-hero .ca-cmp .ca-cmp-head{padding-top:12px;padding-bottom:10px;}' +
      '#ca-hero .ca-dia{gap:8px;padding:14px 16px 10px;}.ca-dia-namn strong{text-align:right;line-height:1.15;}.ca-dia-namn strong small{display:block;font-size:.76rem;font-weight:600;color:#cfc7f0;}#ca-hero .ca-dia-val{gap:2px;padding-top:8px;}#ca-hero .ca-dia-val button{min-height:34px;padding:3px 9px;font-size:.8rem;}',
    '@media(max-width:699px){#ca-wrap #ca-cards .ca-elapp{grid-template-columns:minmax(0,1fr) 92px;padding-left:12px;}#ca-wrap #ca-cards .ca-elapp-scen{width:92px;}#ca-wrap #ca-cards .ca-elapp-scen img{width:82px;}.ca-elapp .ca-elapp-text{grid-template-columns:minmax(0,1fr);gap:3px;}#ca-wrap .ca-elapp-text>span{display:none;}#ca-wrap .ca-elapp-text b{font-size:.96rem;}#ca-wrap #ca-cards .ca-elapp-text>em{grid-column:1;grid-row:auto;justify-self:start;margin-top:3px;padding:5px 11px;font-size:.82rem;}' +
      '#ca-wrap #ca-cards .ca-elapp-scen{align-self:start;}#ca-wrap .ca-ncap-topp{justify-content:flex-end;gap:2px 8px;}#ca-wrap .ca-ncap-topp svg{width:108px!important;}#ca-wrap .ca-ncap-topp b{white-space:nowrap;font-size:.86rem;}#ca-wrap .ca-ncap-topp small{margin-left:0;}#ca-wrap #ca-cards .ca-ncap{gap:8px;}#ca-wrap .ca-ncap>h4 .ca-spec-ikon,.ca-dia-namn .ca-cmp-lag{display:none!important;}#ca-wrap #ca-cards .ca-tal .ca-spec-del{padding:8px 9px 9px;}#ca-wrap #ca-cards .ca-tal .ca-lf-ruta,#ca-wrap #ca-cards .ca-tal .ca-lf{height:40px;}}',
    // Riddermark bredvid Blocket och Bytbil: tre i bredd, på mobilen en egen rad under dem.
    '#ca-wrap #ca-cards .ca-kort-gor .ca-market-links{grid-template-columns:repeat(3,minmax(0,1fr));}#ca-wrap #ca-cards .ca-kort-gor .ca-market-links .ca-ridd-btn{background:linear-gradient(180deg,#12936f,#0b6b52);box-shadow:inset 0 2px 0 rgba(255,255,255,.28),0 6px 0 #06402f,0 18px 26px -12px rgba(16,185,129,.6);}' +
      '@media(max-width:699px){#ca-wrap #ca-cards .ca-kort-gor .ca-market-links{grid-template-columns:repeat(2,minmax(0,1fr));}#ca-wrap .ca-market-links .ca-ridd-btn{grid-column:1/-1;}}',
    // Jämförelsens figurer: en låg rad, fyra i bredd på datorn och två på mobilen.
    '#ca-wrap #ca-hero .ca-rum .ca-rum-golv{gap:12px 10px;}#ca-wrap #ca-hero .ca-rum .ca-rum-golv>.ca-rum-kub{flex:0 1 calc((100% - 30px)/4);max-width:210px;padding:0 0 7px;transform:none;}#ca-wrap #ca-hero .ca-rum-kub figcaption{padding:7px 6px 0;line-height:1.2;}#ca-wrap #ca-hero .ca-rum-kub figcaption b{font-size:.86rem;}#ca-wrap #ca-hero .ca-rum-kub figcaption span{font-size:.7rem;}' +
      '#ca-wrap #ca-hero .ca-rum-scen{margin:3px 8px 0;}#ca-wrap #ca-hero .ca-rum-scen .ca-fig-svg{width:auto;max-width:100%;height:66px;margin:0 auto;}#ca-wrap #ca-hero .ca-rum-kub .ca-rum-tal{margin:4px 6px 0;}#ca-wrap #ca-hero .ca-rum-kub .ca-rum-tal span{font-size:.9rem;}' +
      '@media(max-width:640px){#ca-wrap #ca-hero .ca-rum .ca-rum-golv>.ca-rum-kub{flex-basis:calc((100% - 10px)/2);max-width:none;}#ca-wrap #ca-hero .ca-rum-scen .ca-fig-svg{height:54px;}#ca-wrap #ca-hero .ca-rum-kub .ca-rum-tal span{flex-direction:row;font-size:.84rem;}}',
    // Bilkortets levande figurer (caLevandeFigur). Grundläget är alltid det rätta värdet, rörelsen går dit.
    '.ca-lf-ruta{margin:2px 0 9px;}.ca-lf{display:block;width:100%;max-width:230px;height:auto;margin:0 auto;overflow:visible;}.ca-spec-bred .ca-lf{max-width:460px;}.ca-lf-ruta small{display:block;margin-top:5px;font-size:.72rem;line-height:1.3;text-align:center;color:#bdb3e6;}',
    '.ca-lf-sken{opacity:.55;animation:ca-lf-sken 2.4s ease-in-out infinite;}@keyframes ca-lf-sken{0%,100%{opacity:.3}50%{opacity:.75}}.ca-lf-blixt{fill:#fde047;stroke:#3b1a5a;stroke-width:1.5;stroke-linejoin:round;transform-box:fill-box;transform-origin:50% 50%;animation:ca-lf-blixt 1.9s ease-in-out infinite;}@keyframes ca-lf-blixt{0%,100%{transform:none;opacity:.8}45%{transform:scale(1.13);opacity:1}56%{opacity:.65}66%{opacity:1}}',
    '.ca-lf-cell{animation:ca-lf-cell 5s linear infinite;animation-delay:calc(var(--c)*2.4s);}@keyframes ca-lf-cell{0%,88%,100%{opacity:1}89%,97%{opacity:.12}}.ca-lf-pil{animation:ca-lf-pil 1.5s linear infinite;animation-delay:calc(var(--c)*.14s);}@keyframes ca-lf-pil{0%,60%,100%{opacity:.55}20%{opacity:1}}',
    '.ca-lf-strom{fill:none;stroke:#fde047;stroke-width:4;stroke-linecap:round;stroke-dasharray:3 11;animation:ca-lf-strom var(--fart) linear infinite;}@keyframes ca-lf-strom{from{stroke-dashoffset:14}}.ca-lf-skarm{fill:none;stroke:#86efac;stroke-width:1.6;stroke-linejoin:round;}.ca-lf-laddag .ca-u-blixt{animation:ca-lev-blink 1.9s ease-in-out infinite;}',
    '.ca-lf-snovag .ca-u-lock{fill:#eef5ff;}.ca-lf-snovag .ca-u-fram{fill:#a9b8dc;}.ca-spec-bred .ca-u-full .ca-u-lock{fill:var(--b);}.ca-spec-bred .ca-u-full .ca-u-fram{fill:var(--m);}.ca-lf-tomvag{opacity:.45;}.ca-lf-tomvag .ca-u-lock{fill:#2a2058;}.ca-lf-tomvag .ca-u-fram{fill:#150f38;}.ca-lf-streck{fill:none;stroke:#1b1544;stroke-opacity:.55;stroke-width:2.5;stroke-dasharray:12 10;}',
    '.ca-lf-bil{transform:translateX(var(--till));animation:ca-lf-bil 6.5s cubic-bezier(.45,0,.2,1) infinite;}@keyframes ca-lf-bil{0%{transform:none;opacity:0}6%{transform:none;opacity:1}62%,94%{transform:translateX(var(--till));opacity:1}100%{transform:translateX(var(--till));opacity:0}}.ca-lf-ljus{fill:#fff3c4;opacity:.35;}.ca-lf-flagga{animation:ca-lf-flagga 1.6s ease-in-out infinite;}@keyframes ca-lf-flagga{0%,100%{transform:skewY(-5deg)}50%{transform:skewY(6deg)}}',
    '.ca-lf-visare{fill:#fff;transform-origin:100px 78px;animation:ca-lf-visare 5.5s cubic-bezier(.3,0,.2,1) infinite;}@keyframes ca-lf-visare{0%{transform:rotate(var(--fran))}26%{transform:rotate(5deg)}33%{transform:rotate(-3deg)}40%,90%{transform:none}100%{transform:rotate(var(--fran))}}.ca-lf-tand{animation:ca-lev-blink 2.6s ease-in-out infinite;animation-delay:calc(var(--c)*.09s);}',
    '.ca-lf-hog,.ca-lf-vaska{animation:ca-lf-hopp 4s cubic-bezier(.4,0,.3,1) infinite;animation-delay:calc(var(--c)*.16s);}@keyframes ca-lf-hopp{0%,16%,100%{transform:none}7%{transform:translateY(-6px)}}.ca-lf-glimt{fill:#fff;animation:ca-lev-blink 1.8s ease-in-out infinite;}',
    '.ca-lf-vag{fill:var(--b);animation:ca-lf-vag 2.2s linear infinite;}@keyframes ca-lf-vag{to{transform:translateX(38px)}}.ca-lf-kugg{animation:ca-lev-snurr2 9s linear infinite;}.ca-lf-kugg2{animation-duration:6s;animation-direction:reverse;}@keyframes ca-lev-snurr2{to{transform:rotate(360deg)}}',
    '.ca-spec .ca-ev-badge{display:inline-flex!important;align-items:center;gap:6px;}.ca-ev-badge .ca-val-ikon{width:17px;height:17px;}.ca-tejp-namn .ca-spec-ikon{width:17px;height:17px;margin-right:7px;vertical-align:-4px;}',
    '#ca-hero .ca-fc-pickers{align-items:stretch!important;}#ca-hero .ca-fc-vs{align-self:center;}.ca-duell-pris{white-space:nowrap;}.ca-duell-pris small{display:block;font-size:.76em;font-weight:600;text-align:right;opacity:.8;}',
    '@media(max-width:700px){#ca-hero .ca-form-rad{grid-template-columns:1fr;}}',
    '@media(max-width:560px){#ca-hero .ca-panel{padding:14px 12px;border-radius:16px;}#ca-wrap .ca-kat-panel .ca-chips{grid-template-columns:repeat(6,1fr);gap:12px 9px;}#ca-wrap .ca-kat-panel .ca-chip{grid-column:span 2;font-size:.78rem;}#ca-wrap .ca-kat-panel .ca-chip:nth-child(n+4){grid-column:span 3;}}',
    // Tätare formulär på mobilen (2026-12-30): allt står kvar, men panelerna är lägre och ligger närmare varandra
    '@media(max-width:700px){#ca-wrap #ca-hero p.ca-sub{display:none;}#ca-wrap #ca-hero .ca-rubrikrad{margin-bottom:14px;}#ca-wrap #ca-hero .ca-rubrik-topp .ca-hero-knappar{margin-top:0;gap:7px;}#ca-wrap #ca-hero .ca-rundknapp{min-height:56px;padding:6px 2px;gap:4px;border-radius:13px;}#ca-wrap #ca-hero .ca-rundknapp .ca-val-ikon{width:25px;height:25px;padding:4px;border-radius:8px;}' +
      '#ca-wrap #ca-hero.ca-3d-pa .ca-form-rad,#ca-wrap #ca-hero .ca-form-rad{gap:13px;margin-bottom:14px;}#ca-wrap #ca-hero .ca-panel{padding:10px 12px 11px;}' +
      '#ca-wrap #ca-hero.ca-3d-pa .ca-kat-panel .ca-chips{gap:13px 9px;padding-top:7px;}#ca-wrap #ca-hero.ca-3d-pa .ca-kat-panel .ca-chip{padding-bottom:7px;border-radius:14px;}#ca-wrap #ca-hero.ca-3d-pa .ca-kat-panel .ca-chip .ca-chip-ikon,#ca-wrap #ca-hero.ca-3d-pa .ca-kat-panel .ca-chip:nth-child(n+4) .ca-chip-ikon{height:58px;margin:0;}#ca-wrap #ca-hero .ca-kat-panel .ca-3d-kort{height:86px;top:-17px;}#ca-wrap #ca-hero .ca-kat-panel .ca-chip:nth-child(n+4) .ca-3d-kort{height:74px;top:-13px;}#ca-wrap #ca-hero .ca-kat-panel .ca-chip-txt,#ca-wrap #ca-hero .ca-kat-panel .ca-chip-hint{position:relative;z-index:1;}#ca-wrap #ca-hero>div:has(>.ca-groq-badge){margin-top:4px;padding-top:0;}#ca-wrap #ca-hero.ca-3d-pa .ca-kat-panel .ca-chip-txt{font-size:clamp(.78rem,3.9vw,.95rem);line-height:1.2;}#ca-wrap #ca-hero .ca-kat-panel .ca-chip-hint{margin-top:1px;line-height:1.25;}' +
      '#ca-wrap #ca-hero #ca-budget-mode{margin-top:7px;}#ca-wrap #ca-hero #ca-budget-mode .ca-mode-btn{min-height:36px;padding:4px 10px;}#ca-wrap #ca-hero .ca-slider-track{margin:20px 0 8px;}#ca-wrap #ca-hero #ca-budget-takrad{margin-top:-2px;}#ca-wrap #ca-hero #ca-budget-tak{min-height:34px;}#ca-wrap #ca-hero #ca-ev-budget-hint{margin-top:2px!important;padding:6px 9px!important;}' +
      '#ca-wrap #ca-hero #ca-km-reglage{margin-top:4px;}#ca-wrap #ca-hero .ca-km-val{margin-top:-4px;}#ca-wrap #ca-hero .ca-km-dag{margin:2px 0 0;padding:0 2px;background:none;}' +
      '#ca-wrap #ca-hero .ca-hoger{gap:7px;}#ca-wrap #ca-hero.ca-3d-pa .ca-hoger .ca-chip:has(.ca-3d-sak){min-height:58px;}#ca-wrap #ca-hero .ca-hoger .ca-3d-sak{width:67px;height:50px;}#ca-wrap #ca-hero .ca-hoger>#ca-fuel-sum{margin-top:7px;}' +
      '#ca-wrap #ca-hero.ca-3d-pa #ca-fler-btn,#ca-wrap #ca-hero.ca-3d-pa .ca-hopfall-btn{min-height:44px!important;margin-bottom:12px!important;border-radius:14px;box-shadow:inset 0 1px 0 rgba(255,255,255,.26),0 5px 0 #0d0828;}#ca-wrap #ca-hero #ca-smaval{margin:8px 0 4px;}}',
    '@media(prefers-reduced-motion:reduce){#ca-wrap .ca-kat-panel .ca-chip,#ca-wrap .ca-kat-panel .ca-chip *,#ca-hero #ca-btn,#ca-hero .ca-rundknapp{animation:none!important;transition:none!important;}}'
  ].join('');
  (document.body || document.documentElement).appendChild(s);

  var rad = document.createElement('div'), hoger = document.createElement('div');
  rad.className = 'ca-form-rad';
  hoger.className = 'ca-panel ca-hoger';
  var gammal = katRuta.parentNode, rutnat = [gammal, chgRuta.parentNode];
  gammal.parentNode.insertBefore(rad, gammal);
  katRuta.classList.add('ca-panel', 'ca-kat-panel');
  budRuta.classList.add('ca-panel');
  [katRuta, budRuta, hoger].forEach(function(r) { rad.appendChild(r); });
  [chgRuta, document.getElementById('ca-fuel-sum'), document.getElementById('ca-usedcar-note')].forEach(function(r) {
    if (!r) return;
    if (rutnat.indexOf(r.parentNode) < 0) rutnat.push(r.parentNode);
    hoger.appendChild(r);
  });
  // Körsträckan står alltid framme: den styr laddintervallet, kostnaden och vilka bilar som passar.
  var km = document.getElementById('ca-km'), kmRuta = km && km.closest('.ca-field');
  if (kmRuta) {
    if (rutnat.indexOf(kmRuta.parentNode) < 0) rutnat.push(kmRuta.parentNode);
    kmRuta.classList.add('ca-panel', 'ca-km-panel');
    rad.insertBefore(kmRuta, hoger);
    caKmPanel(kmRuta, km);
  }
  var rubrik = document.querySelector('#ca-hero .ca-rubrikrad h2'), knappar = document.querySelector('#ca-hero .ca-hero-knappar');
  if (rubrik && knappar) {
    var topp = document.createElement('div');
    topp.className = 'ca-rubrik-topp';
    rubrik.parentNode.insertBefore(topp, rubrik);
    topp.appendChild(rubrik);
    topp.appendChild(knappar);
  }
  // Rutnäten som tömdes ska inte lämna luft efter sig.
  rutnat.forEach(function(g) {
    if (g.classList.contains('ca-grid') && !g.querySelector('.ca-field')) g.style.display = 'none';
  });
  caUpdateSliderFill();
}

function caInit() {
  window._caFns = {
    recommend: caGetRecommendation,
    share: caShareSearch,
    reset: caResetForm,
    copy: caCopyResult,
    history: caLoadFromHistory,
    delHistory: caDeleteHistory
  };

  caByggVag();
  // Efter caByggVag: knapparna laggs efter underrubriken, och underrubriken far sin plats
  // under remsan forst nar vagen ar monterad.
  caRundaKnappar();
  caGroqBadge();
  caResultatradIhop();
  caGomUndanSmaval();
  caRullaTillAppen();
  var friKnapp = caHopfallbar(document.getElementById('ca-freecompare'),
    'Jämför bilar fritt', 'din bil mot en annan', 'jamfor');
  if (friKnapp) friKnapp.addEventListener('click', caExempelbil);
  caExempelbil();
  caByggUnderskattade();
  caSvepVidSyn();
  caVilaUtanforBild();
  caPausVidScroll();
  // Före caUpdateSliderFill: reglaget får sitt tak och sina steg, och fyllnaden räknas på
  // den skalan.
  caInitBudgetReglage();
  caUpdateSliderFill();
  // Injiceras FÖRE caReadUrlParams — annars finns inte reglaget när länkens värde ska sättas
  caEnsureCargoField();
  caFixCategoryLabels();
  // Före caReadUrlParams: sätter åldersförvalet och byter ut ny/begagnad-rutan mot notisen,
  // så att en delningslänk fortfarande vinner över förvalet.
  caAnpassaBegagnatFormular();
  caForvalKorstracka();
  // Före caFlerVal: knappraderna ska med när fälten flyttas, inte lämnas kvar.
  ['ca-category', 'ca-charger', 'ca-fuel', 'ca-transmission'].forEach(caChips);
  // Efter caEnsureCargoField och förvalen: rutorna måste finnas OCH vara ifyllda innan de
  // flyttas, annars fälls tomma fält ihop.
  caFlerVal();
  caLyftFormular();
  caBytVagBil();
  caLaddaDrom3d();
  caLutaEfterPekaren();
  // Efter caFlerVal (drivmedelsraden finns då och kan skrivas), men FÖRE caReadUrlParams: den som har ett eget val ska alltid vinna över startläget.
  caForvalStartlage();
  // Efter caFlerVal: raden ska ligga överst i formuläret, och caFlerVal flyttar fält mellan
  // rutnäten. Egen klass och inget .ca-grid, så den aldrig plockas in i "Fler val"-lådan.
  caReadUrlParams();
  // Efter att kategori och drivmedel återställts, aldrig före: fältet byggdes med förvalen och
  // hade annars visat bensinbilar som ankare för en sparad elbilssökning ända tills användaren
  // rörde en ruta. Samma ordningsfälla som budgetrutans nivåstege haft.
  caRenderCargoLevels();
  caBindChangeListeners();
  caRenderHistory();
  caFcInit();
  var kopBtn = document.getElementById('ca-mode-kop');
  var leaseBtn = document.getElementById('ca-mode-leasing');
  if (kopBtn) kopBtn.addEventListener('click', function() {
    caKopBudget = parseInt(document.getElementById('ca-budget-slider').value) || caKopBudget;
    caSetBudgetMode('köp'); caCheckChanges();
  });
  if (leaseBtn) leaseBtn.addEventListener('click', function() {
    if (!caIsLeasing) caKopBudget = parseInt(document.getElementById('ca-budget-slider').value) || caKopBudget;
    caSetBudgetMode('leasing'); caCheckChanges();
  });

  /**
   * Binder en knapp EN gång — och tar bort markupens onclick när den gör det.
   *
   * <p>Fem knappar bär både `onclick="window._ca(...)"` i snippeten och en lyssnare härifrån.
   * Båda vägarna leder till samma funktion, så ett klick körde den TVÅ gånger. För sökknappen
   * betyder det två fulla /api/recommend — två Groq-kedjor och två avdrag från timkvoten — per
   * tryckning. Uppmätt i webbläsare mot den riktiga snippeten 2026-08-29: ett klick, ett
   * funktionsanrop räknat på window._caFns-vägen, men TVÅ nätverksanrop.
   *
   * <p><b>Om det slog igenom i drift vet vi inte säkert</b>, och det är hela poängen: WordPress
   * CSP kan blockera inline-attribut, och gör den det fyrade bara lyssnaren. Beteendet hängde
   * alltså på värdsidans policy i stället för på vår kod, och lättas policyn någon gång
   * fördubblas varje sökning tyst.
   *
   * <p><b>Attributet är ändå kvar som reserv där reserven behövs.</b> Går main.js inte att ladda
   * körs den här raden aldrig, attributet står orört och knappen fungerar via `window._ca`.
   * Vi tar bara bort det i det läge där vi bevisligen har ersatt det.
   *
   * <p>`history` och `delHistory` i `_caFns` har inga lyssnare — de anropas från onclick i
   * dynamiskt renderad HTML och rörs inte.
   */
  function caBindEl(id, fn) {
    var el = document.getElementById(id);
    if (!el) return;
    el.removeAttribute('onclick');
    el.addEventListener('click', fn);
  }
  caBindEl('ca-btn', caGetRecommendation);
  caBindEl('ca-share-search-btn', caShareSearch);
  caBindEl('ca-reset-btn', caResetForm);
  caBindEl('ca-copy-btn', caCopyResult);
  caBindEl('ca-share-result-btn', caShareSearch);
  caBindEl('ca-login-link', function(e) { e.preventDefault(); if (this.dataset.action === 'logout') { caLogoutBar(); } else { caOpenSubscribe(); } });
  caBindEl('ca-prenumerera-btn', function(e) { e.preventDefault(); caOpenSubscribe(); });

  try {
    var status = localStorage.getItem('ca_status');
    var isActive = status === 'active';
    var hasToken = !!localStorage.getItem('ca_token');
    // Hide subscribe button immediately if we have a token — /api/auth/me will correct it
    if (hasToken) {
      var pb = document.getElementById('ca-prenumerera-btn');
      if (pb) pb.style.display = 'none';
    }
    caUpdateSubBar(isActive, hasToken && !isActive, null);
  } catch(e) {}

  try {
    var caToken = localStorage.getItem('ca_token');
    if (caToken) {
      fetch(CA_API_BASE + '/api/auth/me', {
        headers: { 'Authorization': 'Bearer ' + caToken }
      }).then(function(r) {
        if (!r.ok) {
          localStorage.removeItem('ca_token'); localStorage.removeItem('ca_email'); localStorage.removeItem('ca_status');
          caUpdateSubBar(false, false, null);
          return null;
        }
        return r.json();
      }).then(function(d) {
        if (!d) return;
        localStorage.setItem('ca_status', d.subscriptionStatus || 'inactive');
        var active = d.subscriptionStatus === 'active';
        caUpdateSubBar(active, !active, null);
        caLoadSavedFromServer();
      }).catch(function() {});
    }
  } catch(e) {}

  try {
    var p = new URLSearchParams(window.location.search);
    if (p.has('category') || p.has('budget')) caGetRecommendation();
  } catch(e) {}
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', caInit);
} else {
  caInit();
}

// Installerbar som app på mobilen (2026-12-25): app-install.js länkar in manifest och ikon för
// just den här sidan och visar en installationsknapp. Egen fil, så att alla tre sidorna delar den.
(function () {
  try {
    if (window.elitrobbanAppInstall || !document.head) return;
    var s = document.createElement('script');
    s.src = 'https://caradvice.onrender.com/app-install.js';
    s.async = true;
    document.head.appendChild(s);
  } catch (e) { /* sidan fungerar lika bra utan */ }
})();
