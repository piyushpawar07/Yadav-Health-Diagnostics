// Shows the privacy or terms page in the language the visitor chose on the main site
// (same storage key as frontend/src/i18n/index.ts), with buttons to switch.
(function () {
  var KEY = 'yadav_diagnostics_language';
  var TITLES = {
    privacy: { en: 'Privacy Policy | Yadav Health Diagnostics', mr: 'गोपनीयता धोरण | यादव हेल्थ डायग्नोस्टिक्स' },
    terms: { en: 'Terms of Service | Yadav Health Diagnostics', mr: 'सेवा अटी | यादव हेल्थ डायग्नोस्टिक्स' }
  };
  var page = /terms/.test(location.pathname) ? 'terms' : 'privacy';
  document.documentElement.classList.add('js');

  function show(lang) {
    if (lang !== 'mr') lang = 'en';
    document.querySelectorAll('[data-section]').forEach(function (el) {
      el.hidden = el.getAttribute('data-section') !== lang;
    });
    document.querySelectorAll('[data-lang]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lang') === lang));
    });
    document.documentElement.lang = lang;
    document.title = TITLES[page][lang];
  }

  var saved = 'en';
  try { saved = localStorage.getItem(KEY) || 'en'; } catch (e) { /* storage blocked: use English */ }
  show(saved);

  document.querySelectorAll('[data-lang]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var lang = btn.getAttribute('data-lang');
      try { localStorage.setItem(KEY, lang); } catch (e) { /* ignore */ }
      show(lang);
    });
  });
})();
