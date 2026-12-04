// Records clips of real play for --trailer and --video, with a log of every
// sound the game starts, so video.py can make an mp4 with its sound.
//
//   const cap = require('<skill>/scripts/video-capture.cjs');
//   const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
//   await cap.prepare(page);                 // before page.goto
//   await page.goto(url);
//   await cap.advance(page, 3);              // play on 3 s, no pictures (keys can be pressed between calls)
//   const clip = await cap.start(page, '.gamegen/video/clips/01-first-pond');
//   await clip.run(6, async (frame, seconds) => {      // 6 s at 30 fps, a picture a frame
//     if (frame === 15) await page.keyboard.press('ArrowRight');
//   });
//   await clip.end();                        // writes clip.json beside the frames
//
// The game's clock (timers, Date, performance.now, requestAnimationFrame) is
// held still and moved on exactly one frame at a time, so the video is smooth
// however slow the machine, and taking pictures never changes the run. CSS
// animations run on real time, so a CSS fade looks quicker in the video.
//
// Sound: a headless browser plays nothing that can be recorded, so the page
// keeps a log instead: every audio file the game starts (Web Audio buffers and
// <audio> elements), when in game time, from where in the file, how loud
// (the gains on its way to the speakers), looping or not, and when it stops.
// Sounds made in code (oscillators, buffers filled by hand) can't be mixed
// from a file: they're counted, as codeSounds.
'use strict';
const fs = require('fs');
const path = require('path');

const HOOK = String.raw`(() => {
  if (window.__video) return;
  const log = [], nodes = [], codeSounds = { n: 0 };
  const bufUrl = new WeakMap(), audioUrl = new WeakMap(), edges = new WeakMap(), elemNode = new WeakMap(), target = new WeakMap();
  window.__video = { log, codeSounds };
  const now = () => performance.now();
  // Which file each decoded buffer came from.
  const ab = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function () { const b = await ab.call(this); bufUrl.set(b, this.url); return b; };
  // Many games decode a copy (buf.slice(0)): the copy keeps the file's name.
  const slice = ArrayBuffer.prototype.slice;
  ArrayBuffer.prototype.slice = function (...a) {
    const r = slice.apply(this, a), u = bufUrl.get(this);
    if (u && r.byteLength === this.byteLength) bufUrl.set(r, u);
    return r;
  };
  const xhrLoad = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...a) {
    this.addEventListener('load', () => { if (this.response instanceof ArrayBuffer) bufUrl.set(this.response, this.responseURL); });
    return xhrLoad.apply(this, a);
  };
  const Ctx = window.BaseAudioContext || window.AudioContext;
  if (Ctx) {
    const decode = Ctx.prototype.decodeAudioData;
    Ctx.prototype.decodeAudioData = function (buf, ok, bad) {
      const url = bufUrl.get(buf);
      const done = (b) => { if (url && b) audioUrl.set(b, url); return b; };
      const p = decode.call(this, buf, ok && ((b) => ok(done(b))), bad);
      return p && p.then ? p.then(done) : p;
    };
    const mes = Ctx.prototype.createMediaElementSource;
    if (mes) Ctx.prototype.createMediaElementSource = function (el) { const n = mes.call(this, el); elemNode.set(el, n); return n; };
  }
  // The graph, to work out how loud each sound is when it starts.
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...a) {
    if (to instanceof AudioNode) { if (!edges.has(this)) edges.set(this, new Set()); edges.get(this).add(to); }
    return connect.call(this, to, ...a);
  };
  const disconnect = AudioNode.prototype.disconnect;
  AudioNode.prototype.disconnect = function (to, ...a) {
    if (to instanceof AudioNode) edges.get(this)?.delete(to); else if (to === undefined) edges.delete(this);
    return disconnect.call(this, to, ...a);
  };
  // A scheduled fade reads as its starting value. Games set a sound's whole
  // envelope at once (in, hold, out), at one moment of game time: its level
  // is the loudest value set at that moment.
  for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) {
    const f = AudioParam.prototype[m];
    if (f) AudioParam.prototype[m] = function (v, ...a) {
      const t = now(), was = target.get(this);
      target.set(this, was && was.at === t ? { at: t, v: Math.max(was.v, v) } : { at: t, v });
      return f.call(this, v, ...a);
    };
  }
  const level = (p) => (target.has(p) ? target.get(p).v : p.value);
  const gainTo = (node, seen = new Set()) => {
    if (node instanceof AudioDestinationNode) return 1;
    if (seen.has(node) || seen.size > 40) return 0;
    seen.add(node);
    let best = 0;
    for (const to of edges.get(node) || []) best = Math.max(best, gainTo(to, seen));
    seen.delete(node);
    return node instanceof GainNode ? best * level(node.gain) : best;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, duration) {
    const url = this.buffer && audioUrl.get(this.buffer);
    if (!url) { codeSounds.n++; return start.apply(this, arguments); }
    const e = { id: log.length, url, at: now(), delay: Math.max(0, when ? when - this.context.currentTime : 0), offset, duration: duration ?? null,
      loop: this.loop, loopStart: this.loopStart, loopEnd: this.loopEnd, rate: level(this.playbackRate), gain: gainTo(this), end: null };
    // No end from its 'ended' event: that comes on real time, and game time
    // runs slower while recording. A sound that just plays out is cut at its
    // file's end when mixed.
    log.push(e); nodes.push([e, this]);
    return start.apply(this, arguments);
  };
  const stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.stop = function (when = 0) {
    const hit = nodes.find(([, n]) => n === this);
    if (hit && hit[0].end === null) hit[0].end = now() + Math.max(0, when ? (when - this.context.currentTime) * 1000 : 0);
    return stop.apply(this, arguments);
  };
  if (window.OscillatorNode) {
    const os = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function () { codeSounds.n++; return os.apply(this, arguments); };
  }
  // <audio> elements.
  const playing = new Map();
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const url = this.currentSrc || this.src;
    if (url && !playing.has(this)) {
      const n = elemNode.get(this);
      const e = { id: log.length, url, at: now(), delay: 0, offset: this.currentTime || 0, duration: null, loop: this.loop, rate: this.playbackRate,
        gain: this.muted ? 0 : this.volume * (n ? gainTo(n) : 1), end: null };
      log.push(e); playing.set(this, e);
      // Playing out comes on real time (see above): only a pause the game
      // makes ends it in game time.
      const done = () => {
        if (e.end === null && !this.ended) e.end = now();
        playing.delete(this);
        this.removeEventListener('pause', done); this.removeEventListener('ended', done);
      };
      this.addEventListener('ended', done);
      this.addEventListener('pause', done);
    }
    return play.apply(this, arguments);
  };
  // A sound that started before its gain was connected: look again.
  window.__video.settle = () => { for (const [e, n] of nodes) if (e.gain === 0 && edges.has(n)) e.gain = gainTo(n); };
})();`;

const FPS = 30;

async function prepare(page) {
  await page.addInitScript(HOOK);
  const t = Date.now(); // today, so saves and dates on screen look right
  await page.clock.install({ time: t });
  await page.clock.pauseAt(t + 1000);
}

// Moves the game on `seconds` without pictures, a frame at a time. onFrame
// (optional) runs before each frame: press keys there.
async function advance(page, seconds, onFrame) {
  const frames = Math.round(seconds * FPS);
  for (let i = 0; i < frames; i++) {
    if (onFrame) await onFrame(i, i / FPS);
    await page.clock.runFor(Math.round(((i + 1) * 1000) / FPS) - Math.round((i * 1000) / FPS));
  }
}

async function start(page, dir, { quality = 90 } = {}) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const [t0, code0] = await page.evaluate(() => [performance.now(), window.__video ? window.__video.codeSounds.n : 0]);
  let frame = 0;
  const shot = async () => {
    await page.screenshot({ path: path.join(dir, String(frame).padStart(6, '0') + '.jpg'), type: 'jpeg', quality });
    frame++;
  };
  return {
    // Records `seconds` of play, a picture a frame.
    async run(seconds, onFrame) {
      const n = Math.round(seconds * FPS);
      for (let i = 0; i < n; i++) {
        if (onFrame) await onFrame(frame, frame / FPS);
        await shot();
        await page.clock.runFor(Math.round((frame * 1000) / FPS) - Math.round(((frame - 1) * 1000) / FPS));
      }
    },
    // Writes clip.json: the frames, and the sounds heard during the clip
    // (with music that started before it, from the right place), in seconds
    // from the clip's start.
    async end() {
      const { log, codeSounds, t1 } = await page.evaluate(() => {
        window.__video?.settle();
        return { log: window.__video ? window.__video.log : [], codeSounds: window.__video ? window.__video.codeSounds.n : 0, t1: performance.now() };
      });
      const sounds = log
        .filter((e) => e.at + e.delay * 1000 < t1 && (e.end === null || e.end > t0) && e.gain > 0)
        .map((e) => ({ url: e.url, start: (e.at - t0) / 1000 + e.delay, offset: e.offset, duration: e.duration,
          stop: e.end === null ? null : (e.end - t0) / 1000, loop: e.loop, loopStart: e.loopStart || 0, loopEnd: e.loopEnd || 0,
          rate: e.rate || 1, gain: e.gain }));
      const size = await page.evaluate(() => [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)]);
      const info = { fps: FPS, frames: frame, seconds: frame / FPS, size, sounds, codeSounds: codeSounds - code0 };
      fs.writeFileSync(path.join(dir, 'clip.json'), JSON.stringify(info, null, 1));
      return info;
    },
  };
}

module.exports = { prepare, advance, start, FPS };
