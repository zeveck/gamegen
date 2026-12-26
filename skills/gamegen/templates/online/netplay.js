// gamegen's online play (--online): two players, a room code, rollback.
// Copied into each online game unchanged (references/online.md and
// online-rollback.md): the game supplies its rules, this does the rest.
//
// The rules (game/rules.js, also run by the server as referee):
//   export default {
//     init(seed, picks) -> state      plain data: integers, strings, booleans,
//                                     arrays and objects; no floats, no classes
//     step(state, inputs, frame)      inputs: [p0, p1], each an integer 0..255
//                                     (a bitmask of buttons; inputBits, 8 to
//                                     16, asks for more); changes state in
//                                     place; may return events, e.g.
//                                     [{ sound: 'hit' }], for drawing and sound
//     winner(state) -> null | 0 | 1 | 'draw'
//     version                         optional: names these rules by their files
//                                     (scripts/rules-version.mjs), so any
//                                     change to them is noticed
//     checkPick(pick) -> boolean      optional: is a pick (a fighter) allowed
//                                     (null when nothing was picked)
//   };
//
// create() or join(code), then ready(pick); the game's fixed 60-a-second
// loop calls tick(input) once a step; draw from
// np.state, play np.takeEvents() (and np.takeConfirmed()). No DOM here: it runs in Node for the bots.

const FPS = 60;

export function fnv(text) { // the checksum both sides use: FNV-1a over the JSON
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16);
}
export function checksum(state) { return fnv(JSON.stringify(state)); }

// The largest input the rules take: 8 bits, unless they ask for up to 16.
export function inputMask({ inputBits = 8 }) {
  if (!Number.isInteger(inputBits) || inputBits < 8 || inputBits > 16) throw new Error(`rules.inputBits is ${inputBits}: it can be 8 to 16`);
  return 2 ** inputBits - 1;
}

// Which rules these are: two seconds of a match from fixed presses, summed,
// and the rules' own version, which sees what those two seconds don't reach.
// The server checks it, so an old copy of the game (cached, or a tab left
// open) is told to reload rather than drifting apart from a newer server.
export function fingerprint(rules) {
  const state = rules.init(12345, rules.testPicks || [null, null]);
  const mask = inputMask(rules);
  let x = 1;
  for (let f = 0; f < 120; f++) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    rules.step(state, [(x >>> 8) & mask, (x >>> 16) & mask], f);
  }
  return checksum(state) + (rules.version ? '-' + rules.version : '');
}

// Run-length inputs on the wire: [[input, count], ...].
export function packInputs(list) {
  const out = [];
  for (const v of list) {
    const last = out[out.length - 1];
    if (last && last[0] === v) last[1]++; else out.push([v, 1]);
  }
  return out;
}
export function unpackInputs(runs) {
  const out = [];
  for (const [v, n] of runs) for (let i = 0; i < n; i++) out.push(v);
  return out;
}

// Where the server is: ?server= wins (testing), then a local one when the
// game is served from this machine, then the published one. Null when the
// game was published without one: every try is then 'unreachable'.
export function serverAddress(published) {
  const g = globalThis.location;
  const asked = g && new URLSearchParams(g.search).get('server');
  if (asked) return asked;
  if (g && /^(localhost|127\.0\.0\.1)$/.test(g.hostname)) return 'http://127.0.0.1:8787';
  return /^(https?|wss?):\/\//.test(published) ? published : null;
}

function pageStorage(kind) { // reading these throws where the browser blocks storage
  if (typeof document === 'undefined') return memoryStorage();
  try { return globalThis[kind] || memoryStorage(); } catch { return memoryStorage(); }
}
function readJSON(storage, key) { try { return JSON.parse(storage.getItem(key)); } catch { return null; } }
function memoryStorage() { // for Node (the bots) too: sessionStorage's three calls
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

export class Netplay {
  constructor({ server, rules, inputDelay = 2, maxRollback = 12, storage = pageStorage('sessionStorage'), places = pageStorage('localStorage') }) {
    this.server = server && server.replace(/\/$/, '').replace(/^http/, 'ws');
    this.rules = rules;
    this.version = fingerprint(rules);
    this.mask = inputMask(rules);
    this.inputDelay = inputDelay;
    this.maxRollback = maxRollback;
    this.storage = storage; // this tab's place in a room, for a reload
    this.places = places;   // this browser's, for a tab closed by mistake
    this.onVisibility = () => this.sayAway();
    this.handlers = {};
    this.reset();
    this.ping = 0;        // round trip, ms
    this.quality = 'good';// 'good' or 'slow'
    this.status = 'idle'; // idle, connecting, waiting, playing, paused, over, error
    // The other player: in the room, ready (or, after a match, wanting a
    // rematch), gone for good. Null: not known (an older server doesn't say).
    this.peer = { here: null, ready: null, left: false };
  }

  on(name, fn) { (this.handlers[name] ||= []).push(fn); return this; }
  emit(name, data) { for (const fn of this.handlers[name] || []) fn(data); }

  reset() {
    this.frame = 0;          // frames simulated locally (predicted)
    this.local = [];         // my input for each frame (after the delay)
    this.remote = [];        // the other player's confirmed inputs
    this.sent = 0;           // my frames sent so far
    this.snaps = new Map();  // frame -> state after that many frames
    this.rollbackFrom = Infinity;
    this.state = null;
    this.events = [];
    this.seen = new Set();
    this.byFrame = new Map(); // frame -> its events, as last played
    this.sure = 0;            // frames whose events takeConfirmed() has given
    this.sumsSent = 0;
    this.stallCredit = 0;
    this.waitSince = 0;
    this.lastSend = 0;
    this.theirFrame = 0; this.theirFrameAt = 0; this.theirPing = 0;
    this.holds = [];         // when frames were lately held for the other's inputs
    this.held = { waiting: 0, evening: 0 }; // frames held: for the other's inputs, or to even out the clocks
  }

  // Make a room: resolves with { code }; join: with the code a friend gave.
  // Then ready(pick) once this player has picked (a fighter, or null): the
  // match starts when both are ready.
  // join: a place this browser already had in that room, and no open tab
  // holds, is taken up again (a match may then resume).
  create() { this.attempt = {}; return this.connect('/new?v=' + this.version); }
  async join(code) {
    code = code.trim().toUpperCase();
    const attempt = this.attempt = {};
    this.left = false; this.status = 'connecting';
    for (const [token, place] of globalThis.navigator?.locks ? Object.entries(this.kept()) : []) {
      if (place.server !== this.server || place.code !== code || !await this.hold(token, 3)) continue;
      if (this.attempt !== attempt) throw new Error('left');
      this.recall(place);
      try { return await this.connect(this.roomPath(code, token), true); } catch (e) {
        if (this.attempt !== attempt) throw e;
        if (e.message !== 'unknown') { if (this.status === 'connecting') this.fail(e.message); throw e; }
        this.forget(token); // the room no longer knows it: come in as anyone would
        this.recall({});
      }
    }
    if (this.attempt !== attempt) throw new Error('left');
    return this.connect(this.roomPath(code));
  }
  roomPath(code, token) { return '/room/' + encodeURIComponent(code) + '?v=' + this.version + (token ? '&token=' + encodeURIComponent(token) : ''); }
  ready(pick = null) {
    this.pick = pick; this.picked = true;
    this.save();
    this.send({ t: 'ready', pick });
  }
  // After a reload or a lost connection: back into the same match, if any.
  rejoin() {
    const saved = this.token ? this.place() : this.storage && readJSON(this.storage, 'netplay');
    return saved && saved.token ? this.resume(saved) : null;
  }
  async resume(saved) {
    const attempt = this.attempt = {};
    this.left = false;
    if (this.status !== 'reconnecting' && !this.returning) this.status = 'connecting';
    // A duplicated tab has a copy of the place: the tab that holds it keeps
    // it. (Tried for a moment: a reloaded page may still be letting go.)
    const ours = await this.hold(saved.token, 15);
    if (this.attempt !== attempt) throw new Error('left');
    if (!ours) { if (this.storage) this.storage.removeItem('netplay'); this.fail('elsewhere'); throw new Error('elsewhere'); }
    this.recall(saved);
    this.code = saved.code; this.token = saved.token;
    return this.connect(this.roomPath(saved.code, saved.token));
  }
  // On purpose: a match being played ends at once, and the other player wins.
  leave() {
    this.send({ t: 'leave' });
    this.left = true;
    this.attempt = null;
    this.forget(this.token);
    this.pick = null; this.picked = this.asked = this.told = this.returning = false;
    this.peer = { here: null, ready: null, left: false };
    globalThis.document?.removeEventListener('visibilitychange', this.onVisibility);
    if (this.ws) this.ws.close(1000, 'left');
    this.status = 'idle';
  }

  place() { return { code: this.code, token: this.token, pick: this.pick, picked: this.picked, told: this.told, asked: this.asked }; }
  recall({ pick, picked, told, asked }) { this.pick = pick ?? null; this.picked = !!picked; this.told = !!told; this.asked = !!asked; }
  save() {
    if (!this.token) return;
    try { if (this.storage) this.storage.setItem('netplay', JSON.stringify(this.place())); } catch { /* full: no way back after a reload */ }
    this.keep({ ...this.kept(), [this.token]: { ...this.place(), server: this.server, at: Date.now() } });
  }
  forget(token) {
    this.letGo();
    if (this.token === token) this.token = null;
    if (this.storage) this.storage.removeItem('netplay');
    const all = this.kept();
    delete all[token];
    this.keep(all);
  }
  // This browser's places, by token; a room that old has closed.
  kept() {
    const all = (this.places && readJSON(this.places, 'netplay-places')) || {};
    return Object.fromEntries(Object.entries(all).filter(([, place]) => Date.now() - place?.at < 60 * 60 * 1000));
  }
  keep(all) { try { if (this.places) this.places.setItem('netplay-places', JSON.stringify(all)); } catch { /* full */ } }

  // Hold a place for as long as this tab is open, so no other tab takes it.
  // False when another one has it. Browsers without locks always say yes.
  async hold(token, tries = 1) {
    const locks = globalThis.navigator?.locks;
    if (!locks || this.holding === token) return true;
    for (;;) {
      const got = await new Promise((say) => {
        locks.request('netplay-' + token, { ifAvailable: true }, (lock) => {
          if (!lock) { say(false); return null; }
          this.letGo();
          this.holding = token;
          say(true);
          return new Promise((done) => { this.release = done; });
        }).catch(() => say(true));
      });
      if (got || --tries <= 0) return got;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  letGo() { this.holding = null; if (this.release) this.release(); this.release = null; }

  // Outside a match, say when this page is hidden: the match waits.
  sayAway(away = !!globalThis.document?.hidden) {
    if (this.status === 'waiting' || this.status === 'over') this.send({ t: 'away', away });
  }

  // quiet: being refused only rejects (join has another way in to try).
  connect(path, quiet = false) {
    this.left = false;
    if (this.status !== 'reconnecting' && !this.returning) this.status = 'connecting';
    return new Promise((resolve, reject) => {
      let ws;
      try { if (!this.server) throw new Error('unreachable'); ws = new WebSocket(this.server + path); } catch (e) { this.fail('unreachable'); reject(e); return; }
      this.ws = ws;
      let opened = false;
      ws.onopen = () => { opened = true; this.startPings(); };
      ws.onmessage = (e) => {
        if (this.ws !== ws || this.left) return;
        if (e.data === 'pong') { if (this.pingAt) { this.ping = Date.now() - this.pingAt; this.pingAt = 0; } return; }
        const m = JSON.parse(e.data);
        if (m.t === 'room') resolve(m);
        if (m.t === 'refused') { reject(new Error(m.why)); if (quiet) return; }
        this.receive(m);
      };
      ws.onclose = (e) => {
        reject(new Error(this.left ? 'left' : 'unreachable')); // (nothing, once it has resolved)
        if (this.ws !== ws) return;
        clearInterval(this.pingTimer);
        if (this.left) return;
        if (!opened) {
          if (this.status !== 'reconnecting' && !this.returning) this.fail('unreachable');
          return;
        }
        if (this.status === 'error' || (quiet && this.status === 'connecting')) return;
        if (e.code === 4001) { this.letGo(); this.fail('elsewhere'); return; } // another tab has this place now
        if (this.status === 'over') { // on the results: back in quietly
          if (e.code === 4002) { this.closed(); return; }
          this.returning = true;
        } else {
          this.status = 'reconnecting';
          this.emit('lost', { code: e.code });
        }
        // Back in by itself, while the room still holds our place (30 s).
        let tries = 0;
        const loop = this.loop = {};
        const again = () => {
          if (this.loop !== loop || this.left || (this.status !== 'reconnecting' && !this.returning)) return;
          const p = ++tries > 18 ? null : this.rejoin();
          if (!p) { if (this.returning) this.closed(); else this.fail('lost'); return; }
          p.catch(() => setTimeout(again, 1500));
        };
        setTimeout(again, 500);
      };
    });
  }

  setPeer(now) {
    const next = { ...this.peer, ...now }, was = this.peer;
    if (next.here === was.here && next.ready === was.ready && next.left === was.left) return;
    this.peer = next;
    this.emit('peer', next);
  }
  // The room has gone from under the results: no rematch now.
  closed() { this.returning = false; this.setPeer({ here: false, ready: false, left: true }); }

  fail(why) { this.status = 'error'; this.emit('error', { why }); }

  startPings() {
    clearInterval(this.pingTimer);
    this.pingAt = 0; // one the last connection never answered isn't late on this one
    const ping = () => {
      if (this.ws.readyState !== 1) return;
      if (this.pingAt && Date.now() - this.pingAt > 3000) this.ping = Date.now() - this.pingAt; // no answer: slow
      if (!this.pingAt) { this.pingAt = Date.now(); this.ws.send('ping'); }
    };
    ping();
    this.pingTimer = setInterval(ping, 2000);
  }

  send(m) { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(m)); this.messages = (this.messages || 0) + 1; } }

  receive(m) {
    switch (m.t) {
      case 'room':
        this.you = m.you; this.code = m.code; this.token = m.token;
        this.save();
        this.hold(m.token);
        globalThis.document?.addEventListener('visibilitychange', this.onVisibility);
        if (globalThis.document?.hidden) this.send({ t: 'away', away: true });
        if (this.asked) this.send({ t: 'again', pick: this.pick }); // a rematch, asked for meanwhile
        if (this.returning) { this.returning = false; break; } // the results are still showing: nothing to tell the game
        if (this.picked && !this.asked) this.send({ t: 'ready', pick: this.pick }); // back in, before the match: still ready
        if (this.status === 'connecting' || this.status === 'reconnecting') this.status = 'waiting';
        // Back after a lost connection: 'start' (with the match so far) or
        // 'end' (it finished while we were away) follows.
        this.emit('room', { code: m.code, you: m.you });
        break;
      case 'start': { // a match begins, or resumes after a rejoin
        this.reset();
        this.seed = m.seed; this.picks = m.picks;
        this.state = this.rules.init(m.seed, m.picks);
        this.snaps.set(0, structuredClone(this.state));
        this.local = unpackInputs(m.log?.[this.you] || []);
        this.sent = this.local.length;
        this.remote = unpackInputs(m.log?.[1 - this.you] || []);
            while (this.local.length < this.inputDelay) this.local.push(0);
        // Catch up to what's already confirmed, quietly (no sounds for the past),
        // then on through any of our own inputs the server already has.
        const upTo = Math.min(this.local.length, this.remote.length);
        while (this.frame < upTo) this.advance();
        this.sumsSent = Math.floor(upTo / FPS);
        while (this.frame < this.local.length - this.inputDelay) this.advance();
        this.events = [];
        this.sure = upTo;
        this.prune();
        this.startedAt = Date.now() - this.frame * 1000 / FPS;
        this.status = 'playing';
        this.returning = this.asked = this.told = false;
        this.save();
        this.setPeer({ here: true, ready: true, left: false });
        this.emit('start', { seed: m.seed, picks: m.picks, resumed: !!m.log });
        break;
      }
      case 'in': { // the other player's inputs
        const list = unpackInputs(m.i);
        for (let k = 0; k < list.length; k++) {
          const f = m.f + k;
          if (f < this.remote.length) continue;
          if (f !== this.remote.length) break; // never happens on one socket
          // We guessed their last input held; if that was wrong, replay from there.
          if (f < this.frame && list[k] !== this.guess(f)) this.rollbackFrom = Math.min(this.rollbackFrom, f);
          this.remote.push(list[k]);
        }
        if (Number.isInteger(m.n)) { this.theirFrame = m.n; this.theirFrameAt = Date.now(); this.theirPing = m.r || 0; }
        break;
      }
      case 'gone': if (this.status === 'playing') this.status = 'paused'; this.setPeer({ here: false }); this.emit('gone', { seconds: m.seconds }); break;
      case 'back': this.status = 'playing'; this.setPeer({ here: true }); this.emit('back', {}); break;
      case 'peer': this.setPeer({ here: m.here, ready: m.ready, left: m.left }); break;
      case 'end':
        if (this.status === 'over') break; // told again, on coming back
        this.settle(m.f);
        this.status = 'over'; // the room stays saved: a reload can still rematch
        this.setPeer({ ready: false });
        this.emit('end', { winner: m.winner, why: m.why, who: m.who, frame: m.f, you: this.you, repeat: !!this.told });
        this.told = true;
        this.save();
        if (globalThis.document?.hidden) this.sayAway(); // ended without them seeing
        break;
      case 'again': this.setPeer({ ready: true }); this.emit('again', { who: m.p }); break; // the other one wants a rematch
      case 'refused': if (this.returning) this.closed(); else { if (m.why === 'unknown') this.forget(this.token); this.fail(m.why); } break; // full, unknown, over, busy, update
    }
  }

  rematch(pick = this.pick) { this.pick = pick; this.asked = true; this.save(); this.send({ t: 'again', pick }); }

  // What the other player pressed on frame f, or our guess.
  guess(f) {
    if (f < this.remote.length) return this.remote[f];
    return this.remote.length ? this.remote[this.remote.length - 1] : 0;
  }

  inputsFor(f) {
    const mine = this.local[f] ?? 0, theirs = this.guess(f);
    return this.you === 0 ? [mine, theirs] : [theirs, mine];
  }

  // One frame forward from this.frame, with the best inputs we have.
  advance() {
    const f = this.frame;
    const ev = this.rules.step(this.state, this.inputsFor(f), f);
    this.frame = f + 1;
    this.snaps.set(this.frame, structuredClone(this.state));
    this.byFrame.set(f, ev || []);
    if (ev) for (const e of ev) {
      const key = f + ':' + JSON.stringify(e);
      if (!this.seen.has(key)) { this.seen.add(key); this.events.push(e); }
    }
  }

  // Replay from the first wrong guess, if any.
  replay() {
    if (this.rollbackFrom < this.frame) {
      const to = this.frame;
      this.frame = this.rollbackFrom;
      this.state = structuredClone(this.snaps.get(this.frame));
      while (this.frame < to) this.advance();
    }
    this.rollbackFrom = Infinity;
  }

  // The server has decided the match, on frame f: catch up to it. Presses go
  // out a little early, so it can be ahead of us, by the hit that won it.
  settle(f) {
    if (!this.state) return;
    this.replay();
    const upTo = Math.min(this.confirmed(), Number.isInteger(f) ? f : 0);
    while (this.frame < upTo) this.advance();
  }

  confirmed() { return Math.min(this.local.length, this.remote.length); }

  // Call once a fixed step (60 a second) while playing. Returns false when
  // it held this frame (waiting for the other player).
  tick(input = 0) {
    if (this.status === 'paused') { this.heartbeat(); return false; }
    if (this.status !== 'playing') return false;
    this.replay();
    const conf = this.confirmed();
    // Too far ahead of what's confirmed: hold, so a replay stays short.
    if (this.frame - conf >= this.maxRollback) { this.held.waiting++; this.slow(true); this.sendInputs(true); this.heartbeat(); return false; }
    // Ahead of the other player (allowing for the trip): hold a frame now and
    // then, so neither side is always the one replaying.
    // Their frame when they sent it, moved on by the time since and by its
    // trip: their half of the way to the server, then ours.
    const trip = (this.ping + this.theirPing) / 2;
    const theirs = this.theirFrame + (Date.now() - this.theirFrameAt + trip) / (1000 / FPS);
    if (this.theirFrameAt && this.frame - theirs > 1) this.stallCredit += 1;
    if (this.stallCredit >= 20) { this.stallCredit = 0; this.held.evening++; this.sendInputs(true); return false; }

    this.local.push(input & this.mask); // takes effect after the delay
    this.advance();
    this.slow(false);
    this.sendInputs(false);
    this.sendSums();
    this.prune();
    return true;
  }

  slow(holding) {
    // Slow is a good part of the last second and a half held, or a slow answer;
    // good again only once neither is so, or it would flicker.
    const now = Date.now();
    if (holding) this.holds.push(now);
    while (this.holds.length && now - this.holds[0] > 1500) this.holds.shift();
    const was = this.quality === 'slow';
    const q = this.holds.length >= (was ? 1 : 8) || this.ping > (was ? 200 : 250) ? 'slow' : 'good';
    if (holding && !this.waitSince) this.waitSince = Date.now();
    if (!holding) this.waitSince = 0;
    if (q !== this.quality) { this.quality = q; this.emit('quality', { quality: q }); }
  }

  // Every 4 frames, or sooner when the input changed (or we're holding:
  // a heartbeat, so the other side knows we're here).
  sendInputs(force) {
    const n = this.local.length - this.sent;
    if (n <= 0) return;
    const changed = this.local[this.local.length - 1] !== this.local[this.sent - 1];
    if (!force && n < 4 && !changed) return;
    if (!force && n < 2 && changed && this.sent > 0) return;
    this.send({ t: 'in', f: this.sent, i: packInputs(this.local.slice(this.sent)), n: this.frame, r: this.ping });
    this.sent = this.local.length;
    this.lastSend = Date.now();
  }

  // While held or paused, a word a second, so the match isn't put to sleep.
  heartbeat() {
    if (Date.now() - this.lastSend < 1000) return;
    this.send({ t: 'here' });
    this.lastSend = Date.now();
  }

  // The state's checksum every second of confirmed play, for the referee.
  sendSums() {
    const conf = this.confirmed();
    while ((this.sumsSent + 1) * FPS <= conf) {
      const f = (this.sumsSent + 1) * FPS;
      const s = this.snaps.get(f);
      if (!s) break;
      this.send({ t: 'sum', f, h: checksum(s) });
      this.sumsSent++;
    }
  }

  prune() {
    const keep = Math.min(this.confirmed(), this.sumsSent * FPS + FPS) - this.maxRollback - 2;
    for (const f of this.snaps.keys()) if (f < keep && f % FPS !== 0) this.snaps.delete(f);
    for (const f of this.snaps.keys()) if (f < keep - 4 * FPS) this.snaps.delete(f);
    for (const f of this.byFrame.keys()) if (f < this.frame - 10 * FPS) this.byFrame.delete(f); else break;
  }

  // New sounds and effects since last asked, each once (a replay never repeats one).
  takeEvents() { const e = this.events; this.events = []; return e; }

  // The events of frames both players' presses have settled, each once: what
  // really happened, a moment later, with nothing a replay took back.
  takeConfirmed() {
    const upTo = Math.min(this.confirmed(), this.rollbackFrom, this.frame), out = [];
    for (; this.sure < upTo; this.sure++) out.push(...(this.byFrame.get(this.sure) || []));
    return out;
  }
}
