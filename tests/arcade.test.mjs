// --arcade: the instructions, the helper that reads and checks games, and the page itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { execFile, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = 'skills/gamegen';
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const page = read(`${SKILL}/templates/arcade/index.html`);

test('--arcade: wired into the skill, the gallery steps and the trailer steps', () => {
  const doc = read(`${SKILL}/references/arcade.md`), skill = read(`${SKILL}/SKILL.md`), publish = read(`${SKILL}/references/publish.md`);
  assert.match(skill, /\*\*The arcade\.\*\*[\s\S]*?references\/arcade\.md/);
  assert.match(skill, /scripts\/arcade\.py \*\)/, 'the helper runs without asking');
  for (const choice of ['--arcade "Bloom Hop, Snake Style"', '--arcade controller', '--arcade keyboard']) assert.ok(doc.includes(choice), choice);
  assert.match(doc, /Go ahead\?/, 'asks before it goes online');
  assert.match(doc, /The games themselves are never changed/);
  assert.match(publish, /arcade\/games\.json/);
  assert.match(read(`${SKILL}/references/video.md`), /arcade\/games\.json/);
  // Everything the page needs filled in is named in the instructions.
  for (const name of new Set(page.match(/ARCADE_[A-Z]+/g))) assert.ok(doc.includes(name), name);
  for (const key of ['include', 'starsKey', 'trailer', 'released', 'controller', 'keyboard']) assert.ok(doc.includes(`\`${key}\``) || doc.includes(`"${key}"`), key);
});

test('the arcade page: nothing from anywhere else, and says what each game was picked with', () => {
  assert.doesNotMatch(page, /<(script|link)[^>]+(src|href)=/i);
  assert.match(page, /name: 'arcade:' \+ how/);
  // It's fooled by nothing the browser says about touch on Windows (#82), in its script or its styles.
  assert.match(page, /let input = !\/Windows NT\/\.test\(navigator\.userAgent\) && matchMedia/);
  assert.doesNotMatch(page, /@media[^{]*(hover|pointer):/);
  assert.match(read(`${SKILL}/templates/web/other-devices.js`), /\^arcade:\(gamepad\|keyboard\|mouse\)\$/);
});

// A small site: two games and an arcade, on this computer only.
const GAMES = {
  '/pad/': '<title>x</title><meta property="og:title" content="Pad &amp; Keys"><meta property="og:image" content="card.png"><meta name="description" content="A  game."><script type="module" src="main.js"></script>',
  '/pad/main.js': "import { a } from './src/input.js'; a();",
  '/pad/src/input.js': "export const a = () => { navigator.getGamepads(); addEventListener('keydown', () => {}); };",
  '/keys/': "<title>Keys Only</title><meta content='A game.' name='description'><script src=\"gh-feedback.js\"></script><script>addEventListener('keydown', () => {})</script>",
  '/keys/gh-feedback.js': 'navigator.getGamepads()',
  '/shut/': '<title>Shut</title><script>onkeydown = navigator.getGamepads</script>',
  '/still/': '<title>Still</title>',
};
async function site(t, extra = {}) {
  const files = { ...GAMES, ...extra };
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0];
    if (path.endsWith('.png')) { res.setHeader('content-type', 'image/png'); return res.end('x'); }
    if (path.endsWith('.mp4')) { res.setHeader('content-type', 'text/html'); return res.end('a page, not a video'); }
    if (!(path in files)) { res.statusCode = 404; return res.end(); }
    if (path === '/shut/') res.setHeader('x-frame-options', 'DENY');
    res.setHeader('content-type', path.endsWith('.js') ? 'text/javascript' : path.endsWith('.json') ? 'application/json' : 'text/html');
    res.end(files[path]);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}
const arcade = (...args) => new Promise((ok) => execFile('python3', [join(ROOT, SKILL, 'scripts/arcade.py'), ...args], (err, out, errOut) => ok({ code: err ? err.code : 0, out, errOut })));

test('the arcade page: a game may use the microphone, and Keep playing after leaving full screen stays in a window', () => {
  // Speak in "Report a bug" needs it: without it, Chrome refuses at once, with no prompt.
  assert.match(page, /allow: '[^']*\bmicrophone\b[^']*'/);
  // Full screen ended because they chose it (F11, or Escape held): Keep playing doesn't force it back.
  const stay = page.match(/const stay = \(\) => \{[^}]*\};/)[0];
  assert.ok(!/goFull/.test(stay), stay);
});

test('arcade.py look: reads a game\'s name, picture and what it is played with, following its code', async (t) => {
  const at = await site(t);
  const { code, out } = await arcade('look', `${at}/pad/`, `${at}/keys/`, `${at}/shut/`, `${at}/still/`, `${at}/gone/`);
  const [pad, keys, shut, still, gone] = JSON.parse(out);
  assert.deepEqual(pad, { title: 'Pad & Keys', url: `${at}/pad/`, image: `${at}/pad/card.png`, text: 'A game.' });
  assert.equal(keys.title, 'Keys Only');
  assert.equal(keys.text, 'A game.');
  assert.equal(keys.controller, false, 'the bug form listening for a controller is not the game');
  assert.ok(!('keyboard' in keys));
  assert.match(shut.problem, /refuses to show it in a frame/);
  assert.match(still.unsure, /try it/);
  assert.match(gone.problem, /did not load \(404\)/);
  assert.equal(code, 1);
});

test('arcade.py check: finds what would be broken in the arcade, and passes a good one', async (t) => {
  const at = await site(t);
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-arcade-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const put = (data) => writeFileSync(join(dir, 'games.json'), JSON.stringify(data));
  const good = { title: 'Pad', url: `${at}/pad/`, image: `${at}/pad/card.png`, released: '2026-12-01' };
  copyFileSync(join(ROOT, SKILL, 'templates/arcade/index.html'), join(dir, 'index.html'));
  put({ games: [good, { ...good, url: `${at}/shut/`, trailer: '/pad/t.mp4', released: 'soon' }, { title: 'Gone', url: `${at}/gone/`, controller: 'no', unsure: 'x' }] });
  const bad = await arcade('check', dir, `${at}/arcade/`);
  assert.equal(bad.code, 1);
  for (const said of [/still to fill in: ARCADE_DESCRIPTION, ARCADE_TITLE/, /"include" should be/, /Pad: listed twice/, /refuses to show it in a frame/, /trailer is text\/html, not video/, /"released" should look like/, /Gone: no image/, /Gone: "controller" should be true or false/, /"unsure" is still there/, /Gone: its url did not load \(404\)/]) assert.match(bad.out, said);
  writeFileSync(join(dir, 'index.html'), page.replaceAll('ARCADE_TITLE', 'My Arcade').replaceAll('ARCADE_DESCRIPTION', 'Games.'));
  put({ include: 'all', games: [good] });
  const fine = await arcade('check', dir, `${at}/arcade/`);
  assert.equal(fine.out.trim(), '1 games, all fine');
  assert.equal(fine.code, 0);
  assert.equal((await arcade()).code, 2);
});

const hasPlaywright = spawnSync('sh', ['-c', 'command -v playwright-cli']).status === 0;
test('the arcade page: pick a game with a controller, play it, hold Options, pick another by keyboard, go Back', { skip: !hasPlaywright && 'no playwright-cli' }, async (t) => {
  const at = await site(t, {
    '/arcade/': page.replaceAll('ARCADE_TITLE', 'My Arcade').replaceAll('ARCADE_DESCRIPTION', 'Games.'),
    '/arcade/games.json': JSON.stringify({ include: 'all', games: [{ title: 'One', url: '/pad/', image: '/a.png' }, { title: 'Two', url: '/keys/', image: '/b.png' }] }),
  });
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-arcade-'));
  mkdirSync(join(dir, '.playwright'));
  writeFileSync(join(dir, '.playwright/cli.config.json'), JSON.stringify({ browser: { browserName: 'chromium', launchOptions: { headless: true, args: ['--no-sandbox'] } }, outputDir: '.playwright/output' }));
  const cli = (...args) => new Promise((ok, fail) => execFile('playwright-cli', ['-s=arcade', ...args], { cwd: dir }, (err, stdout) => (err ? fail(new Error(stdout.slice(0, 600) || err.message)) : ok(stdout))));
  t.after(async () => { await cli('close').catch(() => {}); rmSync(dir, { recursive: true, force: true }); });
  await cli('open', 'about:blank');
  const out = await cli('run-code', `async page => {
    await page.addInitScript({ path: ${JSON.stringify(join(ROOT, SKILL, 'scripts/fake-gamepad.js'))} });
    await page.goto(${JSON.stringify(`${at}/arcade/`)});
    const said = [], state = () => page.evaluate(() => __arcade.state());
    const until = (mode) => page.waitForFunction((m) => __arcade.state().mode === m, mode, { timeout: 8000 });
    const press = async (i, down) => { await page.evaluate(([i, down]) => __pad.button(i, down), [i, down]); await page.waitForTimeout(120); };
    const tap = async (i) => { await press(i, true); await press(i, false); };
    const name = async () => page.evaluate(() => document.querySelector('iframe')?.name);
    await page.waitForFunction(() => window.__arcade?.state().at);
    await page.evaluate(() => { __pad.button(0, true); __pad.connect(); }); await page.waitForTimeout(150); await press(0, false);
    await tap(0); await until('game'); said.push((await state()).game, await name());
    await press(9, true); await page.waitForTimeout(300); said.push((await state()).mode); // a short press belongs to the game
    await until('pick'); await press(9, false); said.push('back');
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await until('game'); said.push((await state()).game, await name());
    await page.goBack(); await until('pick'); said.push('back', await page.evaluate(() => document.querySelectorAll('iframe').length));
    return JSON.stringify(said);
  }`);
  assert.deepEqual(JSON.parse(JSON.parse(out.split('\n')[1])), ['One', 'arcade:gamepad', 'game', 'back', 'Two', 'arcade:keyboard', 'back', 0]);
});
