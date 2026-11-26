// board.js: layer 4, a laptop motherboard about 30 cm across.
// The processor die from layer 3 sits in the CPU socket. Around it: power
// stages, two memory modules, an SSD, a few hundred small parts, and five
// labelled chips (my side projects) wired back to the CPU.
import * as THREE from 'three';
import { v3, seeded, mat, block, blocks, wire, pulses, tag, paint, decal, copper, gold } from '../kit.js';

// The bare board: solder mask, traces, vias and silkscreen.
function pcbTexture() {
  const rand = seeded(97);
  return paint(2048, 1424, (ctx, w, h) => {
    ctx.fillStyle = '#14281d';
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    // Traces: short runs that turn at right angles, now and then at 45°.
    for (let i = 0; i < 900; i += 1) {
      ctx.strokeStyle = rand() > 0.25 ? 'rgba(52, 96, 66, 0.9)' : 'rgba(170, 120, 60, 0.55)';
      ctx.lineWidth = 1.5 + rand() * 2.5;
      let x = rand() * w;
      let y = rand() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 3; s += 1) {
        if (s % 2) y += (rand() - 0.5) * 260;
        else x += (rand() - 0.5) * 260;
        ctx.lineTo(x, y);
        if (rand() > 0.6) {
          x += 30 * Math.sign(rand() - 0.5);
          y += 30 * Math.sign(rand() - 0.5);
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }
    // Vias.
    for (let i = 0; i < 1400; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle = '#b98a4a';
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b140f';
      ctx.beginPath();
      ctx.arc(x, y, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Silkscreen outlines and reference designators.
    ctx.strokeStyle = 'rgba(230, 230, 220, 0.55)';
    ctx.fillStyle = 'rgba(230, 230, 220, 0.6)';
    ctx.font = "500 15px 'IBM Plex Mono', monospace";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 160; i += 1) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.strokeRect(x, y, 16 + rand() * 30, 10 + rand() * 16);
      ctx.fillText(`${'RCLQUD'[Math.floor(rand() * 6)]}${Math.floor(rand() * 900) + 10}`, x, y - 4);
    }
    // Mounting holes.
    for (const [x, y] of [[40, 40], [w - 40, 40], [40, h - 40], [w - 40, h - 40]]) {
      ctx.fillStyle = '#c9a060';
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#05070b';
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// The printed top of a chip package, with the text shrunk to fit.
function chipTop(label, index) {
  return paint(512, 340, (ctx, w, h) => {
    ctx.fillStyle = '#1a1c22';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e9e4d8';
    ctx.textAlign = 'center';
    let size = 64;
    do {
      ctx.font = `600 ${size}px 'IBM Plex Mono', monospace`;
      size -= 2;
    } while (ctx.measureText(label.toUpperCase()).width > w - 50 && size > 20);
    ctx.fillText(label.toUpperCase(), w / 2, h / 2 + 10);
    ctx.font = "400 30px 'IBM Plex Mono', monospace";
    ctx.fillStyle = '#8b949e';
    ctx.fillText(`U${index + 2}  PP 2026`, w / 2, h / 2 + 64);
    ctx.beginPath();
    ctx.arc(34, 34, 12, 0, Math.PI * 2); // pin-1 dot
    ctx.fill();
  });
}

// Where the five chips go: four in the cluster the bench stop looks at.
const CHIP_SPOTS = [
  { x: 8.5, z: -9 },
  { x: 16, z: -3 },
  { x: 9.5, z: 4.5 },
  { x: 16.5, z: 10 },
  { x: -14, z: 10 },
];

export function board({ chips = [] } = {}) {
  const g = new THREE.Group();
  const rand = seeded(41);
  const cpu = v3(-6, 0, 0);

  g.add(block(46, 0.5, 32, mat(0x14281f, { rough: 0.75 }), 0, -0.5, 0));
  g.add(decal(46, 32, new THREE.MeshStandardMaterial({ map: pcbTexture(), roughness: 0.7, metalness: 0.1 }), 0, 0.002, 0));

  // CPU socket and its retention frame.
  g.add(block(3.6, 0.2, 3.6, mat(0x3d5a3a, { rough: 0.6 }), cpu.x, 0, cpu.z));
  g.add(block(4.6, 0.15, 4.6, mat(0x7c858f, { metal: 0.7, rough: 0.35 }), cpu.x, -0.1, cpu.z));

  // Power stages: chokes down the left of the socket, capacitors above and below.
  const power = [];
  for (let i = 0; i < 10; i += 1) power.push({ x: cpu.x - 3.8, y: 0, z: -4.5 + i, w: 0.8, h: 0.6, d: 0.8, color: 0x3b3f47 });
  for (let i = 0; i < 14; i += 1) power.push({ x: cpu.x - 2.4 + (i % 7) * 0.7, y: 0, z: i < 7 ? -3.4 : 3.4, w: 0.35, h: 0.9, d: 0.35, color: 0x2a2d33 });
  g.add(blocks(power, mat(0xffffff, { rough: 0.5, metal: 0.3 })));

  // Two memory modules lying flat, laptop style.
  const memory = { x: 0.5, z: 0, hx: 3.4, hz: 3.4 };
  const dram = [];
  for (const z of [-1.7, 1.7]) {
    g.add(block(6, 0.12, 2.6, mat(0x1f4a2e, { rough: 0.6 }), memory.x, 0.25, z));
    g.add(block(6, 0.3, 0.5, mat(0x1b1d22, { rough: 0.5 }), memory.x, 0, z - 1.05)); // connector
    g.add(block(6, 0.02, 0.25, gold(), memory.x, 0.25, z + 1.15)); // gold fingers
    for (let i = 0; i < 4; i += 1) dram.push({ x: memory.x - 2.2 + i * 1.47, y: 0.37, z, w: 1.1, h: 0.14, d: 1.4 });
  }
  g.add(blocks(dram, mat(0x15161a, { rough: 0.4 })));

  // SSD.
  g.add(block(8, 0.2, 2.2, mat(0x1e2a44, { rough: 0.5 }), -14, 0, -10));
  g.add(block(1.6, 0.18, 1.6, mat(0x16171c, { rough: 0.4 }), -16.2, 0.2, -10));
  g.add(block(2.4, 0.18, 1.6, mat(0x16171c, { rough: 0.4 }), -13, 0.2, -10));

  // Hundreds of tiny resistors and capacitors, kept off the big parts.
  const keepOut = [
    [cpu.x, cpu.z, 3.2, 3.2],
    [cpu.x - 3.8, cpu.z, 0.8, 5.4],
    [memory.x, memory.z, memory.hx, memory.hz],
    [-14, -10, 4.4, 1.5],
    ...CHIP_SPOTS.map((s) => [s.x, s.z, 3.5, 2.2]),
  ];
  const smd = [];
  for (let i = 0; i < 700; i += 1) {
    const x = (rand() - 0.5) * 44;
    const z = (rand() - 0.5) * 30;
    if (keepOut.some(([kx, kz, hx, hz]) => Math.abs(x - kx) < hx && Math.abs(z - kz) < hz)) continue;
    const big = rand() > 0.85;
    smd.push({
      x, y: 0, z,
      w: big ? 0.6 : 0.3, h: big ? 0.3 : 0.12, d: big ? 0.35 : 0.16,
      ry: rand() > 0.5 ? Math.PI / 2 : 0,
      color: rand() > 0.45 ? 0xb9926a : 0x1d1f24,
    });
  }
  g.add(blocks(smd, mat(0xffffff, { rough: 0.45, metal: 0.25 })));

  // The labelled project chips, each with a bus of traces back to the CPU.
  const paths = [];
  chips.slice(0, CHIP_SPOTS.length).forEach((label, i) => {
    const spot = CHIP_SPOTS[i];
    const w = Math.min(6.4, Math.max(4, 2.2 + label.length * 0.28));
    const d = 3.2;
    g.add(block(w, 0.5, d, mat(0x1a1c22, { rough: 0.4 }), spot.x, 0, spot.z));
    g.add(decal(w, d, new THREE.MeshStandardMaterial({ map: chipTop(label, i), roughness: 0.5 }), spot.x, 0.51, spot.z));

    const pins = [];
    for (let k = 0; k < Math.round(w / 0.45); k += 1) {
      for (const side of [-1, 1]) pins.push({ x: spot.x - w / 2 + 0.25 + k * 0.45, y: 0, z: spot.z + side * (d / 2 + 0.15), w: 0.16, h: 0.12, d: 0.34 });
    }
    g.add(blocks(pins, mat(0xc0c6cc, { metal: 0.9, rough: 0.3 })));

    const dir = Math.sign(spot.x - cpu.x);
    const fan = Math.max(-1.4, Math.min(1.4, spot.z * 0.12)); // spread buses where they leave the CPU
    for (let k = -3; k <= 3; k += 1) {
      const off = k * 0.22;
      const mid = (cpu.x + spot.x) / 2 + off;
      const pts = [
        [cpu.x + dir * 2, 0.01, cpu.z + fan + off],
        [mid, 0.01, cpu.z + fan + off],
        [mid, 0.01, spot.z + off],
        [spot.x - dir * (w / 2 + 0.1), 0.01, spot.z + off],
      ];
      g.add(wire(pts, 0.1, 0.05, copper()));
      if (k % 2 === 0) paths.push({ pts: pts.map(([x, , z]) => v3(x, 0.12, z)), speed: 5 + rand() * 2, count: 1, offset: rand() * 20 });
    }
    g.add(tag(label, v3(spot.x, 0.9, spot.z - d / 2 - 0.6)));
  });
  const traffic = pulses(paths, { size: 0.12, color: 0x6fe3ff, strength: 1.15 });
  g.add(traffic.mesh);

  g.add(tag('CPU', v3(cpu.x, 0.6, cpu.z - 2.6)), tag('memory', v3(memory.x, 0.8, -3.6)), tag('SSD', v3(-14, 0.5, -11.4)));

  return {
    id: 'board',
    name: 'Motherboard',
    size: 'about 30 cm',
    group: g,
    slot: { pos: v3(cpu.x, 0.22, cpu.z), scale: 1 / 16 },
    view: { dir: v3(0.35, 1.3, 0.95), dist: 3.5, center: v3(0, 0, 0) },
    focus: {
      bench: { center: v3(12, 0, 1), dir: v3(0.25, 1.25, 0.9), dist: 3.1 },
    },
    update(dt, t) {
      traffic.update(t);
    },
  };
}

// Notes:
// - Chip labels come from `boardChips` in content.js, so renaming a project
//   there renames its chip; text is shrunk until it fits the package.
// - Traces and parts are flat boxes a few hundredths of a unit tall; the
//   texture below them carries the fine detail, which is far cheaper.
// - The die from layer 3 is 22 units wide, so at 1/16 it fills the 3.6-unit
//   socket the way a real die sits under its heat spreader.
