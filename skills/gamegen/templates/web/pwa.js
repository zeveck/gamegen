// pwa.js: installing the game as an app, and updates. A plain script: load it with
// <script src="pwa.js"></script> (or import './pwa.js' from a module); it sets window.gamePwa.
// Replace GAME-SLUG with the game's slug (the same as in sw.js).
//
// Install: index.html's first script catches beforeinstallprompt and appinstalled before this
// loads (see web-target.md). Settings > App's "Install app" calls the browser's real install
// dialog from a tap, click or key press. iPhone and iPad have no such dialog: there Settings > App
// says how (Share, then Add to Home Screen).
//
// Updates: a new service worker installs in the background and waits (sw.js never skips waiting by
// itself). The game shows "Update ready: Restart" on calm screens only (title, menus, pause), never
// mid-play. Restart tells the worker to take over, then reloads once when it does. Checks run at
// launch, when the game comes back into view (at most every 30 minutes) and from Settings > App >
// Check for updates.
//
// The game calls gamePwa.registerWorker() once its first screen is up and that screen's sounds are
// in, so a first visit's offline copy never competes with the loading bar and reuses what the page
// already downloaded.
//
// Adapted from Down With the Dead (github.com/zeveck/down-with-the-dead), where it was first made.
(function () {
  'use strict';
  const SLUG = 'GAME-SLUG';
  const P = window.__pwa || (window.__pwa = {});
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const desktop = !!window.desktop; // the packaged desktop app: already local, nothing to install or update
  // a worker here: always on the web; on this machine only with ?sw (how the play-test checks it)
  const canWork = !desktop && 'serviceWorker' in navigator && (!local || new URLSearchParams(location.search).has('sw'));
  const THROTTLE = 30 * 60 * 1000, CHECKED_KEY = SLUG + '-update-checked', RELOAD_KEY = SLUG + '-update-reload';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const mq = (q) => { try { return matchMedia(q).matches; } catch { return false; } };
  // running as an installed app (a fullscreen manifest counts, but not a browser tab put in full screen)
  const standalone = () => !!navigator.standalone || mq('(display-mode: standalone)') || mq('(display-mode: minimal-ui)')
    || (mq('(display-mode: fullscreen)') && !document.fullscreenElement && !document.webkitFullscreenElement);
  const ua = navigator.userAgent || '';
  // iPhone, iPad (iPadOS says it's a Mac with touch) in Safari: no install API there
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const iosSafari = isIOS && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);

  function stored(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function store(k, v) { try { localStorage.setItem(k, v); } catch {} }

  const pwa = {
    // ---------------------------------------------------------------- install
    installed: false,
    // whether Settings > App is worth showing at all (never in the desktop app)
    showApp() { return !desktop && (canWork || this.canInstall() || this.iosHint() || this.state === 'dev'); },
    // the browser's install dialog is ready (and the game isn't already an app)
    canInstall() { return !desktop && !!P.bip && !this.installed && !standalone(); },
    // iPhone/iPad Safari, in a tab: Share, then Add to Home Screen
    iosHint() { return !desktop && iosSafari && !standalone() && !this.installed; },
    // only from a tap, click or key press: a controller press doesn't count as one to the browser,
    // so then it asks for a tap or a key
    async install() {
      const e = P.bip;
      if (!e) return false;
      try { await e.prompt(); }
      catch { this.notice('Tap, click or press a key on Install to add the game'); return false; }
      P.bip = null; // a prompt is used once; the browser may offer a new one later
      let choice = null;
      try { choice = await e.userChoice; } catch {}
      if (choice && choice.outcome === 'accepted') this.installed = true;
      return !!choice && choice.outcome === 'accepted';
    },

    // ---------------------------------------------------------------- updates
    // state: 'dev' (unstamped, or a local copy), 'idle', 'checking', 'current', 'offline', 'failed',
    // 'ready'; 'none' when this browser has no service workers (or in the desktop app)
    state: canWork ? 'idle' : local && !desktop ? 'dev' : 'none',
    version: null, // { version, built } from the worker serving this page
    get ready() { return this.state === 'ready'; },
    // Settings > App's version line: "Version: 13 Dec 2026 (0123abc)", "Dev build", or ''
    versionLine() {
      const v = this.version;
      if (this.state === 'dev' || (v && v.version === '__BUILD__')) return 'Dev build';
      if (!v) return this.state === 'none' ? '' : 'Version: checking...';
      const d = v.built && !/__/.test(v.built) ? new Date(v.built) : null;
      const when = d && !isNaN(d) ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` : null;
      const sha = String(v.version).slice(0, 7);
      return when ? `Version: ${when} (${sha})` : `Version: ${sha}`;
    },
    // What Check for updates shows: "Checking...", "You're up to date", "Update ready: Restart", ...
    statusLine() {
      return { checking: 'Checking...', current: "You're up to date", offline: "You're offline: try again later",
        failed: "Couldn't check: try again later", ready: 'Update ready: Restart' }[this.state] || '';
    },
    async check(manual = false) {
      const reg = this.reg;
      if (!reg || this.state === 'checking' || this.state === 'ready') return;
      this.state = 'checking';
      const t0 = performance.now();
      store(CHECKED_KEY, String(Date.now()));
      let next = 'current';
      try {
        if (navigator.onLine === false) throw new Error('offline');
        await reg.update();
        const w = reg.installing;
        if (w) await new Promise((res) => { const done = () => { if (w.state !== 'installing') res(); }; w.addEventListener('statechange', done); setTimeout(res, 30000); });
        if (reg.waiting && navigator.serviceWorker.controller) next = 'ready';
        else if (w && w.state === 'redundant') next = 'failed'; // a new version is there, and didn't all arrive
      } catch { next = navigator.onLine === false ? 'offline' : 'failed'; }
      // "Checking..." stays up long enough to read
      if (manual) await new Promise((r) => setTimeout(r, Math.max(0, 700 - (performance.now() - t0))));
      if (this.state !== 'ready') this.state = next;
    },
    // The waiting worker takes over; the page reloads once when it does. beforeReload: save first.
    restart(beforeReload) {
      const w = this.reg && this.reg.waiting;
      if (!w) { if (this.state === 'ready') this.state = 'idle'; return false; }
      this.restarting = true; this.beforeReload = beforeReload;
      w.postMessage({ type: 'SKIP_WAITING' });
      setTimeout(() => this.reloadOnce(), 4000); // in case controllerchange never comes
      return true;
    },
    reloadOnce() {
      if (this.reloaded) return;
      // never a loop: one update reload per 10 s, whatever happens
      let last = 0;
      try { last = Number(sessionStorage.getItem(RELOAD_KEY) || 0); } catch {}
      if (Date.now() - last < 10000) return;
      this.reloaded = true;
      try { sessionStorage.setItem(RELOAD_KEY, String(Date.now())); } catch {}
      try { if (this.beforeReload) this.beforeReload(); } catch {}
      location.reload();
    },

    // ---------------------------------------------------------------- notices
    // a short message the game shows on any screen but play ("Installed!")
    note: null,
    notice(text, secs = 2.5) { this.note = { text, until: performance.now() + secs * 1000 }; },
    currentNotice() { if (this.note && performance.now() > this.note.until) this.note = null; return this.note ? this.note.text : null; },

    // Register the worker (once) and follow it. Call when the first screen is up and its sounds are in.
    registerWorker() {
      if (!canWork || P.reg) return P.reg || null;
      P.reg = navigator.serviceWorker.register('sw.js');
      follow();
      return P.reg;
    },
    standalone,
  };

  // the worker's VERSION and build date, over a message channel
  function askVersion(worker) {
    return new Promise((res) => {
      if (!worker) { res(null); return; }
      const ch = new MessageChannel();
      const t = setTimeout(() => res(null), 3000);
      ch.port1.onmessage = (e) => { clearTimeout(t); res(e.data || null); };
      try { worker.postMessage({ type: 'VERSION' }, [ch.port2]); } catch { clearTimeout(t); res(null); }
    });
  }
  async function readVersion() {
    const v = await askVersion(navigator.serviceWorker && navigator.serviceWorker.controller);
    if (v) { pwa.version = v; if (v.version === '__BUILD__' && pwa.state !== 'ready') pwa.state = 'dev'; }
  }

  function follow() {
    const sw = navigator.serviceWorker;
    P.reg.then((reg) => {
      pwa.reg = reg;
      const watch = (w) => { if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller && reg.waiting) pwa.state = 'ready'; }); };
      if (reg.waiting && sw.controller) pwa.state = 'ready';
      watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      readVersion();
      if (pwa.state !== 'ready') pwa.check(); // at launch: the browser checks too, but this one tells us the answer
    }).catch(() => { pwa.state = local ? 'dev' : 'none'; });
    // a first visit: the worker takes the page over once it's in (no reload); after Restart, reload once
    sw.addEventListener('controllerchange', () => { if (pwa.restarting) pwa.reloadOnce(); else readVersion(); });
    // back in view after a while: check again (at most every 30 minutes)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !pwa.reg) return;
      if (Date.now() - Number(stored(CHECKED_KEY) || 0) >= THROTTLE) pwa.check();
    });
  }

  // ---------------------------------------------------------------- wiring
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); P.bip = e; });
  addEventListener('appinstalled', () => { P.bip = null; pwa.installed = true; pwa.notice('Installed!'); });
  if (P.installedEarly) pwa.installed = true;
  if (P.reg) follow(); // registered by the page already
  else if (canWork && navigator.serviceWorker.controller) readVersion(); // a repeat visit: the version line before the worker is registered again
  window.gamePwa = pwa;
  // for play-tests: everything Settings > App would show
  window.__pwaState = () => ({ state: pwa.state, version: pwa.version, line: pwa.versionLine(), status: pwa.statusLine(), canInstall: pwa.canInstall(), iosHint: pwa.iosHint(), showApp: pwa.showApp(), installed: pwa.installed, standalone: standalone() });
})();
