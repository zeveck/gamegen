// Checks templates/web/iso.js, the isometric geometry copied into games.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const page = { window: {} };
vm.runInNewContext(readFileSync(join(ROOT, 'skills/gamegen/templates/web/iso.js'), 'utf8'), page);
const { gameIso } = page.window;
const same = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, msg);

// The same "random" maps every time.
const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const W = 5;
const H = 7; // not square, so a mix-up between the two shows
const makeMap = (seed, most = 5) => {
  const r = random(seed);
  const heights = Array.from({ length: H }, () => Array.from({ length: W }, () => Math.floor(r() * (most + 1))));
  return gameIso.setup({ w: W, h: H, stepH: 16, height: (x, y) => heights[y][x] });
};
const eachTile = (f) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f(x, y); };

test('iso: turning the map and turning back lands on the same tile, and four views differ', () => {
  const iso = makeMap(1);
  const seen = new Set();
  for (iso.turn = 0; iso.turn < 4; iso.turn++) {
    eachTile((x, y) => same(iso.unturned(...iso.turned(x, y)), [x, y]));
    seen.add(JSON.stringify(iso.turned(0, 1)));
  }
  assert.equal(seen.size, 4);
});

// Paints each column into a grid, back to front, then compares every point.
test('iso: the tile picked is the one painted there, cliffs and all, from every side', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const iso = makeMap(seed);
    for (iso.turn = 0; iso.turn < 4; iso.turn++) {
      const painted = new Map();
      for (const { tile } of iso.order()) {
        const p = iso.toScreen(tile.x, tile.y);
        // The column's outline: the top, then straight down to the ground.
        const ground = iso.toScreen(tile.x, tile.y, 0).y;
        for (let sx = p.x - 30; sx < p.x + 32; sx += 4) {
          const reach = 16 * (1 - Math.abs(sx - p.x) / 32);
          for (let sy = Math.floor((p.y - 16) / 4) * 4 + 1; sy < ground + 16; sy += 4) {
            if (sy < p.y - reach || sy >= ground + reach) continue;
            painted.set(`${sx},${sy}`, [tile.x, tile.y, sy < p.y + reach ? 'top' : sx < p.x ? 'left' : 'right']);
          }
        }
      }
      assert.ok(painted.size > 500);
      for (const [at, want] of painted) {
        const got = iso.pick(...at.split(',').map(Number));
        same(got && [got.x, got.y, got.face], want, `seed ${seed}, turn ${iso.turn}, at ${at}`);
      }
      assert.equal(iso.pick(9999, 9999), null);
    }
  }
});

test('iso: someone crossing is drawn over both tiles, and under the taller one beside them', () => {
  const iso = makeMap(3);
  for (iso.turn = 0; iso.turn < 4; iso.turn++) {
    eachTile((x, y) => {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const to = { x: x + dx, y: y + dy };
        if (to.x < 0 || to.y < 0 || to.x >= W || to.y >= H) continue;
        const from = { x, y };
        const list = iso.order([{ id: 'walker', from, to }, { id: 'still', x: 2, y: 2 }]);
        const at = (t) => list.findIndex((d) => d.tile && d.tile.x === t.x && d.tile.y === t.y);
        const walker = list.findIndex((d) => d.unit?.id === 'walker');
        assert.equal(list.length, W * H + 2);
        assert.ok(walker > at(from) && walker > at(to));
        assert.equal(list.findIndex((d) => d.unit?.id === 'still'), at({ x: 2, y: 2 }) + 1);
        // The two tiles in front of the one further back: one is crossed, the other hides.
        const back = at(from) < at(to) ? from : to;
        const front = back === from ? to : from;
        const [bx, by] = iso.turned(back.x, back.y);
        for (const r of [[bx + 1, by], [bx, by + 1]]) {
          const [tx, ty] = iso.unturned(...r);
          if (tx < 0 || ty < 0 || tx >= W || ty >= H || (tx === front.x && ty === front.y)) continue;
          assert.ok(walker < at({ x: tx, y: ty }), 'the tile beside hides the walker');
        }
      }
    });
  }
});

test('iso: two people crossing at once keep the order right for both', () => {
  const iso = makeMap(4);
  // Both cross to the same diagonal, one down-right and one down-left.
  const list = iso.order([{ id: 'a', from: { x: 1, y: 2 }, to: { x: 2, y: 2 } }, { id: 'b', from: { x: 2, y: 1 }, to: { x: 2, y: 2 } }]);
  assert.equal(list.length, W * H + 2);
  const at = (x, y) => list.findIndex((d) => d.tile?.x === x && d.tile?.y === y);
  const who = (id) => list.findIndex((d) => d.unit?.id === id);
  assert.ok(who('a') > at(2, 2) && who('a') < at(1, 3));
  assert.ok(who('b') > at(2, 2) && who('b') < at(3, 1));
});

test('iso: a step climbs before it crosses and crosses before it drops', () => {
  const iso = gameIso.setup({ w: 2, h: 1, height: (x) => x * 3 });
  const [low, high] = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
  same(iso.step(low, high, 0), { x: 0, y: 0, z: 0 });
  same(iso.step(high, low, 1), { x: 0, y: 0, z: 0 });
  for (let t = 0; t <= 1; t += 0.05) {
    for (const s of [iso.step(low, high, t), iso.step(high, low, t)]) {
      assert.ok(s.x >= 0 && s.x <= 1);
      if (s.x > 1e-9) assert.ok(s.z >= 3 - 1e-9, `never inside the cliff at ${t}`);
    }
  }
  assert.ok(Math.abs(iso.step(low, high, 1).x - 1) < 1e-9);
});

test('iso: facing and pushes agree with the screen, from every side', () => {
  const iso = makeMap(5, 0);
  for (iso.turn = 0; iso.turn < 4; iso.turn++) {
    for (const [corner, right, down] of [['upRight', 1, -1], ['downRight', 1, 1], ['downLeft', -1, 1], ['upLeft', -1, -1]]) {
      const { dx, dy } = iso.toward(corner);
      const a = iso.toScreen(2, 2);
      const b = iso.toScreen(2 + dx, 2 + dy);
      assert.equal(Math.sign(b.x - a.x), right, corner);
      assert.equal(Math.sign(b.y - a.y), down, corner);
      same(iso.facing(dx, dy), { view: down > 0 ? 'front' : 'back', flip: right < 0 });
    }
  }
});

test('iso: covered() finds people hidden behind a cliff, and turning the map uncovers them', () => {
  const iso = gameIso.setup({ w: 4, h: 4, stepH: 16, height: (x, y) => (x === 2 && y === 2 ? 4 : 0) });
  assert.equal(iso.covered(1, 1), 4 * 16 - 16);
  assert.equal(iso.covered(3, 3), 0);
  iso.turn = 2;
  assert.equal(iso.covered(1, 1), 0);
  assert.ok(iso.covered(3, 3) > 0);
});

test('iso: a flat picture laid on each face lands on that face\'s corners', () => {
  const iso = makeMap(6);
  const at = ([a, b, c, d, e, f], x, y) => [a * x + c * y + e, b * x + d * y + f];
  const tall = iso.sideTall(64);
  assert.equal(tall, 32);
  const corners = (m, h = tall) => [[0, 0], [64, 0], [64, h], [0, h]].map((p) => at(m, ...p));
  same(corners(iso.face('top', 64), 64), [[0, -16], [32, 0], [0, 16], [-32, 0]]);
  same(corners(iso.face('left', 64)), [[-32, 0], [0, 16], [0, 32], [-32, 16]]);
  same(corners(iso.face('right', 64, 1)), [[0, 32], [32, 16], [32, 32], [0, 48]]);
});

test('iso: bounds hold every column', () => {
  const iso = makeMap(7);
  for (iso.turn = 0; iso.turn < 4; iso.turn++) {
    const b = iso.bounds(48);
    eachTile((x, y) => {
      const p = iso.toScreen(x, y);
      assert.ok(p.x - 32 >= b.left && p.x + 32 <= b.right && p.y - 48 >= b.top);
      assert.ok(iso.toScreen(x, y, 0).y + 16 <= b.bottom);
    });
  }
});

test('iso: at the usual step, one level up in front leaves the middle of a tile in view', () => {
  for (const [stepH, clear] of [[undefined, true], [16, false]]) {
    const iso = gameIso.setup({ w: 3, h: 3, stepH, height: (x, y) => (x === 2 && y === 2 ? 1 : 0) });
    const { x, y } = iso.toScreen(1, 1);
    const got = iso.pick(x, y);
    assert.equal(got.x === 1 && got.y === 1, clear, `step ${stepH}`);
  }
});

test('iso: on a flood, picking goes by the water that is seen', () => {
  const water = () => 2;
  const iso = gameIso.setup({ w: 5, h: 5, height: () => 0 });
  const p = iso.toScreen(2, 2, 2);
  same(iso.pick(p.x, p.y, water), { x: 2, y: 2, face: 'top' });
  assert.notDeepEqual({ ...iso.pick(p.x, p.y) }, { x: 2, y: 2, face: 'top' });
});

test('iso: a building in strips goes behind what is in front of it, and in front of what is behind', () => {
  const N = 8;
  const iso = gameIso.setup({ w: N, h: N });
  let checked = 0;
  for (iso.turn = 0; iso.turn < 4; iso.turn++) {
    for (const [w, h] of [[1, 1], [2, 2], [1, 3], [4, 1], [2, 4], [4, 4]]) {
      const big = { x: 2, y: 2, w, h };
      const list = iso.order([], [big]);
      const tileAt = new Map(list.map((d, i) => [d, i]).filter(([d]) => d.tile).map(([d, i]) => [`${d.tile.x},${d.tile.y}`, i]));
      const strips = list.map((d, i) => [d, i]).filter(([d]) => d.big);
      assert.equal(strips.length, w + h);
      // Side by side, with no gap or overlap, half a tile past each end.
      const sorted = strips.map(([d]) => d).sort((a, b) => a.left - b.left);
      for (let i = 1; i < sorted.length; i++) assert.equal(sorted[i].left, sorted[i - 1].left + sorted[i - 1].width);
      const own = [];
      for (let y = 2; y < 2 + h; y++) for (let x = 2; x < 2 + w; x++) own.push(iso.turned(x, y));
      const lo = [Math.min(...own.map((o) => o[0])), Math.min(...own.map((o) => o[1]))];
      const hi = [Math.max(...own.map((o) => o[0])), Math.max(...own.map((o) => o[1]))];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const t = iso.turned(x, y);
        const inFront = t[0] > hi[0] || t[1] > hi[1];
        const behind = t[0] < lo[0] || t[1] < lo[1];
        if (inFront && behind) continue; // beside it: they never overlap
        const px = iso.toScreen(x, y).x;
        for (const [d, i] of strips) {
          const from = Math.max(d.left, (lo[0] - hi[1] - 1) * 32);
          const to = Math.min(d.left + d.width, (hi[0] - lo[1] + 1) * 32);
          if (px + 32 <= from || px - 32 >= to) continue;
          checked++;
          if (inFront) assert.ok(i < tileAt.get(`${x},${y}`), `${w}x${h}, turn ${iso.turn}: ${x},${y} is in front`);
          else assert.ok(i > tileAt.get(`${x},${y}`), `${w}x${h}, turn ${iso.turn}: ${x},${y} is behind or under it`);
        }
      }
    }
  }
  assert.ok(checked > 500);
});

test('iso: buildings count when asked, for who is hidden and what fits', () => {
  const iso = gameIso.setup({ w: 4, h: 4 });
  const tall = (x, y) => (x === 2 && y === 2 ? 6 : 0);
  assert.equal(iso.covered(1, 1), 0);
  assert.equal(iso.covered(1, 1, tall), 6 * 12 - 16);
  assert.ok(iso.bounds(0, tall).top < iso.bounds(0).top + 1);
  const high = (x, y) => (x + y === 0 ? 6 : 0);
  assert.equal(iso.bounds(0, high).top, -72 - 16);
});

test('iso: order() says so, rather than losing someone who is between tiles or off the map', () => {
  const iso = makeMap(8);
  for (const units of [[{ x: 1.4, y: 0 }], [{ x: W, y: 0 }], [{ from: { x: 3, y: 1 }, to: { x: 2, y: 2 } }]]) {
    assert.throws(() => iso.order(units), /order\(\) needs/);
  }
  assert.throws(() => iso.order([], [{ x: 1.5, y: 1, w: 2, h: 2 }]), /buildings/);
  assert.throws(() => iso.order([], [{ x: W - 1, y: 1, w: 2, h: 2 }]), /buildings/);
  // A step's own results always fit, start to end and a little past it.
  const [from, to] = [{ x: 1, y: 1 }, { x: 1, y: 2 }];
  for (let t = 0; t <= 1.1; t += 0.05) {
    const s = iso.step(from, to, t);
    assert.equal(iso.order([{ id: 'me', ...s }]).filter((d) => d.unit?.id === 'me').length, 1, `t ${t}`);
    assert.ok(s.z >= Math.min(iso.step(from, to, 0).z, iso.step(from, to, 1).z));
  }
});
