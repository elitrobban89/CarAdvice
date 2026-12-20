/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
// Vilken app besökaren kom från, och vägen tillbaka dit. Delas av subscribe.html, success.html
// och cancel.html — de tre sidorna besökaren går igenom på väg till och från Stripe-kassan.
//
// Varför en egen fil (2026-12-14): flödet "Prenumerera → logga in → betala" stannade på
// Stripes tack-sida, framför allt på mobilen. Två fel samverkade:
//   1. "Stäng detta fönster" anropade bara window.close(). På mobilen är popupen en vanlig
//      flik, och efter turen via checkout.stripe.com vägrar webbläsaren ofta att stänga den —
//      knappen gjorde ingenting och det fanns ingen annan väg tillbaka.
//   2. Sidorna gissade appen ur document.referrer, men en annan domän får bara
//      "https://elitrobban.se/" som referrer, så Elbilsladdning blev "bilrådgivningen".
// Nu följer ?from= med hela vägen (även genom Stripe, se StripeService.returParam) och
// sparas i sessionStorage, och tillbaka-knappen går till appens adress när fliken inte går
// att stänga.
(function () {
  var APPAR = {
    elbilsladdning: { titel: 'Elbilsladdning', rubrik: 'Elbilsladdning', tillbaka: 'Elbilsladdning',
                      url: 'https://elitrobban.se/elbilsladdning/' },
    bransle:        { titel: 'Bränslekostnadsberäkning', rubrik: 'Bränslekostnads\u00ADberäkning', tillbaka: 'Bränslekostnads­beräkning',
                      url: 'https://elitrobban.se/branslekostnad-berakning/' },
    bilradgivning:  { titel: 'BilRådgivning', rubrik: 'BilRådgivning', tillbaka: 'bilrådgivningen',
                      url: 'https://elitrobban.se/bilradgivning/' }
  };

  function tolka(text) {
    text = (text || '').toLowerCase();
    if (text.indexOf('bransle') !== -1 || text.indexOf('bensinkost') !== -1) return 'bransle';
    if (text.indexOf('elbilsladdning') !== -1) return 'elbilsladdning';
    if (text.indexOf('bilradgivning') !== -1) return 'bilradgivning';
    return '';
  }

  var nyckel = '';
  try { nyckel = tolka(new URLSearchParams(location.search).get('from')); } catch (e) {}
  if (!nyckel) { try { nyckel = tolka(sessionStorage.getItem('ca_from')); } catch (e) {} }
  if (!nyckel) nyckel = tolka(document.referrer);
  if (!nyckel) nyckel = 'bilradgivning';
  try { sessionStorage.setItem('ca_from', nyckel); } catch (e) {}

  window.caKassaFran = nyckel;
  window.caKassaApp = APPAR[nyckel];

  // Stäng fliken om webbläsaren tillåter det (popup på datorn), annars gå till appen.
  // window.closed är fortfarande false när stängningen vägrades.
  window.caTillbaka = function () {
    try { if (window.opener && !window.opener.closed) window.opener.focus(); } catch (e) {}
    try { window.close(); } catch (e) {}
    setTimeout(function () { if (!window.closed) location.href = APPAR[nyckel].url; }, 300);
  };

  // Sätter "← Tillbaka till X" på varje element med data-tillbaka.
  function marke() {
    var els = document.querySelectorAll('[data-tillbaka]');
    for (var i = 0; i < els.length; i++) els[i].textContent = '← Tillbaka till ' + APPAR[nyckel].tillbaka;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', marke);
  else marke();
})();
