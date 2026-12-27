// report.js: the plumbing for a gamegen game's "Report a bug" (the
// gh-feedback form). Copy it into game/vendor/ unchanged and load it as a
// plain script before the game's code, so an error in the game can't stop it:
//   <script src="vendor/report.js"></script>
// The game then calls gameReport.setup({...}) with its own hooks (see
// gamegen's references/feedback.md).
(() => {
  'use strict';
  const form = () => document.getElementById('report');
  const hooks = {};
  let pauseShot = null;

  const flat = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
  const call = (f, ...a) => { try { return f?.(...a); } catch { return undefined; } };
  const stored = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

  // The last few errors, sent with the report.
  const errors = [];
  const keep = (m) => { errors.push(flat(m).slice(0, 200)); errors.splice(0, errors.length - 5); };
  addEventListener('error', (e) => keep(e.message));
  addEventListener('unhandledrejection', (e) => keep(e.reason?.message ?? e.reason));

  // Ctrl+Shift+F (or the game's own letter) opens the report from anywhere,
  // even when the game is stuck. e.code follows the key's position, so it
  // works on any keyboard layout; F alone never opens it.
  addEventListener('keydown', (e) => {
    if (!e.ctrlKey || !e.shiftKey || e.altKey || e.metaKey) return;
    if (e.code !== 'Key' + String(hooks.letter || 'F').toUpperCase()) return;
    const fb = form();
    if (!fb?.getAttribute('repo') || fb.isOpen) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    call(hooks.pause);          // the game pauses, if it still can
    fb.open?.();
  }, true);

  // Holding Create (standard button 8: View on Xbox, - on Nintendo) for a
  // second opens the report too, in a game with controller support (the form's
  // `gamepad` attribute): from anywhere, even mid-level. Read here, in its own
  // loop from the page's start, so it works when the game is stuck or never
  // started. Only standard controllers: on others, 8 may be any button.
  const HOLD = 1000;
  let heldSince = 0;
  function watchPad(now) {
    requestAnimationFrame(watchPad);
    const fb = form();
    if (!fb?.hasAttribute('gamepad')) return;
    let held = false;
    try { held = Array.from(navigator.getGamepads() || []).some((p) => p?.mapping === 'standard' && p.buttons[8]?.pressed); } catch {}
    if (!held) { heldSince = 0; return; }
    // -1: it's opened (or was held while open): nothing more until it's let go.
    if (heldSince === -1 || !fb.getAttribute('repo')) return;
    if (fb.isOpen) { heldSince = -1; return; }
    if (!heldSince) { heldSince = now; return; }
    if (now - heldSince < HOLD) return;
    heldSince = -1;
    call(hooks.pause);
    fb.open?.();
  }
  if (typeof navigator !== 'undefined' && navigator.getGamepads) requestAnimationFrame(watchPad);

  let wired = false;
  function wire() {
    const fb = form();
    if (!fb || wired) return;
    wired = true;
    fb.getScreenshot = () => pauseShot ?? call(hooks.grab);
    fb.getContext = () => {
      const s = call(hooks.state) ?? {};
      return {
        game: flat(hooks.game || document.title),
        address: location.origin + location.pathname,
        updated: document.lastModified,
        build: window.desktop ? `desktop app (${window.desktop.platform})` : 'web',
        browser: navigator.userAgent,
        // No @: "@2x" is somebody's GitHub name.
        screen: `${innerWidth}x${innerHeight}, ${devicePixelRatio}x`,
        input: flat(s.input),
        state: flat(JSON.stringify(s)),
        errors: errors.join(' | ') || 'none',
      };
    };
    // In the desktop app window.open returns nothing, which would read as blocked.
    if (window.desktop) fb.openLink = (url) => { window.open(url, '_blank'); return true; };
    // Electron has the speech API but no service behind it, so no Speak button there.
    if (window.desktop && fb.hasAttribute('voice')) fb.removeAttribute('voice');
    fb.addEventListener('gh-feedback:open', () => call(hooks.releaseAll));
    // iPhones won't type into a box the page's no-select styles reach.
    const css = document.createElement('style');
    css.textContent = 'gh-feedback { -webkit-user-select: text; user-select: text; touch-action: auto; }';
    document.head.append(css);
  }

  // Without waiting for the game: a report from one that never started still
  // has its details and errors.
  addEventListener('DOMContentLoaded', () => wire(), { once: true });

  window.gameReport = {
    // game: its name; key: its save-key prefix; visibility: 'on' or 'hidden';
    // letter: the shortcut's letter if not F; state(): the debug hook's state;
    // pause(): pause the usual way (taking the snapshot); grab(): a Promise of
    // the play canvas as a PNG Blob; releaseAll(): let go of held input.
    setup(o = {}) {
      Object.assign(hooks, o);
      const key = `${hooks.key || 'game'}-feedback`;
      const q = new URLSearchParams(location.search);
      if (q.has('feedback')) {
        try {
          if (q.get('feedback') === 'off') localStorage.removeItem(key);
          else localStorage.setItem(key, '1');
        } catch {}
      }
      hooks.remembered = () => stored(key) === '1';
      wire();
    },
    // Whether the menus show "Report a bug": call it each time they draw.
    shown() {
      if (!form()?.getAttribute('repo')) return false;
      if (hooks.visibility !== 'hidden') return true;
      return !window.desktop && !!call(hooks.remembered);
    },
    open() { form()?.open?.(); },
    close() { form()?.close?.(); },
    isOpen() { return !!form()?.isOpen; },
    // Call as the game pauses, right after its last frame is drawn, so the
    // report shows the game, not the pause menu; and resumed() as it resumes.
    snapshot() { pauseShot = call(hooks.grab) ?? null; },
    resumed() { pauseShot = null; },
  };
})();
