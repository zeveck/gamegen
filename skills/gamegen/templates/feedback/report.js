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

  // The picture: the page as the player sees it, the game's canvases with the
  // HTML menus, titles and HUD on top, redrawn from a copy of the page (a
  // browser can't photograph itself without asking the player).
  const LONGEST = 1280;       // px: the form makes anything bigger smaller anyway
  const SKIP = /^(script|style|link|noscript|template|audio|iframe|source|gh-feedback)$/i;
  const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const png = (c) => new Promise((r) => c.toBlob(r, 'image/png'));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const dataUrl = (blob) => new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result); r.onerror = no;
    r.readAsDataURL(blob);
  });

  // Everything read from the page, in one go, so nothing that happens next (the
  // game pausing, the form opening) is in it. Nothing is fetched or drawn yet.
  function readPage() {
    const w = innerWidth, h = innerHeight, scale = Math.min(devicePixelRatio || 1, LONGEST / Math.max(w, h));
    const doc = document.implementation.createHTMLDocument('');   // copies here load and run nothing
    const html = document.documentElement, top = [], families = new Set();
    // Pictures go in once they're data: until then, a mark says where.
    const parts = [], marks = new Map();
    const part = (get) => `shot-part-${parts.push(get) - 1};`;
    const file = (url) => {
      if (!marks.has(url)) marks.set(url, part(async () => dataUrl(await (await fetch(url, { cache: 'force-cache' })).blob())));
      return marks.get(url);
    };
    const files = (css, base) => css.replace(/url\("?([^")]+)"?\)/g, (all, u) => (/^(data:|#)/.test(u) ? all : `url("${file(new URL(u, base).href)}")`));
    // A canvas, picture or video as it looks now, no bigger than it's shown.
    const still = (el) => {
      const W = el.naturalWidth || el.videoWidth || el.width, H = el.naturalHeight || el.videoHeight || el.height;
      const box = el.getBoundingClientRect(), k = Math.min(1, scale * Math.max(box.width / W, box.height / H));
      const c = sheet(W * k, H * k);
      c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
      return part(async () => dataUrl(await png(c)));
    };
    // Styles with a picture in them are written once, for every element that has them.
    const shared = new Map();
    // (What moves, scrolls, or is there again under another name is left out: this is most of the time it takes.)
    const names = [...getComputedStyle(html)].filter((p) => !/^(animation|transition|scroll|timeline|view-|--)|(^|-)(block|inline)(-|$)|-(start|end)-(start|end)-/.test(p));
    const styles = (cs, sel) => {
      let out = '';
      for (const p of names) {
        const v = cs.getPropertyValue(p);
        if (p === '-webkit-text-fill-color' && v === cs.color) continue;   // it would color placeholders too
        if (v.includes('url(') && !v.includes('url("#')) {
          const rule = `${p}:${v}`;
          shared.set(rule, [...(shared.get(rule) || []), sel]);
        } else out += `${p}:${v};`;
      }
      return out + 'animation:none;transition:none;';
    };
    let n = 0, rules = '';
    const copy = (el, dx, dy) => {
      if (el.nodeType === 3) return doc.createTextNode(el.data);
      if (el.nodeType !== 1 || SKIP.test(el.tagName)) return null;
      const svg = el instanceof SVGElement, cs = getComputedStyle(el);
      if (cs.display === 'none' && !svg) return null;
      // An open <dialog>, popover or full-screen element is above everything else: it goes last.
      const over = el !== html && el.matches(':is(:modal, :popover-open, :fullscreen)');
      const image = /^(img|canvas|video)$/i.test(el.tagName);
      const o = image ? doc.createElement('img') : /^(html|body)$/i.test(el.tagName) ? doc.createElement('div') : doc.importNode(el, false);
      if (image) o.setAttribute('src', call(still, el) || '');
      if (/^image$/i.test(el.tagName)) o.setAttribute('href', file(el.href.baseVal && new URL(el.href.baseVal, document.baseURI).href));
      // An icon's shared shapes (<symbol>, <defs>) take their color where they're used.
      if (!svg || !el.closest('symbol, defs')) {
        const id = ++n, sel = `[data-shot="${id}"]`;
        let css = styles(cs, sel);
        families.add(cs.fontFamily);
        if (/auto|scroll/.test(cs.overflowX + cs.overflowY)) css += 'overflow:hidden;';
        // Scrolled: a copy can't scroll, so what's inside is moved instead.
        if (over) dx = dy = 0;
        else if (cs.position === 'fixed') { dx = -scrollX; dy = -scrollY; }
        if (cs.position === 'sticky') css += `z-index:${cs.zIndex === 'auto' ? 1 : cs.zIndex};`;
        else if (dx || dy) {
          const [x, y = '0px'] = cs.translate && cs.translate !== 'none' ? cs.translate.split(' ') : ['0px'];
          css += `translate:calc(${x} - ${dx}px) calc(${y} - ${dy}px);`;
        }
        o.setAttribute('data-shot', id);
        o.setAttribute('style', css);
        if (!svg) for (const ps of ['::before', '::after']) {
          const c = getComputedStyle(el, ps);
          if (c.content && c.content !== 'none' && c.content !== 'normal') rules += `${sel}${ps}{${styles(c, sel + ps)}}`;
        }
      }
      // What's typed never shows, since reports can be public: the box stays, empty.
      const typed = el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && !/^(range|checkbox|radio|button|submit|reset|image)$/.test(el.type));
      if (el.tagName === 'INPUT') { o.setAttribute('value', typed ? '' : el.value); o.toggleAttribute('checked', el.checked); }
      if (el.tagName === 'OPTION') o.toggleAttribute('selected', el.selected);
      if (typed && el.value) o.removeAttribute('placeholder');
      if (!image && !typed) for (const k of el.childNodes) {
        const c = copy(k, el.scrollLeft, el.scrollTop);
        if (c) o.append(c);
      }
      if (over) {
        const back = doc.createElement('div');
        back.setAttribute('style', styles(getComputedStyle(el, '::backdrop'), '') + 'z-index:2147483647;');
        o.setAttribute('style', o.getAttribute('style') + 'z-index:2147483647;');
        top.push(back, o);
        return null;
      }
      return o;
    };
    const root = copy(html, 0, 0);
    root.append(...top);
    // The page's background is the body's when <html> has none, and covers it all.
    const plain = (s) => s.backgroundImage === 'none' && /^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor);
    const body = root.querySelector('[data-shot="2"]');
    if (plain(getComputedStyle(html)) && body) {
      const b = getComputedStyle(document.body);
      root.setAttribute('style', root.getAttribute('style') + [...b].filter((p) => p.startsWith('background')).map((p) => `${p}:${b.getPropertyValue(p)};`).filter((r) => !r.includes('url(')).join(''));
      for (const sels of shared.values()) if (sels.includes('[data-shot="2"]')) sels.push('[data-shot="1"]');
    }
    root.setAttribute('style', root.getAttribute('style') + `position:relative;margin:0;width:${w}px;height:${h}px;overflow:hidden;`);
    // The fonts in use, and the parts of sliders and boxes only a style sheet can reach.
    const used = [...families].join(), vars = getComputedStyle(html);
    for (const s of document.styleSheets) call(() => {
      for (const r of s.cssRules) {
        if (r instanceof CSSFontFaceRule) {
          if (used.includes(r.style.getPropertyValue('font-family').replace(/["']/g, ''))) rules += files(r.cssText, s.href || document.baseURI);
        } else if (/::(-webkit-slider|-moz-range|placeholder)/.test(r.selectorText)) {
          rules += r.cssText.replace(/var\((--[\w-]+)\)/g, (all, v) => vars.getPropertyValue(v) || all);
        }
      }
    });
    for (const [rule, sels] of shared) rules += `${sels.filter(Boolean).join() || 'none'}{${files(rule, document.baseURI)}}`;
    const css = doc.createElement('style');
    css.textContent = rules;
    root.prepend(css);
    return { w, h, scale, root, parts };
  }

  async function drawPage({ w, h, scale, root, parts }) {
    const got = await Promise.all(parts.map((get) => get().catch(() => '')));
    const page = new XMLSerializer().serializeToString(root).replace(/shot-part-(\d+);/g, (all, i) => got[i]);
    const c = sheet(w * scale, h * scale), g = c.getContext('2d');
    const im = new Image(), svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="0 0 ${w} ${h}"><foreignObject width="${w}" height="${h}">${page}</foreignObject></svg>`;
    const src = await dataUrl(new Blob([svg], { type: 'image/svg+xml' }));
    // (Not decode(): it waits for the screen, which a slow 3D game holds up.)
    await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = src; });
    // Twice: the first time, Safari leaves out the pictures inside.
    for (const ms of [0, 250]) {
      await wait(ms);
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0);
    }
    return c;
  }

  // A picture as a few pixels: enough to tell a blank one, or two the same.
  function tiny(im) {
    const g = sheet(64, 36).getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0, 64, 36);
    return g.getImageData(0, 0, 64, 36).data;
  }
  const blank = (look) => look.every((v, i) => Math.abs(v - look[i % 4]) < 3);
  // Some games give an empty canvas on a menu, or the first little icon they find.
  const useless = (im) => im.width < 64 || blank(tiny(im));
  const bitmap = (v) => Promise.resolve(v).then((b) => createImageBitmap(b)).catch(() => null);

  // What the page says, for a report that has no picture. Never what's typed
  // in a field: reports can be public.
  function words() {
    let out = '';
    const walk = document.createTreeWalker(document.body, 4 /* text */);
    while (out.length < 300 && walk.nextNode()) {
      const el = walk.currentNode.parentElement, t = flat(walk.currentNode.data);
      if (!t || el.closest('script, style, noscript, textarea, select, [contenteditable], gh-feedback')) continue;
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height || b.bottom <= 0 || b.right <= 0 || b.top >= innerHeight || b.left >= innerWidth) continue;
      if (el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) continue;
      out += `${t} `;
    }
    return flat(out.replace(/@/g, '')).slice(0, 300);
  }

  // The picture for a report opening now: the page (and, from a menu, the last
  // moment of play with it), else the game's own picture, else none.
  let shot = null;            // the one just taken, for the form about to open
  let frame = null;           // the game's own picture, taken with it
  let sending = () => {};     // Send was pressed: the game's own picture goes if the page's isn't ready
  let onPage = '';            // the page's words, until there's a picture
  function take() {
    // The last moment of play, if it's still that once the game has paused: else it's
    // from before (the game was quit from its pause menu, say), and pausing replaced it.
    const kept = pauseShot, last = () => (pauseShot === kept ? kept : null);
    const now = frame = call(hooks.grab);     // a 3D game draws a frame here, so its canvas can be read
    const page = call(readPage);
    onPage = call(words) || '';
    const late = Promise.race([wait(15000), new Promise((r) => { sending = () => setTimeout(async () => { if (await own) r(); }, 700); })]);
    const own = (async () => {
      await null;               // until the game has paused
      for (const v of [last(), now]) {
        const blob = await Promise.resolve(v).catch(() => null), im = blob && await bitmap(blob);
        if (!blob || (im && useless(im))) continue;
        onPage = '';
        return blob;
      }
      return null;
    })();
    const redraw = async () => {
      const c = await drawPage(page), look = tiny(c);
      if (blank(look)) return null;
      const play = last() && await bitmap(kept);
      if (!play || useless(play) || tiny(play).reduce((sum, v, i) => sum + Math.abs(v - look[i]), 0) / look.length < 2) return png(c);
      const k = Math.min(c.width / play.width, c.height / play.height), pw = play.width * k, ph = play.height * k, gap = 8;
      const tall = c.height > c.width;      // a phone held upright: side by side
      const both = tall ? sheet(c.width + gap + pw, c.height) : sheet(c.width, c.height + gap + ph), g = both.getContext('2d');
      g.drawImage(c, 0, 0);
      g.drawImage(play, tall ? c.width + gap : (c.width - pw) / 2, tall ? 0 : c.height + gap, pw, ph);
      return png(both);
    };
    return (async () => {
      const made = page && await Promise.race([redraw().catch(() => null), late]);
      if (made) onPage = '';
      return made || own;
    })();
  }

  // Opened from play: the picture first, before the game pauses (and its
  // snapshot() uses the same frame, not a second one).
  function openNow(fb) {
    shot = call(take);
    call(hooks.pause);          // the game pauses, if it still can
    fb.open?.();
    shot = null;
  }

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
    openNow(fb);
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
    openNow(fb);
  }
  if (typeof navigator !== 'undefined' && navigator.getGamepads) requestAnimationFrame(watchPad);

  let wired = false;
  function wire() {
    const fb = form();
    if (!fb || wired) return;
    wired = true;
    fb.getScreenshot = () => shot ?? take();
    fb.getContext = () => {
      const s = call(hooks.state) ?? {};
      sending();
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
        ...(onPage && { page: onPage }),     // only without a picture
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
    // Call as the game pauses, right after its last frame is drawn, so a report
    // from the pause menu shows the game too; and resumed() as it resumes.
    snapshot() { pauseShot = (shot && frame) ?? call(hooks.grab) ?? null; },
    resumed() { pauseShot = null; },
  };
})();
