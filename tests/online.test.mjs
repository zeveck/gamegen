// --online: the shared netplay code, the server's files, publish.sh's
// online commands, and the docs. The server itself is play-tested with
// scripts/online-bots.mjs against `wrangler dev` (references/online.md);
// these tests need no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync, chmodSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = join(ROOT, 'skills/gamegen');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const TPL = 'skills/gamegen/templates/online';
const PUBLISH = join(SKILL, 'scripts/publish.sh');
const ACCT = '0123456789abcdef0123456789abcdef';

const netplay = await import(pathToFileURL(join(ROOT, TPL, 'netplay.js')));

// A tiny fight, whole numbers only.
const rules = {
  init: (seed) => ({ rng: seed >>> 0, t: 0, x: [100, 120], hp: [50, 50] }),
  step(s, inputs) {
    s.t++;
    for (let i = 0; i < 2; i++) {
      if (inputs[i] & 1) s.x[i] -= 2;
      if (inputs[i] & 2) s.x[i] += 2;
      if (inputs[i] & 4 && Math.abs(s.x[0] - s.x[1]) < 40) {
        s.rng = (Math.imul(s.rng, 1103515245) + 12345) >>> 0;
        s.hp[1 - i] -= 1 + (s.rng % 3);
        return [{ sound: 'hit' }];
      }
    }
  },
  winner: (s) => (s.hp[0] <= 0 ? 1 : s.hp[1] <= 0 ? 0 : s.t >= 600 ? 'draw' : null),
};

test('online: inputs pack and unpack, and the fingerprint follows the rules', () => {
  const list = [0, 0, 0, 5, 5, 1, 0, 0];
  assert.deepEqual(netplay.packInputs(list), [[0, 3], [5, 2], [1, 1], [0, 2]]);
  assert.deepEqual(netplay.unpackInputs(netplay.packInputs(list)), list);
  assert.equal(netplay.fingerprint(rules), netplay.fingerprint(rules), 'the same rules, the same fingerprint');
  const changed = { ...rules, step(s, i) { rules.step(s, i); s.hp[0] += 1; } };
  assert.notEqual(netplay.fingerprint(changed), netplay.fingerprint(rules), 'changed rules are told apart');
});

test('online: a player is ready only once they have picked, and stays ready through a reconnect', () => {
  const sent = [];
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const np = new netplay.Netplay({ server: 'http://127.0.0.1:8787', rules, storage });
  np.ws = { readyState: 1, send: (m) => sent.push(JSON.parse(m)), close() {} };
  np.status = 'connecting';
  np.receive({ t: 'room', code: 'BCDFG', you: 1, token: 'tok' });
  assert.equal(np.status, 'waiting');
  assert.ok(!sent.some((m) => m.t === 'ready'), 'joining alone sends no ready: the player picks first');
  np.ready('ember');
  assert.deepEqual(sent.at(-1), { t: 'ready', pick: 'ember' });
  // Back after a blip, before the match: ready again, with the same pick.
  np.status = 'reconnecting';
  np.receive({ t: 'room', code: 'BCDFG', you: 1, token: 'tok' });
  assert.equal(np.status, 'waiting');
  assert.deepEqual(sent.at(-1), { t: 'ready', pick: 'ember' });
  // After a match the room stays saved, for a reload's rematch.
  np.receive({ t: 'end', winner: 0, why: 'won', f: 300 });
  assert.match(store.get('netplay'), /"token":"tok"/);
  np.leave();
  assert.equal(store.get('netplay'), undefined);
});

test('online: rollback ends where playing the same inputs straight through does', () => {
  // One player's Netplay, fed the other's inputs late and in bursts.
  const sent = [];
  const np = new netplay.Netplay({ server: 'http://127.0.0.1:8787', rules, storage: null });
  np.ws = { readyState: 1, send: (m) => sent.push(m) };
  np.you = 0;
  np.receive({ t: 'start', seed: 7, picks: [null, null] });
  let x = 3;
  const rand = () => (x = (Math.imul(x, 1103515245) + 12345) >>> 0) >>> 16;
  const theirs = Array.from({ length: 400 }, () => (rand() % 3 === 0 ? 4 : rand() % 3));
  let delivered = 0, sounds = 0;
  for (let tick = 0; tick < 400; tick++) {
    np.tick(rand() & 7);
    sounds += np.takeEvents().length;
    // Their inputs arrive 5 frames late, 3 at a time.
    if (tick % 3 === 2) {
      const upTo = Math.min(theirs.length, tick - 5);
      if (upTo > delivered) { np.receive({ t: 'in', f: delivered, i: netplay.packInputs(theirs.slice(delivered, upTo)) }); delivered = upTo; }
    }
  }
  np.receive({ t: 'in', f: delivered, i: netplay.packInputs(theirs.slice(delivered)) });
  np.tick(0);
  // Straight through, with the real inputs.
  const conf = np.confirmed();
  const s = rules.init(7);
  for (let f = 0; f < conf - 1; f++) rules.step(s, [np.local[f], theirs[f]], f);
  assert.ok(conf > 300, `confirmed ${conf} frames`);
  assert.equal(netplay.checksum(np.snaps.get(conf - 1)), netplay.checksum(s), 'the replayed match matches');
  assert.ok(sent.some((m) => JSON.parse(m).t === 'sum'), 'checksums go to the referee');
  assert.ok(sounds > 0, 'events reach the game');
});

test('online: the server shares the game\'s rules and netplay, and its config fits Cloudflare\'s free plan', () => {
  const worker = read(`${TPL}/worker.js`);
  assert.match(worker, /import rules from '\.\.\/game\/rules\.js'/);
  assert.match(worker, /from '\.\.\/game\/netplay\.js'/);
  assert.match(worker, /ctx\.acceptWebSocket\(server/, 'hibernation API, so a waiting room costs nothing');
  const config = JSON.parse(read(`${TPL}/wrangler.jsonc`).replace(/^\s*\/\/.*$/gm, ''));
  assert.deepEqual(config.migrations, [{ tag: 'v1', new_sqlite_classes: ['Match'] }], 'SQLite Durable Objects (the only kind on the free plan)');
  assert.equal(config.durable_objects.bindings[0].class_name, 'Match');
  assert.equal(config.name, 'WORKER_NAME');
  assert.equal(config.vars.ALLOWED_ORIGINS, 'GAME_ORIGINS');
  // The deploy pins the same wrangler as the Cloudflare Pages upload.
  const pin = (f) => read(f).match(/wrangler@([\d.]+)/)[1];
  assert.equal(pin(`${TPL}/online.yml`), pin('skills/gamegen/templates/web/cloudflare.yml'));
  assert.equal(pin('skills/gamegen/references/online.md'), pin('skills/gamegen/templates/web/cloudflare.yml'));
  assert.match(read(`${TPL}/online.yml`), /secrets\.CLOUDFLARE_WORKERS_TOKEN/);
  // Every placeholder is one online.md says how to fill.
  const doc = read('skills/gamegen/references/online.md');
  for (const p of ['WORKER_NAME', 'GAME_ORIGINS', 'ONLINE_SERVER', 'SERVER_DIR', 'GAME_DIR']) assert.ok(doc.includes(p), p);
  // The bots and the lag proxy parse.
  for (const f of ['online-bots.mjs', 'lag-proxy.mjs']) {
    assert.equal(spawnSync(process.execPath, ['--check', join(SKILL, 'scripts', f)]).status, 0, f);
  }
});

// A Netplay in a match, with nothing on the other end.
function playing(you = 0, opts = {}) {
  const np = new netplay.Netplay({ server: 'http://127.0.0.1:8787', rules, storage: null, ...opts });
  np.wire = [];
  np.ws = { readyState: 1, send: (m) => np.wire.push(m === 'ping' ? m : JSON.parse(m)), close() {} };
  np.you = you;
  np.receive({ t: 'start', seed: 7, picks: [null, null] });
  return np;
}

test('online: at the end, a player\'s copy catches up to the frame that decided it, wrong guesses and sounds too (#92)', () => {
  const np = playing();
  np.tick(0);
  np.receive({ t: 'in', f: 0, i: [[0, 20]] });
  for (let i = 1; i < 30; i++) np.tick(0); // its own presses run 2 frames ahead
  np.takeEvents();
  let state = null, sounds = null;
  np.on('end', () => { state = netplay.checksum(np.state); sounds = np.takeEvents(); });
  np.receive({ t: 'in', f: 20, i: [[4, 12]] }); // they hit from frame 20: not what was guessed
  np.receive({ t: 'end', winner: 1, why: 'won', f: 32 });
  const s = rules.init(7);
  for (let f = 0; f < 32; f++) rules.step(s, [0, f < 20 ? 0 : 4], f);
  assert.equal(np.frame, 32);
  assert.equal(state, netplay.checksum(s));
  assert.equal(sounds.length, 12, 'the last hits are heard');
  np.receive({ t: 'end', winner: 1, why: 'won', f: 32 });
  assert.equal(np.frame, 32, 'told again, nothing moves');
});

test('online: takeConfirmed gives what really happened, once, and nothing a replay took back (#92)', () => {
  const step = (s, inputs, f) => { s.t++; return inputs[1] & 4 ? [{ ko: f }] : undefined; };
  const np = playing(0, { rules: { init: () => ({ t: 0 }), step, winner: () => null } });
  np.receive({ t: 'in', f: 0, i: [[0, 2], [4, 1]] }); // then guessed as held
  for (let i = 0; i < 8; i++) np.tick(0);
  assert.equal(np.takeEvents().length, 6, 'the guesses play at once');
  assert.deepEqual(np.takeConfirmed(), [{ ko: 2 }]);
  np.receive({ t: 'in', f: 3, i: [[4, 1], [0, 6]] });
  assert.deepEqual(np.takeConfirmed(), [{ ko: 3 }], 'nothing past the first wrong guess, before it is replayed');
  np.tick(0);
  assert.deepEqual(np.takeConfirmed(), []);
  assert.deepEqual(np.takeEvents(), []);
});

test('online: one held frame isn\'t slow, many are, and a lost ping is forgotten on reconnecting (#92)', () => {
  const np = playing();
  const said = [];
  np.on('quality', ({ quality }) => said.push(quality));
  np.slow(true); np.slow(false);
  assert.deepEqual(said, []);
  for (let i = 0; i < 9; i++) { np.slow(true); np.slow(false); }
  assert.deepEqual(said, ['slow']);
  np.holds = np.holds.map((t) => t - 2000);
  np.slow(false);
  assert.deepEqual(said, ['slow', 'good']);
  np.pingAt = Date.now() - 60000;
  np.startPings(); clearInterval(np.pingTimer);
  assert.ok(Date.now() - np.pingAt < 1000);
  assert.equal(np.wire.at(-1), 'ping');
});

test('online: blocked storage, no server filled in, and leaving while connecting are all quiet (#92)', async (t) => {
  assert.equal(netplay.serverAddress('ONLINE_SERVER'), null);
  assert.equal(netplay.serverAddress('https://duel.me.workers.dev'), 'https://duel.me.workers.dev');
  const was = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage'), RealWS = globalThis.WebSocket;
  t.after(() => { if (was) Object.defineProperty(globalThis, 'sessionStorage', was); else delete globalThis.sessionStorage; globalThis.WebSocket = RealWS; });
  globalThis.document = { addEventListener() {}, removeEventListener() {} };
  t.after(() => { delete globalThis.document; });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get() { throw new Error('blocked'); } });
  const np = new netplay.Netplay({ server: null, rules });
  assert.equal(np.rejoin(), null);
  const errors = [];
  np.on('error', ({ why }) => errors.push(why));
  await assert.rejects(np.create(), /unreachable/);
  assert.deepEqual(errors, ['unreachable']);
  globalThis.WebSocket = class { close() { this.onclose({ code: 1006 }); } };
  const two = new netplay.Netplay({ server: 'https://x.test', rules });
  two.on('error', ({ why }) => errors.push(why));
  const trying = two.create();
  two.leave();
  await assert.rejects(trying, /left/);
  assert.equal(errors.length, 1, 'no error for a player who left');
  assert.equal(two.status, 'idle');
});

test('online: a game knows whether the other player is there, ready or gone, with an older server too (#91)', async () => {
  const np = new netplay.Netplay({ server: 'http://127.0.0.1:8787', rules });
  const said = [], ends = [];
  np.on('peer', (p) => said.push(p)); np.on('end', (e) => ends.push(e.repeat));
  np.wire = [];
  np.ws = { readyState: 1, send: (m) => np.wire.push(JSON.parse(m)), close() {} };
  np.receive({ t: 'room', code: 'BCDFG', you: 0, token: 'tok' });
  assert.deepEqual(np.peer, { here: null, ready: null, left: false }, 'not known until the server says');
  np.receive({ t: 'peer', here: true, ready: false, left: false });
  np.receive({ t: 'peer', here: true, ready: false, left: false });
  assert.equal(said.length, 1, 'told only when it changes');
  np.receive({ t: 'start', seed: 7, picks: [null, null] });
  assert.equal(np.peer.ready, true);
  // An older server says only gone, back and again.
  np.receive({ t: 'gone', seconds: 30 }); assert.equal(np.peer.here, false);
  np.receive({ t: 'back' }); assert.equal(np.peer.here, true);
  np.receive({ t: 'end', winner: 0, why: 'won', f: 1 }); assert.equal(np.peer.ready, false);
  np.receive({ t: 'again', p: 1 }); assert.equal(np.peer.ready, true);
  // Told the result again: not counted twice, here or after a reload.
  np.receive({ t: 'end', winner: 0, why: 'won', f: 1 });
  assert.deepEqual(ends, [false]);
  const reloaded = new netplay.Netplay({ server: 'http://127.0.0.1:8787', rules, storage: np.storage });
  np.letGo(); // the page has gone
  reloaded.connect = () => null; await reloaded.rejoin();
  reloaded.on('end', (e) => ends.push(e.repeat));
  reloaded.receive({ t: 'end', winner: 0, why: 'won', f: 1 });
  assert.deepEqual(ends, [false, true]);
  np.leave(); reloaded.letGo();
  assert.deepEqual(np.wire.at(-1), { t: 'leave' });
});

test('online: a place in a room is kept for its own browser, one tab at a time (#99)', async (t) => {
  const store = () => { const m = new Map(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
  const places = store(), server = 'http://127.0.0.1:8787';
  const tab = (storage = store(), at = server) => {
    const np = new netplay.Netplay({ server: at, rules, storage, places });
    np.paths = [];
    np.connect = async (path) => {
      np.paths.push(path); np.wire = []; np.ws = { readyState: 1, send: (m) => np.wire.push(JSON.parse(m)), close() {} };
      if (np.refuse && path.includes('token')) throw new Error('unknown');
      np.status = 'connecting'; np.receive({ t: 'room', code: 'BCDFG', you: 1, token: path.match(/token=(\w+)/)?.[1] || 'tok' + tab.n++ });
    };
    t.after(() => np.letGo());
    return np;
  };
  tab.n = 1;
  const first = tab();
  await first.join('bcdfg');
  first.ready('ember');
  if (globalThis.navigator?.locks) {
    await new Promise((r) => setTimeout(r, 20));
    const second = tab();
    await second.join('BCDFG');
    assert.equal(second.token, 'tok2', 'a second tab, opened on purpose, joins as the other player');
    second.leave();
    const why = [];
    const copy = tab({ ...first.storage, removeItem() {} });
    copy.on('error', (e) => why.push(e.why));
    await assert.rejects(copy.rejoin(), /elsewhere/);
    assert.deepEqual([why, copy.paths], [['elsewhere'], []], 'a duplicated tab leaves the place alone');
    first.letGo(); // closed by mistake
    await new Promise((r) => setTimeout(r, 20));
    const other = tab(store(), 'https://another-game.test');
    await other.join('BCDFG');
    assert.equal(other.token, 'tok3', "another game's place isn't taken");
    other.leave();
    const back = tab();
    await back.join('BCDFG');
    assert.equal(back.token, 'tok1');
    assert.deepEqual(back.wire.at(-1), { t: 'ready', pick: 'ember' }, 'with what they had picked');
    back.letGo();
    await new Promise((r) => setTimeout(r, 20));
    // The room has gone since: join as anyone would.
    const late = tab();
    late.refuse = true;
    await late.join('BCDFG');
    assert.equal(late.token, 'tok4');
    assert.ok(!late.wire.some((m) => m.t === 'ready'), 'and pick again');
  }
  // Hidden: said before and after a match, never during one.
  const np = tab();
  await np.connect('/new');
  np.sayAway(true);
  assert.deepEqual(np.wire.at(-1), { t: 'away', away: true });
  np.status = 'playing'; np.wire = []; np.sayAway(true);
  assert.deepEqual(np.wire, []);
});

test('online: eight bits of input, unless the rules ask for more (#100)', async (t) => {
  assert.equal(netplay.fingerprint(rules), 'a30b3a2c', 'published games keep their fingerprint');
  const seen = [];
  const wide = { init: () => ({ t: 0 }), step(s, i) { seen.push(...i); s.t++; }, winner: () => null };
  netplay.fingerprint(wide);
  assert.ok(Math.max(...seen) <= 255, 'rules written for eight bits are never handed more');
  netplay.fingerprint({ ...wide, inputBits: 10 });
  assert.ok(Math.max(...seen) > 255 && Math.max(...seen) <= 1023);
  for (const inputBits of [4, 17, 9.5, '10']) assert.throws(() => netplay.fingerprint({ ...wide, inputBits }), /it can be 8 to 16/);
  for (const [inputBits, want] of [[undefined, 1], [10, 513]]) {
    const np = playing(0, { rules: { ...wide, inputBits } });
    np.tick(513);
    assert.equal(np.local.at(-1), want);
  }
  globalThis.WebSocketRequestResponsePair ??= class {};
  for (const [bits, v, want] of [['', 255, null], ['', 256, 1008], ['inputBits: 10, ', 1023, null], ['inputBits: 10, ', 1024, 1008]]) {
    const { Match } = await loadWorker(t, bits);
    const room = new Match({ setWebSocketAutoResponse() {}, getWebSockets: () => [], storage: { put() {}, setAlarm() {} } }, {});
    room._meta = { status: 'playing', gone: [0, 0], startedAt: Date.now() };
    room.m = { log: [[], []], heard: [Date.now(), Date.now()], startedAt: Date.now(), frame: 0, state: { t: 0 }, sums: new Map(), pending: [new Map(), new Map()] };
    let closed = null;
    await room.webSocketMessage({ close: (code) => { closed = code; }, deserializeAttachment: () => ({ p: 0 }) }, JSON.stringify({ t: 'in', f: 0, i: [[v, 1]] }));
    assert.equal(closed, want, `${bits}${v}`);
  }
});

test('online: rules-version.mjs notices any change to the rules\' files, and the fingerprint has it (#92)', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-rules-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'rules'));
  const run = (...a) => spawnSync(process.execPath, [join(SKILL, 'scripts/rules-version.mjs'), dir, ...a], { encoding: 'utf8' });
  writeFileSync(join(dir, 'rules.js'), "import version from './rules/version.js';\nimport { hit } from './rules/moves.js';\n");
  writeFileSync(join(dir, 'rules/moves.js'), 'export const hit = 5;\n');
  assert.equal(run('--check').status, 1);
  assert.equal(run().status, 0);
  const first = readFileSync(join(dir, 'rules/version.js'), 'utf8');
  assert.equal(run('--check').status, 0);
  writeFileSync(join(dir, 'rules/moves.js'), 'export const hit = 5;\r\n');
  assert.equal(run('--check').status, 0, 'a Windows checkout is the same rules');
  writeFileSync(join(dir, 'rules/moves.js'), 'export const hit = 6;\n');
  assert.equal(run('--check').status, 1);
  run();
  assert.notEqual(readFileSync(join(dir, 'rules/version.js'), 'utf8'), first);
  writeFileSync(join(dir, 'rules/version.js'), "export const RULES_ID = 'mine';\n");
  assert.equal(run().status, 1);
  assert.match(readFileSync(join(dir, 'rules/version.js'), 'utf8'), /mine/, "a game's own version.js is left alone");
  assert.notEqual(netplay.fingerprint({ ...rules, version: 'a' }), netplay.fingerprint({ ...rules, version: 'b' }));
});

// The server's own code, without Cloudflare: its two imports are pretend ones.
async function loadWorker(t, more = '') {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-worker-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'game')); mkdirSync(join(dir, 'server'));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  writeFileSync(join(dir, 'game/netplay.js'), read(`${TPL}/netplay.js`));
  writeFileSync(join(dir, 'game/rules.js'), `export default { ${more}init: () => ({ t: 0 }), step(s) { s.t++; }, winner: () => null };`);
  writeFileSync(join(dir, 'server/cf.js'), 'export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }');
  writeFileSync(join(dir, 'server/worker.js'), read(`${TPL}/worker.js`).replace("'cloudflare:workers'", "'./cf.js'"));
  return import(pathToFileURL(join(dir, 'server/worker.js')));
}

test('online: the server counts a message\'s frames before unpacking, and refuses what makes no sense (#90)', async (t) => {
  globalThis.WebSocketRequestResponsePair ??= class {};
  const { Match } = await loadWorker(t);
  const room = new Match({ setWebSocketAutoResponse() {}, getWebSockets: () => [], storage: { put() {}, setAlarm() {} } }, {});
  const send = async (msg) => {
    room._meta = { status: 'playing', gone: [0, 0], startedAt: Date.now() };
    room.m = { log: [[], []], heard: [Date.now(), Date.now()], startedAt: Date.now(), frame: 0, state: { t: 0 }, sums: new Map(), pending: [new Map(), new Map()] };
    let closed = null;
    await room.webSocketMessage({ close: (code) => { closed = code; }, deserializeAttachment: () => ({ p: 0 }) }, JSON.stringify(msg));
    return { closed, frames: room.m.log[0].length };
  };
  assert.deepEqual(await send({ t: 'in', f: 0, i: [[0, 3], [5, 2]] }), { closed: null, frames: 5 });
  // A count this big could never be unpacked: refused at once, so it was never tried.
  for (const i of [[[0, 1e15]], [[0, 200], [1, 161]], [[0, 1.5]], [[0, 0]], [[0, -1]], [[0, '3']], [[0, null]], [[0]], [7], [null], 'x', null, undefined, [[256, 1]], [[-1, 1]]]) {
    assert.deepEqual(await send({ t: 'in', f: 0, i }), { closed: 1008, frames: 0 }, JSON.stringify(i));
  }
  for (const msg of [null, 5, 'x', true]) assert.deepEqual(await send(msg), { closed: 1007, frames: 0 }, JSON.stringify(msg));
  // The bots check the same against the real server, with nothing big in it.
  assert.match(read('skills/gamegen/scripts/online-bots.mjs'), /\[\[0, 361\]\]/);
});

test('online: the server tells a player who sends no presses from the one waiting for them (#92)', async (t) => {
  globalThis.WebSocketRequestResponsePair ??= class {};
  const { Match } = await loadWorker(t);
  const said = [[], []];
  const room = new Match({ setWebSocketAutoResponse() {}, getWebSockets: (tag) => [{ readyState: 1, send: (m) => said[+tag[1]].push(JSON.parse(m).t) }], storage: { put() {}, setAlarm() {} } }, { SPEED_CHECK: 'off' });
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
  room._meta = { status: 'playing', gone: [0, 0], startedAt: Date.now() };
  room.m = { log: [[], []], heard: [Date.now(), Date.now()], startedAt: Date.now(), frame: 0, state: { t: 0 }, sums: new Map(), pending: [new Map(), new Map()], idle: null, pace: null };
  const send = (p, msg) => room.webSocketMessage({ close() { said[p].push('closed'); }, deserializeAttachment: () => ({ p }) }, JSON.stringify(msg));
  await send(0, { t: 'in', f: 0, i: [[0, 72]] });
  await send(1, { t: 'in', f: 0, i: [[0, 60]] });
  for (let i = 0; i < 14; i++) { t.mock.timers.tick(500); await send(0, { t: 'here' }); await send(1, { t: 'here' }); }
  assert.deepEqual(room._meta.gone.map(Boolean), [false, true], 'the one behind is the one who stopped');
  assert.ok(said[0].includes('gone') && !said[1].includes('gone'));
  assert.ok(!said[0].includes('back'), 'saying "here" does not bring them back');
  await send(1, { t: 'in', f: 60, i: [[0, 12]] });
  assert.equal(said[0].filter((x) => x === 'back').length, 1);
  assert.deepEqual(room._meta.gone, [0, 0]);
  // Two who both play, one a little behind, are left alone.
  for (let i = 0; i < 20; i++) { t.mock.timers.tick(500); for (const p of [0, 1]) await send(p, { t: 'in', f: room.m.log[p].length, i: [[0, 30]] }); }
  assert.deepEqual(room._meta.gone, [0, 0]);
});

test('online: with both players away the match is saved, and taken up again when either is back (#103)', async (t) => {
  globalThis.WebSocketRequestResponsePair ??= class {};
  const { Match } = await loadWorker(t);
  const flush = async () => { for (let i = 0; i < 50; i++) await null; };
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1e12 });
  const pass = async (seconds) => { for (let i = 0; i < seconds; i++) { t.mock.timers.tick(1000); await flush(); } };
  const setup = async () => {
    const kept = new Map(), said = [[], []];
    let alarm = 0;
    const ctx = {
      setWebSocketAutoResponse() {},
      getWebSockets: (tag) => (tag ? [{ readyState: 1, send: (m) => said[+tag[1]].push(JSON.parse(m)) }] : []),
      storage: {
        get: async (k) => structuredClone(kept.get(k)), put: async (k, v) => { kept.set(k, structuredClone(v)); },
        delete: async (k) => kept.delete(k), setAlarm: async (at) => { alarm = at; },
      },
    };
    const r = { kept, said, room: new Match(ctx, { SPEED_CHECK: 'off' }), get alarm() { return alarm; } };
    r.sleep = () => { r.room = new Match(ctx, { SPEED_CHECK: 'off' }); }; // only what was stored is left
    r.send = (p, msg) => r.room.webSocketMessage({ close(code) { said[p].push({ t: 'closed', code }); }, deserializeAttachment: () => ({ p }) }, JSON.stringify(msg));
    r.last = (p, type) => said[p].filter((m) => m.t === type).at(-1);
    r.gone = () => kept.get('meta').gone.map(Boolean);
    kept.set('meta', { code: 'BBBBB', tokens: ['a', 'b'], picks: [null, null], ready: [true, true], again: [false, false], away: [false, false], status: 'waiting', gone: [0, 0], since: Date.now(), seed: 0, startedAt: 0 });
    await r.room.meta(); await r.room.start();
    for (const p of [0, 1]) await r.send(p, { t: 'in', f: 0, i: [[0, 40], [5, 30 + p]] });
    return r;
  };

  // Both quiet at once: noticed with nobody saying anything, and saved.
  let r = await setup();
  await pass(5);
  assert.deepEqual(r.gone(), [true, true]);
  assert.ok(r.kept.has('match'));
  r.sleep(); await pass(60);
  await r.send(0, { t: 'here' });
  assert.deepEqual(r.gone(), [false, true]);
  assert.equal(r.last(0, 'end'), undefined);
  assert.deepEqual(r.last(0, 'gone'), { t: 'gone', seconds: 30 }, 'the one still away has the whole time from here');
  assert.equal(r.alarm, Date.now() + 30000);
  assert.ok(!r.kept.has('match'), 'played on from here: the saved one is out of date');
  assert.deepEqual([r.room.m.frame, r.room.m.state.t, r.room.m.log.map((l) => l.length)], [70, 70, [70, 71]]);
  assert.equal(r.room.m.sums.size, 1);
  await r.send(1, { t: 'in', f: 71, i: [[5, 4]] });
  await r.send(0, { t: 'in', f: 70, i: [[0, 5]] });
  assert.deepEqual([r.gone(), r.room.m.frame, r.last(0, 'back')], [[false, false], 75, { t: 'back' }]);

  // One away, then the other, and only one comes back: they win 30 seconds later.
  for (let i = 0; i < 5; i++) { await pass(1); await r.send(0, { t: 'here' }); }
  assert.deepEqual(r.gone(), [false, true]);
  await pass(10);
  assert.deepEqual(r.gone(), [true, true]);
  r.sleep(); await pass(20);
  await r.send(0, { t: 'here' });
  for (let i = 0; i < 31 && !r.last(0, 'end'); i++) { await pass(1); await r.send(0, { t: 'here' }); if (Date.now() >= r.alarm) await r.room.alarm(); }
  assert.deepEqual([r.last(0, 'end').winner, r.last(0, 'end').why], [0, 'forfeit']);

  // The one waiting is gone now and then: the other's time still runs out.
  r = await setup();
  const t0 = Date.now();
  while (!r.last(0, 'end') && Date.now() - t0 < 200000) {
    for (let i = 0; i < 15 && !r.last(0, 'end'); i++) { await pass(1); if (i < 10) await r.send(0, { t: 'here' }); if (Date.now() >= r.alarm) await r.room.alarm(); }
  }
  assert.deepEqual([r.last(0, 'end')?.winner, r.last(0, 'end')?.why], [0, 'forfeit']);
  assert.ok(Date.now() - t0 < 90000, `after ${(Date.now() - t0) / 1000} s`);

  // One who'd stopped pressing, but is still there when the other goes, is the one waiting.
  r = await setup();
  for (let i = 0; i < 8; i++) { await pass(1); await r.send(0, { t: 'here' }); await r.send(1, { t: 'in', f: 71 + i, i: [[0, 1]] }); }
  assert.deepEqual(r.gone(), [true, false]);
  for (let i = 0; i < 6; i++) { await pass(1); await r.send(0, { t: 'here' }); }
  assert.deepEqual(r.gone(), [false, true]);

  // Nobody comes back: two minutes, and no winner.
  r = await setup();
  await pass(5); r.sleep();
  const since = Math.max(...r.kept.get('meta').gone);
  assert.equal(r.alarm, since + 120000);
  await pass(125); await r.room.alarm();
  assert.deepEqual([r.last(0, 'end').winner, r.last(0, 'end').why], [null, 'forfeit']);
  assert.ok(!r.kept.has('match'));

  // The game was updated meanwhile, with other rules: it can't go on.
  r = await setup();
  await pass(5); r.sleep();
  r.kept.get('match').version = 'other';
  await r.send(1, { t: 'here' });
  assert.equal(r.last(1, 'end').why, 'interrupted');
});

test('online: publishing brings in the current netplay.js and worker.js, together, and only when unedited', (t) => {
  const released = read(`${TPL}/released.txt`);
  for (const f of ['netplay.js', 'worker.js']) {
    const sum = createHash('sha256').update(read(`${TPL}/${f}`)).digest('hex');
    assert.ok(released.includes(`${sum}  ${f}\n`), `${f} changed: add "${sum}  ${f}" to templates/online/released.txt`);
  }
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-online-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  // A copy of the skill whose list also knows a pretend older pair.
  const skill = join(dir, 'skill');
  mkdirSync(join(skill, 'scripts'), { recursive: true }); mkdirSync(join(skill, 'templates/online'), { recursive: true });
  writeFileSync(join(skill, 'scripts/publish.sh'), readFileSync(PUBLISH));
  for (const f of ['netplay.js', 'worker.js']) writeFileSync(join(skill, 'templates/online', f), read(`${TPL}/${f}`));
  const old = { 'netplay.js': '// old netplay\n', 'worker.js': '// old worker\n' };
  writeFileSync(join(skill, 'templates/online/released.txt'), released + Object.entries(old).map(([f, s]) => `${createHash('sha256').update(s).digest('hex')}  ${f}\n`).join(''));
  const game = (net, worker, main = 'worker.js') => {
    mkdirSync(join(dir, 'game'), { recursive: true }); mkdirSync(join(dir, 'server'), { recursive: true });
    writeFileSync(join(dir, 'game/netplay.js'), net); writeFileSync(join(dir, 'server/worker.js'), worker);
    writeFileSync(join(dir, 'server/wrangler.jsonc'), read(`${TPL}/wrangler.jsonc`).replace('"worker.js"', `"${main}"`));
    const out = spawnSync('bash', [join(skill, 'scripts/publish.sh'), 'online-files', 'game', 'server'], { cwd: dir, encoding: 'utf8' }).stdout.trim();
    return [out, readFileSync(join(dir, 'game/netplay.js'), 'utf8'), readFileSync(join(dir, 'server/worker.js'), 'utf8')];
  };
  const now = [read(`${TPL}/netplay.js`), read(`${TPL}/worker.js`)];
  assert.deepEqual(game(old['netplay.js'], old['worker.js']), ['online files: updated game/netplay.js and server/worker.js', ...now]);
  assert.deepEqual(game(old['netplay.js'].replace('\n', '\r\n'), now[1]), ['online files: updated game/netplay.js and server/worker.js', ...now]);
  assert.deepEqual(game(...now), ['online files: current', ...now]);
  const mine = old['worker.js'] + '// mine\n';
  assert.deepEqual(game(old['netplay.js'], mine), ['online files: behind, but server/worker.js was edited, so both were left alone', old['netplay.js'], mine]);
  const wrapped = game(old['netplay.js'], old['worker.js'], 'index.js');
  assert.match(wrapped[0], /adds code of its own around worker\.js, so both were left alone/);
  assert.deepEqual(wrapped.slice(1), [old['netplay.js'], old['worker.js']]);
  assert.match(read('skills/gamegen/references/online.md'), /publish\.sh online-files game server/);
});

test('online: only online games read the online guides, and the flag is everywhere', () => {
  const skill = read('skills/gamegen/SKILL.md');
  assert.match(skill, /^\| `--online` \|/m);
  assert.match(skill, /read `references\/online\.md`/);
  assert.doesNotMatch(skill, /online-rollback|rollback/i, 'SKILL.md has only the gate');
  assert.match(read('skills/gamegen/references/online.md'), /online-rollback\.md/);
  assert.match(read('README.md'), /^### Online play$/m);
  assert.match(read('README.md'), /CLOUDFLARE_WORKERS_TOKEN/);
  assert.match(read('skills/gamegen/references/help.md'), /^## --online$/m);
  assert.match(read('skills/gamegen/references/publish.md'), /"Publishing it" in online\.md/);
});

// publish.sh's online commands, against a pretend Cloudflare.
function online(dir, args, { state = {} } = {}) {
  const bin = join(dir, '.stub-bin');
  mkdirSync(bin, { recursive: true });
  const file = join(dir, 'cf.json');
  if (!existsSync(file)) writeFileSync(file, JSON.stringify({ subdomain: null, scripts: [], ...state }));
  writeFileSync(join(bin, 'curl'), `#!${process.execPath}
const fs = require('fs');
const a = process.argv.slice(2);
let method = 'GET', url = '', out = '', headers = '', body = '';
for (let i = 0; i < a.length; i++) {
  if (a[i] === '-X') method = a[++i];
  else if (a[i] === '-o') out = a[++i];
  else if (a[i] === '-H') headers = fs.readFileSync(a[++i].slice(1), 'utf8');
  else if (a[i] === '--data-binary') body = fs.readFileSync(0, 'utf8');
  else if (a[i] === '-w' || a[i] === '--max-time') i++;
  else if (!a[i].startsWith('-')) url = a[i];
}
const st = JSON.parse(fs.readFileSync(${JSON.stringify(file)}, 'utf8'));
const path = url.replace('https://api.cloudflare.com/client/v4/accounts/${ACCT}/workers', '');
fs.appendFileSync(${JSON.stringify(join(dir, 'calls.log'))}, method + ' ' + path + (body ? ' ' + body : '') + '\\n');
const reply = (code, result, errors = []) => { fs.writeFileSync(out, JSON.stringify({ success: code === 200, errors, result })); process.stdout.write(String(code)); };
if (!/^Authorization: Bearer WKTOKEN$/m.test(headers)) return reply(401, null, [{ code: 10000, message: 'Authentication error' }]);
if (path === '/scripts') return reply(200, st.scripts.map((id) => ({ id })));
if (path === '/subdomain') {
  if (method === 'GET') return st.subdomain ? reply(200, { subdomain: st.subdomain }) : reply(404, null, [{ code: 10007, message: 'This account does not have a workers.dev subdomain.' }]);
  st.subdomain = JSON.parse(body).subdomain; fs.writeFileSync(${JSON.stringify(file)}, JSON.stringify(st));
  return reply(200, { subdomain: st.subdomain });
}
const m = path.match(/^\\/scripts\\/([^/]+)\\/settings$/);
if (m) return st.scripts.includes(m[1]) ? reply(200, {}) : reply(404, null, [{ code: 10007, message: 'not found' }]);
reply(405, null, [{ code: 7003, message: 'No route' }]);
`);
  chmodSync(join(bin, 'curl'), 0o755);
  writeFileSync(join(bin, 'gh'), `#!/bin/sh
echo "$*" >> "${join(dir, 'gh.log')}"
case "$*" in "secret set"*) printf '%s=%s\\n' "$3" "$(cat)" >> "${join(dir, 'gh.stdin')}" ;; esac
`);
  chmodSync(join(bin, 'gh'), 0o755);
  const r = spawnSync('bash', [PUBLISH, ...args], { cwd: dir, encoding: 'utf8', env: { PATH: `${bin}:/usr/bin:/bin`, HOME: dir } });
  const log = join(dir, 'calls.log');
  return { ...r, calls: existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : [] };
}

test('online publish: checks its own key read-only, and never prints it', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-online-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.match(online(dir, ['online-check']).stdout, /CLOUDFLARE_WORKERS_TOKEN isn't set in \.env, or in ~\/\.config\/gamegen\/env \(README\.md, "Online play"/);
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WRONG\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\n`);
  assert.match(online(dir, ['online-check']).stdout, /the token was refused/);
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_API_TOKEN=PAGESTOKEN\nCLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\n`);
  let r = online(dir, ['online-check', 'frog-duel']);
  assert.equal(r.stdout, 'online: ok (it can manage Workers in this account)\nsubdomain: none\n');
  assert.ok(r.calls.every((c) => c.startsWith('GET ')));
  writeFileSync(join(dir, 'cf.json'), JSON.stringify({ subdomain: 'zeveck', scripts: ['frog-duel'] }));
  r = online(dir, ['online-check', 'frog-duel']);
  assert.match(r.stdout, /subdomain: zeveck\nurl: https:\/\/frog-duel\.zeveck\.workers\.dev\n$/);
  assert.ok(!/WKTOKEN|PAGESTOKEN/.test(r.stdout + r.stderr));
  // A Worker name that's taken gets the next free one.
  assert.equal(online(dir, ['online-worker', 'frog-duel']).stdout, 'taken: frog-duel\nfree: frog-duel-2\n');
  assert.equal(online(dir, ['online-worker', 'toad-duel']).stdout, 'free: toad-duel\n');
  assert.match(online(dir, ['online-worker', 'Frog_Duel']).stdout, /can't be a Worker name/);
});

test('online publish: the workers.dev name is set only when there is none, and the secrets go by stdin', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-online-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, '.env'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\n`);
  assert.equal(online(dir, ['online-subdomain', 'zeveck']).stdout, 'subdomain: zeveck (set)\n');
  const again = online(dir, ['online-subdomain', 'someone-else']);
  assert.equal(again.stdout, "subdomain: this account's is already zeveck, so it was left alone\n");
  assert.ok(!again.calls.some((c) => c.startsWith('PUT') && c.includes('someone-else')));
  const r = online(dir, ['online-repo', 'me/frog-duel']);
  assert.equal(r.stdout, 'secrets: set (CLOUDFLARE_WORKERS_TOKEN, CLOUDFLARE_ACCOUNT_ID)\n');
  assert.equal(readFileSync(join(dir, 'gh.stdin'), 'utf8'), `CLOUDFLARE_WORKERS_TOKEN=WKTOKEN\nCLOUDFLARE_ACCOUNT_ID=${ACCT}\n`);
  assert.ok(!readFileSync(join(dir, 'gh.log'), 'utf8').includes('WKTOKEN'));
});
