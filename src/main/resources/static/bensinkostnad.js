/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
// ── Bränslekostnadsberäkningen — frontend för WordPress-sidan
//    https://elitrobban.se/branslekostnad-berakning/
//
//    ⚠️ DEN HÄR FILEN FINNS I TVÅ REPON OCH MÅSTE VARA IDENTISK I BÅDA.
//      · CarAdvice  src/main/resources/static/bensinkostnad.js  ← SERVERAS härifrån
//      · Bilresa    src/bensinkostnad-wpcode.js                 ← TESTAS där (35 tester)
//
//    Uppdelningen är inte snygg, men var och en av halvorna har ett skäl:
//
//    SERVERAS av CarAdvice därför att Bilresa ligger på Renders gratisnivå och somnar efter
//    ~15 min. Mätt 2026-08-20: 13,3 s för uppvakningen mot 0,09 s varm. Eftersom sidans KOD
//    hämtades därifrån blockerades hela gränssnittet av kallstarten — inte bara datan — och
//    användaren fick gateway timeout. CarAdvice ligger på betald plan och somnar aldrig.
//
//    TESTAS i Bilresa därför att testerna redan bor där: frontend.test.js kör filen i en
//    vm-kontext med DOM-stubb. CarAdvice är ett Maven-projekt utan JS-runner, och att införa
//    en valdes bort 2026-08-20.
//
//    Ändrar du något: ändra i BÅDA. Bilresas server.test.js har ett drift-test som jämför
//    sin kopia mot den som CarAdvice faktiskt serverar och gör därför skillnaden hörbar.
//
//    Filen var ursprungligen ett WPCode-snippet. Den är en extern fil därför att en git push
//    ska räcka för utrullning OCH därför att inline-skript blockeras av sidans CSP — båda
//    skälen gäller fortfarande; det enda som ändrats är vilken tjänst som är värd.

// ── Global state ─────────────────────────────────────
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

var bcStartLat = null, bcStartLon = null, bcMap = null, bcRouteLayer = null;
var bcIsElectric = false, bcIsDiesel = false;
// Senast beräknade ruttens ändpunkter — laddstoppen behöver båda koordinatparen
// (bcStartLat är null när starten geokodats från text i stället för GPS)
var bcRouteStartLat = null, bcRouteStartLon = null, bcRouteEndLat = null, bcRouteEndLon = null;
var bcStopMarkers = [];

// ── Bildata: l/10km för bensin/diesel, kWh/mil för elbilar (el) ──
// Förbrukning kompletteras automatiskt från CarAdvice vid laddning:
// EV från /api/ev-consumption, bensin/diesel/hybrid från /api/ice-consumption (24h cache).
// Den statiska databasen nedan är fallback när API:et inte svarar.
var BC_CAR_DB = {
  "Abarth": {
    "500 1.4 T-Jet 135 hk":0.72, "595 1.4 T-Jet 160 hk":0.75, "595 Competizione 1.4 T-Jet 180 hk":0.85, "695 1.4 T-Jet 180 hk":0.88, "695 Biposto 1.4 T-Jet 190 hk":0.95
  },
  "Alfa Romeo": {
    "Giulia 2.0 T 200 hk":0.75, "Giulia 2.0 T 280 hk":0.82, "Giulia Quadrifoglio 2.9 V6 510 hk":1.15,
    "Giulia 2.2 Diesel 160 hk (diesel)":0.56, "Giulia 2.2 Diesel 210 hk (diesel)":0.60,
    "Stelvio 2.0 T 200 hk":0.88, "Stelvio 2.0 T 280 hk":0.95, "Stelvio Quadrifoglio 2.9 V6 510 hk":1.25,
    "Stelvio 2.2 Diesel 160 hk (diesel)":0.62, "Stelvio 2.2 Diesel 210 hk (diesel)":0.68,
    "Tonale 1.5 MHEV 160 hk":0.78, "Tonale Plug-in Hybrid 280 hk":0.45,
    "147 1.6":0.72, "147 2.0":0.82, "147 GTA 3.2":1.05,
    "156 1.8":0.78, "156 2.5 V6":1.00, "159 1.9 TDI (diesel)":0.60
  },
  "Alpine": {
    "A110 1.8 T 252 hk":0.82, "A110 S 1.8 T 292 hk":0.90, "A110 GT 1.8 T 300 hk":0.90, "A110 R 300 hk":0.95
  },
  "Audi": {
    "A1 25 TFSI 95 hk":0.58, "A1 30 TFSI 116 hk":0.62, "A1 35 TFSI 150 hk":0.68, "A1 40 TFSI 200 hk":0.78,
    "A3 30 TFSI 110 hk":0.62, "A3 35 TFSI 150 hk":0.68, "A3 40 TFSI 204 hk":0.75,
    "A3 35 TDI 150 hk (diesel)":0.52, "A3 40 TDI 200 hk (diesel)":0.56,
    "A3 45 TFSI e PHEV 245 hk":0.48, "S3 2.0 TFSI 310 hk":0.90, "RS3 2.5 TFSI 400 hk":1.10,
    "A4 35 TFSI 150 hk":0.72, "A4 40 TFSI 204 hk":0.78, "A4 45 TFSI 265 hk":0.88,
    "A4 35 TDI 163 hk (diesel)":0.55, "A4 40 TDI 204 hk (diesel)":0.58, "A4 50 TDI 286 hk (diesel)":0.62,
    "A4 55 TFSI e PHEV 265 hk":0.52, "S4 3.0 TFSI 341 hk":1.00, "RS4 2.9 TFSI 450 hk":1.18,
    "A5 35 TFSI 150 hk":0.74, "A5 40 TFSI 204 hk":0.80, "A5 45 TFSI 265 hk":0.90,
    "A5 35 TDI 163 hk (diesel)":0.56, "A5 40 TDI 204 hk (diesel)":0.60,
    "S5 3.0 TFSI 341 hk":1.02, "RS5 2.9 TFSI 450 hk":1.20,
    "A6 40 TFSI 204 hk":0.82, "A6 45 TFSI 265 hk":0.90, "A6 55 TFSI 340 hk":1.00,
    "A6 35 TDI 163 hk (diesel)":0.58, "A6 40 TDI 204 hk (diesel)":0.62, "A6 50 TDI 286 hk (diesel)":0.68,
    "A6 55 TFSI e PHEV 367 hk":0.55, "S6 2.9 TFSI 450 hk":1.08, "RS6 4.0 TFSI 630 hk":1.30,
    "A7 45 TFSI 265 hk":0.88, "A7 55 TFSI 340 hk":0.98,
    "A7 40 TDI 204 hk (diesel)":0.64, "A7 50 TDI 286 hk (diesel)":0.70,
    "S7 2.9 TFSI 450 hk":1.10, "RS7 4.0 TFSI 630 hk":1.32,
    "A8 55 TFSI 340 hk":1.08, "A8 60 TFSI e PHEV 449 hk":0.70,
    "A8 50 TDI 286 hk (diesel)":0.75, "S8 4.0 TFSI 571 hk":1.30,
    "Q2 35 TFSI 150 hk":0.68, "Q2 35 TDI 150 hk (diesel)":0.54,
    "Q3 35 TFSI 150 hk":0.72, "Q3 45 TFSI 230 hk":0.82,
    "Q3 35 TDI 150 hk (diesel)":0.56, "Q3 40 TDI 200 hk (diesel)":0.60, "RS Q3 2.5 TFSI 400 hk":1.02,
    "Q5 40 TFSI 204 hk":0.88, "Q5 45 TFSI 265 hk":0.95,
    "Q5 40 TDI 204 hk (diesel)":0.65, "Q5 50 TDI 286 hk (diesel)":0.70,
    "Q5 55 TFSI e PHEV 367 hk":0.58, "SQ5 3.0 TFSI 341 hk":1.05,
    "Q7 45 TFSI 340 hk":1.08, "Q7 45 TDI 231 hk (diesel)":0.78, "Q7 50 TDI 286 hk (diesel)":0.82,
    "Q7 60 TFSI e PHEV 462 hk":0.68, "SQ7 4.0 TFSI 507 hk":1.28,
    "Q8 55 TFSI 340 hk":1.15, "Q8 50 TDI 286 hk (diesel)":0.80, "SQ8 4.0 TFSI 507 hk":1.30, "RS Q8 4.0 TFSI 600 hk":1.42,
    "TT 45 TFSI 245 hk":0.80, "TTS 2.0 TFSI 320 hk":0.90, "TT RS 2.5 TFSI 400 hk":1.05,
    "e-tron 50 quattro (el)":2.10, "e-tron 55 quattro (el)":2.20, "e-tron GT quattro (el)":1.95, "RS e-tron GT (el)":2.10,
    "Q4 e-tron 35 (el)":1.65, "Q4 e-tron 40 (el)":1.75, "Q4 e-tron 50 quattro (el)":1.85,
    "Q8 e-tron 50 (el)":2.00, "Q8 e-tron 55 (el)":2.10, "Q8 e-tron S (el)":2.30
  },
  "BMW": {
    "116i 1.5 T 109 hk":0.58, "118i 1.5 T 136 hk":0.62, "120i 2.0 T 178 hk":0.68, "128ti 2.0 T 265 hk":0.80, "M135i xDrive 306 hk":0.88,
    "116d 2.0 D 116 hk (diesel)":0.48, "118d 2.0 D 150 hk (diesel)":0.52, "120d 2.0 D 190 hk (diesel)":0.55,
    "218i Active Tourer 136 hk":0.68, "220i 2.0 T 170 hk":0.72, "230i 2.0 T 245 hk":0.80, "M240i xDrive 374 hk":0.98,
    "218d Active Tourer 150 hk (diesel)":0.52, "220d Active Tourer 190 hk (diesel)":0.56, "225e Active Tourer PHEV":0.45,
    "318i 2.0 T 156 hk":0.62, "320i 2.0 T 184 hk":0.68, "330i 2.0 T 258 hk":0.78, "340i xDrive 3.0 T 374 hk":0.95,
    "316d 2.0 D 116 hk (diesel)":0.48, "318d 2.0 D 150 hk (diesel)":0.52, "320d 2.0 D 190 hk (diesel)":0.55, "330d 3.0 D 286 hk (diesel)":0.62,
    "330e PHEV 292 hk":0.45, "M3 3.0 T 480 hk":1.08, "M3 Competition 510 hk":1.15,
    "420i 2.0 T 184 hk":0.72, "430i 2.0 T 245 hk":0.82, "M440i xDrive 374 hk":0.98,
    "420d 2.0 D 190 hk (diesel)":0.58, "430d 3.0 D 286 hk (diesel)":0.65,
    "430e PHEV 292 hk":0.48, "M4 3.0 T 480 hk":1.10, "M4 Competition 510 hk":1.18,
    "520i 2.0 T 184 hk":0.75, "530i 2.0 T 252 hk":0.85, "540i 3.0 T 340 hk":0.98,
    "518d 2.0 D 150 hk (diesel)":0.55, "520d 2.0 D 190 hk (diesel)":0.60, "530d 3.0 D 286 hk (diesel)":0.65, "540d 3.0 D 340 hk (diesel)":0.72,
    "530e PHEV 292 hk":0.50, "545e xDrive PHEV 394 hk":0.58, "M5 4.4 V8 600 hk":1.28, "M5 Competition 625 hk":1.35,
    "730i 2.0 T 265 hk":0.92, "740i 3.0 T 340 hk":1.05, "750i xDrive 4.4 V8 530 hk":1.25,
    "730d 3.0 D 286 hk (diesel)":0.72, "740d 3.0 D 340 hk (diesel)":0.80,
    "745e PHEV 394 hk":0.68, "M760i xDrive 6.6 V12 585 hk":1.45,
    "X1 sDrive18i 140 hk":0.70, "X1 xDrive20i 192 hk":0.78, "X1 xDrive25i 231 hk":0.85,
    "X1 sDrive18d 150 hk (diesel)":0.55, "X1 xDrive18d 150 hk (diesel)":0.58, "X1 xDrive25d 231 hk (diesel)":0.64, "X1 xDrive25e PHEV":0.50,
    "iX1 xDrive30 (el)":1.75,
    "X2 sDrive18i 140 hk":0.72, "X2 xDrive25i 192 hk":0.82, "X2 M35i xDrive 306 hk":0.95,
    "X2 sDrive18d 150 hk (diesel)":0.55, "X2 xDrive18d 150 hk (diesel)":0.58,
    "X3 xDrive20i 184 hk":0.82, "X3 xDrive30i 252 hk":0.90, "X3 M40i 360 hk":1.05,
    "X3 xDrive20d 190 hk (diesel)":0.64, "X3 xDrive30d 286 hk (diesel)":0.70, "X3 M40d 326 hk (diesel)":0.78,
    "X3 xDrive30e PHEV":0.55, "X3 M 3.0 T 510 hk":1.30,
    "X4 xDrive20i 184 hk":0.85, "X4 xDrive30i 252 hk":0.92, "X4 M40i 360 hk":1.08,
    "X4 xDrive20d 190 hk (diesel)":0.66, "X4 xDrive30d 286 hk (diesel)":0.72, "X4 M 3.0 T 510 hk":1.32,
    "X5 xDrive40i 340 hk":1.02, "X5 xDrive50i 4.4 V8 462 hk":1.20,
    "X5 xDrive30d 286 hk (diesel)":0.76, "X5 xDrive40d 340 hk (diesel)":0.82, "X5 M50d 400 hk (diesel)":0.92,
    "X5 xDrive45e PHEV 394 hk":0.65, "X5 M 4.4 V8 600 hk":1.40, "X5 M Competition 625 hk":1.48,
    "X6 xDrive40i 340 hk":1.08, "X6 xDrive30d 286 hk (diesel)":0.80, "X6 xDrive40d 340 hk (diesel)":0.88, "X6 M 4.4 V8 600 hk":1.45,
    "X7 xDrive40i 340 hk":1.12, "X7 xDrive30d 286 hk (diesel)":0.85, "X7 xDrive40d 340 hk (diesel)":0.92, "X7 M60i 4.4 V8 585 hk":1.42,
    "iX xDrive40 (el)":1.90, "iX xDrive50 (el)":2.00, "iX M60 (el)":2.20,
    "i4 eDrive35 (el)":1.55, "i4 eDrive40 (el)":1.65, "i4 xDrive40 (el)":1.75, "i4 M50 (el)":1.90,
    "i5 eDrive40 (el)":1.75,
    "iX3 (el)":1.90, "i7 60 xDrive (el)":2.10, "i7 M70 xDrive (el)":2.30
  },
  "BYD": {
    "Dolphin Standard 45 kWh (el)":1.35, "Dolphin 60 kWh (el)":1.45,
    "Seal 82 kWh RWD (el)":1.60, "Seal 82 kWh AWD (el)":1.72,
    "Atto 3 Standard Range (el)":1.65, "Atto 3 Extended Range (el)":1.80,
    "Han 85 kWh RWD (el)":1.75, "Han AWD 100 kWh (el)":1.90,
    "Seal U (el)":1.85, "TANG Flagship (el)":2.05
  },
  "Cadillac": {
    "CT5 2.0 Turbo 237 hk":0.98, "CT5-V 3.0 TT 360 hk":1.12, "CT5-V Blackwing 6.2 V8 668 hk":1.55,
    "Escalade 6.2 V8 426 hk":1.55, "LYRIQ 600 E4 (el)":2.00
  },
  "Citroën": {
    "C1 1.0 VTi 68 hk":0.48, "C1 1.2 VTi 82 hk":0.52,
    "C3 1.2 PureTech 83 hk":0.55, "C3 1.2 PureTech 110 hk":0.60, "C3 1.2 PureTech 110 hk EAT6":0.63,
    "C3 Aircross 1.2 PureTech 110 hk":0.68, "C3 Aircross 1.2 PureTech 130 hk":0.72,
    "C4 1.2 PureTech 130 hk":0.65, "C4 1.2 PureTech 130 hk EAT8":0.68, "C4 1.5 BlueHDi 130 hk (diesel)":0.52,
    "C5 Aircross 1.2 PureTech 130 hk":0.78, "C5 Aircross 1.2 PureTech 130 hk EAT8":0.81,
    "C5 Aircross 1.5 BlueHDi 130 hk (diesel)":0.60, "C5 Aircross 1.5 BlueHDi 130 hk EAT8 (diesel)":0.63, "C5 Aircross PHEV 225 hk":0.48,
    "Berlingo 1.2 PureTech 110 hk":0.72, "Berlingo 1.2 PureTech 110 hk EAT8":0.75, "Berlingo 1.5 BlueHDi 130 hk (diesel)":0.58,
    "ë-C4 (el)":1.60
  },
  "Cupra": {
    "Born 58 kWh (el)":1.60, "Born 77 kWh (el)":1.65, "Born 82 kWh (el)":1.68,
    "Formentor 1.5 TSI 150 hk":0.78, "Formentor 2.0 TSI 190 hk":0.85, "Formentor 2.0 TSI 300 hk":0.95, "Formentor VZ 2.5 TFSI 390 hk":1.12,
    "Formentor 1.4 e-Hybrid 204 hk":0.48, "Formentor 1.4 e-Hybrid 245 hk":0.50,
    "Leon 1.5 TSI 150 hk":0.65, "Leon 2.0 TSI 190 hk":0.75, "Leon VZ 2.0 TSI 300 hk":0.92,
    "Ateca 1.5 TSI 150 hk":0.75, "Ateca 2.0 TSI 190 hk":0.85, "Ateca 2.0 TSI 300 hk":0.98
  },
  "Dacia": {
    "Sandero 1.0 SCe 65 hk":0.55, "Sandero 1.0 TCe 90 hk":0.58, "Sandero 1.0 TCe 90 hk CVT":0.61,
    "Sandero Stepway 1.0 TCe 90 hk":0.62, "Sandero Stepway 1.0 TCe 90 hk CVT":0.65,
    "Sandero Stepway 1.0 TCe 110 hk":0.65, "Sandero Stepway 1.0 TCe 110 hk CVT":0.68,
    "Duster 1.0 TCe 90 hk":0.72, "Duster 1.3 TCe 130 hk":0.78, "Duster 1.3 TCe 130 hk EDC":0.82,
    "Duster 1.3 TCe 150 hk 4x4 EDC":0.88, "Duster 1.5 dCi 115 hk (diesel)":0.58,
    "Logan 1.0 SCe 75 hk":0.60, "Jogger 1.0 TCe 110 hk":0.72, "Jogger 1.0 TCe 110 hk CVT":0.75,
    "Jogger 1.6 Hybrid 140 hk":0.68,
    "Spring 27 kWh (el)":1.30, "Spring 33 kWh (el)":1.35, "Bigster 1.2 TCe 140 hk":0.78, "Bigster 1.2 TCe 140 hk EDC":0.81
  },
  "DS": {
    "DS 3 1.2 PureTech 130 hk":0.68, "DS 3 1.5 BlueHDi 130 hk (diesel)":0.54, "DS 3 E-Tense (el)":1.65,
    "DS 4 1.2 PureTech 130 hk":0.72, "DS 4 1.5 BlueHDi 130 hk (diesel)":0.56, "DS 4 PHEV 225 hk":0.48, "DS 4 E-Tense (el)":1.70,
    "DS 7 1.6 PureTech 225 hk":0.82, "DS 7 BlueHDi 180 hk (diesel)":0.64, "DS 7 E-Tense 300 hk PHEV":0.50,
    "DS 9 1.6 PureTech 225 hk":0.88, "DS 9 E-Tense PHEV 360 hk":0.55
  },
  "Fiat": {
    "500 1.0 MHEV 70 hk":0.52, "500 1.4 100 hk":0.60, "500 Abarth 1.4 T-Jet 135 hk":0.72,
    "500e 42 kWh (el)":1.40,
    "Punto 1.2 69 hk":0.58, "Tipo 1.4 95 hk":0.65, "Tipo 1.6 MultiJet 120 hk (diesel)":0.52,
    "500X 1.0 120 hk":0.70, "Panda 1.0 MHEV 70 hk":0.48, "600e (el)":1.55
  },
  "Ford": {
    "Fiesta 1.0 EcoBoost 95 hk":0.55, "Fiesta 1.0 EcoBoost 125 hk":0.58, "Fiesta 1.0 EcoBoost 125 hk Auto":0.61,
    "Fiesta ST 1.5 EcoBoost 200 hk":0.82,
    "Focus 1.0 EcoBoost 125 hk":0.62, "Focus 1.0 EcoBoost 125 hk Auto":0.65,
    "Focus 1.0 EcoBoost 155 hk":0.65, "Focus 1.5 EcoBoost 182 hk":0.70, "Focus ST 2.0 EcoBoost 280 hk":0.92,
    "Focus 1.5 EcoBlue 95 hk (diesel)":0.50, "Focus 1.5 EcoBlue 120 hk (diesel)":0.52, "Focus 1.5 EcoBlue 120 hk Auto (diesel)":0.55,
    "Mondeo 1.5 EcoBoost 165 hk":0.78, "Mondeo 2.0 EcoBoost 240 hk":0.88, "Mondeo Hybrid 187 hk":0.62,
    "Mondeo 2.0 EcoBlue 150 hk (diesel)":0.58, "Mondeo 2.0 EcoBlue 180 hk (diesel)":0.62,
    "Mustang 2.3 EcoBoost 290 hk":1.05, "Mustang 5.0 V8 449 hk":1.40,
    "Mustang Mach-E 75 kWh RWD (el)":1.80, "Mustang Mach-E 99 kWh AWD (el)":1.95, "Mustang Mach-E GT (el)":2.10,
    "Kuga 1.5 EcoBoost 150 hk":0.82, "Kuga 1.5 EcoBoost 150 hk Auto":0.85,
    "Kuga 2.5 FHEV 190 hk Hybrid":0.68, "Kuga PHEV 225 hk":0.52, "Kuga 2.0 EcoBlue 150 hk (diesel)":0.63,
    "Explorer 2.3 EcoBoost 249 hk":1.15, "Explorer PHEV 457 hk":0.75,
    "Puma 1.0 EcoBoost 125 hk":0.60, "Puma 1.0 EcoBoost 125 hk Auto":0.63,
    "Puma 1.0 EcoBoost 155 hk":0.62, "Puma ST 1.5 EcoBoost 200 hk":0.85,
    "EcoSport 1.0 EcoBoost 125 hk":0.68
  },
  "Genesis": {
    "G70 2.0 T 252 hk":0.80, "G70 3.3 Twin Turbo 370 hk":1.08, "G70 2.2 D 202 hk (diesel)":0.60,
    "G80 2.5 T 304 hk":0.88, "G80 3.5 T 380 hk":1.05, "G80 2.2 D 202 hk (diesel)":0.68, "G80 Electrified (el)":1.90,
    "GV70 2.5 T 304 hk":0.92, "GV70 3.5 T 380 hk":1.10, "GV70 2.2 D 202 hk (diesel)":0.72, "GV70 Electrified (el)":1.95,
    "GV80 2.5 T 300 hk":1.02, "GV80 3.5 T 380 hk":1.18, "GV80 2.2 D 202 hk (diesel)":0.80,
    "GV60 (el)":1.85, "GV60 Performance (el)":2.00
  },
  "Honda": {
    "Jazz 1.5 e:HEV Hybrid 109 hk":0.50, "Civic 1.0 VTEC Turbo 126 hk":0.62, "Civic 1.5 VTEC Turbo 182 hk":0.68,
    "Civic e:HEV 2.0 Hybrid 184 hk":0.52, "Civic Type R 2.0 VTEC Turbo 329 hk":1.02,
    "Accord 2.0 e:HEV Hybrid 215 hk":0.65,
    "CR-V 1.5 VTEC Turbo 193 hk":0.80, "CR-V 2.0 e:HEV Hybrid 184 hk":0.68, "CR-V e:PHEV 184 hk":0.50,
    "HR-V 1.5 e:HEV Hybrid 131 hk":0.65, "ZR-V 2.0 e:HEV Hybrid 184 hk":0.72,
    "e (el)":1.80, "e:Ny1 (el)":1.70
  },
  "Hyundai": {
    "i10 1.0 67 hk":0.50, "i10 1.0 T-GDI 100 hk":0.55, "i10 1.0 T-GDI 100 hk AMT":0.57,
    "i20 1.0 T-GDI 100 hk":0.56, "i20 1.0 T-GDI 100 hk DCT":0.59,
    "i20 1.0 T-GDI 120 hk":0.60, "i20 1.0 T-GDI 120 hk DCT":0.63, "i20 N Line 1.0 T-GDI 120 hk":0.62, "i20 N 1.6 T-GDI 204 hk":0.88,
    "i30 1.0 T-GDI 120 hk":0.62, "i30 1.0 T-GDI 120 hk DCT":0.65,
    "i30 1.5 T-GDI 160 hk":0.68, "i30 1.5 T-GDI 160 hk DCT":0.71,
    "i30 2.0 T-GDI 275 hk N":0.98, "i30 N 2.0 T-GDI 280 hk":0.98,
    "Tucson 1.6 T-GDI 150 hk":0.80, "Tucson 1.6 T-GDI 150 hk DCT":0.83,
    "Tucson 1.6 T-GDI Hybrid 230 hk":0.70, "Tucson 1.6 T-GDI Hybrid 230 hk 4x4":0.75,
    "Tucson 2.0 T-GDI 265 hk 4x4":0.95, "Tucson PHEV 265 hk":0.55,
    "Tucson 1.6 CRDi 115 hk (diesel)":0.62, "Tucson 2.0 CRDi 185 hk (diesel)":0.68,
    "Santa Fe 2.5 T-GDI 277 hk":0.98, "Santa Fe 1.6 T-GDI Hybrid 230 hk":0.82,
    "Santa Fe PHEV 291 hk":0.60, "Santa Fe 2.2 CRDi 202 hk (diesel)":0.72,
    "Kona 1.0 T-GDI 120 hk":0.68, "Kona 1.0 T-GDI 120 hk DCT":0.71,
    "Kona 1.6 T-GDI 198 hk":0.80, "Kona N 2.0 T-GDI 280 hk":1.00,
    "Kona Electric 39 kWh (el)":1.50, "Kona Electric 65 kWh (el)":1.65,
    "IONIQ 5 58 kWh RWD (el)":1.70, "IONIQ 5 72 kWh RWD (el)":1.80, "IONIQ 5 72 kWh AWD (el)":1.90, "IONIQ 5 N (el)":2.10,
    "IONIQ 6 53 kWh RWD (el)":1.50, "IONIQ 6 77 kWh RWD (el)":1.60, "IONIQ 6 77 kWh AWD (el)":1.72
  },
  "Jaguar": {
    "XE 2.0 P250 250 hk":0.80, "XE 2.0 D165 165 hk (diesel)":0.60, "XE 2.0 D204 204 hk (diesel)":0.62,
    "XF 2.0 P250 250 hk":0.85, "XF 2.0 P300 300 hk":0.92, "XF 2.0 D204 204 hk (diesel)":0.65, "XF 3.0 D300 300 hk (diesel)":0.70,
    "F-Pace 2.0 P300 300 hk":0.98, "F-Pace SVR 5.0 V8 550 hk":1.42,
    "F-Pace 2.0 D204 204 hk (diesel)":0.72, "F-Pace 3.0 D300 300 hk (diesel)":0.78,
    "E-Pace 1.5 P160 160 hk":0.82, "F-Type 2.0 P300 300 hk":1.05, "F-Type R 5.0 V8 575 hk":1.45,
    "I-Pace (el)":2.05
  },
  "Jeep": {
    "Renegade 1.3 T4 150 hk":0.80, "Renegade 4xe PHEV 240 hk":0.50,
    "Compass 1.3 T4 150 hk":0.80, "Compass 4xe PHEV 240 hk":0.50,
    "Grand Cherokee 2.0 T 272 hk":1.10, "Grand Cherokee 3.6 V6 293 hk":1.25, "Grand Cherokee 4xe PHEV 380 hk":0.68,
    "Wrangler 2.0 T 272 hk":1.20, "Wrangler 4xe PHEV 380 hk":0.72,
    "Avenger 1.2 T 100 hk":0.72, "Avenger (el)":1.60
  },
  "Kia": {
    "Picanto 1.0 67 hk":0.50, "Picanto 1.0 T-GDI 100 hk":0.55,
    "Picanto 1.0 67 hk":0.50, "Picanto 1.0 T-GDI 100 hk":0.55, "Picanto 1.2 84 hk":0.52,
    "Rio 1.0 T-GDI 100 hk":0.58, "Rio 1.0 T-GDI 100 hk DCT":0.61,
    "Rio 1.0 T-GDI 120 hk":0.62, "Rio 1.0 T-GDI 120 hk DCT":0.65,
    "Ceed 1.0 T-GDI 120 hk":0.62, "Ceed 1.0 T-GDI 120 hk DCT":0.65,
    "Ceed 1.5 T-GDI 160 hk":0.68, "Ceed 1.5 T-GDI 160 hk DCT":0.71,
    "ProCeed 1.5 T-GDI 160 hk":0.70, "ProCeed 1.5 T-GDI 160 hk DCT":0.73, "Ceed GT 1.6 T-GDI 204 hk":0.88,
    "XCeed 1.0 T-GDI 120 hk":0.70, "XCeed 1.5 T-GDI 160 hk DCT":0.75,
    "Stinger 2.0 T-GDI 255 hk":0.95, "Stinger 3.3 T-GDI 370 hk":1.12,
    "Sportage 1.6 T-GDI 150 hk":0.80, "Sportage 1.6 T-GDI 150 hk DCT":0.83,
    "Sportage 1.6 T-GDI HEV 230 hk":0.68, "Sportage 1.6 T-GDI HEV 230 hk 4x4":0.73,
    "Sportage 1.6 T-GDI 230 hk 4x4":0.92, "Sportage PHEV 265 hk":0.55,
    "Sportage 1.6 CRDi 136 hk (diesel)":0.62, "Sportage 2.0 CRDi 185 hk (diesel)":0.68,
    "Sorento 1.6 T-GDI HEV 230 hk":0.78, "Sorento 2.5 T-GDI 281 hk":1.00,
    "Sorento PHEV 291 hk":0.60, "Sorento 2.2 CRDi 202 hk (diesel)":0.78,
    "Niro 1.6 GDI HEV 141 hk":0.62, "Niro PHEV 183 hk":0.48, "Niro EV 65 kWh (el)":1.65,
    "EV6 58 kWh RWD (el)":1.55, "EV6 Long Range 2WD 77.4 kWh (el)":1.65, "EV6 Long Range AWD 77.4 kWh (el)":1.78, "EV6 GT (el)":2.10,
    "EV9 76 kWh RWD (el)":2.00, "EV9 99 kWh AWD (el)":2.10
  },
  "Lancia": {
    "Ypsilon 1.0 Hybrid 70 hk":0.55
  },
  "Land Rover": {
    "Defender 90 2.0 P300 300 hk":1.10, "Defender 90 3.0 P400 400 hk":1.20, "Defender 90 5.0 V8 525 hk":1.55,
    "Defender 90 2.0 D200 200 hk (diesel)":0.82, "Defender 90 3.0 D300 300 hk (diesel)":0.88,
    "Defender 110 2.0 P300 300 hk":1.15, "Defender 110 3.0 P400 400 hk":1.25,
    "Defender 110 2.0 D200 200 hk (diesel)":0.85, "Defender 110 3.0 D300 300 hk (diesel)":0.92,
    "Discovery 2.0 P300 300 hk":1.12, "Discovery 3.0 D300 300 hk (diesel)":0.88,
    "Discovery Sport 2.0 P250 249 hk":0.95, "Discovery Sport PHEV 309 hk":0.58,
    "Discovery Sport 2.0 D150 150 hk (diesel)":0.70, "Discovery Sport 2.0 D200 200 hk (diesel)":0.75,
    "Range Rover Evoque 2.0 P300 300 hk":0.98, "Range Rover Evoque PHEV 309 hk":0.55,
    "Range Rover Evoque 2.0 D150 150 hk (diesel)":0.68, "Range Rover Evoque 2.0 D200 200 hk (diesel)":0.72,
    "Range Rover Sport 3.0 P360 360 hk":1.12, "Range Rover Sport 4.4 P530 530 hk":1.35, "Range Rover Sport SVR 5.0 V8 575 hk":1.55,
    "Range Rover Sport PHEV 440 hk":0.68, "Range Rover Sport 3.0 D300 300 hk (diesel)":0.85,
    "Range Rover 3.0 P360 360 hk":1.18, "Range Rover 4.4 P530 530 hk":1.42,
    "Range Rover PHEV 510 hk":0.75, "Range Rover 3.0 D300 300 hk (diesel)":0.90
  },
  "Lexus": {
    "IS 300h 2.5 Hybrid 223 hk":0.65, "IS 500 5.0 V8 472 hk":1.20,
    "ES 300h 2.5 Hybrid 218 hk":0.60,
    "NX 250h 2.5 Hybrid 207 hk":0.68, "NX 350h 2.5 Hybrid 244 hk":0.72, "NX 450h+ PHEV 309 hk":0.45,
    "UX 250h 2.0 Hybrid 184 hk":0.55, "UX 300e (el)":1.90,
    "RX 350h 2.5 Hybrid 250 hk":0.78, "RX 450h+ PHEV 309 hk":0.50, "RX 500h 2.4 T Hybrid 371 hk":0.85,
    "LC 500 5.0 V8 477 hk":1.10, "LC 500h 3.5 Hybrid 359 hk":0.90
  },
  "Lotus": {
    "Emira 2.0 T AMG 360 hk":1.02, "Emira V6 3.5 400 hk":1.10,
    "Eletre S (el)":2.15, "Eletre R (el)":2.30, "Emeya R (el)":2.20
  },
  "Lucid": {
    "Air Pure RWD (el)":1.55, "Air Touring (el)":1.65, "Air Grand Touring (el)":1.75, "Air Sapphire (el)":2.10
  },
  "Maserati": {
    "Ghibli 2.0 Mild Hybrid 330 hk":1.00, "Ghibli 3.0 V6 350 hk":1.10, "Ghibli 3.0 V6 Diesel (diesel)":0.78, "Ghibli Trofeo 3.8 V8 580 hk":1.42,
    "Levante 2.0 Mild Hybrid 330 hk":1.12, "Levante 3.0 V6 350 hk":1.18, "Levante 3.0 V6 275 hk (diesel)":0.88, "Levante Trofeo 3.8 V8 580 hk":1.55,
    "GranTurismo 3.0 Nettuno V6 490 hk":1.30, "GranTurismo Folgore (el)":2.10,
    "Grecale 2.0 MHEV 300 hk":1.00, "Grecale Trofeo 3.0 V6 530 hk":1.28, "Grecale Folgore (el)":2.00
  },
  "Mazda": {
    "Mazda 2 1.5 90 hk":0.52, "Mazda 2 Hybrid 116 hk":0.48,
    "Mazda 3 2.0 Skyactiv-G 122 hk":0.65, "Mazda 3 2.0 Skyactiv-G 122 hk Automat":0.68,
    "Mazda 3 2.0 Skyactiv-G 150 hk":0.68, "Mazda 3 2.0 Skyactiv-G 150 hk Automat":0.71,
    "Mazda 3 2.0 Skyactiv-X 186 hk":0.68, "Mazda 3 Turbo 2.5 265 hk":0.88,
    "Mazda 3 1.8 Skyactiv-D 116 hk (diesel)":0.52, "Mazda 3 2.2 Skyactiv-D 184 hk (diesel)":0.58,
    "Mazda 6 2.0 Skyactiv-G 165 hk":0.75, "Mazda 6 2.5 Skyactiv-G 194 hk":0.82,
    "Mazda 6 2.0 Skyactiv-D 145 hk (diesel)":0.58, "Mazda 6 2.2 Skyactiv-D 175 hk (diesel)":0.62,
    "CX-30 2.0 Skyactiv-G 122 hk":0.68, "CX-30 2.0 Skyactiv-G 150 hk":0.72, "CX-30 2.0 Skyactiv-G 150 hk Automat":0.75,
    "CX-30 2.0 Skyactiv-X 186 hk":0.75, "CX-30 2.0 e-Skyactiv G 150 hk":0.72,
    "CX-5 2.0 Skyactiv-G 165 hk":0.80, "CX-5 2.0 Skyactiv-G 165 hk Automat":0.83,
    "CX-5 2.5 Skyactiv-G 194 hk":0.88, "CX-5 2.5 Skyactiv-G 194 hk Automat":0.91, "CX-5 2.5 Turbo 230 hk":0.95,
    "CX-5 2.2 Skyactiv-D 150 hk (diesel)":0.62, "CX-5 2.2 Skyactiv-D 184 hk (diesel)":0.65,
    "CX-60 2.5 PHEV 327 hk":0.50, "CX-60 e-Skyactiv D 254 hk (diesel)":0.65, "CX-60 3.3 e-Skyactiv D 280 hk (diesel)":0.68,
    "CX-90 3.3 Turbo 254 hk":0.98, "CX-90 PHEV 323 hk":0.62,
    "MX-5 1.5 132 hk":0.68, "MX-5 2.0 184 hk":0.72, "MX-30 (el)":1.70
  },
  "Mercedes-Benz": {
    "A 180 1.3 136 hk":0.65, "A 200 1.3 163 hk":0.68, "A 250 2.0 224 hk":0.78,
    "A 180 d 1.5 116 hk (diesel)":0.52, "A 200 d 2.0 150 hk (diesel)":0.55, "A 220 d 2.0 190 hk (diesel)":0.58,
    "A 250 e PHEV 218 hk":0.45, "A 45 S AMG 2.0 421 hk":1.05,
    "B 180 1.3 136 hk":0.68, "B 200 1.3 163 hk":0.72, "B 250 e PHEV 218 hk":0.48,
    "C 180 1.5 170 hk":0.70, "C 200 1.5 204 hk":0.75, "C 300 2.0 258 hk":0.85,
    "C 180 d 2.0 122 hk (diesel)":0.55, "C 200 d 2.0 163 hk (diesel)":0.58, "C 220 d 2.0 200 hk (diesel)":0.60, "C 300 d 2.0 265 hk (diesel)":0.65,
    "C 300 e PHEV 313 hk":0.50, "C 43 AMG 3.0 T 408 hk":1.00,
    "E 200 2.0 204 hk":0.82, "E 300 2.0 258 hk":0.90, "E 450 3.0 367 hk":1.05,
    "E 200 d 2.0 163 hk (diesel)":0.62, "E 220 d 2.0 200 hk (diesel)":0.64, "E 300 d 2.0 265 hk (diesel)":0.68,
    "E 300 e PHEV 313 hk":0.55, "E 53 AMG 3.0 T 435 hk":1.10, "E 63 AMG S 4.0 V8 612 hk":1.40,
    "S 450 3.0 367 hk":1.10, "S 500 3.0 449 hk":1.20, "S 580 4.0 V8 503 hk":1.35,
    "S 350 d 3.0 286 hk (diesel)":0.80, "S 400 d 3.0 330 hk (diesel)":0.82,
    "S 500 e PHEV 510 hk":0.72, "S 63 AMG 4.0 V8 612 hk":1.48,
    "CLA 180 1.3 136 hk":0.68, "CLA 250 2.0 224 hk":0.82, "CLA 45 S AMG 2.0 421 hk":1.08,
    "GLA 200 1.3 163 hk":0.75, "GLA 250 2.0 224 hk":0.85, "GLA 200 d 2.0 150 hk (diesel)":0.60, "GLA 250 e PHEV 218 hk":0.50, "GLA 45 S AMG 421 hk":1.10,
    "GLB 200 1.3 163 hk":0.80, "GLB 250 2.0 224 hk":0.88, "GLB 200 d 2.0 150 hk (diesel)":0.62, "GLB 250 e PHEV 218 hk":0.52,
    "GLC 200 2.0 204 hk":0.88, "GLC 300 2.0 258 hk":0.95, "GLC 300 e PHEV 313 hk":0.58, "GLC 43 AMG 3.0 T 421 hk":1.10,
    "GLC 200 d 2.0 163 hk (diesel)":0.68, "GLC 220 d 2.0 197 hk (diesel)":0.70, "GLC 300 d 2.0 265 hk (diesel)":0.72,
    "GLE 450 3.0 367 hk":1.08, "GLE 53 AMG 3.0 T 449 hk":1.20, "GLE 63 AMG S 4.0 V8 612 hk":1.50,
    "GLE 300 d 2.0 265 hk (diesel)":0.80, "GLE 400 d 3.0 330 hk (diesel)":0.85,
    "GLS 450 3.0 367 hk":1.18, "GLS 400 d 3.0 330 hk (diesel)":0.90,
    "G 500 4.0 V8 422 hk":1.65, "G 63 AMG 4.0 V8 585 hk":1.90,
    "EQA 250 (el)":1.75, "EQA 300 4MATIC (el)":1.88,
    "EQB 250 (el)":1.80, "EQB 300 4MATIC (el)":1.90,
    "EQC 400 4MATIC (el)":2.10,
    "EQE 300 (el)":1.70, "EQE 350 (el)":1.75, "EQE 500 4MATIC (el)":1.85, "EQE AMG 53 4MATIC+ (el)":2.00,
    "EQS 450 (el)":1.75, "EQS 580 4MATIC (el)":1.85, "EQS 53 AMG (el)":2.10
  },
  "MG": {
    "MG3 1.5 106 hk":0.65,
    "MG ZS 1.5 106 hk":0.70, "MG ZS EV 44.5 kWh 2019–2021 (el)":1.86,
    "MG ZS EV Standard Range 51 kWh från 2022 (el)":1.76, "MG ZS EV Long Range 72.6 kWh från 2022 (el)":1.72,
    "MG4 EV Standard 51 kWh (el)":1.48, "MG4 EV Long Range 64 kWh (el)":1.55, "MG4 EV Extended 77 kWh (el)":1.62, "MG4 EV XPOWER AWD (el)":1.75,
    "MG5 EV Standard Range (el)":1.58, "MG5 EV Long Range (el)":1.68,
    "MG Marvel R (el)":1.85, "MG HS 1.5 T 162 hk":0.80, "MG HS PHEV 258 hk":0.50
  },
  "Mini": {
    "Cooper 1.5 136 hk":0.65, "Cooper S 2.0 178 hk":0.75, "Cooper S 2.0 204 hk":0.78, "John Cooper Works 2.0 231 hk":0.92,
    "Cooper SE (el)":1.60,
    "Clubman Cooper S 2.0 192 hk":0.75,
    "Countryman Cooper S 2.0 192 hk":0.78, "Countryman Cooper SE ALL4 PHEV 224 hk":0.50, "Countryman JCW 2.0 306 hk":1.00
  },
  "Mitsubishi": {
    "Colt 1.0 T 90 hk":0.58, "Colt 1.3 T 143 hk":0.65,
    "Lancer 1.5 109 hk":0.70, "Lancer EVO X 2.0 Turbo 295 hk":1.15,
    "Eclipse Cross 1.5 T 163 hk":0.82, "Eclipse Cross PHEV 188 hk":0.52,
    "Outlander 2.5 165 hk":0.92, "Outlander PHEV 301 hk":0.55,
    "ASX 1.0 T 101 hk":0.68, "ASX 1.3 T 158 hk":0.75,
    "L200 2.2 D 150 hk (diesel)":0.90, "L200 2.2 D 180 hk (diesel)":0.95
  },
  "Nio": {
    "ET5 75 kWh Standard Range (el)":1.60, "ET5 100 kWh Long Range (el)":1.72, "ET5 Touring (el)":1.72,
    "ET7 75 kWh (el)":1.78, "ET7 100 kWh (el)":1.85,
    "EL6 75 kWh (el)":1.80, "EL6 100 kWh (el)":1.90,
    "EL8 100 kWh (el)":2.00
  },
  "Nissan": {
    "Micra 1.0 IG-T 100 hk":0.55,
    "Juke 1.0 DIG-T 117 hk":0.68, "Juke 1.6 Hybrid 143 hk":0.62,
    "Qashqai 1.3 DIG-T 140 hk":0.75, "Qashqai 1.3 DIG-T 158 hk":0.78, "Qashqai e-POWER 190 hk":0.65,
    "Qashqai 1.5 dCi 115 hk (diesel)":0.58,
    "X-Trail 1.5 T 163 hk":0.85, "X-Trail e-POWER 213 hk":0.72, "X-Trail 2.0 dCi 177 hk (diesel)":0.68,
    "Leaf 40 kWh (el)":1.55, "Leaf e+ 62 kWh (el)":1.65, "Ariya 63 kWh FWD (el)":1.80, "Ariya 87 kWh AWD (el)":2.00,
    "GT-R 3.8 V6 570 hk":1.55
  },
  "Opel": {
    "Corsa 1.2 75 hk":0.55, "Corsa 1.2 T 100 hk":0.58, "Corsa 1.2 T 100 hk AT8":0.61,
    "Corsa 1.2 T 130 hk":0.62, "Corsa 1.2 T 130 hk AT8":0.65, "Corsa 1.5 D 102 hk (diesel)":0.50, "Corsa Electric 50 kWh (el)":1.55,
    "Astra 1.2 T 110 hk":0.62, "Astra 1.2 T 130 hk":0.65, "Astra 1.2 T 130 hk AT8":0.68,
    "Astra PHEV 180 hk":0.48, "Astra 1.5 D 130 hk (diesel)":0.52, "Astra Electric 54 kWh (el)":1.65,
    "Insignia 1.5 T 140 hk":0.75, "Insignia 2.0 T 200 hk":0.82, "Insignia 2.0 D 170 hk (diesel)":0.60,
    "Mokka 1.2 T 100 hk":0.68, "Mokka 1.2 T 130 hk":0.72, "Mokka 1.2 T 130 hk AT8":0.75,
    "Mokka 1.5 D 110 hk (diesel)":0.55, "Mokka-e (el)":1.65,
    "Grandland 1.2 T 130 hk":0.82, "Grandland 1.2 T 130 hk AT8":0.85,
    "Grandland X 1.2 T 130 hk":0.82, "Grandland X PHEV 225 hk":0.50,
    "Grandland X 1.5 D 130 hk (diesel)":0.62, "Grandland X 1.5 D 130 hk AT8 (diesel)":0.65,
    "Crossland 1.2 T 110 hk":0.68, "Crossland 1.5 D 102 hk (diesel)":0.54
  },
  "Peugeot": {
    "108 1.0 VTi 72 hk":0.48,
    "108 1.0 VTi 72 hk":0.48,
    "208 1.2 PureTech 75 hk":0.55, "208 1.2 PureTech 100 hk":0.58, "208 1.2 PureTech 100 hk EAT8":0.61,
    "208 1.2 PureTech 130 hk":0.62, "208 1.2 PureTech 130 hk EAT8":0.65,
    "208 1.5 BlueHDi 100 hk (diesel)":0.48,
    "e-208 50 kWh (el)":1.45, "e-208 54 kWh (el)":1.48,
    "308 1.2 PureTech 110 hk":0.62, "308 1.2 PureTech 110 hk EAT8":0.65,
    "308 1.2 PureTech 130 hk":0.65, "308 1.2 PureTech 130 hk EAT8":0.68,
    "308 1.6 PureTech 180 hk":0.78, "308 1.6 PureTech 180 hk EAT8":0.81,
    "308 1.5 BlueHDi 130 hk (diesel)":0.52, "308 PHEV 225 hk":0.48, "e-308 54 kWh (el)":1.60,
    "408 1.2 PureTech 130 hk":0.72, "408 1.2 PureTech 130 hk EAT8":0.75, "408 PHEV 225 hk":0.50, "e-408 58 kWh (el)":1.68,
    "508 1.6 PureTech 180 hk":0.80, "508 1.6 PureTech 225 hk":0.85, "508 2.0 BlueHDi 160 hk (diesel)":0.60, "508 PHEV 360 hk":0.55,
    "2008 1.2 PureTech 100 hk":0.62, "2008 1.2 PureTech 100 hk EAT8":0.65, "2008 1.2 PureTech 130 hk":0.65, "2008 1.2 PureTech 130 hk EAT8":0.68, "2008 1.2 PureTech 155 hk EAT8":0.72, "2008 1.5 BlueHDi 110 hk (diesel)":0.52, "2008 1.5 BlueHDi 130 hk (diesel)":0.55, "e-2008 50 kWh (el)":1.55, "e-2008 54 kWh (el)":1.60,
    "3008 1.2 PureTech 130 hk":0.78, "3008 1.2 PureTech 130 hk EAT8":0.81,
    "3008 1.6 PureTech 180 hk EAT8":0.90,
    "3008 1.5 BlueHDi 130 hk (diesel)":0.60, "3008 PHEV 225 hk":0.50, "e-3008 73 kWh (el)":1.65, "e-3008 97 kWh Long Range (el)":1.72,
    "5008 1.2 PureTech 130 hk":0.85, "5008 1.2 PureTech 130 hk EAT8":0.88,
    "5008 1.5 BlueHDi 130 hk (diesel)":0.65, "5008 1.5 BlueHDi 130 hk EAT8 (diesel)":0.68,
    "5008 2.0 BlueHDi 180 hk (diesel)":0.72
  },
  "Polestar": {
    "Polestar 2 Standard Range Single Motor (el)":1.60, "Polestar 2 Long Range Single Motor (el)":1.68, "Polestar 2 Long Range Dual Motor (el)":1.78,
    "Polestar 3 Long Range Dual Motor (el)":2.00, "Polestar 3 Long Range Dual Motor Performance (el)":2.10,
    "Polestar 4 Long Range Single Motor (el)":1.70, "Polestar 4 Long Range Dual Motor (el)":1.80
  },
  "Porsche": {
    "718 Cayman 2.0 300 hk":0.88, "718 Cayman S 2.5 350 hk":0.98, "718 Cayman GTS 4.0 400 hk":1.05, "718 Cayman GT4 RS 4.0 500 hk":1.20,
    "718 Boxster 2.0 300 hk":0.88, "718 Boxster S 2.5 350 hk":0.98,
    "911 Carrera 3.0 385 hk":0.95, "911 Carrera S 3.0 450 hk":1.02, "911 Carrera 4S 3.0 450 hk":1.08, "911 Turbo S 3.8 650 hk":1.30, "911 GT3 4.0 510 hk":1.15,
    "Macan 2.0 T 265 hk":0.92, "Macan S 2.9 V6 380 hk":1.05, "Macan GTS 2.9 V6 440 hk":1.12, "Macan Turbo 2.9 V6 440 hk":1.15,
    "Macan (el)":1.90, "Macan 4 (el)":1.95, "Macan Turbo (el)":2.10,
    "Panamera 2.9 V6 330 hk":1.00, "Panamera 4 E-Hybrid PHEV 462 hk":0.68, "Panamera GTS 4.0 V8 480 hk":1.22, "Panamera Turbo S E-Hybrid PHEV 700 hk":0.88,
    "Cayenne 3.0 340 hk":1.10, "Cayenne S 2.9 V6 440 hk":1.20, "Cayenne GTS 4.0 V8 460 hk":1.30, "Cayenne Turbo 4.0 V8 550 hk":1.45,
    "Cayenne E-Hybrid PHEV 462 hk":0.65, "Cayenne 3.0 Diesel 262 hk (diesel)":0.82,
    "Taycan (el)":1.95, "Taycan 4S (el)":2.05, "Taycan GTS (el)":2.10, "Taycan Turbo (el)":2.18, "Taycan Turbo S (el)":2.30,
    "Taycan Sport Turismo (el)":1.98, "Taycan 4 Cross Turismo (el)":2.05
  },
  "Renault": {
    "Twingo 1.0 65 hk":0.50, "Twingo E-Tech 27.5 kWh (el)":1.35,
    "Twingo 1.0 65 hk":0.50, "Twingo Electric (el)":1.35,
    "Clio 1.0 TCe 90 hk":0.55, "Clio 1.0 TCe 90 hk EDC":0.58,
    "Clio 1.0 TCe 100 hk":0.58, "Clio 1.0 TCe 100 hk EDC":0.61,
    "Clio 1.3 TCe 130 hk":0.62, "Clio 1.3 TCe 130 hk EDC":0.65,
    "Clio E-Tech Hybrid 145 hk":0.52, "Clio RS 1.8 T 220 hk":0.90,
    "Clio 1.5 dCi 85 hk (diesel)":0.50,
    "Megane 1.3 TCe 115 hk":0.62, "Megane 1.3 TCe 115 hk EDC":0.65,
    "Megane 1.3 TCe 140 hk":0.65, "Megane 1.3 TCe 140 hk EDC":0.68,
    "Megane E-Tech PHEV 160 hk":0.48, "Megane RS 1.8 T 280 hk":0.98,
    "Megane 1.5 dCi 110 hk (diesel)":0.52,
    "Megane E-Tech 40 kWh (el)":1.55, "Megane E-Tech 60 kWh (el)":1.62,
    "Captur 1.0 TCe 90 hk":0.65, "Captur 1.0 TCe 90 hk EDC":0.68,
    "Captur 1.3 TCe 140 hk":0.70, "Captur 1.3 TCe 140 hk EDC":0.73, "Captur E-Tech PHEV 160 hk":0.48,
    "Arkana 1.3 TCe 140 hk":0.72, "Arkana E-Tech Hybrid 145 hk":0.62,
    "Kadjar 1.3 TCe 140 hk":0.78, "Kadjar 1.5 dCi 115 hk (diesel)":0.62,
    "Koleos 2.0 dCi 175 hk (diesel)":0.88,
    "Talisman 1.3 TCe 140 hk":0.78, "Talisman E-Tech PHEV 225 hk":0.52,
    "Scenic E-Tech EV60 170hp (TU2025) (el)":1.60,
    "Austral E-Tech Hybrid 200 hk":0.68, "Austral E-Tech PHEV 300 hk":0.52,
    "Zoe R110 52 kWh (el)":1.52,
    "5 E-Tech 52kWh 150hp (el)":1.42
  },
  "Rolls-Royce": {
    "Ghost 6.75 V12 563 hk":2.00, "Ghost Extended 6.75 V12 563 hk":2.10,
    "Phantom 6.75 V12 571 hk":2.20, "Phantom Extended 6.75 V12 571 hk":2.30,
    "Wraith 6.6 V12 632 hk":2.10, "Dawn 6.6 V12 571 hk":2.05,
    "Cullinan 6.75 V12 571 hk":2.25, "Spectre (el)":2.50
  },
  "Saab": {
    "9-3 1.8 122 hk":0.75, "9-3 2.0 T 175 hk":0.85, "9-3 2.0 T Aero 250 hk":1.00, "9-3 2.8 V6 T 280 hk":1.08,
    "9-3 1.9 TiD 120 hk (diesel)":0.60, "9-3 1.9 TTiD 180 hk (diesel)":0.65,
    "9-5 2.0 T 150 hk":0.90, "9-5 2.3 T Aero 260 hk":1.08, "9-5 2.8 V6 T 300 hk":1.15
  },
  "SEAT": {
    "Ibiza 1.0 MPI 80 hk":0.55, "Ibiza 1.0 TSI 95 hk":0.58, "Ibiza 1.0 TSI 95 hk DSG":0.61,
    "Ibiza 1.0 TSI 110 hk":0.60, "Ibiza 1.0 TSI 110 hk DSG":0.63, "Ibiza FR 1.5 TSI 150 hk":0.68, "Ibiza FR 1.5 TSI 150 hk DSG":0.71,
    "Leon 1.0 TSI 90 hk":0.58, "Leon 1.5 TSI 130 hk":0.65, "Leon 1.5 TSI 130 hk DSG":0.68,
    "Leon 1.5 TSI 150 hk":0.68, "Leon 1.5 TSI 150 hk DSG":0.71,
    "Leon 2.0 TSI 190 hk":0.80, "Leon 2.0 TSI 190 hk DSG":0.83, "Leon e-Hybrid PHEV 204 hk":0.48,
    "Leon 2.0 TDI 115 hk (diesel)":0.50, "Leon 2.0 TDI 150 hk (diesel)":0.52,
    "Ateca 1.5 TSI 150 hk":0.75, "Ateca 1.5 TSI 150 hk DSG":0.78,
    "Ateca 2.0 TSI 190 hk":0.85, "Ateca 2.0 TSI 190 hk DSG":0.88, "Ateca 2.0 TSI 300 hk 4x4":0.98, "Ateca 2.0 TDI 150 hk (diesel)":0.60,
    "Tarraco 1.5 TSI 150 hk":0.88, "Tarraco 1.5 TSI 150 hk DSG":0.91,
    "Tarraco 2.0 TSI 190 hk 4x4":0.98, "Tarraco 2.0 TSI 190 hk DSG 4x4":1.01, "Tarraco 2.0 TDI 150 hk (diesel)":0.68,
    "Arona 1.0 TSI 110 hk":0.65, "Arona 1.0 TSI 110 hk DSG":0.68
  },
  "Skoda": {
    "Fabia 1.0 MPI 65 hk":0.52, "Fabia 1.0 TSI 95 hk":0.56, "Fabia 1.0 TSI 95 hk DSG":0.59,
    "Fabia 1.0 TSI 116 hk":0.60, "Fabia 1.0 TSI 116 hk DSG":0.63,
    "Fabia Monte Carlo 1.5 TSI 150 hk":0.70, "Fabia Monte Carlo 1.5 TSI 150 hk DSG":0.73,
    "Octavia 1.0 TSI 110 hk":0.65, "Octavia 1.0 TSI 110 hk DSG":0.68,
    "Octavia 1.5 TSI 150 hk":0.70, "Octavia 1.5 TSI 150 hk DSG":0.73,
    "Octavia 2.0 TSI 180 hk":0.80, "Octavia 2.0 TSI 180 hk DSG":0.83, "Octavia RS 2.0 TSI 245 hk":0.95, "Octavia RS 2.0 TSI 245 hk DSG":0.98,
    "Octavia 2.0 TDI 115 hk (diesel)":0.52, "Octavia 2.0 TDI 150 hk (diesel)":0.55, "Octavia 2.0 TDI 200 hk (diesel)":0.58,
    "Octavia iV PHEV 204 hk":0.48,
    "Superb 1.5 TSI 150 hk":0.78, "Superb 1.5 TSI 150 hk DSG":0.81,
    "Superb 2.0 TSI 200 hk":0.88, "Superb 2.0 TSI 280 hk":0.98, "Superb iV PHEV 218 hk":0.52,
    "Superb 2.0 TDI 150 hk (diesel)":0.58, "Superb 2.0 TDI 200 hk (diesel)":0.62,
    "Scala 1.0 TSI 95 hk":0.62, "Scala 1.0 TSI 95 hk DSG":0.65, "Scala 1.5 TSI 150 hk":0.68, "Scala 1.5 TSI 150 hk DSG":0.71,
    "Kamiq 1.0 TSI 95 hk":0.65, "Kamiq 1.0 TSI 110 hk":0.67, "Kamiq 1.0 TSI 110 hk DSG":0.69, "Kamiq 1.5 TSI 150 hk":0.72, "Kamiq 1.5 TSI 150 hk DSG":0.74, "Kamiq 2.0 TDI 115 hk (diesel)":0.54,
    "Karoq 1.0 TSI 116 hk":0.75, "Karoq 1.0 TSI 116 hk DSG":0.78,
    "Karoq 1.5 TSI 150 hk":0.82, "Karoq 1.5 TSI 150 hk DSG":0.85,
    "Karoq 2.0 TSI 190 hk":0.90, "Karoq 2.0 TDI 116 hk (diesel)":0.60, "Karoq 2.0 TDI 150 hk (diesel)":0.62,
    "Kodiaq 1.5 TSI 150 hk":0.88, "Kodiaq 1.5 TSI 150 hk DSG":0.91,
    "Kodiaq 2.0 TSI 190 hk":0.95, "Kodiaq 2.0 TSI 190 hk DSG":0.98, "Kodiaq RS 2.0 TSI 245 hk":1.05,
    "Kodiaq 2.0 TDI 150 hk (diesel)":0.68, "Kodiaq 2.0 TDI 200 hk (diesel)":0.72,
    "Enyaq 60 (el)":1.72, "Enyaq iV 80 (el)":1.82, "Enyaq 80x AWD (el)":1.90, "Enyaq RS (el)":2.00,
    "Elroq 50 (el)":1.60, "Elroq 85 (el)":1.65, "Elroq 85x (el)":1.75
  },
  "Smart": {
    "#1 Pure (el)":1.65, "#1 Pro (el)":1.68, "#1 Brabus (el)":1.85,
    "#3 Pro (el)":1.72, "#3 Brabus (el)":1.90
  },
  "Subaru": {
    "Impreza 2.0 150 hk":0.78, "Impreza WRX 2.5 T 268 hk":1.05, "Impreza STI 2.5 T 301 hk":1.18,
    "Legacy 2.5 173 hk":0.88, "Outback 2.5 173 hk":0.95, "Outback 2.0D 150 hk (diesel)":0.72,
    "Forester 2.0 e-BOXER Hybrid 150 hk":0.80, "Forester 2.5 184 hk":0.90,
    "XV 2.0 e-BOXER Hybrid 150 hk":0.75, "BRZ 2.4 234 hk":0.85,
    "WRX 2.4 T 268 hk":1.05
  },
  "Suzuki": {
    "Alto 1.0 66 hk":0.45, "Swift 1.0 Boosterjet 111 hk":0.55, "Swift 1.2 Hybrid MHEV 90 hk":0.50, "Swift Sport 1.4 Boosterjet 140 hk":0.75,
    "Baleno 1.2 Hybrid 90 hk":0.55, "Vitara 1.4 Boosterjet 129 hk":0.70, "Vitara 1.5 MHEV 102 hk":0.65,
    "SX4 S-Cross 1.4 Boosterjet 129 hk":0.72, "Jimny 1.5 102 hk":0.78,
    "Ignis 1.2 MHEV 83 hk":0.55, "Swace 1.8 Hybrid 122 hk":0.48, "Across PHEV 306 hk":0.55
  },
  "Tesla": {
    "Model 3 Standard Range (el)":1.45, "Model 3 Long Range AWD (el)":1.55, "Model 3 Performance (el)":1.65,
    "Model 3 Highland Long Range (el)":1.52, "Model 3 Performance (Highland) (el)":1.62,
    "Model Y Standard Range (el)":1.60, "Model Y Long Range AWD (el)":1.70, "Model Y Performance (el)":1.80,
    "Model Y Juniper Long Range (el)":1.68,
    "Model S Long Range (el)":1.70, "Model S Plaid (el)":1.90,
    "Model X Long Range (el)":2.00, "Model X Plaid (el)":2.20,
    "Cybertruck AWD (el)":2.80
  },
  "Toyota": {
    "Aygo X 1.0 72 hk":0.48,
    "Yaris 1.5 Hybrid 116 hk":0.48, "Yaris 1.5 125 hk":0.55,
    "GR Yaris 1.6 Turbo 261 hk":0.82, "GR Yaris 1.6 Turbo 300 hk Circuit":0.88,
    "Yaris Cross 1.5 Hybrid 116 hk":0.52,
    "Corolla 1.8 Hybrid 122 hk":0.55, "Corolla 2.0 Hybrid 184 hk":0.60, "Corolla GR Sport 2.0 Hybrid 197 hk":0.62,
    "Camry 2.5 Hybrid 218 hk":0.68,
    "C-HR 1.8 Hybrid 122 hk":0.62, "C-HR 2.0 Hybrid 197 hk":0.68,
    "Prius 2.5 Hybrid 223 hk":0.52, "Prius 2.0 PHEV 223 hk":0.48,
    "RAV4 2.5 Hybrid 222 hk":0.75, "RAV4 2.5 AWD-i Hybrid 222 hk":0.78, "RAV4 PHEV 306 hk":0.55, "RAV4 2.0 175 hk":0.80,
    "RAV4 2.5 D-4D 204 hk (diesel)":0.65,
    "bZ4X 71 kWh FWD (el)":1.80, "bZ4X 71 kWh AWD (el)":1.92,
    "Land Cruiser 2.8 D 204 hk (diesel)":0.95, "Land Cruiser 3.3 D 309 hk (diesel)":0.98,
    "Highlander 2.5 AWD Hybrid 248 hk":0.88,
    "Crown 2.5 PHEV 300 hk":0.58
  },
  "Volkswagen": {
    "Polo 1.0 MPI 80 hk":0.55, "Polo 1.0 TSI 95 hk":0.58, "Polo 1.0 TSI 95 hk DSG":0.61,
    "Polo 1.0 TSI 110 hk":0.62, "Polo 1.0 TSI 110 hk DSG":0.65, "Polo GTI 2.0 TSI 207 hk":0.88, "Polo GTI 2.0 TSI 207 hk DSG":0.91,
    "Golf 1.0 TSI 110 hk":0.62, "Golf 1.0 TSI 110 hk DSG":0.65,
    "Golf 1.0 eTSI 110 hk MHEV":0.60, "Golf 1.5 TSI 130 hk":0.65, "Golf 1.5 TSI 130 hk DSG":0.68,
    "Golf 1.5 eTSI 150 hk MHEV":0.62,
    "Golf GTI 2.0 TSI 245 hk":0.92, "Golf GTI Clubsport 300 hk":1.00, "Golf R 2.0 TSI 333 hk":1.08,
    "Golf 2.0 TDI 115 hk (diesel)":0.52, "Golf 2.0 TDI 150 hk (diesel)":0.55,
    "Golf eHybrid PHEV 204 hk":0.48, "Golf GTE PHEV 245 hk":0.52,
    "Passat 1.5 TSI 150 hk":0.75, "Passat 1.5 TSI 150 hk DSG":0.78,
    "Passat 2.0 TSI 190 hk":0.85, "Passat 2.0 TSI 190 hk DSG":0.88,
    "Passat 1.5 eTSI MHEV 150 hk":0.72, "Passat GTE PHEV 218 hk":0.52,
    "Passat 2.0 TDI 150 hk (diesel)":0.58, "Passat 2.0 TDI 200 hk (diesel)":0.62,
    "Arteon 2.0 TSI 190 hk":0.85, "Arteon 2.0 TSI 280 hk":0.95, "Arteon 2.0 TDI 150 hk (diesel)":0.65,
    "Tiguan 1.5 TSI 130 hk":0.78, "Tiguan 1.5 TSI 130 hk DSG":0.81,
    "Tiguan 1.5 eTSI MHEV 150 hk":0.75,
    "Tiguan 2.0 TSI 190 hk":0.88, "Tiguan 2.0 TSI 190 hk DSG":0.91, "Tiguan R 2.0 TSI 320 hk":1.02,
    "Tiguan eHybrid PHEV 245 hk":0.55, "Tiguan 2.0 TDI 150 hk (diesel)":0.62, "Tiguan 2.0 TDI 200 hk (diesel)":0.65,
    "T-Roc 1.0 TSI 110 hk":0.72, "T-Roc 1.0 TSI 110 hk DSG":0.75,
    "T-Roc 1.5 TSI 150 hk":0.78, "T-Roc 1.5 TSI 150 hk DSG":0.81,
    "T-Roc 2.0 TSI 190 hk":0.88, "T-Roc R 2.0 TSI 300 hk":1.02,
    "T-Roc 2.0 TDI 150 hk (diesel)":0.62,
    "T-Cross 1.0 TSI 95 hk":0.68, "T-Cross 1.0 TSI 95 hk DSG":0.71,
    "T-Cross 1.0 TSI 110 hk":0.72, "T-Cross 1.0 TSI 110 hk DSG":0.75,
    "Taigo 1.0 TSI 110 hk":0.70, "Taigo 1.0 TSI 110 hk DSG":0.73,
    "Touareg 3.0 V6 TSI 340 hk":1.05, "Touareg eHybrid PHEV 462 hk":0.68, "Touareg 3.0 TDI 231 hk (diesel)":0.78, "Touareg 3.0 TDI 286 hk (diesel)":0.82,
    "ID.3 45 kWh (el)":1.55, "ID.3 Pro 58 kWh (el)":1.65, "ID.3 77 kWh (el)":1.72, "ID.3 GTX Performance (el)":1.85,
    "ID.4 52 kWh (el)":1.72, "ID.4 Pro 77 kWh (el)":1.82, "ID.4 77 kWh AWD (el)":1.92, "ID.4 GTX (el)":2.00,
    "ID.5 77 kWh (el)":1.85, "ID.5 GTX (el)":2.00,
    "ID.7 77 kWh (el)":1.68, "ID.7 Tourer 77 kWh (el)":1.72, "ID.7 GTX (el)":1.80,
    "ID.Buzz 77 kWh (el)":2.00, "ID.Buzz LWB 7-sits (el)":2.10
  },
  "Volvo": {
    "S60 B3 163 hk":0.68, "S60 B4 197 hk":0.75, "S60 B5 AWD 250 hk":0.82, "S60 T8 PHEV 455 hk":0.55,
    "V60 B3 163 hk":0.70, "V60 B4 197 hk":0.78, "V60 B5 AWD 250 hk":0.85, "V60 T8 PHEV 455 hk":0.55,
    "V60 B4 D (diesel)":0.55, "V60 B5 D AWD (diesel)":0.60,
    "V60 Cross Country B4 197 hk":0.82, "V60 Cross Country B5 AWD 250 hk":0.88,
    "V70 2.0 T 203 hk":0.85, "V70 2.4 D5 163 hk (diesel)":0.65,
    "V90 B4 197 hk":0.80, "V90 B5 AWD 250 hk":0.88, "V90 B6 AWD 300 hk":0.95, "V90 T8 PHEV 455 hk":0.58,
    "V90 B4 D (diesel)":0.58, "V90 B5 D AWD (diesel)":0.62,
    "V90 Cross Country B5 AWD 250 hk":0.92, "V90 Cross Country B5 D AWD (diesel)":0.65,
    "S90 B4 197 hk":0.82, "S90 B5 AWD 250 hk":0.90, "S90 B6 AWD 300 hk":0.98, "S90 T8 PHEV 455 hk":0.58,
    "XC40 B3 163 hk":0.75, "XC40 B4 197 hk":0.80, "XC40 B5 AWD 247 hk":0.88, "XC40 T5 PHEV 262 hk":0.55,
    "XC40 B4 D (diesel)":0.60,
    "XC40 Recharge Single Motor (el)":1.75, "XC40 Recharge Twin (el)":1.90,
    "EX30 Single Motor Extended Range (el)":1.55, "EX30 Twin Motor Performance (el)":1.68,
    "EX40 Single Motor (el)":1.75, "EX40 Twin Motor (el)":1.88,
    "EC40 Single Motor (el)":1.78, "EC40 Twin Motor AWD (el)":1.90,
    "EX90 Twin Motor (el)":2.00, "EX90 Twin Motor Performance (el)":2.10,
    "XC60 B4 197 hk":0.85, "XC60 B5 AWD 250 hk":0.92, "XC60 B6 AWD 300 hk":1.00, "XC60 T6 PHEV 340 hk":0.58, "XC60 T8 PHEV 455 hk":0.60,
    "XC60 D4 FWD 190 hk (diesel)":0.62, "XC60 D5 AWD 235 hk (diesel)":0.68,
    "XC70 2.0 T5 AWD 231 hk":0.98, "XC70 D5 AWD 220 hk (diesel)":0.75,
    "XC90 B5 AWD 250 hk":1.02, "XC90 B6 AWD 300 hk":1.10, "XC90 T8 PHEV 455 hk":0.65,
    "XC90 D5 AWD 235 hk (diesel)":0.75,
    "C30 1.6 100 hk":0.62, "C30 T5 230 hk":0.98, "C70 2.0 180 hk":0.85, "EM90 (el)":2.20
  },
  "VinFast": {
    "VF7 (el)":1.88, "VF8 Standard Range (el)":1.95, "VF9 (el)":2.20
  },
  "Xpeng": {
    "G6 RWD (el)":1.70, "G6 AWD (el)":1.80, "G9 AWD Performance (el)":2.00, "P7 (el)":1.72
  },
  "Zeekr": {
    "001 WE (el)":1.68, "001 FR AWD (el)":1.85, "007 RWD (el)":1.55, "007 AWD (el)":1.65, "009 100 kWh (el)":2.10
  }
};

// ── Bränsleläge ───────────────────────────────────────
function bcSetFuelMode(mode) {
  var wasElectric = bcIsElectric;
  bcIsElectric = mode === 'electric';
  bcIsDiesel   = mode === 'diesel';

  // Aktivera rätt badge
  var badges = document.querySelectorAll('.bc-fuel-badge');
  for (var i = 0; i < badges.length; i++) badges[i].classList.remove('active');
  var active = document.querySelectorAll('.bc-fuel-badge.' + mode);
  for (var j = 0; j < active.length; j++) active[j].classList.add('active');

  var consUnit    = document.getElementById('bc-consUnit');
  var consHint    = document.getElementById('bc-consHint');
  var priceLabel  = document.getElementById('bc-priceLabel');
  var priceUnit   = document.getElementById('bc-priceUnit');
  var priceHint   = document.getElementById('bc-priceHint');
  var card3Header = document.getElementById('bc-card3Header');
  var fLabel1     = document.getElementById('bc-fLabel1');
  var fExpr1      = document.getElementById('bc-fExpr1');
  var fExpr2      = document.getElementById('bc-fExpr2');
  var rLitersLbl  = document.getElementById('bc-rLitersLabel');
  var rLitersUnit = document.getElementById('bc-rLitersUnit');
  var priceInput  = document.getElementById('bc-price');

  var priceBtn = document.getElementById('bc-priceBtn');
  var priceBtnLbl = document.getElementById('bc-priceBtnLabel');

  // Pris i SEK/l och SEK/kWh är inte utbytbara — rensa vid byte el ↔ fossilt
  if (priceInput && wasElectric !== bcIsElectric) priceInput.value = '';

  if (bcIsElectric) {
    if (consUnit)    consUnit.textContent    = 'kWh/mil';
    if (consHint)    consHint.textContent    = 'En elbil drar i genomsnitt 1,5 till 2,0 kWh per mil. Ange din bils förbrukning i kWh/mil.';
    if (priceLabel)  priceLabel.textContent  = 'Pris per kWh';
    if (priceUnit)   priceUnit.textContent   = 'SEK/kWh';
    if (priceHint)   priceHint.textContent   = 'Hemmaladdning ca 1–2 SEK/kWh · Snabbladdning ca 4–7 SEK/kWh';
    if (card3Header) card3Header.textContent = 'Laddningspris';
    if (fLabel1)     fLabel1.textContent     = 'kWh åtgång';
    if (fExpr1)      fExpr1.textContent      = 'mil × kWh/mil';
    if (fExpr2)      fExpr2.textContent      = 'kWh × SEK/kWh';
    if (rLitersLbl)  rLitersLbl.textContent  = 'Energiåtgång';
    if (rLitersUnit) rLitersUnit.textContent = 'kWh';
    if (priceInput)  priceInput.placeholder  = 't.ex. 2.50';
    if (priceBtn)    priceBtn.style.display  = '';
    if (priceBtnLbl) priceBtnLbl.textContent = 'Hämta elpris';
    // Fyll i det valda laddpriset om fältet är tomt
    // Hinner man byta tillbaka till bensin ska elpriset inte hämtas i fel läge.
    if (priceInput && !priceInput.value) setTimeout(function() { if (bcIsElectric) bcAutoFetchFuelPrice(); }, 0);
  } else if (bcIsDiesel) {
    if (consUnit)    consUnit.textContent    = 'l/10km';
    if (consHint)    consHint.innerHTML      = 'Dieselförbrukning per 10 km. Kompakt ca 0,5 &bull; mellanklass ca 0,55–0,65 &bull; SUV ca 0,65–0,80';
    if (priceLabel)  priceLabel.textContent  = 'Pris per liter (diesel)';
    if (priceUnit)   priceUnit.textContent   = 'SEK/l';
    if (card3Header) card3Header.textContent = 'Dieselpris';
    if (fLabel1)     fLabel1.textContent     = 'Liter åtgång';
    if (fExpr1)      fExpr1.textContent      = 'mil × l/10km';
    if (fExpr2)      fExpr2.textContent      = 'liter × SEK/liter';
    if (rLitersLbl)  rLitersLbl.textContent  = 'Dieselåtgång';
    if (rLitersUnit) rLitersUnit.textContent = 'liter';
    if (priceInput)  priceInput.placeholder  = 't.ex. 18.50';
    if (priceBtn)    priceBtn.style.display  = '';
    if (priceBtnLbl) priceBtnLbl.textContent = 'Hämta pris';
    // Hämta dieselpris om fältet är tomt
    var pEl = document.getElementById('bc-price');
    if (pEl && !pEl.value) setTimeout(bcFetchFuelPrice, 0);
  } else {
    if (consUnit)    consUnit.textContent    = 'l/10km';
    if (consHint)    consHint.innerHTML      = 'Fylls i automatiskt vid fordonsval &mdash; kan justeras manuellt. Liten bil ca 0,5–0,6 &bull; mellanklass ca 0,7–0,9 &bull; SUV ca 0,9–1,2';
    if (priceLabel)  priceLabel.textContent  = 'Pris per liter';
    if (priceUnit)   priceUnit.textContent   = 'SEK/l';
    if (card3Header) card3Header.textContent = 'Bränslepris';
    if (fLabel1)     fLabel1.textContent     = 'Liter åtgång';
    if (fExpr1)      fExpr1.textContent      = 'mil × l/10km';
    if (fExpr2)      fExpr2.textContent      = 'liter × SEK/liter';
    if (rLitersLbl)  rLitersLbl.textContent  = 'Bränsleåtgång';
    if (rLitersUnit) rLitersUnit.textContent = 'liter';
    if (priceInput)  priceInput.placeholder  = 't.ex. 19.50';
    if (priceBtn)    priceBtn.style.display  = '';
    if (priceBtnLbl) priceBtnLbl.textContent = 'Hämta pris';
    // Hämta bensinpris om fältet är tomt (t.ex. efter byte från el)
    if (priceInput && !priceInput.value) setTimeout(bcAutoFetchFuelPrice, 0);
  }

  // Laddningsval-chips hör bara hemma i elläget
  var chargeChips = document.getElementById('bc-chargeChips');
  if (chargeChips) chargeChips.style.display = bcIsElectric ? 'flex' : 'none';
}

// ── Ladda EV-förbrukning dynamiskt från CarAdvice ────────────────
// v2 (2026-12-04): svaret bär rangeKm — en gammal cache utan räckvidd läses inte.
var BC_EV_CACHE_KEY = 'bc_ev_cache_v5';
// WLTP-räckvidd (km) per märke och modellnyckel ur CarAdvice. Laddstoppen planeras på den
// valda bilens räckvidd; saknas den (statisk fallback-bil) gäller BC_STOPS_RANGE_KM.
// MG ZS EV Standard Range saknas hos CarAdvice: 49 kWh användbart och 320 km enligt ev-database.
var BC_EV_RANGE = { "MG": { "MG ZS EV Standard Range 51 kWh från 2022 (el)": 320 } };
var BC_EV_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 timmar

function bcLoadEvConsumption() {
  // Försök läsa från localStorage-cache först
  try {
    var cached = localStorage.getItem(BC_EV_CACHE_KEY);
    if (cached) {
      var obj = JSON.parse(cached);
      if (Date.now() - obj.ts < BC_EV_CACHE_TTL) {
        bcApplyEvData(obj.data);
        return;
      }
    }
  } catch(e) {}

  fetch('https://caradvice.onrender.com/api/ev-consumption')
    .then(function(r) { return r.json(); })
    .then(function(list) {
      try { localStorage.setItem(BC_EV_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: list })); } catch(e) {}
      bcApplyEvData(list);
    })
    .catch(function() { /* API otillgänglig — statisk DB räcker */ });
}

// CarAdvice räknar förbrukningen som användbart batteri / WLTP-räckvidd, alltså utan det som försvinner i
// laddningen. Man betalar för den energin också. Med 15 % påslag hamnar talen på tillverkarnas
// WLTP-värden: MG ZS EV 44,5 kWh 1,62 -> 1,86 (uppgivet 1,86), Model 3 RWD 1,12 -> 1,29 (1,30-1,32).
var BC_LADDFORLUST = 1.15;

// Samma bil med olika namn i den statiska listan och hos CarAdvice. Till vänster namnet som viks in,
// till höger det gemensamma. Bara bilar med samma batteri och drivning hör hemma här;
// övriga hittas av bcBilOrd, som bortser från "EV" ("MG5 EV Long Range" = "MG5 Long Range").
var BC_BIL_ALIAS = {
  'mg4 long range 64 kwh': 'mg4 long range', 'mg4 standard 51 kwh': 'mg4 standard range',
  'mg4 extended 77 kwh': 'mg4 extended range', 'mg4 xpower awd': 'mg4 xpower',
  // CarAdvices "MG ZS EV" utan tillägg är Long Range (72,6 kWh, 440 km)
  'mg zs': 'mg zs long range', 'mg zs long range 72 6 kwh fran 2022': 'mg zs long range',
  'mg zs standard range 51 kwh fran 2022': 'mg zs standard range', 'mg zs 44 5 kwh 2019 2021': 'mg zs 44 5 kwh',
  // Namn utan version hos CarAdvice, när batteri och räckvidd visar vilken bil det är
  'byd dolphin': 'byd dolphin 60 kwh', 'byd seal': 'byd seal 82 kwh rwd', 'fiat 500e': 'fiat 500e 42 kwh',
  'hyundai kona': 'hyundai kona 65 kwh', 'kia niro': 'kia niro 65 kwh', 'mercedes benz eqc': 'mercedes benz eqc 400 4matic',
  'polestar 2': 'polestar polestar 2 long range single motor', 'polestar 4': 'polestar polestar 4 long range single motor',
  'renault zoe': 'renault zoe r110 52 kwh', 'tesla model 3': 'tesla model 3 rwd highland', 'volvo ex60': 'volvo ex60 p12 awd',
  // Samma version under två namn
  'ds automobiles ds 3 e tense': 'ds ds 3 e tense',
  'nio el6 standard range': 'nio el6 75 kwh', 'nio el6 long range': 'nio el6 100 kwh', 'nio el8 long range': 'nio el8 100 kwh',
  'nio et5 standard range': 'nio et5 75 kwh standard range', 'nio et5 long range': 'nio et5 100 kwh long range',
  'kia ev6 long range 2wd': 'kia ev6 long range 2wd 84 kwh', 'kia ev6 long range awd': 'kia ev6 long range awd 84 kwh',
  'kia ev6 standard range 2wd': 'kia ev6 standard range 63 kwh', 'kia ceed sw phev': 'kia ceed sportswagon phev',
  'toyota prius phev': 'toyota prius plug in', 'toyota rav4 phev': 'toyota rav4 plug in',
  'volvo s60 phev': 'volvo s60 t8', 'volvo v60 phev': 'volvo v60 t6', 'volvo v90 phev': 'volvo v90 t8',
  'volvo xc60 phev': 'volvo xc60 t8', 'volvo xc90 phev': 'volvo xc90 t8'
};
function bcDubblettNyckel(brand, model) {
  var n = bcBilOrd(brand, model).join(' ');
  return BC_BIL_ALIAS[n] || n;
}

// "ID.4" bredvid "ID.4 Pro 77 kWh" säger inte vilken bil det är. Sådana namn visas med batteriet
// ur CarAdvice. Bara etiketten ändras, så sökning och sparade val hittar bilen som förut.
var BC_EV_ETIKETT = {};
function bcMarkBatteri(batteri) {
  Object.keys(batteri).forEach(function(b) {
    var rader = Object.keys(BC_CAR_DB[b] || {}).filter(function(m) { return bcModellensBransle(m) === 'electric'; });
    Object.keys(batteri[b]).forEach(function(m) {
      if (/kwh/i.test(m)) return;
      var start = bcBilOrd('', m).join(' ') + ' ';
      var fler = rader.some(function(r) { return r !== m && bcBilOrd('', r).join(' ').indexOf(start) === 0; });
      if (fler) BC_EV_ETIKETT[m] = m.replace(/\s*\(el\)\s*$/i, '') + ' ' + Math.round(batteri[b][m] * 10) / 10 + ' kWh';
    });
  });
}

function bcApplyEvData(list) {
  var BRAND_MAP = {
    'Abarth':'Abarth','Alfa':'Alfa Romeo','Alpine':'Alpine',
    'Audi':'Audi','BMW':'BMW','BYD':'BYD',
    'Cadillac':'Cadillac',
    'Citroën':'Citroën','Citroen':'Citroën','CitroÃ«n':'Citroën',
    'CUPRA':'Cupra','Cupra':'Cupra',
    'Dacia':'Dacia','DS':'DS','Fiat':'Fiat','Ford':'Ford',
    'Genesis':'Genesis','Honda':'Honda','Hyundai':'Hyundai',
    'Jaguar':'Jaguar','Jeep':'Jeep','Kia':'Kia',
    'Lancia':'Lancia','Lexus':'Lexus','Lotus':'Lotus','Lucid':'Lucid',
    'Maserati':'Maserati','Mazda':'Mazda',
    'Mercedes-Benz':'Mercedes-Benz','Mercedes':'Mercedes-Benz',
    'MG':'MG','MG4':'MG','MG5':'MG',
    'MINI':'Mini','Mini':'Mini',
    'Mitsubishi':'Mitsubishi','NIO':'Nio','Nio':'Nio',
    'Nissan':'Nissan','Opel':'Opel','Peugeot':'Peugeot',
    'Polestar':'Polestar','Porsche':'Porsche','Renault':'Renault',
    'Rolls-Royce':'Rolls-Royce',
    'SEAT':'SEAT','Seat':'SEAT',
    'Skoda':'Skoda','Škoda':'Skoda','Å koda':'Skoda',
    'Smart':'Smart','Subaru':'Subaru','Suzuki':'Suzuki','Tesla':'Tesla',
    'Toyota':'Toyota','VinFast':'VinFast',
    'Volkswagen':'Volkswagen','VW':'Volkswagen',
    'Volvo':'Volvo','XPENG':'Xpeng','Xpeng':'Xpeng',
    'Zeekr':'Zeekr'
  };
  var PREFIX_IN_MODEL = { 'MG4':true,'MG5':true };
  var TWO_WORD = { 'Land Rover':'Land Rover','Alfa Romeo':'Alfa Romeo','Range Rover':'Land Rover','Rolls-Royce':'Rolls-Royce' };

  // Bilarna som redan finns: samma bil under ett annat namn ska uppdateras, inte ligga två gånger.
  var finns = {};
  Object.keys(BC_CAR_DB).forEach(function(b) {
    Object.keys(BC_CAR_DB[b]).forEach(function(m) {
      if (bcModellensBransle(m) === 'electric') finns[bcDubblettNyckel(b, m)] = m;
    });
  });

  var added = 0, batteri = {};
  list.forEach(function(entry) {
    var name = (entry.carName || '').trim();
    if (!name || !entry.kwhPerMil) return;
    var kwh = Math.round(entry.kwhPerMil * BC_LADDFORLUST * 100) / 100;
    if (kwh < 0.8 || kwh > 4) return;                 // fel i datan, ingen bil drar så
    var parts = name.split(' ');
    var brand = null, modelParts = null;

    if (parts.length >= 2) {
      var two = parts[0] + ' ' + parts[1];
      if (TWO_WORD[two]) { brand = TWO_WORD[two]; modelParts = parts.slice(2); }
    }
    if (!brand && BRAND_MAP[parts[0]]) {
      brand = BRAND_MAP[parts[0]];
      modelParts = PREFIX_IN_MODEL[parts[0]] ? parts : parts.slice(1);
    }
    if (!brand || !modelParts || !modelParts.length) return;

    var model = modelParts.join(' ').replace(/\s*\(el\)\s*$/i, '').trim() + ' (el)';
    // MG-modeller heter "MG ..." i den statiska databasen ("MG ZS EV", "MG4 EV") —
    // normalisera API-namnen likadant så listan inte blandar "IM5..." och "MG..."
    if (brand === 'MG' && model.indexOf('MG') !== 0) model = 'MG ' + model;
    var nyckel = bcDubblettNyckel(brand, model);
    if (finns[nyckel]) model = finns[nyckel]; else finns[nyckel] = model;
    // Räckvidden sparas även när förbrukningen redan fanns i den statiska basen
    if (entry.rangeKm > 0) {
      if (!BC_EV_RANGE[brand]) BC_EV_RANGE[brand] = {};
      BC_EV_RANGE[brand][model] = entry.rangeKm;
    }
    if (entry.batteryKwh > 0) (batteri[brand] = batteri[brand] || {})[model] = entry.batteryKwh;
    if (!BC_CAR_DB[brand]) BC_CAR_DB[brand] = {};
    if (BC_CAR_DB[brand][model] !== kwh) { BC_CAR_DB[brand][model] = kwh; added++; }
  });
  bcMarkBatteri(batteri);
  if (added > 0) bcInitBrands();
}

// ── Ladda bensin/diesel/hybrid-förbrukning dynamiskt från CarAdvice ──
// Servern (ice_consumption-tabellen) är källan framåt — den statiska BC_CAR_DB
// är fallback när API:et inte svarar. Samma mönster som EV-laddningen ovan.
var BC_ICE_CACHE_KEY = 'bc_ice_cache';
var BC_ICE_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 timmar

function bcLoadIceConsumption() {
  try {
    var cached = localStorage.getItem(BC_ICE_CACHE_KEY);
    if (cached) {
      var obj = JSON.parse(cached);
      if (Date.now() - obj.ts < BC_ICE_CACHE_TTL) {
        bcApplyIceData(obj.data);
        return;
      }
    }
  } catch(e) {}

  fetch('https://caradvice.onrender.com/api/ice-consumption')
    .then(function(r) { return r.json(); })
    .then(function(list) {
      try { localStorage.setItem(BC_ICE_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: list })); } catch(e) {}
      bcApplyIceData(list);
    })
    .catch(function() { /* API otillgänglig — statisk DB räcker */ });
}

function bcApplyIceData(list) {
  if (!list || !list.forEach) return;
  // Märket i carName är alltid en exakt BC_CAR_DB-nyckel (datat genererades ur samma DB) —
  // matcha längsta nyckelprefix så tvåordsmärken som "Alfa Romeo" och "Land Rover" fungerar
  var brands = Object.keys(BC_CAR_DB);
  var added = 0;
  list.forEach(function(entry) {
    var name = (entry.carName || '').trim();
    if (!name || !entry.literPerMil) return;
    var brand = null;
    for (var i = 0; i < brands.length; i++) {
      if (name.indexOf(brands[i] + ' ') === 0 && (!brand || brands[i].length > brand.length)) {
        brand = brands[i];
      }
    }
    if (!brand) brand = name.split(' ')[0]; // nytt märke från servern
    var variant = name.slice(brand.length).trim();
    if (!variant) return;
    // Servern skickar drivmedel som eget fält; UI:t läser "(diesel)"-suffix ur namnet
    if (entry.fuel === 'diesel' && variant.indexOf('(diesel)') === -1) variant += ' (diesel)';
    if (!BC_CAR_DB[brand]) BC_CAR_DB[brand] = {};
    if (!BC_CAR_DB[brand][variant]) { BC_CAR_DB[brand][variant] = entry.literPerMil; added++; }
  });
  if (added > 0) bcInitBrands();
}


// ── Märkesemblem i märkesväljaren ────────────────────────────
// Emblemen och den kurerade kartan kommer från Elbilsladdnings ev-app.js, som ÄGER dem.
// Filerna serveras av CarAdvice (samma värd som den här filen) - ingen hotlinkning till
// Wikimedia, sidan ska inte få ett tredjepartsberoende i sidladdningen.
//
// KARTAN ÄR KURERAD, inte härledd ur namnet: 'Mercedes-Benz' pekar på filen 'mercedes',
// och ett namnbaserat uppslag missar den. Peugeot, Hyundai, Porsche med flera kom 2026-12-25 ur
// Simple Icons (CC0). Fem av märkena i listan har monogram: Alfa Romeo, Jaguar och Land Rover togs
// bort ur samlingen när tillståndet inte gick att bekräfta, och för Genesis och Lotus finns
// inget fritt emblem. Abarth, Lancia, Xpeng och Zeekr är public domain på Wikimedia Commons,
// alla utom Lancia beskurna till symbolen.
var BC_MARKESEMBLEM = {
  "Mercedes-Benz": "mercedes", "Volkswagen": "volkswagen", "BMW": "bmw", "Škoda": "skoda",
  "Ford": "ford", "MG": "mg", "Audi": "audi", "Smart": "smart", "Tesla": "tesla",
  "Citroën": "citroen", "Kia": "kia", "Volvo": "volvo", "Toyota": "toyota",
  "Renault": "renault", "Opel": "opel", "BYD": "byd", "CUPRA": "cupra", "Mini": "mini",
  "NIO": "nio", "Polestar": "polestar", "Subaru": "subaru", "Alpine": "alpine",
  "Geely": "geely", "Jeep": "jeep", "KGM": "kgm", "VinFast": "vinfast", "Fiat": "fiat",
  "Dacia": "dacia", "Honda": "honda", "JAC": "jac", "Mitsubishi": "mitsubishi",
  "Rolls-Royce": "rollsroyce",  "Lexus": "lexus", 
   "GWM": "gwm",  
    "Nissan": "nissan", "Mazda": "mazda", "Suzuki": "suzuki",
     
  "Peugeot": "peugeot", "Hyundai": "hyundai", "Porsche": "porsche", "SEAT": "seat",
  "DS": "ds", "DS Automobiles": "ds", "Cadillac": "cadillac", "Maserati": "maserati",
  "Lucid": "lucid", "Saab": "saab", "Bentley": "bentley", "Ferrari": "ferrari",
  "Chevrolet": "chevrolet", "Chrysler": "chrysler", "Infiniti": "infiniti",
  "Lamborghini": "lamborghini", "Aston Martin": "astonmartin",
  "Xpeng": "xpeng", "Zeekr": "zeekr", "Abarth": "abarth", "Lancia": "lancia",
  "Mercedes": "mercedes"
};
var BC_MARKESFARG = {
  "Tesla": "#e11d48", "BMW": "#0ea5e9", "Mercedes-Benz": "#94a3b8", "Volkswagen": "#3b82f6",
  "Audi": "#ef4444", "Volvo": "#60a5fa", "Polestar": "#e2e8f0", "Kia": "#f43f5e",
  "Hyundai": "#38bdf8", "Škoda": "#22c55e", "Porsche": "#eab308", "Renault": "#facc15",
  "Peugeot": "#3b82f6", "Citroën": "#ef4444", "Opel": "#f59e0b", "Ford": "#2563eb",
  "Toyota": "#dc2626", "Nissan": "#f87171", "MG": "#f43f5e", "BYD": "#ef4444",
  "Mini": "#fbbf24", "Fiat": "#a3e635", "CUPRA": "#f97316", "Smart": "#facc15",
  "Lexus": "#cbd5e1", "Mazda": "#60a5fa", "Honda": "#f87171", "Subaru": "#818cf8",
  "Dacia": "#4ade80", "Jeep": "#a3e635", "Alpine": "#38bdf8", "XPENG": "#22d3ee"
};
// Reservfärger för märken utan egen. Samma palett som Elbilsladdning.
var BC_EMBLEM_RESERV = ['#3b82f6', '#22c55e', '#f59e0b', '#818cf8', '#ec4899',
                        '#14b8a6', '#f97316', '#a78bfa', '#06b6d4', '#84cc16'];
var BC_EMBLEM_BAS = 'https://caradvice.onrender.com/ev-emblem/';

// Nyckeln normaliseras åt BÅDA håll: Bilresa skriver 'Skoda' och 'Cupra' där kartan har
// 'Škoda' och 'CUPRA'. Utan det tappade sju märken sitt emblem.
function bcEmblemNyckel(marke) {
  var s = String(marke || '');
  if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}
var BC_EMBLEM_SLUG = {}, BC_EMBLEM_FARG = {};
(function() {
  for (var k in BC_MARKESEMBLEM) if (BC_MARKESEMBLEM.hasOwnProperty(k))
    BC_EMBLEM_SLUG[bcEmblemNyckel(k)] = BC_MARKESEMBLEM[k];
  for (var f in BC_MARKESFARG) if (BC_MARKESFARG.hasOwnProperty(f))
    BC_EMBLEM_FARG[bcEmblemNyckel(f)] = BC_MARKESFARG[f];
})();

function bcMarkesfarg(marke) {
  var n = bcEmblemNyckel(marke);
  if (BC_EMBLEM_FARG[n]) return BC_EMBLEM_FARG[n];
  var sum = 0;
  for (var i = 0; i < marke.length; i++) sum += marke.charCodeAt(i);
  return BC_EMBLEM_RESERV[sum % BC_EMBLEM_RESERV.length];
}

// Monogrammet: initialer, samma regel som Elbilsladdning.
function bcEmblemText(marke) {
  if (/^[A-ZÅÄÖ&]{2,4}$/.test(marke)) return marke.slice(0, 3);
  var ord = marke.split(/[\s-]+/).filter(Boolean);
  if (ord.length > 1) return (ord[0][0] + ord[1][0]).toUpperCase();
  return marke.slice(0, 2).toUpperCase();
}

/**
 * Ritar emblemet för valt märke i märkesväljaren.
 *
 * Plattan läggs ABSOLUT i den befintliga .bc-input-wrap (som redan är position:relative),
 * och select:en får extra vänsterpadding. Select:en flyttas alltså INTE och byts inte ut:
 * tangentbord, mobilens egen väljare och skärmläsare fungerar precis som förut. Plattan är
 * pointer-events:none, sa ett klick pa den oppnar listan som vanligt.
 */
function bcRenderBrandEmblem() {
  var sel = document.getElementById('bc-brand');
  if (!sel || !sel.parentNode) return;
  bcInjectEffectStyles();
  var wrap = sel.parentNode;
  var box = document.getElementById('bc-brandEmblem');
  if (!box) {
    box = document.createElement('span');
    box.id = 'bc-brandEmblem';
    box.setAttribute('aria-hidden', 'true');
    wrap.insertBefore(box, sel);
  }
  var marke = sel.value;
  if (!marke) { wrap.classList.remove('bc-has-emblem'); box.innerHTML = ''; return; }
  wrap.classList.add('bc-has-emblem');
  var slug = BC_EMBLEM_SLUG[bcEmblemNyckel(marke)];
  if (slug) {
    box.className = 'bc-emblem bc-emblem-bild';
    box.removeAttribute('style');
    box.innerHTML = '<img src="' + BC_EMBLEM_BAS + slug + '.svg" alt="" loading="lazy">';
  } else {
    box.className = 'bc-emblem';
    box.style.setProperty('--emblem', bcMarkesfarg(marke));
    box.textContent = bcEmblemText(marke);
  }
}


// ── Drivmedelsfilter: bara det valda branslets bilar syns ─────
// Drivmedlet star i modellnamnet ("(el)" / "(diesel)", annars bensin) - samma suffix som
// bcOnModelChange redan laser. Filtret galler BADE markeslistan och modellistan: valjer man
// El finns Abarth inte kvar att valja fel pa, och valjer man Diesel kortas Volkswagens 72
// modeller till de nio som faktiskt gar pa diesel.
function bcModellensBransle(namn) {
  var s = String(namn || '');
  if (s.indexOf('(el)') !== -1) return 'electric';
  if (s.indexOf('(diesel)') !== -1) return 'diesel';
  return 'petrol';
}

function bcValtBransle() {
  return bcIsElectric ? 'electric' : bcIsDiesel ? 'diesel' : 'petrol';
}

// "A4" fore "A10", "3-serie" fore "20-serie": sifferdelar jamfors som tal, inte tecken.
function bcJamforNamn(a, b) {
  try { return String(a).localeCompare(String(b), 'sv', { numeric: true }); }
  catch (e) { return a < b ? -1 : a > b ? 1 : 0; }
}

function bcModellerForBransle(marke, bransle) {
  var rader = BC_CAR_DB[marke];
  if (!rader) return [];
  return Object.keys(rader)
    .filter(function(m) { return bcModellensBransle(m) === bransle; })
    .sort(bcJamforNamn);
}

function bcMarkenForBransle(bransle) {
  return Object.keys(BC_CAR_DB)
    .filter(function(m) { return bcModellerForBransle(m, bransle).length > 0; })
    .sort(bcJamforNamn);
}

// Modellfamiljen = rubriken modellistan grupperas under ("Golf", "3-serie", "Model 3").
// Forsta ordet racker nastan alltid. Tre undantag finns med FLIT:
//   BMW         - 320i/118d/M135i ar samma serie; utan regeln blir 108 modeller 61 grupper
//   Range Rover - tre ord, annars hamnar Evoque, Sport och basmodellen i samma hog
//   Model/Mazda/DS - forsta ordet ar ett markesord, siffran efter ar sjalva modellen
var BC_FAMILJ_TVAORD = { 'model': 1, 'mazda': 1, 'ds': 1, 'grand': 1 };

function bcModellfamilj(marke, namn) {
  var bas = String(namn || '').replace(/\s*\((el|diesel|hybrid)\)\s*$/i, '').trim();
  var delar = bas.split(/\s+/);
  var forsta = delar[0] || bas;
  if (marke === 'BMW') {
    var serie = forsta.match(/^M?(\d)\d{2}[a-zA-Z]*$/) || forsta.match(/^M(\d)$/);
    if (serie) return serie[1] + '-serie';
  }
  if (forsta === 'Range' && delar[1] === 'Rover') {
    return /^[A-Za-zÅÄÖåäö-]{3,}$/.test(delar[2] || '') ? 'Range Rover ' + delar[2] : 'Range Rover';
  }
  if (delar.length > 1 && BC_FAMILJ_TVAORD[forsta.toLowerCase()]
      && /^[0-9A-Za-zÅÄÖ]{1,2}$/.test(delar[1])) {
    return forsta + ' ' + delar[1];
  }
  return forsta;
}

// Suffixet "(el)"/"(diesel)" ar redan sagt av bransleknapparna - visa det inte igen i listan.
// VARDET behaller suffixet: bcOnModelChange laser drivmedlet ur det.
function bcModellEtikett(namn) {
  if (Object.prototype.hasOwnProperty.call(BC_EV_ETIKETT, namn)) return BC_EV_ETIKETT[namn];
  return String(namn || '').replace(/\s*\((el|diesel)\)\s*$/i, '');
}

// Knapparna Bensin/Diesel/El sag ut som en statusskylt sa lange de bara speglade valet.
// Nu STYR de listorna, och da behover de en rad som sager det. Raden skrivs harifran och
// inte i HTML-blocket: WordPress-sidan ar en manuell kopia, JS-filen uppdaterar sig sjalv.
function bcRenderFuelHint() {
  var rad = document.querySelector ? document.querySelector('.bc-fuel-badges') : null;
  if (!rad || document.getElementById('bc-fuelHint')) return;
  bcInjectEffectStyles();
  var p = document.createElement('p');
  p.id = 'bc-fuelHint';
  p.className = 'bc-fuel-hint';
  p.textContent = 'Välj drivmedel — märkes- och modellistan visar bara bilar som går på det.';
  if (rad.insertAdjacentElement) rad.insertAdjacentElement('afterend', p);
}


/**
 * Emblemrutan ovanfor markeslistan - alla marken syns INNAN man valt nagot.
 *
 * Select:en ar kvar och ar fortfarande sanningen: rutan sätter dess varde och skickar ett
 * change-event, sa all befintlig logik (modellista, drivmedelslage, sparade val) kors precis
 * som nar man valjer i listan. Knapparna ar riktiga <button> och alltsa tabbbara.
 *
 * Rutan ar HOGDBEGRANSAD och scrollar. 51 marken i ett oppet rutnat blev 250 px hogt och tog
 * over formularet; tre rader racker for att visa att den gar att blaadra i.
 *
 * NAR ETT MARKE ar valt falls rutan ihop: select:en direkt under sager redan "Volvo" med
 * emblem, sa rutnatet skulle bara upprepa svaret och skjuta ner resten av formularet.
 * Knappen "Byt marke" fallar ut den igen.
 */
var bcMarkesrutanOppen = false;

function bcRenderBrandGrid() {
  var sel = document.getElementById('bc-brand');
  if (!sel || !sel.parentNode || !sel.parentNode.parentNode) return;
  bcInjectEffectStyles();
  var falt = sel.parentNode.parentNode;          // .bc-field runt .bc-input-wrap
  var box = document.getElementById('bc-brandGrid');
  if (!box) {
    box = document.createElement('div');
    box.id = 'bc-brandGrid';
    box.className = 'bc-brand-grid';
    // Rutnatet laggs FORE tvakolumnsraden, inte inuti markesfaltet. Lag det i faltet trycktes
    // markets lista ned under rutnatet medan modellens lag kvar hogst upp i sin kolumn:
    // uppmatt 209 px isar pa 1100 px skarm, vilket ar precis vad man ser som "olika hojd".
    // Rutnatet ar dessutom brett till sin natur och hor inte hemma i en halv kolumn.
    var rad = falt.closest ? falt.closest('.bc-two-col') : null;
    if (rad && rad.parentNode) rad.parentNode.insertBefore(box, rad);
    else falt.insertBefore(box, sel.parentNode);   // reserv om markupen ser annorlunda ut
    box.addEventListener('click', function(e) {
      var knapp = e.target.closest ? e.target.closest('.bc-brand-chip') : null;
      if (!knapp) return;
      sel.value = knapp.getAttribute('data-marke');
      bcMarkesrutanOppen = false;                // valt marke = ihopfalld ruta
      // Samma vag som ett vanligt listval: change-eventet driver resten av formularet.
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  // innerHTML och inte childNodes: rutnatet byggs om i ett svep, och childNodes finns inte
  // i alla varden (testets DOM-stubb saknar den). Nyckeln gor att det byggs om nar det
  // FAKTISKT andrats - vid branslebyte, och nar API-data lagt till nya marken.
  var marken = bcMarkenForBransle(bcValtBransle());
  var nyckel = bcValtBransle() + '|' + marken.join(',');
  if (box._bcNyckel !== nyckel) {
    box._bcNyckel = nyckel;
    var html = '';
    marken.forEach(function(m) {
      var slug = BC_EMBLEM_SLUG[bcEmblemNyckel(m)];
      var inre = slug
        ? '<span class=\'bc-emblem bc-emblem-bild\'><img src=\'' + BC_EMBLEM_BAS + slug + '.svg\' alt=\'\' loading=\'lazy\'></span>'
        : '<span class=\'bc-emblem\' style=\'--emblem:' + bcMarkesfarg(m) + '\'>' + bcEmblemText(m) + '</span>';
      html += '<button type=\'button\' class=\'bc-brand-chip\' data-marke=\'' + m + '\' title=\'' + m + '\' aria-label=\'' + m + '\'>'
        + inre + '<span class=\'bc-brand-namn\'>' + m + '</span></button>';
    });
    box.innerHTML = html;
  }
  bcMarkesvagg(box);
  var valt = sel.value;
  var knappar = box.querySelectorAll ? box.querySelectorAll('.bc-brand-chip') : [];
  var valdKnapp = null;
  for (var i = 0; i < knappar.length; i++) {
    var ar = knappar[i].getAttribute('data-marke') === valt;
    if (ar) valdKnapp = knappar[i];
    if (knappar[i].classList) knappar[i].classList.toggle('vald', ar);
    knappar[i].setAttribute('aria-pressed', ar ? 'true' : 'false');
  }
  var visa = !valt || bcMarkesrutanOppen;
  box.style.display = visa ? '' : 'none';
  bcRenderBrandToggle(box, valt, visa);
  // Rutan visar tre rader at gangen och ar alfabetisk, sa ett valt Volvo laag utanfor vyn
  // och markeringen syntes inte alls. block:'nearest' rullar bara nar det behovs, och
  // rullar INTE sidan - bara rutan.
  if (visa && valdKnapp && valdKnapp.scrollIntoView) {
    try { valdKnapp.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
  }
}

// "Byt marke"-knappen: enda vagen tillbaka till rutnatet nar det fallts ihop.
// Den ligger mellan rutnatet och select:en och syns bara nar ett marke ar valt.
function bcRenderBrandToggle(box, valt, visa) {
  var knapp = document.getElementById('bc-brandToggle');
  if (!knapp) {
    knapp = document.createElement('button');
    knapp.id = 'bc-brandToggle';
    knapp.type = 'button';
    knapp.className = 'bc-brand-toggle';
    knapp.addEventListener('click', function() {
      bcMarkesrutanOppen = !bcMarkesrutanOppen;
      bcRenderBrandGrid();
    });
    if (box.insertAdjacentElement) box.insertAdjacentElement('afterend', knapp);
  }
  knapp.style.display = valt ? '' : 'none';
  knapp.textContent = visa ? 'Dölj märkeslistan' : 'Byt märke';
}

// ── Dropdown: märken ──────────────────────────────────
// Listan visar bara marken som har en bil av det valda branslet. Ett redan valt marke
// behalls om det overlever filtret - select.value nollstalls nar optionerna tas bort,
// sa det maste sattas tillbaka explicit.
function bcInitBrands() {
  var sel = document.getElementById('bc-brand');
  if (!sel) return;
  var forra = sel.value;
  var marken = bcMarkenForBransle(bcValtBransle());
  while (sel.options.length > 1) sel.remove(1);
  marken.forEach(function(b) {
    var o = document.createElement('option');
    o.value = o.textContent = b;
    sel.appendChild(o);
  });
  // Ett sparat val kan redan ligga i select:en nar listan fyllts.
  sel.value = marken.indexOf(forra) !== -1 ? forra : '';
  bcRenderBrandEmblem();
  bcRenderBrandGrid();
}

// Modellistan for ett marke, delad i optgroups per modellfamilj.
// Gruppering ar en vinst forst nar listan ar lang OCH har mer an en familj - Teslas fem
// bensinmodeller finns inte, och Abarths fem skulle bara fa en rubrik att lasa forbi.
function bcFyllModeller(brand, behall) {
  var modelSel = document.getElementById('bc-model');
  if (!modelSel) return;
  modelSel.innerHTML = '<option value="">Välj modell...</option>';
  var modeller = brand ? bcModellerForBransle(brand, bcValtBransle()) : [];
  var familjer = {}, ordning = [];
  modeller.forEach(function(m) {
    var f = bcModellfamilj(brand, m);
    if (!familjer[f]) { familjer[f] = []; ordning.push(f); }
    familjer[f].push(m);
  });
  ordning.sort(bcJamforNamn);
  var gruppera = modeller.length > 8 && ordning.length > 1;
  ordning.forEach(function(f) {
    var mal = modelSel;
    if (gruppera) {
      var grupp = document.createElement('optgroup');
      grupp.label = f;
      modelSel.appendChild(grupp);
      mal = grupp;
    }
    familjer[f].forEach(function(m) {
      var o = document.createElement('option');
      o.value = m;
      o.textContent = bcModellEtikett(m);
      mal.appendChild(o);
    });
  });
  modelSel.disabled = modeller.length === 0;
  modelSel.value = (behall && modeller.indexOf(behall) !== -1) ? behall : '';
}

function bcOnBrandChange() {
  bcMarkesrutanOppen = false;                    // valt marke = ihopfalld markesruta
  bcRenderBrandEmblem();
  bcRenderBrandGrid();
  var brand    = document.getElementById('bc-brand').value;
  var modelSel = document.getElementById('bc-model');
  document.getElementById('bc-cons').value = '';
  // Ingen bcSetFuelMode('petrol') har langre: bransleknapparna AGER lage och filter, och
  // ett markesbyte inom "El" ska inte kasta tillbaka hela formularet till bensin.
  if (!brand) {
    modelSel.innerHTML = '<option value="">Välj modell...</option>';
    modelSel.disabled = true;
    modelSel.value = '';
    return;
  }
  bcFyllModeller(brand, '');
}

// Bransleknapparna byter BADE lage och urval. Ett marke eller en modell som inte finns i
// det nya branslet faller bort - och da maste forbrukningen tomas, annars star en
// dieselsiffra kvar under en elbil.
function bcApplyFuelFilter() {
  var sel      = document.getElementById('bc-brand');
  var modelSel = document.getElementById('bc-model');
  if (!sel || !modelSel) return;
  var forraMarke = sel.value, forraModell = modelSel.value;
  bcInitBrands();
  var brand = sel.value;
  if (!brand) {
    modelSel.innerHTML = '<option value="">Välj modell...</option>';
    modelSel.disabled = true;
    modelSel.value = '';
    if (forraMarke) bcTomForbrukning();
    return;
  }
  var behall = bcModellensBransle(forraModell) === bcValtBransle() ? forraModell : '';
  bcFyllModeller(brand, behall);
  if (forraModell && !modelSel.value) bcTomForbrukning();
}

function bcTomForbrukning() {
  var cons = document.getElementById('bc-cons');
  if (cons) cons.value = '';
}

function bcOnModelChange() {
  var brand = document.getElementById('bc-brand').value;
  var model = document.getElementById('bc-model').value;
  if (!brand || !model) return;
  var val   = BC_CAR_DB[brand][model];
  var field = document.getElementById('bc-cons');
  field.value = val;
  if (model.indexOf('(el)') !== -1) {
    field.placeholder = 't.ex. 1.75';
    bcSetFuelMode('electric');
  } else if (model.indexOf('(diesel)') !== -1) {
    field.placeholder = 't.ex. 0.55';
    bcSetFuelMode('diesel');
  } else {
    field.placeholder = 't.ex. 0.85';
    bcSetFuelMode('petrol');
  }
  bcRitaSnabb();
}

// ── Beskriv bilen med egna ord (vektorsökning i CarAdvice) ──
// Märke och modell är två rullistor med hundratals rader. Här skriver man i stället vad man
// letar efter ("snål familjebil", "Golf diesel", "elbil med lång räckvidd") och får de bilar
// vars profil ligger närmast, ur samma tabeller som listorna fylls från. Ett klick väljer
// bränsle, märke och modell precis som bränsleknapparna och listorna gör. Svarar inte
// CarAdvice blir listan bara tom: rullistorna fungerar som förut.
var BC_VEKTOR_API = 'https://caradvice.onrender.com/api/vektor/sok';
var bcVektorTimer = null;
var bcVektorSenaste = '';

function bcBilNyckel(s) {
  return String(s || '').toLowerCase()
    .replace(/\s*\((el|diesel)\)\s*$/, '')
    .replace(/[^a-z0-9åäöéü]+/g, ' ')
    .trim();
}

// Raden i BC_CAR_DB som en träff motsvarar: "Kia EV9" (elbil) blir Kia / "EV9 (el)".
function bcHittaBil(namn, drivmedel) {
  var mal = bcBilNyckel(namn);
  if (!mal) return null;
  var vill = drivmedel === 'elbil' ? 'electric' : drivmedel === 'diesel' ? 'diesel' : 'petrol';
  var marken = Object.keys(BC_CAR_DB);
  for (var i = 0; i < marken.length; i++) {
    var rader = BC_CAR_DB[marken[i]];
    for (var m in rader) {
      if (!Object.prototype.hasOwnProperty.call(rader, m)) continue;
      if (bcModellensBransle(m) !== vill) continue;
      if (bcBilNyckel(marken[i] + ' ' + m) === mal || bcBilNyckel(m) === mal ||
          (vill === 'electric' && bcDubblettNyckel(marken[i], m) === bcDubblettNyckel('', namn))) {
        return { brand: marken[i], model: m, bransle: vill };
      }
    }
  }
  return null;
}

function bcVektorSok(q) {
  bcVektorSenaste = q;
  fetch(BC_VEKTOR_API + '?kalla=bil&k=8&min=0.45&q=' + encodeURIComponent(q))
    .then(function(r) { return r.ok ? r.json() : { traffar: [] }; })
    .then(function(d) {
      if (q !== bcVektorSenaste) return;          // svar på en äldre fråga
      var ut = [], sett = {};
      (d.traffar || []).forEach(function(t) {
        var bil = bcHittaBil(t.bil, t.drivmedel);
        if (!bil || sett[bil.brand + '|' + bil.model]) return;
        sett[bil.brand + '|' + bil.model] = true;
        ut.push(bil);
      });
      bcVisaVektorTraffar(ut.slice(0, 5), true);
    })
    .catch(function() { bcVisaVektorTraffar([], false); });
}

function bcVisaVektorTraffar(lista, sokt) {
  var box = document.getElementById('bc-vsokLista');
  if (!box) return;
  while (box.firstChild) box.removeChild(box.firstChild);
  if (!lista.length) {
    if (sokt) {
      var tom = document.createElement('p');
      tom.className = 'bc-vsok-tom';
      tom.textContent = 'Ingen bil i listan passade. Välj märke och modell nedan.';
      box.appendChild(tom);
    }
    box.style.display = sokt ? 'flex' : 'none';
    return;
  }
  lista.forEach(function(bil) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'bc-vsok-traff';
    b.textContent = bil.brand + ' ' + bcModellEtikett(bil.model);
    var tagg = document.createElement('span');
    tagg.className = 'bc-vsok-tagg';
    tagg.textContent = bil.bransle === 'electric' ? 'El' : bil.bransle === 'diesel' ? 'Diesel' : 'Bensin';
    b.appendChild(tagg);
    b.addEventListener('click', function() { bcValjBil(bil); });
    box.appendChild(b);
  });
  box.style.display = 'flex';
}

// Samma väg som bränsleknapparna och listorna: läge, filter, märke, modell.
function bcValjBil(bil) {
  if ((bil.bransle === 'electric') !== bcIsElectric) bcTomForbrukning();
  bcSetFuelMode(bil.bransle);
  bcApplyFuelFilter();
  var sel = document.getElementById('bc-brand');
  var modelSel = document.getElementById('bc-model');
  if (!sel || !modelSel) return;
  sel.value = bil.brand;
  bcOnBrandChange();
  modelSel.value = bil.model;
  bcOnModelChange();
  bcVisaVektorTraffar([], false);
  var input = document.getElementById('bc-vsokInput');
  if (input) input.value = bil.brand + ' ' + bcModellEtikett(bil.model);
}

function bcInjectVektorSok() {
  try {
    if (document.getElementById('bc-vsok')) return;
    var brand = document.getElementById('bc-brand');
    var rad = brand && brand.closest ? brand.closest('.bc-two-col') : null;
    if (!rad || !rad.parentNode) return;
    if (!document.getElementById('bc-vsok-stil')) {
      var s = document.createElement('style');
      s.id = 'bc-vsok-stil';
      s.textContent =
        '.bc-vsok-lista{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
        '.bc-vsok-traff{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;' +
        'border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:inherit;font:inherit;' +
        'font-size:14px;cursor:pointer;transition:background .2s,border-color .2s}' +
        '.bc-vsok-traff:hover,.bc-vsok-traff:focus-visible{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.4)}' +
        '.bc-vsok-tagg{font-size:12px;opacity:.7}' +
        '.bc-vsok-tom{margin:0;font-size:13px;opacity:.75}';
      document.head.appendChild(s);
    }
    var box = document.createElement('div');
    box.className = 'bc-field';
    box.id = 'bc-vsok';
    box.innerHTML = '<label for="bc-vsokInput">Beskriv bilen med egna ord</label>' +
      '<div class="bc-input-wrap"><input id="bc-vsokInput" type="text" autocomplete="off" maxlength="120"' +
      ' placeholder="t.ex. snål familjebil, Golf diesel, elbil med lång räckvidd"></div>' +
      '<div id="bc-vsokLista" class="bc-vsok-lista" style="display:none"></div>';
    rad.parentNode.insertBefore(box, rad);
    var input = document.getElementById('bc-vsokInput');
    input.addEventListener('input', function() {
      clearTimeout(bcVektorTimer);
      var q = input.value.trim();
      if (q.length < 3) { bcVektorSenaste = ''; bcVisaVektorTraffar([], false); return; }
      bcVektorTimer = setTimeout(function() { bcVektorSok(q); }, 450);
    });
  } catch (e) { /* rutan är ett tillägg: utan den fungerar listorna som förut */ }
}

// ── Hämta aktuellt bränslepris ────────────────────────
var BC_FUEL_CACHE_KEY = 'bc_fuel_cache';
var BC_FUEL_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 timmar

// Ungefärliga fallback-priser (uppdateras manuellt vid behov). GlobalPetrolPrices 2026-12-29.
var BC_FUEL_FALLBACK = { bensin95: 18.24, diesel: 22.54 };

// Senaste kända stad från GPS
var bcCurrentCity = null;
var bcCurrentLat  = null;
var bcCurrentLon  = null;

// ── Glödande källbadge + effekter ─────────────────────
function bcInjectEffectStyles() {
  if (document.getElementById('bc-effect-styles')) return;
  var s = document.createElement('style');
  s.id = 'bc-effect-styles';
  s.textContent =
    '.bc-src-badge{display:inline-flex;align-items:center;gap:7px;margin-top:8px;padding:5px 13px;border-radius:999px;' +
      'font-size:0.72rem;font-weight:700;letter-spacing:0.03em;font-family:inherit;line-height:1;user-select:none}' +
    '.bc-src-badge .bc-src-dot{width:7px;height:7px;border-radius:50%;background:currentColor;' +
      'animation:bcDotPulse 1.6s ease-in-out infinite}' +
    '.bc-src-badge.live{color:#059669;border:1.5px solid rgba(16,185,129,0.4);background:rgba(16,185,129,0.07);' +
      'animation:bcGlowGreen 2.6s ease-in-out infinite}' +
    '.bc-src-badge.el{color:#7c3aed;border:1.5px solid rgba(139,92,246,0.45);background:rgba(139,92,246,0.08);' +
      'animation:bcGlowViolet 2.6s ease-in-out infinite}' +
    '.bc-src-badge.fallback{color:#b45309;border:1.5px solid rgba(251,191,36,0.45);background:rgba(251,191,36,0.08)}' +
    '.bc-src-badge.fallback .bc-src-dot{animation:none}' +
    '@keyframes bcGlowGreen{0%,100%{box-shadow:0 0 6px rgba(16,185,129,0.25)}50%{box-shadow:0 0 16px rgba(16,185,129,0.55)}}' +
    '@keyframes bcGlowViolet{0%,100%{box-shadow:0 0 6px rgba(139,92,246,0.3)}50%{box-shadow:0 0 18px rgba(139,92,246,0.6)}}' +
    '@keyframes bcDotPulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:0.45;transform:scale(0.75)}}' +
    '#bc-priceHint{white-space:pre-line}' +
    '.bc-charge-chips{display:flex;gap:8px;margin-top:9px;flex-wrap:wrap}' +
    '.bc-charge-chip{border:1.5px solid #c7d2fe;background:#fff;color:#4f46e5;border-radius:999px;padding:7px 13px;' +
      'font-size:0.75rem;font-weight:700;cursor:pointer;font-family:inherit;line-height:1;' +
      'transition:border-color 0.2s,box-shadow 0.2s,background 0.2s,color 0.2s}' +
    '.bc-charge-chip:hover{border-color:#6366f1;box-shadow:0 0 10px rgba(99,102,241,0.3)}' +
    '.bc-charge-chip.active{background:linear-gradient(135deg,#3b82f6,#6366f1);color:#fff;border-color:transparent;' +
      'box-shadow:0 2px 10px rgba(99,102,241,0.4)}' +
    '.bc-charge-link{font-size:0.75rem;font-weight:600;color:#7c3aed;text-decoration:none;align-self:center;' +
      'padding:6px 2px;transition:opacity 0.2s}' +
    '.bc-charge-link:hover{opacity:0.75;text-decoration:underline;color:#7c3aed}' +
    '.bc-plats{flex-basis:100%;min-width:0;box-sizing:border-box;margin-top:4px;padding:12px;border:1.5px solid #c7d2fe;border-radius:14px;background:rgba(99,102,241,0.06)}' +
    '.bc-plats-falt{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.bc-plats-falt label{display:flex;flex-direction:column;justify-content:space-between;margin:0;font-size:0.75rem;font-weight:600;color:#4f46e5}' +
    '.bc-plats-falt span{display:flex;align-items:center;gap:5px;margin-top:5px;padding:0 9px;border:1.5px solid #c7d2fe;border-radius:10px;background:#fff}.bc-plats-falt span:focus-within{border-color:#6366f1;box-shadow:0 0 0 3px rgba(99,102,241,0.18)}' +
    '.bc-plats-falt input{flex:1;min-width:0;width:100%;margin:0;padding:9px 0;border:0;outline:0;background:none;box-shadow:none;color:#1e1b4b;font:inherit;font-size:0.95rem;font-weight:700}.bc-plats-falt em{font-style:normal;font-size:0.7rem;font-weight:500;color:#64748b}' +
    '.bc-plats p{margin:10px 0 0;font-size:0.84rem;line-height:1.5;color:#334155}' +
    '@media (max-width:480px){.bc-plats{padding:10px}.bc-plats-falt{gap:7px}.bc-plats-falt label{font-size:0.7rem}.bc-plats-falt span{padding:0 7px}}' +
    '.bc-natverk{flex-basis:100%;min-width:0;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:2px;font-size:0.8rem;font-weight:600;color:#4f46e5}' +
    '.bc-natverk select{flex:1 1 220px;min-width:0;max-width:100%;box-sizing:border-box;padding:8px 34px 8px 10px;text-overflow:ellipsis;border:1.5px solid #c7d2fe;border-radius:10px;background:#fff;color:#1e1b4b;font:inherit;font-size:0.85rem;font-weight:500}' +
    '.bc-natverk select:focus{outline:none;border-color:#6366f1;box-shadow:0 0 0 3px rgba(99,102,241,0.18)}' +
    // Glodet ligger i BAKGRUNDSLAGRET (box-shadow + gradient), aldrig som ett absolut
    // ::before-overlagg pa kortet - ett sadant lager tvattade ur den statiska texten
    // senast det provades. Prickens ::before ar en FLEX-ITEM i rubriken, inget overlagg.
    '.bc-compare{position:relative;background:linear-gradient(180deg,#fff 0%,#fcfcff 100%);' +
      'border:1.5px solid #e2e8f0;border-radius:14px;padding:16px 18px;margin-bottom:14px;' +
      'box-shadow:0 1px 2px rgba(15,23,42,0.04),0 0 30px rgba(99,102,241,0.13)}' +
    '.bc-compare h4{display:flex;align-items:center;gap:7px;font-size:0.72rem;font-weight:700;' +
      'text-transform:uppercase;letter-spacing:0.08em;color:#6b7280;margin:0 0 8px}' +
    '.bc-compare h4::before{content:"";width:6px;height:6px;border-radius:50%;flex-shrink:0;' +
      'background:linear-gradient(135deg,#6366f1,#a855f7);box-shadow:0 0 9px rgba(129,140,248,0.95)}' +
    '.bc-cmp-row{display:flex;align-items:center;gap:10px;padding:9px 10px;margin:0 -10px;' +
      'border-radius:10px;border-bottom:1px solid #f1f5f9;flex-wrap:wrap;' +
      'transition:background 0.18s ease,box-shadow 0.18s ease}' +
    '.bc-cmp-row:last-of-type{border-bottom:none}' +
    '.bc-cmp-row:hover{background:rgba(99,102,241,0.05)}' +
    // Billigaste raden far egen ram: gron kant till vanster, mjuk toning at hoger och ett
    // dovt glod. Klassen satts i bcRenderComparison, inte har.
    // GRON RADVALJARE pa billigaste raden - en rundad pelare i vansterkanten, inte en
    // streckad linje. inset box-shadow foljer radiusen, sa den behover inget overlagg.
    '.bc-cmp-row.best{background:linear-gradient(90deg,rgba(16,185,129,0.13),rgba(16,185,129,0) 60%);' +
      'box-shadow:inset 4px 0 0 #10b981,0 0 22px rgba(16,185,129,0.20)}' +
    '.bc-cmp-row.best .bc-cmp-cost{color:#047857}' +
    '.bc-cmp-row.best .bc-cmp-name{color:#065f46}' +
    '.bc-cmp-ico{font-size:1.15rem;flex-shrink:0;filter:drop-shadow(0 1px 2px rgba(15,23,42,0.12))}' +
    // GUL BLIXT pa elraderna: bara ikonen glodgar, texten ror vi inte. Pulsen ar langsam
    // och stangs av under prefers-reduced-motion langre ned.
    '.bc-cmp-row.el .bc-cmp-ico{filter:drop-shadow(0 0 7px rgba(250,204,21,0.9))' +
      ' drop-shadow(0 1px 2px rgba(15,23,42,0.15));animation:bcBlixt 3.2s ease-in-out infinite}' +
    '@keyframes bcBlixt{0%,100%{filter:drop-shadow(0 0 6px rgba(250,204,21,0.65))' +
      ' drop-shadow(0 1px 2px rgba(15,23,42,0.15))}' +
      '50%{filter:drop-shadow(0 0 11px rgba(250,204,21,1)) drop-shadow(0 0 3px rgba(253,224,71,0.8))' +
      ' drop-shadow(0 1px 2px rgba(15,23,42,0.15))}}' +
    '.bc-cmp-name{flex:1;min-width:140px;font-size:0.85rem;font-weight:600;color:#374151}' +
    '.bc-cmp-name small{display:block;font-weight:400;color:#9ca3af;font-size:0.72rem;margin-top:1px}' +
    '.bc-cmp-cost{font-weight:800;color:#1e2a3a;font-size:0.95rem;white-space:nowrap;' +
      'font-variant-numeric:tabular-nums}' +
    '.bc-cmp-diff{font-size:0.72rem;font-weight:700;border-radius:999px;padding:4px 10px;white-space:nowrap}' +
    '.bc-cmp-diff.cheaper{color:#059669;background:rgba(16,185,129,0.10);box-shadow:0 0 8px rgba(16,185,129,0.25)}' +
    '.bc-cmp-diff.pricier{color:#dc2626;background:rgba(239,68,68,0.08);box-shadow:0 0 8px rgba(239,68,68,0.14)}' +
    '.bc-cmp-diff.same{color:#6b7280;background:#f3f4f6}' +
    '.bc-cmp-note{font-size:0.7rem;color:#9ca3af;margin:10px 0 0}' +
    '@media (prefers-reduced-motion:reduce){.bc-cmp-row{transition:none}.bc-cmp-row.el .bc-cmp-ico{animation:none}}' +
    // Emblemplattan i markesvaljaren. Absolut i .bc-input-wrap (redan position:relative),
    // pointer-events:none sa klicket gar igenom till select:en.
    '.bc-input-wrap.bc-has-emblem select{padding-left:52px}' +
    // Utan valt marke ska plattan inte finnas. #bc-brandEmblem styls pa ID och ritades darfor
    // ALLTID - en tom 30x30-ruta ovanpa en select som samtidigt saknar sitt 52px-indrag,
    // eftersom indraget hanger pa .bc-has-emblem. Resultatet var att rutan tackte ordet
    // "Valj" i platshallaren, sa det stod bara "marke...". Tva klasser plus ett ID slar
    // ID-regeln, sa den har raden racker.
    '.bc-input-wrap:not(.bc-has-emblem) #bc-brandEmblem{display:none}' +
    '#bc-brandEmblem{position:absolute;left:11px;top:50%;transform:translateY(-50%);width:30px;' +
      'height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;' +
      'font-size:0.66rem;font-weight:800;letter-spacing:0.02em;pointer-events:none;z-index:1;' +
      'color:#334155;background:color-mix(in srgb,var(--emblem,#6366f1) 13%,#fff);' +
      'border:1.5px solid color-mix(in srgb,var(--emblem,#6366f1) 34%,transparent);' +
      'transition:transform 0.18s cubic-bezier(.22,1,.36,1),box-shadow 0.18s}' +
    // Monogramfargerna ar hamtade fran Elbilsladdning, dar plattan ar MORK. Har ar botten
    // vit, sa texten far en fast morkt slate-ton - Polestars #e2e8f0 hade varit osynlig.
    '@supports not (background:color-mix(in srgb,red 10%,transparent)){' +
      '#bc-brandEmblem{background:#eef2ff;border-color:#c7d2fe}}' +
    // Bildplattan ar VIT: emblemen ar gjorda for ljus botten (Fords ovala morkblaa, 
    // VW-ringen). Samma slutsats som kontaktarket i Elbilsladdning kom fram till.
    '#bc-brandEmblem.bc-emblem-bild{background:#fff;border-color:#e2e8f0;padding:4px;' +
      'box-shadow:0 1px 2px rgba(15,23,42,0.06)}' +
    '#bc-brandEmblem img{width:100%;height:100%;object-fit:contain;display:block}' +
    '.bc-input-wrap.bc-has-emblem select:hover ~ #bc-brandEmblem,' +
      '.bc-input-wrap.bc-has-emblem select:focus ~ #bc-brandEmblem{transform:translateY(-50%) scale(1.06);' +
      'box-shadow:0 0 12px rgba(99,102,241,0.25)}' +
    '@media (prefers-reduced-motion:reduce){#bc-brandEmblem{transition:none}}' +
    // Emblemrutan: alla marken syns innan man valt. Hogdbegransad och scrollande - 51
    // plattor i ett oppet rutnat blev 250 px och tog over formularet.
    '.bc-brand-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));' +
      'gap:6px;max-height:201px;overflow-y:auto;padding:8px;margin-bottom:8px;' +
      'border:1.5px solid #e2e8f0;border-radius:12px;background:linear-gradient(180deg,#fff,#fcfcff);' +
      'box-shadow:inset 0 -8px 10px -10px rgba(15,23,42,0.18)}' +
    '.bc-brand-grid::-webkit-scrollbar{width:8px}' +
    '.bc-brand-grid::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:99px}' +
    // Kolumn: emblemet overst, markesnamnet under. Namnet klipps med ellips och hela
    // namnet ligger kvar i title-attributet - 'Mercedes-Benz' far inte bredda rutnatet.
    '.bc-brand-chip{border:0;background:none;padding:5px 3px 4px;cursor:pointer;border-radius:9px;' +
      'display:flex;flex-direction:column;align-items:center;gap:4px;font-family:inherit;' +
      'transition:transform 0.16s cubic-bezier(.22,1,.36,1),box-shadow 0.16s,background 0.16s}' +
    '.bc-brand-chip:hover{background:rgba(99,102,241,0.07);transform:translateY(-1px)}' +
    '.bc-brand-chip:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(99,102,241,0.35)}' +
    // Valt marke: indigo ring + glod, samma sprak som resten av formularet.
    '.bc-brand-chip.vald{background:rgba(99,102,241,0.10);' +
      'box-shadow:0 0 0 2px #6366f1,0 0 14px rgba(99,102,241,0.35)}' +
    '.bc-brand-chip .bc-emblem{position:static;transform:none;width:30px;height:30px;' +
      'border-radius:8px;display:flex;align-items:center;justify-content:center;' +
      'font-size:0.62rem;font-weight:800;color:#334155;pointer-events:none;' +
      'background:color-mix(in srgb,var(--emblem,#6366f1) 13%,#fff);' +
      'border:1.5px solid color-mix(in srgb,var(--emblem,#6366f1) 34%,transparent)}' +
    '.bc-brand-chip .bc-emblem-bild{background:#fff;border-color:#e2e8f0;padding:4px}' +
    '.bc-brand-chip .bc-emblem img{width:100%;height:100%;object-fit:contain;display:block}' +
    '.bc-brand-namn{font-size:0.56rem;font-weight:600;line-height:1.1;color:#64748b;' +
      'max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
      'pointer-events:none;letter-spacing:0.01em}' +
    '.bc-brand-chip.vald .bc-brand-namn{color:#4338ca}' +
    '@media (prefers-reduced-motion:reduce){.bc-brand-chip{transition:none}}' +
    // Hogerstalld: till vanster hamnade knappen tatt under etiketten "Marke" och lastes
    // som en andra etikett i stallet for nagot klickbart.
    '.bc-brand-toggle{display:block;width:-moz-fit-content;width:fit-content;' +
      'margin:-2px 0 6px auto;padding:2px 0;border:0;background:none;' +
      'font-family:inherit;font-size:0.72rem;font-weight:700;color:#4f46e5;cursor:pointer;' +
      'text-decoration:underline;text-underline-offset:2px}' +
    '.bc-brand-toggle:hover{color:#4338ca}' +
    '.bc-fuel-hint{margin:-10px 0 14px;font-size:0.72rem;font-weight:600;color:#64748b}' +
    '.bc-share-row{display:flex;justify-content:center;margin-bottom:14px}' +
    '.bc-share-btn{display:inline-flex;align-items:center;gap:7px;border:1.5px solid #c7d2fe;background:#fff;color:#4f46e5;' +
      'border-radius:999px;padding:10px 20px;font-size:0.85rem;font-weight:700;cursor:pointer;font-family:inherit;line-height:1;' +
      'transition:border-color 0.2s,box-shadow 0.2s,background 0.2s,color 0.2s}' +
    '.bc-share-btn:hover{border-color:#6366f1;box-shadow:0 0 14px rgba(99,102,241,0.35)}' +
    '.bc-share-btn.copied{background:linear-gradient(135deg,#10b981,#059669);color:#fff;border-color:transparent;' +
      'box-shadow:0 0 14px rgba(16,185,129,0.45)}' +
    '.bc-price-flash{animation:bcPriceFlash 1.1s ease}' +
    '@keyframes bcPriceFlash{0%{box-shadow:0 0 0 0 rgba(139,92,246,0)}35%{box-shadow:0 0 16px 3px rgba(139,92,246,0.45)}100%{box-shadow:0 0 0 0 rgba(139,92,246,0)}}' +
    '@media (prefers-reduced-motion:reduce){.bc-src-badge,.bc-src-badge .bc-src-dot,.bc-price-flash{animation:none!important}}';
  document.head.appendChild(s);
}

// kind: 'fuel' (grön, globalpetrolprices) · 'el' (violett, elprisetjustnu)
//     · 'fast' (bärnsten, snittpris snabbladdare)
//     · 'faststation' (bärnsten, närmaste snabbladdare) · 'fallback' (bärnsten)
function bcSetSourceBadge(kind) {
  bcInjectEffectStyles();
  var hint = document.getElementById('bc-priceHint');
  if (!hint || !hint.parentNode) return;
  var badge = document.getElementById('bc-srcBadge');
  if (!badge) {
    badge = document.createElement('span');
    badge.id = 'bc-srcBadge';
    hint.parentNode.insertBefore(badge, hint.nextSibling);
  }
  if (kind === 'el') {
    badge.className = 'bc-src-badge el';
    badge.innerHTML = '<span class="bc-src-dot"></span>LIVE · elprisetjustnu.se';
  } else if (kind === 'fuel') {
    badge.className = 'bc-src-badge live';
    badge.innerHTML = '<span class="bc-src-dot"></span>LIVE · globalpetrolprices.com';
  } else if (kind === 'fast') {
    badge.className = 'bc-src-badge fallback';
    badge.innerHTML = '<span class="bc-src-dot"></span>SNITTPRIS · snabbladdare';
  } else if (kind === 'publik') {
    badge.className = 'bc-src-badge fallback';
    badge.innerHTML = '<span class="bc-src-dot"></span>PUBLIK LADDARE';
  } else if (kind === 'plats') {
    badge.className = 'bc-src-badge fallback';
    badge.innerHTML = '<span class="bc-src-dot"></span>DÄR DU ÄNDÅ ÄR';
  } else if (kind === 'natverk') {
    badge.className = 'bc-src-badge live';
    badge.innerHTML = '<span class="bc-src-dot"></span>NÄTVERKETS EGET PRIS';
  } else if (kind === 'faststation') {
    badge.className = 'bc-src-badge fallback';
    badge.innerHTML = '<span class="bc-src-dot"></span>NÄRMASTE SNABBLADDARE';
  } else {
    badge.className = 'bc-src-badge fallback';
    badge.innerHTML = '<span class="bc-src-dot"></span>RESERVPRIS · kan avvika';
  }
}

function bcFlashPrice(el) {
  bcInjectEffectStyles();
  el.classList.remove('bc-price-flash');
  void el.offsetWidth; // starta om animationen
  el.classList.add('bc-price-flash');
}

function bcFetchFuelPrice(city, lat, lon) {
  if (bcIsElectric || bcSharedApplying) return;
  var btn  = document.getElementById('bc-priceBtn');
  var lbl  = document.getElementById('bc-priceBtnLabel');
  var hint = document.getElementById('bc-priceHint');
  if (btn) { btn.disabled = true; btn.classList.add('fetching'); }
  if (lbl) lbl.textContent = 'Hämtar...';
  if (hint) { hint.textContent = 'Hämtar aktuellt pris...'; hint.className = 'bc-hint loading'; }

  // Bygg cache-nyckel per stad (eller global)
  var cacheKey = BC_FUEL_CACHE_KEY + (city ? '_' + city : '');
  var cached = null;
  try {
    var c = localStorage.getItem(cacheKey);
    if (c) {
      var obj = JSON.parse(c);
      if (Date.now() - obj.ts < BC_FUEL_CACHE_TTL) cached = obj.data;
    }
  } catch(e) {}

  function applyPrice(data) {
    if (bcIsElectric) return;                            // man hann byta till elbil: ett literpris är inget pris per kWh
    var price = bcIsDiesel ? data.diesel : data.bensin95;
    var priceEl = document.getElementById('bc-price');
    if (priceEl) { priceEl.value = price.toFixed(2); bcFlashPrice(priceEl); }
    if (hint) {
      var location = data._city ? ' i ' + data._city : '';
      var src = data._source === 'fallback'
        ? 'Ungefärligt rikspris' + location + ' · kan variera lokalt'
        : (bcIsDiesel ? 'Dieselpris' : 'Bensinpris (95)') + location + ' från globalpetrolprices.com, hämtat ' + (data.updated || 'i dag');
      hint.textContent = src;
      hint.className = 'bc-hint';
      bcSetSourceBadge(data._source === 'fallback' ? 'fallback' : 'fuel');
    }
    if (btn) { btn.disabled = false; btn.classList.remove('fetching'); }
    if (lbl) lbl.textContent = 'Hämta pris';
  }

  if (cached) { applyPrice(cached); return; }

  // Bygg URL med platsparametrar om de finns
  var url = 'https://bilresa.onrender.com/api/fuel-price';
  var params = [];
  if (city) params.push('city=' + encodeURIComponent(city));
  if (lat)  params.push('lat=' + lat);
  if (lon)  params.push('lon=' + lon);
  if (params.length) url += '?' + params.join('&');

  fetch(url)
    .then(function(r) {
      if (!r.ok) throw new Error('no data');
      return r.json();
    })
    .then(function(data) {
      try { localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: data })); } catch(e) {}
      applyPrice(data);
    })
    .catch(function() {
      var fallback = { bensin95: BC_FUEL_FALLBACK.bensin95, diesel: BC_FUEL_FALLBACK.diesel, _source: 'fallback', _city: city || null };
      applyPrice(fallback);
    });
}

function bcAutoFetchFuelPrice(city, lat, lon) {
  if (bcIsElectric) {
    // Valet mellan hemma och snabbladdare gäller även när positionen eller knappen hämtar om.
    if (BC_PLATSER[bcLaddval]) bcValjPlats(bcLaddval); else if (bcLaddval === 'fast') bcFetchFastPrice(); else if (bcLaddval === 'home') bcFetchElPrice(); else bcValjPublik();
    return;
  }
  bcFetchFuelPrice(city || bcCurrentCity || null, lat || bcCurrentLat || null, lon || bcCurrentLon || null);
}

// ── Elpris: spotpris från elprisetjustnu.se via Bilresa-backend ──
var BC_EL_CACHE_KEY = 'bc_el_cache';
var BC_EL_CACHE_TTL = 60 * 60 * 1000; // 1 timme — spotpriset ändras varje timme

// Schablon för hemmaladdning ovanpå spotpriset (SEK/kWh inkl moms):
// energiskatt ~0,69 + överföringsavgift ~0,45 + elhandlarpåslag ~0,10
var BC_EL_SURCHARGE = 1.25;
var BC_EL_FALLBACK_TOTAL = 2.00; // används när backend inte svarar alls

// Publika laddpriser, kr/kWh inkl moms (publik laddare 2026-12-22: ChargeNode vid Kungsmässan, uppgivet på plats, inte publicerat på nätet; Circle K 2026-12-21). Hemmaladdningen räknas
// fram ur spotpriset i bcGetElHomePriceAsync — de här två är fasta listpriser.
//
// EN KÄLLA FÖR ALLA LADDPRISER I FILEN. 4,75 låg tidigare i BC_EL_FAST_AVG under
// etiketten "genomsnittligt SNABBLADDARpris", medan 11 kW är AC och inte snabbladdning
// alls. Chippet sa alltså "⚡ Snabbladdare ~4,75" samtidigt som jämförelseraden sa att
// 4,75 var publik 11 kW-laddning — två olika besked om samma tal på samma skärm.
var BC_LADDPRIS = {
  ac11:  { kr: 5.00, namn: 'Elbil (publik laddare)', exempel: 'ChargeNode vid Kungsmässan i Kungsbacka' },
  dc400: { kr: 6.69, namn: 'Elbil (snabbladdning Circle K 400 kW)' },
  // Medlemspris: månadsavgiften räknas in i årsläget, men visas bara vid sidan av på en resa.
  move:  { kr: 4.49, manad: 79, namn: 'Elbil (snabbladdning Recharge Move)' }
};

// Sista reserv när Elbilsladdning-backendens /api/charging-price inte svarar. Ett
// SNABBLADDARpris hör hemma här, alltså DC-talet — operatörerna tar ca 4–7 kr/kWh.
var BC_EL_FAST_AVG = BC_LADDPRIS.dc400.kr;

// Circle K:s pris följer nattrutinen (2026-12-21). Rutinen kontrollerar varje måndag nätverkens
// priser mot deras egna sidor och CarAdvice serverar listan på /api/laddpriser. Talet ovan blir
// då bara en reserv; förut stod det kvar på 5,89 i tre månader efter att Circle K höjt till 6,69.
// "~6,49 kr/kWh" -> 6.49; allt annat (Gratis, trasigt, orimligt) -> NaN
function bcKrPerKwh(pris) {
  var m = /^~?(\d{1,2}(?:[.,]\d{1,2})?) kr\/kWh$/.exec(pris || '');
  var kr = m ? parseFloat(m[1].replace(',', '.')) : NaN;
  return kr >= 1 && kr <= 15 ? kr : NaN;               // samma vakt som hos Elbilsladdning
}

// Nätverken man kan välja under ⚡ Snabbladdare (2026-12-21), ur samma lista. Ett nätverk med eget
// medlemsabonnemang (Recharge Move) får ett andra val med abonnemangspriset och månadsavgiften.
var BC_NATVERK_NAMN = { 'ionity': 'IONITY', 'allego': 'Allego', 'mer': 'Mer', 'circle k': 'Circle K',
  'lidl': 'Lidl', 'recharge': 'Recharge', 'tesla': 'Tesla', 'e.on': 'E.ON', 'clever': 'Clever', 'eviny': 'Eviny' };
var bcNatverk = [];

function bcHamtaLaddpriser() {
  if (typeof fetch !== 'function') return;
  fetch('https://caradvice.onrender.com/api/laddpriser')
    .then(function(r) { return r.ok ? r.json() : null; })
    .then(function(d) {
      if (!d || !d.priser || !d.priser.filter) return;
      var lista = [];
      d.priser.forEach(function(p) {
        var kr = bcKrPerKwh(p.pris);
        if (isNaN(kr) || p.natverk === 'circlek' || p.natverk === 'eon') return;   // samma nät som "circle k" och "e.on"
        var namn = BC_NATVERK_NAMN[p.natverk] ||
          String(p.natverk).replace(/(^|\s)\S/g, function(c) { return c.toUpperCase(); });
        lista.push({ namn: namn, kr: kr, kalla: p.kalla, kontrollerad: p.kontrollerad });
        var a = p.abonnemang, akr = a && bcKrPerKwh(a.pris);
        if (a && !isNaN(akr) && a.manad > 0 && akr < kr)
          lista.push({ namn: String(a.namn), kr: akr, manad: a.manad, utan: kr, natverk: namn, kalla: p.kalla, kontrollerad: p.kontrollerad });
        if (p.natverk === 'recharge' && a && !isNaN(akr) && a.manad > 0) {
          BC_LADDPRIS.move.kr = akr;
          BC_LADDPRIS.move.manad = a.manad;
        }
        if (p.natverk === 'circle k') {
          if (BC_EL_FAST_AVG === BC_LADDPRIS.dc400.kr) BC_EL_FAST_AVG = kr;
          BC_LADDPRIS.dc400.kr = kr;
        }
      });
      bcNatverk = lista;
      bcRitaNatverk();
    })
    .catch(function() { /* reserven gäller */ });
}

// Listan under laddchippen. Syns bara i elläget med ⚡ Snabbladdare valt.
function bcRitaNatverk() {
  var box = document.getElementById('bc-chargeChips');
  if (!box || !bcNatverk.length) return;
  var rad = document.getElementById('bc-natverkRad');
  if (!rad) {
    rad = document.createElement('label');
    rad.id = 'bc-natverkRad';
    rad.className = 'bc-natverk';
    rad.innerHTML = '<span>Laddnätverk</span><select id="bc-natverkVal"></select>';
    box.appendChild(rad);
    document.getElementById('bc-natverkVal').addEventListener('change', function() {
      if (this.value === '') bcFetchFastPrice(); else bcValjNatverk(+this.value);
    });
  }
  var sel = document.getElementById('bc-natverkVal'), val = sel.value;
  sel.innerHTML = '<option value="">Närmast dig (automatiskt)</option>' + bcNatverk.map(function(n, i) {
    var t = n.namn + ' · ' + n.kr.toFixed(2).replace('.', ',') + ' kr/kWh' + (n.manad ? ' + ' + n.manad + ' kr/mån' : '');
    return '<option value="' + i + '">' + t.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</option>';
  }).join('');
  sel.value = val;
  rad.style.display = bcIsElectric && bcLaddval === 'fast' ? '' : 'none';
}

function bcValjNatverk(i) {
  var n = bcNatverk[i];
  if (!n || !bcIsElectric) return;
  bcLaddval = 'fast';
  ++bcPrisNr;                                          // ett sent svar för närmaste laddare kastas
  var priceEl = document.getElementById('bc-price');
  if (priceEl) { priceEl.value = n.kr.toFixed(2); bcFlashPrice(priceEl); }
  var hint = document.getElementById('bc-priceHint');
  if (hint) {
    var kr = function(x) { return x.toFixed(2).replace('.', ','); };
    hint.textContent = n.manad
      ? n.namn + ': ' + kr(n.kr) + ' kr/kWh med abonnemang för ' + n.manad + ' kr/mån (' + n.natverk + ' utan: ' + kr(n.utan) +
        '). Lönar sig om du laddar mer än ' + Math.ceil(n.manad / (n.utan - n.kr)) + ' kWh i månaden.'
      : n.namn + ' utan abonnemang · kontrollerat ' + n.kontrollerad + ' mot nätverkets egen prissida';
    hint.className = 'bc-hint';
  }
  bcSetSourceBadge('natverk');
  var fastChip = document.getElementById('bc-chipFast');
  if (fastChip) fastChip.textContent = '⚡ ' + n.namn + ' ~' + n.kr.toFixed(2).replace('.', ',') + ' kr/kWh';
  bcRenderChargeChips('fast');
  var sel = document.getElementById('bc-natverkVal');
  if (sel) sel.value = String(i);
  bcRefreshCalc();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bcHamtaLaddpriser);
else bcHamtaLaddpriser();

// Snabbladdarpris från Elbilsladdning-backenden: närmaste DC-station med känd
// operatör (kräver position), annars riksgenomsnitt av operatörstabellen
var BC_FAST_API = 'https://elbilsladdning.onrender.com/api/charging-price';
var BC_FAST_CACHE_KEY = 'bc_fast_cache';
var BC_FAST_CACHE_TTL = 30 * 60 * 1000; // 30 min — operatörstabellen ändras sällan

// Grov latitudmappning till elområde — gränserna går vid ungefär
// Umeå (SE1/SE2), Gävle (SE2/SE3) och norra Skåne/Kalmar (SE3/SE4)
function bcElZoneFromLat(lat) {
  if (!lat) return 'SE3';
  if (lat >= 63.6) return 'SE1';
  if (lat >= 61.0) return 'SE2';
  if (lat >= 57.0) return 'SE3';
  return 'SE4';
}

// Laddningsval-chips (🏠 Hemma / ⚡ Snabbladdare) — visas bara i elläget.
// Skapas vid första anropet, därefter växlas bara synlighet och aktiv chip.
function bcRenderChargeChips(activeKind) {
  bcInjectEffectStyles();
  var hint = document.getElementById('bc-priceHint');
  if (!hint || !hint.parentNode) return;
  var box = document.getElementById('bc-chargeChips');
  if (!box) {
    box = document.createElement('div');
    box.id = 'bc-chargeChips';
    box.className = 'bc-charge-chips';
    box.innerHTML =
      '<button type="button" class="bc-charge-chip" id="bc-chipPublik">🔌 Publik laddare ' + BC_LADDPRIS.ac11.kr.toFixed(2).replace('.', ',') + ' kr/kWh</button>' +
      '<button type="button" class="bc-charge-chip" id="bc-chipHome">🏠 Ladda hemma</button>' +
      '<button type="button" class="bc-charge-chip" id="bc-chipGym">💪 Gymmet</button>' +
      '<button type="button" class="bc-charge-chip" id="bc-chipJobb">💼 Jobbet</button>' +
      '<button type="button" class="bc-charge-chip" id="bc-chipFast">⚡ Snabbladdare ' +
        BC_EL_FAST_AVG.toFixed(2).replace('.', ',') + ' kr/kWh</button>' +
      '<a class="bc-charge-link" href="https://elitrobban.se/elbilsladdning/">Laddpriser per operatör →</a>';
    // Läggs efter källbadgen om den hunnit skapas, annars efter hinten
    var anchor = document.getElementById('bc-srcBadge') || hint;
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    document.getElementById('bc-chipPublik').addEventListener('click', function() { bcSelectChargeMode('publik'); });
    document.getElementById('bc-chipHome').addEventListener('click', function() { bcSelectChargeMode('home'); });
    document.getElementById('bc-chipGym').addEventListener('click', function() { bcSelectChargeMode('gym'); });
    document.getElementById('bc-chipJobb').addEventListener('click', function() { bcSelectChargeMode('jobb'); });
    document.getElementById('bc-chipFast').addEventListener('click', function() { bcSelectChargeMode('fast'); });
  }
  box.style.display = bcIsElectric ? 'flex' : 'none';
  var home = document.getElementById('bc-chipHome');
  var fast = document.getElementById('bc-chipFast');
  var publik = document.getElementById('bc-chipPublik');
  if (publik) publik.classList.toggle('active', activeKind === 'publik');
  if (home) home.classList.toggle('active', activeKind === 'home');
  if (fast) fast.classList.toggle('active', activeKind === 'fast');
  document.getElementById('bc-chipGym').classList.toggle('active', activeKind === 'gym');
  document.getElementById('bc-chipJobb').classList.toggle('active', activeKind === 'jobb');
  bcRitaPlats();
  var natverk = document.getElementById('bc-natverkRad');
  if (natverk) natverk.style.display = activeKind === 'fast' ? '' : 'none';
  else bcRitaNatverk();
}

// Vilket laddpris som gäller, och ett löpnummer för hämtningarna (2026-12-20). Svaren kan komma i
// fel ordning: elbilsappens server sover på gratisnivån och kan behöva en minut, och under
// tiden hann ett hemmapris skriva över snabbladdarpriset. Bara den senaste hämtningen får skriva.
// Publik laddare är förvald (2026-12-22): alla kan inte ladda hemma.
var bcLaddval = 'publik', bcPrisNr = 0;

function bcValjPublik() {
  if (!bcIsElectric || bcSharedApplying) return;
  bcLaddval = 'publik';
  ++bcPrisNr;                                          // ett sent svar för de andra valen kastas
  var btn = document.getElementById('bc-priceBtn'), lbl = document.getElementById('bc-priceBtnLabel');
  if (btn) { btn.disabled = false; btn.classList.remove('fetching'); }
  if (lbl) lbl.textContent = 'Hämta elpris';
  var kr = BC_LADDPRIS.ac11.kr.toFixed(2), priceEl = document.getElementById('bc-price');
  if (priceEl) { priceEl.value = kr; bcFlashPrice(priceEl); }
  var hint = document.getElementById('bc-priceHint');
  if (hint) {
    hint.textContent = 'Vanlig publik laddare, ' + kr.replace('.', ',') + ' kr/kWh, t.ex. ' + BC_LADDPRIS.ac11.exempel + '.\nKan du ladda hemma? Välj det nedan.';
    hint.className = 'bc-hint';
  }
  bcSetSourceBadge('publik');
  bcRenderChargeChips('publik');
  bcRefreshCalc();
}

// ── Ladda där man ändå är: gymmet och jobbet (2026-12-25) ─────────
// Samma tanke som rutan "Kan du ladda där du ändå är?" i Elbilsladdning. Priset står i det vanliga
// prisfältet och sparas för platsen när man ändrar det. kw är det bilen laddar med: de flesta
// elbilar tar högst 11 kW, även på en laddare som klarar 22.
// Gymmets pris: ChargeNode vid Kungsbacka badhus, avläst på plats 2026-12-25.
var BC_PLATSER = {
  gym:  { namn: 'på gymmet', kr: 5.23, kw: 11, tim: 2, ggr: 8, exempel: 'ChargeNode vid Kungsbacka badhus tar 5,23 kr/kWh.' },
  jobb: { namn: 'på jobbet', kr: BC_LADDPRIS.ac11.kr, kw: 11, tim: 8, ggr: 20, exempel: 'Många arbetsplatser har ett lägre pris. Fråga vad som gäller hos dig.' }
};
var BC_PLATS_KEY = 'bc_platser_v1', bcPlatserSparat = null;
var BC_PLATS_TAK = { kr: 50, kw: 50, tim: 24, ggr: 31 };

function bcPlats(id) {
  if (!bcPlatserSparat) {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(BC_PLATS_KEY) || 'null'); } catch (e) {}
    bcPlatserSparat = {};
    Object.keys(BC_PLATSER).forEach(function(k) {
      var p = bcPlatserSparat[k] = {};
      Object.keys(BC_PLATS_TAK).forEach(function(f) {
        var v = o && o[k] ? o[k][f] : null;
        p[f] = v > 0 && v <= BC_PLATS_TAK[f] ? v : BC_PLATSER[k][f];
      });
    });
  }
  return bcPlatserSparat[id];
}

/** Sparar ett värde för platsen. Tomt eller orimligt lämnar det förra orört. */
function bcSattPlats(id, falt, text) {
  var v = parseFloat(String(text).replace(/\s/g, '').replace(',', '.'));
  if (!BC_PLATSER[id] || !(v > 0 && v <= BC_PLATS_TAK[falt])) return;
  bcPlats(id)[falt] = v;
  try { localStorage.setItem(BC_PLATS_KEY, JSON.stringify(bcPlatserSparat)); } catch (e) {}
  bcRitaPlatsText();
}

function bcValjPlats(id) {
  if (!bcIsElectric || bcSharedApplying) return;
  bcLaddval = id;
  ++bcPrisNr;                                          // ett sent svar för de andra valen kastas
  var btn = document.getElementById('bc-priceBtn'), lbl = document.getElementById('bc-priceBtnLabel');
  if (btn) { btn.disabled = false; btn.classList.remove('fetching'); }
  if (lbl) lbl.textContent = 'Hämta elpris';
  var priceEl = document.getElementById('bc-price'), hint = document.getElementById('bc-priceHint');
  if (priceEl) { priceEl.value = bcPlats(id).kr.toFixed(2); bcFlashPrice(priceEl); }
  if (hint) { hint.textContent = 'Priset där du laddar ' + BC_PLATSER[id].namn + '. Skriv ditt eget om det är ett annat.\n' + BC_PLATSER[id].exempel; hint.className = 'bc-hint'; }
  bcSetSourceBadge('plats');
  bcRenderChargeChips(id);
  bcRefreshCalc();
}

/**
 * Vad ett besök ger. Förbrukningen i kalkylatorn har laddförlusten med, så kWh ur laddaren delat med
 * den är milen man får. Ett besök fyller högst 80 % av batteriet, när bilens räckvidd är känd.
 *
 * @param p { kr, kw, tim, ggr } @param rackviddKm WLTP, eller null @param mil resan, eller året i årsläget
 */
function bcPlatsRakna(p, cons, rackviddKm, mil, ar) {
  if (!(cons > 0)) return null;
  var gang = p.kw * p.tim / cons;
  if (rackviddKm > 0) gang = Math.min(gang, rackviddKm / 10 * 0.8);
  return { mil: gang, kwh: gang * cons, kr: gang * cons * p.kr, manadMil: gang * p.ggr,
    besok: !ar && mil > 0 ? Math.ceil(mil / gang - 1e-9) : null,
    andel: ar && mil > 0 ? Math.min(100, gang * p.ggr * 12 / mil * 100) : null };
}

function bcRitaPlats() {
  var box = document.getElementById('bc-chargeChips'), ruta = document.getElementById('bc-plats'), p = BC_PLATSER[bcLaddval];
  if (!box) return;
  if (!ruta) {
    if (!p) return;
    ruta = document.createElement('div');
    ruta.id = 'bc-plats';
    ruta.className = 'bc-plats';
    ruta.innerHTML = '<div class="bc-plats-falt">' + [['kw', 'Laddar med', 'kW'], ['tim', 'Så länge', 'tim'], ['ggr', 'Så ofta', 'ggr/mån']].map(function(f) {
      return '<label>' + f[1] + '<span><input id="bc-plats-' + f[0] + '" type="text" inputmode="decimal" autocomplete="off"><em>' + f[2] + '</em></span></label>';
    }).join('') + '</div><p id="bc-platsText" aria-live="polite"></p>';
    box.appendChild(ruta);
    ['kw', 'tim', 'ggr'].forEach(function(f) {
      document.getElementById('bc-plats-' + f).addEventListener('input', function() { bcSattPlats(bcLaddval, f, this.value); });
    });
  }
  ruta.style.display = p ? '' : 'none';
  if (!p) return;
  ['kw', 'tim', 'ggr'].forEach(function(f) { document.getElementById('bc-plats-' + f).value = String(bcPlats(bcLaddval)[f]).replace('.', ','); });
  bcRitaPlatsText();
}

function bcRitaPlatsText() {
  var ut = document.getElementById('bc-platsText'), p = BC_PLATSER[bcLaddval];
  if (!ut || !p) return;
  var v = bcPlats(bcLaddval), rackvidd = bcValdRackvidd();
  var r = bcPlatsRakna(v, parseFloat(document.getElementById('bc-cons').value), rackvidd ? rackvidd.km : BC_STOPS_RANGE_KM, bcInStracka().mil, bcArslage);
  if (!r) { ut.textContent = 'Välj bil eller skriv förbrukningen, så räknas milen ut.'; return; }
  ut.innerHTML = 'Varje gång får du ungefär <strong>' + bcFmt(r.mil, 0) + ' mil</strong> (' + bcFmt(r.kwh, 0) + ' kWh) för <strong>' + bcFmt(r.kr, 0) + ' kr</strong>. ' +
    (r.andel !== null ? (r.andel >= 100 ? 'Det räcker till <strong>all din körning</strong> på ett år.' : 'Det räcker till <strong>' + bcFmt(r.andel, 0) + ' %</strong> av din körning på ett år.')
      : (r.besok ? (r.besok === 1 ? 'Ett besök räcker till resan. ' : 'Resan kräver ' + r.besok + ' besök. ') : '') + 'På en månad blir det ' + bcFmt(r.manadMil, 0) + ' mil.') +
    ' Parkeringen räknas inte, för den betalar du även med en bensinbil.' + (v.kw > 11 ? ' De flesta elbilar tar högst 11 kW här, så kolla vad din klarar.' : '');
}

function bcSelectChargeMode(kind) {
  if (!bcIsElectric) return;
  if (BC_PLATSER[kind]) { bcValjPlats(kind); return; }
  if (kind === 'publik') {
    bcValjPublik();
  } else if (kind === 'fast') {
    bcFetchFastPrice(); // närmaste station / riksgenomsnitt, konstant som reserv
  } else {
    bcFetchElPrice(); // hämtar spotpriset och markerar hemma-chippen
  }
}

// Sätter pris, hint och badge utifrån /api/charging-price-svaret.
// data = null → backend svarade inte → konstanten BC_EL_FAST_AVG.
function bcApplyFastPrice(data, vantar) {
  var kr = (data && typeof data.priceKr === 'number' && data.priceKr > 0)
    ? data.priceKr : BC_EL_FAST_AVG;
  var priceEl = document.getElementById('bc-price');
  if (priceEl) { priceEl.value = kr.toFixed(2); bcFlashPrice(priceEl); }
  var hint = document.getElementById('bc-priceHint');
  if (hint) {
    if (data && data.source === 'nearest-station') {
      hint.textContent = 'Pris från närmaste snabbladdare: ' + (data.operator || data.station) +
        ' · ' + String(data.distanceKm).replace('.', ',') + ' km bort · verifiera i operatörens app';
    } else if (data && data.source === 'national-average') {
      hint.textContent = 'Riksgenomsnitt bland svenska laddoperatörer · använd 📍-knappen för pris nära dig';
    } else {
      hint.textContent = vantar
        ? 'Genomsnittligt snabbladdarpris så länge · hämtar priset närmast dig…'
        : 'Genomsnittligt snabbladdarpris · operatörerna tar ca 4–7 kr/kWh';
    }
    hint.className = vantar ? 'bc-hint loading' : 'bc-hint';
  }
  bcSetSourceBadge(data && data.source === 'nearest-station' ? 'faststation' : 'fast');
  var fastChip = document.getElementById('bc-chipFast');
  if (fastChip) fastChip.textContent = '⚡ Snabbladdare ' + kr.toFixed(2).replace('.', ',') + ' kr/kWh';
  var natverkVal = document.getElementById('bc-natverkVal');
  if (natverkVal) natverkVal.value = '';               // automatiskt pris: inget nätverk valt
  bcRenderChargeChips('fast');
  bcRefreshCalc(); // står ett resultat framme ska det följa med
}

function bcFetchFastPrice() {
  if (!bcIsElectric || bcSharedApplying) return;
  bcLaddval = 'fast';
  var nr = ++bcPrisNr;
  // Hemmaprisets hämtning kan ha låst knappen; dess svar kastas nu.
  var btn = document.getElementById('bc-priceBtn'), lbl = document.getElementById('bc-priceBtnLabel');
  if (btn) { btn.disabled = false; btn.classList.remove('fetching'); }
  if (lbl) lbl.textContent = 'Hämta elpris';
  var lat = bcStartLat !== null ? bcStartLat : bcCurrentLat;
  var lon = bcStartLon !== null ? bcStartLon : bcCurrentLon;
  var hasPos = lat !== null && lon !== null;
  // Position avrundad till ~1 km i cachenyckeln — små GPS-hopp ska inte spränga cachen
  var cacheKey = BC_FAST_CACHE_KEY + '_' +
    (hasPos ? lat.toFixed(2) + '_' + lon.toFixed(2) : 'riks');
  var cached = null;
  try {
    var c = localStorage.getItem(cacheKey);
    if (c) {
      var obj = JSON.parse(c);
      if (Date.now() - obj.ts < BC_FAST_CACHE_TTL) cached = obj.data;
    }
  } catch(e) {}
  if (cached) { bcApplyFastPrice(cached); return; }

  // Snittpriset direkt. Förut stod hemmapriset kvar tills servern svarade, och knappen såg trasig ut.
  bcApplyFastPrice(null, true);

  fetch(BC_FAST_API + (hasPos ? '?lat=' + lat + '&lon=' + lon : ''))
    .then(function(r) {
      if (!r.ok) throw new Error('no data');
      return r.json();
    })
    .then(function(data) {
      try { localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: data })); } catch(e) {}
      if (nr === bcPrisNr && bcIsElectric) bcApplyFastPrice(data);
    })
    .catch(function() { if (nr === bcPrisNr && bcIsElectric) bcApplyFastPrice(null); });
}

function bcFetchElPrice() {
  if (!bcIsElectric || bcSharedApplying) return;
  bcLaddval = 'home';
  var nr = ++bcPrisNr;
  var btn  = document.getElementById('bc-priceBtn');
  var lbl  = document.getElementById('bc-priceBtnLabel');
  var hint = document.getElementById('bc-priceHint');
  if (btn) { btn.disabled = true; btn.classList.add('fetching'); }
  if (lbl) lbl.textContent = 'Hämtar...';
  if (hint) { hint.textContent = 'Hämtar aktuellt spotpris...'; hint.className = 'bc-hint loading'; }

  var zone = bcElZoneFromLat(bcCurrentLat);
  var cacheKey = BC_EL_CACHE_KEY + '_' + zone;
  var cached = null;
  try {
    var c = localStorage.getItem(cacheKey);
    if (c) {
      var obj = JSON.parse(c);
      if (Date.now() - obj.ts < BC_EL_CACHE_TTL) cached = obj.data;
    }
  } catch(e) {}

  function applyElPrice(data) {
    if (nr !== bcPrisNr || !bcIsElectric) return;
    // Spotpriset är exkl moms — hemmaladdningspris = spot × 1,25 + schablon
    var estimate = data._source === 'unavailable'
      ? BC_EL_FALLBACK_TOTAL
      : data.spot * 1.25 + BC_EL_SURCHARGE;
    var priceEl = document.getElementById('bc-price');
    if (priceEl) { priceEl.value = estimate.toFixed(2); bcFlashPrice(priceEl); }
    if (hint) {
      if (data._source === 'elprisetjustnu') {
        // Allt i det man faktiskt betalar (2026-12-22). Förut stod den billigaste tiden som rent
        // spotpris bredvid ett pris med skatt och avgifter, och de två gick inte att jämföra.
        var kr = function(x) { return x.toFixed(2).replace('.', ','); };
        hint.textContent = 'Så mycket kostar det att ladda hemma just nu, ungefär.\n' +
          'Elpris ' + kr(data.spot) + ' + moms ' + kr(+estimate.toFixed(2) - +data.spot.toFixed(2) - BC_EL_SURCHARGE) +
          ' + elnät och skatt ' + kr(BC_EL_SURCHARGE) + ' = ' + kr(estimate) + ' kr/kWh (elområde ' + data.zone + ').';
        // Billigaste kommande priset — visas bara när det är märkbart billigare (>10 %).
        // Källan har numera 15-minintervall, så minuterna visas också.
        if (data.cheapest && data.cheapest.spot < data.spot * 0.9) {
          var ch = new Date(data.cheapest.start);
          hint.textContent += '\nBilligast ' + (ch.toDateString() === new Date().toDateString() ? 'i dag' : 'i morgon') + ' kl. ' +
            ('0' + ch.getHours()).slice(-2) + ':' + ('0' + ch.getMinutes()).slice(-2) + ': ' +
            kr(data.cheapest.spot * 1.25 + BC_EL_SURCHARGE) + ' kr/kWh.';
        }
        bcSetSourceBadge('el');
      } else {
        hint.textContent = 'Ungefärligt hemmaladdningspris · kan variera med avtal och elområde';
        bcSetSourceBadge('fallback');
      }
      hint.className = 'bc-hint';
    }
    bcRenderChargeChips('home');
    var hemChip = document.getElementById('bc-chipHome');
    if (hemChip) hemChip.textContent = '🏠 Ladda hemma ' + estimate.toFixed(2).replace('.', ',') + ' kr/kWh';
    if (btn) { btn.disabled = false; btn.classList.remove('fetching'); }
    if (lbl) lbl.textContent = 'Hämta elpris';
    bcRefreshCalc();
  }

  if (cached) { applyElPrice(cached); return; }

  fetch('https://bilresa.onrender.com/api/electricity-price?zone=' + zone)
    .then(function(r) {
      if (!r.ok) throw new Error('no data');
      return r.json();
    })
    .then(function(data) {
      try { localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: data })); } catch(e) {}
      applyElPrice(data);
    })
    .catch(function() {
      applyElPrice({ zone: zone, spot: null, _source: 'unavailable' });
    });
}

// ── Autocomplete för startpunkt ───────────────────────
var bcSuggestTimer  = null;
var bcSuggestEl     = null;

function bcInitStartAutocomplete() {
  var startEl = document.getElementById('bc-start');
  if (!startEl) return;
  var wrap = startEl.closest('.bc-input-wrap');
  if (!wrap) return;

  bcSuggestEl = document.createElement('ul');
  bcSuggestEl.className = 'bc-suggestions';
  bcSuggestEl.style.display = 'none';
  wrap.appendChild(bcSuggestEl);

  startEl.addEventListener('input', function() {
    bcStartLat = null; bcStartLon = null;
    var val = startEl.value.trim();
    clearTimeout(bcSuggestTimer);
    if (val.length < 2) { bcHideSuggestions(); return; }
    bcSuggestTimer = setTimeout(function() { bcFetchSuggestions(val); }, 320);
  });

  startEl.addEventListener('blur', function() {
    setTimeout(bcHideSuggestions, 180);
  });

  startEl.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') bcHideSuggestions();
  });
}

function bcFetchSuggestions(query) {
  fetch('https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(query) +
        '&format=json&limit=5&accept-language=sv&countrycodes=se,no,dk,fi')
    .then(function(r) { return r.json(); })
    .then(bcShowSuggestions)
    .catch(bcHideSuggestions);
}

function bcShowSuggestions(results) {
  if (!bcSuggestEl || !results) { bcHideSuggestions(); return; }
  // Svaret kan komma efter att man gått vidare till nästa fält, och listan täckte då Destination.
  if (document.activeElement && document.activeElement.id !== 'bc-start') { bcHideSuggestions(); return; }
  bcSuggestEl.innerHTML = '';
  if (!results.length) { bcSuggestEl.style.display = 'none'; return; }
  results.forEach(function(item) {
    var li   = document.createElement('li');
    li.className = 'bc-suggestion-item';
    var parts = (item.display_name || '').split(',');
    var label = parts.slice(0, 3).join(',').trim();
    li.textContent = label;
    li.title = item.display_name || '';
    li.addEventListener('mousedown', function(e) {
      e.preventDefault();
      var el = document.getElementById('bc-start');
      if (el) el.value = label;
      bcStartLat = parseFloat(item.lat);
      bcStartLon = parseFloat(item.lon);
      bcHideSuggestions();
      bcAutoRoute();
    });
    bcSuggestEl.appendChild(li);
  });
  bcSuggestEl.style.display = 'block';
}

function bcHideSuggestions() {
  if (bcSuggestEl) bcSuggestEl.style.display = 'none';
}

// ── GPS ───────────────────────────────────────────────
function bcFetchGPS() {
  try {
    if (!navigator.geolocation) {
      bcSetGpsHint('⚠️ GPS stöds inte av din webbläsare. Ange startort manuellt.', 'error');
      return;
    }
    var btn = document.getElementById('bc-gpsBtn');
    if (btn) { btn.disabled = true; btn.classList.add('fetching'); }
    var lbl = document.getElementById('bc-gpsBtnLabel');
    if (lbl) lbl.textContent = 'Hämtar...';
    bcSetGpsHint('📡 Hämtar position — godkänn platsdelning om du tillfrågas...', 'loading');

    navigator.geolocation.getCurrentPosition(
      function(pos) {
        bcStartLat = pos.coords.latitude;
        bcStartLon = pos.coords.longitude;
        fetch(
          'https://nominatim.openstreetmap.org/reverse?lat=' + bcStartLat +
          '&lon=' + bcStartLon + '&format=json&accept-language=sv'
        )
        .then(function(r) { return r.json(); })
        .then(function(data) {
          var a = data.address || {};
          var road = a.road || a.pedestrian || a.footway || '';
          var num  = a.house_number ? ' ' + a.house_number : '';
          var city = a.city || a.town || a.village || a.municipality || a.county || '';
          var fullAddr = road ? (road + num + (city ? ', ' + city : '')) : city;
          var startEl = document.getElementById('bc-start');
          if (startEl) startEl.value = fullAddr;
          // Spara stad och position för priset
          bcCurrentCity = city;
          bcCurrentLat  = bcStartLat;
          bcCurrentLon  = bcStartLon;
          bcSetGpsHint('', '');
          if (btn) { btn.disabled = false; btn.classList.remove('fetching'); }
          var lbl3 = document.getElementById('bc-gpsBtnLabel');
          if (lbl3) lbl3.textContent = 'Hämta GPS';
          bcAutoRoute();
          // Hämta bensinpris automatiskt baserat på stad
          bcAutoFetchFuelPrice(city, bcStartLat, bcStartLon);
        })
        .catch(function() {
          bcSetGpsHint('⚠️ Kunde inte hämta ortnamn. Ange startort manuellt.', 'error');
          if (btn) { btn.disabled = false; btn.classList.remove('fetching'); }
          var lbl4 = document.getElementById('bc-gpsBtnLabel');
          if (lbl4) lbl4.textContent = 'Försök igen';
        });
      },
      function(err) {
        var errText = {
          1: '🔒 Åtkomst nekad. Tillåt platsdelning i webbläsarens inställningar.',
          2: '📵 Position ej tillgänglig. Kontrollera att GPS är påslaget.',
          3: '⏱ Timeout. Tryck igen eller ange startort manuellt.'
        };
        bcSetGpsHint(errText[err.code] || '❌ GPS-fel (kod ' + err.code + ').', 'error');
        if (btn) { btn.disabled = false; btn.classList.remove('fetching'); }
        var lbl2 = document.getElementById('bc-gpsBtnLabel');
        if (lbl2) lbl2.textContent = 'Försök igen';
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  } catch(e) {
    bcSetGpsHint('❌ GPS-fel: ' + e.message, 'error');
  }
}

function bcSetGpsHint(msg, type) {
  var el = document.getElementById('bc-gpsHint');
  if (!el) return;
  el.textContent = msg;
  el.className = 'bc-hint' + (type ? ' ' + type : '');
}

// ── Auto-rutt (triggas när start eller destination lämnas) ───
function bcAutoRoute() {
  var destEl  = document.getElementById('bc-dest');
  var startEl = document.getElementById('bc-start');
  if (!destEl) return;
  var destVal  = destEl.value.trim();
  var startVal = startEl ? startEl.value.trim() : '';

  if (!destVal || (!startVal && bcStartLat === null)) return;

  bcSetCalcStatus('🗺 Beräknar rutt...');
  bcRouteEndLat = null; // ny rutt på gång — gamla laddstopp får inte hänga kvar

  var startPromise = (bcStartLat !== null)
    ? Promise.resolve({ lat: bcStartLat, lon: bcStartLon })
    : bcGeocodeAddress(startVal);

  startPromise
    .then(function(start) {
      return bcGeocodeAddress(destVal)
        .then(function(end) {
          return bcFetchRoute(start.lon, start.lat, end.lon, end.lat)
            .then(function(route) {
              bcRouteStartLat = start.lat; bcRouteStartLon = start.lon;
              bcRouteEndLat   = end.lat;   bcRouteEndLon   = end.lon;
              var kmEl = document.getElementById('bc-km');
              if (kmEl) kmEl.value = parseFloat((route.distanceKm / 10).toFixed(1));
              bcShowMapRoute(
                start.lat, start.lon, end.lat, end.lon,
                route.coordinates,
                startVal || 'Start',
                destVal
              );
              bcSetCalcStatus('');
              // Ingen scroll till kartan här: bcDoCalculate scrollar till resultatet strax
              // efter, och två mjuka scrollningar i rad avbröt varandra - sidan hoppade.
            });
        });
    })
    .catch(function(e) {
      bcSetCalcStatus('⚠️ ' + e.message);
    });
}

// ── Geocoding & routing ───────────────────────────────
function bcGeocodeAddress(query) {
  return fetch('https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(query) + '&format=json&limit=1&accept-language=sv')
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (!data.length) throw new Error('Hittade inte "' + query + '" — kontrollera stavningen.');
      return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) };
    });
}

function bcFetchRoute(sLon, sLat, eLon, eLat) {
  return fetch('https://router.project-osrm.org/route/v1/driving/' + sLon + ',' + sLat + ';' + eLon + ',' + eLat + '?overview=full&geometries=geojson')
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.code !== 'Ok') throw new Error('Kunde inte beräkna rutt.');
      return {
        distanceKm: data.routes[0].distance / 1000,
        coordinates: data.routes[0].geometry.coordinates
      };
    });
}

/** Rund kartnål i sidans färger. sort: a = start, b = mål, s = laddstopp. */
function bcKartnal(sort, text) {
  return L.divIcon({ className: '', html: '<div class="bc-nal bc-nal-' + sort + '">' + text + '</div>', iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -16] });
}

/** Kartans rubrik: varifrån och vart. */
function bcKartrubrik(fran, till) {
  var titel = document.querySelector('#bc-mapCard .bc-map-title');
  if (!titel || !titel.firstChild) return;
  var namn = document.getElementById('bc-ruttNamn');
  if (!namn) {
    namn = document.createElement('span');
    namn.id = 'bc-ruttNamn';
    namn.className = 'bc-rutt-namn';
    titel.replaceChild(namn, titel.firstChild);
  }
  namn.textContent = fran + ' → ' + till;
  namn.title = namn.textContent;
}

function bcShowMapRoute(sLat, sLon, eLat, eLon, routeCoords, startName, endName) {
  var card = document.getElementById('bc-mapCard');
  if (card) card.classList.add('show');

  if (!bcMap) {
    bcMap = L.map('bc-map');
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(bcMap);
    bcFoljKartan();
  } else {
    if (bcRouteLayer) bcMap.removeLayer(bcRouteLayer);
    bcMap.eachLayer(function(l) { if (l instanceof L.Marker) bcMap.removeLayer(l); });
  }

  var latLngs = routeCoords.map(function(c) { return [c[1], c[0]]; });
  // Guldlinje på mörk kant, med ett sken under och ett ljus som löper från A till B.
  bcRouteLayer = L.featureGroup([
    L.polyline(latLngs, { color: '#facc15', weight: 18, opacity: 0.28, interactive: false }),
    L.polyline(latLngs, { color: '#1a1033', weight: 9, opacity: 0.95, interactive: false }),
    L.polyline(latLngs, { color: '#fbbf24', weight: 5, opacity: 1, interactive: false }),
    L.polyline(latLngs, { color: '#fffbe6', weight: 4, opacity: 1, interactive: false, className: 'bc-rutt-ljus' })
  ]).addTo(bcMap);

  // Namnen kan komma från en delad länk, så de måste skyddas innan de blir HTML.
  L.marker([sLat, sLon], { icon: bcKartnal('a', 'A'), title: 'Start' }).addTo(bcMap).bindPopup('<b>Start</b><br>' + bcEsc(startName));
  L.marker([eLat, eLon], { icon: bcKartnal('b', 'B'), title: 'Destination' }).addTo(bcMap).bindPopup('<b>Destination</b><br>' + bcEsc(endName));
  bcKartrubrik(startName, endName);

  bcKartaEgen = false;
  bcVisaHelaRutten();
}

// true när användaren själv har flyttat eller zoomat kartan — då låter vi utsnittet vara.
var bcKartaEgen = false;

/** Mäter om kartan och visar hela rutten, från A till B. */
function bcVisaHelaRutten() {
  if (!bcMap || !bcRouteLayer) return;
  bcMap.invalidateSize({ animate: false, pan: false });
  bcMap.fitBounds(bcRouteLayer.getBounds(), { padding: [24, 24], animate: false });
}

/**
 * Håller rutten i bild när kartan byter storlek (2026-12-20). Kartan ritas i full bredd när
 * rutten räknas ut och krymper till en spalt när resultatet visas. Leaflet märker bara att
 * FÖNSTRET ändras, så den räknade vidare på 1134 px i en ruta på 334: rutten hamnade utanför
 * till höger och varje utzoomning utgick från fel mitt.
 */
function bcFoljKartan() {
  var ruta = document.getElementById('bc-map');
  if (!ruta) return;
  ['pointerdown', 'wheel', 'keydown'].forEach(function(typ) {
    ruta.addEventListener(typ, function() { bcKartaEgen = true; }, { passive: true });
  });
  var titel = document.querySelector('#bc-mapCard .bc-map-title');
  if (titel && !titel.querySelector('.bc-hela-rutten')) {
    var knapp = document.createElement('button');
    knapp.type = 'button';
    knapp.className = 'bc-hela-rutten';
    knapp.textContent = 'Visa hela rutten';
    knapp.addEventListener('click', function() { bcKartaEgen = false; bcVisaHelaRutten(); });
    titel.appendChild(knapp);
  }
  if (typeof ResizeObserver === 'undefined') return;
  new ResizeObserver(function() {
    if (!bcMap || !ruta.clientWidth || !ruta.clientHeight) return;
    if (bcKartaEgen) bcMap.invalidateSize({ animate: false });
    else bcVisaHelaRutten();
  }).observe(ruta);
}

// ── Hjälpfunktioner ───────────────────────────────────
function bcShowError(msg) {
  var el = document.getElementById('bc-error');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
}
function bcClearError() {
  var el = document.getElementById('bc-error');
  if (el) el.classList.remove('show');
}
function bcSetCalcStatus(msg) {
  var el = document.getElementById('bc-calcStatus');
  if (el) el.textContent = msg;
}
function bcFmt(n, d) {
  return n.toLocaleString('sv-SE', { minimumFractionDigits: d, maximumFractionDigits: d });
}
function bcTrace(id, text, val) {
  var el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = '<span class="bc-tarrow">→</span> ' + text + ' <span class="bc-tval">' + val + '</span>';
}

// ── Count-up animation ────────────────────────────────
function bcCountUp(id, endVal, decimals) {
  var el = document.getElementById(id);
  if (!el) return;
  var startTime = null;
  var duration  = 900;
  function step(ts) {
    if (!startTime) startTime = ts;
    var p    = Math.min((ts - startTime) / duration, 1);
    var ease = 1 - Math.pow(1 - p, 3);
    el.textContent = bcFmt(endVal * ease, decimals);
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = bcFmt(endVal, decimals);
  }
  requestAnimationFrame(step);
}

// ── Demo-counter (localStorage, 30 per rullande timme för icke-prenumeranter) ──────────────
/*
 * Var 3 stycken LIVSTID fram till 2026-08-22 — en vägg, inte ett demo. Talet sattes då till detsamma
 * som sökningarna i CarAdvice (som sedan höjts, se CarController.SEARCHES_PER_HOUR), och av samma skäl: samma
 * pott för alla utan prenumeration, och kontot skapas för att prenumerera.
 *
 * Fönstret är rullande och inte livstid, för räknaren ligger i localStorage och kostar
 * ingenting per körning: själva beräkningen är ren matematik på redan cachad pris- och
 * förbrukningsdata, utan ett enda AI-anrop. En livstidsvägg tog alltså betalt för något som
 * inte kostar något — och den gick att kringgå genom att tömma webbläsarlagret.
 */
var BC_DEMO_MAX = 30;
var BC_DEMO_WINDOW_MS = 3600000;

// null = serverkollen har inte svarat ännu; true/false = verifierat svar från CarAdvice
var bcAuthValid = null;

// Sant om en berakning blockerades av demogransen — anvands for att kora om den
// automatiskt sa fort anvandaren loggat in (utan att hen behover klicka igen).
var bcWasDemoBlocked = false;

// Verifiera ca_token mot CarAdvice-backenden (samma konto som Bilrådgivningen/Elbilsladdning).
// 401/403 = ogiltig/utgången session → städa localStorage så demoläget gäller.
// Nätverksfel/5xx (t.ex. Render cold start) = fail open — token får gälla tills servern svarar.
function bcVerifyLogin() {
  var token = localStorage.getItem('ca_token');
  if (!token) { bcAuthValid = false; bcUpdateDemoUI(); return; }
  fetch('https://caradvice.onrender.com/api/auth/me', {
    headers: { 'Authorization': 'Bearer ' + token }
  }).then(function(res) {
    if (res.ok) {
      bcAuthValid = true;
      return res.json().then(function(u) {
        if (u && u.subscriptionStatus) localStorage.setItem('ca_status', u.subscriptionStatus);
      });
    }
    if (res.status === 401 || res.status === 403) {
      bcAuthValid = false;
      localStorage.removeItem('ca_token');
      localStorage.removeItem('ca_email');
      localStorage.removeItem('ca_status');
    }
  }).catch(function() {}).then(function() {
    bcUpdateDemoUI();
    // Blev anvandaren blockerad av demogransen och ar nu inloggad? Kor om berakningen.
    if (bcWasDemoBlocked && bcHasUnlimited()) { bcWasDemoBlocked = false; bcCalculate(); }
  });
}

/**
 * Obegränsad tillgång — kräver AKTIV PRENUMERATION, inte bara ett konto.
 *
 * Tidigare styrde en bcIsLoggedIn() åtkomsten, och den frågade bara om det fanns ett giltigt
 * token. Ett gratiskonto gav därför obegränsade sökningar, alltså precis det prenumerationen
 * säljer — och demot blev meningslöst för alla som orkade skapa ett konto.
 *
 * ca_status skrivs av bcVerifyLogin ur /api/auth/me och av CA_LOGIN-meddelandet. Innan
 * serverkollen svarat gäller det cachade värdet: en betalande får inte låsas ute för att
 * Render kallstartar, och en icke-betalande kan inte sätta värdet själv utan att också ha
 * ett token som servern underkänner vid nästa koll.
 *
 * body.logged-in är kvar med flit: det är sajtägarens egen genväg för att kunna testa
 * kalkylatorn utan att betala. Får sajten fler WordPress-användare blir den en lucka.
 */
function bcHasUnlimited() {
  if (document.body.classList.contains('logged-in')) return true;
  if (bcAuthValid === false) return false;
  return localStorage.getItem('ca_status') === 'active';
}
/** Tidsstämplar inom fönstret. Trasigt/gammalt värde ger tom lista — hellre släppa igenom. */
function bcDemoTimes() {
  var grans = Date.now() - BC_DEMO_WINDOW_MS;
  try {
    var raw = JSON.parse(localStorage.getItem('bc_demo_times') || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.filter(function(t) { return typeof t === 'number' && t >= grans; });
  } catch (e) { return []; }
}
function bcDemoRemaining() {
  return Math.max(0, BC_DEMO_MAX - bcDemoTimes().length);
}
/**
 * Kortsymbolen 💳 på Prenumerera-länkarna — samma symbol som den runda knappen på
 * bilrådgivningen och elbilssidan (.ca-rundknapp / .ev-rundknapp), så prenumerationen ser
 * likadan ut på alla tre sidorna. Texten står kvar; ikonen läggs i en egen rund bricka.
 *
 * CTA-knappen är statisk HTML i WordPress-blocket, så ikonen sätts in härifrån i stället för
 * att vänta på att blocket klistras om (samma grepp som texten i demoraden).
 */
var BC_KORT_IKON = '<span class="bc-kort-ik" aria-hidden="true">💳</span>';

function bcInjectKortStyles() {
  if (document.getElementById('bc-kort-styles')) return;
  var s = document.createElement('style');
  s.id = 'bc-kort-styles';
  s.textContent =
    '.bc-kort-ik{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;' +
      'width:24px;height:24px;border-radius:50%;font-size:.8rem;line-height:1;' +
      'background:rgba(15,12,41,.55);border:1px solid rgba(167,139,250,.38);' +
      'box-shadow:0 4px 12px -6px rgba(139,92,246,.85)}' +
    '.bc-kort-ik img.emoji{width:1em!important;height:1em!important;margin:0!important}' +
    '.bc-demo-banner a.bc-kortlank{display:inline-flex;align-items:center;gap:6px;vertical-align:middle;' +
      'padding:2px 11px 2px 3px;border-radius:20px;text-decoration:none;' +
      'background:rgba(139,92,246,.10);border:1px solid rgba(139,92,246,.35);color:#5b21b6;' +
      'transition:transform .15s ease,box-shadow .15s ease}' +
    '.bc-demo-banner a.bc-kortlank:hover{transform:translateY(-1px);box-shadow:0 6px 16px -8px rgba(139,92,246,.9)}' +
    '@media(prefers-reduced-motion:reduce){.bc-demo-banner a.bc-kortlank{transition:none}' +
      '.bc-demo-banner a.bc-kortlank:hover{transform:none}}';
  (document.head || document.documentElement).appendChild(s);
}

/**
 * Toppytan får samma skiftande aurora och vandrande färgkant som bilrådgivningens #ca-hero
 * och elbilsappens .ev-hero — de tre sidorna ska se släkt ut. Bränslets egen familj
 * (bärnsten/orange) bär auroran; husets lila, rosa och cyan går med i ringen.
 *
 * Blocket använde ::before/::after till två svävande bubblor. Auroran tar ::before i hela
 * ytans storlek och ringen tar ::after. Injiceras härifrån: WP-blocket är en manuell kopia.
 * Pausas när toppytan rullat ur bild, så den inte kostar något medan man läser resultatet.
 */
function bcHeroFarger() {
  var hero = document.querySelector('.bc-header');
  // Underrubriken säger allt kalkylatorn gör. Skrivs härifrån, så att WP-blocket slipper klistras om.
  var underrubrik = hero && hero.querySelector && hero.querySelector('p');
  // Sidans HTML har ett mjukt bindestreck före s:et, så telefonen bröt "Bränslekostnad-sberäkning".
  var titel = hero.querySelector('h2');
  if (titel) titel.innerHTML = 'Bränslekostnads<span class="bc-titel-slut">beräkning</span>';
  if (underrubrik) underrubrik.innerHTML = 'Räkna ut vad resan kostar, jämför bilar och se hur mycket du <strong>sparar på elbil</strong> med din årliga körsträcka.';
  if (!hero) return;
  if (!document.getElementById('bc-hero-farger')) {
    var s = document.createElement('style');
    s.id = 'bc-hero-farger';
    s.textContent =
      '@property --bc-rim-ang{syntax:"<angle>";initial-value:0deg;inherits:false}' +
      '@keyframes bc-rim{to{--bc-rim-ang:360deg}}' +
      '@keyframes bc-aurora{from{opacity:.62;transform:scale(1)}to{opacity:1;transform:scale(1.06) translate(1.5%,-1.5%)}}' +
      '.bc-header{isolation:isolate;border:1px solid rgba(251,191,36,.22);' +
        'box-shadow:0 8px 40px rgba(29,70,120,.30),0 0 80px rgba(249,115,22,.14),inset 0 1px 0 rgba(255,255,255,.09)}' +
      '.bc-header::before{top:0!important;left:0!important;right:auto!important;bottom:auto!important;' +
        'width:100%!important;height:100%!important;border-radius:0!important;z-index:0;' +
        'background:radial-gradient(ellipse at 72% 12%,rgba(251,191,36,.26) 0%,transparent 55%),' +
          'radial-gradient(ellipse at 18% 22%,rgba(56,189,248,.18) 0%,transparent 52%),' +
          'radial-gradient(ellipse at 12% 88%,rgba(249,115,22,.2) 0%,transparent 48%),' +
          'radial-gradient(ellipse at 88% 92%,rgba(244,114,182,.18) 0%,transparent 50%),' +
          'radial-gradient(ellipse at 52% 62%,rgba(167,139,250,.14) 0%,transparent 46%)!important;' +
        'animation:bc-aurora 12s ease-in-out infinite alternate!important}' +
      '.bc-header::after{top:0!important;left:0!important;right:0!important;bottom:0!important;' +
        'width:auto!important;height:auto!important;border-radius:inherit!important;padding:2px;z-index:0;' +
        'background:conic-gradient(from var(--bc-rim-ang),#fbbf24,#f97316,#f472b6,#a78bfa,#38bdf8,#fbbf24)!important;' +
        '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);' +
        'mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);' +
        '-webkit-mask-composite:xor;mask-composite:exclude;' +
        'opacity:.85;filter:saturate(140%);transform:none!important;animation:bc-rim 9s linear infinite!important}' +
      '.bc-header>*{position:relative;z-index:1}' +
      '.bc-header.bc-vilar,.bc-header.bc-vilar::before,.bc-header.bc-vilar::after{animation-play-state:paused!important}' +
      '@media(prefers-reduced-motion:reduce){.bc-header::before,.bc-header::after{animation:none!important}}';
    (document.head || document.documentElement).appendChild(s);
  }
  if (!hero.dataset.vilaKopplad && 'IntersectionObserver' in window) {
    hero.dataset.vilaKopplad = '1';
    new IntersectionObserver(function (poster) {
      poster.forEach(function (p) { hero.classList.toggle('bc-vilar', !p.isIntersecting); });
    }).observe(hero);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bcHeroFarger);
else bcHeroFarger();

/**
 * Sidan BAKOM appen får en aurora i skiftande färger, och appens yttre panel blir glas
 * (2026-09-27). WordPress-sektionen som bär appen var helt vit (temats #ffffff).
 *
 * Tre lager, inifrån och ut:
 *  - SEKTIONEN (närmaste .has-background runt appen) får en mättad bas i bärnsten, rosa, violett
 *    och cyan, plus två drivande lager: ::before bränslets varma familj, ::after husets kalla.
 *    Det kalla tonar hela vägen ut och in - det är det som gör att färgen skiftar.
 *  - APPENS PANEL (.bc-wrap) blir frostat glas: halvgenomskinlig, så auroran lyser igenom runt
 *    korten. Korten inuti lämnas vita - första försöket gjorde dem till glas och appen var
 *    bättre förut. Ingen backdrop-filter: bakom panelen finns bara mjuka gradienter, så oskärpan
 *    syns inte men hade räknats om varje bildruta medan auroran rör sig.
 *  - RUNT PANELEN en vandrande färgkant (samma grepp som toppytan) och ett färgsken som pulserar.
 *
 * Bara transform och opacity animeras, utom den tunna kanten (--bc-ram-ang), som är samma teknik
 * toppytan redan kör. Pausas när sektionen rullat ur bild, still vid reduced motion.
 */
function bcBakgrund() {
  var wrap = document.querySelector('.bc-wrap');
  if (!wrap) return;
  var sida = wrap.parentElement && wrap.parentElement.closest('.has-background');
  if (!sida) return;   // lokalt, utan WordPress runt appen: ingenting att färga
  sida.classList.add('bc-sida');
  if (!document.getElementById('bc-bakgrund')) {
    var s = document.createElement('style');
    s.id = 'bc-bakgrund';
    s.textContent =
      '@property --bc-ram-ang{syntax:"<angle>";initial-value:0deg;inherits:false}' +
      '@keyframes bc-ram{to{--bc-ram-ang:360deg}}' +
      '@keyframes bc-bg-drift{0%{transform:translate3d(-7%,-5%,0) rotate(0deg) scale(1)}' +
        '50%{transform:translate3d(5%,4%,0) rotate(9deg) scale(1.08)}100%{transform:translate3d(-3%,7%,0) rotate(-7deg) scale(1)}}' +
      '@keyframes bc-bg-skifte{from{opacity:0}to{opacity:1}}' +
      '@keyframes bc-glod{from{opacity:.45;transform:scale(1)}to{opacity:.85;transform:scale(1.025)}}' +
      '.bc-sida{position:relative;isolation:isolate;overflow:hidden;' +
        'background:linear-gradient(135deg,#fde68a 0%,#fbcfe8 34%,#ddd6fe 66%,#a5f3fc 100%)!important}' +
      '.bc-sida::before,.bc-sida::after{content:"";position:absolute;inset:-30%;z-index:-1;' +
        'pointer-events:none;will-change:transform,opacity}' +
      '.bc-sida::before{background:' +
        'radial-gradient(circle at 18% 20%,rgba(251,191,36,.75) 0%,transparent 42%),' +
        'radial-gradient(circle at 84% 16%,rgba(236,72,153,.60) 0%,transparent 44%),' +
        'radial-gradient(circle at 66% 84%,rgba(249,115,22,.55) 0%,transparent 46%);' +
        'animation:bc-bg-drift 22s ease-in-out infinite alternate}' +
      '.bc-sida::after{background:' +
        'radial-gradient(circle at 22% 78%,rgba(139,92,246,.70) 0%,transparent 44%),' +
        'radial-gradient(circle at 84% 56%,rgba(14,165,233,.62) 0%,transparent 44%),' +
        'radial-gradient(circle at 44% 14%,rgba(79,70,229,.50) 0%,transparent 40%);' +
        'animation:bc-bg-drift 28s ease-in-out infinite alternate-reverse,bc-bg-skifte 14s ease-in-out infinite alternate}' +
      '.bc-sida .bc-wrap{position:relative;isolation:isolate;' +
        'background:linear-gradient(160deg,rgba(255,255,255,.62) 0%,rgba(255,255,255,.34) 100%)!important;' +
        'border:1px solid rgba(255,255,255,.75);' +
        'box-shadow:0 24px 70px rgba(76,29,149,.28),0 6px 20px rgba(30,42,58,.10),' +
          'inset 0 1px 0 rgba(255,255,255,.95),inset 0 -1px 0 rgba(255,255,255,.4)}' +
      '.bc-sida .bc-wrap::before{content:"";position:absolute;inset:-22px;border-radius:42px;z-index:-1;' +
        'pointer-events:none;background:conic-gradient(from 0deg,#f59e0b,#ec4899,#8b5cf6,#0ea5e9,#f97316,#f59e0b);' +
        'filter:blur(30px);will-change:transform,opacity;animation:bc-glod 5s ease-in-out infinite alternate}' +
      '.bc-sida .bc-wrap::after{content:"";position:absolute;inset:-2px;border-radius:26px;padding:2px;z-index:5;' +
        'pointer-events:none;background:conic-gradient(from var(--bc-ram-ang),#fbbf24,#f97316,#ec4899,#8b5cf6,#0ea5e9,#fbbf24);' +
        '-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);' +
        'mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);' +
        '-webkit-mask-composite:xor;mask-composite:exclude;opacity:.9;animation:bc-ram 8s linear infinite}' +
      '.bc-sida.bc-bg-vilar::before,.bc-sida.bc-bg-vilar::after,' +
        '.bc-sida.bc-bg-vilar .bc-wrap::before,.bc-sida.bc-bg-vilar .bc-wrap::after{animation-play-state:paused}' +
      '@media(prefers-reduced-motion:reduce){.bc-sida::before,.bc-sida::after,' +
        '.bc-sida .bc-wrap::before,.bc-sida .bc-wrap::after{animation:none}}';
    (document.head || document.documentElement).appendChild(s);
  }
  if (!sida.dataset.bgVilaKopplad && 'IntersectionObserver' in window) {
    sida.dataset.bgVilaKopplad = '1';
    new IntersectionObserver(function (poster) {
      poster.forEach(function (p) { sida.classList.toggle('bc-bg-vilar', !p.isIntersecting); });
    }).observe(sida);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bcBakgrund);
else bcBakgrund();

/**
 * "Räkna ut kostnaden" som glasknapp (2026-09-27), i samma designspråk som bilrådgivningens
 * "Hitta min bil" och elbilsappen: lila→indigo-gradienten, 14 px rundning och glansstråket -
 * plus samma gula glöd som chatten (2026-12-22): ::after är ytan med ljuskanten som vandrar runt
 * (--bc-knapp-ang) och ::before skenet som andas bakom. Skenet animerar bara transform och opacity
 * och lever därför på telefonen också; kanten står still där. Kostnadsrutan i resultatet är
 * byggd likadant, fast mörk. Bara #bc-calcBtn - andra .bc-btn på sidan lämnas som de är.
 */
function bcGlasknapp() {
  if (document.getElementById('bc-glasknapp')) return;
  var s = document.createElement('style');
  s.id = 'bc-glasknapp';
  s.textContent =
    '@property --bc-knapp-ang{syntax:"<angle>";initial-value:0deg;inherits:false}' +
    '@keyframes bc-knapp-kant{to{--bc-knapp-ang:360deg}}' +
    '@keyframes bc-knapp-flod{0%,100%{background-position:0% 50%,0 0}50%{background-position:100% 50%,0 0}}' +
    '@keyframes bc-knapp-glans{0%,55%{transform:translateX(0) skewX(-18deg)}100%{transform:translateX(520%) skewX(-18deg)}}' +
    '#bc-results{scroll-margin-top:90px}' +
    '#bc-results.bc-inaktuell{opacity:.45;transition:opacity .2s}' +
    // Linjerna låg 16 px OVANFÖR cirklarna (margin-top:-16px i WP-blocket) - två grå streck
    // som inte hörde till något. Nu genom cirklarnas mitt (28 px cirkel, 2 px linje) och i
    // samma lila som de tända stegen. Rättat härifrån: WP-blocket är en manuell kopia.
    '.bc-step-line{margin-top:13px!important;border-radius:2px}' +
    '.bc-step.active+.bc-step-line{background:linear-gradient(90deg,#6366f1,#8b5cf6)!important;opacity:.6}' +
    '@keyframes bc-sken-andas{0%,100%{opacity:.5;transform:scale(.97)}50%{opacity:1;transform:scale(1.04)}}' +
    '@keyframes bc-tal-tand{0%{opacity:0;transform:scale(.7)}60%{opacity:1;transform:scale(1.08)}100%{transform:none}}' +
    '#bc-calcBtn{isolation:isolate;overflow:visible!important;min-height:58px;border:0!important;border-radius:16px!important;background:none!important;' +
      'box-shadow:none!important;color:#231500!important;font-weight:800!important;font-size:1.08rem!important;letter-spacing:.01em;font-family:"Segoe UI",system-ui,-apple-system,Roboto,sans-serif!important;animation:none!important}' +
    '#bc-calcBtn::after,.bc-scen .bc-res-item.bc-big::after{content:"";position:absolute;inset:0;left:0!important;top:0!important;width:auto!important;height:auto!important;' +
      'z-index:-1;border:2px solid transparent;border-radius:16px;pointer-events:none;transform:none!important;transition:none!important}' +
    '#bc-calcBtn::after{background:linear-gradient(180deg,rgba(255,255,255,.5),rgba(255,255,255,0) 50%) padding-box,linear-gradient(120deg,#fde047,#fbbf24 55%,#f59e0b) padding-box,' +
      'conic-gradient(from var(--bc-knapp-ang),#fffbeb,#f59e0b 20%,#b45309 45%,#fde047 70%,#fffbeb) border-box!important;' +
      'box-shadow:0 0 22px rgba(250,204,21,.65),0 8px 26px rgba(245,158,11,.4)!important;animation:bc-knapp-kant 5s linear infinite!important}' +
    '#bc-calcBtn::before,.bc-scen .bc-res-item.bc-big::before{content:"";position:absolute;inset:-26px -22px;z-index:-2;border-radius:48px;pointer-events:none;' +
      'background:radial-gradient(closest-side,rgba(253,224,71,.8),rgba(245,158,11,.4) 60%,transparent);filter:blur(14px);animation:bc-sken-andas 2.8s ease-in-out infinite}' +
    '#bc-calcBtn:hover{transform:translateY(-2px)}#bc-calcBtn:hover::after{filter:brightness(1.07);box-shadow:0 0 36px rgba(250,204,21,.95),0 12px 34px rgba(245,158,11,.5)!important}' +
    '#bc-calcBtn:active{transform:translateY(0) scale(.98)}' +
    '#bc-calcBtn:disabled{opacity:.75;cursor:progress}' +
    '#bc-calcBtn:focus-visible{outline:3px solid #fff;outline-offset:4px}' +
    // Kostnaden: mörk ruta med gult lysande tal.
    '.bc-scen .bc-res-item.bc-big{position:relative;isolation:isolate;margin:10px 0 12px;border:0;background:none;box-shadow:none;animation:none}' +
    '.bc-scen .bc-res-item.bc-big::before{inset:-34px -24px;border-radius:80px}' +
    '.bc-scen .bc-res-item.bc-big::after{background:radial-gradient(80% 130% at 50% 0%,#40327f,#171233 75%) padding-box,' +
      'conic-gradient(from var(--bc-knapp-ang),#fde047,#7c4a03 22%,#f59e0b 48%,#7c4a03 72%,#fde047) border-box;animation:bc-knapp-kant 6s linear infinite}' +
    '.bc-scen .bc-big .bc-rvalue{color:#fde047;text-shadow:0 0 22px rgba(250,204,21,.75)}' +
    '.bc-results.show .bc-big .bc-rvalue{animation:bc-tal-tand .7s cubic-bezier(.22,1,.36,1) .15s both}' +
    '@media(max-width:999px){#bc-calcBtn::after,.bc-scen .bc-res-item.bc-big::after{animation:none!important}}' +
    '@media(prefers-reduced-motion:reduce){#bc-calcBtn::before,#bc-calcBtn::after,.bc-scen .bc-big::before,.bc-scen .bc-big::after,.bc-results.show .bc-big .bc-rvalue{animation:none!important}}';
  (document.head || document.documentElement).appendChild(s);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bcGlasknapp);
else bcGlasknapp();

/**
 * Kalkylatorn som en böjd 3D-scen (2026-12-20): hela formuläret syns på en gång.
 *
 * Förut var appen 560 px bred på alla skärmar, så sträcka, fordon, pris och knappen låg under
 * varandra och man rullade två skärmar för att nå resultatet. Från 1000 px står de tre stegen nu
 * bredvid varandra. Ytterspalterna är vinklade inåt, och den man pekar på eller skriver i
 * vänder sig rakt fram. Resultatet får kartan till vänster och siffrorna till höger.
 *
 * Formuläret och utfallet (karta, laddstopp, resultat) läggs i varsin behållare, .bc-form och
 * .bc-utfall. Perspektivet sitter på .bc-form och inte på varje kort: priset, formeln och knappen
 * är tre syskon i samma spalt, och med en gemensam flyktpunkt ligger de i samma plan.
 *
 * Injiceras härifrån eftersom WP-blocket är en manuell kopia. Korten får sina klasser av
 * ordningen i blocket; saknas något av dem lämnas sidan som den var.
 */
function bcScen() {
  var wrap = document.querySelector('.bc-wrap');
  if (!wrap || !wrap.querySelectorAll) return;
  var kort = wrap.querySelectorAll('.bc-card');
  if (!kort || kort.length !== 3) return;
  for (var i = 0; i < 3; i++) kort[i].classList.add('bc-k' + (i + 1));
  wrap.classList.add('bc-scen');
  bcLasSektionen(wrap);
  bcSamla(wrap, 'bc-form', [kort[0], kort[1], kort[2], wrap.querySelector('.bc-formula'),
    document.getElementById('bc-error'), document.getElementById('bc-calcBtn'), document.getElementById('bc-calcStatus')]);
  bcSamla(wrap, 'bc-utfall', [document.getElementById('bc-mapCard'), document.getElementById('bc-results')]);
  if (document.getElementById('bc-scen-css')) return;
  var s = document.createElement('style');
  s.id = 'bc-scen-css';
  s.textContent =
    // ── Alla bredder: mörk panel i toppytans färger, så att de vita korten och texten runt dem syns
    '.bc-wrap.bc-scen{padding-bottom:18px;background:linear-gradient(180deg,#2b2468 0%,#1a1642 55%,#14112f 100%)!important;' +
      'border-color:rgba(167,139,250,.35)!important;box-shadow:0 0 60px rgba(139,92,246,.5),0 0 130px rgba(236,72,153,.28),0 24px 70px rgba(30,16,80,.45),inset 0 1px 0 rgba(255,255,255,.14)!important}' +
    // Skenet runt panelen låg i ::before med z-index:-1. Panelen är en egen stapelkontext, så det
    // målades OVANPÅ panelens bakgrund och grumlade allt runt korten. Nu är det en skugga.
    '.bc-wrap.bc-scen::before{display:none}' +
    // Stegraden var alltid helt tänd och upprepade kortens egna nummer.
    '.bc-scen .bc-steps{display:none}' +
    '.bc-scen .bc-header{margin-bottom:14px;box-shadow:none;border-color:transparent}' +
    '.bc-scen .bc-header p{color:rgba(255,255,255,.9);text-wrap:balance}.bc-scen .bc-header p strong{color:#fde047;font-weight:700;text-shadow:0 0 14px rgba(250,204,21,.6)}' +
    '.bc-scen .bc-demo-banner{padding:8px 14px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);color:#e6e3ff}' +
    '.bc-scen .bc-demo-banner a.bc-kortlank{color:#fff;background:rgba(139,92,246,.35);border-color:rgba(196,181,253,.5)}' +
    '.bc-scen .bc-calc-status{color:#c7d2fe;margin:0;min-height:0}' +
    '.bc-scen .bc-hint{color:#64748b}.bc-scen .bc-hint.loading{color:#2563eb}.bc-scen .bc-hint.error{color:#dc2626}' +
    // Ovalda drivmedel var bleka som avstängda knappar, fast de går att trycka på.
    '.bc-scen .bc-fuel-badges .bc-fuel-badge{opacity:.9;padding:7px 13px}.bc-scen .bc-fuel-badges .bc-fuel-badge.active{opacity:1;border-color:currentColor}' +
    '.bc-scen .bc-hint:empty{display:none}.bc-scen .bc-two-col{margin-bottom:14px}' +
    '.bc-scen .bc-fuel-hint{margin:-6px 0 10px;font-weight:500}' +
    // ── Märkesväggen: raderna viker sig bakåt i över- och underkanten (vinkeln sätts i bcMarkesvagg)
    '.bc-scen .bc-brand-grid{position:relative;gap:8px 6px;max-height:232px;padding:12px 10px;margin-bottom:10px;border:0;border-radius:14px;' +
      'background:radial-gradient(90% 60% at 50% 50%,#4338ca 0%,#26206b 60%,#17133f 100%);box-shadow:inset 0 0 0 1px rgba(167,139,250,.3);' +
      'scrollbar-width:thin;scrollbar-color:rgba(199,210,254,.5) transparent}' +
    '.bc-scen .bc-brand-chip{padding:6px 2px 5px}' +
    '.bc-scen .bc-brand-chip:hover{background:rgba(255,255,255,.14)}' +
    '.bc-scen .bc-brand-chip .bc-emblem{width:38px;height:38px;border-radius:10px;box-shadow:0 5px 10px rgba(5,3,25,.45);transition:transform .16s ease-out}' +
    '.bc-scen .bc-brand-chip:hover .bc-emblem,.bc-scen .bc-brand-chip:focus-visible .bc-emblem{transform:scale(1.14)}' +
    '.bc-scen .bc-brand-chip:focus-visible{box-shadow:0 0 0 2px #fff}' +
    '.bc-scen .bc-brand-namn{font-size:.68rem;color:#dfe3ff}' +
    '.bc-scen .bc-brand-chip.vald{background:rgba(251,191,36,.18);box-shadow:0 0 0 2px #fbbf24}.bc-scen .bc-brand-chip.vald .bc-brand-namn{color:#fde68a}' +
    // ── Resultatet: kostnaden först och närmast, de andra talen i en båge under
    '.bc-scen .bc-res-header{color:#6ee7b7;font-size:.8rem}' +
    '.bc-scen .bc-res-grid{perspective:900px}' +
    '.bc-scen .bc-res-item.bc-big{order:-1;text-align:center;padding:24px 16px}' +
    '.bc-scen .bc-big .bc-rvalue{font-size:3.3rem;font-variant-numeric:tabular-nums}.bc-scen .bc-big .bc-rlabel,.bc-scen .bc-big .bc-runit{color:rgba(255,255,255,.9)}' +
    '.bc-scen .bc-rlabel{color:#64748b}.bc-scen .bc-res-item:not(.bc-big) .bc-rvalue{font-size:1.55rem;font-variant-numeric:tabular-nums}' +
    '.bc-scen .bc-stops{margin:0 12px 14px;background:#fffbeb;border-color:#fcd34d;color:#422006}' +
    // ── Telefon: lägre toppyta, så att första fältet syns direkt
    '@media(max-width:999px){' +
      '.bc-scen .bc-header{padding:22px 18px 18px}.bc-scen .bc-header-icon{display:none}.bc-scen .bc-header h2{font-size:min(1.7rem,5.8vw);white-space:nowrap}' +
      '.bc-scen .bc-titel-slut{color:#fde047;text-shadow:0 0 16px rgba(250,204,21,.45)}' +
      // Under 16 px zoomar iPhone in sidan när man trycker i ett fält, och man får zooma ut själv.
      '.bc-scen :is(input,select,textarea){font-size:16px!important}' +
      '.bc-scen .bc-input-wrap :is(input,select){height:auto;min-height:48px;line-height:1.35}' +
      // Inget väntande dubbeltryck och en knapp som känns nedtryckt.
      '.bc-scen :is(button,a,select,label,input){touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
      '.bc-scen button:active{filter:brightness(1.18)}' +
      '.bc-scen .bc-demo-banner a.bc-kortlank{min-height:40px;box-sizing:border-box}' +
      '.bc-scen .bc-card{padding:18px 16px}.bc-scen .bc-card-title{margin-bottom:14px}' +
      '.bc-scen .bc-res-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.bc-scen .bc-res-item:not(.bc-big){padding:13px 14px}' +
      '.bc-scen .bc-res-item.bc-res-mil{grid-column:1/-1}' +
      '.bc-scen .bc-res-item:nth-child(3){transform:rotateY(9deg)}.bc-scen .bc-res-item:nth-child(4){transform:rotateY(-9deg)}' +
    '}' +
    '@media(max-width:440px){.bc-scen .bc-two-col{row-gap:14px}.bc-scen .bc-two-col .bc-field{margin:0}}' +
    // ── Bred skärm: tre spalter
    '@media(min-width:1000px){' +
      '.bc-wrap.bc-scen{max-width:1160px}' +
      '.bc-form{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.22fr) minmax(0,1fr);' +
        'grid-template-rows:1fr auto auto auto auto auto 1fr;align-items:start;perspective:1500px}' +
      // Toppytan blir en rad: ikon och rubrik till vänster, drivmedlen till höger.
      '.bc-scen .bc-header{display:grid;grid-template-columns:auto 1fr auto;column-gap:16px;align-items:center;text-align:left;padding:18px 26px}' +
      '.bc-scen .bc-header-icon{grid-row:1/3;margin:0}.bc-scen .bc-header h2{font-size:1.6rem;margin:0 0 2px;align-self:end}' +
      '.bc-scen .bc-header p{grid-column:2;align-self:start}.bc-scen .bc-header-fuel-row{grid-column:3;grid-row:1/3;margin:0}' +
      // Ytterspalterna är lägre än mitten och centreras mot den: lika mycket luft över som under.
      '.bc-form>.bc-k1,.bc-form>.bc-k2{grid-row:1/8;align-self:center;box-sizing:border-box}' +
      '.bc-form>.bc-k1{grid-column:1}.bc-form>.bc-k2{grid-column:2}' +
      '.bc-form>.bc-k3,.bc-form>.bc-formula,.bc-form>.bc-error,.bc-form>.bc-btn,.bc-form>.bc-calc-status{grid-column:3}' +
      '.bc-form>.bc-k3{grid-row:2}.bc-form>.bc-formula{grid-row:3}.bc-form>.bc-error{grid-row:4}.bc-form>.bc-btn{grid-row:5}.bc-form>.bc-calc-status{grid-row:6}' +
      '.bc-form>.bc-card{padding:20px 20px}.bc-scen .bc-card-title{margin-bottom:16px}' +
      // I en smal spalt blir start och mål för trånga bredvid varandra.
      '.bc-scen .bc-k1 .bc-two-col{grid-template-columns:1fr;gap:14px}.bc-scen .bc-k1 .bc-two-col .bc-field{margin:0}' +
      '.bc-scen .bc-brand-grid{max-height:236px}' +
      // Vinklarna. Den spalt man använder vänds rakt fram och kliver närmare.
      '.bc-form>.bc-k1,.bc-form>.bc-k3,.bc-form>.bc-formula,.bc-form>.bc-btn{transition:transform .45s cubic-bezier(.22,1,.36,1),box-shadow .25s,border-color .25s}' +
      '.bc-form>.bc-k1{transform-origin:100% 50%;transform:translateZ(-50px) rotateY(12deg)}' +
      '.bc-form>.bc-k2{transform:none}' +
      '.bc-form>.bc-k3,.bc-form>.bc-formula,.bc-form>.bc-btn{transform-origin:0 50%;transform:translateZ(-50px) rotateY(-12deg)}' +
      '.bc-form>.bc-k1:hover,.bc-form>.bc-k1:focus-within{transform:none;z-index:6}' +
      '.bc-form:has(>.bc-k3:hover,>.bc-k3:focus-within,>.bc-formula:hover,>.bc-btn:hover,>.bc-btn:focus-visible)>:is(.bc-k3,.bc-formula,.bc-btn){transform:none}' +
      // Resultatet
      '.bc-utfall:has(>.bc-map-card.show){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.22fr);grid-template-rows:auto 1fr;align-items:start}' +
      '.bc-utfall>.bc-map-card,.bc-utfall>.bc-stops{grid-column:1}' +
      '.bc-utfall:has(>.bc-map-card.show)>.bc-results{grid-column:2;grid-row:1/3}' +
      // Utan resultat än får kartan hela bredden.
      '.bc-utfall:not(:has(>.bc-results.show))>.bc-map-card{grid-column:1/-1}' +
      '.bc-utfall:has(>.bc-results.show)>.bc-map-card{margin-top:38px}.bc-scen #bc-map{height:400px}' +
      '.bc-scen .bc-results-inner{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:0 14px;align-items:start}' +
      '.bc-scen .bc-res-header,.bc-scen .bc-res-grid,.bc-scen .bc-login-cta{grid-column:1/-1}' +
      // Jämförelsen på en egen rad i full bredd, med luft efter.
      '.bc-scen .bc-compare,.bc-scen .bc-share-row,.bc-scen .bc-mer{grid-column:1/-1}.bc-scen .bc-compare{margin:6px 0 24px;padding:20px 22px}.bc-scen .bc-share-row{margin-bottom:22px}' +
      '.bc-scen .bc-res-grid{grid-template-columns:repeat(3,minmax(0,1fr))}' +
      '.bc-scen .bc-res-item:nth-child(2){transform:rotateY(12deg)}' +
      '.bc-scen .bc-res-item:nth-child(4){transform:rotateY(-12deg)}' +
      '.bc-scen .bc-res-item.bc-big{transform:none}.bc-scen .bc-res-item:not(.bc-big):hover{transform:scale(1.04)}' +
    '}' +
    '.bc-scen .bc-map-title{display:flex;align-items:center;justify-content:space-between;gap:10px}' +
    '.bc-hela-rutten{font-family:inherit;font-size:.78rem;font-weight:600;line-height:1;white-space:nowrap;color:#4338ca;background:#eef2ff;border:1px solid #c7d2fe;border-radius:999px;padding:8px 12px;cursor:pointer;text-transform:none;letter-spacing:0}' +
    '.bc-hela-rutten:hover,.bc-hela-rutten:focus-visible{background:#e0e7ff}' +
    '.bc-scen .bc-map-card{scroll-margin-top:90px}' +
    '@media(max-width:999px){.bc-scen #bc-map{height:260px}}' +
    '@media(prefers-reduced-motion:reduce){.bc-form>*,.bc-scen .bc-res-item{transform:none!important;transition:none!important}}';
  (document.head || document.documentElement).appendChild(s);
}
/**
 * Hindrar att sidan glider medan man läser resultatet (2026-12-20). Temats sektion runt
 * kalkylatorn har overflow:hidden och en animerad bakgrund som sticker ut nedanför. En sådan
 * ruta går att scrolla från skript, och scrollIntoView scrollade den 1 350 px. När bakgrunden
 * sedan rörde sig krympte utrymmet och hela innehållet drogs tillbaka. overflow:clip klipper
 * likadant men går inte att scrolla alls.
 */
function bcLasSektionen(wrap) {
  for (var el = wrap.parentElement; el && el !== document.body; el = el.parentElement) {
    if (getComputedStyle(el).overflowY !== 'hidden') continue;
    el.scrollTop = 0;
    el.style.overflow = 'clip';
  }
}

/** Flyttar elementen till en ny behållare på det första elementets plats. */
function bcSamla(wrap, klass, delar) {
  if (wrap.querySelector('.' + klass)) return;
  var ruta = document.createElement('div');
  ruta.className = klass;
  delar[0].parentNode.insertBefore(ruta, delar[0]);
  delar.forEach(function(d) { if (d) ruta.appendChild(d); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bcScen);
else bcScen();

/**
 * 3D på telefonen (2026-12-21, omskriven 2026-12-22 för att den hackade). Under 1000 px står stegen
 * under varandra och sidan böjs i rullningen: ett kort som kommer in nerifrån lutar bakåt och rätar
 * upp sig mot mitten av skärmen, och ett som lämnar uppåt lutar bakåt igen. I mittfältet ligger allt
 * plant, och kortet man skriver i ligger alltid plant. Kartan lutas inte: den är tung att rita om.
 *
 * Lutningen är en CSS-animation som drivs av rullningen (animation-timeline:view()). Webbläsaren kör
 * den utanför JavaScript, så den hänger med fingret även när sidan har annat att göra. Bara transform
 * animeras. Vridpunkten ligger därför i translateY(±50%/100%) och inte i transform-origin, som hade
 * flyttat tillbaka animationen till huvudtråden.
 *
 * Förut mättes korten med getBoundingClientRect i varje bildruta. Måttet innehöll lutningen som
 * nyss satts, så vinkeln påverkade sig själv och kortet darrade. Webbläsare utan rullningsanimation
 * får bcRullscenReserv, som mäter korten plana en gång och sedan bara räknar.
 */
var BC_RULLDELAR = ['.bc-form>.bc-card', '.bc-form>.bc-formula', '.bc-form>.bc-btn', '.bc-results-inner>*'];
function bcHarRullanimation() {
  return !!(window.CSS && CSS.supports && CSS.supports('animation-timeline:view()') && CSS.supports('animation-range:entry-crossing 0% entry-crossing 50svh'));
}
function bcRullscen() {
  if (!window.matchMedia || !window.requestAnimationFrame || !window.addEventListener) return;
  if (!document.getElementById('bc-rull-css')) {
    var egen = bcHarRullanimation();
    var val = BC_RULLDELAR.map(function(d) { return '.bc-scen ' + d; });
    var s = document.createElement('style');
    s.id = 'bc-rull-css';
    s.textContent =
      // Telefonen slipper det som ritas om i varje bildruta. De två drivande lagren bakom appen
      // (större än hela sektionen) blir en stilla bakgrund. Färgkanterna, rubriken och logotypen
      // lever när sidan står still och pausas medan man rullar (klassen bc-rullar på <html>).
      '@media(max-width:999px){' +
        '.bc-sida::before,.bc-sida::after{animation:none!important;will-change:auto!important;inset:0!important}' +
        '.bc-sida::after{opacity:.5}' +
        '#bc-calcBtn{animation:none!important}' +
        '.bc-src-badge,.bc-cmp-row.el .bc-cmp-ico{animation:none!important}' +
        '.bc-rullar :is(.vk-logo,.bc-page-title,.bc-header,.bc-src-dot,.bc-res-item.bc-big),' +
          '.bc-rullar :is(.bc-header,.bc-sida .bc-wrap,#bc-calcBtn)::before,.bc-rullar :is(.bc-header,.bc-sida .bc-wrap,#bc-calcBtn)::after' +
          '{animation-play-state:paused!important}' +
      '}' +
      (!egen ? '' :
      '@keyframes bc-rull-in{from{transform:translateY(-50%) perspective(800px) translateZ(-45px) rotateX(-18deg) translateY(50%)}' +
        'to{transform:translateY(-50%) perspective(800px) translateZ(0) rotateX(0deg) translateY(50%)}}' +
      '@keyframes bc-rull-ut{from{transform:translateY(50%) perspective(800px) translateZ(0) rotateX(0deg) translateY(-50%)}' +
        'to{transform:translateY(50%) perspective(800px) translateZ(-45px) rotateX(18deg) translateY(-50%)}}' +
      '@media(max-width:999px) and (prefers-reduced-motion:no-preference){' +
        val.join(',') + ',.bc-scen #bc-calcBtn{animation:bc-rull-in linear backwards,bc-rull-ut linear forwards!important;' +
          'animation-timeline:view(),view()!important;' +
          'animation-range:entry-crossing 0% entry-crossing 34svh,exit-crossing calc(100% - 35svh) exit-crossing 100%!important}' +
        val.map(function(v) { return v + ':focus-within'; }).join(',') + '{animation:none!important}' +
      '}');
    (document.head || document.documentElement).appendChild(s);
    bcPausaIRullning();
    if (egen) return;
  } else return;
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) bcRullscenReserv();
}

/** Sätter bc-rullar på <html> medan man rullar. Klassen byts bara när rullningen börjar och slutar. */
function bcPausaIRullning() {
  var rot = document.documentElement, vila = 0;
  if (!rot || !rot.classList) return;
  window.addEventListener('scroll', function() {
    if (vila) clearTimeout(vila); else rot.classList.add('bc-rullar');
    vila = setTimeout(function() { vila = 0; rot.classList.remove('bc-rullar'); }, 180);
  }, { passive: true });
}

/** Vinkeln för ett kort: 0 i mittfältet, upp till 1 vid kanterna. topp och botten räknas från skärmens överkant. */
function bcRullvinkel(topp, botten, vh) {
  if (topp > vh * .5) return { y: Math.min(1, (topp - vh * .5) / (vh * .5)), upp: false };
  if (botten < vh * .35) return { y: Math.min(1, (vh * .35 - botten) / (vh * .35)), upp: true };
  return { y: 0, upp: false };
}

/** Lutningen för webbläsare utan rullningsanimation: måtten läses när layouten ändras, aldrig i rullningen. */
function bcRullscenReserv() {
  var smal = window.matchMedia('(max-width:999px)');
  var ram = 0, matt = null, bredd = 0, vh = 700;
  function mat() {
    // Höjden läses bara när bredden ändras: adressfältet som fälls in ska inte flytta mittfältet.
    if (window.innerWidth !== bredd) { bredd = window.innerWidth; vh = window.innerHeight || 700; }
    var els = Array.prototype.slice.call(document.querySelectorAll(BC_RULLDELAR.map(function(d) { return '.bc-scen ' + d; }).join(',')));
    els.forEach(function(el) { el.style.transform = ''; });
    matt = els.map(function(el) {
      var r = el.getBoundingClientRect();
      return { el: el, topp: r.top + window.pageYOffset, h: r.height, nu: '' };
    });
  }
  function luta() {
    ram = 0;
    if (!matt) mat();
    var rull = window.pageYOffset;
    matt.forEach(function(m) {
      var t = '', topp = m.topp - rull;
      if (smal.matches && m.h && topp < vh * 1.3 && topp + m.h > -vh * .3 && !m.el.matches(':focus-within')) {
        var v = bcRullvinkel(topp, topp + m.h, vh);
        if (v.y > 0) {
          var o = v.upp ? 50 : -50;
          t = 'translateY(' + o + '%) perspective(800px) translateZ(' + (-90 * v.y).toFixed(1) + 'px) rotateX(' +
            ((v.upp ? 30 : -30) * v.y).toFixed(2) + 'deg) translateY(' + (-o) + '%)';
        }
      }
      if (t !== m.nu) { m.nu = t; m.el.style.transform = t; }
    });
  }
  function bestall() { if (!ram) ram = requestAnimationFrame(luta); }
  function matOm() { matt = null; bestall(); }
  window.addEventListener('scroll', bestall, { passive: true });
  window.addEventListener('resize', function() { if (window.innerWidth !== bredd) matOm(); });
  window.addEventListener('load', matOm);
  document.addEventListener('focusin', bestall);
  document.addEventListener('focusout', function() { setTimeout(bestall, 0); });
  if (window.ResizeObserver) new ResizeObserver(matOm).observe(document.body);
  bestall();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bcRullscen);
else bcRullscen();

/**
 * Böjer märkesrutan: raderna nära över- och underkanten viker sig bakåt och ytterkolumnerna
 * vinklas inåt, som Elbilsassistentens väggar. Mitten är plan, så det man läser är rakt.
 *
 * Måtten läses en gång när rutan byggs om eller byter storlek, aldrig under rullningen.
 */
function bcMarkesvagg(box) {
  if (!box || box._bcVagg || !box.addEventListener || typeof MutationObserver === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  box._bcVagg = true;
  var matt = null, ram = 0;
  function luta() {
    ram = 0;
    var halva = box.clientHeight / 2, b = box.clientWidth / 2;
    if (!halva || !b) return;   // hopfälld: ResizeObserver räknar om när den öppnas
    if (!matt) {
      matt = Array.prototype.map.call(box.children, function(k) {
        return { k: k, mitt: k.offsetTop + k.offsetHeight / 2, x: (k.offsetLeft + k.offsetWidth / 2 - b) / b };
      });
    }
    var centrum = box.scrollTop + halva;
    matt.forEach(function(m) {
      var y = (m.mitt - centrum) / halva;
      if (Math.abs(y) > 1.5) return;
      y = Math.max(-1.15, Math.min(1.15, y));
      m.k.style.transform = 'perspective(420px) translateZ(' + (-60 * y * y * y * y).toFixed(0) + 'px) rotateX(' +
        (-34 * y * y * y).toFixed(1) + 'deg) rotateY(' + (-16 * m.x).toFixed(1) + 'deg)';
    });
  }
  function bestall() { if (!ram) ram = requestAnimationFrame(luta); }
  function matOm() { matt = null; bestall(); }
  box.addEventListener('scroll', bestall, { passive: true });
  new MutationObserver(matOm).observe(box, { childList: true });
  if (window.ResizeObserver) new ResizeObserver(matOm).observe(box);
  matOm();
}

function bcKortIkonPaCta() {
  bcInjectKortStyles();
  var cta = document.querySelector('.bc-login-cta-btn');
  if (cta && !cta.querySelector('.bc-kort-ik')) cta.insertAdjacentHTML('afterbegin', BC_KORT_IKON);
}

function bcUpdateDemoUI() {
  var banner   = document.getElementById('bc-demoBanner');
  var loginCta = document.getElementById('bc-loginCta');

  if (bcHasUnlimited()) {
    if (banner)   banner.style.display   = 'none';
    if (loginCta) loginCta.style.display = 'none';
    // Inloggad -> lyft demosparren: aktivera knappen igen och ta bort ett ev.
    // kvarvarande "du har anvant alla N demosokningar"-meddelande
    var loggedBtn = document.getElementById('bc-calcBtn');
    if (loggedBtn) loggedBtn.disabled = false;
    var errEl = document.getElementById('bc-error');
    if (errEl && errEl.textContent.indexOf('demos') !== -1) bcClearError();
    return;
  }

  if (banner) banner.style.display = 'flex';

  var rem = bcDemoRemaining();
  // Texten byggs HÄR och inte i WordPress-blocket: blocket hade "av 5" hårdkodat medan
  // BC_DEMO_MAX var 3 (alltså "3 av 5"), och sa "Logga in för obegränsad tillgång" trots att
  // det är prenumerationen som ger det. Byggd från JS behöver blocket inte klistras om —
  // vilket är hela skälet att talet kunde höjas till 30 utan att WP-sidan rörs.
  var text = document.getElementById('bc-demoText');
  if (!text && banner) {
    text = document.createElement('span');
    text.id = 'bc-demoText';
    var gammal = banner.querySelector('span:not(#bc-demoText)');
    if (gammal) banner.replaceChild(text, gammal); else banner.appendChild(text);
  }
  if (text) {
    text.innerHTML = 'Demoläge — <strong>' + rem + ' av ' + BC_DEMO_MAX + '</strong> beräkningar kvar denna timme. '
      + '<a href="#" id="bc-demoSubLink" class="bc-kortlank">' + BC_KORT_IKON + 'Prenumerera</a> för obegränsad tillgång.';
    // Lyssnare i stället för inline onclick: sidans CSP tillåter inte inline-kod, och
    // attributet hade dessutom krävt tre lager av citattecken i en JS-byggd sträng.
    var lank = document.getElementById('bc-demoSubLink');
    if (lank) lank.addEventListener('click', function(ev) {
      ev.preventDefault();
      if (window.bcGuardOpenSubscribe) bcGuardOpenSubscribe();
      else window.open('https://caradvice.onrender.com/subscribe.html?from=bransle', '_blank', 'width=480,height=650,resizable=yes');
    });
  }
  bcKortIkonPaCta();
  var countEl = document.getElementById('bc-demoCount');
  if (countEl) countEl.textContent = rem;
  var ctaCountEl = document.getElementById('bc-loginCtaCount');
  if (ctaCountEl) ctaCountEl.textContent = BC_DEMO_MAX;
  var btn = document.getElementById('bc-calcBtn');
  if (rem === 0 && btn) btn.disabled = true;
}
function bcIncrementDemo() {
  var times = bcDemoTimes();
  times.push(Date.now());
  try { localStorage.setItem('bc_demo_times', JSON.stringify(times)); } catch (e) {}
  bcUpdateDemoUI();
}

// ── Beräkning ─────────────────────────────────────────
function bcCalculate() {
  bcClearError();
  bcSetCalcStatus('');
  // Tonas ned i stället för att döljas (2026-09-27). Att dölja resultatet krympte sidan, och
  // webbläsaren kastade då upp den - för att sedan scrolla ned igen när det nya resultatet kom.
  // Nedtonat syns det att siffrorna är gamla, och bcDoCalculate tänder dem igen.
  document.getElementById('bc-results').classList.add('bc-inaktuell');

  // Blockera om demo-gränsen är nådd
  if (!bcHasUnlimited() && bcDemoRemaining() === 0) {
    bcShowError('Du har använt alla ' + BC_DEMO_MAX + ' demosökningar. Prenumerera för obegränsad tillgång.');
    var loginCta = document.getElementById('bc-loginCta');
    if (loginCta) loginCta.style.display = 'flex';
    bcWasDemoBlocked = true; // kom ihag sa vi kan kora om berakningen direkt efter inloggning
    return;
  }
  bcWasDemoBlocked = false;

  var dest = document.getElementById('bc-dest').value.trim();
  var cons = parseFloat(document.getElementById('bc-cons').value);
  var pris = parseFloat(document.getElementById('bc-price').value);
  var btn  = document.getElementById('bc-calcBtn');

  if (isNaN(cons) || cons <= 0) {
    if (bcIsElectric) {
      bcShowError('Ange en giltig förbrukning i kWh/mil (t.ex. 1.75). En elbil drar i genomsnitt 1,5–2,0 kWh/mil.');
    } else {
      bcShowError('Ange en giltig förbrukning i l/10km (t.ex. 0.85).');
    }
    return;
  }
  if (isNaN(pris) || pris <= 0) {
    if (bcIsElectric) {
      bcShowError('Ange ett giltigt laddningspris i SEK/kWh (t.ex. 2.50).');
    } else {
      bcShowError('Ange ett giltigt bränslepris i SEK (t.ex. 19.50).');
    }
    return;
  }

  var startVal = document.getElementById('bc-start') ? document.getElementById('bc-start').value.trim() : '';

  if (!bcArslage && dest && (bcStartLat !== null || startVal)) {
    if (btn) { btn.disabled = true; btn.textContent = 'Beräknar rutt...'; }
    bcSetCalcStatus('🔍 Söker adresser...');
    bcRouteEndLat = null; // ny rutt på gång — gamla laddstopp får inte hänga kvar

    var startPromise2 = (bcStartLat !== null)
      ? Promise.resolve({ lat: bcStartLat, lon: bcStartLon })
      : bcGeocodeAddress(startVal);

    startPromise2
      .then(function(start) {
        bcSetCalcStatus('🗺 Ritar rutt...');
        return bcGeocodeAddress(dest)
          .then(function(end) {
            return bcFetchRoute(start.lon, start.lat, end.lon, end.lat)
              .then(function(route) {
                bcRouteStartLat = start.lat; bcRouteStartLon = start.lon;
                bcRouteEndLat   = end.lat;   bcRouteEndLon   = end.lon;
                document.getElementById('bc-km').value = parseFloat((route.distanceKm / 10).toFixed(1));
                bcShowMapRoute(start.lat, start.lon, end.lat, end.lon, route.coordinates,
                  startVal || 'Start', dest);
                bcSetCalcStatus('');
              });
          });
      })
      .catch(function(e) {
        bcSetCalcStatus('⚠️ ' + e.message + ' Använder manuellt angiven sträcka.');
      })
      .finally(function() {
        if (btn) { btn.disabled = false; btn.textContent = bcKnapptext(); }
        bcDoCalculate(cons, pris);
      });
  } else {
    bcDoCalculate(cons, pris);
  }
}

/** Sträckan i en enda ruta: "5,40 mil = 54 km". WP-blocket har två, så kilometerrutan döljs. */
// ── En resa eller per år (2026-12-22) ────────────────────────────
// Panelen Sträcka har två lägen. I årsläget räknas allt i resultatet på körsträckan per år, och
// det som bara hör till en resa (karta, laddstopp, pendling, tur och retur) är dolt.
var bcArslage = false;

/** Sträckan som gäller: { mil, enkel, retur }. mil är NaN när resans fält är tomt. */
function bcInStracka() {
  if (bcArslage) return { mil: bcLasArMil(), enkel: bcLasArMil(), retur: false };
  var enkel = parseFloat(document.getElementById('bc-km').value), el = document.getElementById('bc-returresa');
  var retur = !!(el && el.checked);
  return { mil: retur ? enkel * 2 : enkel, enkel: enkel, retur: retur };
}

function bcKnapptext() { return bcArslage ? 'Räkna ut årskostnaden' : 'Räkna ut kostnaden'; }

function bcSattLage(ar) {
  ar = !!ar;
  if (ar === bcArslage) return;
  bcArslage = ar;
  bcRitaLage();
  var res = document.getElementById('bc-results');
  if (!res || !res.classList.contains('show')) return;
  bcDoljSmyg();
  if (bcInStracka().mil > 0) bcRefreshCalc();
  else res.classList.remove('show');                    // ingen resa ifylld: visa inte årets siffror som en resa
}

function bcRitaLage() {
  var wrap = document.querySelector('.bc-wrap'), btn = document.getElementById('bc-calcBtn'), karta = document.getElementById('bc-mapCard');
  if (wrap && wrap.classList) wrap.classList.toggle('bc-arslage', bcArslage);
  if (btn && !btn.disabled) btn.textContent = bcKnapptext();
  var resa = document.getElementById('bc-lageResa'), ar = document.getElementById('bc-lageAr');
  if (resa) resa.setAttribute('aria-pressed', String(!bcArslage));
  if (ar) ar.setAttribute('aria-pressed', String(bcArslage));
  if (karta) {                                           // kartan har en egen spalt så länge den har klassen show
    if (bcArslage && karta.classList.contains('show')) { karta.classList.remove('show'); karta.setAttribute('data-vilar', '1'); }
    else if (!bcArslage && karta.getAttribute && karta.getAttribute('data-vilar')) { karta.classList.add('show'); karta.removeAttribute('data-vilar'); }
  }
  bcRitaArFalt(null);
}

/** Bygger växlaren och årspanelen i Sträcka-kortet. Härifrån, för WP-blocket är en manuell kopia. */
function bcInitLage() {
  var km = document.getElementById('bc-km'), kort = km && km.closest && km.closest('.bc-card');
  if (!kort || !kort.querySelector || document.getElementById('bc-lage')) return;
  var titel = kort.querySelector('.bc-card-title');
  if (!titel) return;
  bcInjectTvaStyles();
  var resa = document.createElement('div');
  resa.className = 'bc-resa-del';
  while (titel.nextSibling) resa.appendChild(titel.nextSibling);
  var lage = document.createElement('div');
  lage.id = 'bc-lage';
  lage.className = 'bc-lage';
  lage.setAttribute('role', 'group');
  lage.setAttribute('aria-label', 'Räkna på');
  lage.innerHTML = '<button type="button" id="bc-lageResa" aria-pressed="true">En resa</button><button type="button" id="bc-lageAr" aria-pressed="false">Per år</button>';
  var ar = document.createElement('div');
  ar.className = 'bc-ar-del';
  ar.innerHTML = '<label for="bc-panelMil">Så långt kör jag per år</label>' +
    '<div class="bc-ar-tal"><input id="bc-panelMil" type="text" inputmode="numeric" maxlength="6" autocomplete="off"><em>mil</em></div>' +
    '<input id="bc-panelDrag" class="bc-ar-drag" type="range" min="100" max="4000" step="100" aria-label="Mil per år">' +
    '<div class="bc-forslag bc-ar-priser" id="bc-panelVal">' + [500, 1000, 1500, 2000].map(function(m) {
      return '<button type="button" data-mil="' + m + '">' + bcFmt(m, 0) + ' mil</button>'; }).join('') + '</div>' +
    '<p class="bc-hint" id="bc-panelHint"></p>';
  kort.appendChild(lage); kort.appendChild(resa); kort.appendChild(ar);
  // Kortet lutar på telefon och rätar upp sig när något i det får fokus. Då hann knappen flytta sig
  // mellan ned och upp, och trycket räknades inte. Tangentbordet påverkas inte.
  document.addEventListener('mousedown', function(e) {
    if (e.target.closest && e.target.closest('.bc-scen button, .bc-scen summary')) e.preventDefault();
  });
  document.getElementById('bc-lageResa').addEventListener('click', function() { bcSattLage(false); });
  document.getElementById('bc-lageAr').addEventListener('click', function() { bcSattLage(true); });
  document.getElementById('bc-panelMil').addEventListener('input', function() { bcSattArMil(parseInt(this.value.replace(/\D/g, ''), 10), this); });
  document.getElementById('bc-panelMil').addEventListener('blur', function() { bcRitaArFalt(null); });
  document.getElementById('bc-panelDrag').addEventListener('input', function() { bcSattArMil(+this.value, this); });
  document.getElementById('bc-panelVal').addEventListener('click', function(e) {
    var b = e.target.closest && e.target.closest('[data-mil]');
    if (b) bcSattArMil(+b.getAttribute('data-mil'));
  });
  bcRitaLage();
}

/** Rubrikerna i resultatet säger om siffrorna gäller resan eller året. */
function bcResultatRubriker(kostnad) {
  function rubrik(id, text, enhet) {
    var el = document.getElementById(id), ruta = el && el.closest && el.closest('.bc-res-item');
    if (!ruta || !ruta.querySelector) return;
    var l = ruta.querySelector('.bc-rlabel'), u = ruta.querySelector('.bc-runit');
    if (l) l.textContent = text;
    if (u && enhet) u.textContent = enhet;
  }
  rubrik('bc-rCost', bcArslage ? 'Bränslekostnad per år' : 'Total bränslekostnad', bcArslage ? 'kr per år, ' + bcFmt(kostnad / 12, 0) + ' kr i månaden' : 'svenska kronor (SEK)');
  rubrik('bc-rMil', bcArslage ? 'Körsträcka per år' : 'Sträcka');
}

function bcVisaStracka(mil) {
  bcCountUp('bc-rMil', mil, 2);
  var kmEl = document.getElementById('bc-rKm'), milEl = document.getElementById('bc-rMil');
  var kmRuta = kmEl && kmEl.closest('.bc-res-item'), milRuta = milEl && milEl.closest('.bc-res-item');
  if (kmRuta) kmRuta.style.display = 'none';
  if (!milRuta) return;
  milRuta.classList.add('bc-res-mil');
  var enhet = milRuta.querySelector('.bc-runit');
  if (enhet) enhet.textContent = 'mil = ' + bcFmt(mil * 10, 0) + ' km';
}

function bcDoCalculate(cons, pris) {
  bcCmpNy = true;
  bcRitaPlatsText();
  var stracka = bcInStracka(), milOneWay = stracka.enkel;
  if (isNaN(milOneWay) || milOneWay <= 0) {
    bcShowError('Ange en körsträcka i mil, eller fyll i destination och aktivera GPS för automatisk beräkning.');
    return;
  }
  var returresa = stracka.retur, mil = stracka.mil;
  var km     = mil * 10;
  var amount = mil * cons; // liter eller kWh
  var kostnad = amount * pris;

  bcVisaStracka(mil);
  bcCountUp('bc-rLiters', amount,  2);
  bcCountUp('bc-rCost',   kostnad, 2);
  bcResultatRubriker(kostnad);

  if (returresa) {
    bcTrace('bc-t1', bcFmt(milOneWay,2) + ' mil × 2 (tur & retur) =', bcFmt(mil,2) + ' mil (' + bcFmt(km,1) + ' km)');
  } else {
    bcTrace('bc-t1', bcFmt(mil,2) + ' mil =', bcFmt(km,1) + ' km');
  }
  if (bcIsElectric) {
    bcTrace('bc-t2', bcFmt(mil,2) + ' mil × ' + bcFmt(cons,2) + ' kWh/mil =', bcFmt(amount,2) + ' kWh');
    bcTrace('bc-t3', bcFmt(amount,2) + ' kWh × ' + bcFmt(pris,2) + ' SEK/kWh =', bcFmt(kostnad,2) + ' SEK');
  } else {
    bcTrace('bc-t2', bcFmt(mil,2) + ' mil × ' + bcFmt(cons,2) + ' l/10km =', bcFmt(amount,2) + ' liter');
    bcTrace('bc-t3', bcFmt(amount,2) + ' l × ' + bcFmt(pris,2) + ' SEK/l =', bcFmt(kostnad,2) + ' SEK');
  }
  bcTrace('bc-t4', 'Kostnad per mil:', bcFmt(kostnad / mil, 2) + ' SEK/mil');
  bcRenderCo2(amount * bcCo2Factor());
  bcRenderComparison(mil);   // före bcRenderExtras, som lägger sig efter panelen
  bcRenderExtras(mil, kostnad);
  bcRenderAr();
  bcFetchChargeStops();
  bcRenderShareButton();
  // Håll adressfältets URL delbar — bokmärke/kopiera fungerar direkt
  try { history.replaceState(null, '', bcBuildShareUrl()); } catch(e) {}

  document.getElementById('bc-results').classList.add('show');
  document.getElementById('bc-results').classList.remove('bc-inaktuell');
  // Till RESULTATET (2026-09-27). Förut scrollades kartan till "närmaste" läge, vilket ofta
  // betydde att sidan knappt rörde sig och resultatet låg kvar under kanten. scroll-margin-top
  // i bcGlasknapp() håller rubriken fri från WordPress-temats huvud.
  // Ligger kartan ovanför resultatet (mobil) är det den som ska hamna överst, annars
  // rullas rutten förbi.
  var bcMal = document.getElementById('bc-results');
  var bcKort = document.getElementById('bc-mapCard');
  if (bcKort && bcKort.classList.contains('show') && window.matchMedia &&
      window.matchMedia('(max-width:999px)').matches) bcMal = bcKort;
  bcMal.scrollIntoView({ behavior: 'smooth', block: 'start' });
  bcSmygFram();

  // Räkna upp demo-counter om utloggad
  if (!bcHasUnlimited()) {
    bcIncrementDemo();
    if (bcDemoRemaining() === 0) {
      bcShowError('Du har nu använt alla ' + BC_DEMO_MAX + ' demosökningar. Prenumerera för obegränsad tillgång.');
    }
  }
}

// ── Räkna om direkt när returresa-kryssrutan ändras ──────────────
// Används när resultaten redan visas – triggar inte ny rutthämtning
// och räknar inte upp demo-countern.
function bcRefreshCalc() {
  bcRitaPlatsText();
  var resultsEl = document.getElementById('bc-results');
  if (!resultsEl || !resultsEl.classList.contains('show')) return;
  var cons = parseFloat(document.getElementById('bc-cons').value);
  var pris = parseFloat(document.getElementById('bc-price').value);
  if (isNaN(cons) || cons <= 0 || isNaN(pris) || pris <= 0) return;
  var stracka = bcInStracka(), milOneWay = stracka.enkel;
  if (isNaN(milOneWay) || milOneWay <= 0) return;

  var returresa = stracka.retur, mil = stracka.mil;
  var km     = mil * 10;
  var amount = mil * cons;
  var kostnad = amount * pris;

  bcVisaStracka(mil);
  bcCountUp('bc-rLiters', amount,  2);
  bcCountUp('bc-rCost',   kostnad, 2);
  bcResultatRubriker(kostnad);

  if (returresa) {
    bcTrace('bc-t1', bcFmt(milOneWay,2) + ' mil × 2 (tur & retur) =', bcFmt(mil,2) + ' mil (' + bcFmt(km,1) + ' km)');
  } else {
    bcTrace('bc-t1', bcFmt(mil,2) + ' mil =', bcFmt(km,1) + ' km');
  }
  if (bcIsElectric) {
    bcTrace('bc-t2', bcFmt(mil,2) + ' mil × ' + bcFmt(cons,2) + ' kWh/mil =', bcFmt(amount,2) + ' kWh');
    bcTrace('bc-t3', bcFmt(amount,2) + ' kWh × ' + bcFmt(pris,2) + ' SEK/kWh =', bcFmt(kostnad,2) + ' SEK');
  } else {
    bcTrace('bc-t2', bcFmt(mil,2) + ' mil × ' + bcFmt(cons,2) + ' l/10km =', bcFmt(amount,2) + ' liter');
    bcTrace('bc-t3', bcFmt(amount,2) + ' l × ' + bcFmt(pris,2) + ' SEK/l =', bcFmt(kostnad,2) + ' SEK');
  }
  bcTrace('bc-t4', 'Kostnad per mil:', bcFmt(kostnad / mil, 2) + ' SEK/mil');
  bcRenderCo2(amount * bcCo2Factor());
  bcRenderComparison(mil);   // före bcRenderExtras, som lägger sig efter panelen
  bcRenderExtras(mil, kostnad);
  bcRenderAr();
}

// ── CO₂-utsläpp per resa ─────────────────────────────────────────
// Bensin/diesel: kg CO₂ per liter vid förbränning (Trafikverkets schabloner).
// El: kg CO₂ per kWh med svensk produktionsmix — inte livscykelvärden.
var BC_CO2 = { petrol: 2.36, diesel: 2.68, electric: 0.04 };

function bcCo2Factor() {
  return bcIsElectric ? BC_CO2.electric : bcIsDiesel ? BC_CO2.diesel : BC_CO2.petrol;
}

// Injicerar en CO₂-ruta i resultatgriden (före totalkostnadskortet)
function bcRenderCo2(co2kg) {
  var grid = document.querySelector('#bc-results .bc-res-grid');
  if (!grid) return;
  var item = document.getElementById('bc-co2Item');
  if (!item) {
    item = document.createElement('div');
    item.className = 'bc-res-item';
    item.id = 'bc-co2Item';
    item.innerHTML = '<div class="bc-rlabel">CO₂-utsläpp</div>' +
      '<div class="bc-rvalue" id="bc-rCo2">—</div>' +
      '<div class="bc-runit" id="bc-rCo2Unit">kg CO₂</div>';
    grid.insertBefore(item, grid.querySelector('.bc-big'));
  }
  var unitEl = document.getElementById('bc-rCo2Unit');
  if (unitEl) unitEl.textContent = bcIsElectric ? 'kg CO₂ · svensk elmix' : 'kg CO₂ · vid förbränning';
  bcCountUp('bc-rCo2', co2kg, co2kg < 10 ? 2 : 1);
}

// ── Extrarader: milersättning, samåkning och pendlingskalkyl ─────
var BC_MILERSATTNING = 25;  // kr/mil — Skatteverkets skattefria schablon för egen bil
var BC_WORKDAYS = 220;      // arbetsdagar/år i pendlingskalkylen
var bcPersons = 1, bcCommute = false, bcLastMil = 0, bcLastCost = 0;
// Öppet läge lever kvar över en ny beräkning: har man fällt upp pendlingen ska den inte slå
// igen bara för att man ändrade sträckan.
var bcMerOppen = false;

function bcSyncMer() {
  var knapp = document.getElementById('bc-merKnapp');
  var panel = document.getElementById('bc-merPanel');
  if (!knapp || !panel) return;
  knapp.setAttribute('aria-expanded', bcMerOppen ? 'true' : 'false');
  panel.hidden = !bcMerOppen;
}

function bcInjectExtrasStyles() {
  if (document.getElementById('bc-extras-styles')) return;
  var s = document.createElement('style');
  s.id = 'bc-extras-styles';
  s.textContent =
    // Sist av allt och lågmält: det här är tillval, inte resultatet.
    '.bc-mer{margin:6px 0 4px;text-align:center}' +
    '.bc-mer-knapp{display:inline-flex;align-items:center;gap:9px;min-height:40px;padding:8px 14px;background:none;border:0;border-radius:999px;' +
      'font:inherit;font-size:.8rem;font-weight:500;color:rgba(224,231,255,.78);cursor:pointer}' +
    '.bc-mer-knapp:hover{color:#fff;background:rgba(255,255,255,.08)}' +
    '.bc-mer-knapp:focus-visible{outline:2px solid #a5b4fc;outline-offset:2px}' +
    '.bc-mer-pil{width:7px;height:7px;margin-top:-4px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .2s}' +
    '.bc-mer-knapp[aria-expanded="true"] .bc-mer-pil{transform:rotate(225deg);margin-top:4px}' +
    '.bc-mer-panel{box-sizing:border-box;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 34px;margin-top:8px;padding:20px 22px;' +
      'background:#fff;color:#475569;border-radius:14px;font-size:.86rem;line-height:1.6;text-align:left}' +
    '.bc-mer-panel[hidden]{display:none}' +
    '.bc-mer-topp{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:4px;padding-bottom:6px;border-bottom:1px solid #e2e8f0;color:#1e293b}' +
    '.bc-mer-titel{font-weight:700}.bc-mer-tal{font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}' +
    '@media(max-width:640px){.bc-mer-panel{grid-template-columns:minmax(0,1fr);padding:18px 16px}}' +
    '.bc-mer-kropp label{display:inline-flex;align-items:center;gap:8px;margin:0;font-size:inherit;font-weight:500;line-height:1.5;color:inherit;cursor:pointer}' +
    '.bc-mer-kropp input[type="checkbox"]{width:18px;height:18px;margin:0;flex:none;accent-color:#4f46e5}' +
    '.bc-mer-val{font-weight:500;color:#64748b}' +
    '@media(prefers-reduced-motion:reduce){.bc-mer-pil{transition:none}}' +
    '.bc-extra-good{color:#059669;font-weight:600}' +
    '.bc-extra-bad{color:#d97706;font-weight:600}' +
    '.bc-pers-chip{display:inline-block;min-width:30px;padding:3px 8px;margin:0 3px;border-radius:8px;' +
      'border:1px solid rgba(99,102,241,.35);background:transparent;cursor:pointer;font:inherit}' +
    '.bc-pers-chip.active{background:#6366f1;color:#fff;border-color:#6366f1;font-weight:700}' +
    '.bc-stops{margin-top:14px;padding:12px 16px;background:rgba(245,158,11,.07);' +
      'border:1px solid rgba(245,158,11,.25);border-radius:12px;font-size:.88rem;line-height:1.7}' +
    '.bc-stops-title{font-weight:700;margin-bottom:4px}' +
    '.bc-stops-note{margin-top:6px;font-size:.76rem;opacity:.65}';
  document.head.appendChild(s);
}

function bcEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function bcRenderExtras(mil, kostnad) {
  bcInjectExtrasStyles();
  bcLastMil = mil;
  bcLastCost = kostnad;
  var trace = document.querySelector('#bc-results .bc-trace');
  if (!trace) return;
  var box = document.getElementById('bc-mer');
  if (!box) {
    box = document.createElement('div');
    box.id = 'bc-mer';
    box.className = 'bc-mer';
    var del = function(namn, titel, kropp) {
      return '<div class="bc-mer-del"><div class="bc-mer-topp"><span class="bc-mer-titel">' + titel + '</span>' +
        '<span class="bc-mer-tal" id="bc-mer-' + namn + '-tal"></span></div>' +
        '<div class="bc-mer-kropp" id="bc-mer-' + namn + '-kropp">' + kropp + '</div></div>';
    };
    box.innerHTML = '<button type="button" class="bc-mer-knapp" id="bc-merKnapp" aria-expanded="false" aria-controls="bc-merPanel">' +
        'Dela kostnaden, pendling och milersättning<span class="bc-mer-pil" aria-hidden="true"></span></button>' +
      '<div class="bc-mer-panel" id="bc-merPanel" hidden>' +
        del('dela', 'Dela kostnaden', 'Antal i bilen: <span id="bc-persChips"></span>') +
        del('pendla', 'Pendling', '<label><input type="checkbox" id="bc-commuteChk">' +
          'Räkna ut årskostnaden</label> <span id="bc-annualCost"></span>') +
        del('ers', 'Skatteverkets milersättning', '<span id="bc-milersRow"></span>') +
      '</div>';
    trace.parentNode.appendChild(box); // sist i resultatet
    // Uträkningen ligger i WP-blocket. Den fälls ihop där den står, direkt under siffrorna.
    bcInjectTvaStyles();
    var steg = document.createElement('details');
    steg.id = 'bc-steg';
    steg.className = 'bc-steg';
    steg.innerHTML = '<summary><span class="bc-steg-ikon" aria-hidden="true">=</span>Så räknade vi<span class="bc-steg-formel" id="bc-stegFormel"></span><span class="bc-steg-tal" id="bc-mer-steg-tal"></span></summary>';
    trace.parentNode.insertBefore(steg, trace);
    var flode = document.createElement('ol');
    flode.id = 'bc-flode';
    flode.className = 'bc-flode';
    steg.appendChild(flode);
    steg.appendChild(trace);
    document.getElementById('bc-merKnapp').addEventListener('click', function() {
      bcMerOppen = !bcMerOppen;
      bcSyncMer();
    });
    var chips = document.getElementById('bc-persChips');
    for (var i = 1; i <= 5; i++) {
      (function(n) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'bc-pers-chip';
        b.id = 'bc-pers' + n;
        b.textContent = n;
        b.addEventListener('click', function() { bcPersons = n; bcUpdateExtras(); });
        chips.appendChild(b);
      })(i);
    }
    document.getElementById('bc-commuteChk').addEventListener('change', function() {
      bcCommute = !!this.checked;
      bcUpdateExtras();
    });
  }
  // Synka state (t.ex. från delad länk) till kontrollerna
  var chk = document.getElementById('bc-commuteChk');
  if (chk) chk.checked = bcCommute;
  bcSyncMer();
  bcUpdateExtras();
  bcRitaFlode(mil, kostnad);
}

function bcUpdateExtras() {
  function tal(namn, html) {
    var el = document.getElementById('bc-mer-' + namn + '-tal');
    if (el) el.innerHTML = html;
  }
  var ers  = bcLastMil * BC_MILERSATTNING;
  var diff = ers - bcLastCost;
  var milers = document.getElementById('bc-milersRow');
  if (milers) {
    milers.innerHTML = 'Skatteverkets skattefria ersättning är ' + BC_MILERSATTNING + ' kr/mil, alltså <strong>' +
      bcFmt(ers, 0) + ' kr</strong> för resan. ' +
      (diff >= 0
        ? 'Det täcker kostnaden med ' + bcFmt(diff, 0) + ' kr över.'
        : 'Det saknas ' + bcFmt(-diff, 0) + ' kr för att täcka kostnaden.');
  }
  tal('steg', bcLastMil > 0 ? bcFmt(bcLastCost / bcLastMil, 2) + ' kr/mil' : '');
  tal('ers', bcLastMil > 0
    ? (diff >= 0
        ? '<span class="bc-extra-good">+' + bcFmt(diff, 0) + ' kr</span>'
        : '<span class="bc-extra-bad">−' + bcFmt(-diff, 0) + ' kr</span>')
    : '');
  tal('dela', bcPersons > 1 ? bcFmt(bcLastCost / bcPersons, 0) + ' kr/person' : '<span class="bc-mer-val">1 person</span>');
  for (var i = 1; i <= 5; i++) {
    var c = document.getElementById('bc-pers' + i);
    if (c) c.classList.toggle('active', i === bcPersons);
  }
  var annual = document.getElementById('bc-annualCost');
  if (annual) {
    if (bcCommute) {
      var retur = document.getElementById('bc-returresa');
      // Utan retur-kryss antas pendlaren ändå köra hem — dubbla dagskostnaden
      var dagskostnad = (retur && retur.checked) ? bcLastCost : bcLastCost * 2;
      annual.innerHTML = '(' + BC_WORKDAYS + ' dagar, tur och retur)';
      tal('pendla', bcFmt(dagskostnad * BC_WORKDAYS, 0) + ' kr/år');
    } else {
      annual.innerHTML = '';
      tal('pendla', '');
    }
  }
}

// ── Laddstopp längs rutten (elläge) ──────────────────────────────
// Elbilsladdning-backendens ruttplanering (75 % av räckvidden utnyttjas per etapp), bästa
// station per stopp från Open Charge Map. Räckvidden är den valda bilens WLTP-värde ur
// CarAdvice (2026-12-04); bara när bilen saknar ett värde gäller en generisk elbil med 40 mil.
var BC_ROUTE_API = 'https://elbilsladdning.onrender.com/api/route-stations';
var BC_STOPS_RANGE_KM = 400;
var BC_STOPS_ETAPP = 0.75;
var bcStopsCache = {}; // per rutt och räckvidd i minnet — varje anrop kostar OCM-sökningar

/** Den valda elbilens räckvidd: { km, bil } eller null när den inte är känd. */
function bcValdRackvidd() {
  var b = document.getElementById('bc-brand'), m = document.getElementById('bc-model');
  if (!b || !m || !b.value || !m.value) return null;
  var km = BC_EV_RANGE[b.value] && BC_EV_RANGE[b.value][m.value];
  if (!(km > 0)) return null;
  var modell = String(m.value).replace(/\s*\(el\)\s*$/i, '');
  return { km: km, bil: modell.indexOf(b.value) === 0 ? modell : b.value + ' ' + modell };   // "MG5", inte "MG MG5"
}

function bcFetchChargeStops() {
  var box = document.getElementById('bc-chargeStops');
  var destEl = document.getElementById('bc-dest');
  var milOneWay = parseFloat(document.getElementById('bc-km') ? document.getElementById('bc-km').value : '');
  var vald = bcValdRackvidd();
  var rangeKm = vald ? vald.km : BC_STOPS_RANGE_KM;
  // Bara elläge + känd rutt + resa lång nog att ens kunna kräva stopp. Ett hopp är 75 % av
  // räckvidden; en kortdistansbil kan alltså behöva stopp redan under 25 mil.
  var minKm = Math.min(250, Math.round(rangeKm * BC_STOPS_ETAPP));
  if (bcArslage || !bcIsElectric || bcRouteStartLat === null || bcRouteEndLat === null ||
      !destEl || !destEl.value.trim() || isNaN(milOneWay) || milOneWay * 10 < minKm) {
    if (box) box.style.display = 'none';
    return;
  }
  var key = [bcRouteStartLat.toFixed(2), bcRouteStartLon.toFixed(2),
             bcRouteEndLat.toFixed(2), bcRouteEndLon.toFixed(2), rangeKm].join('_');
  if (bcStopsCache[key]) { bcRenderChargeStops(bcStopsCache[key], vald); return; }
  fetch(BC_ROUTE_API + '?startLat=' + bcRouteStartLat + '&startLon=' + bcRouteStartLon +
        '&endLat=' + bcRouteEndLat + '&endLon=' + bcRouteEndLon + '&rangeKm=' + rangeKm)
    .then(function(r) {
      if (!r.ok) throw new Error('no data');
      return r.json();
    })
    .then(function(data) {
      bcStopsCache[key] = data;
      bcRenderChargeStops(data, vald);
    })
    .catch(function() { if (box) box.style.display = 'none'; });
}

/** Avståndet i mil med en decimal bara när den behövs: 255 km → "25,5 mil", 400 km → "40 mil". */
function bcMilText(km) {
  var mil = Math.round(km) / 10;
  return (mil % 1 === 0 ? String(mil) : mil.toFixed(1).replace('.', ',')) + ' mil';
}

/** Zoomar kartan till ett laddstopp och öppnar dess ruta. "Visa hela rutten" tar en tillbaka. */
function bcVisaStopp(nr) {
  var m = bcStopMarkers[nr], ruta = document.getElementById('bc-map');
  if (!bcMap || !m) return;
  bcKartaEgen = true;
  bcMap.setView(m.getLatLng(), 13, { animate: false });
  m.openPopup();
  var r = ruta.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) ruta.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'center' });
}

function bcRenderChargeStops(data, vald) {
  bcInjectExtrasStyles();
  var results = document.getElementById('bc-results');
  if (!results) return;
  var box = document.getElementById('bc-chargeStops');
  if (!box) {
    box = document.createElement('div');
    box.id = 'bc-chargeStops';
    box.className = 'bc-stops';
    // Direkt under kartan — stoppen hör visuellt ihop med rutten
    var anchor = document.getElementById('bc-mapCard') ||
                 document.getElementById('bc-mer') ||
                 document.getElementById('bc-compare') ||
                 document.querySelector('#bc-results .bc-trace');
    if (!anchor) return;
    anchor.insertAdjacentElement('afterend', box);
    box.addEventListener('click', function(e) {
      var b = e.target.closest && e.target.closest('[data-stopp]');
      if (b) bcVisaStopp(+b.getAttribute('data-stopp'));
    });
  }
  if (!data || !data.stopsNeeded || !data.stops || !data.stops.length) {
    box.style.display = 'none';
    return;
  }
  var stopp = data.stops.filter(function(s) { return s.station; });
  function plats(id) { var el = document.getElementById(id); return bcEsc(el && el.value ? String(el.value).trim() : ''); }
  var html = '<div class="bc-stops-title">' + BC_BLIXT + '<span>' + stopp.length + ' laddstopp längs rutten</span></div><ol class="bc-stopp">' +
    '<li class="bc-stopp-ande"><i class="bc-nal bc-nal-a">A</i><span>' + (plats('bc-start') || 'Start') + '</span></li>';
  stopp.forEach(function(s, k) {
    var st = s.station;
    html += '<li><i class="bc-nal bc-nal-s">' + s.order + '</i><button type="button" data-stopp="' + k + '"><strong>' + bcEsc(st.name) + '</strong>' +
      '<small>' + bcMilText(s.distanceFromStartKm) + ' från start</small><span class="bc-stopp-fakta"><em>' + Math.round(st.maxEffKw) + ' kW</em>' +
      (st.chargepricePerKwh ? '<em class="pris">' + bcEsc(st.chargepricePerKwh) + '</em>' : '') + '</span></button></li>';
  });
  html += '<li class="bc-stopp-ande"><i class="bc-nal bc-nal-b">B</i><span>' + (plats('bc-dest') || 'Mål') + '</span></li></ol>';
  var grund = vald
    ? 'Beräknat på ' + bcEsc(vald.bil) + 's räckvidd, ' + bcMilText(vald.km) + ' (WLTP), med 75 % per etapp'
    : 'Beräknat på en generisk elbil med ' + bcMilText(BC_STOPS_RANGE_KM) + ' räckvidd';
  html += '<div class="bc-stops-note">' + grund + '. Stationer från Open Charge Map. Priserna är ungefärliga, kontrollera i operatörens app.</div>';
  box.innerHTML = html;
  box.style.display = 'block';
  // ⚡-markörer på kartan för varje stopp
  if (bcMap && typeof L !== 'undefined') {
    bcStopMarkers.forEach(function(m) { bcMap.removeLayer(m); });
    bcStopMarkers = [];
    stopp.forEach(function(s) {
      var m = L.marker([s.station.lat, s.station.lon], { icon: bcKartnal('s', s.order), title: s.station.name, zIndexOffset: 500 }).addTo(bcMap)
        .bindPopup('<b>' + bcEsc(s.station.name) + '</b><br>' + Math.round(s.station.maxEffKw) + ' kW' +
          (s.station.chargepricePerKwh ? ' · ' + bcEsc(s.station.chargepricePerKwh) : ''), { maxWidth: 220, autoPanPadding: [12, 12] });
      bcStopMarkers.push(m);
    });
  }
}

// ── Delbara länkar: beräkningen kodas i URL-hashen (#bc=...) ─────
// Hashen skickas aldrig till servern och stör därmed inte WordPress-cachen.
var bcSharedApplying = false; // stoppar auto-prishämtningar från att skriva över delade värden

function bcBuildShareUrl() {
  var p = new URLSearchParams();
  function add(key, id) {
    var el = document.getElementById(id);
    var v = el ? String(el.value || '').trim() : '';
    if (v) p.set(key, v);
  }
  add('start', 'bc-start');
  add('dest',  'bc-dest');
  add('mil',   'bc-km');
  if (bcArslage) p.set('ar', String(bcLasArMil()));
  p.set('mode', bcIsElectric ? 'el' : bcIsDiesel ? 'diesel' : 'bensin');
  add('cons', 'bc-cons');
  add('pris', 'bc-price');
  var retur = document.getElementById('bc-returresa');
  if (retur && retur.checked) p.set('retur', '1');
  if (bcPersons > 1) p.set('pers', String(bcPersons));
  if (bcCommute) p.set('pendla', '1');
  var nu = bcNuvarandeBil();
  if (nu && nu.brand) p.set('bil', nu.namn);
  if (bcBil2) {
    p.set('mot', bcBil2.namn);
    if (bcBil2.bransle === 'electric') p.set('motkwh', String(bcBil2.cons));
  }
  return location.origin + location.pathname + location.search + '#bc=' + p.toString();
}

/** Bilen i listan med exakt det namnet, oavsett ordet EV och accenter. En gissning vore fel bil, så annars null. */
function bcBilMedNamn(namn) {
  var sokt = bcBilOrd('', namn || '').join(' ');
  if (!sokt) return null;
  return bcAllaBilar().filter(function(b) {
    return bcBilOrd(b.brand, b.model).join(' ') === sokt || bcBilOrd('', b.namn).join(' ') === sokt;
  })[0] || null;
}

/** Bilen i länkens mot=. Elbilsappen har fler elbilar än listan här: de räknas på länkens egen förbrukning. */
function bcBilAttJamfora(namn, kwh) {
  var bil = bcBilMedNamn(namn), cons = parseFloat(kwh);
  if (bil || !namn || !(cons >= 0.8 && cons <= 5)) return bil;
  return { brand: '', model: '', bransle: 'electric', cons: cons, namn: String(namn).slice(0, 60) };
}

var bcLankBil = null;   // bilen ur en länk som inte finns i listan: namnet gäller så länge förbrukningen står kvar
function bcApplySharedLink() {
  if (location.hash.indexOf('#bc=') !== 0) return false;
  var p;
  try { p = new URLSearchParams(location.hash.slice(4)); } catch(e) { return false; }
  bcSharedApplying = true;
  var modeMap = { el: 'electric', diesel: 'diesel', bensin: 'petrol' };
  bcSetFuelMode(modeMap[p.get('mode')] || 'petrol');
  bcApplyFuelFilter();   // markes- och modellistan ska folja lankens bransle
  var bil = bcBilMedNamn(p.get('bil'));
  if (bil) bcValjBil(bil);
  // CarAdvice skickar bilen på kortet med dess förbrukning. Finns den inte i listan ska den ändå heta rätt.
  var egenCons = parseFloat(p.get('cons'));
  bcLankBil = !bil && p.get('bil') && egenCons > 0 ? { namn: p.get('bil').slice(0, 60), cons: egenCons, bransle: bcValtBransle() } : null;
  bcBil2 = bcBilAttJamfora(p.get('mot'), p.get('motkwh'));
  bcFlerBilar = [];
  function setVal(id, v) { var el = document.getElementById(id); if (el && v) el.value = v; }
  setVal('bc-start', p.get('start'));
  setVal('bc-dest',  p.get('dest'));
  setVal('bc-km',    p.get('mil'));
  var arMil = parseInt(p.get('ar'), 10);
  bcSattLage(arMil > 0);
  if (arMil > 0 && arMil <= 20000) { bcArMil = arMil; bcRitaArFalt(null); }   // länkens sträcka skriver inte över den sparade
  setVal('bc-cons',  p.get('cons'));
  setVal('bc-price', p.get('pris'));
  var retur = document.getElementById('bc-returresa');
  if (retur) retur.checked = p.get('retur') === '1';
  var pers = parseInt(p.get('pers'), 10);
  bcPersons = (pers >= 1 && pers <= 5) ? pers : 1;
  bcCommute = p.get('pendla') === '1';
  // Kör beräkningen så den delade länken visar resultatet direkt.
  // Flaggan släpps först här så modbytets schemalagda prishämtning hunnit no-op:a.
  setTimeout(function() {
    var pris = document.getElementById('bc-price');
    function rakna() { bcSharedApplying = false; bcCalculate(); }
    if (bcIsElectric || !pris || pris.value) { rakna(); return; }
    // Länk utan pris: dagens literpris.
    bcGetFuelPricesAsync().then(function(d) {
      if (!pris.value) pris.value = bcIsDiesel ? d.diesel : d.bensin95;
      rakna();
    });
  }, 300);
  return true;
}

function bcRenderShareButton() {
  bcInjectEffectStyles();
  var anchor = document.getElementById('bc-ar') || document.getElementById('bc-compare') || document.querySelector('#bc-results .bc-trace');
  if (!anchor) return;
  var row = document.getElementById('bc-shareRow');
  if (!row) {
    row = document.createElement('div');
    row.id = 'bc-shareRow';
    row.className = 'bc-share-row';
    row.innerHTML = '<button type="button" class="bc-share-btn" id="bc-shareBtn">🔗 Dela beräkningen</button>';
    anchor.insertAdjacentElement('afterend', row);
    document.getElementById('bc-shareBtn').addEventListener('click', bcShareCalculation);
  }
}

function bcShareCalculation() {
  var url = bcBuildShareUrl();
  try { history.replaceState(null, '', url); } catch(e) {}
  var btn = document.getElementById('bc-shareBtn');
  function confirmCopied() {
    if (!btn) return;
    btn.textContent = '✓ Länk kopierad!';
    btn.classList.add('copied');
    setTimeout(function() {
      btn.innerHTML = '🔗 Dela beräkningen';
      btn.classList.remove('copied');
    }, 2200);
  }
  function copyFallback() {
    var ta = document.createElement('textarea');
    ta.value = url;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); confirmCopied(); } catch(e) {}
    ta.remove();
  }
  if (navigator.share) {
    navigator.share({ title: 'Bränslekostnadsberäkning', url: url }).catch(function() {});
  } else if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(confirmCopied, copyFallback);
  } else {
    copyFallback();
  }
}

// ── Jämförelsen: din bil mot en elbil ────────────────────────────
// Riktiga bilar i stället för ett snitt (2026-12-22): raden ska gå att kontrollera mot en bil.
// Bensinbilen är exempel för den som redan har räknat på en elbil.
var BC_CMP_REF = {
  petrol:   ['Skoda', 'Kamiq 1.0 TSI 110 hk DSG'],
  electric: ['MG', 'MG5 EV Long Range (el)']
};

var bcCmpToken = 0; // skyddar mot att en långsam hämtning skriver över en nyare beräkning

// Priser utan UI-sidoeffekter — läser samma localStorage-cache som prisknapparna
function bcGetFuelPricesAsync() {
  try {
    var c = localStorage.getItem(BC_FUEL_CACHE_KEY);
    if (c) {
      var obj = JSON.parse(c);
      if (Date.now() - obj.ts < BC_FUEL_CACHE_TTL) return Promise.resolve(obj.data);
    }
  } catch(e) {}
  return fetch('https://bilresa.onrender.com/api/fuel-price')
    .then(function(r) { if (!r.ok) throw new Error('no data'); return r.json(); })
    .then(function(data) {
      try { localStorage.setItem(BC_FUEL_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: data })); } catch(e) {}
      return data;
    })
    .catch(function() { return { bensin95: BC_FUEL_FALLBACK.bensin95, diesel: BC_FUEL_FALLBACK.diesel }; });
}

function bcGetElHomePriceAsync() {
  var zone = bcElZoneFromLat(bcCurrentLat);
  var cacheKey = BC_EL_CACHE_KEY + '_' + zone;
  function estimate(data) {
    return data && typeof data.spot === 'number'
      ? data.spot * 1.25 + BC_EL_SURCHARGE
      : BC_EL_FALLBACK_TOTAL;
  }
  try {
    var c = localStorage.getItem(cacheKey);
    if (c) {
      var obj = JSON.parse(c);
      if (Date.now() - obj.ts < BC_EL_CACHE_TTL) return Promise.resolve(estimate(obj.data));
    }
  } catch(e) {}
  return fetch('https://bilresa.onrender.com/api/electricity-price?zone=' + zone)
    .then(function(r) { if (!r.ok) throw new Error('no data'); return r.json(); })
    .then(function(data) {
      try { localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: data })); } catch(e) {}
      return estimate(data);
    })
    .catch(function() { return BC_EL_FALLBACK_TOTAL; });
}

var bcCmpNy = false;   // sant efter Räkna ut, tills jämförelsen har ritats
var BC_PUMP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v7h1a2 2 0 0 1 2 2v3a1 1 0 0 0 2 0v-7l-3-3 1.4-1.4L22 9.2V17a3 3 0 0 1-6 0v-3h-1v7zM6.5 5.500v4.500h6V5.500z"/></svg>';

/** Pausar rutans animationer tills den syns, så att staplarna inte har vuxit klart innan man rullat dit. */
function bcVantaPaSyn(box) {
  if (typeof IntersectionObserver !== 'function') return;
  box.classList.add('bc-vantar');
  var o = new IntersectionObserver(function(e) {
    if (!e.some(function(x) { return x.isIntersecting; })) return;
    box.classList.remove('bc-vantar');
    o.disconnect();
  }, { threshold: 0.12 });
  o.observe(box);
}

/** "Så räknade vi" som fyra kort i följd: sträcka, åtgång, kostnad och kostnad per mil. */
function bcRitaFlode(mil, kostnad) {
  var box = document.getElementById('bc-flode'), nu = bcNuvarandeBil(), st = bcInStracka(), steg = document.getElementById('bc-steg');
  if (!box || !nu || !(mil > 0)) return;
  var e = nu.bransle === 'electric' ? 'kWh' : 'liter', enhet = bcEnhet(nu.bransle), mangd = mil * nu.cons;
  function kort(klass, rubrik, tal, sort, hur) {
    return '<li class="' + klass + '"><em>' + rubrik + '</em><strong>' + tal + ' <span>' + sort + '</span></strong><small>' + hur + '</small></li>';
  }
  box.innerHTML = kort('', bcArslage ? 'Mil per år' : 'Sträcka', bcFmt(mil, bcArslage ? 0 : 2), 'mil', (st.retur ? bcFmt(st.enkel, 2) + ' mil × 2, tur och retur' : bcFmt(mil * 10, 0) + ' km')) +
    kort('', nu.bransle === 'electric' ? 'El' : 'Bränsle', bcFmt(mangd, 2), e, '× ' + bcFmt(nu.cons, 2) + ' ' + enhet[0]) +
    kort('kr', bcArslage ? 'Kostnad per år' : 'Kostnad', bcFmt(kostnad, 2), 'kr', '× ' + bcFmt(nu.pris, 2) + ' ' + enhet[1]) +
    kort('', 'Per mil', bcFmt(kostnad / mil, 2), 'kr', '÷ ' + bcFmt(mil, bcArslage ? 0 : 2) + ' mil');
  box.classList.toggle('bc-stilla', !!(steg && steg.open));
  var formel = document.getElementById('bc-stegFormel');
  if (formel) formel.textContent = bcFmt(mil, bcArslage ? 0 : 2) + ' mil × ' + bcFmt(nu.cons, 2) + ' ' + enhet[0] + ' × ' + bcFmt(nu.pris, 2) + ' ' + enhet[1];
}

/** Elbilens fyra sätt att ladda, i den ordning de visas. fast är medlemsavgiften, som räknas in per år men inte på en resa. */
function bcLaddsatt(hem) {
  var move = BC_LADDPRIS.move, avgift = bcArslage ? move.manad * 12 : 0;
  return [
    { key: 'ac11', namn: 'Publik laddare', kr: BC_LADDPRIS.ac11.kr, mer: ', t.ex. ' + BC_LADDPRIS.ac11.exempel },
    { key: 'electric', namn: 'Hemmaladdning', kr: hem, mer: '' },
    { key: 'dc400', namn: 'Snabbladdning Circle K 400 kW', kr: BC_LADDPRIS.dc400.kr, mer: '' },
    { key: 'move', namn: 'Snabbladdning Recharge Move', kr: move.kr, fast: avgift,
      mer: avgift ? ', medlemskapet på ' + bcFmt(avgift, 0) + ' kr om året är inräknat' : ', plus medlemskap ' + move.manad + ' kr/mån' }
  ];
}

/** "Med en MG5 EV Long Range skulle du spara 62 kr på resan", som HTML. Tom utan en andra bil. */
function bcSvarText(j, per) {
  var b = j.lista[1];
  if (!b) return '';
  var r = b.rader[0], d = Math.round(j.basKostnad) - Math.round(r.cost), namn = bcEsc(b.bil.namn), hur = r.hur ? ' med ' + r.hur : '';
  // "Exempel" bara när bilen är vår egen referens och inte en som besökaren har valt.
  var byte = j.lista[0].bil.bransle !== 'electric' && b.bil.bransle === 'electric'
    ? '<b class="bc-ar-byte">Om du skulle byta till elbil' + (bcBil2 && bcBil2.namn === b.bil.namn ? '' : ', exempel') + ':</b> ' : '';
  return d > 0 ? byte + 'Med en ' + namn + ' skulle du spara <strong>' + bcFmt(d, 0) + ' kr ' + per + '</strong>' + hur + '.'
    : d < 0 ? 'Du sparar <strong>' + bcFmt(-d, 0) + ' kr ' + per + '</strong> mot en ' + namn + hur + '.' : 'En ' + namn + ' kostar lika mycket' + hur + '.';
}

/**
 * Jämförelsen, en enda panel sedan 2026-12-25. Förut stod samma bilar i tre: två bilar på resan,
 * per år och annat drivmedel. Överst din bil, sedan bilen du jämför med (en elbil visas med sina
 * laddsätt), och sist fältet där exempelbilen byts ut. I årsläget gäller raderna ett år.
 */
function bcRenderComparison(mil) {
  bcInjectEffectStyles();
  var trace = document.querySelector('#bc-results .bc-trace');
  if (!trace) return;
  bcInjectTvaStyles();
  var box = document.getElementById('bc-compare');
  if (!box) {
    box = document.createElement('div');
    box.id = 'bc-compare';
    box.className = 'bc-compare bc-tva bc-driv';
    // Fältet ligger utanför raderna, så att det man skriver står kvar när raderna ritas om.
    box.innerHTML = '<h4 id="bc-cmpRubrik"></h4><p class="bc-ar-svar" id="bc-tvaText" aria-live="polite"></p>' +
      '<div id="bc-cmpRader"><p class="bc-cmp-note">Hämtar aktuella priser…</p></div>' +
      '<div class="bc-tva-falt" id="bc-tvaFalt"><label for="bc-tvaInput" id="bc-tvaEtikett">Byt ut exempelbilen mot en bil du är intresserad av</label>' +
      '<input id="bc-tvaInput" type="text" autocomplete="off" maxlength="80" placeholder="T.ex. Tesla Model 3">' +
      '<div class="bc-forslag" id="bc-tvaForslag"></div><div class="bc-forslag" id="bc-tvaTips"></div>' +
      '<p class="bc-cmp-note">Det går lika bra med en bensin- eller dieselbil.</p></div>' +
      '<div class="bc-tva-knappar"><button type="button" id="bc-tvaSpara"></button><span id="bc-tvaStatus" aria-live="polite"></span></div>';
    trace.insertAdjacentElement('afterend', box);
    bcKopplaBil2Falt();
  }
  document.getElementById('bc-cmpRubrik').textContent = bcArslage ? 'Din bil jämfört med en annan, per år' : 'Din bil jämfört med en annan på samma resa';
  bcRitaSparStatus();
  var token = ++bcCmpToken;
  bcJamforBilar(mil, bcArslage ? bcArPris : null).then(function(j) {
    if (token !== bcCmpToken || !j) return; // en nyare beräkning äger rutan nu
    var kostnad = j.basKostnad, nr = 0, delar = [];
    j.lista.forEach(function(l, i) {
      var el = l.bil.bransle === 'electric', e = bcEnhet(l.bil.bransle), r = l.rader[0];
      function forbr(kr) { return bcFmt(l.bil.cons, 2) + ' ' + e[0] + ' × ' + bcFmt(kr, 2) + ' ' + e[1]; }
      if (i === 0 || !el) delar.push({ din: i === 0, el: el, name: bcEsc(l.bil.namn), sub: forbr(r.kr), cost: r.cost });
      if (!el) return;
      // Priset man redan har räknat på står i bilens egen rad och upprepas inte.
      var satt = bcLaddsatt(j.hem).filter(function(a) { return i > 0 || Math.abs(a.kr - r.kr) >= 0.005; });
      if (i > 0 && r.hur === 'ditt laddpris') satt.unshift({ key: 'eget', namn: 'Ditt laddpris', kr: r.kr, mer: '' });
      delar.push({ grupp: '<div class="bc-driv-grupp"><strong>' + (i === 0 ? 'Samma bil med annan laddning' : bcEsc(l.bil.namn)) + '</strong><span>' +
        (i > 0 && !bcBil2 && j.exempel ? 'exempelbil, ' : '') + bcFmt(l.bil.cons, 2) + ' ' + e[0] + '</span></div>' });
      satt.forEach(function(a) {
        delar.push({ el: true, key: a.key, name: a.namn, sub: bcFmt(a.kr, 2) + ' kr/kWh' + a.mer, cost: j.mil * l.bil.cons * a.kr + (a.fast || 0) });
      });
    });
    var rader = delar.filter(function(a) { return !a.grupp; }), dyrast = Math.max.apply(null, rader.map(function(a) { return a.cost; }));
    // Billigaste raden lyfts fram, men bara när den är billigare än bilen man kör: en gul rad med
    // "dyrare" bredvid sig vore två motsatta besked. Hemmaladdning och medlemspris kräver något
    // som inte alla har, så de lyfts inte fram.
    var billigast = rader.filter(function(a) { return !a.din && a.key !== 'electric' && a.key !== 'move'; })
      .reduce(function(b, a) { return !b || a.cost < b.cost ? a : b; }, null);
    if (billigast && billigast.cost >= kostnad) billigast = null;
    document.getElementById('bc-tvaText').innerHTML = j.lista.length === 2 ? bcSvarText(j, bcArslage ? 'om året' : 'på resan') : '';   // med fler bilar säger raderna det bättre
    document.getElementById('bc-cmpRader').innerHTML = delar.map(function(a) {
      if (a.grupp) return a.grupp;
      var d = Math.round(a.cost) - Math.round(kostnad), pct = Math.abs(a.cost - kostnad) / kostnad * 100;
      var marke = a.din ? '<span class="bc-cmp-diff same">' + (j.sparad ? 'jämförs mot' : 'din bil i dag') + '</span>'
        : pct < 2 ? '<span class="bc-cmp-diff same">ungefär samma</span>'
        : '<span class="bc-cmp-diff ' + (d < 0 ? 'cheaper' : 'pricier') + '">' + bcFmt(Math.abs(d), 0) + ' kr ' + (d < 0 ? 'billigare' : 'dyrare') + ' (' + bcFmt(pct, 0) + ' %)</span>';
      return '<div class="bc-cmp-row' + (a.din ? ' din' : a.el ? ' el' : '') + (a === billigast ? ' best' : '') + '" style="--n:' + (nr++) + '"><span class="bc-cmp-ico">' + (a.el ? BC_BLIXT : BC_PUMP) + '</span>' +
        '<span class="bc-cmp-name">' + a.name + (a === billigast && a.el ? '<b class="bc-driv-bast">Billigast utan hemmaladdning och medlemskap</b>' : '') + '<small>' + a.sub + '</small></span>' +
        '<span class="bc-driv-pris"><span class="bc-cmp-cost">' + bcFmt(a.cost, 0) + ' kr</span>' + marke + '</span>' +
        '<div class="bc-stapel" aria-hidden="true"><i style="--w:' + (a.cost / dyrast).toFixed(3) + '"></i></div></div>';
    }).join('');
    bcRitaBil2Val(j);
    // Raderna rör sig in när man har räknat, inte varje gång ett reglage flyttas.
    box.classList.toggle('bc-stilla', !bcCmpNy);
    if (bcCmpNy) bcVantaPaSyn(box);
    bcCmpNy = false;
  });
}

/** Etiketten säger vilken bil som byts ut, och under fältet ligger några elbilar att trycka på. */
function bcRitaBil2Val(j) {
  var nu = bcNuvarandeBil(), ref = bcExempelbil(nu), tips = document.getElementById('bc-tvaTips');
  document.getElementById('bc-tvaEtikett').textContent = bcBil2 ? 'Byt ut ' + bcBil2.namn + ' mot en annan bil du är intresserad av'
    : j.exempel && ref ? 'Byt ut exempelbilen ' + ref.namn + ' mot en bil du är intresserad av' : 'Jämför med en bil du är intresserad av';
  bcRitaForslag(tips, ['Tesla Model 3', 'Volvo EX30', 'Volkswagen ID.4'].map(function(n) { return bcSokBilar(n, 1)[0]; })
    .filter(function(b) { return b && !j.lista.some(function(l) { return l.bil.namn === b.namn; }); }), function(bil) { bcValjBil2(bil); });
  if (!bcBil2 || !ref || bcSammaBil(bcBil2, ref)) return;
  var b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'Tillbaka till ' + ref.namn;
  b.addEventListener('click', function() { bcValjBil2(null); });
  tips.appendChild(b);
}

// ── Jämför två bilar på samma resa (2026-12-22) ──────────────────
// Bil 1 är den man räknat på, eller den man sparat. Bil 2 skriver man in själv, i rutan under
// resultatet eller i chatten. Allt räknas på bilarnas EGEN förbrukning ur BC_CAR_DB. Sparandet
// ligger i webbläsaren i tio minuter; ingenting skickas till servern.
var BC_SPAR_KEY = 'bc_sparad_v1';
var BC_SPAR_TTL = 10 * 60 * 1000;
var bcBil2 = null;        // { brand, model, bransle, cons, namn }
var bcFlerBilar = [];     // fler alternativ ur samma chattfråga ("en MG5 eller en Tesla")
var bcTvaTimer = null;

/** Jämförbart namn: utan accenter, "(el)" och "EV", så att "MG5 EV Long Range" = "MG5 Long Range". */
function bcBilOrd(brand, model) {
  var s = String(brand ? brand + ' ' + model : model);
  if (s.normalize) s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return s.toLowerCase().replace(/\+/g, ' plus ').replace(/[^a-z0-9#]+/g, ' ').trim()
    .replace(/^mg mg/, 'mg').split(' ')
    .filter(function(o) { return o && o !== 'ev' && o !== 'electric' && o !== 'el'; });
}

function bcSomBil(brand, model) {
  var etikett = bcModellEtikett(model);
  return { brand: brand, model: model, bransle: bcModellensBransle(model), cons: BC_CAR_DB[brand][model],
    namn: etikett.indexOf(brand) === 0 ? etikett : brand + ' ' + etikett };
}

function bcAllaBilar() {
  var ut = [];
  Object.keys(BC_CAR_DB).forEach(function(b) {
    Object.keys(BC_CAR_DB[b]).forEach(function(m) { ut.push(bcSomBil(b, m)); });
  });
  return ut;
}

/** Sökning medan man skriver: varje ord ska finnas i namnet, i valfri ordning. Närmast först. */
function bcSokBilar(q, max) {
  var ord = bcBilOrd('', q);
  if (!ord.length) return [];
  var hel = ord.join('');
  return bcAllaBilar().map(function(bil) {
    var namn = bcBilOrd(bil.brand, bil.model), ihop = namn.join('');
    var utanMarke = bcBilOrd('', bil.model).join('');
    var alla = ord.every(function(o) {
      return namn.some(function(n) { return n.indexOf(o) === 0; }) || (o.length > 2 && ihop.indexOf(o) !== -1);
    });
    if (!alla) return null;
    var rang = ihop === hel || utanMarke === hel ? 0 : ihop.indexOf(hel) === 0 || utanMarke.indexOf(hel) === 0 ? 1 : 2;
    return { bil: bil, rang: rang, langd: ihop.length };
  }).filter(Boolean).sort(function(a, b) {
    return a.rang - b.rang || a.langd - b.langd || bcJamforNamn(a.bil.namn, b.bil.namn);
  }).slice(0, max || 6).map(function(t) { return t.bil; });
}

// Ord som är modellnamn men också vanliga ord: de räcker inte ensamma för att vara en bil.
var BC_INTE_ENSAM = { model: 1, range: 1, grand: 1, space: 1, air: 1, type: 1, one: 1, smart: 1, mini: 1,
  city: 1, spring: 1, long: 1, sport: 1, urban: 1, bil: 1, resa: 1, plus: 1 };

/**
 * Bilarna som nämns i en löpande text, i ordning: [{ traffar, exakt, baraMarke }].
 * "jag har en skoda kamiq dsg, jämför med tesla model 3" ger två. Namnet måste börja på märket
 * eller modellen och sluta vid ett helt ord, så "i3" blir inte Hyundai i30.
 */
function bcHittaITexten(text) {
  var ord = bcBilOrd('', String(text).replace(/\bvw\b/gi, 'volkswagen'));
  var bilar = bcAllaBilar().map(function(bil) {
    function delar(lista) { var c = ''; return lista.map(function(o) { return (c += o); }); }
    var hela = bcBilOrd(bil.brand, bil.model);
    var a = delar(hela), b = delar(bcBilOrd('', bil.model));
    return { bil: bil, ord: hela, start: a.concat(b), slut: [a[a.length - 1], b[b.length - 1]],
      marke: bcBilOrd('', bil.brand).join('') };
  });
  var ut = [];
  for (var i = 0; i < ord.length; i++) {
    for (var n = Math.min(7, ord.length - i); n > 0; n--) {
      var fras = ord.slice(i, i + n), ihop = fras.join('');
      if (n === 1 && (BC_INTE_ENSAM[ihop] || !/[a-z]/.test(ihop) || ihop.length < (/\d/.test(ihop) ? 2 : 3))) continue;
      var tr = bilar.filter(function(b) { return b.start.indexOf(ihop) !== -1; });
      if (!tr.length) continue;
      var baraMarke = tr.some(function(b) { return b.marke === ihop; });
      var exakta = tr.filter(function(b) { return b.slut.indexOf(ihop) !== -1; });
      // Orden direkt efter får snäva in: "kamiq 110 dsg", "golf diesel".
      var j = i + n;
      for (; j < ord.length; j++) {
        var o = ord[j];
        var smal = tr.filter(function(b) {
          return b.ord.indexOf(o) !== -1 || (o === 'bensin' && b.bil.bransle === 'petrol');
        });
        if (!smal.length) break;
        tr = smal; exakta = []; baraMarke = false;
      }
      ut.push({ traffar: tr.map(function(b) { return b.bil; }), baraMarke: baraMarke,
        exakt: exakta.length === 1 ? exakta[0].bil : tr.length === 1 ? tr[0].bil : null });
      i = j - 1;
      break;
    }
  }
  return ut;
}

/** Bilen i formuläret, med den förbrukning och det pris som faktiskt står där. */
function bcNuvarandeBil() {
  function v(id) { var el = document.getElementById(id); return el ? el.value : ''; }
  var cons = parseFloat(v('bc-cons')), pris = parseFloat(v('bc-price'));
  if (!(cons > 0) || !(pris > 0)) return null;
  var brand = v('bc-brand'), model = v('bc-model'), bransle = bcValtBransle();
  var kand = brand && model && BC_CAR_DB[brand] && BC_CAR_DB[brand][model] && bcModellensBransle(model) === bransle;
  var bil = kand ? bcSomBil(brand, model) : { brand: '', model: '', bransle: bransle,
    namn: bransle === 'electric' ? 'Din elbil' : bransle === 'diesel' ? 'Din dieselbil' : 'Din bensinbil' };
  if (!kand && !brand && bcLankBil && bcLankBil.bransle === bransle && bcLankBil.cons === cons) bil.namn = bcLankBil.namn;
  bil.cons = cons;
  bil.pris = pris;
  return bil;
}

function bcSammaBil(a, b) { return !!a && !!b && a.namn === b.namn && a.bransle === b.bransle && a.cons === b.cons; }

function bcLasSparad() {
  try {
    var o = JSON.parse(localStorage.getItem(BC_SPAR_KEY) || 'null');
    if (o && o.bil && o.bil.cons > 0 && o.mil > 0 && Date.now() - o.ts < BC_SPAR_TTL) return o;
    if (o) localStorage.removeItem(BC_SPAR_KEY);
  } catch (e) {}
  return null;
}

function bcMinuterKvar(o) { return Math.max(1, Math.ceil((BC_SPAR_TTL - (Date.now() - o.ts)) / 60000)); }

/** Sparar resan som står framme. null när inget är uträknat eller webbläsaren inte får lagra. */
function bcSparaBerakning() {
  var bil = bcNuvarandeBil();
  if (!bil || !(bcLastMil > 0)) return null;
  function v(id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
  var retur = document.getElementById('bc-returresa');
  var o = { ts: Date.now(), bil: bil, mil: bcLastMil, kostnad: bcLastMil * bil.cons * bil.pris,
    km: v('bc-km'), start: v('bc-start'), dest: v('bc-dest'), retur: !!(retur && retur.checked), ar: bcArslage ? bcLastMil : 0 };
  try { localStorage.setItem(BC_SPAR_KEY, JSON.stringify(o)); } catch (e) { return null; }
  bcRenderTva();
  bcRitaSparadRad();
  bcVantaUtSparad();
  return o;
}

function bcGlomSparad() {
  try { localStorage.removeItem(BC_SPAR_KEY); } catch (e) {}
  bcRenderTva();
  bcRitaSparadRad();
}

var bcSparTimer = null;
/** Håller "x min kvar" aktuellt och tar bort raderna när tiden gått ut. */
function bcVantaUtSparad() {
  clearTimeout(bcSparTimer);
  bcSparTimer = setTimeout(function() {
    var kvar = bcLasSparad();
    bcRitaSparadRad();
    bcRitaSparStatus();
    if (kvar) bcVantaUtSparad(); else bcRenderTva();
  }, 15000);
}

/** Lägger tillbaka den sparade resan i formuläret och visar resultatet. Drar ingen demosökning. */
function bcOppnaSparad() {
  var o = bcLasSparad();
  if (!o) return null;
  bcSharedApplying = true;               // modbytets prishämtning ska inte skriva över det sparade priset
  ++bcPrisNr;
  if (o.bil.model && BC_CAR_DB[o.bil.brand] && BC_CAR_DB[o.bil.brand][o.bil.model]) bcValjBil(o.bil);
  else { bcSetFuelMode(o.bil.bransle); bcApplyFuelFilter(); }
  function satt(id, varde) { var el = document.getElementById(id); if (el) el.value = varde; }
  // Koordinaterna hör till resan som stod där förut.
  bcStartLat = null; bcStartLon = null; bcRouteStartLat = null; bcRouteEndLat = null;
  satt('bc-start', o.start); satt('bc-dest', o.dest); satt('bc-km', o.km);
  satt('bc-cons', o.bil.cons); satt('bc-price', o.bil.pris);
  var retur = document.getElementById('bc-returresa');
  if (retur) retur.checked = o.retur;
  bcSattLage(o.ar > 0);
  if (o.ar > 0) { bcArMil = o.ar; bcRitaArFalt(null); }
  setTimeout(function() { bcSharedApplying = false; }, 200);
  var res = document.getElementById('bc-results');
  if (res) { res.classList.add('show'); res.classList.remove('bc-inaktuell'); }
  bcRefreshCalc();
  if (res) res.scrollIntoView({ behavior: 'smooth', block: 'start' });
  bcSmygFram();
  return o;
}

function bcHamtaPriser() {
  return Promise.all([bcGetFuelPricesAsync(), bcGetElHomePriceAsync()]).then(function(r) {
    return { petrol: r[0].bensin95, diesel: r[0].diesel, hem: r[1], publik: BC_LADDPRIS.ac11.kr };
  });
}

/**
 * Vad en bil kostar på resan: [{ hur, kr, cost }]. Bilen man räknat på behåller sitt eget pris.
 * En elbil
 * räknas på publik laddare först, och får en rad till för hemmaladdning.
 */
function bcBilKostnader(bil, mil, priser, nu) {
  var egetPris = bil.pris || (nu && nu.bransle === bil.bransle ? nu.pris : 0), rader;
  if (bil.bransle === 'electric') {
    var publik = { hur: 'publik laddare', kr: priser.publik };
    rader = !egetPris || Math.abs(egetPris - priser.publik) < 0.005 ? [publik, { hur: 'hemmaladdning', kr: priser.hem }]
      : [{ hur: 'ditt laddpris', kr: egetPris }, publik];
  } else {
    rader = [{ hur: '', kr: egetPris || priser[bil.bransle] }];
  }
  rader.forEach(function(r) { r.cost = mil * bil.cons * r.kr; });
  return rader;
}

/** "Med Tesla Model 3 hade du sparat 215 kr med publik laddare (5,00 kr/kWh)..." */
function bcSpartext(bas, basKostnad, bil, rader) {
  function utfall(r) {
    var d = Math.round(basKostnad) - Math.round(r.cost);
    return d > 0 ? 'hade du sparat ' + bcFmt(d, 0) + ' kr' : d < 0 ? 'hade resan kostat ' + bcFmt(-d, 0) + ' kr mer'
      : 'hade resan kostat lika mycket';
  }
  function hur(r) { return r.hur ? ' med ' + r.hur + ' (' + bcFmt(r.kr, 2) + ' kr/kWh)' : ''; }
  var t = 'Med ' + bil.namn + ' ' + utfall(rader[0]) + hur(rader[0]) + ' jämfört med ' + bas.namn + '.';
  if (rader[1]) t += ' M' + hur(rader[1]).slice(2) + ' ' + utfall(rader[1]) + '.';
  return t;
}

/** Hela jämförelsen: bilarna i ordning, den första är den de andra mäts mot. */
/** @param arMil räkna på så många mil, med exempelbilen om ingen annan är vald, i stället för resan. @param sim { bransle, kr } ett påhittat literpris */
function bcJamforBilar(arMil, sim) {
  var nu = bcNuvarandeBil(), sparad = bcLasSparad(), mil = arMil || bcLastMil;
  if (!nu || !(mil > 0)) return Promise.resolve(null);
  var bilar = [];
  [sparad && sparad.bil, nu, bcBil2].concat(bcFlerBilar).forEach(function(b) {
    if (b && !bilar.some(function(x) { return bcSammaBil(x, b); })) bilar.push(b);
  });
  var ref = arMil && bilar.length < 2 ? bcSmygBil(nu) : null;   // rutorna har alltid något att jämföra med
  if (ref) bilar.push(ref);
  return bcHamtaPriser().then(function(priser) {
    var fossil = bilar.filter(function(b) { return b.bransle !== 'electric'; })[0], bransle = fossil ? fossil.bransle : '';
    var idag = bransle ? fossil.pris || (nu.bransle === bransle ? nu.pris : priser[bransle]) : 0;
    if (sim && sim.bransle === bransle && bransle) {
      priser[bransle] = sim.kr;
      if (nu.bransle === bransle) nu.pris = sim.kr;
      bilar.forEach(function(b) { if (b.bransle === bransle && b.pris) b.pris = sim.kr; });
    }
    var lista = bilar.map(function(b) { return { bil: b, rader: bcBilKostnader(b, mil, priser, nu) }; });
    var bas = lista[0], basKostnad = bas.rader[0].cost;
    return { mil: mil, lista: lista, basKostnad: basKostnad, sparad: sparad, bransle: bransle, idag: idag, hem: priser.hem, exempel: !!ref,
      text: lista.slice(1).map(function(l) { return bcSpartext(bas.bil, basKostnad, l.bil, l.rader); }) };
  });
}

function bcEnhet(bransle) { return bransle === 'electric' ? ['kWh/mil', 'kr/kWh'] : ['l/10km', 'kr/l']; }

function bcInjectTvaStyles() {
  if (document.getElementById('bc-tva-css')) return;
  var s = document.createElement('style');
  s.id = 'bc-tva-css';
  s.textContent =
    '.bc-steg{box-sizing:border-box;margin:0 0 14px;background:#fff;border-radius:14px;color:#475569;font-size:.86rem}' +
    '.bc-steg summary{display:flex;align-items:center;gap:10px;min-height:46px;box-sizing:border-box;padding:10px 18px;cursor:pointer;list-style:none;font-weight:700;color:#1e293b;border-radius:14px}' +
    '.bc-steg summary::-webkit-details-marker{display:none}' +
    '.bc-steg summary:focus-visible{outline:2px solid #a5b4fc;outline-offset:2px}' +
    '.bc-steg-tal{margin-left:auto;font-variant-numeric:tabular-nums}' +
    '.bc-steg summary::after{content:"";width:7px;height:7px;margin-top:-4px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg)}' +
    '.bc-steg[open] summary::after{transform:rotate(225deg);margin-top:4px}' +
    '.bc-steg .bc-trace{margin:0;padding:0 18px 14px;background:none;border:0;box-shadow:none}.bc-steg .bc-trace h4{display:none}' +
    '.bc-steg .bc-tline{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 12px;margin:0;padding:4px 0;color:#475569}.bc-steg .bc-tarrow{display:none}' +
    '.bc-steg .bc-tval{white-space:nowrap;color:#1e293b}' +
    '.bc-scen .bc-steg,.bc-scen .bc-tva{grid-column:1/-1}' +
    '.bc-ar-val{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 14px}.bc-ar-val label{font-weight:600;color:#374151}' +
    '.bc-ar-tal{display:inline-flex;align-items:center;gap:8px}.bc-ar-tal em{font-style:normal;color:#475569}' +
    '.bc-ar-tal input{box-sizing:border-box;width:96px;min-height:46px;padding:8px 12px;border:1.5px solid #cbd5e1;border-radius:10px;background:#fff;color:#1e293b;font:inherit;font-size:20px;font-weight:800;text-align:right;font-variant-numeric:tabular-nums}' +
    '.bc-ar-tal input:focus{outline:2px solid #f59e0b;outline-offset:1px}' +
    '.bc-ar-drag{-webkit-appearance:none;appearance:none;display:block;box-sizing:border-box;width:100%;height:44px;margin:4px 0;padding:0;border:0;background:none;cursor:pointer}' +
    '.bc-ar-drag::-webkit-slider-runnable-track{height:10px;border-radius:99px;background:linear-gradient(90deg,#f59e0b,#fde047 var(--p,25%),#e2e8f0 var(--p,25%))}' +
    '.bc-ar-drag::-moz-range-track{height:10px;border-radius:99px;background:linear-gradient(90deg,#f59e0b,#fde047 var(--p,25%),#e2e8f0 var(--p,25%))}' +
    '.bc-ar-drag::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-9px;border:3px solid #fff;border-radius:50%;background:#f59e0b;box-shadow:0 0 0 1px #b45309,0 0 16px rgba(250,204,21,.9)}' +
    '.bc-ar-drag::-moz-range-thumb{box-sizing:border-box;width:28px;height:28px;border:3px solid #fff;border-radius:50%;background:#f59e0b;box-shadow:0 0 0 1px #b45309,0 0 16px rgba(250,204,21,.9)}' +
    '.bc-ar-drag:focus-visible{outline:2px solid #f59e0b;outline-offset:2px;border-radius:12px}' +
    '.bc-ar-svar{margin:2px 0 8px;font-size:1rem;line-height:1.5;color:#1e293b}.bc-ar-svar strong{padding:2px 8px;border-radius:8px;background:#fde047;color:#231500;white-space:nowrap;box-shadow:0 0 16px rgba(250,204,21,.6)}.bc-ar-svar:empty{display:none}' +
    '.bc-ar-priser{margin:0 0 14px}.bc-ar-priser button{min-height:44px}.bc-ar-priser button[aria-pressed="true"],.bc-ar-priser button[aria-pressed="true"]:hover{border-color:#f59e0b;background:#fde047;color:#231500;box-shadow:0 0 14px rgba(250,204,21,.55)}' +
    '.bc-bidrag{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-top:16px}.bc-bidrag[hidden]{display:none}' +
    '.bc-bidrag p{margin:0;padding:14px 16px;border:1px solid rgba(196,181,253,.25);border-radius:14px;background:rgba(255,255,255,.06);font-size:.9rem;line-height:1.6;color:#d6d0f3}.bc-bidrag strong{color:#fff}' +
    '.bc-bidrag a{display:inline-block;padding:8px 0 2px;color:#fde047;font-weight:700;text-decoration:underline}.bc-bidrag a:focus-visible{outline:2px solid #fde047;outline-offset:2px}' +
    '.bc-ar-byte{display:block;margin-bottom:2px;color:#92400e}' +
    // Växlaren En resa / Per år
    '.bc-lage{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:0 0 16px;padding:4px;border-radius:14px;background:#e9e8f7}' +
    '.bc-lage button{min-height:44px;padding:8px 10px;border:0;border-radius:11px;background:none;color:#4b4a68;font:inherit;font-size:.92rem;font-weight:700;cursor:pointer;transition:background .2s,box-shadow .2s}' +
    '.bc-lage button:hover{background:rgba(255,255,255,.6)}' +
    '.bc-lage button[aria-pressed="true"]{background:linear-gradient(120deg,#fde047,#fbbf24);color:#231500;box-shadow:0 0 18px rgba(250,204,21,.65)}' +
    '.bc-lage button:focus-visible{outline:2px solid #b45309;outline-offset:2px}' +
    '.bc-ar-del{display:none}.bc-arslage .bc-ar-del{display:block;animation:bcRadIn .35s cubic-bezier(.22,1,.36,1) both}.bc-arslage .bc-resa-del{display:none}' +
    '.bc-ar-del>label{display:block;margin:0 0 8px;font-weight:600;color:#374151}.bc-ar-del .bc-ar-tal{display:flex}.bc-ar-del .bc-ar-tal input{flex:1;width:100%;min-width:0;min-height:56px;font-size:26px;text-align:left}' +
    '.bc-ar-del .bc-ar-drag{margin:10px 0}.bc-ar-del .bc-ar-priser{display:grid;grid-template-columns:1fr 1fr;margin-bottom:12px}.bc-ar-del .bc-ar-priser button{text-align:center}' +
    '.bc-arslage .bc-tva-knappar,.bc-arslage #bc-mapCard,.bc-arslage #bc-chargeStops,.bc-arslage .bc-mer,.bc-arslage .bc-ar-stracka{display:none!important}' +
    '#bc-calcBtn .bc-ripple{display:none}' +
    '@media(prefers-reduced-motion:reduce){.bc-arslage .bc-ar-del{animation:none}}' +
    '.bc-stilla .bc-stapel i{animation:none}' +
    '.bc-tva-falt{margin-top:20px}.bc-tva-falt label{display:block;margin:0 0 8px;font-size:1rem;font-weight:700;line-height:1.4;color:#374151}' +
    '.bc-tva-falt input{box-sizing:border-box;width:100%;min-height:46px;padding:10px 14px;border:1.5px solid #cbd5e1;border-radius:10px;background:#fff;color:#1e293b;font:inherit;font-size:16px}' +
    '.bc-tva-falt input:focus{outline:2px solid #6366f1;outline-offset:1px}' +
    '.bc-forslag{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.bc-forslag:empty{display:none}' +
    '.bc-forslag button,.bc-tva-knappar button,.bc-sparad button{min-height:40px;padding:8px 14px;border:1.5px solid #c7d2fe;border-radius:999px;background:#fff;color:#4338ca;font:inherit;font-size:.82rem;font-weight:600;line-height:1.2;text-align:left;cursor:pointer}' +
    '.bc-forslag button:hover,.bc-tva-knappar button:hover,.bc-sparad button:hover{background:#eef2ff;border-color:#6366f1}' +
    '.bc-forslag button:focus-visible,.bc-tva-knappar button:focus-visible,.bc-sparad button:focus-visible{outline:2px solid #6366f1;outline-offset:2px}' +
    '.bc-forslag small{color:#64748b;font-weight:500}' +
    '.bc-tva-knappar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:12px;font-size:.82rem;color:#475569}' +
    '.bc-sparad{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin:0 12px 14px;padding:10px 14px;border-radius:12px;background:#fff;color:#1e293b;font-size:.86rem}' +
    '.bc-sparad span{flex:1 1 220px}' +
    // Chatten: gult sken, roterande ljuskant (.bc-glod) och glöd (.bc-sken). Bara transform och
    // opacity animeras, så att telefonen orkar.
    '.bc-chatt,.bc-chatt-knapp,.bc-smyg{font-family:"Segoe UI",system-ui,-apple-system,Roboto,sans-serif}' +
    '.bc-chatt[hidden],.bc-chatt-knapp[hidden],.bc-smyg[hidden]{display:none}' +
    '.bc-glod{position:absolute;inset:-2px;border-radius:inherit;overflow:hidden;z-index:-2;pointer-events:none}' +
    '.bc-glod::before{content:"";position:absolute;left:50%;top:50%;width:200vmax;height:200vmax;max-width:1100px;max-height:1100px;margin:-550px 0 0 -550px;background:conic-gradient(#7c4a03 0 12%,#facc15 22%,#fffbeb 25%,#facc15 28%,#7c4a03 38% 62%,#f59e0b 72%,#fef3c7 75%,#f59e0b 78%,#7c4a03 88%);animation:bcSnurr 5s linear infinite}' +
    '.bc-sken{position:absolute;inset:-22px -18px;border-radius:60px;z-index:-3;pointer-events:none;background:radial-gradient(closest-side,rgba(250,204,21,.75),rgba(245,158,11,.35) 55%,transparent);filter:blur(10px);opacity:.55;animation:bcAndas 2.8s ease-in-out infinite}' +
    '.bc-chatt-knapp{position:fixed;right:18px;bottom:18px;z-index:99990;isolation:isolate;display:inline-flex;align-items:center;justify-content:center;min-width:70px;height:70px;box-sizing:border-box;padding:0 9px;border:0;border-radius:999px;background:none;color:#fff;font-size:16px;font-weight:700;line-height:1.2;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '.bc-chatt-knapp::before{content:"";position:absolute;inset:2px;border-radius:inherit;z-index:-1;background:radial-gradient(circle at 34px 22px,#7a63e0,#3d2c96 38px,#1a1244 90px);box-shadow:inset 0 -7px 12px rgba(6,3,26,.6),inset 0 3px 5px rgba(255,255,255,.35)}' +
    '.bc-chatt-knapp:hover::before{filter:brightness(1.18)}.bc-chatt-knapp:active{transform:scale(.96)}' +
    '.bc-chatt-knapp:focus-visible{outline:3px solid #fde047;outline-offset:4px}' +
    '.bc-chatt-knapp svg{width:52px;height:58px;margin-top:-6px;flex:none;filter:drop-shadow(0 3px 3px rgba(6,3,26,.55));animation:bcGunga 3.2s ease-in-out infinite}' +
    // Pumpen vinkar med laddkontakten en stund, vilar och blinkar
    '.bc-pump-arm{transform-box:view-box;transform-origin:44px 40px;animation:bcVinka 5s ease-in-out infinite}.bc-pump-oga{transform-box:fill-box;transform-origin:center;animation:bcBlinka 4.4s linear infinite}' +
    '@keyframes bcGunga{0%,100%{transform:rotate(-3deg)}50%{transform:translateY(-3px) rotate(3deg)}}@keyframes bcVinka{0%,45%,100%{transform:none}8%,24%,38%{transform:rotate(12deg)}16%,31%{transform:rotate(-10deg)}}@keyframes bcBlinka{0%,94%,100%{transform:none}97%{transform:scaleY(.1)}}' +
    '.bc-chatt-knapp span{max-width:0;overflow:hidden;white-space:nowrap;opacity:0;transition:max-width .5s cubic-bezier(.22,1,.36,1) .9s,opacity .35s 1.1s,margin .5s .9s}' +
    '.bc-chatt-knapp.framme span{max-width:220px;opacity:1;margin:0 13px 0 7px}' +
    '.bc-chatt-knapp.framme{animation:bcSmyg 1.5s cubic-bezier(.3,1.2,.4,1) both}' +
    '.bc-smyg{position:fixed;right:18px;bottom:104px;z-index:99990;isolation:isolate;display:flex;align-items:flex-start;max-width:min(310px,calc(100vw - 36px));border-radius:18px 18px 4px 18px;transform-origin:100% 100%;animation:bcPoppa .55s cubic-bezier(.3,1.5,.5,1) both}' +
    '.bc-smyg::before{content:"";position:absolute;inset:1px;border-radius:inherit;z-index:-1;background:linear-gradient(160deg,#2f2666,#171233)}' +
    '.bc-smyg button{border:0;background:none;color:#f5f3ff;font:inherit;cursor:pointer}' +
    '.bc-smyg-text{flex:1;padding:14px 2px 14px 16px;font-size:15px!important;line-height:1.45!important;text-align:left}' +
    '.bc-smyg-text u{display:block;margin-top:4px;color:#fde047;font-size:13px;font-weight:600;text-underline-offset:3px}' +
    '.bc-smyg-bort{flex:none;width:44px;height:44px;font-size:20px!important;line-height:1!important}' +
    '.bc-smyg button:focus-visible{outline:2px solid #fde047;outline-offset:-4px;border-radius:12px}' +
    '.bc-vinst{color:#fde047;font-weight:800;white-space:nowrap;text-shadow:0 0 12px rgba(250,204,21,.75)}' +
    '.bc-chatt{position:fixed;right:18px;bottom:18px;z-index:99991;isolation:isolate;box-sizing:border-box;width:400px;max-width:calc(100vw - 24px);height:600px;max-height:calc(100vh - 36px);max-height:calc(100dvh - 36px);border-radius:22px;color:#ede9fe;font-size:15px;line-height:1.5;transform-origin:100% 100%;animation:bcOppna .5s cubic-bezier(.22,1.25,.4,1) both}' +
    '.bc-chatt .bc-sken{inset:-30px;opacity:.4}' +
    '.bc-chatt-inre{position:absolute;inset:1px;display:flex;flex-direction:column;border-radius:21px;overflow:hidden;background:radial-gradient(120% 60% at 100% 0%,rgba(250,204,21,.2),transparent 60%),radial-gradient(90% 50% at 0% 100%,rgba(139,92,246,.35),transparent 70%),#120e2b}' +
    '.bc-chatt-topp{display:flex;align-items:center;gap:10px;padding:10px 8px 10px 18px;border-bottom:1px solid rgba(250,204,21,.28);color:#fff;font-size:16px;font-weight:700}' +
    '.bc-chatt-topp svg{width:22px;height:22px;fill:#fde047;filter:drop-shadow(0 0 7px rgba(253,224,71,.95))}' +
    '.bc-chatt-topp button{margin-left:auto;width:44px;height:44px;border:0;border-radius:50%;background:none;color:#fff;font-size:24px;line-height:1;cursor:pointer}.bc-chatt-topp button:hover{background:rgba(250,204,21,.18)}' +
    '.bc-chatt-topp button:focus-visible{outline:2px solid #fde047;outline-offset:-4px}' +
    '.bc-chatt-logg{position:relative;flex:1;overflow-y:auto;overscroll-behavior:contain;padding:16px 14px;scrollbar-width:thin;scrollbar-color:rgba(250,204,21,.45) transparent}' +
    '.bc-chatt-rad{width:fit-content;max-width:90%;box-sizing:border-box;margin:0 0 12px;padding:11px 15px;border:1px solid rgba(250,204,21,.25);border-radius:16px 16px 16px 4px;background:#211a47;color:#ede9fe;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;animation:bcRadIn .4s cubic-bezier(.22,1,.36,1) both}' +
    '.bc-chatt-rad strong{color:#fff}' +
    '.bc-chatt-rad.jag{margin-left:auto;border:0;border-radius:16px 16px 4px 16px;background:linear-gradient(135deg,#fde047,#f59e0b);color:#231500;font-weight:600;box-shadow:0 0 18px rgba(250,204,21,.4)}' +
    '.bc-chatt-rad small{display:block;margin-top:6px;color:#b9b2dd;font-size:12px}' +
    '.bc-tankar{display:inline-flex;gap:6px;padding:5px 0}.bc-tankar i{width:8px;height:8px;border-radius:50%;background:#fde047;box-shadow:0 0 10px #facc15;animation:bcTanke 1.1s ease-in-out infinite}.bc-tankar i:nth-child(2){animation-delay:.15s}.bc-tankar i:nth-child(3){animation-delay:.3s}' +
    '.bc-chatt-logg .bc-forslag{margin:0 0 14px}' +
    '.bc-chatt-logg .bc-forslag button{border-color:rgba(250,204,21,.5);background:#1a1439;color:#fef9c3;animation:bcRadIn .4s cubic-bezier(.22,1,.36,1) both}' +
    '.bc-chatt-logg .bc-forslag button:hover{border-color:#fde047;background:#2d2460;box-shadow:0 0 16px rgba(250,204,21,.4)}' +
    '.bc-chatt-logg .bc-forslag button:focus-visible{outline-color:#fde047}' +
    '.bc-chatt-logg .bc-forslag small{color:#c4bde6}' +
    '.bc-snabb{display:flex;align-items:center;gap:10px;margin:0 12px 10px;padding:8px 14px;min-height:52px;border:1.5px solid #facc15;border-radius:14px;background:linear-gradient(120deg,rgba(250,204,21,.22),rgba(245,158,11,.1));color:#fef9c3;font:inherit;text-align:left;cursor:pointer;box-shadow:0 0 16px rgba(250,204,21,.25);transition:box-shadow .2s,background .2s}.bc-snabb[hidden]{display:none}' +
    '.bc-snabb:hover{box-shadow:0 0 26px rgba(250,204,21,.6);background:linear-gradient(120deg,rgba(250,204,21,.34),rgba(245,158,11,.18))}.bc-snabb:focus-visible{outline:2px solid #fff;outline-offset:2px}' +
    '.bc-snabb svg{flex:none;width:20px;height:20px;fill:#fde047;filter:drop-shadow(0 0 5px rgba(253,224,71,.9))}.bc-snabb span{min-width:0}.bc-snabb strong{display:block;font-size:14px;line-height:1.35;color:#fff}.bc-snabb small{display:block;font-size:13px;color:#fde68a}' +
    '.bc-chatt form{display:flex;gap:8px;margin:0;padding:12px;border-top:1px solid rgba(250,204,21,.28);background:rgba(10,7,28,.6)}' +
    '.bc-chatt form input{flex:1;min-width:0;min-height:48px;box-sizing:border-box;padding:10px 14px;border:1.5px solid #5b4fa0;border-radius:14px;background:#1a1439;color:#fff;font:inherit;font-size:16px}' +
    '.bc-chatt form input::placeholder{color:#a79fd0;opacity:1}' +
    '.bc-chatt form input:focus{outline:0;border-color:#fde047;box-shadow:0 0 0 1px #fde047,0 0 20px rgba(250,204,21,.35)}' +
    '.bc-chatt form button{min-height:48px;padding:0 18px;border:0;border-radius:14px;background:linear-gradient(135deg,#fde047,#f59e0b);color:#231500;font:inherit;font-weight:700;cursor:pointer;box-shadow:0 0 18px rgba(250,204,21,.4)}' +
    '.bc-chatt form button:hover{box-shadow:0 0 28px rgba(250,204,21,.75)}.bc-chatt form button:active{transform:scale(.96)}' +
    '.bc-chatt form button:focus-visible{outline:2px solid #fff;outline-offset:2px}' +
    '.bc-smyg-text small{display:block;margin-top:3px;font-size:13px;color:#c4bde6}.bc-smyg-text b{display:block;margin-bottom:2px;color:#fde047;font-size:17px}' +
    '.bc-chatt-rad.tips{border-color:rgba(250,204,21,.6);background:linear-gradient(150deg,#3a2c12,#211a47 70%)}.bc-chatt-rad.tips a{display:inline-block;margin-top:6px;padding:6px 0;color:#fde047;font-weight:700;text-underline-offset:3px}' +
    '.bc-prisknappar{display:flex;flex-wrap:wrap;gap:8px}.bc-chatt-logg .bc-prisknappar button{width:auto;min-height:44px;border-color:#facc15;font-weight:700}' +
    '.bc-gnista{position:fixed;z-index:99995;width:7px;height:7px;margin:-3px;border-radius:50%;background:#fef08a;box-shadow:0 0 10px 3px rgba(250,204,21,.85);pointer-events:none;animation:bcGnista 1s cubic-bezier(.15,.7,.3,1) forwards}' +
    '.bc-tva.bc-compare{box-sizing:border-box;border-color:#facc15;box-shadow:0 0 0 1px rgba(250,204,21,.4),0 0 38px rgba(250,204,21,.38)}' +
    '.bc-stapel{flex:0 0 100%;height:7px;border-radius:99px;background:#eef0f7;overflow:hidden}' +
    '.bc-stapel i{display:block;height:100%;border-radius:inherit;transform-origin:0 50%;transform:scaleX(var(--w));background:#94a3b8;animation:bcVax .9s cubic-bezier(.22,1,.36,1) both}' +
    '.bc-stapel.el i{background:linear-gradient(90deg,#f59e0b,#fde047)}' +
    '@keyframes bcSnurr{to{transform:rotate(1turn)}}' +
    '@keyframes bcAndas{0%,100%{opacity:.35;transform:scale(.94)}50%{opacity:.8;transform:scale(1.05)}}' +
    '@keyframes bcSmyg{0%{transform:translateX(150%)}35%,55%{transform:translateX(62%) rotate(-8deg)}100%{transform:none}}' +
    '@keyframes bcPoppa{from{opacity:0;transform:scale(.5) translateY(20px)}}' +
    '@keyframes bcOppna{from{opacity:0;transform:scale(.6) translateY(30px)}}' +
    '@keyframes bcRadIn{from{opacity:0;transform:translateY(14px) scale(.97)}}' +
    '@keyframes bcTanke{0%,60%,100%{transform:none;opacity:.5}30%{transform:translateY(-6px);opacity:1}}' +
    '@keyframes bcGnista{to{transform:translate(var(--x),var(--y)) scale(.1);opacity:0}}' +
    '@keyframes bcVax{from{transform:scaleX(0)}}' +
    '@media(max-width:480px){.bc-chatt,.bc-chatt-knapp{right:12px;bottom:12px}.bc-smyg{right:12px;bottom:98px}}' +
    // ── Formuläret, siffrorna och kartan i samma mörka stil som jämförelserna.
    // .bc-wrap.bc-scen före varje regel: den ska vinna över både WP-blocket och bcScen.
    '.bc-wrap.bc-scen :is(.bc-card,.bc-formula,.bc-map-card,.bc-res-item:not(.bc-big)){border:1.5px solid rgba(250,204,21,.42);background:radial-gradient(90% 70% at 100% 0,#43309a,transparent),linear-gradient(160deg,#241b5c,#130e30);color:#fff;box-shadow:0 0 26px rgba(250,204,21,.13)}' +
    '.bc-wrap.bc-scen .bc-card:is(:hover,:focus-within){border-color:#fde047;box-shadow:0 0 38px rgba(250,204,21,.3)}' +
    '.bc-wrap.bc-scen .bc-card::before{left:18px;right:18px;height:2px;border-radius:0;background:linear-gradient(90deg,transparent,#fde047,transparent);opacity:.75}' +
    '.bc-wrap.bc-scen .bc-card-title{font-size:1.05rem;letter-spacing:0;text-transform:none;color:#fff}.bc-wrap.bc-scen .bc-num{width:28px;height:28px;border-radius:9px;background:linear-gradient(135deg,#fde047,#f59e0b);color:#231500;font-size:.9rem;box-shadow:0 0 14px rgba(250,204,21,.6)}' +
    '.bc-wrap.bc-scen :is(.bc-field label,.bc-toggle-label,.bc-ar-del>label){color:#fff}.bc-wrap.bc-scen :is(.bc-hint,.bc-fuel-hint){color:#cdc6ee}.bc-wrap.bc-scen .bc-hint.loading{color:#fde68a}.bc-wrap.bc-scen .bc-hint.error{color:#fda4af}' +
    // Fält och listor. color-scheme gör webbläsarens egna pilar och öppna listor mörka.
    '.bc-wrap.bc-scen :is(.bc-input-wrap input,.bc-input-wrap select,.bc-ar-del .bc-ar-tal input){border:1.5px solid rgba(253,224,71,.38);background-color:rgba(10,7,28,.62);color:#fff;caret-color:#fde047;color-scheme:dark}.bc-wrap.bc-scen .bc-input-wrap option{background:#1a1440;color:#fff}' +
    '.bc-wrap.bc-scen :is(.bc-input-wrap input,.bc-input-wrap select):hover{border-color:rgba(253,224,71,.75)}.bc-wrap.bc-scen :is(.bc-input-wrap input,.bc-input-wrap select,.bc-ar-del .bc-ar-tal input):focus{outline:none;border-color:#fde047;background-color:rgba(10,7,28,.8);box-shadow:0 0 0 3px rgba(250,204,21,.25),0 0 24px rgba(250,204,21,.35)}' +
    '.bc-wrap.bc-scen .bc-input-wrap input::placeholder{color:#aaa2d3;opacity:1}.bc-wrap.bc-scen .bc-input-wrap select:disabled{background-color:rgba(255,255,255,.06);color:#aaa2d3;opacity:1}.bc-wrap.bc-scen .bc-unit{color:#fde68a}' +
    '.bc-wrap.bc-scen .bc-input-wrap input:-webkit-autofill{-webkit-text-fill-color:#fff;box-shadow:0 0 0 99px #15102f inset}' +
    '.bc-wrap.bc-scen .bc-ar-del .bc-ar-tal input{color:#fde047;text-shadow:0 0 14px rgba(250,204,21,.5)}.bc-wrap.bc-scen .bc-ar-del .bc-ar-tal em{color:#d6d0f3}' +
    '.bc-wrap.bc-scen .bc-ar-del .bc-ar-drag::-webkit-slider-runnable-track{background:linear-gradient(90deg,#f59e0b,#fde047 var(--p,25%),rgba(255,255,255,.16) var(--p,25%))}.bc-wrap.bc-scen .bc-ar-del .bc-ar-drag::-moz-range-track{background:linear-gradient(90deg,#f59e0b,#fde047 var(--p,25%),rgba(255,255,255,.16) var(--p,25%))}' +
    // Knappar och chips
    '.bc-wrap.bc-scen .bc-plats{border-color:rgba(253,224,71,.35);background:rgba(255,255,255,.06)}.bc-wrap.bc-scen .bc-plats p{color:#e9e5ff}.bc-wrap.bc-scen .bc-plats strong{color:#fde047}.bc-wrap.bc-scen .bc-plats-falt label{color:#fff}' +
    '.bc-wrap.bc-scen :is(.bc-gps-btn,.bc-charge-chip,.bc-share-btn,.bc-hela-rutten,.bc-ar-del .bc-forslag button){border:1.5px solid rgba(253,224,71,.5);background:rgba(255,255,255,.08);color:#fef9c3;box-shadow:none;transition:box-shadow .2s,background .2s,border-color .2s}' +
    '.bc-wrap.bc-scen :is(.bc-gps-btn,.bc-charge-chip,.bc-share-btn,.bc-hela-rutten,.bc-ar-del .bc-forslag button):hover{border-color:#fde047;background:rgba(250,204,21,.18);box-shadow:0 0 20px rgba(250,204,21,.4)}' +
    '.bc-wrap.bc-scen :is(.bc-gps-btn,.bc-charge-chip,.bc-share-btn,.bc-hela-rutten,.bc-brand-toggle,.bc-lage button,.bc-forslag button):focus-visible{outline:2px solid #fff;outline-offset:2px}.bc-wrap.bc-scen .bc-gps-btn:disabled{opacity:.65}' +
    '.bc-wrap.bc-scen :is(.bc-charge-chip.active,.bc-ar-del .bc-forslag button[aria-pressed="true"]){border-color:#fde047;background:linear-gradient(120deg,#fde047,#fbbf24);color:#231500;box-shadow:0 0 18px rgba(250,204,21,.55)}.bc-wrap.bc-scen .bc-share-btn.copied{border-color:#34d399;background:#065f46;color:#fff}' +
    '.bc-wrap.bc-scen .bc-lage{background:rgba(10,7,28,.55)}.bc-wrap.bc-scen .bc-lage button[aria-pressed="false"]{color:#ddd6fe}.bc-wrap.bc-scen .bc-lage button[aria-pressed="false"]:hover{background:rgba(255,255,255,.1)}' +
    '.bc-wrap.bc-scen .bc-fuel-badges .bc-fuel-badge{border-color:rgba(255,255,255,.22);background:rgba(255,255,255,.07);color:#ddd6fe;opacity:1}.bc-wrap.bc-scen .bc-fuel-badges .bc-fuel-badge:hover{border-color:#fde047;opacity:1}' +
    '.bc-wrap.bc-scen .bc-fuel-badges .petrol.active{border-color:#93c5fd;background:rgba(59,130,246,.32);color:#dbeafe;box-shadow:0 0 20px rgba(96,165,250,.6)}.bc-wrap.bc-scen .bc-fuel-badges .diesel.active{border-color:#e2e8f0;background:rgba(226,232,240,.22);color:#fff;box-shadow:0 0 20px rgba(226,232,240,.4)}.bc-wrap.bc-scen .bc-fuel-badges .electric.active{border-color:#6ee7b7;background:rgba(16,185,129,.3);color:#d1fae5;box-shadow:0 0 20px rgba(52,211,153,.6)}' +
    '.bc-wrap.bc-scen .bc-toggle-slider{background:rgba(255,255,255,.22)}.bc-wrap.bc-scen .bc-toggle-switch input:checked+.bc-toggle-slider{background:#f59e0b;box-shadow:0 0 16px rgba(250,204,21,.7)}.bc-wrap.bc-scen .bc-toggle-switch input:focus-visible+.bc-toggle-slider{outline:2px solid #fff;outline-offset:2px}' +
    '.bc-wrap.bc-scen :is(.bc-brand-toggle,.bc-charge-link){color:#fde047}.bc-wrap.bc-scen .bc-vsok-traff{border-color:rgba(253,224,71,.4);color:#fff}.bc-wrap.bc-scen .bc-vsok-traff:hover{border-color:#fde047;box-shadow:0 0 16px rgba(250,204,21,.35)}.bc-wrap.bc-scen :is(.bc-vsok-tagg,.bc-vsok-tom){color:#ddd6fe;opacity:1}' +
    '.bc-wrap.bc-scen .bc-suggestions{border:1px solid #fde047;background:#1a1440;box-shadow:0 12px 34px rgba(0,0,0,.6)}.bc-wrap.bc-scen .bc-suggestion-item{color:#fff}.bc-wrap.bc-scen .bc-suggestion-item:hover{background:rgba(250,204,21,.2);color:#fef9c3}' +
    '.bc-wrap.bc-scen .bc-src-badge.live{color:#6ee7b7;border-color:rgba(110,231,183,.5);background:rgba(16,185,129,.15)}.bc-wrap.bc-scen .bc-src-badge.el{color:#d8ccff;border-color:rgba(196,181,253,.55);background:rgba(139,92,246,.2)}.bc-wrap.bc-scen .bc-src-badge.fallback{color:#fde68a}' +
    '.bc-wrap.bc-scen .bc-error{border-color:#fb7185;background:#4c1027;color:#ffe4e6}' +
    '.bc-wrap.bc-scen .bc-formula h3{font-size:.95rem;letter-spacing:0;text-transform:none;color:#fff}.bc-wrap.bc-scen .bc-flabel{color:#cdc6ee}.bc-wrap.bc-scen :is(.bc-feq,.bc-fexpr){color:#fde68a}' +
    // Siffrorna, kartan och laddstoppen
    '.bc-wrap.bc-scen .bc-res-item:not(.bc-big) :is(.bc-rlabel,.bc-runit){color:#cdc6ee}.bc-wrap.bc-scen .bc-res-item:not(.bc-big) .bc-rvalue{color:#fff}.bc-wrap.bc-scen .bc-map-title{color:#fff;border-color:rgba(250,204,21,.3);background:none}' +
    '.bc-wrap.bc-scen .bc-stops{border-color:rgba(250,204,21,.5);background:linear-gradient(160deg,#2b2160,#15102f);color:#fff}.bc-wrap.bc-scen .bc-stops a{color:#fde047}.bc-wrap.bc-scen .bc-stops-note{color:#cdc6ee;opacity:1}' +
    '.bc-wrap.bc-scen .bc-sparad{border:1px solid rgba(250,204,21,.45);background:rgba(255,255,255,.08);color:#fff}.bc-wrap.bc-scen .bc-sparad button{border-color:rgba(253,224,71,.5);background:rgba(255,255,255,.08);color:#fef9c3}' +
    // ── Chatten i samma stil som korten, och uträkningarna som egna kort
    '.bc-chatt{width:430px;height:700px}.bc-chatt-inre{background:radial-gradient(90% 45% at 100% 0,#43309a,transparent),linear-gradient(160deg,#241b5c,#110c2b)}' +
    '.bc-chatt-topp{padding:10px 10px 10px 14px;font-size:1.08rem;line-height:1.25;background:linear-gradient(110deg,#3a2a94,#5a3a9e 55%,#a4601c)}.bc-chatt-topp i{flex:none;width:46px;height:46px;border-radius:50%;background:' + BC_PUMPBILD + ' 60% 45%/37px 41px no-repeat,radial-gradient(circle at 35% 25%,#8b74ee,#2a1d66);box-shadow:0 0 0 2px #fde047,0 0 16px rgba(250,204,21,.55)}.bc-chatt-topp small{display:block;font-size:13px;font-weight:500;color:#f1ecff}.bc-chatt-topp button{display:grid;place-items:center;padding:0}.bc-chatt-topp button svg,.bc-chatt form button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;filter:none}' +
    // Samtalet: natt, stjärnor och en mack som har öppet. Ligger still medan svaren rullar.
    '.bc-chatt-logg{background:' + BC_MACK + ' 50% 100%/420px 130px repeat-x,radial-gradient(1.4px 1.4px at 34px 28px,#fff,transparent) 0 0/190px 150px,radial-gradient(1px 1px at 120px 84px,#fde68a,transparent) 0 0/190px 150px,radial-gradient(1.2px 1.2px at 70px 120px,#d8ccff,transparent) 0 0/190px 150px,linear-gradient(#1a1246,#2d1e6b 60%,#5b3a72)}' +
    '.bc-chatt-rad:not(.jag){border-color:rgba(214,200,255,.34);background:linear-gradient(160deg,#41318f,#2a1f66);color:#f7f4ff;box-shadow:0 6px 16px rgba(6,3,26,.35)}.bc-chatt-rad:not(.jag,.kort){position:relative;margin-left:42px;max-width:calc(100% - 42px);border-radius:5px 17px 17px 17px}.bc-chatt-rad:not(.jag,.kort)::before{content:"";position:absolute;left:-43px;top:-1px;width:34px;height:34px;border-radius:50%;background:' + BC_PUMPBILD + ' 60% 45%/27px 30px no-repeat,radial-gradient(circle at 35% 25%,#8b74ee,#2a1d66);box-shadow:0 0 0 1.5px #fde047}.bc-chatt-rad small{font-size:13px;color:#cdc6ee}.bc-chatt-rad.tips:not(.jag){border-color:rgba(250,204,21,.6);background:linear-gradient(120deg,#5d431f,#33256f)}' +
    '.bc-chatt-rad.kort:not(.jag){width:auto;max-width:none;padding:0;border:0;border-radius:0;background:none;box-shadow:none}' +
    '.bc-kort-rubrik{width:fit-content;margin:0 0 10px;padding:4px 12px;border-radius:99px;background:#4a3a9c;color:#fff;font-size:14px;font-weight:600}' +
    '.bc-kort-spar{margin:0 0 10px;padding:14px 16px;border:1px solid #fde047;border-radius:16px;background:linear-gradient(110deg,#6b4d1b,#35276e);box-shadow:0 0 22px rgba(250,204,21,.28);color:#fff}.bc-kort-spar span{display:block;font-weight:600}.bc-kort-spar span+b{font-size:30px;line-height:1.25;font-weight:800;white-space:nowrap}.bc-kort-spar.nej{border-color:rgba(253,164,175,.6);background:#4b2050;box-shadow:none}.bc-kort-spar.nej b{color:#fecdd3}' +
    '.bc-chatt .bc-kort-spar small{margin-top:4px;color:#ece7ff}' +
    '.bc-kort-bil{margin:0 0 10px;padding:12px 14px;border:1px solid rgba(214,200,255,.3);border-radius:16px;background:linear-gradient(160deg,#3b2c86,#271c60)}.bc-kort-namn{display:flex;align-items:center;gap:10px;font-size:15.5px}.bc-kort-namn svg{flex:none;width:19px;height:19px;fill:#ddd6fe}.bc-kort-bil.el .bc-kort-namn svg{fill:#fde047;filter:drop-shadow(0 0 6px rgba(250,204,21,.9))}' +
    '.bc-kort-rad{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px 12px;margin-top:10px}.bc-kort-rad small{margin-top:0!important}.bc-kort-rad b{font-size:18px;color:#fff;white-space:nowrap}' +
    '.bc-kort-rad .bc-stapel{grid-column:1/-1;background:rgba(255,255,255,.12)}.bc-kort-rad .bc-stapel i{background:linear-gradient(90deg,#7c6bd6,#a99cf0)}.bc-kort-bil.el .bc-stapel i{background:linear-gradient(90deg,#f59e0b,#fde047)}.bc-kort-bil.din .bc-stapel i{background:#cbd5e1}' +
    '.bc-kort-not{margin:0 0 4px;padding:0 2px;font-size:14px;color:#ddd6fe}' +
    '.bc-chatt-logg .bc-forslag{display:flex;flex-wrap:wrap;gap:8px}.bc-chatt-logg .bc-forslag button{background:#35286f;transition:box-shadow .2s,background .2s}.bc-chatt-logg .bc-forslag button:hover{background:#54407a}' +
    '.bc-chatt-logg .bc-forslag:not(.bc-prisknappar) button{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:48px;margin:0;border-radius:13px;font-size:14px}.bc-chatt-logg .bc-forslag:not(.bc-prisknappar) button small{flex:none;font-size:13px}' +
    '.bc-snabb.liten{min-height:44px;padding:6px 14px}.bc-snabb.liten strong{display:none}.bc-snabb.liten small{font-size:14px;font-weight:600;color:#fef9c3}' +
    '.bc-chatt form input{border-color:rgba(253,224,71,.45);background:rgba(10,7,28,.62);caret-color:#fde047}.bc-chatt form input::placeholder{color:#aaa2d3}' +
    '.bc-startval{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px 12px 10px;border-top:1px solid rgba(250,204,21,.28);background:#170f3a}.bc-startval[hidden]{display:none}' +
    '.bc-startval button{display:flex;align-items:center;gap:9px;min-height:48px;padding:6px 10px 6px 7px;border:1px solid rgba(var(--ton),.55);border-radius:14px;background:linear-gradient(145deg,rgba(var(--ton),.3),rgba(var(--ton),.1));color:#fff;font:inherit;font-size:14px;font-weight:700;line-height:1.2;text-align:left;cursor:pointer;box-shadow:0 3px 0 rgba(4,2,18,.6);transition:transform .15s,border-color .15s}' +
    '.bc-startval button:hover{border-color:rgb(var(--ton));transform:translateY(-1px)}.bc-startval button:focus-visible{outline:2px solid #fff;outline-offset:2px}.bc-startval button svg{flex:none;box-sizing:border-box;width:33px;height:33px;padding:7px;border-radius:10px;background:rgba(var(--ton),.28);fill:none;stroke:rgb(var(--ton));stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}' +
    '.bc-chatt .bc-snabb{margin:0;padding:10px 14px;border-width:1px 0 0;border-radius:0;box-shadow:none;background:linear-gradient(120deg,#4d3a24,#241957)}.bc-startval:not([hidden])+.bc-snabb{border-top-color:rgba(250,204,21,.28)}.bc-chatt .bc-snabb:hover{background:linear-gradient(120deg,#6b4f24,#33246f)}' +
    '.bc-chatt form{background:#120b30}.bc-chatt form button{display:grid;place-items:center;flex:none;width:48px;padding:0;border-radius:50%}' +
    '@media(max-width:560px){.bc-chatt{left:8px;right:8px;bottom:8px;width:auto;max-width:none;height:min(720px,calc(100dvh - 60px))}}' +
    // Liggande telefon: full höjd, och snabbvalen viker för samtalet
    '@media(max-height:480px){.bc-chatt{bottom:8px;width:min(560px,calc(100vw - 24px));max-width:none;height:calc(100dvh - 16px);max-height:none}.bc-chatt-topp{padding:5px 8px 5px 12px}.bc-chatt-topp i{width:36px;height:36px;background-size:29px 32px,auto}.bc-startval,.bc-chatt .bc-snabb{display:none}.bc-chatt form{padding:7px 12px}.bc-chatt form input,.bc-chatt form button{min-height:44px}.bc-chatt form button{width:44px}}' +
    // ── Kartan: samma OpenStreetMap-bilder, inverterade och färgade åt lila
    '.bc-scen #bc-map{background:#17123a}.bc-scen #bc-map .leaflet-tile-pane{filter:invert(1) hue-rotate(215deg) saturate(.75) brightness(1.05) contrast(.92)}' +
    '.bc-wrap.bc-scen .bc-map-title{padding:12px 16px;font-size:1rem;letter-spacing:0;text-transform:none}.bc-rutt-namn{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bc-hela-rutten{flex:none;min-height:36px}' +
    '.bc-nal{display:grid;place-items:center;box-sizing:border-box;width:32px;height:32px;border:2px solid #fff;border-radius:50%;font:800 14px/1 "Segoe UI",system-ui,sans-serif;color:#fff}' +
    '.bc-nal-a{background:#047857;box-shadow:0 0 16px 3px rgba(52,211,153,.75)}.bc-nal-b{background:#be123c;box-shadow:0 0 16px 3px rgba(251,113,133,.75)}.bc-nal-s{border-color:#231500;background:linear-gradient(135deg,#fde047,#f59e0b);color:#231500;box-shadow:0 0 16px 3px rgba(250,204,21,.8)}' +
    '#bc-map .bc-nal-s{animation:bcNal 2.4s ease-in-out infinite}@keyframes bcNal{50%{box-shadow:0 0 24px 9px rgba(250,204,21,.55)}}' +
    '#bc-map .bc-rutt-ljus{stroke-dasharray:14 170;animation:bcRutt 3.2s linear infinite;filter:drop-shadow(0 0 5px #fff)}@keyframes bcRutt{from{stroke-dashoffset:184}to{stroke-dashoffset:0}}' +
    '#bc-map :is(.leaflet-popup-content-wrapper,.leaflet-popup-tip){border:1px solid #fde047;background:#1a1440;color:#fff;box-shadow:0 8px 28px rgba(0,0,0,.6)}#bc-map .leaflet-popup-content{font-size:14px;line-height:1.5}#bc-map .leaflet-popup-content b{color:#fde047}#bc-map .leaflet-popup-close-button{color:#fff}' +
    '#bc-map .leaflet-bar{border:1px solid rgba(253,224,71,.6)}#bc-map .leaflet-bar a{border-color:rgba(253,224,71,.3);background:#1a1440;color:#fde047}#bc-map .leaflet-bar a:hover{background:#33276f}#bc-map .leaflet-bar a.leaflet-disabled{color:#8a82b5}' +
    '#bc-map .leaflet-control-attribution{background:rgba(19,14,48,.85);color:#d6d0f3}#bc-map .leaflet-control-attribution a{color:#fde68a}' +
    // ── Laddstoppen: en tidslinje från A till B
    '.bc-wrap.bc-scen .bc-stops{padding:16px;box-shadow:0 0 26px rgba(250,204,21,.13)}.bc-wrap.bc-scen .bc-stops-title{display:flex;align-items:center;gap:10px;margin-bottom:14px;font-size:1.02rem;line-height:1.3}.bc-stops-title svg{flex:none;width:20px;height:20px;fill:#fde047;filter:drop-shadow(0 0 6px rgba(250,204,21,.9))}' +
    '.bc-stopp{margin:0;padding:0;list-style:none}.bc-stopp li{position:relative;display:grid;grid-template-columns:32px minmax(0,1fr);align-items:center;gap:12px;margin:0;padding:0 0 12px}.bc-stopp i{position:relative;z-index:1;font-style:normal}' +
    '.bc-stopp li::before{content:"";position:absolute;left:15px;top:0;bottom:0;width:2px;background:repeating-linear-gradient(#fde047 0 6px,transparent 6px 12px);opacity:.7}.bc-stopp li:first-child::before{top:16px}.bc-stopp li:last-child::before{bottom:auto;height:16px}.bc-stopp-ande span{overflow-wrap:anywhere;font-weight:600;color:#fff}' +
    '.bc-stopp button{display:block;width:100%;padding:10px 12px;border:1px solid rgba(196,181,253,.28);border-radius:12px;background:rgba(255,255,255,.06);color:#fff;font:inherit;line-height:1.4;text-align:left;cursor:pointer;transition:border-color .2s,background .2s,box-shadow .2s}.bc-stopp button:hover{border-color:#fde047;background:rgba(250,204,21,.13);box-shadow:0 0 20px rgba(250,204,21,.3)}.bc-stopp button:focus-visible{outline:2px solid #fde047;outline-offset:2px}' +
    '.bc-stopp strong{display:block;overflow-wrap:anywhere;font-size:.95rem}.bc-stopp small{display:block;font-size:.82rem;color:#cdc6ee}.bc-stopp-fakta{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.bc-stopp-fakta em{padding:2px 9px;border-radius:99px;background:rgba(255,255,255,.13);font-style:normal;font-size:.8rem;font-weight:700}.bc-stopp-fakta .pris{border-radius:10px;background:rgba(250,204,21,.2);color:#fde68a}' +
    '.bc-wrap.bc-scen .bc-stops-note{margin-top:4px;font-size:.8rem;line-height:1.5}' +
    '@media(prefers-reduced-motion:reduce){#bc-map .bc-nal-s,#bc-map .bc-rutt-ljus{animation:none}#bc-map .bc-rutt-ljus{display:none}}' +
    // Skenet runt kostnadsrutan gjorde sidan några pixlar för bred på telefon med minskad rörelse
    '@media(max-width:760px){.bc-wrap.bc-scen{overflow-x:clip}}' +
    // Så räknade vi
    '.bc-steg{position:relative;overflow:hidden;border:1px solid rgba(250,204,21,.45);background:radial-gradient(120% 160% at 0 0,#3b2a86,#1b1442 55%,#130e2f);color:#ddd6fe;box-shadow:0 0 26px rgba(250,204,21,.16);transition:box-shadow .3s}.bc-steg:hover,.bc-steg[open]{box-shadow:0 0 36px rgba(250,204,21,.32)}' +
    '.bc-steg summary{min-height:56px;color:#fff;font-size:1rem}.bc-steg summary:focus-visible{outline-color:#fde047;outline-offset:-3px}.bc-steg summary::after{color:#fde047;transition:transform .25s}' +
    '.bc-steg-ikon{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,#fde047,#f59e0b);color:#231500;font-size:19px;font-weight:800;line-height:1;box-shadow:0 0 14px rgba(250,204,21,.6)}' +
    '.bc-steg-formel{margin-left:6px;font-size:.84rem;font-weight:500;color:#c4b5fd;font-variant-numeric:tabular-nums}.bc-steg-tal{color:#fde047}' +
    '.bc-steg .bc-trace{display:none}' +
    '.bc-flode{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:30px;margin:0;padding:8px 18px 20px;list-style:none}' +
    '.bc-flode li{position:relative;margin:0;padding:14px 16px;border:1px solid rgba(196,181,253,.3);border-radius:14px;background:rgba(255,255,255,.07);animation:bcRadIn .5s cubic-bezier(.22,1,.36,1) both}' +
    '.bc-flode li:nth-child(2){animation-delay:.16s}.bc-flode li:nth-child(3){animation-delay:.32s}.bc-flode li:nth-child(4){animation-delay:.48s}' +
    '.bc-flode em{display:block;font-style:normal;font-size:.8rem;font-weight:600;color:#c4b5fd}.bc-flode strong{display:block;margin:2px 0;font-size:1.45rem;font-weight:800;line-height:1.25;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}.bc-flode strong span{font-size:.9rem;font-weight:600}.bc-flode small{font-size:.84rem;color:#ddd6fe}' +
    '.bc-flode .kr{border-color:#fde047;background:linear-gradient(135deg,#fde047,#f59e0b);box-shadow:0 0 26px rgba(250,204,21,.5)}.bc-flode .kr :is(em,strong,small){color:#231500}' +
    // Ljuspunkten som löper från ett kort till nästa
    '.bc-flode li+li::before{content:"";position:absolute;left:-31px;top:50%;width:30px;height:2px;background:rgba(253,224,71,.45)}' +
    '.bc-flode li+li::after{content:"";position:absolute;left:-31px;top:50%;width:8px;height:8px;margin-top:-3px;border-radius:50%;background:#fde047;box-shadow:0 0 10px 2px rgba(250,204,21,.9);animation:bcLoper 1.8s ease-in-out infinite}' +
    '@keyframes bcLoper{0%{transform:none;opacity:0}20%,75%{opacity:1}100%{transform:translate(var(--lx,22px),var(--ly,0));opacity:0}}' +
    '@media(max-width:760px){.bc-steg-formel{display:none}.bc-flode{grid-template-columns:1fr;gap:20px}.bc-flode li{display:grid;grid-template-columns:1fr auto;align-items:center;column-gap:12px;padding:12px 14px}.bc-flode strong{grid-column:2;grid-row:1/3;margin:0;font-size:1.25rem}' +
      '.bc-flode li+li::before{left:26px;top:-21px;width:2px;height:20px}.bc-flode li+li::after{left:23px;top:-21px;margin:0;--lx:0;--ly:13px}}' +
    // Annat drivmedel
    '.bc-compare.bc-driv{border:1px solid rgba(250,204,21,.5);background:radial-gradient(90% 70% at 100% 0,#43309a,transparent),linear-gradient(160deg,#1f1750,#120d2e);box-shadow:0 0 38px rgba(250,204,21,.22)}' +
    '.bc-driv h4{margin-bottom:14px;font-size:1.1rem;letter-spacing:0;text-transform:none;color:#fff}.bc-driv h4::before{width:9px;height:9px;background:#fde047;box-shadow:0 0 12px 2px rgba(250,204,21,.9)}' +
    '.bc-driv .bc-cmp-row{display:grid;grid-template-columns:38px minmax(0,1fr) auto;gap:4px 14px;margin:0 0 8px;padding:12px 14px;border:1px solid rgba(196,181,253,.18);border-radius:14px;background:rgba(255,255,255,.05);transition:transform .2s,border-color .2s,background .2s;animation:bcRadIn .5s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--n)*70ms)}' +
    '.bc-driv .bc-cmp-row:hover{transform:translateX(4px);border-color:rgba(253,224,71,.6);background:rgba(255,255,255,.09)}' +
    '.bc-driv .bc-cmp-ico,.bc-driv .bc-cmp-row.el .bc-cmp-ico{display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:rgba(255,255,255,.1);filter:none;animation:none}.bc-driv .bc-cmp-ico svg{width:20px;height:20px;fill:#ddd6fe}' +
    '.bc-driv .el .bc-cmp-ico{background:rgba(250,204,21,.16)}.bc-driv .el .bc-cmp-ico svg{fill:#fde047;filter:drop-shadow(0 0 6px rgba(250,204,21,.9))}' +
    '.bc-driv .bc-cmp-name{min-width:0;font-size:.98rem;color:#fff}.bc-driv .bc-cmp-name small{margin-top:2px;font-size:.82rem;line-height:1.4;color:#c9c2ec}' +
    '.bc-driv-pris{display:flex;flex-direction:column;align-items:flex-end;gap:4px}.bc-driv .bc-cmp-cost{font-size:1.2rem;color:#fff}' +
    '.bc-driv .bc-cmp-diff{padding:3px 10px;font-size:.78rem;box-shadow:none}.bc-driv .cheaper{color:#86efac;background:rgba(34,197,94,.17)}.bc-driv .pricier{color:#fecdd3;background:rgba(244,63,94,.17)}.bc-driv .same{color:#e2e8f0;background:rgba(255,255,255,.12)}' +
    '.bc-driv .bc-stapel{grid-column:1/-1;margin-top:6px;background:rgba(255,255,255,.1)}.bc-driv .bc-stapel i{position:relative;overflow:hidden;background:linear-gradient(90deg,#7c6bd6,#a99cf0);animation-delay:calc(var(--n)*70ms + .2s)}.bc-driv .el .bc-stapel i{background:linear-gradient(90deg,#f59e0b,#fde047)}.bc-driv .din .bc-stapel i{background:#cbd5e1}' +
    '.bc-driv .el .bc-stapel i::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.85),transparent) 0/90px 100% no-repeat;animation:bcGlans 3.4s ease-in-out infinite;animation-delay:calc(var(--n)*180ms)}@keyframes bcGlans{0%,35%{transform:translateX(-90px)}100%{transform:translateX(100%)}}' +
    '.bc-driv .bc-cmp-row.best{border-color:#fde047;background:linear-gradient(100deg,rgba(250,204,21,.2),rgba(250,204,21,.05));box-shadow:0 0 28px rgba(250,204,21,.3)}.bc-driv .best .bc-cmp-name{color:#fff}.bc-driv .best .bc-cmp-cost{color:#fde047;text-shadow:0 0 16px rgba(250,204,21,.6)}' +
    '.bc-driv-bast{display:block;font-size:.82rem;font-weight:700;color:#fde047}' +
    '.bc-driv-grupp{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px;margin:18px 0 10px;color:#c9c2ec;font-size:.86rem}.bc-driv-grupp strong{font-size:1.05rem;color:#fde047}' +
    '.bc-driv .bc-cmp-note{margin-top:12px;font-size:.8rem;line-height:1.5;color:#b9b2dc}' +
    '@media(max-width:560px){.bc-driv .bc-cmp-row{grid-template-columns:34px minmax(0,1fr);padding:12px}.bc-driv .bc-cmp-ico,.bc-driv .bc-cmp-row.el .bc-cmp-ico{width:34px;height:34px}.bc-driv-pris{grid-column:1/-1;flex-direction:row;align-items:center;justify-content:space-between;margin-top:4px}}' +
    '.bc-vantar *,.bc-vantar *::after{animation-play-state:paused!important}.bc-stilla.bc-driv .bc-cmp-row,.bc-stilla.bc-driv .bc-stapel i,.bc-stilla.bc-flode li{animation:none}' +
    // Reglage, fält och knappar på den mörka panelen
    '.bc-tva.bc-driv{border-color:rgba(250,204,21,.7)}.bc-driv .bc-cmp-row .bc-cmp-cost{white-space:nowrap}' +
    '.bc-driv :is(.bc-ar-val label,.bc-tva-falt label){color:#fff}.bc-driv .bc-ar-tal em,.bc-driv #bc-tvaStatus{color:#d6d0f3}' +
    '.bc-driv :is(.bc-ar-tal,.bc-tva-falt) input{border-color:rgba(253,224,71,.45);background:rgba(10,7,28,.6);color:#fff;caret-color:#fde047}.bc-driv .bc-ar-tal input{color:#fde047;text-shadow:0 0 14px rgba(250,204,21,.5)}.bc-driv .bc-tva-falt input::placeholder{color:#aaa2d3;opacity:1}' +
    '.bc-driv :is(.bc-ar-tal,.bc-tva-falt) input:focus{outline:2px solid #fde047;outline-offset:1px;box-shadow:0 0 22px rgba(250,204,21,.4)}' +
    '.bc-driv .bc-ar-drag::-webkit-slider-runnable-track{background:linear-gradient(90deg,#f59e0b,#fde047 var(--p,25%),rgba(255,255,255,.16) var(--p,25%))}.bc-driv .bc-ar-drag::-moz-range-track{background:linear-gradient(90deg,#f59e0b,#fde047 var(--p,25%),rgba(255,255,255,.16) var(--p,25%))}' +
    '.bc-driv .bc-ar-drag::-webkit-slider-thumb{transition:box-shadow .2s}.bc-driv .bc-ar-drag:is(:hover,:active)::-webkit-slider-thumb{box-shadow:0 0 0 1px #b45309,0 0 0 9px rgba(250,204,21,.22),0 0 26px 4px rgba(250,204,21,.95)}' +
    '.bc-driv :is(.bc-forslag,.bc-tva-knappar) button{border-color:rgba(253,224,71,.45);background:rgba(255,255,255,.07);color:#fef9c3}.bc-driv :is(.bc-forslag,.bc-tva-knappar) button:hover{border-color:#fde047;background:rgba(250,204,21,.18);box-shadow:0 0 16px rgba(250,204,21,.35)}.bc-driv :is(.bc-forslag,.bc-tva-knappar) button:focus-visible,.bc-driv .bc-ar-drag:focus-visible{outline-color:#fde047}' +
    '.bc-driv .bc-forslag,.bc-driv .bc-forslag small{color:#d6d0f3}.bc-driv .bc-ar-priser button[aria-pressed="true"],.bc-driv .bc-ar-priser button[aria-pressed="true"]:hover{background:linear-gradient(120deg,#fde047,#fbbf24);color:#231500}' +
    '.bc-driv .bc-ar-svar{margin:4px 0 14px;padding:14px 16px;border:1px solid rgba(253,224,71,.4);border-radius:14px;background:linear-gradient(110deg,rgba(250,204,21,.18),rgba(250,204,21,.04));font-size:1.02rem;line-height:1.7;color:#fff}.bc-driv .bc-ar-svar:empty{display:none}.bc-driv .bc-ar-svar strong{font-size:1.15rem;animation:bcPuls 2.8s ease-in-out infinite}.bc-driv .bc-ar-byte{color:#fde047}' +
    '@keyframes bcPuls{50%{box-shadow:0 0 28px 5px rgba(250,204,21,.75)}}' +
    '@media(prefers-reduced-motion:reduce){.bc-driv .bc-ar-svar strong{animation:none}}' +
    '@media(prefers-reduced-motion:reduce){.bc-flode li,.bc-flode li+li::after,.bc-driv .bc-cmp-row,.bc-driv .bc-stapel i::after{animation:none!important}.bc-flode li+li::after,.bc-driv .bc-stapel i::after{display:none}.bc-driv .bc-cmp-row:hover{transform:none}}' +
    '@media(prefers-reduced-motion:reduce){.bc-glod::before,.bc-sken,.bc-chatt-knapp,.bc-chatt-knapp svg,.bc-pump-arm,.bc-pump-oga,.bc-chatt-knapp.framme,.bc-smyg,.bc-chatt,.bc-chatt-rad,.bc-tankar i,.bc-forslag button,.bc-stapel i{animation:none!important}.bc-chatt-knapp span{transition:none}}';
  document.head.appendChild(s);
}

/** Bilförslag som knappar. Förbrukningen står med, för det är den som skiljer varianterna åt. */
function bcRitaForslag(box, bilar, valj) {
  if (!box) return;
  box.innerHTML = '';
  bilar.forEach(function(bil) {
    var b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = bcEsc(bil.namn) + (bil.bransle === 'diesel' ? ' diesel' : '') +
      ' <small>' + bcFmt(bil.cons, 2) + ' ' + bcEnhet(bil.bransle)[0] + '</small>';
    b.addEventListener('click', function() { valj(bil); });
    box.appendChild(b);
  });
}

function bcValjBil2(bil, fler) {
  bcBil2 = bil;
  bcFlerBilar = fler || [];
  var falt = document.getElementById('bc-tvaInput');
  if (falt) falt.value = bil ? bil.namn : '';
  bcRitaForslag(document.getElementById('bc-tvaForslag'), [], null);
  bcRitaSnabb();
  if (bcLastMil > 0) bcRenderTva();
}

/** Träffarna i den egna listan, annars vektorsökningen i CarAdvice ("liten elbil med lång räckvidd"). */
function bcForeslaBilar(q) {
  var egna = bcSokBilar(q, 6);
  if (egna.length || q.length < 4) return Promise.resolve(egna);
  return fetch(BC_VEKTOR_API + '?kalla=bil&k=8&min=0.45&q=' + encodeURIComponent(q))
    .then(function(r) { return r.ok ? r.json() : { traffar: [] }; })
    .then(function(d) {
      var sett = {};
      return (d.traffar || []).map(function(t) { return bcHittaBil(t.bil, t.drivmedel); })
        .filter(function(b) { var k = b && b.brand + '|' + b.model; return b && !sett[k] && (sett[k] = true); })
        .slice(0, 6).map(function(b) { return bcSomBil(b.brand, b.model); });
    })
    .catch(function() { return []; });
}

function bcRitaSparStatus() {
  var knapp = document.getElementById('bc-tvaSpara'), status = document.getElementById('bc-tvaStatus');
  if (!knapp || !status) return;
  var o = bcLasSparad();
  knapp.textContent = o ? (bcSammaBil(o.bil, bcNuvarandeBil()) ? 'Spara om i 10 min' : 'Spara den här i stället') : 'Spara beräkningen i 10 min';
  status.textContent = o
    ? 'Sparad: ' + o.bil.namn + ', ' + bcMinuterKvar(o) + ' min kvar. Byt bil ovan och räkna igen, så jämförs de här.' : '';
}

/** Ritar om jämförelsen och årsrutan. */
function bcRenderTva() {
  if (!(bcLastMil > 0)) return;
  bcRenderComparison(bcLastMil);
  bcRenderAr();
}

function bcKopplaBil2Falt() {
  var falt = document.getElementById('bc-tvaInput'), lista = document.getElementById('bc-tvaForslag');
  if (bcBil2) falt.value = bcBil2.namn;
  falt.addEventListener('input', function() {
    clearTimeout(bcTvaTimer);
    var q = falt.value.trim();
    if (!q) { bcValjBil2(null); return; }
    if (q.length < 2) { bcRitaForslag(lista, [], null); return; }
    bcTvaTimer = setTimeout(function() {
      bcForeslaBilar(q).then(function(b) {
        if (falt.value.trim() !== q) return;
        bcRitaForslag(lista, b, function(bil) { bcValjBil2(bil); });
        if (!b.length) lista.textContent = 'Hittar ingen sådan bil. Prova märke och modell.';
      });
    }, 200);
  });
  falt.addEventListener('keydown', function(e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    var b = bcSokBilar(falt.value.trim(), 1)[0];
    if (b) bcValjBil2(b);
  });
  document.getElementById('bc-tvaSpara').addEventListener('click', bcSparaBerakning);
}

/** Raden ovanför formuläret: den sparade resan går att öppna även efter en omladdning. */
// ── Kostnad per år (2026-12-22) ──────────────────────────────────
// Körsträckan sparas i webbläsaren. 1 000 mil är bara ett startvärde.
var BC_ARMIL_NYCKEL = 'bc-armil', bcArMil = 0, bcArToken = 0;
// Påhittat literpris i årsrutan: { bransle, kr } eller null för dagens. Sparas inte.
var bcArPris = null, bcArIdag = { bransle: '', kr: 0 };

function bcLasArMil() {
  if (!bcArMil) {
    try { bcArMil = parseInt(localStorage.getItem(BC_ARMIL_NYCKEL), 10) || 0; } catch (e) {}
    if (!(bcArMil >= 1 && bcArMil <= 20000)) bcArMil = 1000;
  }
  return bcArMil;
}

/** @param fran fältet man ändrar i: det skrivs inte över medan man skriver */
function bcSattArMil(mil, fran) {
  mil = Math.round(mil);
  if (!(mil >= 1 && mil <= 20000)) return;
  bcArMil = mil;
  try { localStorage.setItem(BC_ARMIL_NYCKEL, String(mil)); } catch (e) {}
  var box = document.getElementById('bc-ar');
  if (box) box.classList.add('bc-stilla');               // staplarna ska följa reglaget, inte växa om
  bcRitaArFalt(fran);
  if (bcArslage) bcRefreshCalc(); else bcRitaAr();
}

function bcRitaArFalt(fran) {
  bcRitaArPar('bc-arMil', 'bc-arDrag', fran);
  bcRitaArPar('bc-panelMil', 'bc-panelDrag', fran);
  var hint = document.getElementById('bc-panelHint'), mil = bcLasArMil();
  if (hint) hint.textContent = 'Ungefär ' + bcFmt(mil / 52, 0) + ' mil i veckan. Sträckan sparas till nästa gång.';
  if (document.querySelectorAll) Array.prototype.forEach.call(document.querySelectorAll('#bc-panelVal [data-mil]'), function(b) {
    b.setAttribute('aria-pressed', String(+b.getAttribute('data-mil') === mil));
  });
}

function bcRitaArPar(talId, dragId, fran) {
  var tal = document.getElementById(talId), drag = document.getElementById(dragId), mil = bcLasArMil();
  if (tal && tal !== fran) tal.value = String(mil);
  if (drag) {
    if (drag !== fran) drag.value = String(Math.min(4000, mil));
    drag.style.setProperty('--p', Math.max(0, Math.min(100, (mil - 100) / 39)) + '%');
    drag.setAttribute('aria-valuetext', bcFmt(mil, 0) + ' mil per år');
  }
}

/** Literpriset i årsrutan. Dagens pris nollställer. */
function bcSattArPris(kr, fran) {
  if (kr !== null && !(kr >= 5 && kr <= 100)) return;
  bcArPris = kr === null || Math.abs(kr - bcArIdag.kr) < 0.005 ? null : { bransle: bcArIdag.bransle, kr: kr };
  var box = document.getElementById('bc-ar');
  if (box) box.classList.add('bc-stilla');
  bcRitaArPris(fran);
  if (bcArslage && bcLastMil > 0) bcRenderComparison(bcLastMil);   // raderna följer literpriset
  bcRitaAr();
}

function bcRitaArPris(fran) {
  var rad = document.getElementById('bc-arPrisRad');
  if (!rad) return;
  rad.hidden = !bcArIdag.bransle;                        // två elbilar: inget literpris att ändra
  if (rad.hidden) return;
  var kr = bcArPris ? bcArPris.kr : bcArIdag.kr, namn = bcArIdag.bransle === 'diesel' ? 'Dieselpris' : 'Bensinpris';
  var tal = document.getElementById('bc-arPris'), drag = document.getElementById('bc-arPrisDrag'), knapp = document.getElementById('bc-arPrisIdag');
  document.getElementById('bc-arPrisNamn').textContent = namn;
  if (tal !== fran) tal.value = bcFmt(kr, 2);
  if (drag !== fran) drag.value = String(kr);
  drag.style.setProperty('--p', Math.max(0, Math.min(100, (kr - 10) / 0.3)) + '%');
  drag.setAttribute('aria-label', namn + ' per liter');
  drag.setAttribute('aria-valuetext', bcFmt(kr, 2) + ' kr per liter');
  knapp.textContent = 'Dagens pris ' + bcFmt(bcArIdag.kr, 2) + ' kr';
  knapp.setAttribute('aria-pressed', String(!bcArPris));
  Array.prototype.forEach.call(document.querySelectorAll('#bc-arPrisRad [data-kr]'), function(b) { b.setAttribute('aria-pressed', String(!!bcArPris && bcArPris.kr === +b.getAttribute('data-kr'))); });
}

function bcRenderAr() {
  var ankare = document.getElementById('bc-compare');
  if (!ankare || !(bcLastMil > 0)) return;
  bcInjectTvaStyles();
  var box = document.getElementById('bc-ar');
  if (!box) {
    box = document.createElement('div');
    box.id = 'bc-ar';
    box.className = 'bc-compare bc-tva bc-ar bc-driv';
    box.innerHTML = '<h4 id="bc-arRubrik">Vad blir det per år?</h4>' +
      '<div class="bc-ar-stracka"><div class="bc-ar-val"><label for="bc-arMil">Så långt kör jag</label><span class="bc-ar-tal"><input id="bc-arMil" type="text" inputmode="numeric" maxlength="6" autocomplete="off"><em>mil per år</em></span></div>' +
      '<input id="bc-arDrag" class="bc-ar-drag" type="range" min="100" max="4000" step="100" aria-label="Mil per år"></div>' +
      '<div id="bc-arPrisRad" hidden><div class="bc-ar-val"><label for="bc-arPris" id="bc-arPrisNamn">Bensinpris</label><span class="bc-ar-tal"><input id="bc-arPris" type="text" inputmode="decimal" maxlength="6" autocomplete="off"><em>kr per liter</em></span></div>' +
      '<input id="bc-arPrisDrag" class="bc-ar-drag" type="range" min="10" max="40" step="0.5">' +
      '<div class="bc-forslag bc-ar-priser"><button type="button" id="bc-arPrisIdag"></button><button type="button" data-kr="25">25 kr</button><button type="button" data-kr="30">30 kr</button><button type="button" data-kr="40">40 kr</button></div></div>' +
      '<p class="bc-ar-svar" id="bc-arSvar" aria-live="polite"></p><p class="bc-cmp-note" id="bc-arRader"></p><div class="bc-bidrag" id="bc-bidrag" hidden></div>';
    ankare.insertAdjacentElement('afterend', box);
    document.getElementById('bc-arMil').addEventListener('input', function() { bcSattArMil(parseInt(this.value.replace(/\D/g, ''), 10), this); });
    document.getElementById('bc-arMil').addEventListener('blur', function() { bcRitaArFalt(null); });
    document.getElementById('bc-arPris').addEventListener('input', function() { bcSattArPris(parseFloat(this.value.replace(',', '.')), this); });
    document.getElementById('bc-arPris').addEventListener('blur', function() { bcRitaArPris(null); });
    document.getElementById('bc-arPrisDrag').addEventListener('input', function() { bcSattArPris(+this.value, this); });
    document.getElementById('bc-arPrisRad').addEventListener('click', function(e) {
      var b = e.target.closest && e.target.closest('button');
      if (b) bcSattArPris(b.hasAttribute('data-kr') ? +b.getAttribute('data-kr') : null);
    });
    document.getElementById('bc-arDrag').addEventListener('input', function() { bcSattArMil(+this.value, this); });
  }
  if (!bcArslage || bcCmpNy) box.classList.remove('bc-stilla');
  if (bcCmpNy) bcVantaPaSyn(box);
  var rubrik = document.getElementById('bc-arRubrik');
  if (rubrik) rubrik.textContent = bcArslage ? 'Om bränslepriset ändras' : 'Vad blir det per år?';
  bcRitaArFalt(null);
  bcRitaAr();
}

/** Årsrutans svar. Raderna per bil och laddsätt står bara i jämförelsen ovanför. */
function bcRitaAr() {
  bcRitaBidrag();
  var token = ++bcArToken;
  bcJamforBilar(bcLasArMil(), bcArPris).then(function(j) {
    var svar = document.getElementById('bc-arSvar'), rader = document.getElementById('bc-arRader');
    if (token !== bcArToken || !j || !svar || !rader) return;
    if (j.bransle !== bcArIdag.bransle || j.idag !== bcArIdag.kr) {
      var bytt = j.bransle !== bcArIdag.bransle;
      bcArIdag = { bransle: j.bransle, kr: j.idag };
      if (bytt && bcArPris) { bcSattArPris(null); return; }
      bcRitaArPris(null);
    }
    var bransleNamn = j.bransle === 'diesel' ? 'diesel' : 'bensin';
    // I årsläget står dagens svar redan i jämförelsen.
    svar.innerHTML = bcArslage && !bcArPris ? '' : bcSvarText(j, 'om året');
    var b = j.lista[1];
    rader.textContent = (bcArslage ? '' : j.lista[0].bil.namn + ' kostar ' + bcFmt(j.basKostnad, 0) + ' kr om året' + bcArSkillnad(j.lista[0].bil, j) +
      (b ? ', ' + b.bil.namn + ' ' + bcFmt(b.rader[0].cost, 0) + ' kr' : '') + '. ') +
      (bcArslage && !bcArPris && j.bransle ? 'Dra i reglaget, så räknas jämförelsen ovanför om. ' : '') +
      'Bara drivmedel, med ' + (bcArPris ? bransleNamn + ' för ' + bcFmt(bcArPris.kr, 2) + ' kr litern och dagens elpris' : 'dagens priser') + '. Skatt, försäkring och service tillkommer.';
  });
}

/** ", 4 109 kr mer om året än i dag" på bilen vars bränslepris man ändrat. */
function bcArSkillnad(bil, j) {
  if (!bcArPris || bil.bransle !== bcArPris.bransle) return '';
  var d = Math.round(j.mil * bil.cons * (bcArPris.kr - j.idag));
  return d ? ', ' + bcFmt(Math.abs(d), 0) + ' kr ' + (d > 0 ? 'mer' : 'mindre') + ' om året än i dag' : '';
}

/** "jag kör bara 500 mil/år", "1 200 mil om året", "årlig körsträcka 500 mil". Annars 0. */
function bcTolkaArMil(text) {
  var t = String(text).toLowerCase().replace(/(\d)[\s\u00a0](?=\d{3}\b)/g, '$1');
  var m = t.match(/(\d{2,5})\s*mil\s*(?:\/|per|om|i|varje)?\s*(?:år|året)(?![a-zåäö])/) ||
    (/årlig|per år|om året|varje år|\/år/.test(t) && t.match(/(\d{2,5})\s*mil(?![a-zåäö])/));
  var mil = m ? +m[1] : 0;
  return mil <= 20000 ? mil : 0;
}

/** Årskostnaden i chatten, med dagens pris eller ett påhittat. Skriver också in sträckan i årsrutan. */
function bcChattAr(text) {
  var mil = bcTolkaArMil(text), nu = bcNuvarandeBil();
  if (!mil) return null;
  var egen = bcChattEgenBil(text, nu);
  if (egen) return bcChattSattEgen(egen).then(function() { return bcChattAr(text); });
  if (!nu) return Promise.resolve({ text: 'Välj din bil i kalkylatorn först, så räknar jag på ' + bcFmt(mil, 0) + ' mil om året.' });
  bcSattArMil(mil);
  return bcChattLiterpris(text, mil) || bcChattSammaResa(bcChattJamforMed(text, nu), { mil: mil });
}

/**
 * Bilen man säger att man har: "har skoda kamiq, byter till mg5, kör 500 mil per år". null när det
 * redan är bilen i kalkylatorn. Är flera motorer möjliga tas exempelbilen, annars den enklaste;
 * svaret skriver ut vilken det blev.
 */
function bcChattEgenBil(text, nu) {
  if (!/(^|[^a-zåäö])(har|från|kör en)(?![a-zåäö])/i.test(text)) return null;
  var h = bcHittaITexten(text), forst = h[0];
  if (!forst || forst.baraMarke || (nu && h.length < 2)) return null;
  if (nu && forst.traffar.some(function(b) { return b.namn === nu.namn; })) return null;
  return bcTroligBil(forst);
}

/** Lägger bilen i kalkylatorn med dagens pris. Misslyckas valet av bilen blir det ingen evig slinga. */
function bcChattSattEgen(bil) {
  bcValjBil(bil);
  return bcHamtaPriser().then(function(p) {
    var pris = document.getElementById('bc-price'), cons = document.getElementById('bc-cons');
    ++bcPrisNr;
    if (pris) pris.value = (bil.bransle === 'electric' ? p.publik : p[bil.bransle]).toFixed(2);
    if (cons) cons.value = String(bil.cons);
    var nu = bcNuvarandeBil();
    if (!nu || nu.namn !== bil.namn) throw new Error('bilen gick inte att välja');
    if (bcLastMil > 0) bcRefreshCalc();
  });
}

/** Snabbknappen ovanför skrivfältet: byt min bil mot elbil, på min körsträcka per år. */
function bcSnabbfraga() {
  var nu = bcChattNu(), kamiq = bcSomBil(BC_CMP_REF.petrol[0], BC_CMP_REF.petrol[1]);
  var till = bcSmygBil(nu || kamiq), mil = 500;
  if (!till) return null;
  try { if (localStorage.getItem(BC_ARMIL_NYCKEL)) mil = bcLasArMil(); } catch (e) {}
  // En bil som redan står i kalkylatorn nämns inte i frågan, så att den inte byts ut.
  return { fran: nu ? nu.namn : kamiq.namn, till: till.namn, mil: mil,
    text: (nu ? 'Byter till ' : 'Har ' + kamiq.namn + ', byter till ') + till.namn + ', kör ' + mil + ' mil per år' };
}

function bcRitaSnabb() {
  var knapp = document.getElementById('bc-snabb'), q = bcSnabbfraga();
  if (!knapp) return;
  knapp.hidden = !q;
  var logg = document.getElementById('bc-chattLogg');
  knapp.classList.toggle('liten', !!(logg && logg.children && logg.children.length > 1));   // lämnar plats åt svaren
  if (q) knapp.innerHTML = BC_BLIXT + '<span><strong>' + bcEsc(q.fran) + ' → ' + bcEsc(q.till) + '</strong><small>Vad sparar jag på ' + bcFmt(q.mil, 0) + ' mil per år?</small></span>';
}

/** Bilarna i texten utom den man redan har, annars bil nummer 2 eller exempelbilen. */
function bcChattJamforMed(text, nu) {
  var bilar = bcHittaITexten(text).filter(function(h) {
    return !h.traffar.some(function(b) { return b.namn === nu.namn; });
  });
  var ref = bcSmygBil(nu);
  return bilar.length ? bilar.slice(0, 3) : ref ? [{ traffar: [ref], exakt: ref }] : [];
}

function bcRitaSparadRad() {
  var rad = document.getElementById('bc-sparadRad'), o = bcLasSparad();
  if (!o) { if (rad) rad.style.display = 'none'; return; }
  if (!rad) {
    var form = document.querySelector('.bc-form');
    if (!form || !form.parentNode) return;
    bcInjectTvaStyles();
    rad = document.createElement('div');
    rad.id = 'bc-sparadRad';
    rad.className = 'bc-sparad';
    rad.innerHTML = '<span id="bc-sparadText"></span><button type="button" id="bc-sparadVisa">Visa</button>' +
      '<button type="button" id="bc-sparadBort">Ta bort</button>';
    form.parentNode.insertBefore(rad, form);
    document.getElementById('bc-sparadVisa').addEventListener('click', bcOppnaSparad);
    document.getElementById('bc-sparadBort').addEventListener('click', bcGlomSparad);
  }
  rad.style.display = '';
  document.getElementById('bc-sparadText').textContent = 'Sparad: ' + o.bil.namn +
    (o.dest ? ' till ' + o.dest.split(',')[0] : '') + ', ' + bcFmt(o.kostnad, 0) + ' kr. ' + bcMinuterKvar(o) + ' min kvar.';
}

// ── Chatten ──────────────────────────────────────────────────────
// Allt som är en uträkning görs HÄR, med samma funktioner som rutorna ovan: bilar, sparande,
// jämförelse, priser och milersättning. Språkmodellen i CarAdvice får bara de öppna frågorna,
// tillsammans med den färdiga beräkningen, så att den aldrig behöver räkna själv.
var BC_CHATT_API = 'https://caradvice.onrender.com/api/chat';
var bcChattLogg = [];        // [{ role, content }] till språkmodellen

/** Bilen i kalkylatorn, också innan priset har hunnit hämtas. */
function bcChattNu() {
  var nu = bcNuvarandeBil();
  if (nu) return nu;
  var brand = (document.getElementById('bc-brand') || {}).value, model = (document.getElementById('bc-model') || {}).value;
  return brand && model && BC_CAR_DB[brand] && BC_CAR_DB[brand][model] ? bcSomBil(brand, model) : null;
}

/** Den troligaste av flera motorer: exempelbilen om den är med, annars den med kortast namn. */
function bcTroligBil(h) {
  return h.exakt || h.traffar.filter(function(b) {
    return Object.keys(BC_CMP_REF).some(function(k) { return BC_CMP_REF[k][0] === b.brand && BC_CMP_REF[k][1] === b.model; });
  })[0] || h.traffar.slice().sort(function(a, b) { return a.namn.length - b.namn.length; })[0];
}

/** Tar med bilar som är skrivna i fälten men inte valda i listan, så att chatten känner till dem. */
function bcChattLasFalt() {
  function v(id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }
  if (!bcChattNu() && v('bc-vsokInput')) {
    var h = bcHittaITexten(v('bc-vsokInput'))[0];
    if (h && !h.baraMarke) bcValjBil(bcTroligBil(h));
  }
  var tva = v('bc-tvaInput');
  if (tva.length > 1 && (!bcBil2 || bcBil2.namn !== tva)) {
    var b = bcSokBilar(tva, 1)[0];
    if (b) bcValjBil2(b);
  }
}

/** Läser fälten och ser till att bilen har ett pris att räkna med. */
function bcChattForbered() {
  bcChattLasFalt();
  var bil = bcChattNu();
  if (!bil || bcNuvarandeBil()) return Promise.resolve();
  return bcHamtaPriser().then(function(p) {
    var pris = document.getElementById('bc-price'), cons = document.getElementById('bc-cons');
    if (bcNuvarandeBil()) return;                          // det riktiga priset hann före
    ++bcPrisNr;
    if (pris && !(parseFloat(pris.value) > 0)) pris.value = (bil.bransle === 'electric' ? p.publik : p[bil.bransle]).toFixed(2);
    if (cons && !(parseFloat(cons.value) > 0)) cons.value = String(bil.cons);
  });
}

/** Hälsningen när chatten vet något om bilarna. '' när inget är ifyllt. */
function bcChattVet() {
  var nu = bcChattNu(), tva = bcBil2 && !bcSammaBil(bcBil2, nu) ? '<strong>' + bcEsc(bcBil2.namn) + '</strong>' : '';
  if (!nu) return tva ? 'Du jämför med ' + tva + '. Vilken bil kör du i dag?' : '';
  var min = nu.brand ? 'Du kör <strong>' + bcEsc(nu.namn) + '</strong>' : 'Jag räknar på <strong>' + bcEsc(nu.namn.toLowerCase()) + '</strong>';
  return tva ? min + ' och jämför med ' + tva + '. Skriv <strong>jämför</strong> eller tryck på knappen här nedanför.'
    : min + '. Vilken bil vill du jämföra med? Skriv till exempel <strong>MG5</strong>.';
}

function bcChattKontext() {
  var nu = bcNuvarandeBil();
  if (!nu || !(bcLastMil > 0)) {
    var min = bcChattNu();
    return Promise.resolve('Besökaren är på bränslekostnadskalkylatorn och har inte räknat på någon resa än.' +
      (min ? ' Besökarens bil: ' + min.namn + ', ' + bcFmt(min.cons, 2) + ' ' + bcEnhet(min.bransle)[0] + '.' : '') +
      (bcBil2 ? ' Jämför med: ' + bcBil2.namn + ', ' + bcFmt(bcBil2.cons, 2) + ' ' + bcEnhet(bcBil2.bransle)[0] + '.' : ''));
  }
  return bcJamforBilar().then(function(j) {
    return 'Färdig beräkning från bränslekostnadskalkylatorn. Använd talen som de står och räkna inte om dem. Svara kort, utan tabell.\n' +
      'Resa: ' + bcFmt(bcLastMil, 1) + ' mil.\n' + j.lista.map(function(l) {
        var e = bcEnhet(l.bil.bransle);
        return l.rader.map(function(r) {
          return l.bil.namn + (r.hur ? ' (' + r.hur + ')' : '') + ': ' + bcFmt(l.bil.cons, 2) + ' ' + e[0] + ', ' +
            bcFmt(r.kr, 2) + ' ' + e[1] + ', ' + bcFmt(r.cost, 0) + ' kr';
        }).join('\n');
      }).join('\n') + '\n' + j.text.join(' ');
  });
}

function bcFragaAi(text) {
  bcChattLogg.push({ role: 'user', content: text });
  return bcChattKontext().then(function(kontext) {
    var h = { 'Content-Type': 'application/json' }, token = null;
    try { token = localStorage.getItem('ca_token'); } catch (e) {}
    if (token) h.Authorization = 'Bearer ' + token;
    return fetch(BC_CHATT_API, { method: 'POST', headers: h,
      body: JSON.stringify({ messages: bcChattLogg.slice(-6), context: kontext }) });
  }).then(function(r) {
    return r.json().then(function(d) {
      if (r.ok && d.reply) {
        bcChattLogg.push({ role: 'assistant', content: d.reply });
        return { text: d.reply, ai: true };
      }
      bcChattLogg.pop();
      return { text: d.rateLimited && d.error ? d.error : 'Jag kan inte svara på det just nu. Försök igen om en stund.' };
    });
  }).catch(function() {
    bcChattLogg.pop();
    return { text: 'Jag når inte AI-tjänsten just nu. Att jämföra och spara bilar fungerar ändå.' };
  });
}

/** Sätter bil 1 i formuläret. Finns en resa framme räknas den om med den nya bilen. */
function bcChattBil1(bil) {
  bcValjBil(bil);
  if (!(bcLastMil > 0)) return Promise.resolve();
  return bcHamtaPriser().then(function(p) {
    var el = document.getElementById('bc-price');
    ++bcPrisNr;
    if (el) el.value = (bil.bransle === 'electric' ? p.publik : p[bil.bransle]).toFixed(2);
    bcRefreshCalc();
  });
}

function bcChattJamforelse() {
  return bcJamforBilar().then(function(j) {
    if (!j) {
      // Ingen resa uträknad: är båda bilarna kända räcker körsträckan per år.
      var nu = bcChattNu();
      if (!nu) return { text: (bcBil2 ? 'Bil nummer 2 är ' + bcBil2.namn + '. ' : '') + 'Vilken bil kör du i dag? Skriv märke och modell.' };
      if (!bcBil2 || bcSammaBil(bcBil2, nu)) return { text: 'Du kör ' + nu.namn + '. Vilken bil vill du jämföra med? Skriv märke och modell.' };
      return bcChattForbered().then(function() {
        return bcChattSammaResa([{ traffar: [bcBil2], exakt: bcBil2 }], { mil: bcLasArMil() });
      });
    }
    if (j.lista.length < 2) return { text: 'Vilken bil vill du jämföra ' + j.lista[0].bil.namn + ' med? Skriv märke och modell.' };
    var bas = j.lista[0];
    return { kort: bcChattKort(bcFmt(j.mil, bcArslage ? 0 : 1) + (bcArslage ? ' mil per år' : ' mil'), j.mil, bcArslage, j.lista), text: (bcArslage ? 'Året på ' : 'Resan på ') + bcFmt(j.mil, 1) + ' mil kostar ' + bcFmt(j.basKostnad, 0) + ' kr med ' + bas.bil.namn + '. ' + j.text.join(' ') };
  });
}

/** Tar bilarna i tur och ordning. En bil med flera motorer blir en fråga med knappar. */
function bcChattBilar(kvar) {
  if (!kvar.length) return bcChattJamforelse();
  var h = kvar[0], rest = kvar.slice(1);
  function valj(bil) {
    if (h.roll === 1) return bcChattBil1(bil).then(function() { return bcChattBilar(rest); });
    bcValjBil2(bil);
    return bcChattBilar(rest);
  }
  if (h.exakt) return valj(h.exakt);
  if (h.baraMarke) return Promise.resolve({ text: 'Vilken modell av ' + h.traffar[0].brand + '? Skriv till exempel ' + h.traffar[0].namn + '.' });
  var lista = h.traffar.slice().sort(function(a, b) { return bcJamforNamn(a.namn, b.namn); });
  return Promise.resolve({ text: 'Vilken variant? Motorn avgör förbrukningen.' +
    (lista.length > 8 ? ' Här är de första åtta. Skriv motorn också om din saknas.' : ''), bilar: lista.slice(0, 8), valj: valj });
}

/**
 * "Samma resa men med en MG5 eller en Tesla Model 3": hela uträkningen direkt, utan motfråga.
 * Två varianter räknas båda. Finns det fler tas den närmaste, och resten blir knappar.
 */
/**
 * "Tänk om bensinen går upp till 30:-" eller "om dieseln blir 5 kr dyrare". Ger det nya priset per
 * liter, annars null. Tal som är något annat (mil, hk, kr/kWh, årtal) räknas inte.
 * @returns {{ kr: number, ord: string }|null} ord är texten priset stod i
 */
function bcTolkaLiterpris(text, idag) {
  var t = String(text).toLowerCase();
  if (!/bensin|diesel|soppa|drivmedel|literpris|\blitern?\b/.test(t)) return null;
  var tal = '(\\d{1,3}(?:[.,]\\d{1,2})?)(?![\\d.,]*\\s*(?:mil|km|hk|kwh|%|år|min|liter|l\\b)|\\d)';
  var valuta = '\\s*(?:kr\\b|kronor|spänn|:-|sek)(?!\\s*(?:/|per )\\s*(?:kwh|mil|km|mån|år))';
  function hitta(re) { var m = t.match(new RegExp(re)); return m ? { kr: parseFloat(m[1].replace(',', '.')), ord: m[0] } : null; }
  var ner = /sänk|sjunk|billigare|\bner\b/.test(t);
  var skillnad = hitta('(?:\\bmed|\\+)\\s*' + tal + valuta) || hitta(tal + valuta + '(?: per liter| litern)?\\s*(?:dyrare|billigare|mer\\b|högre|lägre)');
  var nytt = hitta('(?:till|blir|blev|kostar|kostade|kosta|är|på|vid|pris\\w*)\\s+(?:typ |kanske |ca |cirka |ungefär )?' + tal + '(?:' + valuta + '|(?=\\s*(?:$|[.,!?]|och\\b|per |jämför|med\\b|mot\\b|litern)))') || hitta(tal + valuta);
  var andras = /ök|höj|stig|\bupp\b|dyrare|högre|\bmer\b|\+/.test(t) || ner || /lägre/.test(t);
  var svar = skillnad && andras && !/\btill\s+\d/.test(t) ? { kr: idag + (ner || /lägre/.test(t) ? -1 : 1) * skillnad.kr, ord: skillnad.ord } : nytt;
  return svar && svar.kr >= 5 && svar.kr <= 100 ? svar : null;
}

/**
 * Uträkningen i chatten som kort: besparingen först, sedan bilarna med stapel och hela räkningen.
 * lista är som i bcJamforBilar, med bilen man jämför mot först. noter är färdiga meningar.
 */
function bcChattKort(rubrik, mil, ar, lista, noter) {
  var bas = lista[0], basKr = Math.round(bas.rader[0].cost), tid = ar ? 'om året' : 'på resan';
  var dyrast = Math.max.apply(null, lista.map(function(l) { return Math.max.apply(null, l.rader.map(function(r) { return r.cost; })); }));
  function spar(l) {
    var d = basKr - Math.round(l.rader[0].cost), namn = bcEsc(l.bil.namn), hur = l.rader[0].hur;
    var andra = l.rader.slice(1).map(function(r) {
      var e = basKr - Math.round(r.cost);
      return 'Med ' + r.hur + ': ' + (e > 0 ? bcFmt(e, 0) + ' kr billigare' : e < 0 ? bcFmt(-e, 0) + ' kr dyrare' : 'lika mycket') + '.';
    }).join(' ');
    return '<div class="bc-kort-spar' + (d > 0 ? '' : ' nej') + '"><span>' + (d > 0 ? 'Du sparar med ' + namn : d < 0 ? namn + ' är dyrare' : namn + ' kostar lika mycket') + '</span>' +
      (d ? '<b' + (d > 0 ? ' class="bc-vinst"' : '') + '>' + bcFmt(Math.abs(d), 0) + ' kr</b> ' + tid : '') +
      (hur ? '<small>Räknat med ' + hur + '. ' + andra + '</small>' : '') + '</div>';
  }
  return (rubrik ? '<p class="bc-kort-rubrik">' + bcEsc(rubrik) + '</p>' : '') + lista.slice(1).map(spar).join('') +
    lista.map(function(l, i) {
      var el = l.bil.bransle === 'electric', e = bcEnhet(l.bil.bransle), mangd = mil * l.bil.cons;
      return '<div class="bc-kort-bil' + (el ? ' el' : '') + (i ? '' : ' din') + '"><div class="bc-kort-namn">' + (el ? BC_BLIXT : BC_PUMP) + '<strong>' + bcEsc(l.bil.namn) + '</strong></div>' +
        '<small>' + bcFmt(mil, ar ? 0 : 1) + ' mil × ' + bcFmt(l.bil.cons, 2) + ' ' + e[0] + ' = ' + bcFmt(mangd, 1) + (el ? ' kWh' : ' liter') + '</small>' +
        l.rader.map(function(r) {
          return '<div class="bc-kort-rad"><span>' + (r.hur ? r.hur.charAt(0).toUpperCase() + r.hur.slice(1) : 'Kostnad') +
            '<small>' + bcFmt(mangd, 1) + ' × ' + bcFmt(r.kr, 2) + ' ' + e[1] + '</small></span><b>' + bcFmt(r.cost, 0) + ' kr</b>' +
            '<div class="bc-stapel" aria-hidden="true"><i style="--w:' + (r.cost / dyrast).toFixed(3) + '"></i></div></div>';
        }).join('') + '</div>';
    }).join('') + (noter && noter.length ? '<p class="bc-kort-not">' + noter.map(bcEsc).join('<br>') + '</p>' : '');
}

/** Samma resa med ett påhittat literpris, mot bilarna i texten eller en MG5. Inget i kalkylatorn ändras. */
function bcChattLiterpris(text, arMil) {
  var nu = bcNuvarandeBil();
  if (!bcTolkaLiterpris(text, 20)) return null;
  if (!nu) return Promise.resolve({ text: 'Vilken bil kör du i dag? Skriv märke och modell, så visar jag vad den kostar med det priset.' });
  if (!arMil && !(bcLastMil > 0)) arMil = bcLasArMil();      // ingen resa uträknad: räkna på året
  var bransle = nu.bransle !== 'electric' ? nu.bransle : /diesel/i.test(text) ? 'diesel' : 'petrol';
  return bcHamtaPriser().then(function(p) {
    var idag = nu.bransle === bransle ? nu.pris : p[bransle], ny = bcTolkaLiterpris(text, idag);
    if (!ny) return { text: 'Skriv ett pris mellan 5 och 100 kr per liter, till exempel **bensin 30 kr**.' };
    return bcChattSammaResa(bcChattJamforMed(String(text).toLowerCase().replace(ny.ord, ' '), nu),
      { bransle: bransle, kr: ny.kr, idag: idag, mil: arMil });
  });
}

/** @param sim { bransle, kr, idag, mil } räknar med ett påhittat literpris och/eller en körsträcka per år, och rör inte kalkylatorn */
function bcChattSammaResa(traffar, sim) {
  var bilar = [], andra = [];
  traffar.forEach(function(h) {
    var lista = h.traffar.slice().sort(function(a, b) { return a.namn.length - b.namn.length || bcJamforNamn(a.namn, b.namn); });
    var tar = h.exakt ? [h.exakt] : lista.slice(0, lista.length === 2 ? 2 : 1);
    bilar = bilar.concat(tar);
    andra = andra.concat(lista.filter(function(b) { return tar.indexOf(b) === -1; }).slice(0, 5));
  });
  var nu = bcNuvarandeBil(), ar = (sim && sim.mil) || (bcArslage ? bcLastMil : 0), mil = ar || bcLastMil;
  if (!bilar.length) return Promise.resolve({ text: 'Skriv också vilken bil du vill jämföra med.' });
  if (sim && !sim.kr) sim.bransle = '';
  if (sim) { if (nu.bransle === sim.bransle) nu.pris = sim.kr; }
  else bcValjBil2(bilar[0], bilar.slice(1));
  return bcHamtaPriser().then(function(priser) {
    if (sim && sim.kr) priser[sim.bransle] = sim.kr;
    function steg(bil) {
      var el = bil.bransle === 'electric', mangd = mil * bil.cons, rader = bcBilKostnader(bil, mil, priser, nu);
      return { rader: rader, text: '**' + bil.namn + '**\n' +
        bcFmt(mil, ar ? 0 : 1) + ' mil × ' + bcFmt(bil.cons, 2) + ' ' + bcEnhet(bil.bransle)[0] + ' = ' + bcFmt(mangd, 1) + (el ? ' kWh' : ' liter') + '\n' +
        rader.map(function(r) {
          return (r.hur ? r.hur.charAt(0).toUpperCase() + r.hur.slice(1) + ': ' : '') + bcFmt(mangd, 1) + ' × ' +
            bcFmt(r.kr, 2) + ' ' + bcEnhet(bil.bransle)[1] + ' = **' + bcFmt(r.cost, 0) + ' kr**';
        }).join('\n') };
    }
    var bas = steg(nu), basKostnad = bas.rader[0].cost, fossil = nu.bransle !== 'electric', noter = [];
    var rubrik = bcFmt(mil, ar ? 0 : 1) + (ar ? ' mil per år' : ' mil');
    var elbil = fossil && bilar.filter(function(b) { return b.bransle === 'electric'; })[0], inledning = ar ? ['**' + bcFmt(mil, 0) + ' mil om året.**'] : [];
    if (sim && sim.kr) {
      var namn = sim.bransle === 'diesel' ? 'dieseln' : 'bensinen', mer = Math.round(basKostnad) - Math.round(mil * nu.cons * sim.idag);
      inledning = [(ar ? inledning[0] + ' ' : '') + '**Tänk om ' + namn + ' kostar ' + bcFmt(sim.kr, 2) + ' kr litern.** I dag är det ' + bcFmt(sim.idag, 2) + ' kr.'];
      if (fossil && mer) bas.text += '\n' + bcFmt(Math.abs(mer), 0) + ' kr ' + (mer > 0 ? 'mer' : 'mindre') + ' än i dag.';
      rubrik += ', ' + (sim.bransle === 'diesel' ? 'diesel' : 'bensin') + ' för ' + bcFmt(sim.kr, 2) + ' kr litern';
      noter.push('I dag kostar ' + namn + ' ' + bcFmt(sim.idag, 2) + ' kr.' + (fossil && mer ? ' ' + nu.namn + ' blir då ' + bcFmt(Math.abs(mer), 0) + ' kr ' + (mer > 0 ? 'dyrare' : 'billigare') + (ar ? ' om året.' : ' på resan.') : ''));
      if (fossil) bilar.forEach(function(b) {
        if (b.bransle === 'electric') { var br = bcBilKostnader(b, mil, priser, nu)[0]; noter.push(b.namn + ' med ' + br.hur + ' är billigare så fort ' + namn + ' kostar över ' + bcFmt(b.cons * br.kr / nu.cons, 2) + ' kr.'); }
      });
    }
    return { kort: bcChattKort(rubrik, mil, ar, [nu].concat(bilar).map(function(b) { return { bil: b, rader: steg(b).rader }; }), noter), prisknappar: elbil ? { bransle: nu.bransle, ar: ar, kr: (sim && sim.kr ? [20, 25, 30, 40] : [30]).filter(function(k) { return Math.abs(k - nu.pris) > 0.005; }),
      bilar: bilar.map(function(b) { return b.namn; }) } : null,
      text: inledning.concat([bas.text]).concat(bilar.map(function(b) {
      var u = steg(b);
      var spar = bcSpartext(nu, basKostnad, b, u.rader);
      if (ar) spar = spar.replace(/hade resan kostat/g, 'hade året kostat').replace(/(sparat [\d\s\u00a0]+ kr)/g, '$1 om året');
      return u.text + '\n' + spar + (sim && sim.kr && fossil && b.bransle === 'electric'
        ? '\nMed ' + u.rader[0].hur + ' är den billigare så fort ' + namn + ' kostar över ' + bcFmt(b.cons * u.rader[0].kr / nu.cons, 2) + ' kr.' : '');
    })).join('\n\n'), tipsa: nu.bransle !== 'electric' && bilar.some(function(b) { return b.bransle === 'electric'; }), bilar: andra, valj: function(bil) { return bcChattSammaResa([{ traffar: [bil], exakt: bil }], sim); } };
  });
}

// ETS2, EU:s utsläppshandel för drivmedel, börjar 2028. Samma tal och källa som i elbilsappen
// (ETS2_KR_PER_LITER i ev-app.js), så att de två apparna inte säger olika saker.
var BC_ETS2_KR = 1.11;
var BC_ETS2_KALLA = 'https://www.naturvardsverket.se/om-oss/aktuellt/nyheter-och-pressmeddelanden/2026/maj/utslappen-fran-svenska-branslebolagen-i-nya-utslappshandelssystemet-20-miljoner-ton/';
var BC_ELBILSAPPEN = '<a href="https://elitrobban.se/elbilsladdning/#byta-till-elbil">Fler tips om elbilsbidrag med mera i elbilsappen</a>';
// Elbilspremien, kontrollerad hos Naturvårdsverket 2026-12-25. Samma belopp som ELBILSPREMIE i ev-app.js.
var BC_PREMIE_KALLA = 'https://www.naturvardsverket.se/bidrag/elbilspremien';
var bcTipsVisat = false;

/** Vem som kan få elbilspremien, hur mycket och var man söker. */
function bcPremieText() {
  return '<strong>Elbilspremien: upp till ' + bcFmt(1300 * 36 + 18000, 0) + ' kr.</strong> För hushåll på landsbygden med inkomst under 80 % av medelinkomsten: 1 300 kr i månaden i 36 månader. ' +
    'Är inkomsten under 50 % får man 18 000 kr extra. Elbilen får vara ny eller begagnad och kosta 64 800 till 450 000 kr. Sök innan du köper, så vet du om du får den.<br>' +
    '<a href="' + BC_PREMIE_KALLA + '" target="_blank" rel="noopener">Testa om du kan söka hos Naturvårdsverket</a>';
}

/** ETS2 och elbilspremien sist i årsrutan, för den som kör på bensin eller diesel. */
function bcRitaBidrag() {
  var box = document.getElementById('bc-bidrag'), nu = bcNuvarandeBil();
  if (!box) return;
  box.hidden = !nu || nu.bransle === 'electric';
  box.innerHTML = box.hidden ? '' : '<p><strong>' + (nu.bransle === 'diesel' ? 'Dieseln' : 'Bensinen') + ' kan bli dyrare 2028.</strong> Då börjar EU:s utsläppshandel ETS2, som kan höja priset med drygt 1 kr per liter. För dig blir det ungefär ' +
    bcFmt(bcLasArMil() * nu.cons * BC_ETS2_KR, 0) + ' kr mer om året. Marknaden avgör, så det kan bli både mer och mindre.<br><a href="' + BC_ETS2_KALLA + '" target="_blank" rel="noopener">Om ETS2 hos Naturvårdsverket</a></p>' +
    '<p>' + bcPremieText() + '</p>';
}

/** Tipset under en uträkning: vad ETS2 kan göra med just den här resan, och vägen till elbilsappen. */
function bcElbilstips() {
  var nu = bcNuvarandeBil(), kr = nu && nu.bransle !== 'electric' && bcLastMil > 0 ? bcLastMil * nu.cons * BC_ETS2_KR : 0;
  return '<strong>Bensin och diesel kan bli dyrare.</strong> När EU:s utsläppshandel ETS2 börjar 2028 kan priset stiga med drygt 1 kr per liter.' +
    (kr >= 1 ? (bcArslage ? ' Året' : ' Den här resan') + ' skulle då kosta ungefär ' + bcFmt(kr, 0) + ' kr mer.' : '') + ' Marknaden avgör, så det kan bli både mer och mindre.<br>' +
    '<a href="' + BC_ETS2_KALLA + '" target="_blank" rel="noopener">Om ETS2 hos Naturvårdsverket</a><br>' + bcPremieText() + '<br>' + BC_ELBILSAPPEN;
}

/** Svaret på ett meddelande: { text, bilar?, valj?, ai? }. */
function bcChattSvar(text) {
  var t = String(text).toLowerCase();
  var perAr = bcChattAr(text);
  if (perAr) return perAr;
  var literpris = bcChattLiterpris(text);
  if (literpris) return literpris;
  // Att spara beräkningen, inte att spara pengar.
  if (/\bspara\b/.test(t) && (/^\s*spara\b(?! pengar)/.test(t) || /spara (den|det|min|resan|uträkning|beräkning)/.test(t))) {
    var o = bcSparaBerakning();
    return Promise.resolve({ text: o
      ? 'Sparat i 10 minuter: ' + o.bil.namn + ', ' + bcFmt(o.mil, 1) + ' mil, ' + bcFmt(o.kostnad, 0) + ' kr. Vilken bil vill du jämföra med?'
      : 'Det finns ingen beräkning att spara än. Räkna ut en resa först.' });
  }
  if (/\bsparade?\b/.test(t) && /visa|öppna|hämta|sparade (resa|beräkning|bil)/.test(t)) {
    if (!bcOppnaSparad()) return Promise.resolve({ text: 'Ingen beräkning är sparad. En sparad beräkning ligger kvar i 10 minuter.' });
    return bcChattJamforelse();
  }
  if (/skatteverket|milersättning/.test(t)) {
    var ers = bcLastMil * BC_MILERSATTNING;
    return Promise.resolve({ text: 'Skatteverkets skattefria milersättning för egen bil är ' + BC_MILERSATTNING + ' kr per mil, samma för elbil som för bensin och diesel.' +
      (bcLastMil > 0 ? ' För din resa på ' + bcFmt(bcLastMil, 1) + ' mil blir det ' + bcFmt(ers, 0) + ' kr, mot ' + bcFmt(bcLastCost, 0) + ' kr i drivmedel.' : '') });
  }
  if (/bidrag|elbilspremie|elbilsstöd/.test(t)) return Promise.resolve({ html: bcPremieText() + '<br>' + BC_ELBILSAPPEN, tips: true });
  if (/\bets ?-?2\b|utsläppshandel|elbilstips|elbilsappen/.test(t)) return Promise.resolve({ html: bcElbilstips(), tips: true });
  var bilar = bcHittaITexten(text);
  var jamfor = /jämför|hade haft|i ?stället|\bmot\b|\bmed\b|bil (2|två|nummer)|skulle|\bbyt|\bspara/.test(t);
  var agare = /\b(jag|vi) (har|kör|äger)\b|\bmin (nuvarande )?bil\b/.test(t);
  // En öppen fråga om en bil ("är Kamiq pålitlig?") är ingen jämförelse.
  var oppen = /\?/.test(t) && !jamfor && !agare && !/kosta|billig|dyr/.test(t);
  if (bilar.length && !oppen) {
    var nuBil = bcNuvarandeBil(), harBil = !!nuBil;
    // Står resan redan framme är bilen i kalkylatorn bil 1, och de som nämns är alternativen.
    // Nämns bilen man står på ("jämför min Kamiq med...") behöver den inte frågas om igen.
    if (harBil && bcLastMil > 0) {
      var nya = bilar.filter(function(h) { return !h.traffar.some(function(b) { return b.namn === nuBil.namn; }); });
      var bytEgen = agare && !/hade haft|samma resa/.test(t) && nya.length === bilar.length;
      if (!nya.length) return bcChattJamforelse();
      if (!bytEgen && !nya.some(function(h) { return h.baraMarke; })) return bcChattSammaResa(nya.slice(0, 4));
    }
    var kedja = bilar.slice(0, 2);
    if (kedja.length === 2) { kedja[0].roll = 1; kedja[1].roll = 2; }
    else kedja[0].roll = (agare && !/hade haft/.test(t)) || (!harBil && !jamfor) ? 1 : 2;
    return bcChattBilar(kedja);
  }
  if (!bilar.length && /elbil/.test(t) && /spara|sparat|hade|billig|jämför/.test(t)) {
    if (bcBil2 && bcBil2.bransle === 'electric') return bcChattJamforelse();
    return Promise.resolve({ text: 'Vilken elbil? Välj en här eller skriv märke och modell, så räknar jag på den bilens förbrukning.',
      bilar: ['Tesla Model 3', 'MG5 Long Range', 'Volvo EX30'].map(function(n) { return bcSokBilar(n, 1)[0]; }).filter(Boolean),
      valj: function(bil) { bcValjBil2(bil); return bcChattJamforelse(); } });
  }
  if (/jämför/.test(t)) return bcChattJamforelse();
  // "Vad sparar jag?" när båda bilarna redan är ifyllda.
  if (!bilar.length && bcBil2 && bcChattNu() && /(vad|hur mycket) (sparar|tjänar|skiljer)|vilken (bil )?(är|blir) billig/.test(t)) return bcChattJamforelse();
  if (/pris|kostar/.test(t) && /\bel\b|elpris|ladd|kwh|bensin|diesel/.test(t)) {
    return bcHamtaPriser().then(function(p) {
      return { text: 'Jag räknar med bensin ' + bcFmt(p.petrol, 2) + ' kr/l, diesel ' + bcFmt(p.diesel, 2) + ' kr/l, publik laddare ' +
        bcFmt(p.publik, 2) + ' kr/kWh och hemmaladdning ' + bcFmt(p.hem, 2) + ' kr/kWh.' };
    });
  }
  return bcFragaAi(String(text));
}

// ── Chatten smyger fram när resultatet rullar in (2026-12-22) ────
// Före beräkningen är chatten en rund blixt i hörnet. När resultatet syns glider den fram, tänds
// och berättar vad resan hade kostat med en annan bil. Stängs bubblan kommer den inte igen.
var BC_BLIXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 1.5 4 13.6h6.2L8.9 22.5 20 9.6h-7z"/></svg>';
// Pumpen (2026-12-26): egen figur, halvt bensinpump och halvt laddstolpe. Skärmen är ansiktet, och i
// stället för munstycke vinkar den med en laddkontakt. Står i knappen, i rubriken och vid svaren.
var BC_PUMPIS = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 66" aria-hidden="true"><defs>' +
  '<linearGradient id="bcPuKropp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3a8"/><stop offset=".4" stop-color="#fcd116"/><stop offset="1" stop-color="#e07f06"/></linearGradient>' +
  '<linearGradient id="bcPuFot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b5bd0"/><stop offset="1" stop-color="#2a1d66"/></linearGradient>' +
  '<linearGradient id="bcPuSkarm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2169"/><stop offset="1" stop-color="#0d0827"/></linearGradient></defs>' +
  '<g class="bc-pump-arm"><path d="M41 44c9 2 12-4 9.5-11" fill="none" stroke="#1a1244" stroke-width="4.5" stroke-linecap="round"/><path d="M41 44c9 2 12-4 9.5-11" fill="none" stroke="#8f7ff0" stroke-width="2.5" stroke-linecap="round"/>' +
  '<g transform="rotate(-14 50 27)"><path d="M47 17v5M53 17v5" stroke="#e8edf7" stroke-width="2.2" stroke-linecap="round"/><path d="M44 21.5h12v5a6 6 0 0 1-12 0z" fill="#34d399" stroke="#08684a" stroke-width="1"/></g></g>' +
  '<path d="M12 40c-6 1-8 5-6 9" fill="none" stroke="#1a1244" stroke-width="4.5" stroke-linecap="round"/><path d="M12 40c-6 1-8 5-6 9" fill="none" stroke="#f3a712" stroke-width="2.5" stroke-linecap="round"/>' +
  '<rect x="9" y="55" width="35" height="8" rx="3.5" fill="url(#bcPuFot)"/><path d="M17 7q0-4 4-4h11q4 0 4 4v3H17z" fill="url(#bcPuFot)"/>' +
  '<rect x="11.5" y="8" width="30" height="49" rx="8" fill="url(#bcPuKropp)" stroke="#8a4b03" stroke-width="1"/><path d="M15.5 48V16q0-4.5 4.5-4.5h9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".75"/>' +
  '<rect x="15" y="14.5" width="23" height="19" rx="6" fill="url(#bcPuSkarm)" stroke="#fff6c9" stroke-width="1.2"/>' +
  '<ellipse class="bc-pump-oga" cx="21.5" cy="22" rx="2.2" ry="2.9" fill="#8ff5cf"/><ellipse class="bc-pump-oga" cx="31.5" cy="22" rx="2.2" ry="2.9" fill="#8ff5cf"/><path d="M22 27.5q4.5 3.6 9 0" fill="none" stroke="#8ff5cf" stroke-width="1.7" stroke-linecap="round"/>' +
  '<circle cx="26.5" cy="44.5" r="7" fill="#231653"/><path d="M28 38.8l-5.2 6.5h3.2l-1 5 5.3-6.7h-3.2z" fill="#fde047"/></svg>';
/** Macken i botten av samtalet: tak med ljus, två pumpar, en laddstolpe och kullar bakom. */
var BC_MACK = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 130"><path d="M0 92q60-34 130-14t120-8 170 6v54H0z" fill="#372470"/><path d="M0 112h420v18H0z" fill="#150d36"/>' +
  '<path d="M150 62h136l-14 50H164z" fill="#fde68a" opacity=".16"/><path d="M142 48h152v13H142z" fill="#5a45b8"/><path d="M142 59h152v3H142z" fill="#fde047"/><path d="M160 62h6v50h-6zm110 0h6v50h-6z" fill="#4a389c"/>' +
  '<path d="M192 82h16v30h-16zm34 0h16v30h-16z" fill="#e0940c"/><path d="M195 86h10v7h-10zm34 0h10v7h-10z" fill="#1a1244"/><path d="M336 74h12v38h-12z" fill="#2f9e7a"/><path d="M343 79l-4 7h3l-1 6 5-8h-3z" fill="#fde047"/>' +
  '<path d="M28 112V84h52v28z" fill="#291a5c"/><path d="M36 90h12v9H36zm22 0h12v9H58z" fill="#fcd34d" opacity=".8"/><path d="M10 121h34m30 0h34m30 0h34m30 0h34m30 0h34m30 0h34m30 0h34" stroke="#c9a94a" stroke-width="2"/></svg>') + '")';
var BC_PUMPBILD = 'url("data:image/svg+xml,' + encodeURIComponent(BC_PUMPIS) + '")';
var bcSmygStangd = false, bcSmygVakt = null, bcSmygTimer = null;

/** Bilen bubblan jämför med: bil nummer 2, annars exempelbilen med annat drivmedel. */
function bcSmygBil(nu) {
  if (bcBil2 && !bcSammaBil(bcBil2, nu)) return bcBil2;
  return bcExempelbil(nu);
}

/** Exempelbilen: en elbil för den som kör fossilt, annars bensinbilen. */
function bcExempelbil(nu) {
  var ref = BC_CMP_REF[nu && nu.bransle === 'electric' ? 'petrol' : 'electric'];
  return BC_CAR_DB[ref[0]] && BC_CAR_DB[ref[0]][ref[1]] ? bcSomBil(ref[0], ref[1]) : null;
}

/** { bil, spar } i hela kronor. spar är negativt när den andra bilen hade blivit dyrare. */
function bcSmygInnehall() {
  var nu = bcNuvarandeBil(), bil = nu && bcSmygBil(nu), mil = bcLastMil;
  if (!bil || !(mil > 0)) return Promise.resolve(null);
  return bcHamtaPriser().then(function(p) {
    var r = bcBilKostnader(bil, mil, p, nu)[0];
    return { bil: bil, hur: r.hur, spar: Math.round(mil * nu.cons * nu.pris) - Math.round(r.cost) };
  });
}

function bcDoljSmyg() {
  clearTimeout(bcSmygTimer);
  var b = document.getElementById('bc-smyg');
  if (b) b.hidden = true;
}

/** Bubblan intill knappen. Både hälsningen och resultatet använder samma. */
function bcSmygBubbla(text) {
  var b = document.getElementById('bc-smyg');
  if (!b) {
    b = document.createElement('div');
    b.id = 'bc-smyg';
    b.className = 'bc-smyg';
    document.body.appendChild(b);
  }
  b.innerHTML = '<div class="bc-sken"></div><div class="bc-glod"></div><button type="button" class="bc-smyg-text" id="bc-smygText">' + text +
    '</button><button type="button" class="bc-smyg-bort" id="bc-smygBort" aria-label="Stäng">×</button>';
  b.hidden = true; void b.offsetWidth; b.hidden = false;
  return b;
}

/**
 * Pumpen hälsar när sidan har landat (2026-12-26), som chattarna i CarAdvice och elbilsappen. En gång
 * per sidvisning, aldrig ovanpå uppstartsskärmen, en öppen chatt eller ett redan uträknat resultat.
 */
function bcHalsa() {
  var knapp = document.getElementById('bc-chattKnapp'), b = document.getElementById('bc-smyg');
  if (!knapp || knapp.hidden || (b && !b.hidden) || bcLastMil > 0) return;
  bcSmygBubbla('<b>Hej, du kan fråga mig!</b>');
  document.getElementById('bc-smygText').addEventListener('click', function() {
    bcOppnaChatt();
    document.getElementById('bc-chattText').focus();
  });
  document.getElementById('bc-smygBort').addEventListener('click', bcDoljSmyg);
  clearTimeout(bcSmygTimer);
  bcSmygTimer = setTimeout(bcDoljSmyg, 9000);
}

function bcHalsaNarSidanSyns(forsok) {
  if (document.querySelector('.bcsp')) {
    if (forsok < 160) setTimeout(function() { bcHalsaNarSidanSyns(forsok + 1); }, 250);   // högst 40 s
    return;
  }
  setTimeout(bcHalsa, 1500);
}

function bcVisaSmyg() {
  var knapp = document.getElementById('bc-chattKnapp');
  if (!knapp || knapp.hidden) return;
  knapp.classList.remove('framme');
  void knapp.offsetWidth;                              // startar om animationen vid en ny beräkning
  knapp.classList.add('framme');
  if (bcSmygStangd) return;
  bcSmygInnehall().then(function(s) {
    if (!s) return;
    clearTimeout(bcSmygTimer);
    bcSmygTimer = setTimeout(function() {
      if (knapp.hidden) return;
      bcSmygBubbla((s.spar > 0 ? '<b>Hörru du!</b>Du skulle spara <span class="bc-vinst">' + bcFmt(s.spar, 0) + ' kr</span> med en ' +
            (s.bil.bransle === 'electric' ? 'elbil' : bcEsc(s.bil.namn)) + ' i stället' + (bcArslage ? ', varje år.' : '.') +
            (s.bil.bransle === 'electric' ? '<small>Räknat på ' + bcEsc(s.bil.namn) + ' med ' + s.hur + '.</small>' : '')
          : s.spar < 0 ? 'Du sparade <span class="bc-vinst">' + bcFmt(-s.spar, 0) + ' kr</span>' + (bcArslage ? ' om året' : '') + ' mot en ' + bcEsc(s.bil.namn) + '.'
          : (bcArslage ? 'Året' : 'Resan') + ' kostar lika mycket med en ' + bcEsc(s.bil.namn) + '.') +
        '<u>Visa uträkningen</u>');
      document.getElementById('bc-smygText').addEventListener('click', function() {
        bcOppnaChatt();
        bcChattSkicka('Samma resa med en ' + s.bil.namn);
      });
      document.getElementById('bc-smygBort').addEventListener('click', function() { bcSmygStangd = true; bcDoljSmyg(); });
      bcSmygTimer = setTimeout(bcDoljSmyg, 15000);     // chatten finns kvar, bubblan ska inte ligga i vägen
    }, 1300);
  });
}

/** Väntar tills resultatet faktiskt syns. */
function bcSmygFram() {
  var res = document.getElementById('bc-results');
  if (!res || !document.getElementById('bc-chattKnapp')) return;
  bcDoljSmyg();
  if (bcSmygVakt) bcSmygVakt.disconnect();
  if (typeof IntersectionObserver !== 'function') { bcVisaSmyg(); return; }
  bcSmygVakt = new IntersectionObserver(function(p) {
    if (!p.some(function(x) { return x.isIntersecting; })) return;
    bcSmygVakt.disconnect();
    bcVisaSmyg();
  }, { rootMargin: '0px 0px -35% 0px' });
  bcSmygVakt.observe(res);
}

/** Gula gnistor från ett element. Bara transform och opacity, och de städar efter sig. */
function bcGnistor(el) {
  if (!el || !el.getBoundingClientRect || (window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches)) return;
  var r = el.getBoundingClientRect();
  for (var i = 0; i < 18; i++) {
    var g = document.createElement('i'), v = Math.PI * 2 * i / 18, d = 50 + Math.random() * 80;
    g.className = 'bc-gnista';
    g.style.left = (r.left + r.width / 2) + 'px';
    g.style.top = (r.top + r.height / 2) + 'px';
    g.style.setProperty('--x', Math.cos(v) * d + 'px');
    g.style.setProperty('--y', Math.sin(v) * d + 'px');
    document.body.appendChild(g);
    setTimeout(function(x) { return function() { x.remove(); }; }(g), 1050);
  }
}

function bcChattRad(html, jag) {
  var logg = document.getElementById('bc-chattLogg');
  if (!logg) return null;
  var d = document.createElement('div');
  d.className = 'bc-chatt-rad' + (jag ? ' jag' : '');
  d.innerHTML = html;
  logg.appendChild(d);
  logg.scrollTop = logg.scrollHeight;
  return d;
}

function bcChattVisa(svar) {
  if (svar.tips) { bcTipsVisat = true; bcChattRad(svar.html).classList.add('tips'); return; }
  // Texten escapas först; bara **fetstil**, punktlistor och radbrytning blir HTML.
  var html = svar.kort || bcEsc(svar.text).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(hade du sparat )([\d\s]+ kr)/g, '$1<span class="bc-vinst">$2</span>')
    .replace(/(\d) kr\b/g, '$1\u00a0kr').replace(/^\s*[-*] /gm, '• ').replace(/\n{2,}/g, '<br><br>').replace(/\n/g, '<br>');
  var rad = bcChattRad(html + (svar.ai ? '<small>AI-svar. Kontrollera viktiga uppgifter.</small>' : ''));
  if (rad && svar.kort) rad.classList.add('kort');
  var logg = document.getElementById('bc-chattLogg');
  // Ett långt svar ska läsas uppifrån, inte från slutet.
  function tillSvaret() { if (rad) logg.scrollTop = rad.offsetTop - logg.offsetTop - 14; }
  tillSvaret();
  if (rad && /bc-vinst/.test(html)) bcGnistor(rad.querySelector('.bc-vinst'));
  function tipsa() {
    if (!svar.tipsa || bcTipsVisat) return;
    bcTipsVisat = true;
    bcChattRad(bcElbilstips()).classList.add('tips');
    tillSvaret();
  }
  // Snabbknappar: samma resa med ett annat literpris.
  if (svar.prisknappar) {
    var gamla = document.getElementById('bc-prisknappar');
    if (gamla) gamla.remove();
    var pk = svar.prisknappar, priser = document.createElement('div');
    priser.id = 'bc-prisknappar';
    priser.className = 'bc-forslag bc-prisknappar';
    pk.kr.forEach(function(kr) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = '⛽ ' + (pk.kr.length === 1 ? 'Tänk om ' + (pk.bransle === 'diesel' ? 'dieseln' : 'bensinen') + ' kostar ' : '') + kr + ' kr';
      b.addEventListener('click', function() {
        bcChattSkicka('Tänk om ' + (pk.bransle === 'diesel' ? 'dieseln' : 'bensinen') + ' kostar ' + kr + ' kr, jämför med ' + pk.bilar.join(' och ') + (pk.ar ? ', ' + pk.ar + ' mil per år' : ''));
      });
      priser.appendChild(b);
    });
    logg.appendChild(priser);
    tillSvaret();
  }
  if (!svar.bilar || !svar.bilar.length) { tipsa(); return; }
  var box = document.createElement('div');
  box.className = 'bc-forslag';
  bcRitaForslag(box, svar.bilar, function(bil) {
    box.remove();
    bcChattRad(bcEsc(bil.namn), true);
    svar.valj(bil).then(bcChattVisa);
  });
  logg.appendChild(box);
  tipsa();
  tillSvaret();
}

var bcChattUpptagen = false;
function bcChattSkicka(text) {
  text = String(text || '').trim();
  if (!text || bcChattUpptagen) return;
  bcChattUpptagen = true;
  var start = document.getElementById('bc-startval');
  if (start) start.hidden = true;                          // snabbvalen lämnar plats åt svaren
  bcChattRad(bcEsc(text), true);
  var vantar = bcChattRad('<span class="bc-tankar" role="img" aria-label="Räknar"><i></i><i></i><i></i></span>');
  bcChattForbered().then(function() { return bcChattSvar(text); }).catch(function() { return { text: 'Något gick fel. Försök igen.' }; }).then(function(svar) {
    bcChattUpptagen = false;
    if (vantar) vantar.remove();
    bcChattVisa(svar);
    bcChattSagt = bcChattVet();
    bcRitaSnabb();
  });
}

var bcChattSagt = '';
function bcOppnaChatt() {
  bcDoljSmyg();
  document.getElementById('bc-chatt').hidden = false;
  document.getElementById('bc-chattKnapp').hidden = true;
  bcChattLasFalt();
  bcRitaSnabb();
  var vet = bcChattVet(), forsta = !document.getElementById('bc-chattLogg').firstChild;
  if (vet && vet !== bcChattSagt) bcChattRad(vet);         // säg till igen bara när bilarna har bytts
  bcChattSagt = vet;
  if (forsta && !vet)
    bcChattRad('Hej! Jag räknar ut vad det kostar att köra din bil och vad du sparar på en annan. Skriv till exempel <strong>Jag har en Skoda Kamiq, jämför med MG5</strong>, eller välj här nedanför.<small>Skriv <strong>spara</strong> för att spara beräkningen i 10 minuter.</small>');
}

/** Snabbvalen i en ny chatt: [ton, text, frågan som skickas, ikon]. Alla besvaras i webbläsaren, utan AI. */
var BC_STARTVAL = [
  ['251,146,60', 'Bensin för 30 kr?', 'Tänk om bensinen kostar 30 kr', 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z'],
  ['125,170,255', '1 500 mil per år', 'Jag kör 1500 mil per år', 'M4 17a8.5 8.5 0 1 1 16 0M12 14l4-5'],
  ['250,204,21', 'Dagens priser', 'Vad kostar bensin, diesel och el i dag?', 'M4 19h16M7 19v-6M12 19V6M17 19v-9'],
  ['74,222,168', 'Elbilsbidrag', 'Finns det något elbilsbidrag?', 'M13.5 3 6 13h5l-1 8 8-11h-5z']
];

/** Utan vald bil räknas årskörningen på samma exempelbilar som den gula raden, i stället för att be om en bil. */
function bcStartfraga(text) {
  var q = /mil per år/.test(text) && !bcChattNu() ? bcSnabbfraga() : null;
  return q ? 'Har ' + q.fran + ', byter till ' + q.till + ', kör 1500 mil per år' : text;
}

function bcInitChatt() {
  if (document.getElementById('bc-chattKnapp') || !document.querySelector('.bc-wrap')) return;
  bcInjectTvaStyles();
  bcInitLage();
  var knapp = document.createElement('button');
  knapp.type = 'button';
  knapp.id = 'bc-chattKnapp';
  knapp.className = 'bc-chatt-knapp';
  knapp.setAttribute('aria-label', 'Jämför bilar i chatten');
  knapp.innerHTML = '<div class="bc-sken"></div><div class="bc-glod"></div>' + BC_PUMPIS + '<span>Jämför bilar</span>';
  var ruta = document.createElement('div');
  ruta.id = 'bc-chatt';
  ruta.className = 'bc-chatt';
  ruta.hidden = true;
  ruta.setAttribute('role', 'dialog');
  ruta.setAttribute('aria-label', 'Chatt om resekostnad');
  ruta.innerHTML = '<div class="bc-sken"></div><div class="bc-glod"></div><div class="bc-chatt-inre"><div class="bc-chatt-topp"><i></i><span>Resekostnad<small>Räknar på bensin, diesel och el</small></span><button type="button" id="bc-chattStang" aria-label="Stäng chatten"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
    '<div class="bc-chatt-logg" id="bc-chattLogg" role="log" aria-live="polite"></div>' +
    '<div class="bc-startval" id="bc-startval">' + BC_STARTVAL.map(function(v) { return '<button type="button" style="--ton:' + v[0] + '" data-q="' + v[2] + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + v[3] + '"/></svg>' + v[1] + '</button>'; }).join('') + '</div>' +
    '<button type="button" class="bc-snabb" id="bc-snabb" hidden></button>' +
    '<form id="bc-chattForm"><input id="bc-chattText" type="text" maxlength="500" autocomplete="off" aria-label="Meddelande" placeholder="Jag har en Kamiq, jämför med…">' +
    '<button type="submit" aria-label="Skicka"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19.5V5M5.5 11.5L12 5l6.5 6.5"/></svg></button></form></div>';
  document.body.appendChild(knapp);
  document.body.appendChild(ruta);
  var falt = document.getElementById('bc-chattText');
  function stang() { ruta.hidden = true; knapp.hidden = false; knapp.focus(); }
  knapp.addEventListener('click', function() { bcOppnaChatt(); falt.focus(); });
  document.getElementById('bc-chattStang').addEventListener('click', stang);
  document.getElementById('bc-startval').addEventListener('click', function(e) { var b = e.target.closest('button'); if (b) bcChattSkicka(bcStartfraga(b.getAttribute('data-q'))); });
  document.getElementById('bc-snabb').addEventListener('click', function() { var q = bcSnabbfraga(); if (q) bcChattSkicka(q.text); });
  ruta.addEventListener('keydown', function(e) { if (e.key === 'Escape') stang(); });
  document.getElementById('bc-chattForm').addEventListener('submit', function(e) {
    e.preventDefault();
    if (bcChattUpptagen) return;
    bcChattSkicka(falt.value);
    falt.value = '';
  });
}

// ── Injicera demo-UI om det saknas i HTML-blocket ────────────────
function bcInjectDemoUI() {
  var wrap = document.querySelector('.bc-wrap');
  if (!wrap) return;

  // Demo-banner. Bygg alltid texten ur BC_DEMO_MAX (utan "av N"-total som kan bli
  // gammal) och skriv om en ev. hardkodad banner fran WordPress-HTML:en sa den inte
  // visar en foraldrad siffra — JS:et laddas fran Render, sa detta racker utan WP-paste.
  var bannerInner = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>Demoläge — <strong><span id="bc-demoCount">' + BC_DEMO_MAX + '</span> sökningar kvar</strong>. <a href="#" onclick="if(window.bcGuardOpenSubscribe){bcGuardOpenSubscribe();}else{window.open(\'https://caradvice.onrender.com/subscribe.html?from=bransle\',\'_blank\',\'width=480,height=650,resizable=yes\');}return false;" style="color:#92400e;font-weight:700">Logga in</a> för obegränsad tillgång.</span>';
  var existingBanner = document.getElementById('bc-demoBanner');
  if (existingBanner) {
    existingBanner.innerHTML = bannerInner; // korrigerar gammal "av 5"-text fran WP-HTML
  } else {
    var banner = document.createElement('div');
    banner.id = 'bc-demoBanner';
    banner.style.cssText = 'display:none;align-items:center;gap:10px;background:rgba(251,191,36,0.08);border:1.5px solid rgba(251,191,36,0.35);border-radius:12px;padding:12px 16px;margin-bottom:14px;font-size:0.84rem;color:#92400e;line-height:1.4;font-family:inherit';
    banner.innerHTML = bannerInner;
    wrap.insertBefore(banner, wrap.firstChild);
  }

  // Login-CTA (läggs in efter results-div). Skriv om ev. hardkodad WP-variant sa
  // onclick-URL:en (?from=bransle) och texten alltid ar den aktuella — self-healing
  // pa samma satt som bannern, sa ingen WordPress-paste kravs.
  var ctaInner = '<div style="font-size:1rem;font-weight:800;color:#fff">Vill du ha obegränsad tillgång?</div><p style="font-size:0.85rem;color:rgba(255,255,255,0.78);line-height:1.5;margin:0">Du kör i demoläge med <span id="bc-loginCtaCount">' + BC_DEMO_MAX + '</span> sökningar totalt. Logga in med ditt konto — samma inloggning som Bilrådgivningen och Elbilsladdning — för att använda kalkylatorn utan begränsning.</p><a href="#" onclick="if(window.bcGuardOpenSubscribe){bcGuardOpenSubscribe();}else{window.open(\'https://caradvice.onrender.com/subscribe.html?from=bransle\',\'_blank\',\'width=480,height=650,resizable=yes\');}return false;" style="display:inline-flex;align-items:center;gap:8px;padding:11px 20px;background:#fff;color:#1e2a3a;border-radius:10px;font-size:0.88rem;font-weight:700;text-decoration:none;align-self:flex-start">Logga in</a>';
  var existingCta = document.getElementById('bc-loginCta');
  if (existingCta) {
    existingCta.innerHTML = ctaInner;
  } else {
    var results = document.getElementById('bc-results');
    if (results) {
      var cta = document.createElement('div');
      cta.id = 'bc-loginCta';
      cta.style.cssText = 'display:none;flex-direction:column;gap:10px;margin-top:14px;background:linear-gradient(135deg,#1a3a5c,#2d1b69);border-radius:16px;padding:24px 22px;font-family:inherit';
      cta.innerHTML = ctaInner;
      results.parentNode.insertBefore(cta, results.nextSibling);
    }
  }
}

// ── Event wiring ──────────────────────────────────────
function bcWireEvents() {
  bcInitBrands();
  bcRenderFuelHint();
  bcLoadEvConsumption();
  bcLoadIceConsumption();
  bcInjectDemoUI();
  bcInitStartAutocomplete();
  bcInjectVektorSok();
  bcInitChatt();
  setTimeout(function() { bcHalsaNarSidanSyns(0); }, 600);   // uppstartsskärmen skapas efter det här
  bcRitaSparadRad();
  if (bcLasSparad()) bcVantaUtSparad();
  // Delad länk? Fyll i fälten och räkna — annars auto-hämta bensinpris
  if (!bcApplySharedLink()) {
    setTimeout(bcAutoFetchFuelPrice, 600);
  }

  // Style the page h1 title
  try {
    document.querySelectorAll('h1').forEach(function(el) {
      if (el.textContent.trim().toLowerCase().indexOf('bränslekostnad') !== -1 && !el.querySelector('.bc-page-title')) {
        // Ordet är längre än en smal telefon är bred: bryt mellan orden, inte mitt i "beräkni-ng"
        el.innerHTML = '<span class="bc-page-title">' + el.textContent.replace(/kostnadsberäkning/i, 'kostnads\u00adberäkning') + '</span>';
      }
    });
  } catch(e) {}

  var gpsBtn  = document.getElementById('bc-gpsBtn');
  var calcBtn = document.getElementById('bc-calcBtn');
  var brand   = document.getElementById('bc-brand');
  var model   = document.getElementById('bc-model');
  var dest    = document.getElementById('bc-dest');
  var start   = document.getElementById('bc-start');

  var priceBtn = document.getElementById('bc-priceBtn');

  if (gpsBtn)   gpsBtn.addEventListener('click', bcFetchGPS);
  if (priceBtn) priceBtn.addEventListener('click', function() { bcAutoFetchFuelPrice(); });
  if (brand)    brand.addEventListener('change', bcOnBrandChange);
  if (model)    model.addEventListener('change', bcOnModelChange);
  if (dest)     dest.addEventListener('blur',  bcAutoRoute);
  if (start)    start.addEventListener('blur',  bcAutoRoute);
  if (start)    start.addEventListener('input', function() { bcStartLat = null; bcStartLon = null; });

  var returresaChk = document.getElementById('bc-returresa');
  if (returresaChk) returresaChk.addEventListener('change', bcRefreshCalc);

  if (calcBtn) calcBtn.addEventListener('click', function(e) {
    var r = document.createElement('span');
    r.className = 'bc-ripple';
    var rect = calcBtn.getBoundingClientRect();
    r.style.left = (e.clientX - rect.left) + 'px';
    r.style.top  = (e.clientY - rect.top)  + 'px';
    calcBtn.appendChild(r);
    setTimeout(function() { r.remove(); }, 700);
    bcCalculate();
  });

  // Event delegation som backup, för knappar som bytts ut efter starten. De som redan har en egen
  // lyssnare hoppas över: annars räknades varje klick två gånger och drog två demosökningar.
  document.addEventListener('click', function(e) {
    var el = e.target;
    while (el && el !== document) {
      if (el.id === 'bc-gpsBtn' && el !== gpsBtn)     { bcFetchGPS();  break; }
      if (el.id === 'bc-calcBtn' && el !== calcBtn)   { bcCalculate(); break; }
      if (el.id === 'bc-priceBtn' && el !== priceBtn) { bcAutoFetchFuelPrice(); break; }
      if (el.classList && el.classList.contains('bc-fuel-badge')) {
        var newMode = el.classList.contains('electric') ? 'electric'
                    : el.classList.contains('diesel')   ? 'diesel' : 'petrol';
        // l/10km och kWh/mil är olika enheter — rensa förbrukningen vid byte el ↔ fossilt
        if ((newMode === 'electric') !== bcIsElectric) {
          var consEl = document.getElementById('bc-cons');
          if (consEl) consEl.value = '';
        }
        bcSetFuelMode(newMode);
        bcApplyFuelFilter();   // knapparna ar ocksa filter: bara det branslets bilar syns
        break;
      }
      el = el.parentNode;
    }
  });
  document.addEventListener('change', function(e) {
    if (e.target.id === 'bc-brand')    bcOnBrandChange();
    if (e.target.id === 'bc-model')    bcOnModelChange();
    if (e.target.id === 'bc-returresa') bcRefreshCalc();
    bcRitaPlatsText();
  });
  document.addEventListener('input', function(e) {
    if (e.target.id === 'bc-price') {
      bcPrisNr++;                                        // skriver man ett eget pris ska ett sent svar inte ersätta det
      if (bcIsElectric) bcSattPlats(bcLaddval, 'kr', e.target.value);
    }
    if (/^bc-(cons|km|panelMil|panelDrag)$/.test(e.target.id)) bcRitaPlatsText();
  });
}

// ── Uppdatera demo-UI efter inloggning via popup ──────
window.addEventListener('message', function(ev) {
  if (!ev.data || !ev.data.type) return;
  if (ev.data.type === 'CA_LOGIN' || ev.data.type === 'CA_SUBSCRIBED') {
    if (ev.data.token) localStorage.setItem('ca_token', ev.data.token);
    if (ev.data.email) localStorage.setItem('ca_email', ev.data.email);
    if (ev.data.status) localStorage.setItem('ca_status', ev.data.status);
    bcAuthValid = null;      // ny token — låt serverkollen avgöra
    bcVerifyLogin();
  }
  if (ev.data.type === 'CA_LOGOUT') {
    localStorage.removeItem('ca_token');
    localStorage.removeItem('ca_email');
    localStorage.removeItem('ca_status');
    bcAuthValid = false;
    bcUpdateDemoUI();
  }
});

// ── Landa i kalkylatorn, inte i säljtexten ────────────
//
// WP-sidan inleds med sidhuvud, rubrik och tre säljstycken innan formuläret börjar.
// Besökaren såg splashen släppa och landade sedan i text hen redan läst, och fick leta
// rätt på kalkylatorn själv. Nu rullas den fram — en gång, för ALLA besökare.
//
// Två vägar in, för splashen visas bara första besöket per webbläsare: eventet
// `bc-splash-klar` när lagret släpper scrollen, och ett tak som rullar ändå när ingen
// splash dök upp. Samma mönster som elbilsappens rullaTillAppen().
var bcRullningGjord = false;
var bcAnvandarenRullade = false;

(function bcBevakaEgenScroll() {
  var EGNA = { PageDown: 1, PageUp: 1, End: 1, Home: 1, ArrowDown: 1, ArrowUp: 1, ' ': 1 };
  function egen(e) {
    // Splashen låser scrollen. Ett hjul som snurrar mot ett låst dokument är inget val
    // och får därför inte räknas som att besökaren tagit över.
    if (document.querySelector('.bcsp')) return;
    if (e.type === 'keydown' && !EGNA[e.key]) return;
    bcAnvandarenRullade = true;
  }
  ['wheel', 'touchmove', 'keydown'].forEach(function (t) {
    window.addEventListener(t, egen, { passive: true });
  });
})();

/** Sidhuvud som ligger kvar överst (sticky/fixed) och annars hade täckt kalkylatorns topp. */
function bcFastHuvudHojd() {
  var hojd = 0;
  var kandidater = document.querySelectorAll('header, #wpadminbar, .site-header, [class*="sticky"]');
  for (var i = 0; i < kandidater.length; i++) {
    var pos = '';
    try { pos = getComputedStyle(kandidater[i]).position; } catch (e) { continue; }
    if (pos !== 'fixed' && pos !== 'sticky') continue;
    var r = kandidater[i].getBoundingClientRect();
    if (r.top <= 4 && r.bottom > hojd) hojd = r.bottom;
  }
  return Math.min(hojd, 160);
}

/** Öppnad från hemskärmen, inte i en flik. */
function bcInstallerad() {
  try {
    return navigator.standalone === true ||
      !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  } catch (e) { return false; }
}

/**
 * Den installerade appen är bara kalkylatorn (2026-12-25). Förut öppnade ikonen hela
 * WordPress-sidan med meny, säljtext och sidfot, som man sedan rullades förbi. Allt som ligger
 * bredvid vägen ner till .bc-wrap göms, utom kalkylatorns egna delar (id eller klass på bc).
 * I webbläsaren är sidan oförändrad.
 */
function bcAppLage() {
  var wrap = document.querySelector('.bc-wrap');
  if (!wrap || !bcInstallerad() || !document.documentElement.classList) return;
  document.documentElement.classList.add('bc-app');
  for (var el = wrap; el.parentElement && el !== document.body && !el.classList.contains('wp-site-blocks'); el = el.parentElement) {
    Array.prototype.forEach.call(el.parentElement.children, function (granne) {
      if (granne === el || /^(SCRIPT|STYLE|LINK)$/.test(granne.tagName)) return;
      if (/^bc/.test(granne.id || '') || /(^|\s)bc/.test(granne.getAttribute('class') || '')) return;
      granne.classList.add('bc-app-dold');
    });
    el.parentElement.classList.add('bc-app-vag');
  }
  var s = document.createElement('style');
  s.textContent =
    '.bc-app-dold{display:none!important}' +
    '.bc-app,.bc-app body{background:#14112f!important}' +
    '.bc-app .bc-app-vag{margin:0 auto!important;padding:0!important;max-width:none!important;min-height:0!important}' +
    '@media(max-width:999px){.bc-app .bc-wrap.bc-scen{width:100%!important;max-width:none!important;margin:0!important;border-radius:0!important;border-width:0!important;box-shadow:none!important;' +
      'min-height:100svh;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:calc(84px + env(safe-area-inset-bottom,0px))}' +
      '.bc-app .bc-scen .bc-header{border-radius:0}}';
  document.head.appendChild(s);
  // Statusraden i kalkylatorns färg i stället för manifestets orange
  var farg = document.querySelector('meta[name="theme-color"]') || document.head.appendChild(document.createElement('meta'));
  farg.setAttribute('name', 'theme-color');
  farg.setAttribute('content', '#2b2468');
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bcAppLage);
else bcAppLage();

function bcRullaTillAppen() {
  if (bcRullningGjord) return;
  bcRullningGjord = true;
  // En djuplänk och ett eget scrollval är båda uttryckta önskemål om var sidan ska stå.
  // De slår vårt förval — annars rycker sidan ifrån besökaren.
  if (location.hash || bcAnvandarenRullade) return;
  var mal = document.querySelector('.bc-wrap');
  if (!mal) return;
  if (bcInstallerad()) return; // appen visar bara kalkylatorn, och den ligger redan överst
  var topp = mal.getBoundingClientRect().top + window.pageYOffset - bcFastHuvudHojd() - 12;
  if (topp <= 8) return; // kalkylatorn syns redan
  var lugnt = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // Den som varit här förut ska inte behöva se sidan åka förbi igen.
  try { window.scrollTo({ top: topp, behavior: lugnt || bcSettSplashen() ? 'auto' : 'smooth' }); }
  catch (e) { window.scrollTo(0, topp); }
}

/** Splashen visas bara första besöket. Samma nyckel som i splashen längre ner. */
function bcSettSplashen() {
  try { return !!localStorage.getItem('bc_splash_seen_v1'); } catch (e) { return false; }
}

(function bcPlaneraLandning() {
  // Taket finns för splashen. Den som redan sett den landar direkt.
  var TAK_MS = bcSettSplashen() ? 120 : 1400;
  window.addEventListener('bc-splash-klar', bcRullaTillAppen);
  setTimeout(function () {
    // Ligger splashen kvar sköter eventet ovan landningen — den vet när den släpper.
    if (document.querySelector('.bcsp')) return;
    bcRullaTillAppen();
  }, TAK_MS);
})();

// ── Starta när DOM är redo ────────────────────────────
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function() { bcWireEvents(); bcUpdateDemoUI(); bcVerifyLogin(); });
} else {
  bcWireEvents();
  bcUpdateDemoUI();
  bcVerifyLogin();
}

// Tillbaka från Stripe-kassan: popupen hinner inte alltid skicka CA_SUBSCRIBED (kopplingen till
// den här sidan bryts på vägen via Stripe, och på mobilen är popupen en egen flik). Fråga
// servern igen när fliken blir synlig, så att prenumerationen syns utan omladdning.
document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'visible' && localStorage.getItem('ca_token')
      && localStorage.getItem('ca_status') !== 'active') bcVerifyLogin();
});

// Priset sänktes från 49 till 29 kr/mån 2026-12-14. Köpknappen i WordPress-blocket är statisk
// HTML och bär det gamla priset tills blocket klistras om (källan
// Bilresa/src/bensinkostnad-wordpress.html är redan rättad) — rätta texten vid körning.
// Bara textnoder, så att ikoner i knappen blir kvar.
(function bcRattaPris() {
  function ratta() {
    document.querySelectorAll('.bc-login-cta-btn').forEach(function(el) {
      el.childNodes.forEach(function(n) {
        if (n.nodeType === 3 && /49\s*kr/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/49(\s*)kr/, '29$1kr');
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ratta);
  else ratta();
})();


// ═══════════════════════════════════════════════════════
//  BRÄNSLEKOSTNAD — uppstartssplash (fuel-tema, glas + glow)
//  Fullskärms-takeover som visas första besöket per webbläsare. Statusrader tickar
//  igenom alla datakällor kalkylatorn använder och tänds gröna en efter en, med en
//  bränslemätare (amber→grön) som progress. Auto-injiceras med resten av /bensinkostnad.js.
//  Återspela med ?splash=1 eller window.bcReplaySplash().
// ═══════════════════════════════════════════════════════
(function () {
  'use strict';

  var SEEN_KEY = 'bc_splash_seen_v1';
  var CARS_FLOOR = 800;
  var CARS_ROW = 1;
  var FORCE = /[?&]splash=1/.test(location.search);

  var ROWS = [
    { ic: '⛽', t: 'Br\xe4nslepriser',  s: 'globalpetrolprices.com \xb7 bensin &amp; diesel', tag: 'ONLINE', an: 'pump' },
    { ic: '🚗', t: 'Bildatabas',  kind: 'cars', an: 'kor' },
    { ic: '⚡', t: 'Elpriser',        s: 'elprisetjustnu.se \xb7 SE1–SE4 spotpris', tag: 'LIVE', an: 'blixt' },
    { ic: '🔋', t: 'Elf\xf6rbrukning', s: 'kWh/mil f\xf6r elbilar \xb7 CarAdvice', an: 'ladda' },
    { ic: '🛢️', t: 'F\xf6rbrukning', s: 'l/mil bensin, diesel &amp; hybrid', an: 'tunna' },
    { ic: '🗺️', t: 'Ruttber\xe4kning', s: 'OSRM-rutt \xb7 Nominatim \xb7 Leaflet-karta', an: 'karta' },
    { ic: '💰', t: 'Sparkalkyl',   s: 'J\xe4mf\xf6r bensin, diesel &amp; el', an: 'mynt' },
    { ic: '🖥️', t: 'Server', kind: 'plattform', tag: 'ONLINE', an: 'server' }
  ];
  var PLATTFORM_ROW = 7;

  // Node.js- och Express-versionen ur den körande tjänsten (/health), inte hårdkodade —
  // en uppgradering syns här utan att någon rör raden. Svarar tjänsten inte (den sover
  // på gratisplanen) står raden kvar utan versionsnummer i stället för med gissade.
  var plattform = null;
  function plattformText() {
    if (!plattform || !plattform.node) return 'Node.js \xb7 Express \xb7 Docker p\xe5 Render';
    return '<b>Node.js ' + plattform.node + '</b>' +
      (plattform.express ? ' \xb7 Express ' + plattform.express : '') + ' \xb7 Docker p\xe5 Render';
  }
  function hamtaPlattform() {
    if (plattform || typeof fetch !== 'function') return;
    fetch('https://bilresa.onrender.com/health', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.node) return;
        plattform = d;
        var el = suba(PLATTFORM_ROW);
        if (el) el.innerHTML = plattformText();
      })
      .catch(function () {});
  }

  var BOOT_PHRASES = ['l\xe4ser in br\xe4nslepriser', 'h\xe4mtar elpris SE1–SE4', 'kalibrerar f\xf6rbrukning per mil', 'r\xe4knar ut din kostnad'];

  function fmt(n) { return n.toLocaleString('sv-SE'); }
  function clampFloor(live, floorVal) { return Math.max(floorVal, Math.floor((live || 0) / 10) * 10); }

  function countCars() {
    try {
      var db = window.BC_CAR_DB || (typeof BC_CAR_DB !== 'undefined' ? BC_CAR_DB : null);
      if (!db) return 0;
      var n = 0;
      for (var k in db) { if (Object.prototype.hasOwnProperty.call(db, k)) n += Object.keys(db[k]).length; }
      return n;
    } catch (e) { return 0; }
  }

  var targetCars = clampFloor(countCars(), CARS_FLOOR);
  var animated = {};

  function carsText(e) {
    var n = Math.round(targetCars * e);
    var plus = e >= 1 ? '+' : '';
    return '<b>' + fmt(n) + plus + '</b> bilmodeller \xb7 l/mil &amp; kWh/mil';
  }

  function injectStyles() {
    if (document.getElementById('bcsp-style')) return;
    var css = document.createElement('style');
    css.id = 'bcsp-style';
    css.textContent = [
      '.bcsp{position:fixed;inset:0;z-index:99999;overflow:hidden;',
        'display:flex;flex-direction:column;align-items:center;justify-content:center;',
        'padding:30px 22px;text-align:center;',
        "font-family:'Segoe UI',system-ui,-apple-system,BlinkMacSystemFont,Roboto,sans-serif;",
        'background:radial-gradient(ellipse at 50% 0%,#2a1c08,#120c04 58%,#0a0703 100%);',
        'opacity:1;transition:opacity .5s ease;}',
      '.bcsp.bcsp-out{opacity:0;}',
      '.bcsp::before{content:"";position:absolute;inset:0;pointer-events:none;',
        'background:radial-gradient(ellipse at 76% 8%,rgba(245,158,11,.18) 0%,transparent 48%),',
          'radial-gradient(ellipse at 16% 92%,rgba(34,197,94,.14) 0%,transparent 46%);',
        'animation:bcsp-aurora 7s ease-in-out infinite alternate;}',
      '.bcsp::after{content:"";position:absolute;left:0;right:0;height:2px;top:0;pointer-events:none;',
        'background:linear-gradient(90deg,transparent,rgba(251,146,60,.7),rgba(34,197,94,.6),transparent);',
        'box-shadow:0 0 18px rgba(245,158,11,.6);animation:bcsp-scan 3.4s linear infinite;opacity:.7;}',
      '.bcsp-inner{position:relative;z-index:1;width:100%;max-width:392px;',
        'display:flex;flex-direction:column;align-items:center;}',
      // Glaskort — glöden ligger i background-lagret (inte ::before) så texten inte tvättas ur
      '.bcsp-card{position:relative;width:100%;padding:30px 22px 24px;border-radius:26px;',
        'display:flex;flex-direction:column;align-items:center;',
        'background:radial-gradient(120% 55% at 50% -8%,rgba(251,191,36,.26),transparent 68%),',
          'radial-gradient(100% 45% at 50% 108%,rgba(34,197,94,.14),transparent 70%),',
          'linear-gradient(160deg,rgba(46,34,16,.92),rgba(18,12,5,.95));',
        '-webkit-backdrop-filter:blur(24px) saturate(150%);backdrop-filter:blur(24px) saturate(150%);',
        'border:1px solid rgba(251,191,36,.22);',
        'box-shadow:0 30px 80px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.16),',
          'inset 0 0 50px rgba(245,158,11,.08),0 0 70px rgba(245,158,11,.16),0 0 120px rgba(251,146,60,.1);',
        'animation:bcsp-rise .55s ease both;}',
      // Kärna (bränsledroppe + blixt)
      '.bcsp-core{position:relative;width:96px;height:96px;margin-bottom:16px;',
        'display:flex;align-items:center;justify-content:center;animation:bcsp-rise .5s ease both;}',
      '.bcsp-ring{position:absolute;inset:0;border-radius:50%;',
        'background:conic-gradient(from 0deg,rgba(245,158,11,0),#f59e0b 16%,#fb923c 46%,#22c55e 78%,rgba(34,197,94,0));',
        '-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px));',
        'mask:radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px));',
        'filter:drop-shadow(0 0 8px rgba(245,158,11,.6));animation:bcsp-rot 1.5s linear infinite;}',
      '.bcsp-pulse{position:absolute;inset:6px;border-radius:50%;border:1.5px solid rgba(245,158,11,.45);',
        'animation:bcsp-pulse 2.1s ease-out infinite;}',
      '.bcsp-pulse.p2{animation-delay:1.05s;border-color:rgba(34,197,94,.4);}',
      '.bcsp-node{position:relative;width:62px;height:62px;border-radius:19px;',
        'background:linear-gradient(145deg,rgba(74,54,20,.92),rgba(58,40,14,.88));',
        'border:1px solid rgba(251,191,36,.4);',
        'display:flex;align-items:center;justify-content:center;',
        'box-shadow:0 8px 30px rgba(245,158,11,.5),0 0 34px rgba(251,146,60,.32),',
          'inset 0 1px 0 rgba(255,255,255,.22),inset 0 0 18px rgba(245,158,11,.22);}',
      '.bcsp-node svg{filter:drop-shadow(0 0 6px rgba(251,191,36,.75));}',
      '.bcsp-bolt{position:absolute;top:-5px;right:-5px;width:24px;height:24px;border-radius:50%;',
        'background:#160d03;border:1px solid rgba(34,197,94,.6);display:flex;align-items:center;justify-content:center;',
        'box-shadow:0 0 12px rgba(34,197,94,.6);animation:bcsp-boltpulse 1.5s ease-in-out infinite;}',
      '.bcsp-bolt svg{width:12px;height:12px;fill:#4ade80;filter:none;}',
      '.bcsp-title{font-size:1.35rem;font-weight:800;letter-spacing:-.4px;margin:0 0 8px;',
        'background:linear-gradient(120deg,#fff 34%,#fcd34d 100%);',
        '-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;',
        'filter:drop-shadow(0 1px 8px rgba(245,158,11,.5));animation:bcsp-rise .5s ease .05s both;}',
      '.bcsp-chip{display:inline-flex;align-items:center;gap:5px;margin:0 0 14px;padding:3px 11px;',
        'border-radius:20px;background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.42);',
        'font-size:.6rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#fcd34d;',
        'animation:bcsp-rise .5s ease .08s both;}',
      '.bcsp-chip svg{width:11px;height:11px;fill:#fbbf24;}',
      '.bcsp-boot{font-family:ui-monospace,SFMono-Regular,"Cascadia Code",Consolas,monospace;',
        'font-size:.74rem;color:rgba(253,230,138,.85);margin:0 0 20px;min-height:1.2em;',
        'letter-spacing:.2px;animation:bcsp-rise .5s ease .1s both;}',
      '.bcsp-boot .pr{color:#4ade80;font-weight:700;margin-right:5px;}',
      '.bcsp-cur{display:inline-block;width:7px;height:.95em;background:#fbbf24;margin-left:3px;',
        'vertical-align:-1px;animation:bcsp-blink 1s steps(1) infinite;}',
      '.bcsp-rows{width:100%;display:flex;flex-direction:column;gap:7px;}',
      '.bcsp-row{display:flex;align-items:center;gap:11px;text-align:left;padding:9px 12px;border-radius:13px;',
        'background:rgba(251,191,36,.07);border:1px solid rgba(251,191,36,.18);',
        'box-shadow:inset 0 1px 0 rgba(255,255,255,.09);',
        'opacity:0;transform:translateY(8px);transition:opacity .35s ease,transform .35s ease,border-color .3s,background .3s,box-shadow .3s;}',
      '.bcsp-row.show{opacity:1;transform:translateY(0);}',
      '.bcsp-row.done{border-color:rgba(52,211,153,.5);background:rgba(34,197,94,.13);',
        'box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 0 22px rgba(34,197,94,.2);}',
      '.bcsp-ic{font-size:1.05rem;flex-shrink:0;width:22px;text-align:center;display:inline-block;',
        'filter:grayscale(.75) brightness(.85) drop-shadow(0 0 5px rgba(245,158,11,.3));opacity:.8;',
        'transition:filter .5s ease,opacity .5s ease;',
        'animation:bcsp-i-vilar 3s ease-in-out var(--ikd,0s) infinite;}',
      // Alla ikoner rör sig: en lugn andning medan raden laddar, och en egen rörelse när den
      // tänds. Glöden ligger i drop-shadow på spannet och inte i text-shadow — wp-emoji byter
      // ut emojin mot en <img> på WP-sidan, och text-shadow biter inte på en bild. Bara
      // transform/opacity animeras. --ikd förskjuter raderna så de inte andas i takt.
      '@keyframes bcsp-i-vilar{0%,100%{transform:translateY(0) scale(.96);}',
        '50%{transform:translateY(-1.5px) scale(1);}}',
      '.bcsp-row.done .bcsp-ic{opacity:1;filter:drop-shadow(0 0 7px rgba(52,211,153,.55));}',
      // Munstycket pulsar som nar det matar.
      '.bcsp-row.done .bcsp-i-pump{filter:drop-shadow(0 0 7px rgba(248,113,113,.65));animation:bcsp-i-pump 1.9s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes bcsp-i-pump{0%,100%{transform:scale(1) rotate(0);}45%{transform:scale(1.14) rotate(-4deg);}}',
      // Bilen gungar pa fjadringen.
      '.bcsp-row.done .bcsp-i-kor{filter:drop-shadow(0 0 7px rgba(167,139,250,.65));animation:bcsp-i-kor 2.4s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes bcsp-i-kor{0%,100%{transform:translateX(-2.5px) rotate(-2.5deg);}50%{transform:translateX(2.5px) rotate(2.5deg);}}',
      // Blixten flimrar till som en urladdning.
      '.bcsp-row.done .bcsp-i-blixt{filter:drop-shadow(0 0 7px rgba(250,204,21,.75));animation:bcsp-i-blixt 2.6s ease-in-out var(--ikd,0s) infinite;}',
      // steps(1,end) stod här först och det var fel: den interpolerar inte alls mellan
      // keyframes, så ikonen hoppade och stod stilla resten av varvet. Nu ligger en
      // bärvåg under (den syns hela tiden) och urladdningen som en smäll ovanpå.
      '@keyframes bcsp-i-blixt{0%{transform:scale(1) rotate(-3deg);opacity:1;}',
        '26%{transform:scale(1.07) rotate(3deg);opacity:.92;}',
        '50%{transform:scale(1) rotate(-2deg);opacity:1;}',
        '55%{transform:scale(1.32) rotate(0);opacity:.4;}',
        '59%{transform:scale(1.1) rotate(0);opacity:1;}',
        '63%{transform:scale(1.36) rotate(0);opacity:.5;}',
        '70%{transform:scale(1.02) rotate(2deg);opacity:1;}',
        '100%{transform:scale(1) rotate(-3deg);opacity:1;}}',
      // Batteriet fylls pa och slapper.
      '.bcsp-row.done .bcsp-i-ladda{filter:drop-shadow(0 0 7px rgba(74,222,128,.7));animation:bcsp-i-ladda 2.2s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes bcsp-i-ladda{0%,100%{transform:scale(.95);opacity:.85;}45%{transform:scale(1.16);opacity:1;}}',
      // Fatet rullar fram och tillbaka.
      '.bcsp-row.done .bcsp-i-tunna{filter:drop-shadow(0 0 7px rgba(251,146,60,.65));animation:bcsp-i-tunna 3s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes bcsp-i-tunna{0%,100%{transform:rotate(-8deg) translateX(-1.5px);}50%{transform:rotate(8deg) translateX(1.5px);}}',
      // Kartan vrids som nar man foljer en rutt.
      '.bcsp-row.done .bcsp-i-karta{filter:drop-shadow(0 0 7px rgba(125,211,252,.65));animation:bcsp-i-karta 3.4s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes bcsp-i-karta{0%,100%{transform:rotate(-5deg) translateX(-1.5px);}50%{transform:rotate(5deg) translateX(1.5px);}}',
      // Myntet vander sig.
      '.bcsp-row.done .bcsp-i-mynt{filter:drop-shadow(0 0 7px rgba(250,204,21,.75));animation:bcsp-i-mynt 3.2s ease-in-out var(--ikd,0s) infinite;}',
      // Myntet låg stilla på rotateY(0) i över halva varvet. Nu vaggar det hela tiden
      // och vändningen blir accenten i stället för den enda rörelsen.
      '@keyframes bcsp-i-mynt{0%{transform:perspective(70px) rotateY(0) translateY(0);}',
        '18%{transform:perspective(70px) rotateY(-16deg) translateY(-1.5px);}',
        '40%{transform:perspective(70px) rotateY(16deg) translateY(0);}',
        '55%{transform:perspective(70px) rotateY(0) translateY(-1px);}',
        '85%{transform:perspective(70px) rotateY(330deg) translateY(0);}',
        '100%{transform:perspective(70px) rotateY(360deg) translateY(0);}}',
      // Servern blinkar till som en lysdiod och lyfter lätt — aldrig stilla.
      '.bcsp-row.done .bcsp-i-server{filter:drop-shadow(0 0 7px rgba(74,222,128,.7));animation:bcsp-i-server 2.3s ease-in-out var(--ikd,0s) infinite;}',
      '@keyframes bcsp-i-server{0%,100%{transform:translateY(0) scale(1);opacity:1;}',
        '25%{transform:translateY(-1.5px) scale(1.07);opacity:.85;}',
        '50%{transform:translateY(0) scale(.96);opacity:1;}',
        '75%{transform:translateY(-1px) scale(1.04);opacity:.9;}}',
      '.bcsp-tx{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.25;}',
      '.bcsp-tx b{font-size:.83rem;font-weight:700;color:#fff6e6;display:flex;align-items:center;gap:7px;}',
      '.bcsp-tx i{font-size:.69rem;font-style:normal;color:rgba(253,230,138,.78);',
        'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.bcsp-tx i b{color:#fcd34d;font-weight:800;font-style:normal;display:inline;}',
      '.bcsp-onl{display:inline-flex;align-items:center;gap:4px;padding:1px 7px 1px 5px;border-radius:20px;',
        'font-size:.52rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;',
        'color:#6ee7b7;background:rgba(34,197,94,.14);border:1px solid rgba(34,197,94,.4);',
        'box-shadow:0 0 10px rgba(34,197,94,.25);}',
      '.bcsp-onl.live{color:#fcd34d;background:rgba(245,158,11,.14);border-color:rgba(245,158,11,.42);box-shadow:0 0 10px rgba(245,158,11,.25);}',
      '.bcsp-onl .dot{width:5px;height:5px;border-radius:50%;background:currentColor;',
        'box-shadow:0 0 6px currentColor;animation:bcsp-onlpulse 1.4s ease-in-out infinite;}',
      '.bcsp-st{flex-shrink:0;width:20px;height:20px;display:flex;align-items:center;justify-content:center;}',
      '.bcsp-spin{width:14px;height:14px;border-radius:50%;',
        'border:2px solid rgba(245,158,11,.2);border-top-color:#fbbf24;animation:bcsp-spin .6s linear infinite;}',
      '.bcsp-check{width:19px;height:19px;border-radius:50%;background:rgba(34,197,94,.18);',
        'border:1px solid rgba(34,197,94,.55);color:#4ade80;font-size:11px;font-weight:900;',
        'display:flex;align-items:center;justify-content:center;animation:bcsp-pop .3s ease;}',
      // Bränslemätare (progress)
      '.bcsp-gauge{position:relative;width:100%;height:12px;border-radius:6px;margin-top:20px;',
        'border:1.5px solid rgba(251,191,36,.4);background:rgba(255,255,255,.05);overflow:hidden;}',
      '.bcsp-fill{height:100%;width:0;border-radius:5px;',
        'background:linear-gradient(90deg,#f59e0b,#fb923c,#22c55e);transition:width .55s ease;',
        'box-shadow:0 0 12px rgba(245,158,11,.6);position:relative;}',
      '.bcsp-fill::after{content:"";position:absolute;inset:0;',
        'background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);',
        'animation:bcsp-shine 1.4s linear infinite;}',
      '.bcsp-pct{margin-top:9px;font-size:.66rem;font-weight:700;letter-spacing:.08em;',
        'color:rgba(252,211,77,.75);font-family:ui-monospace,Consolas,monospace;}',
      '.bcsp.bcsp-ready .bcsp-node{box-shadow:0 6px 30px rgba(245,158,11,.7),0 0 36px rgba(34,197,94,.55);animation:bcsp-charge .6s ease;}',
      '.bcsp.bcsp-ready .bcsp-ring{animation-duration:.5s;}',
      '.bcsp.bcsp-ready .bcsp-boot{color:#6ee7b7;}',
      '.bcsp.bcsp-ready .bcsp-boot .pr{color:#22c55e;}',
      '.bcsp.bcsp-ready .bcsp-fill{background:linear-gradient(90deg,#22c55e,#4ade80);box-shadow:0 0 16px rgba(34,197,94,.7);}',
      '.bcsp.bcsp-ready .bcsp-pct{color:#6ee7b7;}',
      '.bcsp-skip{position:absolute;top:14px;right:16px;z-index:2;background:rgba(255,255,255,.07);',
        'border:1px solid rgba(255,255,255,.14);color:rgba(255,255,255,.6);font-size:.68rem;font-weight:600;',
        'padding:4px 11px;border-radius:20px;cursor:pointer;transition:all .15s;',
        "font-family:inherit;letter-spacing:.02em;}",
      '.bcsp-skip:hover{background:rgba(255,255,255,.15);color:#fff;}',
      '@keyframes bcsp-spin{to{transform:rotate(360deg);}}',
      '@keyframes bcsp-rot{to{transform:rotate(360deg);}}',
      '@keyframes bcsp-rise{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:translateY(0);}}',
      '@keyframes bcsp-pulse{0%{transform:scale(.72);opacity:.65;}100%{transform:scale(1.35);opacity:0;}}',
      '@keyframes bcsp-boltpulse{0%,100%{box-shadow:0 0 10px rgba(34,197,94,.45);}50%{box-shadow:0 0 18px rgba(34,197,94,.9);}}',
      '@keyframes bcsp-charge{0%{transform:scale(1);}45%{transform:scale(1.15);}100%{transform:scale(1);}}',
      '@keyframes bcsp-aurora{0%{opacity:.7;}100%{opacity:1;}}',
      '@keyframes bcsp-blink{0%,100%{opacity:1;}50%{opacity:0;}}',
      '@keyframes bcsp-pop{0%{transform:scale(.4);opacity:0;}60%{transform:scale(1.15);}100%{transform:scale(1);opacity:1;}}',
      '@keyframes bcsp-scan{0%{top:-2px;opacity:0;}12%{opacity:.7;}88%{opacity:.7;}100%{top:100%;opacity:0;}}',
      '@keyframes bcsp-shine{0%{transform:translateX(-100%);}100%{transform:translateX(100%);}}',
      '@keyframes bcsp-onlpulse{0%,100%{opacity:1;transform:scale(1);}50%{opacity:.45;transform:scale(1.35);}}',
      '@media (max-width:520px){',
        '.bcsp{justify-content:flex-start;padding:34px 12px 20px;}',
        '.bcsp-card{padding:24px 15px 20px;border-radius:22px;}',
        '.bcsp-title{font-size:1.2rem;}',
        '.bcsp-core{width:78px;height:78px;margin-bottom:12px;}',
        '.bcsp-node{width:54px;height:54px;border-radius:16px;}',
        '.bcsp-chip{margin-bottom:12px;}',
        '.bcsp-boot{margin-bottom:15px;font-size:.72rem;}',
        '.bcsp-rows{gap:6px;}.bcsp-row{padding:8px 12px;gap:10px;}',
        '.bcsp-tx b{font-size:.8rem;}.bcsp-tx i{font-size:.67rem;}',
        '.bcsp-gauge{margin-top:15px;}',
      '}',
      '@media (prefers-reduced-motion:reduce){',
        '.bcsp *{animation:none!important;transition:none!important;}.bcsp::after{display:none;}}'
    ].join('');
    document.head.appendChild(css);
  }

  var DROP_SVG =
    '<svg viewBox="0 0 40 40" width="30" height="30" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M20 6 C20 6 30 18 30 26 A10 10 0 0 1 10 26 C10 18 20 6 20 6 Z" ' +
        'fill="rgba(251,191,36,0.2)" stroke="rgba(252,211,77,0.75)" stroke-width="1.6"/>' +
      '<path d="M16 25 a4 5 0 0 0 4 5" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1.4" stroke-linecap="round"/>' +
    '</svg>';

  var BOLT_SVG =
    '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M13 2L4.5 13.5H11L10 22L19.5 10.5H13L13 2Z"/></svg>';

  function subFor(row) {
    if (row.kind === 'cars') return 'R\xe4knar bilmodeller…';
    if (row.kind === 'plattform') return plattformText();
    return row.s;
  }

  function tagHtml(tag) {
    if (!tag) return '';
    var cls = tag === 'LIVE' ? 'bcsp-onl live' : 'bcsp-onl';
    return '<span class="' + cls + '"><span class="dot"></span>' + tag + '</span>';
  }

  function rowsHtml() {
    return ROWS.map(function (r, i) {
      return '<div class="bcsp-row" data-i="' + i + '">' +
        '<span class="bcsp-ic' + (r.an ? ' bcsp-i-' + r.an : '') +
          '" style="--ikd:' + (i * 0.13).toFixed(2) + 's">' + r.ic + '</span>' +
        '<span class="bcsp-tx"><b>' + r.t + tagHtml(r.tag) + '</b><i class="bcsp-suba">' + subFor(r) + '</i></span>' +
        '<span class="bcsp-st"><span class="bcsp-spin"></span></span>' +
      '</div>';
    }).join('');
  }

  function template() {
    return '' +
      '<button class="bcsp-skip" type="button" aria-label="Hoppa \xf6ver">Hoppa \xf6ver ✕</button>' +
      '<div class="bcsp-inner">' +
        '<div class="bcsp-card">' +
          '<div class="bcsp-core">' +
            '<span class="bcsp-ring"></span>' +
            '<span class="bcsp-pulse"></span><span class="bcsp-pulse p2"></span>' +
            '<span class="bcsp-node">' + DROP_SVG + '<span class="bcsp-bolt">' + BOLT_SVG + '</span></span>' +
          '</div>' +
          '<h3 class="bcsp-title">Br\xe4nslekostnad</h3>' +
          '<span class="bcsp-chip">' + BOLT_SVG + ' Dagsaktuella priser</span>' +
          '<p class="bcsp-boot"><span class="pr">▸</span><span class="bcsp-boot-tx"></span><span class="bcsp-cur"></span></p>' +
          '<div class="bcsp-rows">' + rowsHtml() + '</div>' +
          '<div class="bcsp-gauge"><div class="bcsp-fill"></div></div>' +
          '<div class="bcsp-pct">0% klart</div>' +
        '</div>' +
      '</div>';
  }

  function suba(i) { return document.querySelector('.bcsp-row[data-i="' + i + '"] .bcsp-suba'); }

  function animate(el, dur, render) {
    var start = performance.now();
    (function step(now) {
      var p = Math.min(1, (now - start) / dur);
      el.innerHTML = render(1 - Math.pow(1 - p, 3));
      if (p < 1) requestAnimationFrame(step);
    })(performance.now());
  }

  function animateCars() {
    if (animated.cars) return;
    var el = suba(CARS_ROW);
    if (!el) return;
    animated.cars = true;
    animate(el, 1400, function (e) { return carsText(e); });
  }

  function startBoot(el) {
    var pi = 0, ci = 0, mode = 'type', stopped = false;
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
  function setPct(el, p) { if (el) el.textContent = Math.round(p) + '% klart'; }

  // Kortet skalas till den synliga höjden. En telefon med adress- och verktygsfält visar
  // 650–700 px, och på 390×664 slutade kortet vid 750 px (åtta rader + mätaren). Egenskapen
  // scale och inte transform: kortet har inflygningsanimationer på transform, och en animation
  // vinner över en inline-transform. Golvet .55 håller texten läsbar; under det hellre klipp.
  // Samma funktion finns i car-advice-splash.js, ev-splash.js, vader-splash.js och Bankomatens splash.js.
  function passaHojd(lager, kort) {
    if (!lager || !kort) return;
    function passa() {
      if (!lager.isConnected) { window.removeEventListener('resize', passa); return; }
      var cs = getComputedStyle(lager);
      var ledig = lager.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      var hojd = kort.offsetHeight;
      if (!ledig || !hojd || hojd <= ledig) { kort.style.scale = ''; lager.style.overflowY = ''; return; }
      // Var kortet LIGGER avgör varifrån det skalas: ett centrerat kort som flödar över sticker
      // ut lika mycket uppåt och skalas runt mitten, ett toppförankrat skalas från överkanten.
      var iToppen = kort.offsetTop >= parseFloat(cs.paddingTop) - 1;
      var s = Math.max(0.55, ledig / hojd);
      kort.style.transformOrigin = iToppen ? '50% 0' : '50% 50%';
      kort.style.scale = s.toFixed(4);
      lager.style.overflowY = s > 0.55 ? 'hidden' : '';
    }
    passa();
    window.addEventListener('resize', passa);
    if (window.ResizeObserver) new ResizeObserver(passa).observe(kort);
  }

  function run() {
    if (document.querySelector('.bcsp')) return;
    injectStyles();
    hamtaPlattform();

    var overlay = document.createElement('div');
    overlay.className = 'bcsp';
    overlay.innerHTML = template();
    document.body.appendChild(overlay);
    passaHojd(overlay, overlay.querySelector('.bcsp-inner'));
    var prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    var fill    = overlay.querySelector('.bcsp-fill');
    var pctEl   = overlay.querySelector('.bcsp-pct');
    var bootTx  = overlay.querySelector('.bcsp-boot-tx');
    var cursor  = overlay.querySelector('.bcsp-cur');
    var rows    = overlay.querySelectorAll('.bcsp-row');
    var timers  = [];
    var finished = false;
    var reduce  = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var boot    = reduce ? null : startBoot(bootTx);

    function finish() {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      overlay.classList.add('bcsp-ready');
      if (boot) boot.stop('klart — din kostnad ber\xe4knas ✓');
      else if (bootTx) bootTx.textContent = 'klart — din kostnad ber\xe4knas ✓';
      if (cursor) cursor.style.display = 'none';
      if (fill) fill.style.width = '100%';
      setPct(pctEl, 100);
      document.documentElement.style.overflow = prevOverflow;
      // Signalen går HÄR, inte när lagret tas bort: scrollen är upplåst från och med nu,
      // och de 800 + 540 ms som återstår är precis det fönster där sidan hinner rulla fram
      // bakom en täckande yta. Lyssnaren är bcRullaTillAppen ovan.
      try { window.dispatchEvent(new Event('bc-splash-klar')); } catch (e) {}
      timers.push(setTimeout(function () {
        overlay.classList.add('bcsp-out');
        setTimeout(function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 540);
      }, 800));
      markSeen();
    }

    overlay.querySelector('.bcsp-skip').addEventListener('click', finish);

    if (reduce) {
      if (bootTx) bootTx.textContent = 'redo — din kostnad ber\xe4knas';
      if (cursor) cursor.style.display = 'none';
      rows.forEach(function (row) {
        row.classList.add('show', 'done');
        row.querySelector('.bcsp-st').innerHTML = '<span class="bcsp-check">✓</span>';
      });
      animated.cars = true;
      var cEl = suba(CARS_ROW); if (cEl) cEl.innerHTML = carsText(1);
      if (fill) fill.style.width = '100%';
      setPct(pctEl, 100);
      timers.push(setTimeout(finish, 2200));
      return;
    }

    var START = 400, STAGGER = 480, FLIP = 340;
    rows.forEach(function (row, i) {
      var appear = START + i * STAGGER;
      timers.push(setTimeout(function () {
        row.classList.add('show');
        if (i === CARS_ROW) animateCars();
      }, appear));
      timers.push(setTimeout(function () {
        row.classList.add('done');
        row.querySelector('.bcsp-st').innerHTML = '<span class="bcsp-check">✓</span>';
        var pct = (i + 1) / rows.length * 100;
        if (fill) fill.style.width = Math.round(pct) + '%';
        setPct(pctEl, pct);
        if (i === rows.length - 1) timers.push(setTimeout(finish, 500));
      }, appear + FLIP));
    });
  }

  window.bcReplaySplash = function () {
    var o = document.querySelector('.bcsp');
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
