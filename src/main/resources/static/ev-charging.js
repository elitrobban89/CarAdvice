/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
// EV Laddning — access guard & status bar
// Loaded as external script to bypass WordPress CSP restrictions
//
// WordPress setup:
//   1. Add this script as an external JS resource on the elbilsladdning page
//   2. Wrap ALL protected content in:  <div id="ev-content">...</div>
//      (Fallback: .entry-content used if #ev-content is missing)
//   3. Optionally place <div id="ev-sub-bar"></div> above the content to
//      control where the status bar appears (auto-injected if missing)

// Trasiga WP-emojibilder blir emoji-text igen (2026-10-06). WordPress byter varje emoji mot en
// <img class="emoji"> från s.w.org, men dess onerror läser twemoji.parentNode i stället för
// bildens — svarar inte s.w.org står ALLA ikoner som trasiga bilder. data-error sätts först så
// att WP:s MutationObserver låter texten vara. Samma lagning i alla skript som laddas på en
// WP-sida; flaggan kopplar den en gång per sida. Bakgrund: caLagaTrasigaEmoji i car-advice-main.js.
(function () {
  try {
    if (window.elitrobbanEmojiLagad) return;
    window.elitrobbanEmojiLagad = true;
    function laga(img) {
      if (!img.parentNode || !img.alt) return;
      img.setAttribute('data-error', 'load-failed');
      img.parentNode.replaceChild(document.createTextNode(img.alt), img);
    }
    document.addEventListener('error', function (e) {
      var t = e.target;
      if (t && t.tagName === 'IMG' && t.classList && t.classList.contains('emoji')) laga(t);
    }, true);
    document.querySelectorAll('img.emoji').forEach(function (img) {
      if (img.complete && img.naturalWidth === 0) laga(img);
    });
  } catch (_) { /* utan lagningen ser sidan ut som förut */ }
})();

var CA_API_BASE = 'https://caradvice.onrender.com';

function evOpenSubscribe() {
  // ?from= och inte referrern: en annan domän får bara "https://elitrobban.se/" som referrer,
  // så popupen och Stripes tack-sida visste inte att de skulle tillbaka till Elbilsladdning.
  window.open(CA_API_BASE + '/subscribe.html?from=elbilsladdning', '_blank', 'width=480,height=650,resizable=yes');
}

function evGetContentEl() {
  return document.getElementById('ev-content') ||
         document.querySelector('.ev-app') ||
         document.querySelector('.entry-content') ||
         document.querySelector('article .post-content') ||
         null;
}

// ── Styles ───────────────────────────────────────────────────────────────────

function evInjectStyles() {
  if (document.getElementById('ev-styles')) return;
  var s = document.createElement('style');
  s.id = 'ev-styles';
  // Samma runda 💳-knapp som bilrådgivningen (.ca-rundknapp i car-advice-main.js) — den breda
  // raden med "Demo – 30 av 30 frågor … Prenumerera – 29 kr/mån" är borta på båda sidorna.
  // Texten bor i knappens title, lägena i färgen: violett = demo, grön = prenumerant,
  // bärnsten = kvoten tar slut, röd puls = slut.
  s.textContent = [
    '#ev-sub-bar{display:flex;justify-content:center;margin:0 0 24px}',
    '#ev-sub-bar.ev-i-hero{margin:16px 0 0}',
    '.ev-rundknapp{position:relative;width:44px;height:44px;border-radius:50%;display:inline-flex;',
      'align-items:center;justify-content:center;font-size:1.15rem;line-height:1;padding:0;',
      'cursor:pointer;background:rgba(30,27,75,.88);border:1px solid rgba(167,139,250,.5);',
      'box-shadow:0 6px 20px -10px rgba(139,92,246,.85);',
      'transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}',
    '.ev-rundknapp:hover{transform:translateY(-2px) scale(1.07);',
      'border-color:rgba(167,139,250,.75);box-shadow:0 11px 28px -10px rgba(167,139,250,1)}',
    '.ev-rundknapp:focus-visible{outline:2px solid rgba(167,139,250,.85);outline-offset:3px}',
    '.ev-rundknapp.ev-rund-prenumerant{border-color:rgba(52,211,153,.8);background:rgba(6,78,59,.6);',
      'box-shadow:0 6px 22px -9px rgba(16,185,129,1)}',
    '.ev-rundknapp.ev-rund-prenumerant:hover{border-color:rgba(52,211,153,1);',
      'box-shadow:0 11px 28px -10px rgba(52,211,153,1)}',
    '.ev-rundknapp.ev-rund-larm{border-color:rgba(251,191,36,.8);',
      'box-shadow:0 6px 22px -9px rgba(251,191,36,.95)}',
    '.ev-rundknapp.ev-rund-slut{border-color:rgba(248,113,113,.9);background:rgba(69,10,10,.55)}',
    '.ev-rundknapp.ev-rund-slut::after{content:"";position:absolute;inset:-5px;border-radius:50%;',
      'pointer-events:none;box-shadow:0 0 20px 5px rgba(248,113,113,.75),0 0 40px 10px rgba(239,68,68,.35);',
      'animation:ev-rund-puls 1.9s ease-in-out infinite}',
    '@keyframes ev-rund-puls{0%,100%{opacity:.45;transform:scale(.94)}50%{opacity:1;transform:scale(1.06)}}',
    '@media(prefers-reduced-motion:reduce){.ev-rundknapp.ev-rund-slut::after{animation:none;opacity:.9}}',
    // ── Heron: samma grepp som bilrådgivningens #ca-hero (caPolishCss i car-advice-main.js) ──
    // Appen är mörk men heron låg direkt på sidans vita botten: den ljusa underrubriken syntes
    // knappt och ytan hade ingen färg alls. Nu en mörk panel med skiftande aurora och en
    // vandrande färgkant — elbilens blå/cyan/gröna familj, med husets lila och rosa i ringen
    // så de två apparna ser släkt ut.
    '@property --ev-rim-ang{syntax:"<angle>";initial-value:0deg;inherits:false}',
    '@keyframes ev-rim{to{--ev-rim-ang:360deg}}',
    '@keyframes ev-aurora{from{opacity:.62;transform:scale(1)}to{opacity:1;transform:scale(1.06) translate(1.5%,-1.5%)}}',
    '.ev-hero{isolation:isolate;overflow:hidden;border-radius:24px;padding:38px 20px 30px!important;margin:18px 0 20px;',
      'background:linear-gradient(135deg,#0b1030 0%,#172a6b 48%,#0c2438 100%);',
      'border:1px solid rgba(147,197,253,.26);',
      'box-shadow:0 24px 60px rgba(2,6,23,.32),0 0 90px rgba(59,130,246,.2),inset 0 1px 0 rgba(255,255,255,.09)}',
    '.ev-hero::before{top:0!important;left:0!important;width:100%!important;height:100%!important;',
      'transform:none!important;z-index:0;',
      'background:radial-gradient(ellipse at 72% 12%,rgba(59,130,246,.34) 0%,transparent 55%),',
        'radial-gradient(ellipse at 18% 22%,rgba(34,211,238,.2) 0%,transparent 52%),',
        'radial-gradient(ellipse at 12% 88%,rgba(52,211,153,.18) 0%,transparent 48%),',
        'radial-gradient(ellipse at 88% 92%,rgba(167,139,250,.2) 0%,transparent 50%),',
        'radial-gradient(ellipse at 52% 62%,rgba(244,114,182,.1) 0%,transparent 46%)!important;',
      'animation:ev-aurora 12s ease-in-out infinite alternate}',
    '.ev-hero::after{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;border-radius:inherit;padding:2px;',
      'background:conic-gradient(from var(--ev-rim-ang),#60a5fa,#22d3ee,#34d399,#a78bfa,#f472b6,#60a5fa);',
      '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);',
      'mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);',
      '-webkit-mask-composite:xor;mask-composite:exclude;',
      'opacity:.85;filter:saturate(140%);animation:ev-rim 9s linear infinite}',
    '.ev-hero>*{position:relative;z-index:1}',
    '.ev-hero h1{filter:drop-shadow(0 0 24px rgba(96,165,250,.35))}',
    '.ev-hero p{color:rgba(220,230,255,.74)!important}',
    // Pausas när heron rullat ur bild — ringen och auroran ska inte kosta något medan man
    // läser stationslistan längre ned (samma .ca-vilar-grepp som bilrådgivningen).
    '.ev-hero.ev-vilar,.ev-hero.ev-vilar::before,.ev-hero.ev-vilar::after{animation-play-state:paused!important}',
    '@media(max-width:520px){.ev-hero{padding:28px 14px 22px!important;border-radius:18px}}',
    '@media(prefers-reduced-motion:reduce){.ev-hero::before,.ev-hero::after{animation:none!important}}'
  ].join('');
  document.head.appendChild(s);
}

// ── Demokvoten ───────────────────────────────────────────────────────────────

/**
 * Frågor kvar denna timme, läst ur SAMMA localStorage-nyckel som chatten skriver till
 * (`ev_demo_times` i `ev-app.js`, se `evDemoTimes`/`evConsumeDemo` där).
 *
 * <p>Talen står med flit på två ställen och måste hållas lika: `EV_DEMO_MAX` i `ev-app.js`
 * bestämmer när chatten spärrar, det här bara vad baren visar. Skulle de glida isär lovar
 * baren en pott som spärren inte ger.
 *
 * <p>Baren visade tidigare en FAST text ("30 frågor i timmen gratis"), och stod därför stilla
 * medan chattens egen rad räknade ner — det såg ut som att frågorna inte drogs alls.
 *
 * Trasigt eller gammalt värde ger full pott: hellre lova för mycket i en text än att skrämma
 * med en nolla som spärren inte håller med om.
 */
var EV_FRAGOR_PER_TIMME = 30;
var EV_FRAGOR_FONSTER_MS = 3600000;

function evFragorKvar() {
  var grans = Date.now() - EV_FRAGOR_FONSTER_MS;
  var anvanda = 0;
  try {
    var raw = JSON.parse(localStorage.getItem('ev_demo_times') || '[]');
    if (Array.isArray(raw)) {
      anvanda = raw.filter(function(t) { return typeof t === 'number' && t >= grans; }).length;
    }
  } catch (e) { anvanda = 0; }
  return Math.max(0, EV_FRAGOR_PER_TIMME - anvanda);
}

/**
 * Räknar om barens text utan att röra inloggningsstatusen — anropas av `ev-app.js` varje gång
 * en fråga förbrukas. Statusen läses ur `ca_status`, samma källa som `evHasUnlimited()` där.
 */
function evRefreshQuotaBar() {
  var aktiv = localStorage.getItem('ca_status') === 'active' && !!localStorage.getItem('ca_token');
  evUpdateSubBar(aktiv, !aktiv && !!localStorage.getItem('ca_token'));
}

/**
 * WordPress-inloggade har fri tillgång — sajtägarens genväg för att testa utan att betala
 * (`document.body.logged-in`, samma villkor som `evHasUnlimited()` i ev-app.js och
 * `bcHasUnlimited()` i bensinkostnad.js).
 *
 * <p><b>Genvägen SYNS nu, och det är hela poängen.</b> Fram till 2026-08-22 kände bara chatten
 * till den: den slutade räkna, medan den här baren inte visste något om saken och fortsatte
 * visa "Demo – 30 av 30 frågor kvar". För den som är inloggad i sin egen WordPress ser det ut
 * som en trasig räknare — och det var precis vad som rapporterades. Att manuell provning kan
 * luras av just den här flaggan står redan som varning i README.
 */
function evArWordpressInloggad() {
  return document.body && document.body.classList.contains('logged-in');
}
window.evRefreshQuotaBar = evRefreshQuotaBar;

// ── Status bar ───────────────────────────────────────────────────────────────

function evInjectBarIfNeeded() {
  var bar = document.getElementById('ev-sub-bar');
  if (!bar) {
    var content = evGetContentEl();
    if (!content) return;
    bar = document.createElement('div');
    bar.id = 'ev-sub-bar';
    content.parentNode.insertBefore(bar, content);
  }
  // Knappen hör hemma UNDER appens underrubrik, som på bilrådgivningen (under heron text) —
  // WP-blockets egen plats ovanför appen lämnade den svävande mellan sidans text och ⚡-ikonen.
  // Flyttas härifrån så blocket inte behöver klistras om.
  var underrubrik = document.querySelector('.ev-hero > p');
  if (underrubrik && bar.previousElementSibling !== underrubrik) {
    underrubrik.parentNode.insertBefore(bar, underrubrik.nextSibling);
    bar.classList.add('ev-i-hero');
  }
  evVilaUtomBild();
}

/** Pausar heroens animationer när den inte syns. Kopplas en gång. */
function evVilaUtomBild() {
  var hero = document.querySelector('.ev-hero');
  if (!hero || hero.dataset.vilaKopplad || !('IntersectionObserver' in window)) return;
  hero.dataset.vilaKopplad = '1';
  new IntersectionObserver(function (poster) {
    poster.forEach(function (p) { hero.classList.toggle('ev-vilar', !p.isIntersecting); });
  }).observe(hero);
}

function evUpdateSubBar(isSubscriber, isLoggedIn) {
  evInjectBarIfNeeded();
  var bar = document.getElementById('ev-sub-bar');
  if (!bar) return;

  var knapp = document.getElementById('ev-rund-pren');
  if (!knapp) {
    bar.innerHTML = '';
    knapp = document.createElement('button');
    knapp.type = 'button';
    knapp.id = 'ev-rund-pren';
    knapp.className = 'ev-rundknapp';
    knapp.textContent = '💳';
    // Popup och inte en vanlig länk: subscribe.html skickar CA_LOGIN tillbaka till fönstret
    // som öppnade den, och det är det meddelandet som gör knappen grön utan omladdning.
    knapp.onclick = evOpenSubscribe;
    bar.appendChild(knapp);
  }

  var caEmail = localStorage.getItem('ca_email');
  var text;
  var kvar = null;
  // Prövas FÖRE prenumerationen: en WordPress-inloggad har fri tillgång oavsett konto, och
  // knappen måste säga det — annars lovar den en nedräkning som chatten inte gör.
  if (evArWordpressInloggad()) {
    text = '✓ Obegr\xe4nsat – inloggad i WordPress, kvoten g\xe4ller inte dig';
  } else if (isSubscriber) {
    text = '✓ Prenumerant – obegr\xe4nsad \xe5tkomst' + (caEmail ? ' (' + caEmail + ')' : '');
  } else {
    // Samma villkor som caUpdateSubBar: en sparad e-post räcker för "Inloggad".
    kvar = evFragorKvar();
    text = ((isLoggedIn || caEmail) ? 'Inloggad' : 'Demo') + ' – ' + kvar + ' av '
         + EV_FRAGOR_PER_TIMME + ' fr\xe5gor kvar denna timme \xb7 prenumerant: obegr\xe4nsat';
  }
  var gron = evArWordpressInloggad() || !!isSubscriber;
  knapp.title = text;
  knapp.setAttribute('aria-label', text);
  knapp.classList.toggle('ev-rund-prenumerant', gron);
  // Samma trösklar som bilrådgivningens rad: bärnsten när det börjar ta slut, röd när det är slut.
  knapp.classList.toggle('ev-rund-larm', kvar !== null && kvar > 0 && kvar <= 5);
  knapp.classList.toggle('ev-rund-slut', kvar === 0);
}

/** Cachat läge — samma som caInit använder, så en prenumerant är grön från första bildrutan. */
function evCachatLage() {
  var harToken = !!localStorage.getItem('ca_token');
  var aktiv = harToken && localStorage.getItem('ca_status') === 'active';
  evUpdateSubBar(aktiv, harToken && !aktiv);
}

function evLoggaUtLokalt() {
  localStorage.removeItem('ca_token');
  localStorage.removeItem('ca_email');
  localStorage.removeItem('ca_status');
  evUpdateSubBar(false, false);
}

// ── Content gating ───────────────────────────────────────────────────────────
//
// BETALVÄGGEN BORTTAGEN 2026-08-22. Fram till dess dolde evShowPaywall HELA appen för
// alla utan aktiv prenumeration — även den som bara ville titta — och rubriken sa "Logga
// in för att se innehållet". Det gick tvärtemot modellen: elbilsappen ska gå att använda
// utan konto, 30 frågor i timmen är gratis (se EV_DEMO_MAX i ev-app.js), och det är
// OBEGRÄNSAT som prenumerationen säljer.
//
// Erbjudandet finns kvar där det hör hemma: statusbaren ovanför innehållet och
// "Vad ingår?"-kortet i chatten. Ingen av dem döljer något.

function evRevealContent() {
  var content = evGetContentEl();
  if (content) { content.style.display = ''; content.style.visibility = ''; }
  // Kvar med flit: WP-sidan kan ha en gammal betalväggsruta kvar i DOM:en från en tidigare
  // sidladdning eller ett cachat skript, och den ska då tas bort — inte lämnas ovanför appen.
  var gammalPaywall = document.getElementById('ev-paywall');
  if (gammalPaywall && gammalPaywall.parentNode) gammalPaywall.parentNode.removeChild(gammalPaywall);
}

// ── WordPress-blockets egna texter ───────────────────────────────────────────

/**
 * Rättar promo-rutans text vid körning i stället för att vänta på att blocket klistras om.
 *
 * Rutan ("Demo — 3 gratis sökningar … logga in som prenumerant för obegränsad tillgång") är
 * STATISK HTML i WordPress, och sidan är en manuell kopia — källan ligger i
 * Bilresa/src/elbilsladdning-promo.html och en ändring där syns inte förrän någon klistrar in
 * blocket på nytt. Det här skriptet laddas däremot på samma sida och uppdateras vid deploy, så
 * det kan laga texten direkt. Samma grepp som caTrappanHtml använder på bilrådgivningssidan.
 *
 * Båda siffrorna var fel efter 2026-08-22: kalkylatorn ger 30 beräkningar i timmen utan konto,
 * och det är prenumerationen — inte inloggningen — som tar bort gränsen.
 *
 * Bara TEXTNODEN byts, aldrig innerHTML: brickan bär en inline-SVG som annars försvinner.
 */
function evFixPromoText() {
  var badge = document.querySelector('.elpromo-demo-badge');
  if (badge) {
    for (var i = badge.childNodes.length - 1; i >= 0; i--) {
      var n = badge.childNodes[i];
      // Skriv BARA över den gamla texten. Blocket är omklistrat 2026-08-22 och bär rätt text
      // redan; en villkorslös överskrivning hade tyst nollställt varje framtida redigering.
      if (n.nodeType === 3 && /gratis s\xf6kningar/i.test(n.nodeValue)) {
        n.nodeValue = ' Demo — 30 gratis ber\xe4kningar i timmen';
        break;
      }
    }
  }
  var body = document.querySelector('.elpromo-loggedout .elpromo-body');
  if (body && /3 s\xf6kningar|logga in som prenumerant/i.test(body.textContent)) {
    body.textContent = 'Prova kalkylatorn utan konto — 30 ber\xe4kningar i timmen \xe4r gratis. '
                     + 'Prenumerera f\xf6r obegr\xe4nsad tillg\xe5ng.';
  }
  var knapp = document.querySelector('.elpromo-loggedout .elpromo-btn-outline');
  // 49 kr: priset sänktes till 29 kr/mån 2026-12-14, och blocket bär det gamla tills det
  // klistras om (källan Bilresa/src/elbilsladdning-promo.html är redan rättad).
  if (knapp && (knapp.textContent.trim() === 'Logga in' || /49\s*kr/.test(knapp.textContent))) {
    knapp.textContent = 'Prenumerera – 29\xa0kr/m\xe5n';
  }
  var demoLank = document.querySelector('.elpromo-loggedout .elpromo-btn');
  if (demoLank && demoLank.textContent.trim() === 'Testa demo') {
    demoLank.textContent = 'R\xe4kna ut resekostnaden';
  }
}

// ── Auth check ───────────────────────────────────────────────────────────────

async function evCheckAuth() {
  evInjectStyles();
  // Cachat läge FÖRST, inte "Demo": en prenumerant såg annars Demo + köpknapp tills
  // /api/auth/me hunnit svara — och för alltid om svaret aldrig kom.
  evCachatLage();

  // Innehållet visas ALLTID och direkt. Ingen väntan på serversvar, ingen dold sida:
  // appen är gratis att använda, och det enda inloggningen avgör är vad statusbaren säger.
  // Tidigare doldes sidan medan /api/auth/me svarade — på en sovande Render-instans kunde
  // det ta över en minut, och besökaren såg en tom sida under tiden.
  evRevealContent();
  // Blockets egen kod visar/döljer .elpromo-loggedout först — texten rättas efteråt, och en
  // gång till på nästa tick ifall blocket hann rendera om efter sitt eget auth-svar.
  evFixPromoText();
  setTimeout(evFixPromoText, 1200);

  await evHamtaStatus();
}

// Frågar servern om kontots status och ritar om knappen. Körs vid sidladdning och när fliken
// blir synlig igen: efter Stripe-kassan kommer besökaren ofta tillbaka utan att popupen
// skickat CA_SUBSCRIBED (kopplingen till fönstret som öppnade den bryts på vägen via Stripe,
// och på mobilen är popupen en egen flik). Utan omkontrollen stod knappen kvar på "Inloggad"
// tills sidan laddades om.
async function evHamtaStatus() {
  var token = localStorage.getItem('ca_token');
  if (!token) return;

  try {
    var r = await fetch(CA_API_BASE + '/api/auth/me', {
      headers: { 'Authorization': 'Bearer ' + token }
    });

    // Bara 401 betyder "tokenet gäller inte". En 502/503 under omdeploy loggade förut ut
    // varje besökare som råkade ladda sidan just då.
    if (r.status === 401) { evLoggaUtLokalt(); return; }
    if (!r.ok) { evCachatLage(); return; }

    var data = await r.json();
    localStorage.setItem('ca_status', data.subscriptionStatus);
    evUpdateSubBar(data.subscriptionStatus === 'active', data.subscriptionStatus !== 'active');
  } catch(e) {
    // Serverfel eller kallstart: cachat värde får gälla, precis som bcHasUnlimited gör.
    // En prenumerant ska inte degraderas till demoläge för att Render startar om.
    evCachatLage();
  }
}

// ── Listen for login/subscribe events from popup ──────────────────────────────

window.addEventListener('message', function(ev) {
  if (!ev.data || !ev.data.type) return;
  // Meddelandet bär ett token som skrivs rakt in i localStorage — bara vårt eget API och
  // sidan själv får skicka det (samma kontroll som bilrådgivningen gör).
  if (ev.origin !== CA_API_BASE && ev.origin !== window.location.origin) return;
  if (ev.data.type === 'CA_LOGIN' || ev.data.type === 'CA_SUBSCRIBED') {
    if (ev.data.token) localStorage.setItem('ca_token', ev.data.token);
    if (ev.data.email) localStorage.setItem('ca_email', ev.data.email);
    if (ev.data.status) localStorage.setItem('ca_status', ev.data.status);
    evUpdateSubBar(ev.data.status === 'active', ev.data.status !== 'active');
  }
  if (ev.data.type === 'CA_LOGOUT') {
    localStorage.removeItem('ca_token');
    localStorage.removeItem('ca_email');
    localStorage.removeItem('ca_status');
    evUpdateSubBar(false, false);
  }
});

document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'visible' && localStorage.getItem('ca_status') !== 'active') evHamtaStatus();
});

// Inloggning i en annan flik (t.ex. bilrådgivningen) syns här direkt — samma lyssnare som där.
window.addEventListener('storage', function(ev) {
  if (ev.key === 'ca_status' || ev.key === 'ca_token') evCachatLage();
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', evCheckAuth);
} else {
  evCheckAuth();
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
