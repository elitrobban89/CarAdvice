/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
(function () {
  var CA_CHAT_API = window.CA_API_URL || (typeof CA_API_BASE !== 'undefined' ? CA_API_BASE : "https://caradvice.onrender.com");
  var caChatHistory = (function(){ try{ return JSON.parse(localStorage.getItem('ca-chat')||'[]'); }catch(e){ return []; } })();

  // Intercept caRenderCards to capture current recommendations as context
  (function() {
    function hook() {
      if (typeof window.caRenderCards === 'function' && !window.caRenderCards.__caHooked) {
        var _orig = window.caRenderCards;
        window.caRenderCards = function(recs) {
          window._caRecommendations = recs;
          var result = _orig.call(this, recs);
          caChatSetRecsContext(recs);
          return result;
        };
        window.caRenderCards.__caHooked = true;
      }
    }
    document.addEventListener('DOMContentLoaded', hook);
    setTimeout(hook, 500);
  })();

  function shortName(title) {
    return title.replace(/\s*\(\d{4}\)\s*$/, '').trim();
  }

  function caChatSetCarImg(title) {
    var wrap = document.getElementById('ca-chat-img-wrap');
    if (wrap) wrap.style.display = 'none';
    if (title && typeof window.caFetchOneImage === 'function') {
      window.caFetchOneImage(title, 'ca-chat-img-wrap', 'ca-chat-car-img');
    }
  }

  window.caChatFocusCar = function(idx, title) {
    var name = title.replace(/\s*\(\d{4}\)\s*$/, '').trim();
    var recs = window._caRecommendations || [];

    caChatSetCarImg(title);

    // Update FAB label
    var labelEl = document.querySelector('.ca-chat-fab-label');
    if (labelEl) labelEl.textContent = 'Fråga om ' + name;

    // Update chips focused on this specific car
    var quick = document.getElementById('ca-chat-quick');
    if (quick) {
      var otherNames = recs.filter(function(r, i) { return i !== idx; })
                           .map(function(r) { return r.title.replace(/\s*\(\d{4}\)\s*$/, '').trim(); });
      var chips = [
        { ton: '167,139,250', label: '🔍 Berätta om ' + name, q: 'Berätta mer om ' + name + ' — vad är fördelarna och nackdelarna?' },
        { ton: '251,191,36', label: '💰 Driftkostnad & skatt', q: 'Vad kostar det att äga ' + name + ' per månad? Räkna in skatt, försäkring och bränsle/el.' },
        { ton: '244,114,182', label: '🔧 Tillförlitlighet & problem', q: 'Vilka vanliga problem eller fel brukar ' + name + ' ha?' },
      ];
      if (otherNames.length > 0) {
        chips.push({ ton: '56,189,248', label: '⚖️ Jämför med ' + otherNames[0], q: 'Jämför ' + name + ' med ' + otherNames[0] + ' — vilken är bäst för mig?' });
      }
      ritaChips(quick, chips);
    }

    // Contextual message
    var hasUserMsgs = caChatHistory.some(function(m) { return m.role === 'user'; });
    if (!hasUserMsgs) {
      var firstBot = document.querySelector('#ca-chat-messages .ca-chat-bubble.bot');
      if (firstBot) {
        firstBot.innerHTML = caChatMarkdown('Du har valt **' + name + '** — vad vill du veta? Jag kan svara på frågor om driftkostnad, tillförlitlighet, räckvidd och mer! 🚗');
      }
    } else {
      caChatAppendBot('Fokuserar på **' + name + '**! Vad vill du veta om den?', true);
    }

    // Open chat panel
    var panel = document.getElementById('ca-chat-panel');
    if (panel && panel.style.display === 'none') caChatToggle();
  };

  function caChatSetRecsContext(recs) {
    if (!recs || !recs.length) return;
    var names = recs.slice(0, 3).map(function(r) { return shortName(r.title); });
    caChatSetCarImg(recs[0].title);

    // Update FAB label
    var labelEl = document.querySelector('.ca-chat-fab-label');
    if (labelEl) labelEl.textContent = 'Fråga om ' + names[0];

    // Update quick chips
    caChatUpdateQuickChips(recs, names);

    // Update greeting or post contextual note
    var hasUserMsgs = caChatHistory.some(function(m) { return m.role === 'user'; });
    if (!hasUserMsgs) {
      var firstBot = document.querySelector('#ca-chat-messages .ca-chat-bubble.bot');
      if (firstBot) {
        firstBot.innerHTML = caChatMarkdown(
          'Bra sökning! Du fick förslag på **' + names.join(', ') + '** 🚗\n\nVill du jämföra dem, veta mer om någon specifik bil, eller få hjälp med något annat?'
        );
      }
    } else {
      var panelOpen = document.getElementById('ca-chat-panel') &&
                      document.getElementById('ca-chat-panel').style.display !== 'none';
      if (panelOpen) {
        caChatAppendBot('Ny sökning klar! Förslag: **' + names.join(', ') + '**. Fråga mig vad du vill veta!', true);
      }
    }
  }

  /**
   * Startknapparna innan man sokt — formulerade ur det formularet redan sager.
   *
   * <p>De fyra gamla ("Bäst värde", "Pålitlighet", "Köpguide") skrevs innan formularet hade
   * några förval alls. Nu står kategori, drivmedel och budget där med riktiga värden innan
   * besökaren skrivit ett ord, och då är en allmän fråga ett slöseri med den enda plats
   * chatten har för att föreslå något.
   *
   * <p>Faller tillbaka på de allmänna frågorna om formularet inte går att läsa — en chatt
   * utan startknappar är sämre än en med allmänna.
   */
  function caChatStartChips() {
    var quick = document.getElementById('ca-chat-quick');
    if (!quick) return;
    // Har man sokt bar knapparna bilarna man fick — de vinner alltid over startfragorna.
    if (window._caRecommendations && window._caRecommendations.length) return;

    function las(id) { var e = document.getElementById(id); return e ? e.value : ''; }
    var kat = las('ca-category');
    var drivmedel = las('ca-fuel');
    var budget = parseInt(las('ca-budget-slider'), 10);
    var pengar = budget > 0 ? Math.round(budget / 1000) + ' 000 kr' : '';
    var KAT = { smaabil: 'sm\u00e5bil', familjebil: 'familjebil', suv: 'SUV',
                elbil: 'elbil', laddhybrid: 'laddhybrid' };
    var vad = KAT[kat] || 'bil';
    var elig = drivmedel === 'el' || kat === 'elbil';
    var phev = drivmedel === 'laddhybrid' || kat === 'laddhybrid';

    var chips;
    if (!kat) {
      chips = ALLMANNA_CHIPS;
    } else {
      chips = [];
      if (pengar) {
        chips.push({ ton: '52,211,153', ik: '\uD83C\uDFAF', label: 'B\u00e4st ' + vad + ' f\u00f6r ' + pengar,
          q: 'Vilken ' + vad + ' ' + (elig ? 'som elbil ' : '') + 'ger mest f\u00f6r pengarna kring ' + pengar + '?' });
      }
      if (elig) {
        chips.push({ ton: '56,189,248', ik: '\uD83D\uDD0B', label: 'R\u00e4ckvidd p\u00e5 vintern',
          q: 'Hur mycket r\u00e4ckvidd tappar en elbil i svensk vinterkyla, och vilka klarar det b\u00e4st?' });
      } else if (phev) {
        chips.push({ ton: '251,191,36', ik: '\uD83D\uDCC5', label: 'Skatten 2027',
          q: 'Hur p\u00e5verkas laddhybrider av skatte\u00e4ndringen 2027, och vad b\u00f6r jag t\u00e4nka p\u00e5 nu?' });
      } else {
        chips.push({ ton: '56,189,248', ik: '\u26A1', label: 'El eller bensin?',
          q: 'Lonar sig en elbil framfor bensin for mig, eller ar det tvartom?' });
      }
      chips.push({ ton: '251,191,36', ik: '\uD83D\uDCB0', label: 'Vad kostar milen?',
        q: 'Vad kostar en mil att k\u00f6ra med en ' + vad + ' ' + (elig ? 'p\u00e5 el' : 'i den h\u00e4r klassen') + ' i Sverige idag?' });
      chips.push({ ton: '167,139,250', ik: '\uD83D\uDD27', label: 'Vad g\u00e5r s\u00f6nder?',
        q: 'Vilka vanliga fel och dyra reparationer ska jag h\u00e5lla utkik efter p\u00e5 en begagnad ' + vad + '?' });
    }

    ritaChips(quick, chips.slice(0, 4));
  }

  /** De allmanna fragorna — anvands nar formularet inte gar att lasa. */
  var ALLMANNA_CHIPS = [
    { ton: '56,189,248',  ik: '\u26A1', label: 'El eller laddhybrid?', q: 'Elbil eller laddhybrid \u2014 vad passar mig?' },
    { ton: '251,191,36',  ik: '\uD83D\uDCB0', label: 'Vad kostar milen?', q: 'Vad kostar en mil att k\u00f6ra med el, bensin och laddhybrid i Sverige idag?' },
    { ton: '167,139,250', ik: '\uD83D\uDD27', label: 'Vad g\u00e5r s\u00f6nder?', q: 'Vilken begagnad bil \u00e4r mest p\u00e5litlig, och vad brukar g\u00e5 s\u00f6nder?' },
    { ton: '52,211,153',  ik: '\uD83D\uDCCB', label: 'K\u00f6pguide', q: 'Vad ska jag t\u00e4nka p\u00e5 n\u00e4r jag k\u00f6per begagnad bil?' }
  ];

  /**
   * Ritar en knapprad. Ikonen får en egen bricka och knappen sin ton.
   *
   * <p>Saknas {@code ik} plockas en inledande emoji ur etiketten i stället. Det är så de
   * kontextuella knapparna efter en sökning är skrivna ("🔍 Berätta om …"), och utan den
   * uppdelningen hade de fått text utan bricka medan startknapparna fick bricka — samma rad
   * i två utföranden.
   */
  var LEDANDE_EMOJI = /^(\p{Extended_Pictographic}️?)\s*/u;

  // Samma levande ikoner som i appen. Finns de inte (appens skript laddas för sig) står emojin kvar.
  var CHIP_IKON = { '⚡': ['el'], '🔋': ['Batteri', 1], '💰': ['Kostnad', 1], '🔧': ['verktyg'], '🎯': ['mal'], '📋': ['lista'],
    '📅': ['Hur ofta ladda?', 1], '🔍': ['sok'], '⚖️': ['jamfor'] };
  function chipIkon(emoji) {
    var i = CHIP_IKON[emoji], rita = i && (i[1] ? window.caSpecIkon : window.caValIkon);
    return rita && rita(i[0]) || emoji;
  }

  function ritaChips(quick, chips) {
    quick.innerHTML = chips.map(function (c) {
      var etikett = String(c.label);
      var ikon = c.ik || '';
      if (!ikon) {
        var m = etikett.match(LEDANDE_EMOJI);
        if (m) { ikon = m[1]; etikett = etikett.slice(m[0].length); }
      }
      c = { ton: c.ton, q: c.q, label: etikett, ik: ikon };
      var ton = c.ton ? ' style="--ton:' + c.ton + '"' : '';
      var ik = c.ik ? '<span class="ca-chat-quick-ik">' + chipIkon(c.ik) + '</span>' : '';
      return '<button class="ca-chat-quick-btn"' + ton +
        ' data-q="' + String(c.q).replace(/"/g, '&quot;') + '">' + ik + '<span>' + c.label + '</span></button>';
    }).join('');
    quick.querySelectorAll('.ca-chat-quick-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { caChatSendMessage(btn.dataset.q); });
    });
    quick.style.display = 'flex';
  }

  function caChatUpdateQuickChips(recs, names) {
    var quick = document.getElementById('ca-chat-quick');
    if (!quick) return;
    var chips = [];
    if (names.length >= 1) chips.push({ ton: '167,139,250', label: '🔍 Berätta om ' + names[0], q: 'Berätta mer om ' + names[0] + ' — vad är för- och nackdelarna?' });
    if (names.length >= 2) chips.push({ ton: '56,189,248', label: '⚖️ Jämför ' + names[0] + ' vs ' + names[1], q: 'Jämför ' + names[0] + ' och ' + names[1] + ' — vilken passar mig bäst?' });
    chips.push({ ton: '52,211,153', label: '🎯 Vilken passar mig bäst?', q: 'Av ' + names.join(', ') + ' — vilken passar mig bäst baserat på mina önskemål?' });
    if (names.length >= 1) chips.push({ ton: '251,191,36', label: '💰 Driftkostnad & skatt', q: 'Vad kostar det att äga ' + names[0] + ' per månad? Skatt, försäkring och driftkostnad.' });
    ritaChips(quick, chips.slice(0, 4));
  }

  function detectMentionedCar(msg) {
    var recs = window._caRecommendations;
    if (!recs || !recs.length || !msg) return null;
    var msgLower = msg.toLowerCase();
    var best = null, bestScore = 0;
    recs.forEach(function(r) {
      var name = r.title.replace(/\s*\(\d{4}\)\s*$/, '').toLowerCase();
      var words = name.split(' ').filter(function(w) { return w.length > 3; });
      var score = words.filter(function(w) { return msgLower.indexOf(w) !== -1; }).length;
      if (score > bestScore) { bestScore = score; best = r; }
    });
    return bestScore > 0 ? best : null;
  }

  function buildCarContext(userMsg) {
    var recs = window._caRecommendations;
    if (!recs || recs.length === 0) return null;
    var lines = ["Aktuella bilrekommendationer:"];
    recs.forEach(function(r, i) {
      var priceInfo = r.price;
      if (r.blocketPrice) priceInfo += " (Blocket just nu: " + r.blocketPrice + ")";
      var mil = r.evSpec && r.evSpec.wltpKm > 0 ? " — verklig räckvidd ~" + Math.round(r.evSpec.wltpKm / 10 * 0.85) + " mil (WLTP " + Math.round(r.evSpec.wltpKm / 10) + " mil)" : "";
      lines.push((i+1) + ". " + r.title + " — " + priceInfo + mil + " — " + r.whyRecommended);
    });
    if (userMsg) {
      var focused = detectMentionedCar(userMsg);
      if (focused) {
        var focusName = focused.title.replace(/\s*\(\d{4}\)\s*$/, '');
        lines.push("\nOBS: Användaren frågar specifikt om " + focusName + ". Svara ENBART om denna bil, inte om de andra.");
      }
    }
    return lines.join("\n");
  }

  function caSaveChatHistory() {
    try { localStorage.setItem('ca-chat', JSON.stringify(caChatHistory.slice(-20))); } catch(e) {}
  }

  function initCaChat() {
    var style = document.createElement("style");
    style.textContent = `
      /* flex-end, inte center: etiketten är bredare än den 58 px breda knappen och
         växer åt båda håll vid center — med wrappen fäst 24 px från högerkanten
         hamnade halva utanför skärmen. "Fråga om Škoda Octavia Combi" klipptes mitt
         i ordet. Högerjusterad växer den bara inåt. */
      .ca-chat-fab-wrap {
        position:fixed;bottom:24px;right:24px;z-index:9999;
        display:flex;flex-direction:column;align-items:flex-end;gap:6px;
      }
      /* Taket behövs ändå: bilnamnen har ingen övre längd (t.ex. "Volkswagen ID.Buzz
         Pro Lång Bas") och nowrap gör att en tillräckligt lång titel skjuter ut åt
         vänster över kortinnehållet i stället. Ellips i stället för överflöde. */
      .ca-chat-fab-label {
        background:rgba(139,92,246,0.15);border:1px solid rgba(139,92,246,0.4);
        color:#c4b5fd;font-size:11px;font-weight:700;padding:3px 10px;
        border-radius:20px;white-space:nowrap;letter-spacing:0.04em;
        max-width:min(58vw,240px);overflow:hidden;text-overflow:ellipsis;
        animation:ca-label-pulse 3s ease-in-out infinite;
        /* Eget typsnitt: utan det ärvs sidans, och i test.html blev det en serif. */
        font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
        display:inline-flex;align-items:center;gap:5px;
      }
      /* Gnistan före texten är ritad, inte en emoji: WP byter emoji mot <img> som ser olika
         ut i varje webbläsare, och 🚗 pekade dessutom åt vänster. Texten sätts med
         textContent på tre ställen, så ikonen måste bo i ::before för att överleva det. */
      .ca-chat-fab-label::before{
        content:"";width:10px;height:10px;flex-shrink:0;
        background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M5 0 L6.2 3.8 L10 5 L6.2 6.2 L5 10 L3.8 6.2 L0 5 L3.8 3.8 Z' fill='%23fde68a'/%3E%3C/svg%3E") center/contain no-repeat;
        filter:drop-shadow(0 0 3px rgba(253,230,138,.7));
      }
      .ca-chat-hej{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;}
      @keyframes ca-label-pulse {
        0%,100%{opacity:.7;transform:translateY(0)}
        50%{opacity:1;transform:translateY(-2px)}
      }
      .ca-chat-fab-ring {
        position:relative;display:flex;align-items:center;justify-content:center;
      }
      .ca-chat-spark {
        position:absolute;font-size:13px;line-height:1;pointer-events:none;
        animation:ca-spark 2.4s ease-in-out infinite;
        filter:drop-shadow(0 0 4px rgba(251,191,36,.65));
      }
      .ca-chat-spark svg{display:block;}
      /* Övre vänstra hörnet, inte mitt över: där låg blixten över etikettens text. */
      .ca-chat-spark:nth-child(1){top:-10px;left:-16px;animation-delay:0s;}
      .ca-chat-spark:nth-child(2){top:16px;left:-18px;animation-delay:.9s;}
      .ca-chat-spark:nth-child(3){top:16px;right:-18px;animation-delay:1.8s;}
      @keyframes ca-spark {
        0%,100%{opacity:.3;transform:scale(.8) translateY(0);}
        50%{opacity:1;transform:scale(1.2) translateY(-4px);}
      }
      .ca-chat-fab {
        width:58px;height:58px;border-radius:18px;
        background:linear-gradient(145deg,#4c1d95,#6d28d9,#7c3aed);
        border:none;cursor:pointer;
        box-shadow:0 4px 20px rgba(109,40,217,.6);
        display:flex;align-items:center;justify-content:center;
        transition:transform .15s,box-shadow .15s;
        /* Ligger OVANFÖR halon och ringarna nedan. Utan egen z-index målas de
           positionerade lagren över knappen och bilen bleks bort. */
        position:relative;z-index:1;
      }
      .ca-chat-fab:hover{transform:scale(1.08);box-shadow:0 6px 28px rgba(109,40,217,.8),inset 0 1px 0 rgba(255,255,255,.28);}
      /* 3D som el-gubben i Elbilsladdning: hela ringen svävar, och bilen vrider sig långsamt
         i perspektiv. Djupet i själva bilden kommer från glans och skuggning i SVG:n.
         Ringen har ingen annan transform, så inget krockar med hover eller inkörningen. */
      .ca-chat-fab{box-shadow:0 4px 20px rgba(109,40,217,.6),inset 0 1px 0 rgba(255,255,255,.28),inset 0 -3px 8px rgba(30,6,70,.35);perspective:160px;}
      .ca-chat-fab-ring{animation:ca-bil-svav 3.4s ease-in-out infinite;will-change:transform;}
      @keyframes ca-bil-svav{0%,100%{transform:translateY(0);}50%{transform:translateY(-8px);}}
      .ca-chat-fab svg{transform-origin:50% 70%;filter:drop-shadow(0 2px 1.5px rgba(20,6,50,.5)) drop-shadow(0 0 6px rgba(196,181,253,.4));animation:ca-bil-3d 6s ease-in-out infinite;}
      @keyframes ca-bil-3d{0%,100%{transform:rotateY(-22deg) rotateX(6deg);}50%{transform:rotateY(22deg) rotateX(-2deg) translateY(-1px);}}
      @media (prefers-reduced-motion:reduce){.ca-chat-fab-ring,.ca-chat-fab svg{animation:none;}}

      /* ── Rådgivaren vaknar när besökaren ser appen ────────────────────────────
         Knappen satt stilla i hörnet och sågs inte av den som inte redan visste att
         den fanns. Sekvensen spelas EN gång, när formuläret faktiskt är i vy (se
         caVackRadgivaren), och halon andas sedan vidare tills chatten öppnats.
         Halon och ringarna ligger SIST i .ca-chat-fab-ring med flit: gnistorna
         adresseras med :nth-child(1..3) och hade tappat sina platser annars. */
      .ca-chat-halo {
        position:absolute;inset:-12px;border-radius:50%;pointer-events:none;z-index:0;
        background:radial-gradient(circle,rgba(139,92,246,.55) 0%,rgba(109,40,217,.22) 52%,transparent 72%);
        opacity:0;transition:opacity .4s ease;
      }
      .ca-chat-fab-wrap.ca-lockar .ca-chat-halo{opacity:1;animation:ca-halo-andas 3.2s ease-in-out infinite;}
      @keyframes ca-halo-andas {
        0%,100%{transform:scale(.9);opacity:.5;}
        50%{transform:scale(1.14);opacity:1;}
      }
      .ca-chat-wave {
        position:absolute;inset:0;border-radius:18px;pointer-events:none;z-index:0;
        border:2px solid rgba(167,139,250,.75);opacity:0;
      }
      .ca-chat-fab-wrap.ca-vaknar .ca-chat-wave{animation:ca-wave 1.5s cubic-bezier(.2,.7,.3,1);}
      .ca-chat-fab-wrap.ca-vaknar .ca-chat-wave:nth-of-type(2){animation-delay:.38s;border-color:rgba(196,181,253,.6);}
      .ca-chat-fab-wrap.ca-vaknar .ca-chat-wave:nth-of-type(3){animation-delay:.76s;border-color:rgba(251,191,36,.5);}
      @keyframes ca-wave {
        0%{transform:scale(.72);opacity:.95;}
        65%{opacity:.25;}
        100%{transform:scale(2.5);opacity:0;}
      }
      /* Bilen kör in från höger, bromsar in och gungar till. */
      .ca-chat-fab-wrap.ca-vaknar .ca-chat-fab{animation:ca-bil-kor-in 1.15s cubic-bezier(.22,1,.36,1);}
      @keyframes ca-bil-kor-in {
        0%{transform:translateX(26px) scale(.72) rotate(6deg);}
        45%{transform:translateX(-5px) scale(1.14) rotate(-5deg);}
        70%{transform:translateX(2px) scale(.97) rotate(3deg);}
        100%{transform:none;}
      }
      /* Strålkastaren blinkar till när bilen kommit fram. (Hjulen lämnas i fred: naven är
         runda och symmetriska, en rotation på dem syns inte alls.) */
      .ca-chat-fab-wrap.ca-vaknar .ca-bot-lampa{animation:ca-lampa-blink 1.2s ease-out;}
      @keyframes ca-lampa-blink {
        0%{fill:#a78bfa;}
        25%{fill:#fffbe6;}
        45%{fill:#fef08a;}
        65%{fill:#fffbe6;}
        100%{fill:#fef08a;}
      }
      /* Pratbubblan. Pekhändelser släcks med flit: den ska aldrig stå i vägen för
         knappen den pekar på. width:max-content KRÄVS — bubblan är absolut placerad i
         .ca-chat-fab-wrap, som är lika smal som knappen, och utan egen bredd krymper
         den till en bokstav per rad. */
      .ca-chat-hej {
        position:absolute;right:72px;bottom:4px;z-index:1;
        width:max-content;max-width:min(240px,calc(100vw - 120px));
        background:linear-gradient(145deg,rgba(76,29,149,.96),rgba(124,58,237,.92));
        border:1px solid rgba(196,181,253,.4);border-radius:15px 15px 4px 15px;
        color:#f3ecff;font-size:12px;font-weight:600;line-height:1.35;
        padding:9px 12px;box-shadow:0 10px 30px rgba(0,0,0,.5);
        pointer-events:none;opacity:0;transform:translateX(12px) scale(.9);
        transform-origin:100% 100%;transition:opacity .32s ease,transform .32s cubic-bezier(.22,1,.36,1);
      }
      .ca-chat-fab-wrap.ca-hej .ca-chat-hej{opacity:1;transform:none;}
      @media (prefers-reduced-motion:reduce){
        .ca-chat-halo,.ca-chat-wave,.ca-chat-fab-wrap.ca-vaknar .ca-chat-fab,
        .ca-chat-fab-wrap.ca-vaknar .ca-bot-hjul,.ca-chat-fab-wrap.ca-vaknar .ca-bot-lampa{
          animation:none!important;
        }
        .ca-chat-fab-wrap.ca-lockar .ca-chat-halo{opacity:.75;}
      }
      /* Frostat glas: basfärgen är i praktiken borta (.01) — det som gör panelen
         läsbar är blur/saturate plus att VARJE textbärande del har en egen tätare
         bricka (header, bubblor, snabbknappar, inputrad, disclaimer). Panelen byter
         dessutom till ljust glas via .ca-chat-onlight mot ljus bakgrund; utan det
         dör den ljusa texten så fort sidan bakom är vit. */
      .ca-chat-panel {
        position:fixed;bottom:96px;right:24px;z-index:9998;
        width:380px;max-height:540px;
        background:
          linear-gradient(135deg,rgba(255,255,255,0.10),rgba(255,255,255,0) 46%),
          radial-gradient(120% 60% at 100% 0%,rgba(139,92,246,0.22),transparent 62%),
          radial-gradient(110% 55% at 0% 100%,rgba(76,29,149,0.26),transparent 68%),
          linear-gradient(160deg,rgba(17,13,44,0.01),rgba(9,7,26,0.01));
        backdrop-filter:blur(34px) saturate(180%);-webkit-backdrop-filter:blur(34px) saturate(180%);
        border:1px solid rgba(196,181,253,0.28);border-radius:22px;
        box-shadow:0 24px 64px rgba(0,0,0,.55),0 0 80px rgba(139,92,246,.34),
          0 0 130px rgba(56,189,248,.20),
          inset 0 1px 0 rgba(255,255,255,0.28),inset 0 0 0 1px rgba(255,255,255,0.06);
        display:flex;flex-direction:column;overflow:hidden;
        font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
      }
      /* Skiftande färgspel bakom glaset: fyra mjuka färgfält som långsamt driver runt.
         Bara transform animeras (komposit) — animerad background-position/filter på ett
         element med backdrop-filter tvingar om-filtrering varje bildruta och hackar. */
      .ca-chat-panel::before {
        content:"";position:absolute;inset:-45%;z-index:0;pointer-events:none;
        background:
          radial-gradient(42% 42% at 26% 28%,rgba(167,139,250,0.95),transparent 72%),
          radial-gradient(38% 38% at 76% 20%,rgba(56,189,248,0.75),transparent 72%),
          radial-gradient(44% 44% at 64% 80%,rgba(244,114,182,0.72),transparent 72%),
          radial-gradient(40% 40% at 18% 76%,rgba(45,212,191,0.58),transparent 72%);
        opacity:.85;
        animation:ca-chat-aurora 24s ease-in-out infinite alternate;
      }
      /* Färgen som vandrar runt kanten. Insidan av panelen täcks till stor del av
         brickorna, så kantljuset är det som faktiskt syns skifta. Ringen ritas med
         conic-gradient + mask-composite (klassiska gradient-border-tricket) och
         animeras via en registrerad vinkelvariabel — utan @property står den still,
         vilket bara ger en statisk färgring i äldre webbläsare. */
      @property --ca-rim-ang { syntax:'<angle>'; initial-value:0deg; inherits:false; }
      .ca-chat-panel::after {
        content:"";position:absolute;inset:0;z-index:0;pointer-events:none;
        border-radius:inherit;padding:2.4px;
        background:conic-gradient(from var(--ca-rim-ang),
          #a78bfa,#38bdf8,#22d3ee,#f472b6,#fbbf24,#a78bfa);
        -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
        mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);
        -webkit-mask-composite:xor;mask-composite:exclude;
        opacity:.9;filter:saturate(140%);
        animation:ca-chat-rim 9s linear infinite;
      }
      @keyframes ca-chat-rim { to { --ca-rim-ang:360deg; } }
      /* Innehållet över färgspelet — annars målas texten under pseudon */
      .ca-chat-panel > * { position:relative;z-index:1; }
      @keyframes ca-chat-aurora {
        0%   { transform:translate3d(-14%,-10%,0) rotate(0deg)   scale(1.10); }
        50%  { transform:translate3d(13%,9%,0)    rotate(16deg)  scale(1.34); }
        100% { transform:translate3d(-9%,14%,0)   rotate(-13deg) scale(1.16); }
      }
      @media (prefers-reduced-motion:reduce){
        .ca-chat-panel::before,.ca-chat-panel::after{ animation:none; }
      }
      /* Ribban skiftar färg i appens egen palett (#0f0c29 → #302b63 → #7c3aed → #f55036,
         samma toner som hero:n och splashen) i stället för att ligga still i en fast lila.
         Bandet är dubbelt så brett som rutan och panoreras — färgen vandrar, inget rör sig
         i layouten, och texten ovanpå står stilla. */
      .ca-chat-header {
        background:linear-gradient(110deg,
          rgba(15,12,41,0.92) 0%,rgba(48,43,99,0.88) 22%,rgba(109,40,217,0.82) 45%,
          rgba(167,139,250,0.62) 62%,rgba(245,80,54,0.55) 78%,rgba(48,43,99,0.88) 100%);
        background-size:220% 100%;
        animation:ca-chat-header-skift 14s ease-in-out infinite alternate;
        backdrop-filter:blur(10px) saturate(150%);-webkit-backdrop-filter:blur(10px) saturate(150%);
        border-bottom:1px solid rgba(196,181,253,0.22);
        box-shadow:inset 0 1px 0 rgba(255,255,255,0.16);
        color:#fff;padding:13px 16px;
        display:flex;align-items:center;justify-content:space-between;
        font-weight:700;font-size:14px;flex-shrink:0;gap:8px;
      }
      @keyframes ca-chat-header-skift {
        0%{background-position:0% 50%;}
        100%{background-position:100% 50%;}
      }
      /* Stillastående färg för den som bett om mindre rörelse — mitten av bandet, så
         ribban ser likadan ut som när animationen råkar stå still. */
      @media (prefers-reduced-motion:reduce){
        .ca-chat-header{animation:none;background-position:50% 50%;}
      }
      .ca-chat-header-title { display:flex;align-items:center;gap:8px; }
      /* ── Rubrikens bil ─────────────────────────────────────────────────────
         Lever med samtalet: vilar och vaggar i 3D, KÖR (hjul snurrar, vägen rullar,
         avgaser puffar) medan svaret tas fram, blinkar med strålkastarna när det är
         klart, tutar vid klick och vrider sig mot muspekaren. Knappen bär lutningen
         mot pekaren (--ca-ry/--ca-rx), SVG:n bär vaggningen — två olika element, så
         transformerna krockar inte. */
      .ca-hdr-bil {
        width:44px;height:34px;flex-shrink:0;padding:0;cursor:pointer;
        border-radius:11px;border:1px solid rgba(255,255,255,.22);
        background:radial-gradient(circle at 35% 25%,rgba(255,255,255,.28),rgba(255,255,255,.06) 60%,rgba(46,16,101,.25));
        box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 3px 10px rgba(20,6,50,.35);
        display:flex;align-items:center;justify-content:center;overflow:hidden;
        transform:perspective(140px) rotateY(var(--ca-ry,0deg)) rotateX(var(--ca-rx,0deg));
        transition:transform .25s ease-out,box-shadow .2s;
      }
      .ca-hdr-bil:hover{box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 0 14px rgba(254,240,138,.45);}
      .ca-hdr-bil:focus-visible{outline:2px solid #fef08a;outline-offset:2px;}
      .ca-hdr-bil svg{overflow:hidden;filter:drop-shadow(0 1.5px 1px rgba(20,6,50,.5));animation:ca-hdr-vagga 5s ease-in-out infinite;}
      @keyframes ca-hdr-vagga{0%,100%{transform:rotateY(-18deg);}50%{transform:rotateY(18deg);}}
      .ca-hdr-hjul{transform-box:fill-box;transform-origin:center;}
      .ca-hdr-kaross{transform-box:fill-box;transform-origin:50% 100%;}
      .ca-hdr-vag,.ca-hdr-rok,.ca-hdr-stral{opacity:0;}
      .ca-hdr-rok{transform-box:fill-box;transform-origin:center;}
      /* Kör: medan frågan väntar på svar */
      .ca-hdr-bil.ca-kor svg{animation:none;transform:none;}
      .ca-hdr-bil.ca-kor .ca-hdr-hjul{animation:ca-hdr-snurr .45s linear infinite;}
      .ca-hdr-bil.ca-kor .ca-hdr-kaross{animation:ca-hdr-skaka .3s ease-in-out infinite;}
      .ca-hdr-bil.ca-kor .ca-hdr-vag{opacity:1;animation:ca-hdr-vag .5s linear infinite;}
      .ca-hdr-bil.ca-kor .ca-hdr-rok{animation:ca-hdr-puff 1s ease-out infinite;}
      .ca-hdr-bil.ca-kor .ca-hdr-rok:nth-of-type(2){animation-delay:.5s;}
      @keyframes ca-hdr-snurr{to{transform:rotate(360deg);}}
      @keyframes ca-hdr-skaka{0%,100%{transform:translateY(0);}50%{transform:translateY(-.7px) rotate(-.6deg);}}
      @keyframes ca-hdr-vag{from{transform:translateX(0);}to{transform:translateX(-18px);}}
      @keyframes ca-hdr-puff{0%{opacity:.85;transform:translate(0,0) scale(.6);}100%{opacity:0;transform:translate(-7px,-4px) scale(1.8);}}
      /* Tut: hopp, snabba hjul, helljus */
      .ca-hdr-bil.ca-tuta .ca-hdr-kaross{animation:ca-hdr-hopp .7s cubic-bezier(.3,1.6,.5,1);}
      .ca-hdr-bil.ca-tuta .ca-hdr-hjul{animation:ca-hdr-snurr .35s linear 2;}
      .ca-hdr-bil.ca-tuta .ca-hdr-stral,.ca-hdr-bil.ca-svarat .ca-hdr-stral{animation:ca-hdr-blixt .8s ease-out;}
      .ca-hdr-bil.ca-tuta .ca-hdr-lampa,.ca-hdr-bil.ca-svarat .ca-hdr-lampa{animation:ca-hdr-lampa .8s ease-out;}
      @keyframes ca-hdr-hopp{0%{transform:none;}30%{transform:translateY(-3.5px) rotate(-4deg);}60%{transform:translateY(.6px) rotate(1.5deg);}100%{transform:none;}}
      @keyframes ca-hdr-blixt{0%,100%{opacity:0;}15%,55%{opacity:1;}35%{opacity:.15;}}
      @keyframes ca-hdr-lampa{0%,100%{fill:#fef08a;}15%,55%{fill:#fffef5;}35%{fill:#facc15;}}
      .ca-hdr-text{display:flex;flex-direction:column;line-height:1.15;min-width:0;}
      .ca-hdr-status{display:flex;align-items:center;gap:5px;font-size:10.5px;font-weight:600;color:rgba(255,255,255,.72);letter-spacing:.02em;}
      .ca-hdr-status b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .ca-hdr-status i{width:7px;height:7px;border-radius:50%;flex-shrink:0;background:#4ade80;box-shadow:0 0 0 0 rgba(74,222,128,.6);animation:ca-hdr-prick 2.2s ease-out infinite;}
      .ca-hdr-status[data-lage="tanker"] i{background:#fbbf24;--ca-prick:rgba(251,191,36,.6);animation-duration:1s;}
      .ca-hdr-status[data-lage="skriver"] i{background:#c4b5fd;--ca-prick:rgba(196,181,253,.6);animation-duration:1s;}
      @keyframes ca-hdr-prick{0%{box-shadow:0 0 0 0 var(--ca-prick,rgba(74,222,128,.6));}100%{box-shadow:0 0 0 7px rgba(0,0,0,0);}}
      @media (prefers-reduced-motion:reduce){
        .ca-hdr-bil,.ca-hdr-bil *,.ca-hdr-status i{animation:none!important;transition:none!important;}
      }
      .ca-chat-header-actions { display:flex;align-items:center;gap:6px; }
      .ca-chat-header-clear {
        background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);
        color:rgba(255,255,255,0.75);font-size:11px;font-weight:600;padding:3px 9px;
        border-radius:20px;cursor:pointer;transition:all .15s;white-space:nowrap;
      }
      .ca-chat-header-clear:hover { background:rgba(255,255,255,0.16);color:#fff; }
      .ca-chat-header-close {
        background:none;border:none;color:rgba(255,255,255,0.7);font-size:20px;
        cursor:pointer;padding:0 2px;line-height:1;transition:color .12s;
      }
      .ca-chat-header-close:hover { color:#fff; }
      .ca-chat-messages {
        flex:1;overflow-y:auto;padding:14px 12px;
        display:flex;flex-direction:column;gap:10px;
        background:transparent;min-height:0;
      }
      .ca-chat-messages::-webkit-scrollbar { width:4px; }
      .ca-chat-messages::-webkit-scrollbar-track { background:transparent; }
      .ca-chat-messages::-webkit-scrollbar-thumb { background:rgba(139,92,246,0.3);border-radius:4px; }
      .ca-chat-bubble {
        max-width:85%;padding:10px 13px;border-radius:14px;
        font-size:13px;line-height:1.6;word-break:break-word;
      }
      .ca-chat-bubble.bot {
        background:linear-gradient(150deg,rgba(255,255,255,0.07),rgba(255,255,255,0) 55%),
          rgba(30,24,60,0.58);
        backdrop-filter:blur(14px) saturate(150%);-webkit-backdrop-filter:blur(14px) saturate(150%);
        border:1px solid rgba(196,181,253,0.20);
        box-shadow:inset 0 1px 0 rgba(255,255,255,0.12);
        border-radius:4px 14px 14px 14px;align-self:flex-start;color:#e9d5ff;
      }
      .ca-chat-bubble.bot strong { color:#c4b5fd; }
      .ca-chat-bubble.bot ul { margin:6px 0 2px 16px;padding:0;display:flex;flex-direction:column;gap:3px; }
      .ca-chat-bubble.bot li { list-style:disc; }
      /* Tabeller i chatten (värdetappslistan m.fl.). Bubblan är smal, så tabellen får
         scrolla i sitt EGET spann — annars spiller den ut över kortkanten på mobil. */
      .ca-chat-table-wrap { overflow-x:auto;margin:8px 0 4px;-webkit-overflow-scrolling:touch; }
      .ca-chat-table { border-collapse:collapse;font-size:12px;width:100%;min-width:280px; }
      .ca-chat-table th {
        text-align:left;padding:5px 8px;white-space:nowrap;
        color:#c4b5fd;font-weight:700;font-size:10.5px;letter-spacing:0.04em;text-transform:uppercase;
        border-bottom:1px solid rgba(196,181,253,0.28);
      }
      .ca-chat-table td {
        padding:5px 8px;border-bottom:1px solid rgba(196,181,253,0.10);color:#e9d5ff;white-space:nowrap;
      }
      .ca-chat-table tbody tr:last-child td { border-bottom:none; }
      /* Första raden är den med störst värdetapp — den ska sticka ut, det är svaret. */
      .ca-chat-table tbody tr:first-child td { color:#fff;font-weight:600; }
      .ca-chat-bubble.user {
        background:linear-gradient(135deg,rgba(109,40,217,0.74),rgba(139,92,246,0.64));
        backdrop-filter:blur(14px) saturate(160%);-webkit-backdrop-filter:blur(14px) saturate(160%);
        border:1px solid rgba(196,181,253,0.32);
        box-shadow:inset 0 1px 0 rgba(255,255,255,0.20);
        color:#fff;border-radius:14px 14px 4px 14px;align-self:flex-end;
      }
      /* Egen bricka — med .01-bas skulle de här flyta ihop med sidan bakom */
      .ca-chat-quick {
        padding:10px 12px 4px;display:flex;flex-wrap:wrap;gap:7px;flex-shrink:0;
        background:rgba(12,9,32,0.42);border-top:1px solid rgba(196,181,253,0.16);
        backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);
      }
      /* Varje knapp bar sin egen ton ur appens palett, satt med --ton. Fyra likadana lila
         piller sa ingenting om vad de ledde till - fargen bar information nu. */
      .ca-chat-quick-btn {
        --ton:167,139,250;
        display:inline-flex;align-items:center;gap:6px;
        background:linear-gradient(145deg,rgba(var(--ton),0.20),rgba(var(--ton),0.09));
        border:1px solid rgba(var(--ton),0.42);color:#efe9ff;
        border-radius:20px;padding:6px 13px 6px 7px;font-size:12px;font-weight:600;
        cursor:pointer;white-space:nowrap;letter-spacing:.1px;
        box-shadow:0 2px 10px -6px rgba(var(--ton),0.9);
        transition:transform .15s ease,box-shadow .15s ease,border-color .15s ease,background .15s ease;
        backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);
      }
      /* Ikonen i en egen bricka - annars drunknar den i texten bredvid. */
      .ca-chat-quick-btn .ca-chat-quick-ik {
        display:inline-flex;align-items:center;justify-content:center;
        width:20px;height:20px;border-radius:50%;flex-shrink:0;font-size:11px;
        background:rgba(var(--ton),0.26);
      }
      .ca-chat-quick-btn:hover {
        background:linear-gradient(145deg,rgba(var(--ton),0.34),rgba(var(--ton),0.16));
        border-color:rgba(var(--ton),0.75);color:#fff;
        transform:translateY(-1px);box-shadow:0 6px 16px -7px rgba(var(--ton),1);
      }
      .ca-chat-quick-btn:active { transform:translateY(0); }
      .ca-chat-quick-btn:focus-visible { outline:2px solid rgba(var(--ton),0.9);outline-offset:2px; }
      @media(prefers-reduced-motion:reduce){.ca-chat-quick-btn{transition:none;}
        .ca-chat-quick-btn:hover{transform:none;}}
      .ca-chat-input-row {
        display:flex;gap:8px;padding:10px 12px;
        border-top:1px solid rgba(196,181,253,0.16);
        background:rgba(12,9,32,0.42);flex-shrink:0;
        backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);
      }
      .ca-chat-disclaimer {
        background:rgba(12,9,32,0.42);
        backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
      }
      .ca-chat-subbar { background:rgba(12,9,32,0.42);
        backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px); }
      .ca-chat-input {
        flex:1;border:1px solid rgba(196,181,253,0.26);border-radius:22px;
        padding:8px 14px;font-size:13px;outline:none;
        background:rgba(30,24,60,0.42);color:#f3e8ff;transition:border-color .15s,box-shadow .15s;
        box-shadow:inset 0 1px 0 rgba(255,255,255,0.10);
        backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);
      }
      .ca-chat-input::placeholder { color:rgba(196,181,253,0.35); }
      .ca-chat-input:focus { border-color:rgba(167,139,250,0.55);box-shadow:0 0 0 3px rgba(139,92,246,0.12); }
      .ca-chat-send {
        width:38px;height:38px;border-radius:50%;
        background:linear-gradient(135deg,#6d28d9,#8b5cf6);
        color:#fff;border:none;cursor:pointer;
        font-size:16px;display:flex;align-items:center;justify-content:center;
        flex-shrink:0;transition:all .15s;
        box-shadow:0 2px 10px rgba(109,40,217,0.4);
      }
      .ca-chat-send:hover { background:linear-gradient(135deg,#7c3aed,#a78bfa);box-shadow:0 4px 14px rgba(109,40,217,0.6); }
      .ca-chat-typing { display:flex;gap:4px;align-items:center;padding:4px 0; }
      .ca-chat-typing span {
        width:7px;height:7px;border-radius:50%;background:rgba(167,139,250,0.5);
        animation:ca-bounce .9s infinite;display:inline-block;
      }
      .ca-chat-typing span:nth-child(2) { animation-delay:.15s; }
      .ca-chat-typing span:nth-child(3) { animation-delay:.3s; }
      @keyframes ca-bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-6px)} }
      .ca-chat-cursor{display:inline-block;width:2px;height:13px;background:#c4b5fd;margin-left:2px;border-radius:1px;animation:ca-cursor-blink .55s steps(1) infinite;vertical-align:middle;}
      @keyframes ca-cursor-blink{0%,100%{opacity:1}50%{opacity:0}}
      .ca-chat-feedback{display:flex;gap:6px;margin-top:6px;padding-left:2px;align-items:center;}
      .ca-chat-thumb{background:none;border:1px solid rgba(139,92,246,0.2);color:rgba(196,181,253,0.38);font-size:12px;padding:2px 8px;border-radius:10px;cursor:pointer;transition:all .15s;line-height:1.5;}
      .ca-chat-thumb:hover{border-color:rgba(139,92,246,0.55);color:#c4b5fd;}
      .ca-chat-thumb.voted{border-color:rgba(139,92,246,0.7);color:#c4b5fd;background:rgba(139,92,246,0.1);}
      .ca-chat-retry{background:none;border:1px solid rgba(239,68,68,0.3);color:rgba(239,68,68,0.65);font-size:11px;font-weight:600;padding:4px 11px;border-radius:20px;cursor:pointer;margin-top:7px;display:inline-block;transition:all .15s;}
      .ca-chat-retry:hover{border-color:rgba(239,68,68,0.6);color:#ef4444;}
      /* ── Ljust glas: sätts av caChatSyncGlass när bakgrunden bakom panelen är ljus ── */
      .ca-chat-panel.ca-chat-onlight {
        background:
          linear-gradient(135deg,rgba(255,255,255,0.55),rgba(255,255,255,0.18) 48%),
          radial-gradient(120% 60% at 100% 0%,rgba(139,92,246,0.20),transparent 62%),
          radial-gradient(110% 55% at 0% 100%,rgba(167,139,250,0.18),transparent 68%),
          linear-gradient(160deg,rgba(255,255,255,0.01),rgba(243,240,255,0.01));
        border-color:rgba(109,40,217,0.22);
        box-shadow:0 24px 64px rgba(49,29,94,.22),0 0 60px rgba(139,92,246,.16),
          inset 0 1px 0 rgba(255,255,255,0.85),inset 0 0 0 1px rgba(255,255,255,0.35);
      }
      /* Ljust läge: samma färgspel men dämpat, annars konkurrerar det med den mörka texten */
      .ca-chat-panel.ca-chat-onlight::before { opacity:.52; }
      .ca-chat-panel.ca-chat-onlight::after { opacity:.8;filter:saturate(120%); }
      /* Ljus sida bakom panelen: samma skiftande band, men tätare toner så den vita texten
         i ribban håller kontrasten. background-size MÅSTE upprepas — background-kortformen
         ovanför nollställer den, och utan den står bandet still igen. */
      .ca-chat-onlight .ca-chat-header {
        background:linear-gradient(110deg,
          rgba(15,12,41,0.95) 0%,rgba(49,27,146,0.92) 24%,rgba(91,33,182,0.9) 48%,
          rgba(124,58,237,0.85) 66%,rgba(194,65,12,0.8) 82%,rgba(49,27,146,0.92) 100%);
        background-size:220% 100%;
        border-bottom-color:rgba(109,40,217,0.25);
      }
      .ca-chat-onlight .ca-chat-bubble.bot {
        background:linear-gradient(150deg,rgba(255,255,255,0.78),rgba(255,255,255,0.52));
        border-color:rgba(109,40,217,0.20);color:#3b0764;
        box-shadow:inset 0 1px 0 rgba(255,255,255,0.9);
      }
      .ca-chat-onlight .ca-chat-bubble.bot strong { color:#6d28d9; }
      .ca-chat-onlight .ca-chat-bubble.user {
        background:linear-gradient(135deg,rgba(91,33,182,0.88),rgba(124,58,237,0.78));
        border-color:rgba(255,255,255,0.35);
      }
      .ca-chat-onlight .ca-chat-quick,
      .ca-chat-onlight .ca-chat-input-row,
      .ca-chat-onlight .ca-chat-disclaimer,
      .ca-chat-onlight .ca-chat-subbar {
        background:rgba(255,255,255,0.58);border-top-color:rgba(109,40,217,0.16);
      }
      .ca-chat-onlight .ca-chat-quick-btn {
        background:rgba(255,255,255,0.80);border-color:rgba(109,40,217,0.30);color:#5b21b6;
      }
      .ca-chat-onlight .ca-chat-quick-btn:hover {
        background:rgba(139,92,246,0.30);color:#2e1065;border-color:rgba(109,40,217,0.5);
      }
      .ca-chat-onlight .ca-chat-input {
        background:rgba(255,255,255,0.66);border-color:rgba(109,40,217,0.24);color:#2e1065;
      }
      .ca-chat-onlight .ca-chat-input::placeholder { color:rgba(91,33,182,0.45); }
      .ca-chat-onlight .ca-chat-thumb { color:rgba(91,33,182,0.55);border-color:rgba(109,40,217,0.28); }
      .ca-chat-onlight .ca-chat-thumb:hover,
      .ca-chat-onlight .ca-chat-thumb.voted { color:#6d28d9;border-color:rgba(109,40,217,0.6); }
      .ca-chat-onlight .ca-chat-disclaimer { color:rgba(59,7,100,0.62) !important; }
      /* Inline-stilen på prenumerationsknappen är mörk — ljust läge behöver !important */
      .ca-chat-onlight #ca-chat-subbtn {
        background:rgba(255,255,255,0.80) !important;color:#5b21b6 !important;
        border-color:rgba(109,40,217,0.30) !important;
      }
      .ca-chat-onlight .ca-chat-messages::-webkit-scrollbar-thumb { background:rgba(109,40,217,0.35); }
      @media(max-width:400px){
        .ca-chat-panel{width:calc(100vw - 16px);right:8px;bottom:92px;}
        .ca-chat-fab-wrap{right:12px;bottom:12px;}
        /* Bredvid knappen finns ingen plats kvar på en telefon — bubblan får lägga sig
           ovanför i stället, med hela skärmbredden minus marginalerna. */
        .ca-chat-hej{right:0;bottom:70px;max-width:calc(100vw - 36px);white-space:normal;
          border-radius:15px 15px 15px 4px;transform:translateY(10px) scale(.92);transform-origin:100% 0;}
      }
      /* ── Andra omgången: kvällsväg i rubriken, avatar vid svaren, trafikljus medan den tänker ── */
      .ca-chat-panel{width:420px;height:660px;max-height:calc(100vh - 124px);border-radius:24px;transform-origin:100% 100%;animation:ca-chat-oppna .42s cubic-bezier(.22,1.2,.36,1);}
      @keyframes ca-chat-oppna{from{opacity:0;transform:translateY(26px) scale(.9);}}
      .ca-chat-header{
        position:relative;min-height:92px;box-sizing:border-box;padding:12px 14px 22px;align-items:flex-start;overflow:hidden;border-bottom:0;
        animation:none;backdrop-filter:none;-webkit-backdrop-filter:none;
      }
      .ca-chat-panel .ca-chat-header{
        background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 420 92' preserveAspectRatio='none'%3E%3Cpath d='M0 64L60 48l48 12 62-26 70 28 54-16 58 16 68-20v60H0z' fill='%23542a78'/%3E%3Cpath d='M0 72c70-22 130-6 200-12s140-16 220 4v28H0z' fill='%23311a5e'/%3E%3C/svg%3E") 0 0/100% 100% no-repeat,
          radial-gradient(circle at 34px 27px,#fff0c9 0 11px,rgba(255,200,140,.75) 12px,rgba(255,150,110,.35) 44px,transparent 110px),
          linear-gradient(180deg,#3d2580 0%,#a8407f 38%,#ff9f7a 70%);
      }
      .ca-chat-header::before{content:"";position:absolute;left:0;right:0;bottom:0;height:18px;background:#17102f;border-top:2px solid rgba(255,214,170,.55);}
      .ca-chat-header::after{content:"";position:absolute;left:-60px;right:0;bottom:7px;height:3px;background:repeating-linear-gradient(90deg,#ffe6bf 0 26px,transparent 26px 60px);animation:ca-chat-linje 1.5s linear infinite;}
      @keyframes ca-chat-linje{to{transform:translateX(60px);}}
      .ca-chat-header>*{position:relative;z-index:1;}
      .ca-chat-header-title{align-items:flex-end;gap:12px;min-width:0;height:76px;margin-bottom:-18px;}
      .ca-hdr-bil,.ca-hdr-bil:hover{width:84px;height:60px;border:0;background:none;box-shadow:none;overflow:visible;}
      .ca-hdr-bil svg{width:84px;height:60px;}
      .ca-hdr-bil .ca-hdr-vag{display:none;}
      .ca-hdr-text{align-self:flex-start;padding-top:3px;font-size:18px;font-weight:800;letter-spacing:-.01em;text-shadow:0 1px 8px rgba(40,10,70,.7);}
      .ca-hdr-status{margin-top:4px;font-size:13px;color:#fff;letter-spacing:0;}
      .ca-hdr-status i{width:9px;height:9px;}
      #ca-chat-img-wrap{align-self:flex-start;margin:4px 0 0!important;width:58px!important;height:42px!important;border-radius:9px!important;box-shadow:0 0 0 2px rgba(255,255,255,.75);}
      #ca-chat-car-img{object-fit:cover!important;}
      .ca-chat-header-clear,.ca-chat-header-close{box-sizing:border-box;height:32px;border:0;border-radius:10px;background:rgba(28,12,58,.62);color:#fff;font-size:13px;padding:0 11px;}
      .ca-chat-header-close{width:32px;padding:0;font-size:15px;}
      .ca-chat-header-clear:hover,.ca-chat-header-close:hover{background:rgba(28,12,58,.9);}
      .ca-chat-messages{padding:16px 14px;gap:14px;}
      .ca-chat-bubble{font-size:14.5px;line-height:1.55;padding:12px 15px;border-radius:18px;}
      .ca-chat-messages>div{animation:ca-chat-in .38s cubic-bezier(.22,1,.36,1) backwards;}
      @keyframes ca-chat-in{from{opacity:0;transform:translateY(12px);}}
      .ca-chat-messages>div:has(>.bot){position:relative;padding-left:42px;}
      .ca-chat-messages>div:has(>.bot)::before{
        content:"";position:absolute;left:0;top:2px;width:33px;height:33px;border-radius:11px;box-shadow:0 3px 10px rgba(20,6,50,.45);
        background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 33 33'%3E%3Cpath d='M9 16l2.6-6.4h9.8L24 16' fill='%233b1f78' stroke='%23fff' stroke-width='1.8'/%3E%3Crect x='6' y='15' width='21' height='9' rx='3' fill='%23fff'/%3E%3Ccircle cx='10' cy='19' r='1.9' fill='%23fbbf24'/%3E%3Ccircle cx='23' cy='19' r='1.9' fill='%23fbbf24'/%3E%3Cpath d='M13.5 20.5q3 2 6 0' stroke='%235b21b6' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3Cpath d='M8 24v2.5M25 24v2.5' stroke='%2317102f' stroke-width='3.5' stroke-linecap='round'/%3E%3C/svg%3E") 0 0/100% 100%,linear-gradient(160deg,#ff9f7a,#8f3a80 60%,#5b2bb8);
      }
      .ca-chat-bubble.bot{max-width:100%;width:fit-content;box-sizing:border-box;border-radius:5px 18px 18px 18px;color:#f3edff;background:rgba(30,22,68,.82);}
      .ca-chat-bubble.bot strong{color:#ffc9a8;}
      .ca-chat-bubble.user{margin-left:auto;width:fit-content;max-width:82%;border-radius:18px 18px 5px 18px;border:0;background:linear-gradient(135deg,#7c3aed,#b83a78);box-shadow:0 6px 18px -8px rgba(190,60,130,.9);}
      .ca-chat-table{font-size:13px;}.ca-chat-table th{font-size:12.5px;letter-spacing:0;text-transform:none;}
      .ca-chat-typing{gap:7px;padding:5px 8px;margin:-2px -5px;border-radius:12px;background:#100a26;}
      .ca-chat-typing span{width:12px;height:12px;background:#ff5d5d;opacity:.2;animation:ca-chat-ljus 1.5s linear infinite;}
      .ca-chat-typing span:nth-child(2){background:#fbbf24;animation-delay:.5s;}
      .ca-chat-typing span:nth-child(3){background:#4ade80;animation-delay:1s;}
      @keyframes ca-chat-ljus{0%,33%{opacity:1;}38%,96%{opacity:.2;}100%{opacity:1;}}
      .ca-chat-quick{display:grid!important;grid-template-columns:1fr 1fr;gap:8px;padding:12px 12px 4px;}
      .ca-chat-quick[style*="none"]{display:none!important;}
      .ca-chat-quick-btn{min-height:46px;padding:7px 11px 7px 8px;border-radius:13px;font-size:13.5px;line-height:1.25;white-space:normal;text-align:left;gap:9px;}
      .ca-chat-quick-btn>span:last-child{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
      .ca-chat-quick-btn .ca-chat-quick-ik{width:32px;height:32px;border-radius:10px;font-size:16px;background:#251a55;}
      .ca-chat-quick-ik svg{width:20px!important;height:20px!important;}
      .ca-chat-input-row{padding:10px 12px;border-top:0;}
      .ca-chat-quick[style*="none"]~.ca-chat-subbar{border-top:1px solid rgba(196,181,253,.16);}
      .ca-chat-input{min-width:0;height:46px;box-sizing:border-box;border-radius:15px;font-size:16px;padding:0 15px;background:rgba(18,12,46,.72);}
      .ca-chat-input::placeholder{color:rgba(221,210,255,.72);}
      .ca-chat-send{width:46px;height:46px;border-radius:15px;background:linear-gradient(160deg,#ff9f7a,#c2456b 55%,#8f2f8f);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 4px 0 #5c1c50;}
      .ca-chat-send:hover{background:linear-gradient(160deg,#ffb08f,#d4527a 55%,#a03aa0);transform:translateY(-1px);box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 5px 0 #5c1c50;}
      .ca-chat-send:active{transform:translateY(3px);box-shadow:0 1px 0 #5c1c50;}
      .ca-chat-send svg{width:22px;height:22px;transition:transform .2s;}.ca-chat-send:hover svg{transform:translateX(2px);}
      .ca-chat-fab:focus-visible,.ca-chat-send:focus-visible,.ca-chat-header-clear:focus-visible,.ca-chat-header-close:focus-visible,.ca-chat-folj:focus-visible,.ca-chat-thumb:focus-visible{outline:3px solid #ffd9b0;outline-offset:2px;}
      .ca-chat-foljrad{display:flex;flex-wrap:wrap;gap:7px;margin-top:9px;}
      .ca-chat-folj{padding:8px 13px;border-radius:12px;border:1px solid rgba(255,180,150,.5);background:rgba(60,28,84,.78);color:#ffe3d3;font:600 13px/1.25 inherit;font-family:inherit;cursor:pointer;transition:background .15s,transform .15s;}
      .ca-chat-folj:hover{background:#8f3a80;color:#fff;transform:translateY(-1px);}
      .ca-chat-thumb{display:inline-flex;align-items:center;justify-content:center;width:34px;height:28px;padding:0;color:#cdbffb;background:rgba(30,22,68,.6);border-color:rgba(196,181,253,.3);}
      .ca-chat-thumb svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;}
      .ca-chat-thumb:last-child svg{transform:rotate(180deg);}
      .ca-chat-onlight .ca-chat-thumb{background:rgba(255,255,255,.8);color:#5b21b6;}
      .ca-chat-onlight .ca-chat-folj{background:rgba(255,255,255,.88);color:#7a2a5e;border-color:rgba(194,69,107,.5);}
      .ca-chat-onlight .ca-chat-bubble.bot strong{color:#8f2f6f;}
      .ca-chat-onlight .ca-chat-input{background:rgba(255,255,255,.86);}
      .ca-chat-onlight .ca-chat-input::placeholder{color:rgba(76,29,149,.72);}
      .ca-chat-bubble ul br{display:none;}
      .ca-chat-onlight .ca-chat-table th{color:#6b21a8;border-bottom-color:rgba(109,40,217,.35);}
      .ca-chat-onlight .ca-chat-table td,.ca-chat-onlight .ca-chat-table tbody tr:first-child td{color:#3b0764;border-bottom-color:rgba(109,40,217,.15);}
      body:has(.ca-chat-panel:not([style*="none"])) .ca-chat-fab-label{display:none;}
      @media(max-width:640px){.ca-chat-fab-label{display:none;}}
      @media(max-width:520px){
        .ca-chat-panel{left:8px;right:8px;top:max(8px,env(safe-area-inset-top));bottom:8px;width:auto;height:auto;max-height:none;border-radius:20px;}
        body:has(.ca-chat-panel:not([style*="none"])) .ca-chat-fab-wrap{display:none;}
        .ca-chat-quick-btn{font-size:13px;}
      }
      @media(prefers-reduced-motion:reduce){.ca-chat-panel,.ca-chat-header::after,.ca-chat-messages>div,.ca-chat-typing span{animation:none!important;}.ca-chat-typing span{opacity:1;}}
    `;
    document.head.appendChild(style);

    var root = document.createElement("div");
    root.innerHTML = `
      <div class="ca-chat-fab-wrap">
        <span class="ca-chat-fab-label">Fråga AI</span>
        <div class="ca-chat-fab-ring">
          <!-- Gnistorna är SVG, inte emoji (⚡⛽): WP gör emoji till <img> med olika utseende
               i varje webbläsare. Blixt = el, droppe = bensin — rådgivaren kan båda. -->
          <span class="ca-chat-spark"><svg viewBox="0 0 12 16" width="12" height="16"><defs><linearGradient id="caGnistaBlixt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fef9c3"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs><path d="M7.4 0 L1 9 L5.4 9 L4 16 L11 6.4 L6.6 6.4 Z" fill="url(#caGnistaBlixt)" stroke="#b45309" stroke-width=".6" stroke-linejoin="round"/></svg></span>
          <span class="ca-chat-spark"><svg viewBox="0 0 12 16" width="11" height="15"><defs><radialGradient id="caGnistaDroppe" cx="35%" cy="55%" r="70%"><stop offset="0" stop-color="#fff7ed"/><stop offset=".45" stop-color="#fbbf24"/><stop offset="1" stop-color="#c2410c"/></radialGradient></defs><path d="M6 .5 C6 .5 11 7 11 10.4 A5 5 0 0 1 1 10.4 C1 7 6 .5 6 .5 Z" fill="url(#caGnistaDroppe)" stroke="#9a3412" stroke-width=".6"/><ellipse cx="4.2" cy="10" rx="1.1" ry="1.8" fill="#fff" opacity=".6"/></svg></span>
          <span class="ca-chat-spark"><svg viewBox="0 0 12 16" width="12" height="16"><path d="M7.4 0 L1 9 L5.4 9 L4 16 L11 6.4 L6.6 6.4 Z" fill="url(#caGnistaBlixt)" stroke="#b45309" stroke-width=".6" stroke-linejoin="round"/></svg></span>
          <button class="ca-chat-fab" id="ca-chat-fab" title="Fråga bilrådgivaren">
            <svg viewBox="0 0 56 40" width="49" height="35" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <!-- 3D-BILEN (2026-09-29): samma recept som el-gubben i Elbilsladdning — pärlvit
                   lack med glans och skuggning i gradienterna, golvskugga under, och vridningen
                   i perspektiv sköts av CSS:en (.ca-chat-fab svg). -->
              <defs>
                <linearGradient id="caBilLack" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="42%" stop-color="#ece6ff"/><stop offset="100%" stop-color="#9f8fe0"/></linearGradient>
                <linearGradient id="caBilSkugga" x1="0" y1="0" x2="0" y2="1"><stop offset="55%" stop-color="#2e1065" stop-opacity="0"/><stop offset="100%" stop-color="#2e1065" stop-opacity=".38"/></linearGradient>
                <linearGradient id="caBilRuta" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c4b5fd"/><stop offset="55%" stop-color="#5b21b6"/><stop offset="100%" stop-color="#2e1065"/></linearGradient>
                <radialGradient id="caBilFalg" cx="38%" cy="32%" r="75%"><stop offset="0%" stop-color="#ffffff"/><stop offset="60%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/></radialGradient>
                <radialGradient id="caBilGolv" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000" stop-opacity=".5"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
                <radialGradient id="caBilSken" cx="0%" cy="50%" r="100%"><stop offset="0%" stop-color="#fef08a" stop-opacity=".8"/><stop offset="100%" stop-color="#fef08a" stop-opacity="0"/></radialGradient>
              </defs>
              <!-- golvskuggan -->
              <ellipse cx="28" cy="37.4" rx="23" ry="2" fill="url(#caBilGolv)"/>
              <!-- strålkastarens sken framför bilen -->
              <ellipse cx="52.5" cy="22.4" rx="4" ry="3" fill="url(#caBilSken)"/>
              <!-- karossen: lack + skuggning nedtill -->
              <path d="M4 27 Q4 21.2 10 20.2 L17 19.2 Q21.5 11.2 27.5 10.6 L35.5 10.6 Q41 11.2 45 18.6 L49.5 19.6 Q53 20.6 53 25 L53 29 Q53 31 51 31 L6 31 Q4 31 4 29 Z" fill="url(#caBilLack)" stroke="#7c6bc4" stroke-width=".7"/>
              <path d="M4 27 Q4 21.2 10 20.2 L17 19.2 Q21.5 11.2 27.5 10.6 L35.5 10.6 Q41 11.2 45 18.6 L49.5 19.6 Q53 20.6 53 25 L53 29 Q53 31 51 31 L6 31 Q4 31 4 29 Z" fill="url(#caBilSkugga)"/>
              <!-- glansen längs taket och axellinjen -->
              <path d="M19.5 17.6 Q23 12.4 27.8 11.9 L34.6 11.9" stroke="#fff" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".95"/>
              <path d="M8 22.4 Q18 20.9 30 20.9 L48 21.2" stroke="#fff" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".8"/>
              <path d="M7 25.6 L50.5 25.3" stroke="#7c6bc4" stroke-width=".5" fill="none" opacity=".55"/>
              <!-- rutorna, tonade, med en ljusreflex -->
              <path d="M19.2 19 Q22.6 13 27.6 12.6 L30.2 12.6 L30.2 19 Z" fill="url(#caBilRuta)"/>
              <path d="M32 12.6 L35.4 12.6 Q39.4 13.1 42.6 19 L32 19 Z" fill="url(#caBilRuta)"/>
              <path d="M23.5 18.4 L27.4 13.4 L28.8 13.4 L24.9 18.4 Z" fill="#fff" opacity=".45"/>
              <path d="M35.6 18.4 L38.3 13.8 L39.2 14.2 L36.8 18.4 Z" fill="#fff" opacity=".35"/>
              <!-- dörrhandtag och el-märket på dörren -->
              <rect x="33" y="21.4" width="3.2" height=".9" rx=".45" fill="#7c6bc4" opacity=".8"/>
              <path d="M25.6 21.2 L23.6 25.4 L25.4 25 L24.4 28.6 L27.4 23.8 L25.5 24.2 Z" fill="#facc15" stroke="#ca8a04" stroke-width=".35" stroke-linejoin="round"/>
              <!-- baklyse och strålkastare -->
              <rect x="3.8" y="21.8" width="2.4" height="2.6" rx="1" fill="#f43f5e"/>
              <rect class="ca-bot-lampa" x="49.6" y="21.2" width="3.4" height="2.4" rx="1.1" fill="#fef08a"/>
              <!-- hjulhusen -->
              <path d="M8.2 31 A6.8 6.8 0 0 1 21.8 31 Z" fill="#2e1065"/>
              <path d="M35.2 31 A6.8 6.8 0 0 1 48.8 31 Z" fill="#2e1065"/>
              <!-- hjulen: däck, blank fälg, nav och en glansbåge -->
              <circle cx="15" cy="31" r="5.6" fill="#17122e"/>
              <circle cx="15" cy="31" r="3.3" fill="url(#caBilFalg)"/>
              <circle cx="15" cy="31" r="1.1" fill="#475569"/>
              <path d="M11.2 29 A4.3 4.3 0 0 1 14 26.8" stroke="#fff" stroke-width=".6" fill="none" stroke-linecap="round" opacity=".5"/>
              <circle cx="42" cy="31" r="5.6" fill="#17122e"/>
              <circle cx="42" cy="31" r="3.3" fill="url(#caBilFalg)"/>
              <circle cx="42" cy="31" r="1.1" fill="#475569"/>
              <path d="M38.2 29 A4.3 4.3 0 0 1 41 26.8" stroke="#fff" stroke-width=".6" fill="none" stroke-linecap="round" opacity=".5"/>
            </svg>
          </button>
          <span class="ca-chat-halo"></span>
          <span class="ca-chat-wave"></span>
          <span class="ca-chat-wave"></span>
          <span class="ca-chat-wave"></span>
        </div>
        <div class="ca-chat-hej">👋 Hej! Berätta vad du söker — jag hittar rätt bil åt dig.</div>
      </div>
      <div class="ca-chat-panel" id="ca-chat-panel" style="display:none;">
        <div class="ca-chat-header">
          <div class="ca-chat-header-title">
            <div id="ca-chat-img-wrap" style="width:40px;height:28px;flex-shrink:0;border-radius:5px;overflow:hidden;background:rgba(255,255,255,.08);display:none;margin-right:6px">
              <img id="ca-chat-car-img" src="" alt="" style="width:100%;height:100%;object-fit:contain">
            </div>
            <button class="ca-hdr-bil" id="ca-hdr-bil" type="button" title="Tuta!" aria-label="Tuta på bilrådgivaren">
              <svg viewBox="0 0 56 40" width="38" height="27" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <!-- Rubrikens bil: samma kaross som knappens 3D-bil men med EGNA gradient-id:n.
                     Knappens SVG kan ligga i en display:none-förälder, och då slutar gradienter
                     som pekar dit att rita i flera webbläsare. -->
                <defs>
                  <linearGradient id="caHdrLack" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="42%" stop-color="#ece6ff"/><stop offset="100%" stop-color="#9f8fe0"/></linearGradient>
                  <linearGradient id="caHdrRuta" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c4b5fd"/><stop offset="55%" stop-color="#5b21b6"/><stop offset="100%" stop-color="#2e1065"/></linearGradient>
                  <radialGradient id="caHdrFalg" cx="38%" cy="32%" r="75%"><stop offset="0%" stop-color="#ffffff"/><stop offset="60%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#64748b"/></radialGradient>
                  <radialGradient id="caHdrSken" cx="0%" cy="50%" r="100%"><stop offset="0%" stop-color="#fef08a" stop-opacity=".95"/><stop offset="100%" stop-color="#fef08a" stop-opacity="0"/></radialGradient>
                </defs>
                <!-- vägen: syns bara när bilen "kör" (medan svaret tas fram) -->
                <g class="ca-hdr-vag"><path d="M-20 38.6 H-10 M-2 38.6 H8 M16 38.6 H26 M34 38.6 H44 M52 38.6 H62 M70 38.6 H80" stroke="rgba(255,255,255,.6)" stroke-width="1.1" stroke-linecap="round"/></g>
                <ellipse cx="28" cy="36.8" rx="22" ry="1.6" fill="#000" opacity=".35"/>
                <!-- avgaspuffar bakom bilen -->
                <circle class="ca-hdr-rok" cx="3" cy="29" r="1.8" fill="#e9e3ff"/>
                <circle class="ca-hdr-rok" cx="3" cy="29" r="1.4" fill="#e9e3ff"/>
                <!-- strålkastarljuset, blinkar vid tut och när svaret är klart -->
                <path class="ca-hdr-stral" d="M52 21 L56 15 L56 30 L52 24 Z" fill="url(#caHdrSken)"/>
                <g class="ca-hdr-kaross">
                  <path d="M4 27 Q4 21.2 10 20.2 L17 19.2 Q21.5 11.2 27.5 10.6 L35.5 10.6 Q41 11.2 45 18.6 L49.5 19.6 Q53 20.6 53 25 L53 29 Q53 31 51 31 L6 31 Q4 31 4 29 Z" fill="url(#caHdrLack)" stroke="#7c6bc4" stroke-width=".7"/>
                  <path d="M19.5 17.6 Q23 12.4 27.8 11.9 L34.6 11.9" stroke="#fff" stroke-width="1.1" fill="none" stroke-linecap="round"/>
                  <path d="M8 22.4 Q18 20.9 30 20.9 L48 21.2" stroke="#fff" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".8"/>
                  <path d="M19.2 19 Q22.6 13 27.6 12.6 L30.2 12.6 L30.2 19 Z" fill="url(#caHdrRuta)"/>
                  <path d="M32 12.6 L35.4 12.6 Q39.4 13.1 42.6 19 L32 19 Z" fill="url(#caHdrRuta)"/>
                  <path d="M23.5 18.4 L27.4 13.4 L28.8 13.4 L24.9 18.4 Z" fill="#fff" opacity=".45"/>
                  <path d="M25.6 21.2 L23.6 25.4 L25.4 25 L24.4 28.6 L27.4 23.8 L25.5 24.2 Z" fill="#facc15" stroke="#ca8a04" stroke-width=".35" stroke-linejoin="round"/>
                  <rect x="3.8" y="21.8" width="2.4" height="2.6" rx="1" fill="#f43f5e"/>
                  <rect class="ca-hdr-lampa" x="49.6" y="21.2" width="3.4" height="2.4" rx="1.1" fill="#fef08a"/>
                  <path d="M8.2 31 A6.8 6.8 0 0 1 21.8 31 Z" fill="#2e1065"/>
                  <path d="M35.2 31 A6.8 6.8 0 0 1 48.8 31 Z" fill="#2e1065"/>
                </g>
                <!-- hjulen har ekrar, annars syns det inte att de snurrar -->
                <g class="ca-hdr-hjul"><circle cx="15" cy="31" r="5.6" fill="#17122e"/><circle cx="15" cy="31" r="3.3" fill="url(#caHdrFalg)"/><path d="M15 27.9 V34.1 M11.9 31 H18.1" stroke="#64748b" stroke-width=".9"/><circle cx="15" cy="31" r="1.1" fill="#475569"/></g>
                <g class="ca-hdr-hjul"><circle cx="42" cy="31" r="5.6" fill="#17122e"/><circle cx="42" cy="31" r="3.3" fill="url(#caHdrFalg)"/><path d="M42 27.9 V34.1 M38.9 31 H45.1" stroke="#64748b" stroke-width=".9"/><circle cx="42" cy="31" r="1.1" fill="#475569"/></g>
              </svg>
            </button>
            <div class="ca-hdr-text">
              <span>Bilrådgivaren</span>
              <span class="ca-hdr-status" id="ca-hdr-status" data-lage="redo"><i></i><b>Redo att hjälpa</b></span>
            </div>
          </div>
          <div class="ca-chat-header-actions">
            <button class="ca-chat-header-clear" id="ca-chat-clear">Rensa</button>
            <button class="ca-chat-header-close" id="ca-chat-close" aria-label="Stäng chatten">✕</button>
          </div>
        </div>
        <div class="ca-chat-messages" id="ca-chat-messages"></div>
        <div class="ca-chat-quick" id="ca-chat-quick">
          <button class="ca-chat-quick-btn" data-q="Elbil eller laddhybrid — vad passar mig?">⚡ Elbil vs hybrid</button>
          <button class="ca-chat-quick-btn" data-q="Vilken bil ger bäst värde för pengarna?">💰 Bäst värde</button>
          <button class="ca-chat-quick-btn" data-q="Vilken begagnad bil är mest pålitlig?">🔧 Pålitlighet</button>
          <button class="ca-chat-quick-btn" data-q="Vad ska jag tänka på när jag köper begagnad bil?">📋 Köpguide</button>
        </div>
        <div class="ca-chat-subbar" id="ca-chat-subbar" style="display:flex;justify-content:flex-end;padding:6px 12px 0;">
          <button id="ca-chat-subbtn" type="button" style="background:rgba(46,32,92,0.66);border:1px solid rgba(167,139,250,0.5);color:#ddd0ff;border-radius:8px;padding:5px 11px;font-size:.72rem;font-weight:700;cursor:pointer;white-space:nowrap;">Info och prenumeration</button>
        </div>
        <div class="ca-chat-input-row">
          <input class="ca-chat-input" id="ca-chat-input" type="text" placeholder="Ställ en fråga om bilar…" autocomplete="off"/>
          <button class="ca-chat-send" id="ca-chat-send" aria-label="Skicka"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
        <div class="ca-chat-disclaimer" style="padding:0 14px 10px;font-size:12px;color:rgba(255,255,255,.72);line-height:1.3">
          AI-svar kan innehålla fel. Dubbelkolla viktiga fakta.
        </div>
      </div>
    `;
    document.body.appendChild(root);

    if (caChatHistory.length > 0) {
      document.getElementById("ca-chat-quick").style.display = "none";
      caChatHistory.forEach(function(m) {
        if (m.role === "user") caChatAppendUser(m.content);
        else if (m.role === "assistant") caChatAppendBot(m.content, false);
      });
      var msgsEl = document.getElementById("ca-chat-messages");
      msgsEl.scrollTop = msgsEl.scrollHeight;
      var labelEl = document.querySelector(".ca-chat-fab-label");
      if (labelEl) labelEl.textContent = "Fortsätt chatten";
    } else {
      caChatAppendBot("Hej! Jag hjälper dig hitta rätt bil — oavsett om det är bensin, diesel, hybrid eller elbil 🚗⚡ Välj ett ämne eller ställ en egen fråga!", false);
    }

    document.getElementById("ca-chat-fab").addEventListener("click", caChatToggle);
    document.getElementById("ca-chat-close").addEventListener("click", caChatToggle);
    document.getElementById("ca-chat-send").addEventListener("click", caChatSend);
    document.getElementById("ca-chat-clear").addEventListener("click", caChatClear);
    caHdrBilKoppla();
    document.getElementById("ca-chat-input").addEventListener("keydown", function(e) { if (e.key === "Enter") caChatSend(); });
    document.querySelectorAll(".ca-chat-quick-btn").forEach(function(btn) {
      btn.addEventListener("click", function() { caChatSendMessage(btn.dataset.q); });
    });
    var caSubBtn = document.getElementById("ca-chat-subbtn");
    if (caSubBtn) caSubBtn.addEventListener("click", caChatShowSubscriptionInfo);
  }

  // Hämtar aktuell status ur potten (peek, förbrukar inget) och uppdaterar demoräknaren
  // i sub-baren så en chattfråga syns räkna ner "N av 5 sökningar kvar i dag" — chatten
  // drar ur SAMMA pott som sökningarna, så den måste synas där.
  // limit + period skickas vidare: servern äger talet och perioden, baren ska inte gissa.
  function caChatRefreshSearchCounter() {
    if (typeof window.caUpdateSubBar !== 'function') return;
    var token = localStorage.getItem('ca_token');
    fetch(CA_CHAT_API + "/api/search-status", { headers: token ? { "Authorization": "Bearer " + token } : {} })
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(d){ if (d) window.caUpdateSubBar(d.subscriber, d.loggedIn, d.remaining, d.limit, d.period); })
      .catch(function(){});
  }

  // Statiskt info-kort — ingen AI/backend-anrop, räknas aldrig mot rate-limiten (alltid gratis)
  function caChatShowSubscriptionInfo() {
    var quick = document.getElementById("ca-chat-quick");
    if (quick) quick.style.display = "none";
    var msgs = document.getElementById("ca-chat-messages");
    var outer = document.createElement("div");
    var bubble = document.createElement("div");
    bubble.className = "ca-chat-bubble bot";
    bubble.innerHTML =
      '<div style="font-weight:800;margin-bottom:6px">💳 Prenumeration – 29 kr/mån</div>' +
      '<div style="font-size:.82rem;opacity:.85;margin-bottom:8px">Utan konto är tjänsterna begränsade (demoläge). Som prenumerant får du <b>allt obegränsat</b>:</div>' +
      '<div style="display:flex;flex-direction:column;gap:5px;font-size:.82rem">' +
        '<div>🚗 <b>AI Bilrådgivning</b> – obegränsad chatt och bilförslag</div>' +
        '<div>⚡ <b>AI EV Laddassistent</b> – obegränsad chatt, laddstationer och ruttplanering</div>' +
        '<div>⛽ <b>Bränslekostnadsberäkning</b> – obegränsade beräkningar</div>' +
      '</div>' +
      '<div style="font-size:.75rem;opacity:.6;margin-top:8px">Avbryt när som helst.</div>';
    var cta = document.createElement("button");
    cta.textContent = "Prenumerera – 29 kr/mån →";
    cta.style.cssText = "margin-top:10px;width:100%;background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;border:none;border-radius:9px;padding:9px 14px;font-size:.82rem;font-weight:800;cursor:pointer";
    cta.onclick = function() {
      if (window.caOpenSubscribe) window.caOpenSubscribe();
      else window.open(CA_CHAT_API + "/subscribe.html?from=bilradgivning", "_blank", "width=480,height=650,resizable=yes");
    };
    bubble.appendChild(cta);
    outer.appendChild(bubble);
    msgs.appendChild(outer);
    msgs.scrollTop = msgs.scrollHeight;
  }

  function caChatToggle() {
    var panel = document.getElementById("ca-chat-panel");
    var open = panel.style.display === "none";
    panel.style.display = open ? "flex" : "none";
    if (open) {
      // Lockropet har gjort sitt i samma stund chatten öppnas — en halo som fortsätter
      // pulsa bakom en öppen panel är bara brus.
      caChatVackt = true;
      caLugnaRadgivaren();
      caChatSyncGlass();
      // Startknapparna byggs HÄR och inte bara vid sidladdning: formuläret kan ha ändrats
      // sedan sidan öppnades, och det är formulärets nuvarande läge frågorna ska handla om.
      // Har man sökt avstår funktionen själv — då bär knapparna bilarna man fick.
      try { caChatStartChips(); } catch (e) {}
      document.getElementById("ca-chat-input").focus();
    }
  }

  // ── Rådgivaren vaknar när besökaren SER appen ─────────────────────────────────
  //
  // Knappen i hörnet sågs inte: den som inte redan visste att den fanns rullade förbi.
  // Uppvakningen är därför en sekvens — ringar som slår ut, bilen som kör in och
  // blinkar med strålkastaren, och en pratbubbla som säger vad den kan.
  //
  // Trigger är att FORMULÄRET faktiskt är i vy, inte att sidan laddat: på
  // /bilradgivning/ ligger appen under sidhuvud och rubrik, och en uppvakning som
  // spelas medan besökaren står i texten ovanför syns inte alls. IntersectionObserver
  // när den finns, annars en scrollyssnare. Splashen räknas som "ser inte appen" —
  // den täcker hela skärmen.
  var caChatVackt = false;

  function caLugnaRadgivaren() {
    var wrap = document.querySelector(".ca-chat-fab-wrap");
    if (wrap) wrap.classList.remove("ca-lockar", "ca-hej", "ca-vaknar");
  }

  function caMindreRorelse() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function caVackRadgivaren() {
    if (caChatVackt) return;
    var wrap = document.querySelector(".ca-chat-fab-wrap");
    if (!wrap) return;
    var panel = document.getElementById("ca-chat-panel");
    if (panel && panel.style.display !== "none") { caChatVackt = true; return; }
    caChatVackt = true;

    var lugnt = caMindreRorelse();
    wrap.classList.add("ca-lockar");
    if (!lugnt) {
      wrap.classList.add("ca-vaknar");
      setTimeout(function () { wrap.classList.remove("ca-vaknar"); }, 1900);
    }
    setTimeout(function () {
      var p = document.getElementById("ca-chat-panel");
      if (!p || p.style.display === "none") wrap.classList.add("ca-hej");
    }, lugnt ? 0 : 700);
    setTimeout(function () { wrap.classList.remove("ca-hej"); }, 9000);
  }

  function caBevakaAppenIVy() {
    var mal = document.getElementById("ca-wrap") || document.querySelector(".ca-grid");
    if (!mal) return;

    function kanske() {
      if (caChatVackt) return true;
      // Splashen täcker skärmen: appen är i DOM:en men syns inte.
      if (document.querySelector(".ca-splash")) return false;
      var r = mal.getBoundingClientRect();
      var synligt = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
      if (synligt < Math.min(220, r.height * 0.35)) return false;
      // Lite andrum efter att appen kommit i vy — bubblan ska inte krocka med att
      // sidan fortfarande rör sig.
      setTimeout(caVackRadgivaren, 600);
      return true;
    }

    if (kanske()) return;

    if (window.IntersectionObserver) {
      var obs = new IntersectionObserver(function () {
        if (kanske() && obs) obs.disconnect();
      }, { threshold: [0, 0.2, 0.4] });
      obs.observe(mal);
    }
    // Scrollyssnaren behövs ÄVEN med observer: splashen kan ligga kvar när appen
    // korsar tröskeln, och då avstår kanske() utan att observern rapporterar igen.
    var t = setInterval(function () { if (kanske()) clearInterval(t); }, 700);
    setTimeout(function () { clearInterval(t); }, 60000);
  }

  /* ── Adaptivt glas ──────────────────────────────────────────────────────────
     Panelen är genomskinlig, så texten måste följa det som råkar ligga bakom:
     mörk widget → ljus text på mörkt glas, ljus WP-sida → mörk text på ljust glas.
     Bakgrunden mäts genom att plocka elementen under tre punkter av panelen
     (pointer-events stängs av så elementFromPoint ser förbi panelen) och ta
     relativ luminans på första förfadern med en icke-transparent bakgrund. */
  function caChatBackdropLuminance(panel) {
    var r = panel.getBoundingClientRect();
    var pts = [[r.left + 14, r.top + 14], [r.left + r.width / 2, r.top + r.height / 2],
               [r.right - 14, r.bottom - 14]];
    var prev = panel.style.pointerEvents;
    panel.style.pointerEvents = "none";
    var sum = 0, n = 0;
    for (var i = 0; i < pts.length; i++) {
      var x = Math.max(1, Math.min(window.innerWidth - 2, pts[i][0]));
      var y = Math.max(1, Math.min(window.innerHeight - 2, pts[i][1]));
      var el = document.elementFromPoint(x, y);
      while (el) {
        var m = String(window.getComputedStyle(el).backgroundColor)
                  .match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/);
        if (m && (m[4] === undefined || parseFloat(m[4]) > 0.5)) {
          sum += (0.2126 * +m[1] + 0.7152 * +m[2] + 0.0722 * +m[3]) / 255;
          n++;
          break;
        }
        el = el.parentElement;
      }
    }
    panel.style.pointerEvents = prev;
    return n ? sum / n : 0;
  }

  var caGlassPending = false;
  function caChatSyncGlass() {
    var panel = document.getElementById("ca-chat-panel");
    if (!panel || panel.style.display === "none") return;
    try {
      panel.classList.toggle("ca-chat-onlight", caChatBackdropLuminance(panel) > 0.55);
    } catch (e) { /* mätningen får aldrig ta ner chatten */ }
  }
  function caChatSyncGlassSoon() {
    if (caGlassPending) return;
    caGlassPending = true;
    requestAnimationFrame(function () { caGlassPending = false; caChatSyncGlass(); });
  }
  window.addEventListener("scroll", caChatSyncGlassSoon, { passive: true });
  window.addEventListener("resize", caChatSyncGlassSoon);

  /*
   * Pipe-tabeller → riktig <table>.
   *
   * Tillagt 2026-08-18 för värdetappslistan: chatten har numera hela fyndtabellen i sin
   * kontext, och en fråga som "vilken elbil har tappat mest i värde?" besvaras bäst med
   * tabellen och inte med en uppräkning i löptext. Utan det här steget skrev modellen ut
   * pipe-tecken som blev en oläslig radsallad.
   *
   * Körs FÖRE radbrytningsersättningen — annars har raderna redan blivit <br> och går inte
   * att gruppera. Avgränsarraden (|---|---|) hoppas över.
   */
  function caChatTables(html) {
    var rader = html.split("\n");
    var ut = [], i = 0;
    function celler(rad) {
      return rad.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|").map(function (c) { return c.trim(); });
    }
    var arTabellrad = function (r) { return /^\s*\|.*\|\s*$/.test(r); };
    var arAvgransare = function (r) { return /^\s*\|[\s:|-]+\|\s*$/.test(r); };

    while (i < rader.length) {
      if (arTabellrad(rader[i]) && i + 1 < rader.length && arAvgransare(rader[i + 1])) {
        var rubriker = celler(rader[i]);
        i += 2;
        var kropp = [];
        while (i < rader.length && arTabellrad(rader[i])) { kropp.push(celler(rader[i])); i++; }
        var t = '<div class="ca-chat-table-wrap"><table class="ca-chat-table"><thead><tr>'
              + rubriker.map(function (h) { return "<th>" + h + "</th>"; }).join("")
              + "</tr></thead><tbody>"
              + kropp.map(function (r) {
                  return "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>";
                }).join("")
              + "</tbody></table></div>";
        ut.push(t);
      } else {
        ut.push(rader[i]);
        i++;
      }
    }
    return ut.join("\n");
  }

  function caChatMarkdown(text) {
    var html = text
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>");
    html = caChatTables(html);
    return html
      .replace(/^[-•]\s+(.+)$/gm, "<li>$1</li>")
      .replace(/^\d+\.\s+(.+)$/gm, "<li>$1</li>")
      .replace(/(<li>[\s\S]*<\/li>)/, "<ul>$1</ul>")
      // Radbrytningar sist, och inte inne i en tabell — <br> mellan <tr> ger tomrum i tabellen
      .replace(/\n(?![^<]*<\/t[dhr]>)/g, "<br>")
      .replace(/(<\/div>)<br>/g, "$1");
  }

  function caChatAppendBot(text, animate) {
    if (window.caKmTillMil) text = window.caKmTillMil(text);
    var msgs = document.getElementById("ca-chat-messages");
    var outer = document.createElement("div");
    var bubble = document.createElement("div");
    bubble.className = "ca-chat-bubble bot";
    outer.appendChild(bubble);
    msgs.appendChild(outer);
    msgs.scrollTop = msgs.scrollHeight;
    if (animate !== false && text.length > 0) {
      var i = 0;
      var speed = Math.max(6, Math.min(20, 2600 / text.length));
      (function tick() {
        i += 3;
        if (i >= text.length) {
          bubble.innerHTML = caChatMarkdown(text);
          caAddFeedback(outer);
          msgs.scrollTop = msgs.scrollHeight;
        } else {
          bubble.textContent = text.slice(0, i);
          var cur = document.createElement("span"); cur.className = "ca-chat-cursor";
          bubble.appendChild(cur);
          msgs.scrollTop = msgs.scrollHeight;
          setTimeout(tick, speed);
        }
      })();
    } else {
      bubble.innerHTML = caChatMarkdown(text);
      if (animate !== false) caAddFeedback(outer);
    }
    return outer;
  }

  function caAddFeedback(outer) {
    var fb = document.createElement("div"); fb.className = "ca-chat-feedback";
    fb.innerHTML = '<button class="ca-chat-thumb" aria-label="Bra svar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H3.5v-9zM7 11l4-8a2.5 2.5 0 0 1 2.5 2.5V9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"/></svg></button><button class="ca-chat-thumb" aria-label="Dåligt svar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H3.5v-9zM7 11l4-8a2.5 2.5 0 0 1 2.5 2.5V9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"/></svg></button>';
    fb.querySelectorAll(".ca-chat-thumb").forEach(function(btn) {
      btn.addEventListener("click", function() {
        fb.querySelectorAll(".ca-chat-thumb").forEach(function(b) { b.classList.remove("voted"); });
        btn.classList.add("voted");
        setTimeout(function() { fb.innerHTML = '<span style="font-size:13px;opacity:.8">Tack!</span>'; }, 350);
      });
    });
    outer.appendChild(fb);
  }

  function caChatAppendUser(text) {
    var msgs = document.getElementById("ca-chat-messages");
    var div = document.createElement("div");
    div.innerHTML = '<div class="ca-chat-bubble user">' + text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;") + '</div>';
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
  }

  function caChatClear() {
    caChatHistory = [];
    try { localStorage.removeItem("ca-chat"); } catch(e) {}
    var msgs = document.getElementById("ca-chat-messages");
    msgs.innerHTML = "";
    document.getElementById("ca-chat-quick").style.display = "flex";
    caChatAppendBot("Hej! Jag hjälper dig hitta rätt bil — oavsett om det är bensin, diesel, hybrid eller elbil 🚗⚡ Välj ett ämne eller ställ en egen fråga!", false);
  }

  function caChatSend() {
    var input = document.getElementById("ca-chat-input");
    var msg = input.value.trim();
    if (!msg) return;
    input.value = "";
    caChatSendMessage(msg);
  }

  function caAddFollowupChips(text, outer) {
    var lower = text.toLowerCase();
    var chips = [];
    if (/elbil|ev|electric/.test(lower))                 chips.push("Elbil eller laddhybrid?", "Räcker räckvidden?");
    else if (/begagnad|used/.test(lower))                chips.push("Vad ska jag kolla vid köp?", "Vilken år är bäst?");
    else if (/hybrid|phev/.test(lower))                  chips.push("Laddhybrid vs elhybrid?", "Hur mycket laddar jag?");
    else if (/bensin|diesel/.test(lower))                chips.push("Diesel eller bensin för pendling?", "Vad kostar det per mil?");
    if (/driftkostnad|försäkring|skatt/.test(lower) && chips.length < 2) chips.push("Vilken har lägst driftkostnad?");
    if (/pris|budget|kr/.test(lower) && chips.length < 2)               chips.push("Vad ger bäst värde för pengarna?");
    if (/suv|familj|barn/.test(lower) && chips.length < 2)              chips.push("Vilken SUV passar en familj?");
    if (chips.length === 0) chips = ["Elbil eller bensin — vad passar mig?", "Vilken bil är billigast att äga?"];
    var wrap = document.createElement("div");
    wrap.className = "ca-chat-foljrad";
    chips.slice(0, 3).forEach(function(chip) {
      var btn = document.createElement("button");
      btn.textContent = chip;
      btn.className = "ca-chat-folj";
      btn.onclick = function() { wrap.remove(); document.getElementById("ca-chat-input").value = chip; caChatSend(); };
      wrap.appendChild(btn);
    });
    outer.appendChild(wrap);
  }

  // ── Rubrikens bil: speglar samtalets läge ─────────────────────────────────
  var CA_HDR_TEXT = { redo: "Redo att hjälpa", tanker: "Letar bland bilarna…", skriver: "Skriver svar…" };
  var CA_HDR_TUT = ["Tut tut! 🚗", "Vroom! Vad letar du efter?", "Full tank och redo!",
    "Fråga om räckvidd, skatt eller bagage", "Jag jämför gärna två bilar åt dig"];
  var caHdrLageNu = "redo", caHdrTutTimer = null;

  function caHdrLage(lage) {
    caHdrLageNu = lage;
    var bil = document.getElementById("ca-hdr-bil");
    var status = document.getElementById("ca-hdr-status");
    if (!bil || !status) return;
    bil.classList.toggle("ca-kor", lage !== "redo");
    status.dataset.lage = lage;
    status.querySelector("b").textContent = CA_HDR_TEXT[lage];
  }

  // Tar bort och sätter tillbaka klassen så att animationen startar om även vid
  // snabba upprepade klick (samma klass två gånger i rad spelas annars inte).
  function caHdrBlinka(klass, ms) {
    var bil = document.getElementById("ca-hdr-bil");
    if (!bil) return;
    bil.classList.remove(klass);
    void bil.offsetWidth;
    bil.classList.add(klass);
    setTimeout(function () { bil.classList.remove(klass); }, ms);
  }

  function caHdrBilKoppla() {
    var bil = document.getElementById("ca-hdr-bil");
    var header = bil && bil.closest(".ca-chat-header");
    if (!bil || !header) return;
    bil.addEventListener("click", function () {
      caHdrBlinka("ca-tuta", 850);
      if (caHdrLageNu !== "redo") return; // pågående svar går före skämten
      var b = document.querySelector("#ca-hdr-status b");
      b.textContent = CA_HDR_TUT[Math.floor(Math.random() * CA_HDR_TUT.length)];
      clearTimeout(caHdrTutTimer);
      caHdrTutTimer = setTimeout(function () { if (caHdrLageNu === "redo") caHdrLage("redo"); }, 2600);
    });
    // Bilen vrider sig mot pekaren — bara med mus, på pekskärm finns ingen hovring.
    if (!window.matchMedia || !window.matchMedia("(hover:hover) and (pointer:fine)").matches || caMindreRorelse()) return;
    header.addEventListener("mousemove", function (e) {
      var r = bil.getBoundingClientRect();
      var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      bil.style.setProperty("--ca-ry", Math.max(-28, Math.min(28, dx / 6)) + "deg");
      bil.style.setProperty("--ca-rx", Math.max(-14, Math.min(14, -dy / 3)) + "deg");
    });
    header.addEventListener("mouseleave", function () {
      bil.style.setProperty("--ca-ry", "0deg");
      bil.style.setProperty("--ca-rx", "0deg");
    });
  }

  // Omslaget sköter bilens läge för ALLA utgångar ur samtalet (fel, 429, avbrott,
  // reservvägen utan strömning) — de returnerar var för sig och hade annars lämnat
  // bilen körande för evigt.
  async function caChatSendMessage(message) {
    caHdrLage("tanker");
    try {
      await caChatSendMessageInner(message);
    } finally {
      caHdrLage("redo");
      caHdrBlinka("ca-svarat", 850);
    }
  }

  async function caChatSendMessageInner(message) {
    document.getElementById("ca-chat-quick").style.display = "none";
    caChatAppendUser(message);
    caChatHistory.push({ role: "user", content: message });
    caSaveChatHistory();

    var mentionedCar = detectMentionedCar(message);
    var isAppearanceQ = /ser ut|utseende|bild|design|exteriör|looks|stilig|se ut|färg|form/i.test(message);
    if (mentionedCar) caChatSetCarImg(mentionedCar.title);

    var msgsEl = document.getElementById("ca-chat-messages");
    var typingDiv = document.createElement("div");
    typingDiv.innerHTML = '<div class="ca-chat-bubble bot"><div class="ca-chat-typing"><span></span><span></span><span></span></div></div>';
    msgsEl.appendChild(typingDiv);
    msgsEl.scrollTop = msgsEl.scrollHeight;

    var context = buildCarContext(message);
    var limited = caChatHistory.slice(-10);

    var resp;
    var caChatHeaders = { "Content-Type": "application/json" };
    var caChatToken = localStorage.getItem('ca_token');
    if (caChatToken) caChatHeaders["Authorization"] = "Bearer " + caChatToken; // inloggad → rätt pott (30/h)
    try {
      resp = await fetch(CA_CHAT_API + "/api/chat/stream", {
        method: "POST",
        headers: caChatHeaders,
        body: JSON.stringify({ messages: limited, context: context })
      });
    } catch (_) {
      typingDiv.remove();
      var errDiv = caChatAppendBot("Kunde inte nå bilrådgivaren — kontrollera anslutningen.", false);
      var btn = document.createElement("button"); btn.className = "ca-chat-retry"; btn.textContent = "↺ Försök igen";
      btn.onclick = function() { errDiv.remove(); caChatHistory.pop(); caSaveChatHistory(); caChatSendMessage(message); };
      errDiv.appendChild(btn);
      return;
    }

    typingDiv.remove();
    caChatRefreshSearchCounter(); // en chattfråga drog ur timpotten → synka demoräknaren i sub-baren

    if (resp.status === 429) {
      caChatAppendBot("Du har ställt för många frågor — vänta en minut och försök igen.", false);
      return;
    }
    if (!resp.ok) {
      var errDiv2 = caChatAppendBot("Något gick fel (fel " + resp.status + ").", false);
      var btn2 = document.createElement("button"); btn2.className = "ca-chat-retry"; btn2.textContent = "↺ Försök igen";
      btn2.onclick = function() { errDiv2.remove(); caChatHistory.pop(); caSaveChatHistory(); caChatSendMessage(message); };
      errDiv2.appendChild(btn2);
      return;
    }

    // Fallback for browsers without streaming support
    if (!resp.body || typeof resp.body.getReader !== "function") {
      try {
        var fb = await fetch(CA_CHAT_API + "/api/chat", {
          method: "POST", headers: caChatHeaders,
          body: JSON.stringify({ messages: limited, context: context })
        });
        var fbData = await fb.json();
        var fbReply = fbData.reply || fbData.error || "Inget svar.";
        caChatHistory.push({ role: "assistant", content: fbReply });
        caSaveChatHistory();
        var fbOuter = caChatAppendBot(fbReply, true);
        caAddFollowupChips(fbReply, fbOuter);
      } catch (_) { caChatAppendBot("Kunde inte nå bilrådgivaren.", false); }
      return;
    }

    // Streaming bubble
    caHdrLage("skriver");
    var outer = document.createElement("div");
    var bubble = document.createElement("div");
    bubble.className = "ca-chat-bubble bot";
    outer.appendChild(bubble);
    msgsEl.appendChild(outer);

    var fullText = "";
    var reader = resp.body.getReader();
    var decoder = new TextDecoder();
    var buf = "";

    try {
      while (true) {
        var chunk = await reader.read();
        if (chunk.done) break;
        buf += decoder.decode(chunk.value, { stream: true });
        var lines = buf.split("\n");
        buf = lines.pop();
        for (var i = 0; i < lines.length; i++) {
          var trimmed = lines[i].trim();
          if (!trimmed.startsWith("data:")) continue;
          var data = trimmed.slice(5).trim();
          if (data === "[DONE]") break;
          try {
            var token = JSON.parse(data);
            if (token.startsWith("[ERR]")) throw new Error(token.slice(5));
            fullText += token;
            bubble.textContent = fullText;
            msgsEl.scrollTop = msgsEl.scrollHeight;
          } catch (parseErr) {
            if (parseErr.message && !parseErr.message.startsWith("JSON")) throw parseErr;
          }
        }
      }
    } catch (streamErr) {
      if (!fullText) {
        outer.remove();
        var errDiv3 = caChatAppendBot(streamErr.message || "Kunde inte nå bilrådgivaren.", false);
        var btn3 = document.createElement("button"); btn3.className = "ca-chat-retry"; btn3.textContent = "↺ Försök igen";
        btn3.onclick = function() { errDiv3.remove(); caChatHistory.pop(); caSaveChatHistory(); caChatSendMessage(message); };
        errDiv3.appendChild(btn3);
        return;
      }
    }

    bubble.innerHTML = caChatMarkdown(fullText);

    if (isAppearanceQ && mentionedCar && typeof window.caFetchOneImage === 'function') {
      var ts = Date.now();
      var iwId = 'ca-mi-' + ts, iId = 'ca-mii-' + ts;
      var imgWrap = document.createElement('div');
      imgWrap.id = iwId;
      imgWrap.style.cssText = 'display:none;margin-top:10px;height:90px;border-radius:8px;overflow:hidden;background:rgba(255,255,255,.04)';
      imgWrap.innerHTML = '<img id="' + iId + '" src="" alt="' + mentionedCar.title.replace(/"/g,'') + '" style="width:100%;height:100%;object-fit:contain">';
      bubble.appendChild(imgWrap);
      window.caFetchOneImage(mentionedCar.title, iwId, iId);
    }

    caAddFeedback(outer);
    caAddFollowupChips(fullText, outer);
    msgsEl.scrollTop = msgsEl.scrollHeight;

    caChatHistory.push({ role: "assistant", content: fullText });
    caSaveChatHistory();
  }

  window.caChatSetRecsContext = caChatSetRecsContext;
  initCaChat();
  caBevakaAppenIVy();
})();
