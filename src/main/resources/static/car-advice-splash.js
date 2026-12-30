/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
// BilRådgivning — uppstartssplash (AI-boot-sekvens, Groq-inspirerad)
// Extern fil (WordPress blockerar inline <script>). Lägger ett laddlager över #ca-hero:
// en pulserande AI-kärna + Groq-korall-accenter, en typewriter-bootrad, och statusrader
// som tickar igenom alla riktiga datakällor/scrapers innan lagret tonar bort.
//   • Bildata      — ev-database.org (elbilsspecar) + Bilweb (cargospecar) + ICE-förbrukning
//   • Elbilsdata   — ev-database.org (WLTP, batteri, laddeffekt)
//   • Säkerhet     — Euro NCAP + Folksam
//   • Expertdata   — Teknikens Värld, Vi Bilägare, car.info, Auto Motor & Sport m.fl.
//   • Marknadspris — Blocket (dagsaktuella priser)
//   • Smart sökning — Voyage AI (vektorsökning bland insikter och bilprofiler)
// models/variants/insights hämtas LIVE från /api/stats (klampas mot golvvärdena nedan så
// siffran aldrig undersäljer, och cachas för direkt "aktuellt värde" nästa besök).
// Visas första besöket per webbläsare (gäst som inloggad); tvinga fram med ?splash=1 eller
// window.caReplaySplash().
(function () {
  'use strict';

  var API = window.CA_API_URL ||
            (typeof CA_API_BASE !== 'undefined' ? CA_API_BASE : 'https://caradvice.onrender.com');
  var SEEN_KEY     = 'ca_splash_seen_v1';
  var MODELS_KEY   = 'ca_model_count';
  var VARIANTS_KEY = 'ca_variant_count';
  var INS_KEY      = 'ca_insight_count';

  // Golvvärden — siffran visas aldrig lägre än detta även innan /api/stats svarat.
  var CAR_MODELS   = 670;
  var CAR_VARIANTS = 2200;

  var GROQ_ROW      = 0; // språkmodellen (roboten som vaknar + live modellnamn)
  var PLATTFORM_ROW = 1; // Java- och PostgreSQL-version ur den körande tjänsten
  var MODELS_ROW    = 2; // bildatabasen (modeller + varianter)
  var INS_ROW       = 6; // expertdata (live insiktsantal)
  var EL_ROW        = 7; // elpriser (live kr/kWh)
  var FUEL_ROW      = 8; // bränslepriser (live kr/l)

  var FORCE = /[?&]splash=1/.test(location.search);

  // Raderna ÄR appens datakällor, en för en. Elpriser och bränslepriser ligger här därför att
  // de faktiskt går in i AI-prompten (ElectricityPriceService/FuelPriceService) — utan dem
  // räknade chatten driftkostnad på gissade priser. Siffrorna kommer live ur /api/stats när
  // de finns i serverns cache; annars står den beskrivande texten kvar.
  var ROWS = [
    { ic: '🤖', t: 'Groq AI',        s: 'V\xe4cker spr\xe5kmodellen…', kind: 'groq' },
    // Rubriken blir "Java 27 · PostgreSQL 17.x" när /api/system svarat — läst ur JVM:en och
    // databasanslutningen, så en uppgradering till Java 28 syns utan att någon rör raden.
    { ic: '☕🐘', dual: true, t: 'Java &amp; PostgreSQL', kind: 'plattform', an: 'puls' },
    { ic: '🚗', t: 'Bildatabas',     kind: 'models', an: 'kor' },
    { ic: '⚡',       t: 'Elbilsdata',     s: 'R\xe4ckvidd, batteri &amp; laddeffekt \xb7 ev-database.org', an: 'blixt' },
    { ic: '⛽',       t: 'F\xf6rbrukning', s: 'Verifierad l/mil &amp; kWh/mil', an: 'pump' },
    { ic: '🛡️', t: 'S\xe4kerhet', s: 'Euro NCAP &amp; Folksam krocktester', an: 'skold' },
    { ic: '📰', t: 'Expertdata',     kind: 'insights', an: 'blad' },
    { ic: '🔌', t: 'Elpriser',       kind: 'el', an: 'kontakt' },
    { ic: '💸', t: 'Br\xe4nslepriser', kind: 'fuel', an: 'sedel' },
    { ic: '🎬', t: 'Videotester',    s: 'YouTube-recensioner per modell', an: 'klappa' },
    { ic: '🔵', t: 'Marknadspriser', s: 'Dagsaktuella priser fr\xe5n Blocket', an: 'puls' },
    { ic: '🧭', t: 'Smart s\xf6kning', s: 'Voyage AI hittar insikter som liknar fr\xe5gan', an: 'kontakt' }
  ];

  // Live-datapunkter från /api/stats.live — tomma tills servern svarat.
  var live = { model: '', bensin95: 0, diesel: 0, elHemma: 0, elSnabb: 0 };
  var plattform = { java: '', springBoot: '', db: '' };

  function plattformTitel() {
    if (!plattform.java) return 'Java &amp; PostgreSQL';
    return 'Java ' + plattform.java.split('.')[0] + (plattform.db ? ' \xb7 ' + plattform.db : '');
  }
  function plattformText() {
    return (plattform.springBoot ? 'Spring Boot ' + plattform.springBoot + ' \xb7 ' : '') + 'bildatabasen ansluten';
  }

  function kr(n, dec) { return n.toLocaleString('sv-SE', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }

  function elText() {
    if (!live.elHemma) return 'Hemmaladdning &amp; snabbladdning \xb7 kr/kWh';
    var s = 'hemma ca <b>' + kr(live.elHemma, 2) + ' kr/kWh</b>';
    if (live.elSnabb > 0) s += ' \xb7 snabbladdning ca <b>' + kr(live.elSnabb, 2) + ' kr/kWh</b>';
    return s;
  }
  function fuelText() {
    if (!live.bensin95) return 'Dagsaktuella bensin- &amp; dieselpriser';
    var s = 'bensin 95 ca <b>' + kr(live.bensin95, 2) + ' kr/l</b>';
    if (live.diesel > 0) s += ' \xb7 diesel ca <b>' + kr(live.diesel, 2) + ' kr/l</b>';
    return s;
  }
  function groqText(klar) {
    // Modellnamnet är en riktig uppgift ur serverns konfiguration, inte en etikett: byts
    // GROQ_MODEL i miljön följer raden med av sig själv.
    if (live.model) return (klar ? 'ONLINE \xb7 ' : '') + '<b>' + live.model + '</b> p\xe5 Groq LPU';
    return klar ? 'Spr\xe5kmodellen ONLINE' : 'V\xe4cker spr\xe5kmodellen…';
  }

  var BOOT_PHRASES = ['ansluter till Groq AI', 'l\xe4ser in bildata &amp; k\xe4llor', 'rankar 2\xa0200+ varianter', 'kalibrerar rekommendationsmotorn'];
  var INS_SRC = 'Teknikens V\xe4rld, Vi Bil\xe4gare, car.info…';

  function fmt(n) { return n.toLocaleString('sv-SE'); }
  function readInt(key) { try { return parseInt(localStorage.getItem(key), 10) || 0; } catch (e) { return 0; } }
  function clampFloor(live, floorVal) { return Math.max(floorVal, Math.floor((live || 0) / 10) * 10); }

  // Bästa kända mål (cache→golv), uppdateras när /api/stats svarar
  var targets = {
    models:   clampFloor(readInt(MODELS_KEY), CAR_MODELS),
    variants: clampFloor(readInt(VARIANTS_KEY), CAR_VARIANTS)
  };
  var cachedInsights = readInt(INS_KEY);
  var liveInsights   = 0;
  var animated = {};

  function modelsText(e, tm, tv) {
    var plus = e >= 1 ? '+' : '';
    return '<b>' + fmt(Math.round(tm * e)) + plus + '</b> bilmodeller \xb7 ' +
           '<b>' + fmt(Math.round(tv * e)) + plus + '</b> varianter';
  }
  function insightsText(n) {
    return n > 0 ? '<b>' + fmt(n) + '</b> insikter \xb7 ' + INS_SRC : INS_SRC;
  }

  function injectStyles() {
    if (document.getElementById('ca-splash-style')) return;
    var css = document.createElement('style');
    css.id = 'ca-splash-style';
    css.textContent = [
      '.ca-splash{position:fixed;inset:0;z-index:99999;overflow:hidden;',
        'display:flex;flex-direction:column;align-items:center;justify-content:center;',
        'padding:30px 22px;text-align:center;',
        "font-family:'Segoe UI',system-ui,-apple-system,BlinkMacSystemFont,Roboto,sans-serif;",
        'background:linear-gradient(135deg,#0f0c29,#241a45,#0f0c29);',
        'opacity:1;transition:opacity .5s ease;}',
      '.ca-splash.ca-sp-out{opacity:0;}',
      '.ca-splash::before{content:"";position:absolute;inset:0;pointer-events:none;',
        'background:radial-gradient(ellipse at 70% 10%,rgba(245,80,54,.14) 0%,transparent 50%),',
        'radial-gradient(ellipse at 18% 90%,rgba(124,58,237,.16) 0%,transparent 48%);',
        'animation:ca-sp-aurora 7s ease-in-out infinite alternate;}',
      '.ca-sp-inner{position:relative;z-index:1;width:100%;max-width:384px;',
        'display:flex;flex-direction:column;align-items:center;}',
      // AI-kärna
      '.ca-sp-core{position:relative;width:92px;height:92px;margin-bottom:16px;',
        'display:flex;align-items:center;justify-content:center;animation:ca-sp-rise .5s ease both;}',
      '.ca-sp-ring{position:absolute;inset:0;border-radius:50%;',
        'background:conic-gradient(from 0deg,rgba(245,80,54,0),#f55036 20%,#a855f7 55%,#7c3aed 75%,rgba(124,58,237,0));',
        '-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 2px));',
        'mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 2px));',
        'animation:ca-sp-rot 1.5s linear infinite;}',
      '.ca-sp-pulse{position:absolute;inset:6px;border-radius:50%;border:1.5px solid rgba(245,80,54,.45);',
        'animation:ca-sp-pulse 2.1s ease-out infinite;}',
      '.ca-sp-pulse.p2{animation-delay:1.05s;border-color:rgba(167,139,250,.4);}',
      '.ca-sp-node{position:relative;width:60px;height:60px;border-radius:19px;',
        'background:linear-gradient(145deg,#241a4d,#3b2a72);border:1px solid rgba(167,139,250,.3);',
        'display:flex;align-items:center;justify-content:center;',
        'box-shadow:0 6px 24px rgba(109,40,217,.5),0 0 22px rgba(245,80,54,.28);}',
      '.ca-sp-bolt{position:absolute;top:-5px;right:-5px;width:23px;height:23px;border-radius:50%;',
        'background:#1c1030;border:1px solid rgba(245,80,54,.55);display:flex;align-items:center;justify-content:center;',
        'box-shadow:0 0 12px rgba(245,80,54,.6);animation:ca-sp-boltpulse 1.5s ease-in-out infinite;}',
      '.ca-sp-bolt svg{width:11px;height:11px;fill:#f87060;}',
      // Titel + chip
      '.ca-sp-title{font-size:1.35rem;font-weight:800;letter-spacing:-.4px;margin:0 0 8px;',
        'background:linear-gradient(120deg,#fff 38%,rgba(167,139,250,.92) 100%);',
        '-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;',
        'animation:ca-sp-rise .5s ease .05s both;}',
      '.ca-sp-chip{display:inline-flex;align-items:center;gap:5px;margin:0 0 14px;padding:3px 11px;',
        'border-radius:20px;background:rgba(245,80,54,.1);border:1px solid rgba(245,80,54,.4);',
        'font-size:.6rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#f9a58f;',
        'animation:ca-sp-rise .5s ease .08s both;}',
      '.ca-sp-chip svg{width:11px;height:11px;fill:#f87060;}',
      // Typewriter-bootrad
      '.ca-sp-boot{font-family:ui-monospace,SFMono-Regular,"Cascadia Code",Consolas,monospace;',
        'font-size:.74rem;color:rgba(233,213,255,.82);margin:0 0 20px;min-height:1.2em;',
        'letter-spacing:.2px;animation:ca-sp-rise .5s ease .1s both;}',
      '.ca-sp-boot .pr{color:#f87060;font-weight:700;margin-right:5px;}',
      '.ca-sp-cur{display:inline-block;width:7px;height:.95em;background:#f87060;margin-left:3px;',
        'vertical-align:-1px;animation:ca-sp-blink 1s steps(1) infinite;}',
      // Rader
      '.ca-sp-rows{width:100%;display:flex;flex-direction:column;gap:8px;}',
      '.ca-sp-row{display:flex;align-items:center;gap:11px;text-align:left;padding:9px 13px;border-radius:12px;',
        'background:rgba(255,255,255,.045);border:1px solid rgba(139,92,246,.16);',
        'opacity:0;transform:translateY(8px);transition:opacity .35s ease,transform .35s ease,border-color .3s,background .3s;}',
      '.ca-sp-row.show{opacity:1;transform:translateY(0);}',
      '.ca-sp-row.done{border-color:rgba(52,211,153,.3);background:rgba(52,211,153,.06);}',
      // Plattformsraden bär två ikoner: kaffekoppen för Java och elefanten för PostgreSQL.
      '.ca-sp-ic.ca-sp-dual{width:auto;min-width:22px;letter-spacing:-3px;}',
      '.ca-sp-ic{font-size:1.05rem;flex-shrink:0;width:22px;text-align:center;display:inline-block;}',
      // Alla ikoner rör sig, inte bara roboten: en lugn andning medan raden laddar, och en
      // egen signaturrörelse när den tänds — bilen gungar, blixten flimrar, klappan smäller.
      // Två saker styr utförandet. Glöden ligger i drop-shadow och INTE i text-shadow som
      // robotens: på WP-sidan byter wp-emoji ut emojin mot en <img>, och text-shadow biter
      // inte på en bild (se feedback-wp-emoji-img-textcontent) — drop-shadow på spannet gör
      // det. Och bara transform/opacity animeras, så de tio ikonerna kostar inget att rita.
      // --ikd förskjuter varje rad, annars andas de tio i takt som en maskin.
      '.ca-sp-ic:not(.ca-sp-bot){filter:grayscale(.8) brightness(.85);opacity:.78;',
        'transition:filter .5s ease,opacity .5s ease;',
        'animation:ca-ic-vilar 3s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes ca-ic-vilar{0%,100%{transform:translateY(0) scale(.96);}',
        '50%{transform:translateY(-1.5px) scale(1);}}',
      '.ca-sp-row.done .ca-sp-ic:not(.ca-sp-bot){filter:drop-shadow(0 0 6px rgba(167,139,250,.5));opacity:1;}',
      // Bilen gungar på fjädringen.
      '.ca-sp-row.done .ca-sp-ic.ca-ic-kor{filter:drop-shadow(0 0 7px rgba(167,139,250,.65));animation:ca-ic-kor 2.4s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes ca-ic-kor{0%,100%{transform:translateX(-2.5px) rotate(-2.5deg);}',
        '50%{transform:translateX(2.5px) rotate(2.5deg);}}',
      // Blixten flimrar till som en urladdning och är stilla däremellan.
      '.ca-sp-row.done .ca-sp-ic.ca-ic-blixt{filter:drop-shadow(0 0 7px rgba(250,204,21,.75));animation:ca-ic-blixt 2.6s ease-in-out var(--ikd,0s) infinite;}',
      // steps(1,end) stod här först och det var fel: den interpolerar inte alls mellan
      // keyframes, så ikonen hoppade och stod stilla resten av varvet. Nu ligger en
      // bärvåg under (den syns hela tiden) och urladdningen som en smäll ovanpå.
      '@keyframes ca-ic-blixt{0%{transform:scale(1) rotate(-3deg);opacity:1;}',
        '26%{transform:scale(1.07) rotate(3deg);opacity:.92;}',
        '50%{transform:scale(1) rotate(-2deg);opacity:1;}',
        '55%{transform:scale(1.32) rotate(0);opacity:.4;}',
        '59%{transform:scale(1.1) rotate(0);opacity:1;}',
        '63%{transform:scale(1.36) rotate(0);opacity:.5;}',
        '70%{transform:scale(1.02) rotate(2deg);opacity:1;}',
        '100%{transform:scale(1) rotate(-3deg);opacity:1;}}',
      // Pumpen pulsar som ett munstycke som matar.
      '.ca-sp-row.done .ca-sp-ic.ca-ic-pump{filter:drop-shadow(0 0 7px rgba(248,113,113,.65));animation:ca-ic-pump 1.9s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes ca-ic-pump{0%,100%{transform:scale(1) rotate(0);}45%{transform:scale(1.14) rotate(-4deg);}}',
      // Skölden vaggar som om den parerade ett slag.
      '.ca-sp-row.done .ca-sp-ic.ca-ic-skold{filter:drop-shadow(0 0 7px rgba(96,165,250,.7));animation:ca-ic-skold 3.2s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes ca-ic-skold{0%,100%{transform:rotate(0) scale(1);}40%{transform:rotate(-9deg) scale(1.08);}',
        '70%{transform:rotate(7deg) scale(1.04);}}',
      // Tidningen bläddras — perspektivet ligger i transformen, inte på föräldern.
      '.ca-sp-row.done .ca-sp-ic.ca-ic-blad{filter:drop-shadow(0 0 7px rgba(226,232,240,.55));animation:ca-ic-blad 3s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes ca-ic-blad{0%,100%{transform:perspective(60px) rotateY(0);}',
        '50%{transform:perspective(60px) rotateY(34deg);}}',
      // Kontakten söker sig in i uttaget.
      '.ca-sp-row.done .ca-sp-ic.ca-ic-kontakt{filter:drop-shadow(0 0 7px rgba(52,211,153,.65));animation:ca-ic-kontakt 2.2s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes ca-ic-kontakt{0%,100%{transform:translateX(0) rotate(0);}',
        '25%{transform:translateX(3px) rotate(6deg);}55%{transform:translateX(-2px) rotate(-5deg);}}',
      // Sedeln fladdrar iväg.
      '.ca-sp-row.done .ca-sp-ic.ca-ic-sedel{filter:drop-shadow(0 0 7px rgba(134,239,172,.65));animation:ca-ic-sedel 2.8s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes ca-ic-sedel{0%,100%{transform:translateY(1px) rotate(-5deg);}',
        '50%{transform:translateY(-3px) rotate(6deg);}}',
      // Filmklappan smäller igen kring sitt eget gångjärn — och vaggar mellan smällarna.
      // Utan vaggningen stod den still 74 % av varvet: smällen syntes, resten var en
      // stillbild, och just den sortens rörelse läser som en frusen ikon bredvid nio som
      // lever. Samma fel som steps(1,end) gav blixten, en våning ned.
      '.ca-sp-row.done .ca-sp-ic.ca-ic-klappa{filter:drop-shadow(0 0 7px rgba(148,163,184,.6));transform-origin:20% 80%;',
        'animation:ca-ic-klappa 2.4s ease-out var(--ikd,0s) infinite;}',
      '@keyframes ca-ic-klappa{0%{transform:rotate(0);}8%{transform:rotate(-16deg);}',
        '18%{transform:rotate(2deg);}26%{transform:rotate(0);}',
        '52%{transform:rotate(-3.5deg) translateY(-1px);}78%{transform:rotate(3.5deg) translateY(0);}',
        '100%{transform:rotate(0);}}',
      // Marknadspriset pulsar som en radarpunkt.
      '.ca-sp-row.done .ca-sp-ic.ca-ic-puls{filter:drop-shadow(0 0 7px rgba(56,189,248,.7));animation:ca-ic-puls 2s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes ca-ic-puls{0%,100%{transform:scale(.94);opacity:.85;}50%{transform:scale(1.18);opacity:1;}}',
      // Roboten på Groq-raden: sover, vaknar och stannar vaken. Glöden ligger i text-shadow
      // och inte i ett ::after — ett absolut pseudoelement ovanpå en emoji tvättar ur den
      // (samma fälla som glasglöden på elbilskorten).
      '.ca-sp-bot{display:inline-block;filter:grayscale(1) brightness(.65);opacity:.75;',
        'transition:filter .5s ease,opacity .5s ease;animation:ca-bot-sover 2.6s ease-in-out infinite;}',
      '@keyframes ca-bot-sover{0%,100%{transform:translateY(0) scale(1);}50%{transform:translateY(-1px) scale(.97);}}',
      // Uppvakningen: skakar till, far upp, snurrar ett varv och tänds i färg.
      '.ca-sp-row.done .ca-sp-bot{filter:none;opacity:1;',
        'text-shadow:0 0 10px rgba(245,80,54,.85),0 0 20px rgba(167,139,250,.6);',
        'animation:ca-bot-vaknar 1.15s cubic-bezier(.22,1,.36,1);}',
      '@keyframes ca-bot-vaknar{',
        '0%{transform:translateY(0) rotate(0) scale(1);}',
        '12%{transform:translateX(-2px) rotate(-9deg);}',
        '24%{transform:translateX(2px) rotate(9deg);}',
        '36%{transform:translateX(-2px) rotate(-6deg);}',
        '55%{transform:translateY(-7px) rotate(360deg) scale(1.35);}',
        '75%{transform:translateY(2px) rotate(360deg) scale(.95);}',
        '100%{transform:none;}}',
      // Efter uppvakningen: en lugn andning i glöden, så raden fortsätter leva.
      '.ca-sp-row.done .ca-sp-bot.ca-bot-vaken{animation:ca-bot-andas 2.4s ease-in-out infinite;}',
      '@keyframes ca-bot-andas{',
        '0%,100%{text-shadow:0 0 8px rgba(245,80,54,.6),0 0 16px rgba(167,139,250,.4);transform:translateY(0);}',
        '50%{text-shadow:0 0 14px rgba(245,80,54,.95),0 0 26px rgba(167,139,250,.7);transform:translateY(-2px);}}',
      '.ca-sp-tx{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.25;}',
      '.ca-sp-tx b{font-size:.83rem;font-weight:700;color:#f1e9ff;}',
      '.ca-sp-tx i{font-size:.69rem;font-style:normal;color:rgba(233,213,255,.62);',
        'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.ca-sp-tx i b{color:#c4b5fd;font-weight:800;font-style:normal;}',
      '.ca-sp-st{flex-shrink:0;width:20px;height:20px;display:flex;align-items:center;justify-content:center;}',
      '.ca-sp-spin{width:14px;height:14px;border-radius:50%;',
        'border:2px solid rgba(245,80,54,.2);border-top-color:#f87060;animation:ca-sp-spin .6s linear infinite;}',
      '.ca-sp-check{width:19px;height:19px;border-radius:50%;background:rgba(52,211,153,.18);',
        'border:1px solid rgba(52,211,153,.55);color:#34d399;font-size:11px;font-weight:900;',
        'display:flex;align-items:center;justify-content:center;animation:ca-sp-pop .3s ease;}',
      // Progress (Groq korall → lila)
      // Render-brickan under stapeln — loggans pil lyfter om och om igen, som en deploy.
      '.ca-sp-fot{display:flex;justify-content:center;margin-top:10px;}',
      '.ca-sp-render{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:2px 9px 2px 3px;border-radius:20px;',
        'background:rgba(139,92,246,.13);border:1px solid rgba(167,139,250,.35);font-size:.6rem;color:rgba(221,214,254,.9);white-space:nowrap;overflow:hidden;}',
      '.ca-sp-render b{color:#fff;font-weight:700;}',
      '.ca-sp-render i{font-style:normal;font-family:ui-monospace,Consolas,monospace;color:#c4b5fd;overflow:hidden;text-overflow:ellipsis;}',
      '.rd-logo{display:block;flex-shrink:0;border-radius:5px;box-shadow:0 0 10px rgba(139,92,246,.55);}',
      '.rd-pil{animation:rd-lyft 1.6s cubic-bezier(.4,0,.2,1) infinite;}',
      '@keyframes rd-lyft{0%{transform:translateY(2px);opacity:.3;}45%{transform:translateY(-1px);opacity:1;}100%{transform:translateY(-3px);opacity:0;}}',
      '.ca-sp-bar{width:100%;height:3px;border-radius:3px;margin-top:18px;overflow:hidden;background:rgba(255,255,255,.1);}',
      '.ca-sp-fill{height:100%;width:0;border-radius:3px;',
        'background:linear-gradient(90deg,#f55036,#a855f7,#7c3aed);transition:width .55s ease;',
        'box-shadow:0 0 10px rgba(245,80,54,.5);}',
      // "Boot complete"-flärt
      '.ca-splash.ca-sp-ready .ca-sp-node{box-shadow:0 6px 30px rgba(109,40,217,.75),0 0 36px rgba(245,80,54,.6);animation:ca-sp-charge .6s ease;}',
      '.ca-splash.ca-sp-ready .ca-sp-ring{animation-duration:.5s;}',
      '.ca-splash.ca-sp-ready .ca-sp-boot{color:#6ee7b7;}',
      '.ca-splash.ca-sp-ready .ca-sp-boot .pr{color:#34d399;}',
      '.ca-splash.ca-sp-ready .ca-sp-fill{background:linear-gradient(90deg,#34d399,#a855f7,#7c3aed);box-shadow:0 0 16px rgba(52,211,153,.6);}',
      // Skip
      '.ca-splash-skip{position:absolute;top:12px;right:14px;z-index:2;background:rgba(255,255,255,.07);',
        'border:1px solid rgba(255,255,255,.14);color:rgba(255,255,255,.6);font-size:.68rem;font-weight:600;',
        'padding:4px 11px;border-radius:20px;cursor:pointer;transition:all .15s;',
        "font-family:inherit;letter-spacing:.02em;}",
      '.ca-splash-skip:hover{background:rgba(255,255,255,.15);color:#fff;}',
      // Keyframes
      '@keyframes ca-sp-spin{to{transform:rotate(360deg);}}',
      '@keyframes ca-sp-rot{to{transform:rotate(360deg);}}',
      '@keyframes ca-sp-rise{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:translateY(0);}}',
      '@keyframes ca-sp-pulse{0%{transform:scale(.72);opacity:.65;}100%{transform:scale(1.35);opacity:0;}}',
      '@keyframes ca-sp-boltpulse{0%,100%{box-shadow:0 0 10px rgba(245,80,54,.45);}50%{box-shadow:0 0 18px rgba(245,80,54,.85);}}',
      '@keyframes ca-sp-charge{0%{transform:scale(1);}45%{transform:scale(1.15);}100%{transform:scale(1);}}',
      '@keyframes ca-sp-aurora{0%{opacity:.7;}100%{opacity:1;}}',
      '@keyframes ca-sp-blink{0%,100%{opacity:1;}50%{opacity:0;}}',
      '@keyframes ca-sp-pop{0%{transform:scale(.4);opacity:0;}60%{transform:scale(1.15);}100%{transform:scale(1);opacity:1;}}',
      // Mobil: förankra innehållet i toppen (hero:n är hög pga formuläret → centrering hamnar
      // under fold), och kompaktare kärna/rader så allt syns i en skärmhöjd.
      '@media (max-width:520px){',
        '.ca-splash{justify-content:flex-start;padding:38px 13px 20px;}',
        '.ca-sp-title{font-size:1.2rem;}',
        '.ca-sp-core{width:74px;height:74px;margin-bottom:11px;}',
        '.ca-sp-node{width:52px;height:52px;border-radius:16px;}',
        '.ca-sp-chip{margin-bottom:11px;}',
        // Tio rader i stället för sju: utan den här åtstramningen hamnade laddstapeln under
        // fold på en 780 px hög telefon (uppmätt i skärmbild, inte gissat).
        '.ca-sp-boot{margin-bottom:12px;font-size:.72rem;}',
        '.ca-sp-rows{gap:6px;}',
        '.ca-sp-row{padding:7px 12px;gap:10px;}',
        '.ca-sp-tx b{font-size:.8rem;}.ca-sp-tx i{font-size:.67rem;}',
        '.ca-sp-bar{margin-top:14px;}',
      '}',
      '@media (prefers-reduced-motion:reduce){',
        '.ca-splash *{animation:none!important;transition:none!important;}}'
    ].join('');
    document.head.appendChild(css);
  }

  var CAR_SVG =
    '<svg viewBox="0 0 52 40" width="34" height="26" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="4" y="18" width="44" height="14" rx="5" fill="rgba(255,255,255,0.15)" stroke="rgba(255,255,255,0.35)" stroke-width="1.2"/>' +
      '<path d="M14 18 Q18 8 22 7 L30 7 Q34 8 38 18Z" fill="rgba(255,255,255,0.2)" stroke="rgba(255,255,255,0.35)" stroke-width="1.2"/>' +
      '<path d="M16 18 Q19 10 22 9 L29 9 Q32 10 35 18Z" fill="rgba(196,181,253,0.25)"/>' +
      '<circle cx="14" cy="33" r="5.5" fill="#1e1b4b" stroke="rgba(167,139,250,0.6)" stroke-width="1.5"/>' +
      '<circle cx="14" cy="33" r="2.5" fill="rgba(167,139,250,0.5)"/>' +
      '<circle cx="38" cy="33" r="5.5" fill="#1e1b4b" stroke="rgba(167,139,250,0.6)" stroke-width="1.5"/>' +
      '<circle cx="38" cy="33" r="2.5" fill="rgba(167,139,250,0.5)"/>' +
      '<rect x="44" y="21" width="4" height="3" rx="1.5" fill="#fef08a"/>' +
    '</svg>';

  var GROQ_SVG =
    '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z"/></svg>';

  function subFor(row) {
    if (row.kind === 'models')   return 'L\xe4ser bildatabasen…';
    if (row.kind === 'insights') return insightsText(cachedInsights);
    if (row.kind === 'el')       return elText();
    if (row.kind === 'fuel')     return fuelText();
    if (row.kind === 'groq')     return groqText(false);
    if (row.kind === 'plattform') return plattformText();
    return row.s;
  }

  // Render-loggan: moln med en pil som lyfter — koden som åker från GitHub upp i drift.
  // Samma märke i alla projektens splashar.
  function renderLogo(id) {
    return '<svg class="rd-logo" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#4f46e5"/></linearGradient></defs>' +
      '<rect width="24" height="24" rx="6" fill="url(#' + id + ')"/>' +
      '<path d="M7.6 17h8.8a3.1 3.1 0 0 0 .5-6.15A4.6 4.6 0 0 0 8.1 9.7 3.6 3.6 0 0 0 7.6 17Z" fill="rgba(255,255,255,.22)" stroke="#fff" stroke-width="1.2"/>' +
      '<path class="rd-pil" d="M12 15.4v-4.6m0 0-2 2m2-2 2 2" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
    '</svg>';
  }
  // "main · 9a9e5d0" när /api/system svarat från Render; innan dess vägen koden tar.
  function deployText(d) {
    return d && d.deployCommit ? (d.deployBranch ? d.deployBranch + ' · ' : '') + d.deployCommit : 'GitHub → main';
  }

  function rowsHtml() {
    return ROWS.map(function (r, i) {
      return '<div class="ca-sp-row" data-i="' + i + '">' +
        '<span class="ca-sp-ic' + (r.dual ? ' ca-sp-dual' : '') + (r.kind === 'groq' ? ' ca-sp-bot' : '') +
          (r.an ? ' ca-ic-' + r.an : '') + '" style="--ikd:' + (i * 0.13).toFixed(2) + 's">' + r.ic + '</span>' +
        '<span class="ca-sp-tx"><b class="ca-sp-t">' + (r.kind === 'plattform' ? plattformTitel() : r.t) + '</b>' +
          '<i class="ca-sp-suba">' + subFor(r) + '</i></span>' +
        '<span class="ca-sp-st"><span class="ca-sp-spin"></span></span>' +
      '</div>';
    }).join('');
  }

  function template() {
    return '' +
      '<button class="ca-splash-skip" type="button" aria-label="Hoppa \xf6ver">Hoppa \xf6ver ✕</button>' +
      '<div class="ca-sp-inner">' +
        '<div class="ca-sp-core">' +
          '<span class="ca-sp-ring"></span>' +
          '<span class="ca-sp-pulse"></span><span class="ca-sp-pulse p2"></span>' +
          '<span class="ca-sp-node">' + CAR_SVG + '<span class="ca-sp-bolt">' + GROQ_SVG + '</span></span>' +
        '</div>' +
        '<h3 class="ca-sp-title">AI Bilr\xe5dgivning</h3>' +
        '<span class="ca-sp-chip">' + GROQ_SVG + ' Powered by Groq AI</span>' +
        '<p class="ca-sp-boot"><span class="pr">▸</span><span class="ca-sp-boot-tx"></span><span class="ca-sp-cur"></span></p>' +
        '<div class="ca-sp-rows">' + rowsHtml() + '</div>' +
        '<div class="ca-sp-bar"><div class="ca-sp-fill"></div></div>' +
        '<div class="ca-sp-fot"><span class="ca-sp-render">' + renderLogo('caSpRd') + '<span>Autodeploy via <b>Render</b></span><i class="ca-sp-deploy">' + deployText(null) + '</i></span></div>' +
      '</div>';
  }

  function suba(i) { return document.querySelector('.ca-sp-row[data-i="' + i + '"] .ca-sp-suba'); }

  function animate(el, dur, render) {
    var start = performance.now();
    (function step(now) {
      var p = Math.min(1, (now - start) / dur);
      el.innerHTML = render(1 - Math.pow(1 - p, 3));
      if (p < 1) requestAnimationFrame(step);
    })(performance.now());
  }

  function animateModels() {
    if (animated.models) return;
    var el = suba(MODELS_ROW);
    if (!el) return;
    animated.models = true;
    var tm = targets.models, tv = targets.variants;
    animate(el, 1500, function (e) { return modelsText(e, tm, tv); });
  }
  function refreshModels() {
    if (!animated.models) return; // animeras strax med färska mål
    var el = suba(MODELS_ROW);
    if (el) el.innerHTML = modelsText(1, targets.models, targets.variants);
  }

  function animateInsights() {
    var n = liveInsights || cachedInsights || 0;
    var el = suba(INS_ROW);
    if (!el || !n) return;
    if (animated.insights) { el.innerHTML = insightsText(n); return; }
    animated.insights = true;
    var from = cachedInsights || 0;
    animate(el, 1200, function (e) { return insightsText(Math.round(from + (n - from) * e)); });
  }

  /** Skriver om en rads undertext på plats — används när live-datan kommer efter att raden ritats. */
  function sattSub(i, html) {
    var el = suba(i);
    if (el) el.innerHTML = html;
  }

  function refreshLive() {
    sattSub(EL_ROW, elText());
    sattSub(FUEL_ROW, fuelText());
    var groqRad = document.querySelector('.ca-sp-row[data-i="' + GROQ_ROW + '"]');
    sattSub(GROQ_ROW, groqText(!!(groqRad && groqRad.classList.contains('done'))));
  }

  function fetchStats() {
    // Plattformen: Java-, Spring Boot- och PostgreSQL-versionen ur den körande tjänsten.
    fetch(API + '/api/system', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.java) return;
        plattform.java = String(d.java);
        plattform.springBoot = d.springBoot ? String(d.springBoot) : '';
        plattform.db = d.db ? String(d.db) : '';
        var dep = document.querySelector('.ca-sp-deploy'); if (dep) dep.textContent = deployText(d);
        var el = document.querySelector('.ca-sp-row[data-i="' + PLATTFORM_ROW + '"] .ca-sp-t');
        if (el) el.innerHTML = plattformTitel();
        sattSub(PLATTFORM_ROW, plattformText());
      })
      .catch(function () {});

    fetch(API + '/api/stats')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        if (d.live) {
          // Servern skickar 0 för ett pris den ännu inte hunnit hämta — då står den
          // beskrivande texten kvar, hellre än en nolla som ser ut som ett mätvärde.
          if (d.live.model)      live.model    = String(d.live.model);
          if (d.live.bensin95 > 0) live.bensin95 = d.live.bensin95;
          if (d.live.diesel > 0)   live.diesel   = d.live.diesel;
          if (d.live.elHemma > 0)  live.elHemma  = d.live.elHemma;
          if (d.live.elSnabb > 0)  live.elSnabb  = d.live.elSnabb;
          refreshLive();
        }
        if (d.models > 0)   { targets.models   = clampFloor(d.models, CAR_MODELS);     try { localStorage.setItem(MODELS_KEY, String(d.models)); } catch (e) {} }
        if (d.variants > 0) { targets.variants = clampFloor(d.variants, CAR_VARIANTS); try { localStorage.setItem(VARIANTS_KEY, String(d.variants)); } catch (e) {} }
        refreshModels();
        if (d.insights > 0) { liveInsights = d.insights; try { localStorage.setItem(INS_KEY, String(d.insights)); } catch (e) {} animateInsights(); }
      })
      .catch(function () {});
  }

  // Typewriter-bootrad — cyklar BOOT_PHRASES tills finish() stoppar den
  function startBoot(el) {
    var pi = 0, ci = 0, mode = 'type';
    var stopped = false;
    function set(txt) { el.innerHTML = txt; }
    function tick() {
      if (stopped) return;
      var phrase = BOOT_PHRASES[pi];
      if (mode === 'type') {
        ci++; set(phrase.slice(0, ci));
        if (ci >= phrase.length) { mode = 'hold'; ci = 0; setTimeout(tick, 900); return; }
        setTimeout(tick, 40);
      } else if (mode === 'hold') {
        mode = 'erase'; ci = phrase.length; setTimeout(tick, 30);
      } else {
        ci -= 2; if (ci < 0) ci = 0; set(phrase.slice(0, ci));
        if (ci <= 0) { pi = (pi + 1) % BOOT_PHRASES.length; mode = 'type'; }
        setTimeout(tick, 22);
      }
    }
    tick();
    return { stop: function (finalTxt) { stopped = true; set(finalTxt); } };
  }

  function markSeen() { try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {} }

  // Kortet ska rymmas i den SYNLIGA höjden. Tio rader + stapel + bricka är ~880 px, och en
  // telefon med adress- och verktygsfält visar 650–700 — uppmätt 2026-09-29: på 390×664 klipptes
  // splashen efter "Bränslepriser". Media-queryn nedan stramar åt, men raderna blir fler med
  // tiden och ingen fast åtstramning räcker för alla telefoner. Därför skalas kortet ned till
  // exakt det som ryms, mätt på riktigt. Egenskapen scale och inte transform: korten har
  // inflygningsanimationer på transform, och en animation vinner över en inline-transform.
  // Skalning ändrar inte layoutmåttet, så observatören triggas inte av sin egen skalning.
  // Golvet .55 håller texten läsbar; under det hellre klipp.
  // Samma funktion finns i ev-splash.js, vader-splash.js och Bankomatens splash.js.
  function passaHojd(lager, kort) {
    if (!lager || !kort) return;
    function passa() {
      if (!lager.isConnected) { window.removeEventListener('resize', passa); return; }
      var cs = getComputedStyle(lager);
      var ledig = lager.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      var hojd = kort.offsetHeight;
      if (!ledig || !hojd || hojd <= ledig) { kort.style.scale = ''; lager.style.overflowY = ''; return; }
      // Var kortet LIGGER avgör varifrån det skalas, inte vad CSS:en säger: ett centrerat
      // kort som flödar över sticker ut lika mycket uppåt (offsetTop under paddingen) och
      // skalas runt mitten, medan ett toppförankrat — mobilens flex-start, eller Bankomatens
      // margin:auto som faller till 0 vid överflöd — skalas från överkanten.
      var iToppen = kort.offsetTop >= parseFloat(cs.paddingTop) - 1;
      var s = Math.max(0.55, ledig / hojd);
      kort.style.transformOrigin = iToppen ? '50% 0' : '50% 50%';
      kort.style.scale = s.toFixed(4);
      // Ryms kortet nu släcks rullningslisten, som annars följer det oskalade layoutmåttet.
      lager.style.overflowY = s > 0.55 ? 'hidden' : '';
    }
    passa();
    window.addEventListener('resize', passa);
    if (window.ResizeObserver) new ResizeObserver(passa).observe(kort);
  }

  function run() {
    var hero = document.getElementById('ca-hero');
    if (!hero || document.querySelector('.ca-splash')) return;

    injectStyles();

    // Helskärms-takeover (som EV-/bränsle-splasharna): mounta på <body> med position:fixed
    // och lås scroll medan lagret visas. #ca-hero används bara som grind (rätt sida).
    var overlay = document.createElement('div');
    overlay.className = 'ca-splash';
    overlay.innerHTML = template();
    document.body.appendChild(overlay);
    passaHojd(overlay, overlay.querySelector('.ca-sp-inner'));
    var prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    var fill    = overlay.querySelector('.ca-sp-fill');
    var bootTx  = overlay.querySelector('.ca-sp-boot-tx');
    var cursor  = overlay.querySelector('.ca-sp-cur');
    var rows    = overlay.querySelectorAll('.ca-sp-row');
    var timers  = [];
    var finished = false;
    var reduce  = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var boot    = reduce ? null : startBoot(bootTx);

    function finish() {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      overlay.classList.add('ca-sp-ready');
      if (boot) boot.stop('klar — hitta din dr\xf6mbil ✓');
      else if (bootTx) bootTx.textContent = 'klar — hitta din dr\xf6mbil ✓';
      if (cursor) cursor.style.display = 'none';
      if (fill) fill.style.width = '100%';
      document.documentElement.style.overflow = prevOverflow;
      timers.push(setTimeout(function () {
        overlay.classList.add('ca-sp-out');
        setTimeout(function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 540);
      }, 800));
      markSeen();
    }

    overlay.querySelector('.ca-splash-skip').addEventListener('click', finish);
    fetchStats();

    if (reduce) {
      if (bootTx) bootTx.textContent = 'redo — hitta din dr\xf6mbil';
      if (cursor) cursor.style.display = 'none';
      rows.forEach(function (row) {
        row.classList.add('show', 'done');
        row.querySelector('.ca-sp-st').innerHTML = '<span class="ca-sp-check">✓</span>';
      });
      animated.models = true; // så refreshModels() uppdaterar till live-siffran när /api/stats svarar
      var mEl = suba(MODELS_ROW); if (mEl) mEl.innerHTML = modelsText(1, targets.models, targets.variants);
      animateInsights();
      sattSub(GROQ_ROW, groqText(true)); // raderna är redan "done" här
      if (fill) fill.style.width = '100%';
      timers.push(setTimeout(finish, 2200));
      return;
    }

    // ~5,5 s total: rader tickar in (loading-känsla), sen "boot complete"-flärt.
    // STAGGER sänktes från 500 till 380 när raderna blev tio — total tid före "klar" ska
    // ligga kvar där den var, annars betalar besökaren för de nya datapunkterna i väntan.
    // 345 sedan Voyage-raden blev den tolfte (2026-12-30), av samma skäl.
    var START = 420, STAGGER = 345, FLIP = 300;
    rows.forEach(function (row, i) {
      var appear = START + i * STAGGER;
      timers.push(setTimeout(function () {
        row.classList.add('show');
        if (i === MODELS_ROW) animateModels();
        if (i === INS_ROW)    animateInsights();
      }, appear));
      timers.push(setTimeout(function () {
        row.classList.add('done');
        row.querySelector('.ca-sp-st').innerHTML = '<span class="ca-sp-check">✓</span>';
        if (i === GROQ_ROW) {
          sattSub(GROQ_ROW, groqText(true));
          // Andningen tar vid när uppvakningen spelat klart — samma element, andra animation,
          // så klassen får inte sättas förrän keyframe-sekvensen är slut.
          var bot = row.querySelector('.ca-sp-bot');
          if (bot) timers.push(setTimeout(function () { bot.classList.add('ca-bot-vaken'); }, 1200));
        }
        if (fill) fill.style.width = Math.round((i + 1) / rows.length * 100) + '%';
        if (i === rows.length - 1) timers.push(setTimeout(finish, 500));
      }, appear + FLIP));
    });
  }

  window.caReplaySplash = function () {
    var o = document.querySelector('.ca-splash');
    if (o && o.parentNode) o.parentNode.removeChild(o);
    animated = {};
    run();
  };

  function shouldShow() {
    if (FORCE) return true;
    try { return !localStorage.getItem(SEEN_KEY); } catch (e) { return true; }
  }

  function boot() { if (shouldShow()) run(); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
