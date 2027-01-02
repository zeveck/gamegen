// seen-art.js: notes which of the game's pictures are really shown while it's
// played, so art that was made and never used can be found. The play-test
// loads it before the game (see "Art that's never shown" in
// references/playtest-guide.md), and unseen-art.py compares the two:
//
//   await page.addInitScript({ path: '<skill folder>/scripts/seen-art.js' }); // then load the page
//   await page.evaluate(() => window.__artSeen());
//
// It answers in lines: "drawn /assets/bo.webp", or "texture ..." for one handed
// to WebGL, which it can't follow further. Loading a picture isn't showing it:
// it counts once it's drawn on a canvas in the page (through any number of
// canvases in between: a flipped, tinted or cached copy), or is a visible
// <img>, SVG <image> or CSS picture. The notes outlast a reload, for as long
// as the tab is open.
//
// It can't see: drawing done in a worker; which part of a packed sheet was
// used (the sheet counts as one); whether something was drawn out of view, or
// under something else. A spare canvas used for one picture after another
// counts them all as shown, unless it's cleared or resized in between. <img>
// and CSS pictures are looked for about four times a second, so one that
// shows for an instant can be missed.
(() => {
  if (window.__artSeen) return;
  const KEY = '__artSeen', later = window.setTimeout.bind(window);
  const notes = new Set(); // "drawn /path" and "texture /path"
  const made = new WeakMap(); // a canvas, bitmap or blob -> the pictures in it
  const blobs = new Map(); // a blob: address -> the pictures in it

  const paths = new Map(); // worked out once for each address: games draw thousands a frame
  const files = (address) => {
    if (!address || address.startsWith('data:')) return [];
    if (address.startsWith('blob:')) return blobs.get(address) || [];
    if (!paths.has(address)) {
      let path = [];
      try { path = [decodeURIComponent(new URL(address, document.baseURI).pathname)]; } catch { /* not an address */ }
      paths.set(address, path);
    }
    return paths.get(address);
  };
  const inside = (source) => {
    if (source instanceof HTMLImageElement) return files(source.currentSrc || source.src);
    if (source instanceof SVGImageElement) return files(source.href.baseVal);
    return made.get(source) || [];
  };
  const note = (kind, list) => { for (const f of list) notes.add(`${kind} ${f}`); };
  const into = (canvas, source) => {
    if (canvas.isConnected) return note('drawn', inside(source));
    if (!made.has(canvas)) made.set(canvas, new Set());
    for (const f of inside(source)) made.get(canvas).add(f);
  };
  // Calls `watch` after the real thing. It never gets in the game's way.
  const after = (on, name, watch) => {
    const real = on?.[name];
    if (!real) return;
    on[name] = function (...args) {
      const result = real.apply(this, args);
      try { watch.call(this, result, ...args); } catch { /* the game goes on */ }
      return result;
    };
  };

  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D]) {
    after(C?.prototype, 'drawImage', function (_, source) { if (this.globalAlpha > 0) into(this.canvas, source); });
    after(C?.prototype, 'createPattern', function (_, source) { into(this.canvas, source); });
    after(C?.prototype, 'getImageData', function (data) { made.set(data, new Set(inside(this.canvas))); });
    after(C?.prototype, 'putImageData', function (_, data) { into(this.canvas, data); });
    after(C?.prototype, 'clearRect', function (_, x, y, w, h) { // all of it: what was there is gone
      if (!made.has(this.canvas)) return;
      const m = this.getTransform();
      if (!m.b && !m.c && x * m.a + m.e <= 0 && y * m.d + m.f <= 0 && (x + w) * m.a + m.e >= this.canvas.width && (y + h) * m.d + m.f >= this.canvas.height) made.delete(this.canvas);
    });
  }
  for (const C of [window.HTMLCanvasElement, window.OffscreenCanvas]) { // setting a size clears it too
    for (const side of C ? ['width', 'height'] : []) {
      const real = Object.getOwnPropertyDescriptor(C.prototype, side);
      Object.defineProperty(C.prototype, side, { ...real, set(v) { made.delete(this); real.set.call(this, v); } });
    }
  }
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    for (const name of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D']) {
      after(C?.prototype, name, (_, ...args) => { const s = args.find((a) => a && typeof a === 'object'); if (s) note('texture', inside(s)); });
    }
  }
  after(window, 'createImageBitmap', (coming, source) => { coming.then((b) => made.set(b, new Set(inside(source))), () => {}); });
  after(window.OffscreenCanvas?.prototype, 'transferToImageBitmap', function (b) { made.set(b, new Set(inside(this))); });
  after(window.ImageBitmapRenderingContext?.prototype, 'transferFromImageBitmap', function (_, b) { if (b) into(this.canvas, b); });
  after(Response.prototype, 'blob', function (coming) { coming.then((b) => made.set(b, new Set(files(this.url))), () => {}); });
  after(URL, 'createObjectURL', (address, source) => { blobs.set(address, [...inside(source)]); });

  const save = () => {
    try {
      for (const n of JSON.parse(sessionStorage.getItem(KEY) || '[]')) notes.add(n);
      sessionStorage.setItem(KEY, JSON.stringify([...notes]));
    } catch { /* no storage: the notes last until a reload */ }
  };
  const look = () => {
    for (const e of document.querySelectorAll('*')) {
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      if (e instanceof HTMLCanvasElement) note('drawn', inside(e)); // drawn on before it joined the page
      if (e instanceof HTMLImageElement || e instanceof SVGImageElement) {
        const r = e.getBoundingClientRect();
        if (r.width && r.height && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight) note('drawn', inside(e));
      }
      for (const part of [null, '::before', '::after']) {
        const s = getComputedStyle(e, part);
        if (part && s.content === 'none') continue;
        for (const css of [s.backgroundImage, s.borderImageSource, s.maskImage, s.listStyleImage, s.content, s.cursor]) {
          if (css?.includes('url(')) for (const [, u] of css.matchAll(/url\("?([^")]+)"?\)/g)) note('drawn', files(u));
        }
      }
    }
    save();
  };
  const again = () => {
    const from = performance.now();
    try { if (document.body) look(); } catch { /* the page is changing: next time */ }
    later(again, Math.max(250, (performance.now() - from) * 20)); // never more than a twentieth of the time
  };
  again();
  addEventListener('pagehide', save);

  window.__artSeen = () => { look(); return [...notes].sort().join('\n'); };
})();
