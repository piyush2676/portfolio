// die.js: layer 3, the whole processor die, about 2 cm across.
// Eight cores around a shared L3 cache, joined by a ring bus. One core tile is
// left empty: that is where layer 2 sits. On the Flash Sale stop, the cores
// flash as they race for one shared stock counter, and a label keeps score.
import * as THREE from 'three';
import { v3, seeded, mat, block, blocks, wire, pulses, tag, paint, decal, gold, copper } from '../kit.js';
import { BLOCKS } from './core.js';

// A core's floor plan, painted from the same block list as core.js, so the
// seven other cores look like the one you just zoomed out of.
function coreTexture(seed) {
  const rand = seeded(seed);
  return paint(256, 176, (ctx, w, h) => {
    ctx.fillStyle = '#1c2330';
    ctx.fillRect(0, 0, w, h);
    const sx = w / 44;
    const sz = h / 30;
    for (const b of BLOCKS) {
      const x = (b.x - b.w / 2 + 20) * sx;
      const y = (b.z - b.d / 2 + 16) * sz;
      ctx.fillStyle = `#${new THREE.Color(b.color).getHexString()}`;
      ctx.fillRect(x + 1, y + 1, b.w * sx - 2, b.d * sz - 2);
      for (let i = 0; i < (b.w * b.d) / 3; i += 1) {
        ctx.fillStyle = `rgba(255,255,255,${0.03 + rand() * 0.08})`;
        ctx.fillRect(x + rand() * b.w * sx, y + rand() * b.d * sz, 2, 2);
      }
    }
    ctx.strokeStyle = 'rgba(210,140,70,0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
  });
}

// SRAM: a fine regular grid with darker bank lines.
function cacheTexture() {
  return paint(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2a303a';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        ctx.fillStyle = (x + y) % 8 ? '#3b4350' : '#343b47';
        ctx.fillRect(x, y, 3, 3);
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let x = 0; x < w; x += 64) ctx.fillRect(x, 0, 3, h);
  });
}

// I/O and memory controller strips: rows of tall, thin structures.
function stripTexture(seed) {
  const rand = seeded(seed);
  return paint(64, 256, (ctx, w, h) => {
    ctx.fillStyle = '#23282f';
    ctx.fillRect(0, 0, w, h);
    for (let y = 2; y < h; y += 8) {
      ctx.fillStyle = rand() > 0.5 ? '#3e4a3a' : '#4a3e48';
      ctx.fillRect(4, y, w - 8, 5);
    }
  });
}

export function die() {
  const g = new THREE.Group();
  const rand = seeded(31);

  g.add(block(22, 0.5, 16, mat(0x202733, { metal: 0.25, rough: 0.45 }), 0, -0.5, 0));
  g.add(wire([[-10.7, 0, -7.7], [10.7, 0, -7.7], [10.7, 0, 7.7], [-10.7, 0, 7.7], [-10.7, 0, -7.7]], 0.25, 0.12, gold()));

  // Eight core tiles; tile (row +z, column 1) is left for layer 2.
  const tiles = [];
  const textures = [coreTexture(1), coreTexture(2), coreTexture(3)];
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const pos = v3(-5.1 + col * 3.4, 0, row ? 4.4 : -4.4);
      tiles.push(pos);
      if (row === 1 && col === 1) continue;
      g.add(decal(2.9, 2, new THREE.MeshStandardMaterial({ map: textures[(row + col) % 3], roughness: 0.5, metalness: 0.2 }), pos.x, 0.02, pos.z));
    }
  }
  const empty = tiles[5];

  // Shared L3 in the middle, I/O and memory controller down the sides.
  g.add(decal(13.4, 4.4, new THREE.MeshStandardMaterial({ map: cacheTexture(), roughness: 0.45, metalness: 0.2 }), 0, 0.02, 0));
  g.add(decal(2.6, 12.5, new THREE.MeshStandardMaterial({ map: stripTexture(4), roughness: 0.5, metalness: 0.2 }), -8.7, 0.02, 0));
  g.add(decal(2.6, 12.5, new THREE.MeshStandardMaterial({ map: stripTexture(5), roughness: 0.5, metalness: 0.2 }), 8.7, 0.02, 0));

  // Bond pads around the edge.
  const pads = [];
  for (let x = -9.6; x <= 9.6; x += 1.2) {
    for (const z of [-7.15, 7.15]) pads.push({ x, y: 0, z, w: 0.7, h: 0.1, d: 0.5, color: rand() > 0.5 ? 0x5a4a32 : 0x4a3a2a });
  }
  for (let z = -6; z <= 6; z += 1.2) {
    for (const x of [-10.25, 10.25]) pads.push({ x, y: 0, z, w: 0.5, h: 0.1, d: 0.7, color: 0x5a4a32 });
  }
  g.add(blocks(pads, mat(0xffffff, { rough: 0.5, metal: 0.4 })));

  // The ring bus, with traffic going both ways.
  const ring = [v3(-7, 0.2, -2.8), v3(7, 0.2, -2.8), v3(7, 0.2, 2.8), v3(-7, 0.2, 2.8), v3(-7, 0.2, -2.8)];
  g.add(wire(ring.map((p) => [p.x, 0.02, p.z]), 0.22, 0.1, copper()));
  const traffic = pulses(
    [
      { pts: ring, speed: 4, count: 24 },
      { pts: [...ring].reverse(), speed: 3, count: 16, offset: 2 },
    ],
    { size: 0.12, color: 0xffd27a, strength: 1.1 },
  );
  g.add(traffic.mesh);

  // Flash sale: a glow sheet per core, and a shared counter in the L3.
  const flashes = tiles.map((p) => {
    const m = new THREE.MeshBasicMaterial({ color: 0x56d6c8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2).rotateX(-Math.PI / 2), m);
    sheet.position.set(p.x, 0.12, p.z);
    g.add(sheet);
    return m;
  });
  const counterMat = mat(0xd49a3a, { metal: 0.6, rough: 0.35, emissive: 0xffb84a, glow: 0.2, own: true });
  g.add(block(1.2, 0.35, 0.8, counterMat, 0, 0.02, 0));
  const score = tag('stock 10', v3(0.7, 0.9, 0.2), 'left', ['flash']);
  g.add(score);

  g.add(
    tag('8 cores', v3(-5.1, 0.6, -6)),
    tag('shared L3 cache', v3(-4.6, 0.5, -1.4)),
    tag('ring bus', v3(7.4, 0.5, -2.4)),
    tag('memory controller', v3(8.7, 0.5, 6.6)),
  );

  const fmt = (n) => n.toLocaleString('en-US');
  const CYCLE = 10; // seconds per simulated sale
  let started = 0;
  return {
    id: 'die',
    name: 'Processor die',
    size: 'about 2 cm',
    group: g,
    // Layer 2's floor is centred at (2, -1), so shift by that /16 to centre it on the tile.
    slot: { pos: v3(empty.x - 2 / 16, 0.05, empty.z + 1 / 16), scale: 1 / 16 },
    view: { dir: v3(0.3, 1.3, 0.9), dist: 2.2, center: v3(0, 0, 0) },
    update(dt, t, { stop, z }) {
      traffic.update(t);
      const live = stop?.id === 'flash';
      if (!live || Math.abs(z - 3) > 0.6) started = t; // each visit starts a fresh sale
      const p = ((t - started) % CYCLE) / CYCLE;
      const rush = p < 0.7 ? p / 0.7 : 1; // 0..1 through the rush, then hold the result
      const requests = Math.round(10000 * (1 - (1 - rush) ** 3));
      const sold = Math.min(10, requests);
      flashes.forEach((m, i) => {
        const beat = Math.sin(t * (7 + i * 1.3) + i * 2.1) * 0.5 + 0.5;
        m.opacity = live && p < 0.7 ? beat * 0.22 : 0;
      });
      counterMat.emissiveIntensity = live && p < 0.7 ? 0.5 + 0.4 * Math.sin(t * 20) : 0.2;
      if (!live) return;
      const text =
        p < 0.7
          ? `stock ${10 - sold} · requests ${fmt(requests)} · turned away ${fmt(requests - sold)}`
          : 'sold 10 of 10 · oversold 0 · charged twice 0';
      if (score.element.textContent !== text) score.element.textContent = text;
      score.element.classList.toggle('ok', p >= 0.7);
    },
  };
}

// Notes:
// - Core tiles are textures, not geometry: from this far away a painted floor
//   plan looks the same and costs one quad each.
// - The slot math: tile 5 is the empty one, and layer 2's base is centred at
//   (2, -1) in its own units, so the offset (-2/16, +1/16) lines it up.
// - The sale numbers are a simulation of the idea (ten winners, everyone else
//   turned away fast), not live data from the project.
