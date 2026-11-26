// gates.js: layer 1, a patch of standard cells about 2 µm across.
// Rows of logic cells sit between power rails, wired together by copper on
// metal layers 1 and 2. The transistor from layer 0 sits in a gap at `hole`.
import * as THREE from 'three';
import { v3, seeded, mat, block, blocks, outside, pulses, tag, silicon, copper } from '../kit.js';

export function gates() {
  const g = new THREE.Group();
  const rand = seeded(11);

  const W = 34; // width of the cell area
  const ROWS = 6;
  const PITCH = 3.2; // row height
  const Z0 = -8; // centre of the first row
  const hole = { x: 0.2, z: -0.6, hx: 1.25, hz: 0.95 }; // where the transistor goes

  g.add(block(W + 4, 0.6, ROWS * PITCH + 4, silicon(), 0, -0.6, 0));

  // Power rails between rows (split around the hole).
  const rail = mat(0xd6a064, { metal: 0.9, rough: 0.3 });
  const rails = [];
  for (let r = 0; r <= ROWS; r += 1) {
    const z = Z0 - PITCH / 2 + r * PITCH;
    if (Math.abs(z - hole.z) > hole.hz + 0.2) {
      rails.push({ x: 0, y: 0.02, z, w: W, h: 0.18, d: 0.35 });
    } else {
      const leftW = W / 2 + hole.x - hole.hx;
      const rightW = W / 2 - hole.x - hole.hx;
      rails.push({ x: -W / 2 + leftW / 2, y: 0.02, z, w: leftW, h: 0.18, d: 0.35 });
      rails.push({ x: W / 2 - rightW / 2, y: 0.02, z, w: rightW, h: 0.18, d: 0.35 });
    }
  }
  g.add(blocks(rails, rail));

  // Cells: a coloured base plate, two diffusion strips and polysilicon fingers.
  const plates = [];
  const diffusion = [];
  const poly = [];
  const shades = [0x33405a, 0x3a3550, 0x2f4a4a, 0x40403a];
  for (let r = 0; r < ROWS; r += 1) {
    const z = Z0 + r * PITCH;
    let x = -W / 2 + 0.3;
    while (x < W / 2 - 1.2) {
      const w = [1.4, 2, 2.6, 3.4][Math.floor(rand() * 4)];
      if (x + w > W / 2) break;
      const cx = x + w / 2;
      plates.push({ x: cx, y: 0, z, w: w - 0.1, h: 0.04, d: PITCH - 0.5, color: shades[Math.floor(rand() * 4)] });
      for (const dz of [-0.6, 0.6]) diffusion.push({ x: cx, y: 0.04, z: z + dz, w: w - 0.5, h: 0.12, d: 0.5 });
      const fingers = Math.max(1, Math.round(w / 0.7) - 1);
      for (let f = 0; f < fingers; f += 1) {
        const fx = fingers === 1 ? cx : x + 0.45 + (f * (w - 0.9)) / (fingers - 1);
        poly.push({ x: fx, y: 0.05, z, w: 0.14, h: 0.2, d: PITCH - 1 });
      }
      x += w;
    }
  }
  g.add(blocks(outside(plates, hole.x, hole.z, hole.hx, hole.hz), mat(0xffffff, { rough: 0.6 })));
  g.add(blocks(outside(diffusion, hole.x, hole.z, hole.hx, hole.hz), mat(0x5d6f8c, { metal: 0.3, rough: 0.4 })));
  g.add(blocks(outside(poly, hole.x, hole.z, hole.hx, hole.hz), mat(0xc2604a, { rough: 0.5, metal: 0.1 })));

  // Wiring: metal 1 runs along a row, metal 2 jumps to another row.
  const m1 = [];
  const m2 = [];
  const via = [];
  const paths = [];
  const crossesHole = (pts) =>
    pts.some((p, i) => {
      if (i === 0) return false;
      const a = pts[i - 1];
      for (let s = 0; s <= 20; s += 1) {
        const px = a.x + ((p.x - a.x) * s) / 20;
        const pz = a.z + ((p.z - a.z) * s) / 20;
        if (Math.abs(px - hole.x) < hole.hx && Math.abs(pz - hole.z) < hole.hz) return true;
      }
      return false;
    });
  for (let i = 0; i < 28; i += 1) {
    const z = Z0 + Math.floor(rand() * ROWS) * PITCH + (rand() - 0.5) * 1.6;
    const x0 = -W / 2 + rand() * W * 0.7;
    const x1 = Math.min(W / 2 - 0.5, x0 + 3 + rand() * 10);
    const z1 = z + (rand() - 0.5) * 9;
    m1.push({ x: (x0 + x1) / 2, y: 0.45, z, w: x1 - x0, h: 0.14, d: 0.18 });
    m2.push({ x: x1, y: 0.85, z: (z + z1) / 2, w: 0.2, h: 0.16, d: Math.abs(z1 - z) + 0.2 });
    via.push({ x: x1, y: 0.45, z, w: 0.22, h: 0.4, d: 0.22 });
    paths.push({ pts: [v3(x0, 0.6, z), v3(x1, 0.6, z), v3(x1, 1.05, z1)], speed: 4 + rand() * 4, count: 2, offset: rand() * 10 });
  }
  g.add(blocks(outside(m1, hole.x, hole.z, hole.hx, hole.hz), copper()));
  g.add(blocks(outside(m2, hole.x, hole.z, hole.hx, hole.hz), mat(0xd9965a, { metal: 0.9, rough: 0.3 })));
  g.add(blocks(outside(via, hole.x, hole.z, hole.hx, hole.hz), mat(0x9aa3ad, { metal: 0.8, rough: 0.3 })));

  const signals = pulses(paths.filter((p) => !crossesHole(p.pts)), { size: 0.12, color: 0x7fe6ff, strength: 1.15 });
  g.add(signals.mesh);

  g.add(
    tag('NAND2 cell', v3(hole.x, 1.2, hole.z - 1.4)),
    tag('power rail', v3(-12, 0.4, Z0 - PITCH / 2)),
    tag('copper, metal 1', v3(9, 0.9, 5)),
  );

  return {
    id: 'gates',
    name: 'Logic gates',
    size: 'about 2 µm',
    group: g,
    slot: { pos: v3(hole.x, 0.2, hole.z), scale: 1 / 16 },
    view: { dir: v3(0.55, 1.1, 1.05), dist: 2.6, center: v3(0, 0, 0) },
    update(dt, t) {
      signals.update(t);
    },
  };
}

// Notes:
// - `hole` is both the gap left in the cells and this layer's `slot`, so the
//   transistor appears exactly where a cell would be.
// - All cells, strips and wires go through `blocks`, five draw calls total.
// - Wires that would cross the hole are dropped, so no copper floats over
//   the transistor when you zoom back in.
