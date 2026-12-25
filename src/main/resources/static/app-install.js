/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
// Gör de tre WordPress-sidorna installerbara som appar på mobilen (2026-12-25).
//
// WordPress-sidorna har inget eget manifest, och en vanlig sida blir bara ett bokmärke med
// VäderKläders ikon. Den här filen länkar in rätt manifest och ikon efter sidans adress och
// visar en liten installationsknapp på mobil. Den laddas av skript som redan ligger på sidorna:
//   /bilradgivning/            car-advice-main.js
//   /elbilsladdning/           ev-charging.js
//   /branslekostnad-berakning/ bensinkostnad.js
//
// Manifesten ligger i static/app/ och läses över domängränsen, därför CORS på /app/** i
// WebConfig. start_url och scope är fulla adresser till elitrobban.se: de måste ha samma
// ursprung som sidan, annars vägrar Chrome installera.
(function () {
  'use strict';
  if (window.elitrobbanAppInstall) return;
  window.elitrobbanAppInstall = true;

  var BAS = 'https://caradvice.onrender.com/app/';
  var APPAR = {
    '/bilradgivning': { id: 'caradvice', namn: 'CarAdvice', farg: '#8b5cf6', text: '#ffffff' },
    '/elbilsladdning': { id: 'evladd', namn: 'EVLadd', farg: '#10b981', text: '#06251b' },
    '/branslekostnad-berakning': { id: 'branslekostnad', namn: 'Bränslekostnad', farg: '#fbbf24', text: '#231500' }
  };
  var app = APPAR[location.pathname.replace(/\/+$/, '')];
  if (!app) return;

  function lagg(tagg, attribut) {
    var e = document.createElement(tagg);
    Object.keys(attribut).forEach(function (k) { e.setAttribute(k, attribut[k]); });
    document.head.appendChild(e);
  }

  var installerad = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ||
                    navigator.standalone === true;
  var mobil = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  // iPadOS utger sig för att vara Mac, men en Mac har ingen pekskärm
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
            (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var STANGD = 'app_install_stangd_' + app.id;
  var VILA = 30 * 24 * 3600 * 1000; // stängd knapp kommer tillbaka efter 30 dagar

  function nyligenStangd() {
    try { return Date.now() - Number(localStorage.getItem(STANGD) || 0) < VILA; } catch (e) { return false; }
  }

  var ruta = null;
  function bort() { if (ruta && ruta.parentNode) ruta.parentNode.removeChild(ruta); ruta = null; }

  function visa(text, vidKlick) {
    if (ruta || installerad || !mobil || nyligenStangd()) return;
    ruta = document.createElement('div');
    ruta.id = 'app-install';
    ruta.style.cssText = 'position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9000;' +
      'display:flex;align-items:center;max-width:min(270px,calc(100vw - 110px));border-radius:14px;' +
      'box-shadow:0 6px 24px rgba(0,0,0,.4);font:600 14px/1.35 system-ui,sans-serif;background:' + app.farg + ';color:' + app.text;
    var knapp = document.createElement(vidKlick ? 'button' : 'div');
    knapp.textContent = text;
    knapp.style.cssText = 'all:unset;box-sizing:border-box;padding:12px 4px 12px 14px;min-height:44px;' +
      'display:flex;align-items:center;color:inherit;font:inherit;cursor:' + (vidKlick ? 'pointer' : 'default');
    if (vidKlick) { knapp.type = 'button'; knapp.addEventListener('click', vidKlick); }
    var kryss = document.createElement('button');
    kryss.type = 'button';
    kryss.setAttribute('aria-label', 'Stäng');
    kryss.textContent = '✕';
    kryss.style.cssText = 'all:unset;box-sizing:border-box;min-width:44px;min-height:44px;text-align:center;cursor:pointer;color:inherit;font:inherit';
    kryss.addEventListener('click', function () {
      try { localStorage.setItem(STANGD, String(Date.now())); } catch (e) { /* privat läge */ }
      bort();
    });
    ruta.appendChild(knapp);
    ruta.appendChild(kryss);
    document.body.appendChild(ruta);
  }

  // Lyssnaren först: händelsen kommer så fort Chrome har läst manifestet nedan.
  window.addEventListener('beforeinstallprompt', function (ev) {
    if (!mobil) return; // på datorn räcker webbläsarens egen ikon i adressfältet
    ev.preventDefault();
    visa('Installera ' + app.namn, function () { bort(); ev.prompt(); });
  });
  window.addEventListener('appinstalled', bort);

  // WordPress egen apple-touch-icon är VäderKläders; utan bytet får iPhone fel ikon.
  Array.prototype.forEach.call(document.querySelectorAll('link[rel="apple-touch-icon"]'), function (l) {
    l.parentNode.removeChild(l);
  });
  lagg('link', { rel: 'apple-touch-icon', href: BAS + app.id + '-180.png' });
  lagg('meta', { name: 'apple-mobile-web-app-title', content: app.namn });
  lagg('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  if (!document.querySelector('link[rel="manifest"]')) lagg('link', { rel: 'manifest', href: BAS + app.id + '.json' });

  // iPhone har ingen installationsfråga som en sida kan öppna, bara delningsmenyn.
  if (ios) {
    var tips = function () { visa('Installera ' + app.namn + ': tryck Dela och välj ”Lägg till på hemskärmen”'); };
    if (document.body) tips(); else document.addEventListener('DOMContentLoaded', tips);
  }
})();
