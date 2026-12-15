// Records clips of real play for --trailer and --video, with a log of every
// sound the game starts, so video.py can make an mp4 with its sound.
//
// Run it from Node with its own browser (not a playwright-cli session):
// playwright-core comes with playwright-cli, in
// $(npm root -g)/@playwright/cli/node_modules/playwright-core.
//
//   const { chromium } = require('<that folder>');
//   const cap = require('<skill>/scripts/video-capture.cjs');
//   const browser = await chromium.launch({ args: ['--no-sandbox'] });
//   const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
//   await cap.prepare(page);                 // before page.goto
//   await page.goto(url);
//   await cap.advance(page, 3);              // play on 3 s, no pictures (keys can be pressed between calls)
//   const clip = await cap.start(page, '.gamegen/video/clips/01-first-pond');
//   await clip.run(6, async (frame, seconds) => {      // 6 s at 30 fps, a picture a frame
//     // Hold keys across a few frames: a press() goes down and up before the
//     // game's next frame, so a game that reads held keys never sees it.
//     if (frame === 15) await page.keyboard.down('ArrowRight');
//     if (frame === 45) await page.keyboard.up('ArrowRight');
//   });
//   await clip.end();                        // writes clip.json beside the frames
//   await browser.close();
//
// The game's clock (timers, Date, performance.now, requestAnimationFrame) is
// held still and moved on exactly one frame at a time, so the video is smooth
// however slow the machine, and taking pictures never changes the run. CSS
// animations run on real time, so a CSS fade looks quicker in the video.
//
// Sound: a headless browser plays nothing that can be recorded. So the game
// is handed an offline audio engine (OfflineAudioContext) where it asks for
// an AudioContext, moved on in step with the clock: everything the game's
// Web Audio makes (files, sounds made in code, fades, its own volumes) is
// captured as it would sound, and each clip gets its own audio.wav. The
// game can't tell: it gets a context that says it's running. <audio>
// elements, and any game the offline engine won't run for, fall back to a
// log: every audio file the game starts, when in game time, from where in
// the file, how loud and looping, which video.py mixes from the files
// (sounds made in code then can't be heard: they're counted, as codeSounds).
'use strict';
const fs = require('fs');
const path = require('path');

const HOOK = String.raw`(() => {
  if (window.__video) return;
  const log = [], nodes = [], codeSounds = { n: 0 };
  const masters = new WeakSet(); // the offline engine's stand-in for the speakers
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
    if (node instanceof AudioDestinationNode || masters.has(node)) return 1;
    if (seen.has(node) || seen.size > 40) return 0;
    seen.add(node);
    let best = 0;
    for (const to of edges.get(node) || []) best = Math.max(best, gainTo(to, seen));
    seen.delete(node);
    return node instanceof GainNode ? best * level(node.gain) : best;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, duration) {
    if (isOffline(this.context)) return start.apply(this, arguments);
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
    OscillatorNode.prototype.start = function () { if (!isOffline(this.context)) codeSounds.n++; return os.apply(this, arguments); };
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
  // The offline engine, handed to the game for its AudioContext. A tap at
  // the end of its graph sends each 128-sample block out while a clip
  // records; audioTo() renders it up to the game's clock, a frame at a time.
  const RealCtx = window.AudioContext || window.webkitAudioContext;
  const RATE = 48000, MINUTES = window.__videoAudioMinutes || 15;
  let clipT0 = null; // game time the recording clip started, while one is
  const offline = [];
  const TAP = "class T extends AudioWorkletProcessor{process(i){const a=i[0];const l=a&&a[0]?a[0].slice():null;"
    + "this.port.postMessage({f:currentFrame,l,r:a&&a[1]?a[1].slice():l});return true}}registerProcessor('gg-tap',T)";
  if (RealCtx && window.OfflineAudioContext && window.AudioWorkletNode && !window.__videoLogOnly) {
    const oSuspend = OfflineAudioContext.prototype.suspend, oResume = OfflineAudioContext.prototype.resume;
    const Shim = function (opts) {
      let ctx;
      try { ctx = new OfflineAudioContext({ numberOfChannels: 1, length: Math.round(RATE * 60 * MINUTES), sampleRate: RATE }); }
      catch (err) { return new RealCtx(opts); }
      const o = { ctx, t0: now(), rendered: 0, started: false, last: -1, rec: null, want: null, res: null };
      const realDest = ctx.destination, master = ctx.createGain();
      masters.add(master);
      Object.defineProperty(ctx, 'destination', { value: master });
      Object.defineProperty(master, 'maxChannelCount', { value: 2 });
      Object.defineProperty(ctx, 'state', { get: () => 'running' });
      Object.assign(ctx, { resume: () => Promise.resolve(), suspend: () => Promise.resolve(), close: () => Promise.resolve(),
        baseLatency: 0, outputLatency: 0, onstatechange: null,
        getOutputTimestamp: () => ({ contextTime: ctx.currentTime, performanceTime: now() }),
        // An <audio> element still plays from its file (logged, mixed by
        // video.py): its stand-in node carries the game's volume for it.
        createMediaElementSource: (el) => { const g = ctx.createGain(); elemNode.set(el, g); return g; },
        createMediaStreamDestination: () => ctx.createGain() });
      o.ready = ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'application/javascript' }))).then(() => {
        const tap = new AudioWorkletNode(ctx, 'gg-tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
          channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'speakers' });
        tap.port.onmessage = (e) => {
          o.last = e.data.f;
          if (o.rec) o.rec.push(e.data);
          if (o.want !== null && e.data.f + 128 >= o.want) { o.want = null; o.res(); }
        };
        connect.call(master, tap); connect.call(tap, realDest);
      });
      // Made during a clip (a game that starts its sound on the first
      // press): it joins the recording, from the moment it was made.
      if (clipT0 !== null) { o.rec = []; o.from = 0; o.shift = Math.round(((o.t0 - clipT0) / 1000) * RATE); }
      offline.push(o);
      return ctx;
    };
    Shim.prototype = RealCtx.prototype;
    window.AudioContext = Shim;
    if (window.webkitAudioContext) window.webkitAudioContext = Shim;
  }
  const isOffline = (c) => offline.some((o) => o.ctx === c);
  window.__video.offline = () => offline.length;
  window.__video.audioTo = async () => {
    for (const o of offline) {
      await o.ready;
      const want = Math.min((now() - o.t0) / 1000, o.ctx.length / RATE - 0.05);
      const q = Math.floor((want * RATE) / 128) * 128 / RATE;
      if (q <= o.rendered) continue;
      const p = oSuspendOf(o.ctx, q);
      if (!o.started) { o.started = true; o.ctx.startRendering().catch(() => {}); } else OfflineAudioContext.prototype.resume.call(o.ctx);
      await p;
      o.rendered = q;
    }
  };
  const oSuspendOf = (c, t) => OfflineAudioContext.prototype.suspend.call(c, t);
  window.__video.recStart = () => {
    clipT0 = now();
    for (const o of offline) { o.rec = []; o.from = Math.round(o.rendered * RATE); o.shift = 0; }
  };
  // The clip's sound, as 16-bit stereo WAV data in base64 (all the game's
  // contexts mixed), or null when there's no offline engine.
  window.__video.recEnd = async () => {
    clipT0 = null;
    if (!offline.length) return null;
    let len = 0;
    for (const o of offline) {
      o.to = Math.round(o.rendered * RATE);
      if (o.last + 128 < o.to) await new Promise((res) => { o.want = o.to; o.res = res; });
      len = Math.max(len, o.to - o.from + (o.shift || 0));
    }
    const mix = new Float32Array(len * 2);
    for (const o of offline) {
      for (const b of o.rec || []) {
        if (!b.l) continue;
        for (let k = 0; k < b.l.length; k++) {
          const i = b.f + k - o.from + (o.shift || 0);
          if (i < 0 || i >= len) continue;
          mix[i * 2] += b.l[k]; mix[i * 2 + 1] += b.r[k];
        }
      }
      o.rec = null;
    }
    const pcm = new Int16Array(mix.length);
    for (let i = 0; i < mix.length; i++) pcm[i] = Math.max(-1, Math.min(1, mix[i])) * 32767;
    const bytes = new Uint8Array(pcm.buffer);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return { rate: RATE, frames: len, data: btoa(bin) };
  };
  // A sound that started before its gain was connected: look again.
  window.__video.settle = () => { for (const [e, n] of nodes) if (e.gain === 0 && edges.has(n)) e.gain = gainTo(n); };
})();`;

const FPS = 30;

// audioMinutes: how much play the offline audio engine can hold, from the
// game's first sound to the end of the last clip (it keeps that much audio
// in memory: about 12 MB a minute). logOnly: the file log only.
async function prepare(page, { audioMinutes = 15, logOnly = false } = {}) {
  await page.addInitScript(`window.__videoAudioMinutes = ${Number(audioMinutes) || 15}; window.__videoLogOnly = ${!!logOnly};`);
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
    await audioTo(page);
  }
}

// Renders the offline audio up to the game's clock.
const audioTo = (page) => page.evaluate(() => window.__video && window.__video.audioTo());

async function start(page, dir, { quality = 90 } = {}) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  await audioTo(page);
  const [t0, code0] = await page.evaluate(() => { window.__video?.recStart(); return [performance.now(), window.__video ? window.__video.codeSounds.n : 0]; });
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
        await audioTo(page);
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
      const wav = await page.evaluate(() => window.__video && window.__video.recEnd());
      const info = { fps: FPS, frames: frame, seconds: frame / FPS, size, sounds, codeSounds: codeSounds - code0 };
      if (wav && wav.frames < (frame / FPS) * wav.rate - 256) {
        throw new Error("the clip's sound ran out: raise prepare(page, { audioMinutes })");
      }
      if (wav) {
        const data = Buffer.from(wav.data, 'base64');
        const head = Buffer.alloc(44);
        head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8);
        head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(wav.rate, 24);
        head.writeUInt32LE(wav.rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34);
        head.write('data', 36); head.writeUInt32LE(data.length, 40);
        fs.writeFileSync(path.join(dir, 'audio.wav'), Buffer.concat([head, data]));
        info.audio = 'audio.wav';
      }
      fs.writeFileSync(path.join(dir, 'clip.json'), JSON.stringify(info, null, 1));
      return info;
    },
  };
}

module.exports = { prepare, advance, start, FPS };
