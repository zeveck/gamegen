// Checks that the latest companion plugins still have what gamegen relies on:
// the commands, flags and output it uses, and the files it copies. Free and
// offline: help text, --version, a dry run. No API keys.
//
// It runs when COMPANIONS_DIR holds a fresh clone of each companion (named
// after it), as the companions workflow does every day; otherwise it skips:
//
//   COMPANIONS_DIR=/tmp/companions node --test tests/companions.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.COMPANIONS_DIR;
const skip = !DIR && 'set COMPANIONS_DIR to check the latest companions';
const { companions } = JSON.parse(readFileSync(join(ROOT, 'skills/gamegen/companions.json'), 'utf8'));

// Run a companion's CLI with no keys, from an empty folder (no .env to find).
function run(file, args) {
  const cwd = mkdtempSync(join(tmpdir(), 'gamegen-companion-'));
  try {
    const r = spawnSync(process.execPath, [file, ...args], {
      cwd, encoding: 'utf8', timeout: 60000, env: { PATH: process.env.PATH, HOME: cwd },
    });
    return r.stdout + r.stderr;
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
const older = (a, b) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  return false;
};
const has = (text, words, who) => { for (const w of words) assert.ok(text.includes(w), `${who} still has ${w}`); };

for (const [name, c] of Object.entries(companions)) {
  test(`${name}: installs as the marketplace expects, at gamegen's minimum or newer`, { skip }, () => {
    const root = join(DIR, name, c.path);
    const plugin = JSON.parse(readFileSync(join(root, '.claude-plugin/plugin.json'), 'utf8'));
    assert.equal(plugin.name, name);
    assert.match(plugin.version, /^\d{4}\.\d{1,2}\.\d{1,2}(\.\d+)?$/);
    if (c.minimum) assert.ok(!older(plugin.version, c.minimum), `${plugin.version} is at least ${c.minimum}`);
    assert.ok(existsSync(join(root, name, 'SKILL.md')), `${name} has its skill`);
  });
}

test('imagegen2: transparent backgrounds and reference pictures', { skip }, () => {
  has(run(join(DIR, 'imagegen2/skills/imagegen2/generate.cjs'), ['--help']), ['--background', '--image', '--output'], 'imagegen2');
});

test('nanogen: reference pictures and style presets', { skip }, () => {
  has(run(join(DIR, 'nanogen/skills/nanogen/generate.cjs'), ['--help']), ['--image', '--style', '--output'], 'nanogen');
});

test('audiogen: music, sound effects, voices and loops', { skip }, () => {
  has(run(join(DIR, 'audiogen/skills/audiogen/generate.cjs'), ['--help']), ['music', 'sfx', 'voice', '--loop'], 'audiogen');
});

test('anim8gen: leg guides for walks, and files in the folder named', { skip }, () => {
  const scripts = join(DIR, 'anim8gen/.codex/skills/anim8gen/scripts');
  const dir = mkdtempSync(join(tmpdir(), 'gamegen-companion-'));
  try {
    const py = (file, ...args) => spawnSync('python3', [join(scripts, file), ...args], { cwd: dir, encoding: 'utf8', timeout: 60000 });
    assert.match(py('skill_paths.py', 'walk-guides').stdout, /walk_guides\.py/);
    has(readFileSync(join(scripts, 'walk_guides.py'), 'utf8'), ['--heading', '--tilt', '--out'], 'anim8gen');
    has(readFileSync(join(scripts, '../references/prompting.md'), 'utf8'), ['## Walks and runs'], 'anim8gen');
    // A game's folder inside another repository is used as given.
    mkdirSync(join(dir, '.git'));
    mkdirSync(join(dir, 'game'));
    const root = py('layout_paths.py', 'hop', '--project-root', 'game', '--field', 'project_root');
    assert.equal(root.stdout.trim(), join(realpathSync(dir), 'game'), root.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('meshgen: the commands, flags and output 3D games use', { skip }, () => {
  const cli = join(DIR, 'meshgen/skills/meshgen/meshgen.cjs');
  has(run(cli, ['--help']), ['model', 'character', 'balance', '--dir', '--image', '--height', '--actions',
    '--dry-run', '--max-credits'], 'meshgen');
  // A dry run says what it would cost, without a key or a call.
  const dry = JSON.parse(run(cli, ['character', 'hero', '--prompt', 'a knight', '--height', '1.8',
    '--actions', 'idle,walk', '--dir', 'out', '--dry-run']).trim().split('\n').pop());
  assert.equal(dry.success, true);
  assert.equal(typeof dry.credits, 'number');
  // Real runs report credits and warnings (not callable without a key).
  has(readFileSync(cli, 'utf8'), ['creditsUsed', 'creditsLeft', 'warnings'], 'meshgen');
  // The guide 3D games follow to animate animals and monsters.
  assert.ok(existsSync(join(DIR, 'meshgen/skills/meshgen/animating.md')), 'meshgen still ships animating.md');
  // The three.js copy 3D web games are built with.
  const vendor = join(DIR, 'meshgen/skills/meshgen/viewer/vendor');
  for (const f of ['three.module.js', 'three.core.js', 'LICENSE', 'addons/loaders/GLTFLoader.js', 'addons/utils/SkeletonUtils.js']) {
    assert.ok(existsSync(join(vendor, f)), `meshgen still ships ${f}`);
  }
});

test('claygen: the commands, flags and files stop-motion games use', { skip }, () => {
  const skillDir = join(DIR, 'claygen/skills/claygen');
  const cli = join(skillDir, 'claygen.cjs');
  has(run(cli, ['--help']), ['make', 'preview', 'kit', '--dir', '--height', '--draft', '--dry-run'], 'claygen');
  // A dry run of a tiny model file succeeds, without sculpting or a browser.
  const cwd = mkdtempSync(join(tmpdir(), 'gamegen-claygen-'));
  try {
    writeFileSync(join(cwd, 'blob.model.js'), [
      "export const meta = { name: 'blob' };",
      'export function build({ sd, piece, root }) {',
      "  root.part('body').add(piece(sd.sphere(0, 0.5, 0, 0.5), 0xcc9966, { detail: 20 }));",
      '}',
      '',
    ].join('\n'));
    const r = spawnSync(process.execPath, [cli, 'make', 'blob.model.js', '--dir', 'out', '--dry-run'],
      { cwd, encoding: 'utf8', timeout: 60000, env: { PATH: process.env.PATH, HOME: cwd } });
    const dry = JSON.parse(r.stdout.trim().split('\n').pop());
    assert.equal(dry.success, true, r.stdout + r.stderr);
    assert.equal(dry.name, 'blob');
    assert.match(dry.glb, /out[\\/]blob[\\/]blob\.glb$/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
  // The kit games copy, its license, and the guide to using it.
  for (const f of ['kit/clay.js', 'kit/lens.js', 'kit/LICENSE-claymation.txt', 'vendor/three.module.js', 'references/runtime.md']) {
    assert.ok(existsSync(join(skillDir, f)), `claygen still ships ${f}`);
  }
  // The kit's clock, and the seek that keeps a finished one-shot on its last pose.
  has(readFileSync(join(skillDir, 'kit/clay.js'), 'utf8'), ['export class StopClock', 'export function seekClip(mixer, action, t)',
    'export function applyClay', 'export function claySet', 'still'], 'claygen\'s kit');
  // The set doesn't boil (claygen#9): stop-motion.md tells games so.
  assert.match(readFileSync(join(skillDir, 'kit/clay.js'), 'utf8'), /export const STILL_BOIL = 0;/, 'claygen\'s set does not boil');
  // Scenes (gamegen#64): the kit builds one from a scene file, and the guide describes the file.
  has(readFileSync(join(skillDir, 'kit/scene.js'), 'utf8'), ['export async function buildScene({ mod, load', 'frameShot(', 'seek(t', 'warnings(', 'focusPoint'], 'claygen\'s scene kit');
  has(readFileSync(join(skillDir, 'kit/clay.js'), 'utf8'), ['export function setupRenderer', 'export function clayShadow'], 'claygen\'s kit for scenes (shadows that boil: 2026.12.13.5)');
  // 2D stop-motion (gamegen#63): clay sprites; and lens.track, which stop-motion.md uses for scenes.
  has(run(cli, ['--help']), ['sprites', '--angle', '--dirs', '--no-shadow'], 'claygen sprites');
  assert.ok(existsSync(join(skillDir, 'viewer/sprites.html')), 'claygen ships the sprite renderer');
  has(readFileSync(join(skillDir, 'viewer/sprites.html'), 'utf8'), ['res.heightPx'], 'claygen sprites say the model\'s height in pixels (2026.12.13.14)');
  assert.doesNotMatch(readFileSync(join(skillDir, 'viewer/sprites.html'), 'utf8'), /set\.key\.position\.set/, 'claygen sprites are lit like the sheet (2026.12.13.15)');
  assert.match(readFileSync(join(skillDir, 'viewer/sprites.html'), 'utf8'), /getVertexPosition/, 'claygen sprite frames are measured from the posed model (2026.12.13.16)');
  // What stop-motion.md has 2D games use instead of measuring by hand (gamegen#102): 2026.12.27.2.
  has(run(cli, ['--help']), ['--height-px'], 'claygen sprites at a set height');
  has(readFileSync(join(skillDir, 'references/runtime.md'), 'utf8'), ['`opaque: [x0, y0, x1, y1]`', '`stride`', 'in the same units as `height`'], 'claygen\'s sprite JSON');
  has(readFileSync(cli, 'utf8'), ['stride: c.stride', 'opaque:'], 'claygen writes each clip\'s stride and what shows');
  has(readFileSync(join(skillDir, 'references/puppets.md'), 'utf8'), ['planted: true', 'run: true'], 'claygen\'s walkCycle');
  has(readFileSync(join(skillDir, 'kit/lens.js'), 'utf8'), ['track'], 'claygen\'s lens.track');
  assert.ok(existsSync(join(skillDir, 'kit/scene-plan.js')) && existsSync(join(skillDir, 'references/scenes.md')), 'claygen ships scene-plan.js and scenes.md');
  // Its three.js is the same revision as meshgen's, so a game that uses both
  // keeps one copy.
  const revision = (file) => readFileSync(file, 'utf8').match(/REVISION\s*=\s*["'](\d+)/)[1];
  assert.equal(revision(join(skillDir, 'vendor/three.core.js')),
    revision(join(DIR, 'meshgen/skills/meshgen/viewer/vendor/three.core.js')));
});
