// transistor.js: layer 0, a single FinFET about 50 nm across.
// Three silicon fins run left to right; the gate wraps over them. When the
// gate switches on it glows and electrons stream along the fins from source
// to drain; when it switches off they stop.
import * as THREE from 'three';
import { v3, mat, block, blocks, pulses, tag, silicon, copper } from '../kit.js';

export function transistor() {
  const g = new THREE.Group();

  // Silicon substrate, with its crystal lattice dotted on the front face.
  g.add(block(26, 3, 18, silicon(), 0, -3, 0));
  const atoms = [];
  for (let x = -12.6; x <= 12.4; x += 0.7) {
    for (let y = -2.7; y <= -0.6; y += 0.7) {
      atoms.push(v3(x, y, 9.02), v3(x + 0.35, y + 0.35, 9.02));
    }
  }
  const lattice = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), mat(0x8fa2bd, { metal: 0.4, rough: 0.35 }), atoms.length);
  const m4 = new THREE.Matrix4();
  atoms.forEach((p, i) => lattice.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z)));
  g.add(lattice);

  // Glassy isolation oxide that the fins poke up through.
  g.add(block(26, 1.2, 18, mat(0x9fb4c8, { rough: 0.2, metal: 0.1, opacity: 0.5 }), 0, 0, 0));

  // Three fins.
  const finZ = [-3.2, 0, 3.2];
  const finMat = mat(0x5d6f8c, { metal: 0.3, rough: 0.35 });
  finZ.forEach((z) => g.add(block(22, 3.4, 0.9, finMat, 0, 0, z)));

  // Raised source and drain: faceted crystals grown on each fin end.
  const epiMat = mat(0x9c6f7e, { metal: 0.25, rough: 0.45, flat: true });
  for (const x of [-6.5, 6.5]) {
    for (const z of finZ) {
      const epi = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), epiMat);
      epi.scale.set(2.6, 1, 1.1);
      epi.position.set(x, 3.1, z);
      g.add(epi);
    }
  }

  // The gate (it glows when on) and its two spacers.
  const gateMat = mat(0xc8a060, { metal: 0.85, rough: 0.32, emissive: 0xffc46a, glow: 0, own: true });
  g.add(block(2.6, 5.2, 13, gateMat, 0, 0, 0));
  const spacer = mat(0xe7eaf0, { rough: 0.4 });
  for (const x of [-1.75, 1.75]) g.add(block(0.8, 4.8, 13, spacer, x, 0, 0));

  // Contacts: a bar across each source/drain, a via up, and copper above.
  const tungsten = mat(0x8b9bb0, { metal: 0.8, rough: 0.3 });
  const vias = [];
  for (const x of [-6.5, 6.5]) {
    vias.push({ x, y: 3.9, z: 0, w: 1.3, h: 0.8, d: 8.6 }); // trench contact over all three fins
    vias.push({ x, y: 4.7, z: -2.4, w: 0.8, h: 2.3, d: 0.8 }); // via up to metal 1
  }
  vias.push({ x: 0, y: 5.2, z: -4.6, w: 0.8, h: 1.8, d: 0.8 }); // gate via
  g.add(blocks(vias, tungsten));
  const m1 = copper();
  g.add(block(1.1, 0.5, 7.5, m1, -6.5, 7.0, -5.2));
  g.add(block(1.1, 0.5, 7.5, m1, 6.5, 7.0, -5.2));
  g.add(block(1.1, 0.5, 5.4, m1, 0, 7.0, -6.6));

  // Electrons: dots riding the top of each fin, source to drain.
  const electrons = pulses(
    finZ.map((z, i) => ({ pts: [v3(-10.5, 3.55, z), v3(10.5, 3.55, z)], speed: 6, count: 14, offset: i * 1.7 })),
    { size: 0.16, color: 0x6fe3ff, strength: 1.15 },
  );
  g.add(electrons.mesh);

  const gateTag = tag('gate: on', v3(0, 5.8, 6.8));
  g.add(
    gateTag,
    tag('source', v3(-6.5, 4.6, 4.6)),
    tag('drain', v3(6.5, 4.6, 4.6)),
    tag('fin', v3(-10.5, 2.4, 3.2)),
    tag('silicon lattice, atoms 0.235 nm apart', v3(9, -1.4, 9.3)),
  );

  let on = 1; // eased 0..1 so the glow fades rather than blinks
  let flowClock = 0; // electrons only advance while the gate is on
  return {
    id: 'transistor',
    name: 'Transistor',
    size: 'about 50 nm',
    group: g,
    slot: null, // nothing smaller lives inside a transistor
    view: { dir: v3(0.85, 0.75, 1.45), dist: 3.0, center: v3(0, 1.8, 0) },
    update(dt, t) {
      const wantOn = Math.floor(t / 2.4) % 2 === 0 ? 1 : 0; // 2.4 s on, 2.4 s off
      on += (wantOn - on) * Math.min(1, dt * 6);
      gateMat.emissiveIntensity = on * 0.4;
      flowClock += dt * on;
      electrons.update(flowClock);
      electrons.mesh.visible = on > 0.05;
      const text = wantOn ? 'gate: on, current flows' : 'gate: off, no current';
      if (gateTag.element.textContent !== text) gateTag.element.textContent = text;
    },
  };
}

// Notes:
// - Units here are roughly 2 nm each; the board scene shows this whole
//   transistor 16 times smaller inside one logic cell (see gates.js `slot`).
// - Electrons sit just above the fin tops (y 3.55) so they are visible; they
//   pass under the gate, which hides them for a moment, like a real channel.
// - `flowClock` only runs while the gate is on, so electrons freeze in place
//   instead of jumping when the gate turns back on.
// - The lattice spacing label is the real Si-Si bond length, 0.235 nm.
