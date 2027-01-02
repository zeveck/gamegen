// sw.js: offline play. The GitHub Pages workflow stamps VERSION with the
// commit, BUILT with the build time, and fills FILES with everything in the
// game folder and a hash of each file's content, so each deploy caches a fresh
// copy. Unstamped (local) copies cache as they go.
// Updates: a new worker installs its copy in the background, then WAITS (no
// skipWaiting on install), so a game in progress never changes under the
// player. The page (pwa.js) offers "Update ready: Restart" on a calm
// screen and posts SKIP_WAITING when it's tapped; it asks VERSION for
// Settings > App's version line.
// Adapted from Down With the Dead (github.com/zeveck/down-with-the-dead).
'use strict';
const VERSION = '__BUILD__';
const BUILT = '__BUILT__';
const FILES = {/*__FILES__*/}; // path -> short sha256 of its content
const PREFIX = 'GAME-SLUG-';            // replace with the game's slug
const CACHE = PREFIX + VERSION;

// Install: the page registers this worker only once the game's first screen
// is up and its sounds are in (pwa.js), so most files are already in the
// browser's HTTP cache.
// - First install (no older copy here): every file through the HTTP cache, so
//   what the page downloaded is reused and only the rest is fetched.
// - An update: the older copy's __files.json says each file's content hash.
//   A file with the same hash is copied from the old cache; a new or changed
//   file is fetched fresh from the server (cache: 'reload'), so a new version
//   can't mix in an old file. An old copy without __files.json is fetched
//   again in full. (Pages' ETag and Last-Modified are the deploy time for
//   every file, so they can't tell what changed.)
// A file the host refuses (a 5xx: GitHub Pages does it to about 1 in 100 just
// after an update) or that gets lost on the way is asked for up to 3 more
// times. One that still can't be fetched fails the install, and the
// half-filled new cache is deleted (as cache.addAll did).
const AT_ONCE = 6;
const MANIFEST = '__files.json';
const hashOf = url => FILES[url === './' ? 'index.html' : url] || null;
// This game's other copies. On a shared address (you.github.io) the games share
// their caches' names, so 'frog-' must not match 'frog-2-<version>'.
const older = keys => keys.filter(k => k !== CACHE && k.startsWith(PREFIX) && /^([0-9a-f]{7,40}|local-\d+|_+BUILD_+)$/.test(k.slice(PREFIX.length)));
const pause = ms => new Promise(ok => setTimeout(ok, ms));
async function get(url, how) {
  for (let tries = 1; ; tries++) {
    const res = await fetch(url, how).catch(e => { if (tries > 3) throw e; });
    if (res && res.ok) return res;
    if (res && (res.status < 500 || tries > 3)) throw new Error(`${url}: ${res.status}`);
    await pause(tries * 500);
  }
}
async function fill() {
  const olds = older(await caches.keys()).reverse(); // the newest first
  let old = null, oldHashes = {};
  for (const k of olds) {
    const c = await caches.open(k), m = await c.match(MANIFEST);
    if (m) { old = c; oldHashes = await m.json(); break; }
  }
  const cache = await caches.open(CACHE);
  const list = ['./', ...Object.keys(FILES)], hashes = {};
  const one = async url => {
    const h = hashOf(url);
    hashes[url] = h;
    if (old && h && oldHashes[url] === h) {
      const prev = await old.match(url);
      if (prev) return cache.put(url, prev);
    }
    // A first install revalidates what the browser has (a cheap 304), so a file cached just before a deploy
    // can't be stored under the new deploy's hash.
    return cache.put(url, await get(url, { cache: olds.length ? 'reload' : 'no-cache' }));
  };
  let next = 0, stop = false;
  const worker = async () => { try { while (next < list.length && !stop) await one(list[next++]); } catch (e) { stop = true; throw e; } };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  await cache.put(MANIFEST, new Response(JSON.stringify(hashes), { headers: { 'Content-Type': 'application/json' } }));
}

self.addEventListener('install', event => {
  event.waitUntil(fill().catch(async e => { await caches.delete(CACHE); throw e; }));
});

self.addEventListener('message', event => {
  const m = event.data || {};
  if (m.type === 'SKIP_WAITING') self.skipWaiting();
  else if (m.type === 'VERSION' && event.ports[0]) event.ports[0].postMessage({ version: VERSION, built: BUILT });
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(older(keys).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const key = req.mode === 'navigate' ? './' : req;
  event.respondWith(caches.open(CACHE).then(cache =>
    cache.match(key, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) cache.put(key, res.clone());
      return res;
    }))));
});
