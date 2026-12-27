#!/usr/bin/env node
// Play an --online game's matches with bots, through its real server
// (references/online.md, "Play-testing it"). Each bot is the game's own
// netplay.js and rules.js, pressing random buttons; the server referees.
//
//   node online-bots.mjs <game folder> [--server ws://127.0.0.1:8787]
//        [--matches 4] [--parallel 2] [--fast 1] [--test all|play|rematch|drop|reload|hide|both|stall|away|leave|room|place|cheat|limits]
//
// --fast N runs N frames a tick (only with the server's SPEED_CHECK=off).
// Exits 1 if any check failed. Needs Node 22 or later (its own WebSocket).
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { rulesVersion } from './rules-version.mjs';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : dflt; };
const dir = args[0] && !args[0].startsWith('--') ? args[0] : null;
if (!dir || typeof WebSocket === 'undefined') {
  console.error('Usage: node online-bots.mjs <game folder> [--server ws://127.0.0.1:8787] [--matches 4] [--parallel 2] [--fast 1] [--test all|play|rematch|drop|reload|hide|both|stall|away|leave|room|place|cheat|limits]\n(Node 22 or later.)');
  process.exit(2);
}
const server = opt('server', 'ws://127.0.0.1:8787');
const matches = +opt('matches', 4);
const parallel = +opt('parallel', 2);
const fast = +opt('fast', 1);
const test = opt('test', 'all');
const { Netplay, fingerprint, inputMask } = await import(pathToFileURL(path.resolve(dir, 'netplay.js')));
const rules = (await import(pathToFileURL(path.resolve(dir, 'rules.js')))).default;
const inputs = (inputMask ? inputMask(rules) : 255) + 1; // how many different ones there are
const picks = rules.testPicks || [null, null];

let failures = 0;
const named = rulesVersion(dir);
if (!rules.version) console.log('note: the rules have no version, so some changes to them go unnoticed (online-rollback.md, "The rules")');
else if (named.mine && (!named.current || rules.version !== named.version)) { console.log('  FAIL: rules/version.js is out of date: run rules-version.mjs'); failures++; }
const fail = (what) => { failures++; console.log('  FAIL: ' + what); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function integersOnly(v, where = 'state') {
  if (typeof v === 'number') { if (!Number.isInteger(v)) throw new Error(`${where} is ${v}: not a whole number`); return; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) integersOnly(x, where + '.' + k);
}

// A bot: holds a random set of buttons for a random while.
function bot(np, label, { tamper } = {}) {
  const b = { np, label, held: 0, left: 0, ticks: 0, holds: 0, rollbacks: 0, deepest: 0, sounds: 0, end: null, errors: [] };
  if (tamper) { // a changed copy: gives itself an edge the server's copy doesn't
    np.rules = { ...rules, step(s, inputs, f) { const e = rules.step(s, inputs, f); s.__edge = (s.__edge || 0) + 1; return e; } };
  }
  const origTick = np.tick.bind(np);
  np.tick = (input) => {
    const before = np.rollbackFrom < np.frame ? np.frame - np.rollbackFrom : 0;
    if (before) { b.rollbacks++; b.deepest = Math.max(b.deepest, before); }
    return origTick(input);
  };
  np.on('end', (e) => { b.end = e; });
  np.on('error', (e) => { b.errors.push(e.why); });
  b.step = () => {
    if (np.status !== 'playing' && np.status !== 'paused') return;
    if (b.left-- <= 0) { b.held = Math.floor(Math.random() * inputs); b.left = 5 + Math.floor(Math.random() * 40); }
    if (!np.tick(b.held)) b.holds++;
    b.ticks++;
    b.sounds += np.takeEvents().length;
    if (np.status === 'playing' && np.frame % 60 === 0 && np.snaps.get(np.frame)) {
      try { integersOnly(np.snaps.get(np.frame)); } catch (e) { b.errors.push(e.message); }
    }
  };
  return b;
}

// Run bots' loops at 60 frames a second (times --fast) until done().
async function run(bots, done, limitMs = 30 * 60 * 1000) {
  const t0 = Date.now();
  let next = performance.now();
  while (!done() && Date.now() - t0 < limitMs) {
    const now = performance.now();
    while (next <= now) { for (let k = 0; k < fast; k++) for (const b of bots) b.step(); next += 1000 / 60; }
    await sleep(Math.max(1, next - performance.now()));
  }
}

async function pair(opts = {}) {
  const a = new Netplay({ server, rules });
  const b = new Netplay({ server, rules });
  const ba = bot(a, 'p0', opts.a), bb = bot(b, 'p1', opts.b);
  const room = await a.create();
  a.ready(picks[0]);
  await b.join(room.code);
  b.ready(picks[1]);
  await run([ba, bb], () => a.status === 'playing' && b.status === 'playing', 10000);
  return { a, b, ba, bb, code: room.code };
}

function summary(x) {
  return `${x.label}: ${x.np.frame} frames, ${x.rollbacks} replays (deepest ${x.deepest}), held ${x.np.held.waiting} waiting + ${x.np.held.evening} evening, ${x.sounds} sounds, ${(x.np.messages / (x.np.frame / 60)).toFixed(1)} messages a second, ping ${x.np.ping} ms`;
}

async function playMatch(n) {
  const { a, b, ba, bb } = await pair();
  if (a.status !== 'playing') { fail(`match ${n}: didn't start (${a.status}/${b.status})`); return; }
  await run([ba, bb], () => ba.end && bb.end);
  const ea = ba.end, eb = bb.end;
  console.log(`match ${n}: ${ea ? `${ea.why}, winner ${ea.winner}` : 'no end'}; ${summary(ba)}; ${summary(bb)}`);
  if (!ea || !eb) return fail(`match ${n}: no result`);
  if (ea.why !== 'won') fail(`match ${n}: ended "${ea.why}", not won${ea.who !== undefined ? ` (player ${ea.who}'s copy disagreed)` : ''}`);
  if (ea.winner !== eb.winner) fail(`match ${n}: the players were told different winners`);
  for (const x of [ba, bb]) {
    if (x.errors.length) fail(`match ${n} ${x.label}: ${x.errors.join('; ')}`);
    // The player's own copy, at the frame the server decided it, agrees.
    const s = x.np.snaps.get(ea.frame);
    if (!s) fail(`match ${n} ${x.label}: its copy of frame ${ea.frame} is gone`);
    else if (rules.winner(s) !== ea.winner) fail(`match ${n} ${x.label}: its own copy shows another result`);
  }
  a.leave(); b.leave();
}

// The page goes, without a word: its connection, and its hold on its place.
function closeTab(np) { np.left = true; np.ws.close(); np.status = 'idle'; np.letGo?.(); }

async function dropAndReturn(reload) {
  const what = reload ? 'reload' : 'drop';
  const { a, b, ba, bb } = await pair();
  await run([ba, bb], () => a.frame > 240, 20000);
  let paused = false;
  a.on('gone', () => { paused = true; });
  const framesBefore = b.frame;
  let bb2 = bb;
  if (reload) { // a fresh page: a new Netplay, the same sessionStorage
    const storage = b.storage;
    closeTab(b);
    await sleep(3000);
    const b2 = new Netplay({ server, rules, storage });
    bb2 = bot(b2, 'p1 (reloaded)');
    await b2.rejoin();
  } else {
    b.ws.close(); // Netplay comes back by itself
    await sleep(3000);
  }
  await run([ba, bb2], () => bb2.np.status === 'playing' && a.status === 'playing' && bb2.np.frame > framesBefore + 60, 20000);
  console.log(`${what}: other player saw the pause: ${paused}; back at frame ${bb2.np.frame} (was ${framesBefore}); ${summary(ba)}; ${summary(bb2)}`);
  if (!paused) fail(`${what}: the other player wasn't told`);
  if (bb2.np.status !== 'playing') fail(`${what}: didn't get back in (${bb2.np.status})`);
  await run([ba, bb2], () => ba.end && bb2.end);
  if (!ba.end || ba.end.why !== 'won') fail(`${what}: the match didn't finish normally after the return (${ba.end?.why})`);
  a.leave(); bb2.np.leave();
}

// A hidden tab: the page stops running, but its connection stays open.
async function hide() {
  const { a, b, ba, bb } = await pair();
  await run([ba, bb], () => a.frame > 240, 20000);
  let gone = false, back = false;
  a.on('gone', () => { gone = true; });
  a.on('back', () => { back = true; });
  await run([ba], () => gone, 8000);
  console.log(`hide: the other player was told after a quiet spell: ${gone}`);
  if (!gone) fail('hide: a player gone quiet should count as gone after a few seconds');
  await run([ba, bb], () => back && a.status === 'playing', 5000);
  console.log(`hide: back when the page ran again: ${back}`);
  if (!back) fail('hide: the quiet player coming back should resume the match');
  await run([ba, bb], () => ba.end && bb.end);
  if (!ba.end || ba.end.why !== 'won') fail(`hide: the match didn't finish normally (${ba.end?.why})`);
  a.leave(); b.leave();
}

// Both players away at once, for long enough that the server puts the room to
// sleep (about 10 seconds): the match goes on when they're back. Three ways,
// side by side.
async function both() {
  const QUIET = 16000; // both silent this long
  const ways = {
    'both hidden at once': async ({ a, ba, bb }) => { await sleep(QUIET); return [ba, bb]; },
    'one hidden, then the one waiting': async ({ a, b, ba, bb }) => {
      await run([ba], () => a.status === 'paused', 8000);
      await sleep(QUIET);
      await run([bb], () => false, 1500); // the first one's back first, and waits
      if (b.status !== 'paused' || bb.end) fail(`both: the first one back should wait for the other (${b.status})`);
      return [ba, bb];
    },
    'both connections lost': async ({ a, b }) => {
      const seats = [a, b].map((np) => { closeTab(np); return np.storage; });
      await sleep(QUIET);
      const bots = [];
      for (const storage of seats) {
        const back = bot(new Netplay({ server, rules, storage }), 'back');
        bots.push(back);
        await back.np.rejoin();
        await run(bots, () => back.np.state, 3000);
      }
      return bots;
    },
  };
  await Promise.all(Object.entries(ways).map(async ([what, way]) => {
    const p = await pair();
    await run([p.ba, p.bb], () => p.a.frame > 240 && p.b.frame > 240, 20000);
    const before = p.a.frame;
    const bots = await way(p);
    const [x, y] = bots.map((b) => b.np);
    await run(bots, () => bots.some((b) => b.end) || (x.confirmed() > before + 60 && y.confirmed() > before + 60), 10000);
    const early = bots.find((b) => b.end && b.end.why !== 'won');
    const on = !early && Math.min(x.confirmed(), y.confirmed()) > before;
    console.log(`both: ${what}: ${early ? `ended "${early.end.why}"` : `${x.status}, from frame ${before} to ${x.frame}`}`);
    if (!on) fail(`both: ${what}: the match should go on when they're back`);
    else {
      await run(bots, () => bots.every((b) => b.end));
      if (bots.some((b) => b.end?.why !== 'won')) fail(`both: ${what}: the match didn't finish normally (${bots.map((b) => b.end?.why)})`);
    }
    x.leave(); y.leave();
  }));
}

// A page that still says it's there but sends no presses.
async function stall() {
  const { a, b, ba, bb } = await pair();
  await run([ba, bb], () => a.frame > 240, 20000);
  let gone = false, back = false, wrong = false;
  a.on('gone', () => { gone = true; });
  a.on('back', () => { back = true; });
  b.on('gone', () => { wrong = true; });
  const here = setInterval(() => b.send({ t: 'here' }), 500);
  await run([ba], () => gone, 12000);
  await run([ba], () => false, 2000); // saying so doesn't bring them back
  console.log(`stall: a player who sends no presses counts as gone: ${gone}`);
  if (!gone || back) fail('stall: a player whose presses stop should count as gone until they start again');
  clearInterval(here);
  await run([ba, bb], () => back, 5000);
  console.log(`stall: back once their presses came: ${back}`);
  if (!back) fail('stall: presses coming again should resume the match');
  if (wrong) fail('stall: the player who was waiting counted as gone');
  a.leave(); b.leave();
}

// Away (a phone in another app) until the match ended without them: on
// their return they're told how it ended, not left reconnecting.
async function away() {
  const { a, b, ba, bb } = await pair();
  await run([ba, bb], () => a.frame > 240, 20000);
  const storage = b.storage;
  closeTab(b);
  await run([ba], () => ba.end, 45000);
  const b2 = new Netplay({ server, rules, storage });
  const bb2 = bot(b2, 'p1 (back)');
  await b2.rejoin().catch(() => {});
  await run([bb2], () => bb2.end, 5000);
  console.log(`away: back after it ended: ${b2.status}${bb2.end ? `, told ${bb2.end.why}` : ''}`);
  if (!bb2.end || bb2.end.why !== 'forfeit') fail('away: a player back after the match ended should be told it ended');
  a.leave(); b2.leave();
}

async function leave() {
  const { a, b, ba, bb } = await pair();
  await run([ba, bb], () => a.frame > 240, 20000);
  b.leave();
  const t = Date.now();
  await run([ba], () => ba.end && a.peer.left, 5000);
  console.log(`leave: ${ba.end ? `${ba.end.why}, winner ${ba.end.winner}, after ${((Date.now() - t) / 1000).toFixed(1)} s` : 'no end after 5 s'}`);
  if (!ba.end || ba.end.why !== 'forfeit' || ba.end.winner !== 0) fail('leave: the one who stayed should win by forfeit at once');
  if (!a.peer.left || a.peer.here) fail('leave: the one who stayed should be told a rematch has nobody to play');
  a.leave();

  // While it's paused, too: the one who gives up waiting loses.
  const two = await pair();
  await run([two.ba, two.bb], () => two.a.frame > 60, 20000);
  const storage = two.b.storage;
  closeTab(two.b);
  await run([two.ba], () => two.a.status === 'paused', 5000);
  two.a.leave();
  await sleep(300);
  const back = bot(new Netplay({ server, rules, storage }), 'p1 (back)');
  await back.np.rejoin().catch(() => {});
  await run([back], () => back.end, 3000);
  console.log(`leave: while paused: ${back.end ? `${back.end.why}, winner ${back.end.winner}` : 'no end'}`);
  if (back.end?.winner !== 1) fail('leave: leaving a paused match should end it, for the other player');
  back.np.leave();
}

// Before a match and after it: each player knows whether the other is there
// and ready, a place that's left is free, and the results survive a drop.
async function room() {
  const a = new Netplay({ server, rules }), b = new Netplay({ server, rules });
  const ba = bot(a, 'p0'), bb = bot(b, 'p1');
  const told = [];
  a.on('peer', ({ here, ready, left }) => told.push(left ? 'left' : `${here ? 'here' : 'away'}${ready ? ' ready' : ''}`));
  const say = async (what, want) => {
    for (let i = 0; i < 40 && told.at(-1) !== want; i++) await sleep(50);
    console.log(`room: ${what}: the other player is told "${told.at(-1)}"`);
    if (told.at(-1) !== want) fail(`room: ${what}: expected "${want}"`);
  };
  const { code } = await a.create();
  await say('nobody yet', 'away');
  await b.join(code);
  await say('joined', 'here');
  b.ready(picks[1]);
  await say('picked', 'here ready');
  b.leave();
  await say('left before the match', 'away');
  await b.join(code); // by the same link
  await say('came back', 'here');
  a.ready(picks[0]); b.ready(picks[1]);
  await run([ba, bb], () => ba.end && bb.end);
  if (ba.end?.why !== 'won') fail(`room: the match didn't finish normally (${ba.end?.why})`);
  let ends = 0;
  b.on('end', () => { ends++; });
  await say('after the match', 'here');
  b.ws.close(); // on the results: comes back by itself
  b.rematch();
  await say('dropped, and asked for a rematch', 'here ready');
  if (ends) fail('room: coming back to the results should not give them again');
  a.rematch();
  await run([ba, bb], () => a.status === 'playing' && b.status === 'playing', 5000);
  console.log(`room: the rematch: ${a.status}`);
  if (a.status !== 'playing' || b.status !== 'playing') fail('room: a rematch asked for while away should still start');
  a.leave(); b.leave();
}

async function rematch() {
  const { a, b, ba, bb } = await pair();
  await run([ba, bb], () => ba.end && bb.end);
  const first = a.seed;
  ba.end = bb.end = null;
  a.rematch(); b.rematch();
  await run([ba, bb], () => a.status === 'playing' && b.status === 'playing', 5000);
  console.log(`rematch: ${a.status === 'playing' ? `started again (new seed: ${a.seed !== first})` : 'did not start'}`);
  if (a.status !== 'playing' || b.status !== 'playing') fail('rematch: both asking should start a new match');
  // A dropped connection in the rematch comes back too.
  await run([ba, bb], () => a.frame > 120, 5000);
  b.ws.close();
  await sleep(2000);
  await run([ba, bb], () => a.status === 'playing' && b.status === 'playing' && b.frame > 240, 15000);
  console.log(`rematch: back after a drop: ${b.status}`);
  if (b.status !== 'playing') fail('rematch: a dropped connection in a rematch should come back');
  a.leave(); b.leave();
}

async function cheat() {
  const { a, b, ba, bb } = await pair({ b: { tamper: true } });
  await run([ba, bb], () => ba.end, 10000);
  console.log(`cheat: ${ba.end ? `${ba.end.why}, player ${ba.end.who}'s copy` : 'not caught in 10 s'}`);
  if (!ba.end || ba.end.why !== 'desync' || ba.end.who !== 1) fail('cheat: a changed copy should be caught within a few seconds');
  a.leave(); b.leave();
}

// Places in a room: a tab closed by mistake gets its own back from the link,
// a duplicated tab leaves it alone, and nothing starts while a player's away.
async function place() {
  const a = new Netplay({ server, rules }), b = new Netplay({ server, rules });
  const ba = bot(a, 'p0'), bb = bot(b, 'p1');
  const { code } = await a.create();
  a.ready(picks[0]);
  a.sayAway(true); // off to send the link
  await b.join(code);
  b.ready(picks[1]);
  await sleep(700);
  console.log(`place: while the maker's page is hidden: ${b.status}, told ${b.peer.here ? 'here' : 'away'}`);
  if (b.status !== 'waiting' || b.peer.here) fail('place: a match should wait for a player whose page is hidden');
  a.sayAway(false);
  await run([ba, bb], () => a.status === 'playing' && b.status === 'playing', 3000);
  console.log(`place: once it's back: ${a.status}`);
  if (a.status !== 'playing') fail('place: the match should start when the hidden page is back');
  await run([ba, bb], () => a.frame > 60, 5000);
  if (globalThis.navigator?.locks) {
    const same = { getItem: (k) => b.storage.getItem(k), setItem() {}, removeItem() {} };
    const copy = new Netplay({ server, rules, storage: same, places: b.places });
    const why = await copy.rejoin().then(() => 'got in', (e) => e.message);
    await run([ba, bb], () => false, 300);
    console.log(`place: a duplicated tab: ${why}; the first tab: ${b.status}`);
    if (why !== 'elsewhere' || b.status !== 'playing') fail('place: a duplicated tab should leave the place to the first one');
    const { places } = b;
    closeTab(b);
    const again = new Netplay({ server, rules, places }), bAgain = bot(again, 'p1 (link again)');
    await again.join(code).catch((e) => fail('place: ' + e.message));
    await run([ba, bAgain], () => a.status === 'playing' && again.status === 'playing' && again.frame > 90, 5000);
    console.log(`place: the tab closed, the link opened again: player ${again.you}, ${again.status}`);
    if (again.you !== 1 || again.status !== 'playing') fail('place: opening the link again should give the place back');
    again.leave();
  } else console.log('place: (this Node has no locks: a closed tab wasn\'t tried)');
  a.leave(); b.leave();
}

function raw(pathname) {
  return new Promise((resolve) => {
    const ws = new WebSocket(server + pathname);
    const got = [];
    ws.onmessage = (e) => got.push(e.data === 'pong' ? e.data : JSON.parse(e.data));
    ws.onclose = (e) => resolve({ got, code: e.code, ws });
    ws.onerror = () => {};
    setTimeout(() => resolve({ got, code: 'open', ws }), 3000);
  });
}

async function limits() {
  const v = fingerprint(rules);
  const old = await raw('/room/BBBBB?v=0');
  const update = old.got.find((m) => m.t === 'refused');
  console.log(`limits: another version of the game: ${update?.why}`);
  if (update?.why !== 'update') fail('limits: a copy with other rules should be told to update');

  const r1 = await raw('/room/BBBBB?v=' + v);
  const unknown = r1.got.find((m) => m.t === 'refused');
  console.log(`limits: unknown code: ${unknown?.why}`);
  if (unknown?.why !== 'unknown') fail('limits: an unknown code should be refused as unknown');

  const { a, b, ba, bb, code } = await pair();
  const r2 = await raw('/room/' + code + '?v=' + v);
  const full = r2.got.find((m) => m.t === 'refused');
  console.log(`limits: third player: ${full?.why}`);
  if (full?.why !== 'full') fail('limits: a third player should be told the room is full');

  // Bad messages: the server closes that player, who then comes back (no new
  // room each time: a live server allows ten a minute). One frame over the
  // most a message may hold is enough to show it's counted: this runs
  // against live servers too, so nothing here is big.
  const press = (i) => ({ t: 'in', f: b.sent, i });
  for (const [what, msg, code] of [
    ['a button that isn\'t one', press([[inputs, 1]]), 1008],
    ['more frames than a message may hold', press([[0, 361]]), 1008],
    ['half a frame', press([[0, 1.5]]), 1008],
    ['less than no frames', press([[0, -1]]), 1008],
    ['null', null, 1007],
  ]) {
    await run([ba, bb], () => a.status === 'playing' && b.status === 'playing' && b.ws.readyState === 1, 10000);
    let closed = null;
    b.ws.addEventListener('close', (e) => { closed = e.code; });
    b.ws.send(JSON.stringify(msg));
    await run([ba], () => closed !== null, 3000);
    console.log(`limits: ${what}: closed with ${closed}`);
    if (closed !== code) fail(`limits: ${what} should close the connection (${code})`);
  }
  a.leave(); b.leave();
}

const tests = test === 'all' ? ['limits', 'cheat', 'play', 'rematch', 'drop', 'reload', 'hide', 'both', 'stall', 'away', 'leave', 'room', 'place'] : [test];
for (const t of tests) {
  console.log(`-- ${t}`);
  try {
    if (t === 'play') {
      let n = 0;
      const worker = async () => { while (n < matches) await playMatch(++n); };
      await Promise.all(Array.from({ length: Math.min(parallel, matches) }, worker));
    } else if (t === 'drop') await dropAndReturn(false);
    else if (t === 'reload') await dropAndReturn(true);
    else if (t === 'leave') await leave();
    else if (t === 'room') await room();
    else if (t === 'place') await place();
    else if (t === 'hide') await hide();
    else if (t === 'both') await both();
    else if (t === 'stall') await stall();
    else if (t === 'away') await away();
    else if (t === 'cheat') await cheat();
    else if (t === 'rematch') await rematch();
    else if (t === 'limits') await limits();
    else { console.error('Unknown test: ' + t); process.exit(2); }
  } catch (e) { fail(`${t}: ${e.message}`); if (process.env.DEBUG) console.log(e.stack); }
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
