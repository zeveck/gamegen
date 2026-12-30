// iso.js: the geometry of an isometric map whose tiles stand at different
// heights (gamegen's references/isometric.md). Copy it into the game
// unchanged and load it before the game's code:
//   const iso = gameIso.setup({ w: 12, h: 14, tileW: 64, tileH: 32, stepH: 12,
//     height: (x, y) => map.heights[y][x] });
// It draws nothing and keeps no game state: it says where things go, what's
// under a finger, what's drawn before what, and which way a character looks.
//
// Every tile is a solid column from the ground up to its height: no bridges
// to walk under. Positions are the middle of a tile's top, in the map's own
// pixels (the game adds its camera). iso.turn (0 to 3) turns the map a
// quarter at a time.
(() => {
  'use strict';
  window.gameIso = {
    setup({ w, h, tileW = 64, tileH = 32, stepH = 12, height = () => 0 }) {
      const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
      const key = (x, y) => y * w + x;

      const iso = {
        turn: 0,

        // Map position to the turned map's, and back. In the turned map, +rx
        // runs down and right on the screen, and +ry down and left.
        turned: (x, y) => [[x, y], [h - 1 - y, x], [w - 1 - x, h - 1 - y], [y, w - 1 - x]][iso.turn],
        unturned: (rx, ry) => [[rx, ry], [ry, h - 1 - rx], [w - 1 - rx, h - 1 - ry], [w - 1 - ry, rx]][iso.turn],

        // Where the middle of a tile's top is. x and y can be fractions (with
        // the height given), for someone on the way between two tiles.
        toScreen(x, y, z = height(x, y)) {
          const [rx, ry] = iso.turned(x, y);
          return { x: (rx - ry) * tileW / 2, y: (rx + ry) * tileH / 2 - z * stepH };
        },

        // The tile seen at a point, the nearest one winning, or null.
        // face is 'top', or 'left' or 'right' for the side of a cliff. Where the
        // surface seen isn't the ground (a flood), give its height as seen.
        pick(sx, sy, seen = height) {
          let best = null;
          let bestDepth = -1;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const [rx, ry] = iso.turned(x, y);
              if (rx + ry <= bestDepth) continue;
              const z = seen(x, y);
              const p = iso.toScreen(x, y, z);
              const dx = sx - p.x;
              const dy = sy - p.y;
              if (dx < -tileW / 2 || dx >= tileW / 2) continue;
              const reach = tileH / 2 * (1 - Math.abs(dx) / (tileW / 2)); // half the top's height here
              let face = null;
              if (dy >= -reach && dy < reach) face = 'top';
              else if (dy >= reach && dy < reach + z * stepH) face = dx < 0 ? 'left' : 'right';
              if (face) { best = { x, y, face }; bestDepth = rx + ry; }
            }
          }
          return best;
        },

        // Everything in the order to draw it, back to front: { tile: { x, y } }
        // and { unit }. Each unit has x and y, or, while it crosses between
        // two tiles that share an edge, from and to ({ x, y } each):
        //   order([{ ...unit, ...iso.step(from, to, t) }])
        // x and y must be whole tiles on the map. Each of bigs is a building or
        // the like, { x, y, w, h } in tiles on level ground (x, y its lowest
        // corner on the map), and comes out in upright strips, { big, left,
        // width }: draw only that part of its picture, from left (in the map's
        // pixels) and that wide. Those at the ends are wider, for eaves.
        order(units = [], bigs = []) {
          const onMap = ({ x, y }) => Number.isInteger(x) && Number.isInteger(y) && inside(x, y);
          const bad = (what, it) => { throw new Error(`iso.js: order() needs ${what}: ${JSON.stringify(it)}`); };
          const standing = new Map();
          const strips = new Map();
          for (const big of bigs) {
            if (!onMap(big) || !onMap({ x: big.x + big.w - 1, y: big.y + big.h - 1 })) bad('buildings on whole tiles of the map', { x: big.x, y: big.y, w: big.w, h: big.h });
            const front = new Map(); // for each strip, the frontmost of its own tiles
            for (let y = big.y; y < big.y + big.h; y++) {
              for (let x = big.x; x < big.x + big.w; x++) {
                const [rx, ry] = iso.turned(x, y);
                for (const s of [rx - ry - 1, rx - ry]) {
                  if (!front.has(s) || rx + ry > front.get(s).depth) front.set(s, { depth: rx + ry, k: key(x, y) });
                }
              }
            }
            const first = Math.min(...front.keys());
            const last = Math.max(...front.keys());
            for (const [s, { k }] of front) {
              if (!strips.has(k)) strips.set(k, []);
              strips.get(k).push({ big, left: (s - (s === first)) * tileW / 2, width: tileW / 2 * (1 + (s === first) + (s === last)) });
            }
          }
          const crossing = [];
          for (const unit of units) {
            if (unit.from && unit.to) {
              const { from, to } = unit;
              if (!onMap(from) || !onMap(to) || Math.abs(from.x - to.x) + Math.abs(from.y - to.y) !== 1) bad('from and to to be next to each other', { from, to });
              const a = iso.turned(unit.from.x, unit.from.y);
              const b = iso.turned(unit.to.x, unit.to.y);
              const [back, front] = a[0] + a[1] < b[0] + b[1] ? [a, b] : [b, a];
              // The other tile in front of the back one: it hides the unit,
              // though it's no nearer than the tile being crossed to.
              const over = front[0] > back[0] ? [back[0], back[1] + 1] : [back[0] + 1, back[1]];
              const o = iso.unturned(...over);
              crossing.push({ unit, after: key(...iso.unturned(...front)), before: inside(...o) ? key(...o) : -1 });
            } else {
              if (!onMap(unit)) bad('whole tiles of the map', { x: unit.x, y: unit.y });
              const k = key(unit.x, unit.y);
              if (!standing.has(k)) standing.set(k, []);
              standing.get(k).push(unit);
            }
          }
          const tiles = [];
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push({ x, y, depth: iso.turned(x, y).reduce((a, b) => a + b) });
          tiles.sort((a, b) => a.depth - b.depth);
          const byKey = new Map(tiles.map((t) => [key(t.x, t.y), t]));
          const done = new Set();
          const out = [];
          const put = (k) => {
            if (done.has(k)) return;
            done.add(k);
            for (const c of crossing) if (c.before === k) put(c.after);
            const { x, y } = byKey.get(k);
            out.push({ tile: { x, y } });
            out.push(...(strips.get(k) || []));
            for (const unit of standing.get(k) || []) out.push({ unit });
            for (const c of crossing) if (c.after === k) out.push({ unit: c.unit });
          };
          for (const t of tiles) put(key(t.x, t.y));
          return out;
        },

        // Someone stepping from one tile to the next, t from 0 to 1: up first
        // and then across, or across and then down, so nobody's feet pass
        // through a cliff. Give the result to toScreen(x, y, z) and order().
        step(from, to, t) {
          t = Math.min(1, Math.max(0, t));
          const za = height(from.x, from.y);
          const zb = height(to.x, to.y);
          const climb = za === zb ? 0 : 0.4; // the part of the step spent going up or down
          if (zb > za && t < climb) return { x: from.x, y: from.y, z: za + (zb - za) * t / climb };
          if (zb < za && t > 1 - climb) return { x: to.x, y: to.y, z: zb + (za - zb) * (1 - t) / climb };
          const s = Math.min(1, (zb > za ? t - climb : t) / (1 - climb));
          return { x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s, z: Math.max(za, zb), from, to };
        },

        // Which picture shows a character looking along the map (dx, dy: one
        // of them 1 or -1). Two drawings make four: a front and a back, both
        // drawn looking right, and flipped to look left.
        facing(dx, dy) {
          const [ax, ay] = iso.turned(0, 0);
          const [bx, by] = iso.turned(dx, dy);
          const rx = bx - ax;
          const ry = by - ay;
          return { view: rx + ry > 0 ? 'front' : 'back', flip: rx - ry < 0 };
        },

        // The map direction for a push toward a screen corner: 'upRight',
        // 'downRight', 'downLeft' or 'upLeft'.
        toward(corner) {
          const [rx, ry] = { downRight: [1, 0], downLeft: [0, 1], upLeft: [-1, 0], upRight: [0, -1] }[corner];
          const [ax, ay] = iso.unturned(0, 0);
          const [bx, by] = iso.unturned(rx, ry);
          return { dx: bx - ax, dy: by - ay };
        },

        // How many pixels of someone on this tile, up from the feet, are
        // hidden by the ground in front of them, at the worst. For trees and
        // buildings too, give tall: the height of the ground and what's on it.
        covered(x, y, tall = height) {
          const [rx, ry] = iso.turned(x, y);
          const z = height(x, y);
          let most = 0;
          for (let k = 1; k < w + h; k++) {
            for (const [i, j] of [[k, k], [k, k - 1], [k - 1, k]]) {
              const [tx, ty] = iso.unturned(rx + i, ry + j);
              if (inside(tx, ty)) {
                // The top's edge nearest the feet: its back corner, or a side one.
                const edge = (i + j) * tileH / 2 - (i === j ? tileH / 2 : 0);
                most = Math.max(most, (tall(tx, ty) - z) * stepH - edge);
              }
            }
          }
          return most;
        },

        // The transform that lays a flat picture on a tile's face, from the
        // middle of the tile's top: ctx.transform(...iso.face('top', 64)) for
        // a 64 by 64 piece. A side is one level tall (level 0 is the highest)
        // and much wider than that, so it takes a piece only iso.sideTall(64)
        // pixels tall: a square one would come out squashed.
        sideTall: (size) => size * stepH / (tileW / 2),
        face(which, size, level = 0) {
          const a = tileW / 2 / size;
          const b = tileH / 2 / size;
          const down = stepH / iso.sideTall(size);
          if (which === 'top') return [a, b, -a, b, 0, -tileH / 2];
          if (which === 'left') return [a, b, 0, down, -tileW / 2, level * stepH];
          return [a, -b, 0, down, 0, tileH / 2 + level * stepH];
        },

        // The box the whole map fits in, with room above every tile for
        // tall people (above, in pixels) and buildings (tall, as for covered).
        bounds(above = 0, tall = height) {
          const b = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const p = iso.toScreen(x, y);
              b.left = Math.min(b.left, p.x - tileW / 2);
              b.right = Math.max(b.right, p.x + tileW / 2);
              b.top = Math.min(b.top, p.y - tileH / 2, p.y - above, iso.toScreen(x, y, tall(x, y)).y - tileH / 2);
              b.bottom = Math.max(b.bottom, p.y + tileH / 2 + height(x, y) * stepH);
            }
          }
          return b;
        },
      };
      return iso;
    },
  };
})();
