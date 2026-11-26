// core.js: layer 2, one CPU core about 3 mm across.
// The core is laid out as functional blocks, each filled with cells: tidy
// grids for memory (caches, register file), irregular ones for logic. Buses
// run in the gaps, and a glow walks the pipeline: fetch, decode, schedule,
// execute. The logic gates from layer 1 sit inside the ALU.
import * as THREE from 'three';
import { v3, seeded, mat, block, blocks, pulses, tag, silicon, copper } from '../kit.js';

// x, z = block centre; w, d = size; sram = regular memory cells.
export const BLOCKS = [
  { name: 'L1 instr.', x: -15, z: -10, w: 8, d: 10, color: 0x3d4f60, sram: true },
  { name: 'fetch', x: -5.5, z: -10, w: 9, d: 10, color: 0x2f5a5a },
  { name: 'decode', x: 5, z: -10, w: 10, d: 10, color: 0x3a4f7a },
  { name: 'schedule', x: 17, z: -10, w: 12, d: 10, color: 0x5a4a32 },
  { name: 'L1 data', x: -15, z: 1, w: 8, d: 10, color: 0x3d4f60, sram: true },
  { name: 'ALU', x: -3, z: 1, w: 14, d: 10, color: 0x3a5a7a },
  { name: 'vector unit', x: 9.5, z: 1, w: 9, d: 10, color: 0x4b3f6e },
  { name: 'register file', x: 19, z: 1, w: 8, d: 10, color: 0x4b4f6e, sram: true },
  { name: 'branch predictor', x: -8, z: 10, w: 22, d: 6, color: 0x563a4a },
  { name: 'load / store', x: 13.5, z: 10, w: 19, d: 6, color: 0x3f5a3a },
];

export function core() {
  const g = new THREE.Group();
  const rand = seeded(21);
  const hole = { x: -3, z: 1, hx: 1.4, hz: 1.1 }; // where the gates layer goes, inside the ALU

  g.add(block(44, 0.8, 30, silicon(), 2, -0.8, -1));

  // Cells for every block.
  const cells = [];
  const c = new THREE.Color();
  for (const b of BLOCKS) {
    const pitch = b.sram ? 0.5 : 0.62;
    for (let x = -b.w / 2 + pitch / 2; x < b.w / 2; x += pitch) {
      for (let z = -b.d / 2 + pitch / 2; z < b.d / 2; z += pitch) {
        const cx = b.x + x;
        const cz = b.z + z;
        if (Math.abs(cx - hole.x) < hole.hx && Math.abs(cz - hole.z) < hole.hz) continue;
        c.set(b.color).offsetHSL(0, 0, (rand() - 0.5) * (b.sram ? 0.03 : 0.12));
        cells.push({
          x: cx,
          y: 0,
          z: cz,
          w: pitch * (b.sram ? 0.8 : 0.5 + rand() * 0.4),
          h: b.sram ? 0.12 : 0.05 + rand() * 0.25,
          d: pitch * 0.8,
          color: c.getHex(),
        });
      }
    }
    g.add(tag(b.name, v3(b.x - b.w / 2 + 1.2, 0.6, b.z - b.d / 2 + 0.8), 'left'));
  }
  g.add(blocks(cells, mat(0xffffff, { rough: 0.55, metal: 0.2 })));

  // Buses in the gaps between blocks: three parallel wires each.
  const lanes = [
    { from: [-19, -4.5], to: [23, -4.5] },
    { from: [-19, 6.5], to: [23, 6.5] },
    { from: [-10.5, -15], to: [-10.5, 13] },
    { from: [10.5, -15], to: [10.5, -5] },
    { from: [14.5, -4], to: [14.5, 6] },
  ];
  const wires = [];
  const paths = [];
  lanes.forEach((lane, li) => {
    const horizontal = lane.from[1] === lane.to[1];
    for (let k = -1; k <= 1; k += 1) {
      const off = k * 0.28;
      const [x0, z0] = horizontal ? [lane.from[0], lane.from[1] + off] : [lane.from[0] + off, lane.from[1]];
      const [x1, z1] = horizontal ? [lane.to[0], lane.to[1] + off] : [lane.to[0] + off, lane.to[1]];
      wires.push({ x: (x0 + x1) / 2, y: 0.42, z: (z0 + z1) / 2, w: horizontal ? x1 - x0 : 0.14, h: 0.1, d: horizontal ? 0.14 : z1 - z0 });
      const a = v3(x0, 0.6, z0);
      const b = v3(x1, 0.6, z1);
      paths.push({ pts: (k + li) % 2 ? [a, b] : [b, a], speed: 3 + rand() * 3, count: 3, offset: rand() * 10 });
    }
  });
  g.add(blocks(wires, copper()));
  const traffic = pulses(paths, { size: 0.09, color: 0xffd27a, strength: 1.1 });
  g.add(traffic.mesh);

  // The pipeline glow: one translucent sheet per stage, lit in turn.
  const stages = ['L1 instr.', 'fetch', 'decode', 'schedule', 'ALU'].map((name) => {
    const b = BLOCKS.find((x) => x.name === name);
    const m = new THREE.MeshBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.d).rotateX(-Math.PI / 2), m);
    sheet.position.set(b.x, 0.45, b.z);
    g.add(sheet);
    return m;
  });

  return {
    id: 'core',
    name: 'CPU core',
    size: 'about 3 mm',
    group: g,
    slot: { pos: v3(hole.x, 0.04, hole.z), scale: 1 / 16 },
    view: { dir: v3(0.3, 1.2, 1.0), dist: 2.4, center: v3(2, 0, -1) },
    update(dt, t) {
      traffic.update(t);
      stages.forEach((m, i) => {
        const phase = (t * 1.4 - i * 0.45) % 2.5; // each stage lights a beat after the last
        m.opacity = Math.max(0, 0.2 - Math.abs(phase - 0.3) * 0.45);
      });
    },
  };
}

// Notes:
// - Block colours are offset a little per cell (offsetHSL) so a block reads as
//   a texture of thousands of parts rather than one flat slab.
// - The gates layer is 38 units wide; at 1/16 it is about 2.4 units, which is
//   why the hole in the ALU is 2.8 by 2.2.
// - Additive blending lets the pipeline glow brighten the cells under it
//   instead of covering them.
