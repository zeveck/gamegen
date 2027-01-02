// cut-sheet.py: poses found by shape, one scale, loose bits, clear refusals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const CUT = join(dirname(fileURLToPath(import.meta.url)), '../skills/gamegen/scripts/cut-sheet.py');
const skip = spawnSync('python3', ['-c', 'import PIL']).status !== 0 && 'no Pillow';

function sheet(t, draw, size = '(1200, 1000)', mode = 'RGBA') {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-cut-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const made = spawnSync('python3', ['-c', `from PIL import Image, ImageDraw\ni = Image.new('${mode}', ${size})\nd = ImageDraw.Draw(i)\n${draw}\ni.save('sheet.png')`], { cwd: dir, encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  const cut = (...args) => spawnSync('python3', [CUT, 'sheet.png', 'out', ...args], { cwd: dir, encoding: 'utf8' });
  const colours = (file) => JSON.parse(spawnSync('python3', ['-c', `from PIL import Image\nimport json\ni = Image.open('out/${file}').convert('RGBA')\nprint(json.dumps(sorted({p[:3] for _, p in i.getcolors(9999999) if p[3] == 255})))`], { cwd: dir, encoding: 'utf8' }).stdout).map(String);
  return { dir, cut, colours, list: () => JSON.parse(readFileSync(join(dir, 'out/sprites.json'), 'utf8')) };
}
const [RED, GREEN, BLUE, GOLD, WHITE] = ['255,0,0', '0,255,0', '0,0,255', '255,200,0', '255,255,255'];
// Red leans over the middle line into green's quarter, 8 pixels from green;
// gold is low in its row; a white spark flies beside blue.
const FOUR = `d.polygon([(100, 60), (690, 60), (690, 160), (300, 160), (300, 460), (100, 460)], fill=(${RED}))
d.rectangle((698, 40, 899, 439), fill=(${GREEN}))
d.rectangle((150, 560, 349, 959), fill=(${BLUE}))
d.ellipse((380, 600, 400, 620), fill=(${WHITE}))
d.rectangle((800, 640, 999, 959), fill=(${GOLD}))`;

test('cut-sheet.py finds poses by shape, in reading order, at one scale', { skip }, (t) => {
  const s = sheet(t, FOUR);
  const r = s.cut('--names', 'ready,windup,strike,hurt', '--height', '200', '--format', 'png', '--check', 'check.png');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(s.colours('ready.png').filter((c) => [GREEN, BLUE, GOLD, WHITE].includes(c)), [], 'nothing of a neighbour');
  assert.ok(s.colours('windup.png').includes(GREEN));
  assert.ok(s.colours('strike.png').includes(BLUE) && s.colours('strike.png').includes(WHITE), 'the spark stays with the nearest pose');
  assert.ok(s.colours('hurt.png').includes(GOLD));
  const list = s.list();
  assert.equal(list.ready.h, 200);
  assert.equal(list.windup.h, 200);
  assert.ok(Math.abs(list.hurt.h - 160) <= 1, `a shorter pose stays shorter: ${list.hurt.h}`);
  assert.ok(Math.abs(list.ready.foot[0] - 50) <= 2, `the foot is under the feet, not the middle of the lean: ${list.ready.foot}`);
  assert.equal(list.ready.foot[1], list.ready.h);
  assert.ok(existsSync(join(s.dir, 'check.png')));
});

test('cut-sheet.py adds to a list that is there, and writes WebP', { skip }, (t) => {
  const s = sheet(t, FOUR);
  assert.equal(s.cut('--names', 'a,b,c,d').status, 0);
  assert.equal(s.cut('--names', 'e,f,g,h').status, 0);
  assert.deepEqual(Object.keys(s.list()), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
  assert.equal(s.list().a.file, 'a.webp');
  assert.ok(existsSync(join(s.dir, 'out/a.webp')));
});

test('cut-sheet.py writes nothing when the count is wrong, the background is solid, or a name is bad', { skip }, (t) => {
  const s = sheet(t, FOUR);
  for (const [names, says] of [['a,b,c', /found 4 poses, not 3/], ['a,b,c,d,e', /found 4 poses, not 5.*wide gaps/], ['a,b,c,a', /different name/], ['a,b,c,../d', /different name/]]) {
    const r = s.cut('--names', names);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, says);
  }
  assert.ok(!existsSync(join(s.dir, 'out')));
  const empty = sheet(t, 'pass').cut('--names', 'a');
  assert.match(empty.stderr, /found 0 poses/);
  const solid = sheet(t, 'pass', '(300, 300)', 'RGB').cut('--names', 'a');
  assert.match(solid.stderr, /background isn't transparent/);
});

test('cut-sheet.py warns of a pose at the edge, or made larger than drawn', { skip }, (t) => {
  const s = sheet(t, `d.rectangle((0, 100, 99, 299), fill=(${RED}))\nd.rectangle((300, 100, 399, 299), fill=(${BLUE}))`, '(500, 400)');
  const r = s.cut('--names', 'a,b', '--height', '400');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /pose 1 touches the picture's edge/);
  assert.doesNotMatch(r.stdout, /pose 2 touches/);
  assert.match(r.stdout, /2\.0 times larger/);
});

test('cut-sheet.py --check writes each name under its picture, with room for a long one (#118)', { skip }, (t) => {
  const s = sheet(t, `d.rectangle((50, 50, 59, 249), fill=(${RED}))\nd.rectangle((300, 50, 309, 249), fill=(${GREEN}))`, '(400, 300)');
  assert.equal(s.cut('--names', 'the-tall-sister-asleep,b', '--check', 'check.png').status, 0);
  const r = spawnSync('python3', ['-c', `from PIL import Image
i = Image.open('check.png').convert('RGB'); w, h = i.size
dark = lambda a, b: sum(sum(i.getpixel((x, y))) < 150 for x in range(a, b) for y in range(h - 24, h))
print(w, dark(0, w // 2), dark(w // 2, w), dark(0, 8) + dark(w // 2 - 8, w // 2 + 8))`], { cwd: s.dir, encoding: 'utf8' });
  const [w, first, second, edges] = r.stdout.trim().split(' ').map(Number);
  assert.ok(first > second && second > 0, `a name under each: ${r.stdout}${r.stderr}`);
  assert.ok(edges === 0 && w > 200, 'the long name has room');
});
