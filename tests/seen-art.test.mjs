// seen-art.js and unseen-art.py: art that was made and never shown (#118).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFile, spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), '../skills/gamegen/scripts');
const unseen = (dir, ...args) => spawnSync('python3', [join(SCRIPTS, 'unseen-art.py'), ...args], { cwd: dir, encoding: 'utf8' });
function folder(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-seen-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}

test('unseen-art.py lists what no session showed, frames as one, without icons or the style anchor', (t) => {
  const dir = folder(t, {
    'game/index.html': '<link rel="icon" href="favicon.png"><link rel="preload" as="image" href="assets/late.webp"><meta property="og:image" content="https://x.example/social-card.jpg"><img src="assets/late.webp">',
    'game/manifest.webmanifest': '{"icons":[{"src":"icon-192.png"}]}',
    ...Object.fromEntries(['favicon.png', 'social-card.jpg', 'icon-192.png', 'assets/style-anchor.png', 'assets/bo.webp', 'assets/face ann.webp', 'assets/late.webp', 'assets/run-0.webp', 'assets/run-1.webp', 'assets/run-10.webp', 'assets/skin.png', 'assets/new/bo.webp', 'assets/new/icon-192.png', 'assets/hop-1.png', 'assets/hop-2.png'].map((f) => [`game/${f}`, ''])),
    // As playwright-cli prints it, and as plain lines; one served from a folder.
    'one.txt': '### Result\n"drawn /assets/bo.webp\\ntexture /assets/skin.png"\n',
    'two.txt': 'drawn /game/assets/face ann.webp\ndrawn /assets/hop-1.png\n',
  });
  const r = unseen(dir, 'game', 'one.txt', 'two.txt');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^7 of 11 pictures were never shown in 2 sessions:\n {2}assets\/hop-#\.png: 2 \(1 of 2\)\n {2}assets\/late\.webp\n {2}assets\/run-#\.webp: 0-1, 10 \(3 of 3\)\n {2}assets\/new\/bo\.webp\n {2}assets\/new\/icon-192\.png\n1 more went to WebGL/);
  const all = folder(t, { 'game/assets/bo.webp': '', 'one.txt': 'drawn /assets/bo.webp' });
  assert.equal(unseen(all, 'game', 'one.txt').stdout, '0 of 1 pictures were never shown in 1 session.\n');
  const none = folder(t, { 'game/assets/bo.webp': '', 'one.txt': '### Result\n""\n' });
  assert.match(unseen(none, 'game', 'one.txt').stderr, /Was seen-art\.js loaded before the game\?/, 'notes that are empty prove nothing');
});

const hasPlaywright = spawnSync('sh', ['-c', 'command -v playwright-cli']).status === 0;
test('seen-art.js notes what is shown, however it gets there, and not what is only loaded', { skip: !hasPlaywright && 'no playwright-cli' }, async (t) => {
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const page = `<!doctype html><style>div{width:9px;height:9px} #css::before{content:"";background:url(yes-css.png)} #hid{visibility:hidden;background:url(no-hidden.png)}</style>
<canvas id="c" width="50" height="50"></canvas><div id="css"></div><div id="hid"></div><img src="yes-img.png"><img src="no-img.png" style="display:none">
<script>(async () => {
  const load = async (n) => { const i = new Image(); i.src = n + '.png'; await i.decode(); return i; };
  const copy = (i) => { const k = new OffscreenCanvas(9, 9); k.getContext('2d').drawImage(i, 0, 0); return k; };
  const g = document.getElementById('c').getContext('2d');
  g.drawImage(await load('yes-plain'), 0, 0);
  g.drawImage(copy(copy(await load('yes-copied twice'))), 0, 0);
  await load('no-loaded'); copy(await load('no-cached'));
  g.globalAlpha = 0; g.drawImage(await load('no-alpha'), 0, 0); g.globalAlpha = 1;
  g.drawImage(await createImageBitmap(await (await fetch('yes-bitmap.png')).blob()), 0, 0);
  const i = new Image(); i.src = URL.createObjectURL(await (await fetch('yes-blob.png')).blob()); await i.decode(); g.drawImage(i, 0, 0);
  const k = document.createElement('canvas'); k.getContext('2d').drawImage(await load('yes-early'), 0, 0); document.body.append(k);
  const w = document.createElement('canvas').getContext('webgl');
  if (w) { w.texImage2D(w.TEXTURE_2D, 0, w.RGBA, w.RGBA, w.UNSIGNED_BYTE, await load('tex')); }
  const spare = new OffscreenCanvas(9, 9), q = spare.getContext('2d');
  q.scale(2, 2); q.drawImage(await load('no-cleared'), 0, 0); q.clearRect(0, 0, 9, 9);
  q.drawImage(await load('no-resized'), 0, 0); spare.width = 8; q.drawImage(await load('yes-spare'), 0, 0); g.drawImage(spare, 0, 0);
  const pix = new OffscreenCanvas(9, 9).getContext('2d'); pix.drawImage(await load('yes-recoloured'), 0, 0);
  g.putImageData(pix.getImageData(0, 0, 9, 9), 0, 0);
  document.title = 'done';
})();</script>`;
  const server = createServer((q, r) => (q.url === '/' ? r.setHeader('content-type', 'text/html').end(page) : q.url === '/empty' ? r.setHeader('content-type', 'text/html').end('<p>hi') : r.setHeader('content-type', 'image/png').end(PNG)));
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(() => server.close());
  const dir = folder(t, { '.playwright/cli.config.json': JSON.stringify({ browser: { browserName: 'chromium', launchOptions: { headless: true, args: ['--no-sandbox'] } }, outputDir: '.playwright/output' }) });
  const cli = (...args) => new Promise((ok, fail) => execFile('playwright-cli', ['-s=seenart', ...args], { cwd: dir }, (err, out) => (err ? fail(new Error(out.slice(0, 600) || err.message)) : ok(out))));
  t.after(() => cli('close').catch(() => {}));
  const at = `http://127.0.0.1:${server.address().port}`;
  await cli('open');
  const out = await cli('run-code', `async page => { await page.addInitScript({ path: '${join(SCRIPTS, 'seen-art.js')}' }); await page.goto('${at}/'); await page.waitForFunction(() => document.title === 'done'); await page.waitForTimeout(400); await page.goto('${at}/empty'); return await page.evaluate(() => window.__artSeen()); }`);
  const seen = [...out.matchAll(/(drawn|texture) \/([^"\\\n]+)/g)].map((m) => `${m[1]} ${m[2]}`);
  const want = ['yes-bitmap', 'yes-blob', 'yes-copied twice', 'yes-css', 'yes-early', 'yes-img', 'yes-plain', 'yes-recoloured', 'yes-spare'].map((n) => `drawn ${n}.png`);
  assert.deepEqual(seen.filter((s) => s.startsWith('drawn')).sort(), want, 'kept after the page changed, too');
  assert.ok(!seen.some((s) => s.startsWith('texture') && s !== 'texture tex.png'));
});
