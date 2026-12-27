// gamegen's online server (--online): a Cloudflare Worker, with one Durable
// Object per room. Copied into each online game unchanged, as
// server/worker.js (references/online.md). It runs the game's own
// game/rules.js as referee: players send only their inputs, it relays them
// and plays the match itself from the confirmed ones, so it decides who
// won, and a copy of the game that's been changed gets caught.
import { DurableObject } from 'cloudflare:workers';
import rules from '../game/rules.js';
import { checksum, fingerprint, inputMask, packInputs, unpackInputs } from '../game/netplay.js';

const FPS = 60;
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels (no words), no look-alikes
const CODE = new RegExp(`^[${LETTERS}]{5}$`);
const WAIT_FOR_RETURN = 30 * 1000;  // a player who's gone has this long to come back, while the other waits
const WAIT_FOR_BOTH = 2 * 60 * 1000; // with both gone, nobody's kept waiting: longer
const LONGEST_MATCH = 30 * 60 * 1000;
const IDLE_ROOM = 10 * 60 * 1000;   // a room nobody's playing in closes after this
const MAX_MESSAGE = 4096;           // characters
const MAX_RATE = 200;               // messages in 2 seconds, per player
const AHEAD = 3 * FPS;              // how far a player's inputs may run ahead of the clock
const QUIET = 3000;                 // a player silent this long (a hidden tab) counts as gone

const text = (body, status = 200) => new Response(body, { status, headers: { 'content-type': 'text/plain' } });

// How many frames a message's presses hold, or Infinity when they make no
// sense. Counted before unpacking: a few characters can claim millions.
function framesIn(runs) {
  if (!Array.isArray(runs)) return Infinity;
  let total = 0;
  for (const run of runs) {
    if (!Array.isArray(run) || run.length !== 2 || !Number.isInteger(run[1]) || run[1] < 1) return Infinity;
    total += run[1];
  }
  return total;
}

let version;

// The game's own pages, and any served from this machine (for testing).
function allowed(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return true; // not a browser: Origin is only a guard against other sites
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  const list = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return list.includes('*') || list.includes(origin);
}

function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return [...bytes].map((b) => LETTERS[b % LETTERS.length]).join('');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/') return text('ok');
    if (!allowed(request, env)) return text('Not from this game.', 403);
    if (request.headers.get('Upgrade') !== 'websocket') return text('Expected a WebSocket.', 426);
    version ??= fingerprint(rules);
    if (url.searchParams.get('v') !== version) return refuse('update'); // an older (or newer) copy of the game

    if (url.pathname === '/new') {
      if (env.NEW_ROOMS) {
        const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
        const { success } = await env.NEW_ROOMS.limit({ key: ip });
        if (!success) return refuse('busy'); // too many new rooms from one place: a minute's wait
      }
      for (let i = 0; i < 5; i++) { // a code that's in use is tried again
        const code = newCode();
        const stub = env.MATCH.get(env.MATCH.idFromName(code));
        const res = await stub.fetch(new Request(request, { headers: withCode(request, code, true) }));
        if (res.status !== 409) return res;
      }
      return refuse('busy');
    }

    const m = url.pathname.match(/^\/room\/([A-Za-z]{5})$/);
    if (!m || !CODE.test(m[1].toUpperCase())) return text('Not found.', 404);
    const code = m[1].toUpperCase();
    return env.MATCH.get(env.MATCH.idFromName(code)).fetch(new Request(request, { headers: withCode(request, code, false) }));
  },
};

// A browser can't read why a WebSocket was turned away, so say it on one.
function refuse(why) {
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.send(JSON.stringify({ t: 'refused', why }));
  server.close(4000, why);
  return new Response(null, { status: 101, webSocket: client });
}

function withCode(request, code, isNew) {
  const h = new Headers(request.headers);
  h.set('X-Room', code);
  if (isNew) h.set('X-New', '1'); else h.delete('X-New');
  return h;
}

export class Match extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // The match being played: in memory, and saved only while both players are
    // gone (rest), because the room is then put to sleep, which clears it.
    this.m = null;
    this.rate = new Map();  // socket -> [window start, count]
    // Answer pings without waking the room (the client times them).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async meta() { return (this._meta ??= await this.ctx.storage.get('meta')); }
  async save() { await this.ctx.storage.put('meta', this._meta); }

  socketsOf(p) { return this.ctx.getWebSockets('p' + p).filter((ws) => ws.readyState === 1); }
  sendTo(p, msg) { for (const ws of this.socketsOf(p)) try { ws.send(JSON.stringify(msg)); } catch { /* gone */ } }
  sendAll(msg) { this.sendTo(0, msg); this.sendTo(1, msg); }

  async fetch(request) {
    const code = request.headers.get('X-Room');
    const isNew = request.headers.get('X-New') === '1';
    const token = new URL(request.url).searchParams.get('token');
    let meta = await this.meta();

    const [client, server] = Object.values(new WebSocketPair());

    let p;
    if (isNew) {
      if (meta) return text('In use.', 409);
      meta = this._meta = {
        code, tokens: [crypto.randomUUID(), null], picks: [null, null], ready: [false, false],
        again: [false, false], away: [false, false], status: 'waiting', gone: [0, 0], since: Date.now(), seed: 0, startedAt: 0,
      };
      p = 0;
    } else {
      if (!meta) return refuse('unknown');
      if (meta.status === 'over' && token === null && !(meta.again.some(Boolean) && meta.tokens.every(Boolean))) return refuse('over');
      if (token) {
        p = meta.tokens.indexOf(token);
        if (p < 0) return refuse('unknown');
        for (const old of this.socketsOf(p)) try { old.close(4001, 'replaced'); } catch { /* gone */ }
      } else {
        p = meta.tokens.lastIndexOf(null); // the friend's place, or the maker's if they left it
        if (p < 0) return refuse('full');
        meta.tokens[p] = crypto.randomUUID();
      }
    }

    (meta.away ??= [false, false])[p] = false; // (a room from before this was kept has none)
    this.ctx.acceptWebSocket(server, ['p' + p]);
    server.serializeAttachment({ p });
    server.send(JSON.stringify({ t: 'room', code, you: p, token: meta.tokens[p] }));

    // Back after the match ended while they were away: tell them how.
    if (meta.status === 'over' && token && meta.last) server.send(JSON.stringify({ t: 'end', ...meta.last }));
    if (meta.status === 'playing') {
      if (!await this.wake()) { await this.end(null, 'interrupted'); }
      else {
        this.m.heard[p] = Date.now();
        server.send(JSON.stringify({ t: 'start', seed: meta.seed, picks: meta.picks, log: this.m.log.map(packInputs) }));
        await this.back(p);
        if (!meta.gone[1 - p]) this.sendTo(p, { t: 'back' });
      }
    }
    if (meta.status === 'over' && meta.again[1 - p]) this.sendTo(p, { t: 'again', p: 1 - p }); // asked while they were away
    await this.save();
    this.tellPeers(meta);
    await this.schedule();
    return new Response(null, { status: 101, webSocket: client });
  }

  // Start once both have asked to, and both are looking: a player who's off
  // sending the link, or in another app, would lose without seeing it begin.
  async startIfReady(meta) {
    const asked = meta.status === 'waiting' ? meta.ready : meta.status === 'over' ? meta.again : [];
    if ([0, 1].every((p) => asked[p] && !meta.away?.[p] && this.socketsOf(p).length)) await this.start();
    else { await this.save(); this.tellPeers(meta); }
  }

  // Outside a match, tell each player about the other: in the room, ready (or
  // wanting a rematch), or gone for good after one. In a match, 'gone' and
  // 'back' say it. Older copies of the game ignore this message.
  tellPeers(meta, closing) {
    if (meta.status === 'playing') return;
    for (const p of [0, 1]) {
      const q = 1 - p;
      const over = meta.status === 'over', left = over && !meta.tokens[q];
      this.sendTo(p, { t: 'peer', here: !left && !meta.away?.[q] && this.socketsOf(q).some((s) => s !== closing), ready: !!(over ? meta.again : meta.ready)[q], left });
    }
  }

  // p chose to go: a match ends at once, for the one who stays, and the place
  // is free (before a match, for anyone with the link).
  async leave(ws, p, meta) {
    meta.tokens[p] = null;
    if (meta.status === 'playing') await this.end(1 - p, 'forfeit');
    meta.ready[p] = meta.again[p] = false;
    meta.picks[p] = null;
    ws.close(1000, 'left');
    if (!meta.tokens.some(Boolean)) { await this.closeRoom(); return; }
    await this.save();
    this.tellPeers(meta, ws);
  }

  async closeRoom() {
    for (const ws of this.ctx.getWebSockets()) try { ws.close(4002, 'closed'); } catch { /* gone */ }
    this._meta = null;
    await this.ctx.storage.deleteAll(); // the code can be used again
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) { ws.close(1009, 'too big'); return; }
    const now = Date.now();
    const r = this.rate.get(ws) || [now, 0];
    if (now - r[0] > 2000) { r[0] = now; r[1] = 0; }
    if (++r[1] > MAX_RATE) { ws.close(1008, 'too many messages'); return; }
    this.rate.set(ws, r);

    let msg;
    try { msg = JSON.parse(raw); } catch { ws.close(1007, 'not JSON'); return; }
    if (msg === null || typeof msg !== 'object') { ws.close(1007, 'not a message'); return; }
    const { p } = ws.deserializeAttachment();
    const meta = await this.meta();
    if (!meta) { ws.close(4000, 'unknown'); return; }

    if (msg.t === 'leave') { await this.leave(ws, p, meta); return; }

    if (msg.t === 'ready' || msg.t === 'again') {
      const pick = msg.pick ?? null;
      if (JSON.stringify(pick).length > 512 || (rules.checkPick && !rules.checkPick(pick))) {
        ws.close(1008, 'bad pick'); return;
      }
      meta.picks[p] = pick;
      if (msg.t === 'ready' && meta.status === 'waiting') meta.ready[p] = true;
      if (msg.t === 'again' && meta.status === 'over') { meta.again[p] = true; this.sendTo(1 - p, { t: 'again', p }); }
      await this.startIfReady(meta);
      return;
    }
    if (msg.t === 'away' && meta.status !== 'playing') { // the page was hidden, or is back
      (meta.away ??= [false, false])[p] = msg.away === true;
      await this.startIfReady(meta);
      return;
    }

    if (meta.status !== 'playing') return;
    if (!await this.wake()) { await this.end(null, 'interrupted'); return; }

    // Heard from p: back, if they'd gone quiet. (One who'd stopped pressing has
    // to catch up first, but not with the other gone too: they can't then.)
    this.m.heard[p] = now;
    if (meta.gone[p] && (this.m.idle !== p || meta.gone[1 - p])) await this.back(p);
    await this.checkPace(now);

    if (msg.t === 'in') {
      const log = this.m.log[p];
      if (!Number.isInteger(msg.f) || msg.f > log.length || framesIn(msg.i) > 2 * AHEAD) { ws.close(1008, 'bad inputs'); return; }
      let list = unpackInputs(msg.i);
      if (!list.every((v) => Number.isInteger(v) && v >= 0 && v <= inputMask(rules))) { ws.close(1008, 'bad inputs'); return; }
      list = list.slice(log.length - msg.f); // drop any we already have
      if (!list.length) return;
      const clock = (now - this.m.startedAt) / 1000 * FPS;
      if (this.env.SPEED_CHECK !== 'off' && log.length + list.length > clock + AHEAD) { ws.close(1008, 'too fast'); return; }
      const f = log.length;
      for (const v of list) log.push(v);
      if (this.m.idle === p && log.length >= this.m.log[1 - p].length) await this.back(p); // caught up
      this.sendTo(1 - p, { t: 'in', f, i: packInputs(list), ...(Number.isInteger(msg.n) ? { n: msg.n, r: Number.isInteger(msg.r) ? Math.min(msg.r, 5000) : 0 } : {}) });
      await this.referee();
      return;
    }

    if (msg.t === 'sum') {
      if (!Number.isInteger(msg.f) || msg.f % FPS || typeof msg.h !== 'string') return;
      const ours = this.m.sums.get(msg.f);
      if (ours !== undefined) { if (ours !== msg.h) await this.end(null, 'desync', p); }
      else if (this.m.pending[p].size < 120) this.m.pending[p].set(msg.f, msg.h);
      return;
    }
    // 'here': nothing to do; it only keeps the room awake while someone waits.
  }

  // While a match is played, look every second for a player who's gone quiet
  // with the socket still open (a hidden tab, a phone switched to another
  // app): they count as gone, so the other isn't left frozen. A timer, as
  // both may go quiet at once. It also keeps the room awake, so it stops
  // once both are gone.
  watch() {
    clearTimeout(this.watching);
    this.watching = setTimeout(async () => {
      const meta = await this.meta(), now = Date.now();
      for (const p of [0, 1]) if (this.m && !meta.gone[p] && now - this.m.heard[p] > QUIET) await this.goneQuiet(p, now);
      if (this.m && !(meta.gone[0] && meta.gone[1])) this.watch();
    }, 1000);
  }

  async goneQuiet(p, now) {
    const meta = await this.meta();
    meta.gone[p] = now;
    this.sendTo(1 - p, { t: 'gone', seconds: WAIT_FOR_RETURN / 1000 });
    await this.save();
    if (meta.gone[1 - p]) await this.rest();
    await this.schedule();
  }
  // p is here again. If both had gone, p now waits for the other one, who
  // gets the whole time to come back from here: once, or a p who's gone now
  // and then would wait for ever. After that, the time both were gone just
  // doesn't count.
  async back(p) {
    const meta = await this.meta(), q = 1 - p;
    const both = meta.gone[p] && meta.gone[q], since = Math.max(...meta.gone), now = Date.now();
    const renewed = (meta.renewed ??= [false, false]);
    meta.gone[p] = 0;
    renewed[p] = false;
    if (both) {
      meta.gone[q] = renewed[q] ? meta.gone[q] + now - since : now;
      renewed[q] = true;
      await this.ctx.storage.delete('match');
      this.watch();
    }
    this.m.pace = null;
    if (this.m.idle === p) this.m.idle = null;
    this.sendTo(q, { t: 'back' });
    if (meta.gone[q]) this.sendTo(p, { t: 'gone', seconds: Math.max(0, Math.ceil((meta.gone[q] + WAIT_FOR_RETURN - now) / 1000)) });
    await this.save(); await this.schedule();
  }

  // Both are gone: save the match, and let the room sleep.
  async rest() {
    clearTimeout(this.watching);
    if (!this.m) return; // asleep already
    const { state, frame, log, sums, idle, startedAt } = this.m;
    await this.ctx.storage.put('match', { version: (version ??= fingerprint(rules)), state, frame, log: log.map((l) => Uint16Array.from(l)), sums, idle, startedAt });
  }
  // The match, taken up again if the room has slept. Null when there's none:
  // the server stopped mid-fight, or has other rules since an update.
  async wake() {
    if (this.m) return this.m;
    const saved = await this.ctx.storage.get('match');
    if (!saved || saved.version !== (version ??= fingerprint(rules))) return null;
    const { state, frame, log, sums, idle, startedAt } = saved, now = Date.now();
    this.m = { state, frame, log: log.map((l) => Array.from(l)), sums, pending: [new Map(), new Map()], startedAt, heard: [now, now], idle, pace: null };
    return this.m;
  }

  // A player can say they're here and still send no presses, which holds the
  // other one up. Both then say only 'here', so the one who counts as gone is
  // the one with fewer presses in, and next to none in the last few seconds.
  // Only catching up brings them back.
  async checkPace(now) {
    const m = this.m, { gone } = await this.meta(), sizes = m.log.map((l) => l.length);
    if (gone[0] || gone[1]) { m.pace = null; return; }
    m.pace ??= { at: now, sizes };
    const spent = now - m.pace.at;
    if (spent < QUIET) return;
    const q = sizes[0] < sizes[1] ? 0 : 1;
    if (sizes[q] < sizes[1 - q] && sizes[q] - m.pace.sizes[q] < spent / 1000 * FPS / 10) { m.idle = q; await this.goneQuiet(q, now); }
    m.pace = null;
  }

  // Play the match forward as far as both players' inputs go.
  async referee() {
    const m = this.m;
    const upTo = Math.min(m.log[0].length, m.log[1].length);
    while (m.frame < upTo) {
      rules.step(m.state, [m.log[0][m.frame], m.log[1][m.frame]], m.frame);
      m.frame++;
      if (m.frame % FPS === 0) {
        const h = checksum(m.state);
        m.sums.set(m.frame, h);
        if (m.sums.size > 10) m.sums.delete(m.sums.keys().next().value);
        for (const q of [0, 1]) {
          const theirs = m.pending[q].get(m.frame);
          m.pending[q].delete(m.frame);
          if (theirs !== undefined && theirs !== h) { await this.end(null, 'desync', q); return; }
        }
      }
      const w = rules.winner(m.state);
      if (w !== null && w !== undefined) { await this.end(w, 'won', undefined, m.frame); return; }
    }
  }

  async start() {
    const meta = await this.meta();
    meta.seed = crypto.getRandomValues(new Uint32Array(1))[0];
    meta.status = 'playing';
    meta.ready = [true, true];
    meta.again = [false, false];
    meta.away = [false, false];
    meta.gone = [0, 0];
    meta.renewed = [false, false];
    meta.startedAt = Date.now();
    this.m = {
      state: rules.init(meta.seed, meta.picks), frame: 0, log: [[], []],
      sums: new Map(), pending: [new Map(), new Map()], startedAt: meta.startedAt,
      heard: [meta.startedAt, meta.startedAt], idle: null, pace: null,
    };
    await this.save();
    this.sendAll({ t: 'start', seed: meta.seed, picks: meta.picks });
    this.watch();
    await this.schedule();
  }

  // winner: 0, 1, 'draw' or null (no result). why: won, forfeit, timeout,
  // desync, interrupted. who: for a desync, whose copy disagreed.
  // frame: for a win, the frame it was decided on.
  async end(winner, why, who, frame) {
    const meta = await this.meta();
    meta.status = 'over';
    meta.again = [false, false];
    meta.since = Date.now();
    meta.last = { winner, why, ...(who !== undefined ? { who } : {}), ...(frame !== undefined ? { f: frame } : {}) };
    this.m = null;
    clearTimeout(this.watching);
    await this.save();
    await this.ctx.storage.delete('match');
    this.sendAll({ t: 'end', ...meta.last });
    this.tellPeers(meta);
    await this.schedule();
  }

  async webSocketClose(ws, code, reason) {
    try { ws.close(code === 1005 ? 1000 : code, reason); } catch { /* already closed */ }
    await this.dropped(ws);
  }
  async webSocketError(ws) { await this.dropped(ws); }

  async dropped(ws) {
    const { p } = ws.deserializeAttachment();
    if (this.socketsOf(p).some((s) => s !== ws)) return; // replaced by a newer one
    const meta = await this.meta();
    if (!meta || !meta.tokens[p]) return; // closed, or left on purpose
    if (meta.status === 'playing' && !meta.gone[p]) {
      meta.gone[p] = Date.now();
      this.sendTo(1 - p, { t: 'gone', seconds: WAIT_FOR_RETURN / 1000 });
    }
    if (meta.status !== 'playing') meta.since = Date.now();
    await this.save();
    if (meta.status === 'playing' && meta.gone[0] && meta.gone[1]) await this.rest();
    this.tellPeers(meta, ws);
    await this.schedule();
  }

  // When the match ends for want of a player: Infinity while both are here.
  deadline({ gone: [a, b] }) {
    if (a && b) return Math.max(a, b) + WAIT_FOR_BOTH;
    return a || b ? (a || b) + WAIT_FOR_RETURN : Infinity;
  }

  // One alarm: the soonest of a return deadline, the longest match, or an idle room.
  async schedule() {
    const meta = await this.meta();
    if (!meta) return;
    const times = [];
    if (meta.status === 'playing') {
      times.push(this.deadline(meta), meta.startedAt + LONGEST_MATCH);
    } else times.push(meta.since + IDLE_ROOM);
    await this.ctx.storage.setAlarm(Math.min(...times));
  }

  async alarm() {
    const meta = await this.meta();
    if (!meta) return;
    const now = Date.now();
    if (meta.status === 'playing') {
      if (now >= this.deadline(meta)) {
        const [a, b] = meta.gone; // both: nobody won
        await this.end(a && b ? null : a ? 1 : 0, 'forfeit');
        return;
      }
      if (now >= meta.startedAt + LONGEST_MATCH) { await this.end(null, 'timeout'); return; }
    } else if (now >= meta.since + IDLE_ROOM) {
      await this.closeRoom();
      return;
    }
    await this.schedule();
  }
}
