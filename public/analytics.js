/*
 * Analytics for helpytools.site. Files and text you put into tools are never sent anywhere.
 * Cloudflare Web Analytics (no cookies) is loaded by the page itself. This file handles Google Analytics,
 * which loads only after a visitor says yes, and never when the browser sends a Global Privacy Control signal.
 */
(function () {
  var KEY = 'helpytools:consent', ID = 'G-9S7C5DN72S';
  var box = document.querySelector('[data-consent]');
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function loadGA() {
    if (window.__helpyGA) return;
    window.__helpyGA = true;
    window['ga-disable-' + ID] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ID);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }
  function choose(v) {
    try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ }
    if (box) box.hidden = true;
    if (v === 'yes') loadGA(); else window['ga-disable-' + ID] = true;
  }
  var saved = read();
  if (navigator.globalPrivacyControl) window['ga-disable-' + ID] = true;
  else if (saved === 'yes') loadGA();
  else if (saved !== 'no' && box) box.hidden = false;
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-consent-yes],[data-consent-no],[data-consent-open]') : null;
    if (!t) return;
    if (t.hasAttribute('data-consent-open')) { if (box) { box.hidden = false; box.querySelector('button').focus(); } return; }
    choose(t.hasAttribute('data-consent-yes') ? 'yes' : 'no');
  });
})();
