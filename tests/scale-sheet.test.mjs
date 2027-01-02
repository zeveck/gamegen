// scale-sheet.py: the character on every background, at the size and place given (#115).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '../skills/gamegen/scripts/scale-sheet.py');
const skip = spawnSync('python3', ['-c', 'import PIL']).status !== 0 && 'no Pillow';

// A red character, 40x100, in a picture with empty edges; blue backgrounds, 960x540 (480x270 on the sheet).
function folder(t) {
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-scale-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const py = (code) => {
    const r = spawnSync('python3', ['-c', `from PIL import Image, ImageDraw\n${code}`], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  py(`i = Image.new('RGBA', (200, 200)); ImageDraw.Draw(i).rectangle((80, 50, 119, 149), fill=(255, 0, 0)); i.save('bo.png')
s = Image.new('RGBA', (400, 200)); s.paste(i, (0, 0)); ImageDraw.Draw(s).rectangle((250, 0, 349, 199), fill=(0, 255, 0)); s.save('frames.png')
Image.new('RGB', (960, 540), (0, 0, 255)).save('street.png'); Image.new('RGB', (540, 960), (0, 0, 255)).save('tower.png')`);
  const run = (...args) => spawnSync('python3', [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' });
  // Where the character is in a part of the sheet: left, top, right, bottom.
  const where = (file, part, colour = 'r > 200 and b < 90') => JSON.parse(py(`i = Image.open('${file}').convert('RGB').crop(${part}); p = i.load()
at = [(x, y) for x in range(i.width) for y in range(i.height) for r, g, b in [p[x, y]] if ${colour}]
print([min(x for x, _ in at), min(y for _, y in at), max(x for x, _ in at) + 1, max(y for _, y in at) + 1] if at else [])`));
  return { dir, run, where, py };
}
const near = (got, want, why) => assert.ok(got.length === want.length && got.every((n, i) => Math.abs(n - want[i]) <= 2), `${why}: ${got}, not ${want}`);
const cell = (i) => { const x = 12 + i * 492; return `(${x}, 34, ${x + 480}, 304)`; }; // the picture itself, in the first row

test('scale-sheet.py stands the character on each background, head to feet, at the height and ground given', { skip }, (t) => {
  const s = folder(t);
  const r = s.run('out/scale.png', '--sprite', 'bo.png', '--height', '0.4', '--ground', '0.8', 'street.png', 'street.png@0.2,0.9,0.25', 'street.png@0.4,0.9,0.2@0.1,0.5,0.8');
  assert.equal(r.status, 0, r.stderr);
  // 0.4 of 270 is 108 tall and, from a 40x100 character, 43 wide: its empty edges don't count.
  near(s.where('out/scale.png', cell(0)), [218, 108, 262, 216], 'the numbers for all');
  near(s.where('out/scale.png', cell(1)), [109, 189, 131, 243], 'its own numbers');
  near(s.where('out/scale.png', cell(2)), [74, 108, 389, 243], 'two spots, one farther away and smaller');
  assert.match(r.stdout, /on 3 backgrounds/);
});

test('scale-sheet.py takes one frame of a sheet, and tall pictures, and starts a second sheet after 20', { skip }, (t) => {
  const s = folder(t);
  assert.equal(s.run('scale.png', '--sprite', 'frames.png', '--crop', '200,0,200,200', '--height', '0.5', '--ground', '1', 'tower.png').status, 0);
  near(s.where('scale.png', '(12, 34, 282, 514)', 'g > 200'), [75, 240, 195, 480], 'the second frame, on a tall picture');
  const r = s.run('many.jpg', '--sprite', 'bo.png', '--height', '0.4', '--ground', '0.8', ...Array(21).fill('street.png'));
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(s.dir, 'many.jpg')) && existsSync(join(s.dir, 'many-2.jpg')) && !existsSync(join(s.dir, 'many-3.jpg')));
  assert.equal(s.py("print(Image.open('many.jpg').size, Image.open('many-2.jpg').size)"), '(1980, 1532) (504, 316)');
});

test('scale-sheet.py says what is wrong, and writes nothing', { skip }, (t) => {
  const s = folder(t);
  const all = ['--sprite', 'bo.png', '--height', '0.4', '--ground', '0.8'];
  for (const [args, says] of [
    [[...all, 'nope.png'], /can't read nope\.png/],
    [['--sprite', 'street.png', '--height', '0.4', '--ground', '0.8', 'street.png'], /street\.png has no transparent background/],
    [['--sprite', 'bo.png', 'street.png'], /street\.png has no numbers: give --height and --ground/],
    [[...all, 'street.png@160,0.9'], /shares of the picture/],
    [[...all, 'street.png@tall'], /shares of the picture/],
    [[...all, '--crop', '150,0,100,100', 'street.png'], /outside bo\.png, which is 200x200/],
  ]) {
    const r = s.run('scale.jpg', ...args);
    assert.equal(r.status, 1, String(says));
    assert.match(r.stderr, says);
    assert.doesNotMatch(r.stderr, /Traceback/);
  }
  assert.ok(!existsSync(join(s.dir, 'scale.jpg')));
});

test('scale-sheet.py --beside stands things next to the character, at a share of their height (#120)', { skip }, (t) => {
  const s = folder(t);
  s.py("i = Image.new('RGBA', (300, 300)); ImageDraw.Draw(i).rectangle((100, 100, 199, 199), fill=(0, 255, 0)); i.save('counter.png')");
  const r = s.run('beside.png', '--sprite', 'bo.png', '--beside', 'counter.png@0.5', 'counter.png@1.5');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /beside 2 pictures/);
  const green = 'g > 200 and r < 90'; const red = 'r > 200 and b < 90';
  const tall = (box) => box[3] - box[1];
  for (const [i, share] of [[0, 0.5], [1, 1.5]]) {
    const x = 12 + i * 492; const part = `(${x}, 34, ${x + 480}, 400)`;
    const bo = s.where('beside.png', part, red); const thing = s.where('beside.png', part, green);
    assert.ok(Math.abs(tall(thing) / tall(bo) - share) < 0.03, `${share}: ${bo} and ${thing}; empty edges don't count`);
    assert.equal(bo[3], thing[3], 'both on the ground');
  }
  assert.equal(s.run('door.png', '--sprite', 'bo.png', '--beside', 'tower.png@1.2').status, 0, 'a door that fills its picture');
  for (const bad of ['counter.png', 'counter.png@tall', 'counter.png@0', 'counter.png@1,0.5']) assert.match(s.run('no.png', '--sprite', 'bo.png', '--beside', bad).stderr, /needs its height as a share of the character's/, bad);
  assert.ok(!existsSync(join(s.dir, 'no.png')));
});
