// load-retry.js: when the host refuses a file. GitHub Pages (and other hosts) now and then answer a request
// with an error (a 503, mostly just after an update, about 1 file in 100), and a game that loads many files
// would sit on its loading screen for ever over one of them. This asks again instead:
// - fetch() of the game's own files (data, models, sounds): up to 3 more tries, 0.5, 1 and 1.5 s apart;
// - pictures (an <img>, a new Image(), three.js's TextureLoader): up to 3 more tries, before the game hears
//   of the failure (a game that handles a picture that never comes still does, after the last try);
// - a code file or style sheet that doesn't come (a <script>, a module it imports, a <link>, or code the
//   game loads later with import() and doesn't catch a failure of): the page is
//   loaded again (what did arrive is cached), up to 3 times running without getting further, 12 in all;
//   then it says so, in plain words. A script marked data-optional (the Report a bug form's) is left be:
//   the game plays without it.
// Only the game's own files (the same origin), and only GET requests: nothing it sends is ever sent twice.
//
// Paste it whole into a <script> at the top of index.html's <head>, right after <meta charset>, before every
// <link> and <script> (web-target.md): inline, because a file holding it could be refused too. A game that
// starts its code with import() and catches a failure itself calls window.gameLoad.failed() there. Replace GAME-SLUG with the game's
// slug, and mark a script the game plays without data-optional (the Report a bug form, the notice for
// other devices, pwa.js). window.gameLoad.failed() shows the message (a game's own boot can call it when it gives up).
(function () {
  'use strict';
  var KEY = 'GAME-SLUG-load-tries', TRIES = 3;
  var own = function (url) { try { return new URL(url, location.href).origin === location.origin; } catch (e) { return false; } };
  var later = function (n) { return new Promise(function (r) { setTimeout(r, 500 * n); }); };

  // ---------------------------------------------------------------- fetch
  if (window.fetch) {
    var ask = window.fetch.bind(window);
    window.fetch = function (what, opts) {
      var url = typeof what === 'string' || what instanceof URL ? String(what) : what && what.url;
      var method = ((opts && opts.method) || (what && what.method) || 'GET').toUpperCase();
      if (!own(url) || method !== 'GET') return ask(what, opts);
      var n = 0;
      var go = function () {
        var again = function () { n++; return later(n).then(go); };
        return ask(what && what.clone ? what.clone() : what, opts).then(
          function (r) { return r.status >= 500 && n < TRIES ? again() : r; },
          function (e) { if (n < TRIES && !(e && e.name === 'AbortError')) return again(); throw e; });
      };
      return go();
    };
  }

  // ---------------------------------------------------------------- pictures
  // At its own element a capturing listener runs before onerror and the game's own listeners, so a retry
  // is made before the game hears of the failure, and the game only hears of the last one.
  var img = window.HTMLImageElement && Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  if (img && img.set) {
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true, enumerable: img.enumerable, get: img.get,
      set: function (v) {
        var el = this, url = String(v);
        if (!own(url) || /^(data|blob):/.test(url)) { el.__retry = null; return img.set.call(el, v); }
        el.__retry = { url: url, n: 0 };
        if (!el.__retryOn) {
          el.__retryOn = true;
          el.addEventListener('error', function (e) {
            var r = el.__retry;
            if (!r || r.n >= TRIES) return;
            e.stopImmediatePropagation();
            r.n++;
            var n = r.n;
            setTimeout(function () { if (el.__retry === r) img.set.call(el, r.url + (r.url.indexOf('?') < 0 ? '?' : '&') + 'retry=' + n); }, 500 * n);
          }, true);
        }
        return img.set.call(el, v);
      },
    });
  }

  // ---------------------------------------------------------------- code
  var done = false;
  // how far this load got: the game's own files that arrived (a load that got further than the last one
  // starts its count of tries again, so a long chain of modules can arrive a link at a time)
  function arrived() {
    try {
      return performance.getEntriesByType('resource').filter(function (e) {
        return own(e.name) && (e.responseStatus === undefined ? e.decodedBodySize > 0 : e.responseStatus > 0 && e.responseStatus < 400);
      }).length;
    } catch (e) { return 0; }
  }
  function failed() {
    if (done) return;
    done = true;
    var st = null;
    try { st = JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch (e) { /* can't count, so never loop */ }
    // the count is for this run of reloads: one that ended a minute ago (the game got going) starts afresh
    if (st && !(Date.now() - (st.at || 0) < 60000)) st = {};
    if (st) {
      st.at = Date.now();
      var got = arrived();
      if (got > (st.best || 0)) { st.best = got; st.tries = 0; }
      st.tries = (st.tries || 0) + 1; st.loads = (st.loads || 0) + 1;
      if (st.tries <= TRIES && st.loads <= 12) {
        try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* */ }
        setTimeout(function () { location.reload(); }, 800 * st.tries);
        return;
      }
    }
    try { sessionStorage.removeItem(KEY); } catch (e) { /* */ }
    var say = function () {
      var p = document.createElement('div');
      p.setAttribute('role', 'alert');
      p.style.cssText = 'position:fixed;left:50%;bottom:12%;transform:translateX(-50%);z-index:2147483647;max-width:min(90vw,520px);padding:12px 18px;border-radius:10px;background:rgba(20,20,28,0.88);color:#fff;font:600 16px/1.4 system-ui,sans-serif;text-align:center';
      p.textContent = 'Part of the game didn\u2019t arrive. Check your connection, then reload the page.';
      document.body.appendChild(p);
    };
    if (document.body) say(); else addEventListener('DOMContentLoaded', say);
  }
  // a script, a module it imports, or a style sheet of the game's own that didn't come
  addEventListener('error', function (e) {
    var t = e.target;
    if (!t || t === window) return;
    if (t.hasAttribute && t.hasAttribute('data-optional')) return;
    var tag = t.tagName, url = tag === 'SCRIPT' ? t.src : tag === 'LINK' && /stylesheet|modulepreload/.test(t.rel) ? t.href : '';
    if (url && own(url)) failed();
  }, true);
  // code loaded later with import(): a failure the game doesn't catch itself (each browser words it its own way)
  addEventListener('unhandledrejection', function (e) {
    var m = String((e.reason && e.reason.message) || e.reason || '');
    if (!/dynamically imported module|Importing a module script failed/i.test(m)) return;
    var u = (m.match(/(https?:\/\/\S+)/) || [])[1];
    if (!u || own(u)) failed();
  });
  window.gameLoad = { failed: failed };
})();
