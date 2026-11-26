// city.js: layer 7, a city about 10 km across.
// A grid of blocks that get taller towards the centre, a river, parks, car
// lights on the avenues, and delivery trucks going round the ring road. The
// datacenter (layer 6) is the walled compound; NIET's campus is in the south.
import * as THREE from 'three';
import { v3, seeded, mat, block, blocks, pulses, tag } from '../kit.js';

// Building material with lit windows, worked out in the shader from each
// building's own coordinates, so windows stay the right size at every zoom.
function windowsMat(color, light = 0xffd89a) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.1 });
  const lit = new THREE.Color(light).toArray().map((c) => c.toFixed(3)).join(',');
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBp;\nvarying vec3 vBn;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvBp = (instanceMatrix * vec4(transformed, 1.0)).xyz;\nvBn = normalize(mat3(instanceMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vBp;\nvarying vec3 vBn;\nfloat cellHash(vec2 p){ return fract(sin(dot(p, vec2(27.17, 311.7))) * 43758.5); }',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 p = vBp * 9.0;                        // 9 windows per unit
          float wall = step(abs(vBn.y), 0.5);        // walls only, not roofs
          vec2 cell = abs(vBn.x) > 0.5 ? p.zy : p.xy;
          vec2 f = fract(cell);
          float pane = step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.8);
          float on = step(0.6, cellHash(floor(cell)));
          totalEmissiveRadiance += vec3(${lit}) * pane * on * wall * 0.3;
        }`,
      );
  };
  m.customProgramCacheKey = () => `windows-${color}-${light}`;
  return m;
}

// The ring road, as a closed polyline (an ellipse).
const RING = [];
for (let i = 0; i <= 96; i += 1) {
  const a = (i / 96) * Math.PI * 2;
  RING.push([Math.cos(a) * 22, Math.sin(a) * 18]);
}
function nearRing(x, z, r) {
  for (let i = 1; i < RING.length; i += 1) {
    const [ax, az] = RING[i - 1];
    const [bx, bz] = RING[i];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r) return true;
  }
  return false;
}

// Trucks: an orange cab and a white box, following a path and turning with it.
function trucks(path, count, speed) {
  const group = new THREE.Group();
  const cabMat = mat(0xe07a2a, { metal: 0.3, rough: 0.45, emissive: 0xe07a2a, glow: 0.15 });
  const boxMat = mat(0xe8e4dc, { rough: 0.5 });
  const lens = [0];
  for (let i = 1; i < path.length; i += 1) lens.push(lens[i - 1] + path[i].distanceTo(path[i - 1]));
  const total = lens[lens.length - 1];
  const at = (d, out) => {
    d = ((d % total) + total) % total;
    let i = 1;
    while (i < lens.length - 1 && lens[i] < d) i += 1;
    return out.lerpVectors(path[i - 1], path[i], (d - lens[i - 1]) / (lens[i] - lens[i - 1] || 1));
  };
  const list = [];
  for (let k = 0; k < count; k += 1) {
    const t = new THREE.Group();
    t.add(block(0.32, 0.3, 0.34, cabMat, 0.34, 0, 0), block(0.62, 0.38, 0.36, boxMat, -0.14, 0, 0));
    group.add(t);
    list.push({ t, offset: (k / count) * total });
  }
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  return {
    group,
    update(time) {
      for (const { t, offset } of list) {
        const d = time * speed + offset;
        at(d, a);
        at(d + 0.2, b);
        t.position.copy(a);
        t.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      }
    },
  };
}

export function city() {
  const g = new THREE.Group();
  const rand = seeded(71);
  const dc = v3(4.4, 0, -4.4); // the datacenter compound (layer 6 goes here)
  const campus = v3(-9, 0, 13);
  const riverX = (z) => Math.sin(z * 0.12) * 6 - 13;

  // Ground and river.
  const ground = new THREE.Mesh(new THREE.CircleGeometry(34, 64).rotateX(-Math.PI / 2), mat(0x3c4a3a, { rough: 0.95 }));
  ground.position.y = -0.02;
  g.add(ground);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 70, 1, 40).rotateX(-Math.PI / 2), mat(0x2c5a7a, { rough: 0.2, metal: 0.3 }));
  const rp = river.geometry.attributes.position;
  for (let i = 0; i < rp.count; i += 1) rp.setX(i, rp.getX(i) + riverX(rp.getZ(i)));
  river.position.y = 0.005;
  g.add(river);

  // City blocks: 2 to 4 buildings each, tallest in the middle.
  const ROAD = 1.1;
  const LOT = 3.3;
  const STEP = LOT + ROAD;
  const buildings = [];
  const parks = [];
  for (let i = -7; i <= 7; i += 1) {
    for (let j = -7; j <= 7; j += 1) {
      const x = i * STEP;
      const z = j * STEP;
      const r = Math.hypot(x, z);
      if (r > 31) continue;
      if (Math.abs(x - riverX(z)) < 3) continue;
      if (Math.abs(x - dc.x) < 2.6 && Math.abs(z - dc.z) < 2.4) continue;
      if (Math.abs(x - campus.x) < 3.2 && Math.abs(z - campus.z) < 3.2) continue;
      if (rand() < 0.1 && r > 6) {
        parks.push({ x, z });
        continue;
      }
      const n = 2 + Math.floor(rand() * 3);
      const tall = Math.max(0.3, 5.5 * Math.exp(-r / 12) + rand() * 1.5);
      for (let k = 0; k < n; k += 1) {
        const bw = 0.7 + rand() * 1.1;
        const bd = 0.7 + rand() * 1.1;
        buildings.push({
          x: x + (rand() - 0.5) * (LOT - bw),
          y: 0,
          z: z + (rand() - 0.5) * (LOT - bd),
          w: bw,
          h: tall * (0.4 + rand() * 0.8),
          d: bd,
          color: [0x5a6272, 0x6b7280, 0x7a7566, 0x4f5866][Math.floor(rand() * 4)],
        });
      }
    }
  }
  const standing = buildings.filter((b) => !nearRing(b.x, b.z, Math.max(b.w, b.d) / 2 + 0.7));
  g.add(blocks(standing, windowsMat(0xffffff)));

  // Rooftop plant and antennas.
  const roofs = [];
  for (const b of standing) {
    if (b.h < 1.2) continue;
    roofs.push({ x: b.x + (rand() - 0.5) * b.w * 0.4, y: b.h, z: b.z + (rand() - 0.5) * b.d * 0.4, w: b.w * 0.4, h: 0.12 + rand() * 0.18, d: b.d * 0.35, color: 0x6b7280 });
    if (b.h > 3 && rand() > 0.5) roofs.push({ x: b.x, y: b.h, z: b.z, w: 0.04, h: 0.5 + rand() * 0.6, d: 0.04, color: 0x9aa3ad });
  }
  g.add(blocks(roofs, mat(0xffffff, { rough: 0.6, metal: 0.3 })));

  // Streets: one strip per grid line, trimmed to the city's circle.
  const streets = [];
  for (let i = -8; i <= 8; i += 1) {
    const c = i * STEP + STEP / 2;
    const half = Math.sqrt(Math.max(0, 32 * 32 - c * c));
    if (half < 1) continue;
    streets.push({ x: c, y: 0, z: 0, w: ROAD * 0.8, h: 0.01, d: half * 2, color: 0x2a2d33 });
    streets.push({ x: 0, y: 0, z: c, w: half * 2, h: 0.01, d: ROAD * 0.8, color: 0x2a2d33 });
  }
  g.add(blocks(streets, mat(0xffffff, { rough: 0.9 })));

  // Parks with trees.
  const trees = [];
  for (const p of parks) {
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(LOT, LOT).rotateX(-Math.PI / 2), mat(0x3f6a34, { rough: 0.95 }));
    lawn.position.set(p.x, 0.004, p.z);
    g.add(lawn);
    for (let k = 0; k < 14; k += 1) trees.push(v3(p.x + (rand() - 0.5) * (LOT - 0.4), 0, p.z + (rand() - 0.5) * (LOT - 0.4)));
  }
  const treeMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.5, 6).translate(0, 0.3, 0), mat(0x3d6b35, { rough: 0.9, flat: true }), Math.max(1, trees.length));
  trees.forEach((p, i) => treeMesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, 0, p.z)));
  treeMesh.count = trees.length;
  g.add(treeMesh);

  // Car lights on every other avenue: white one way, red the other.
  const fwd = [];
  const back = [];
  for (let i = -6; i <= 6; i += 2) {
    const c = i * STEP + STEP / 2;
    fwd.push({ pts: [v3(c - 0.15, 0.06, -30), v3(c - 0.15, 0.06, 30)], speed: 3, count: 7, offset: rand() * 60 });
    back.push({ pts: [v3(c + 0.15, 0.06, 30), v3(c + 0.15, 0.06, -30)], speed: 3, count: 7, offset: rand() * 60 });
  }
  const headlights = pulses(fwd, { size: 0.07, color: 0xfff0c9, strength: 1.3 });
  const taillights = pulses(back, { size: 0.07, color: 0xff5a4a, strength: 1.3 });
  g.add(headlights.mesh, taillights.mesh);

  // The datacenter compound: four walls and cooling towers.
  const concrete = mat(0xcfd3da, { rough: 0.6 });
  g.add(
    block(3.1, 0.35, 0.1, concrete, dc.x, 0, dc.z - 1.1),
    block(3.1, 0.35, 0.1, concrete, dc.x, 0, dc.z + 1.1),
    block(0.1, 0.35, 2.3, concrete, dc.x - 1.5, 0, dc.z),
    block(0.1, 0.35, 2.3, concrete, dc.x + 1.5, 0, dc.z),
  );
  for (let i = 0; i < 4; i += 1) g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.6, 12).translate(dc.x - 1.1 + i * 0.7, 0.3, dc.z + 1.5), mat(0xe3e5ea, { rough: 0.6 })));

  // NIET campus: academic blocks, a clock tower and a lawn.
  const halls = [];
  for (let k = 0; k < 6; k += 1) {
    halls.push({ x: campus.x - 1.4 + (k % 3) * 1.4, y: 0, z: campus.z + Math.floor(k / 3) * 1.6 - 0.8, w: 1.1, h: k === 1 ? 2.1 : 0.7 + (k % 2) * 0.3, d: 0.9, color: 0xd6c6a8 });
  }
  g.add(blocks(halls, windowsMat(0xffffff, 0xfff4d0)));
  g.add(block(0.5, 3.2, 0.5, mat(0xcdb991, { rough: 0.7 }), campus.x + 2.4, 0, campus.z - 1.2));
  g.add(new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 4).translate(campus.x + 2.4, 3.55, campus.z - 1.2), mat(0x8a3b2c, { rough: 0.7 })));
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), mat(0xfff8e0, { emissive: 0xfff2c8, glow: 0.3 }));
  clock.position.set(campus.x + 2.4, 2.8, campus.z - 0.94);
  g.add(clock);
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.6).rotateX(-Math.PI / 2), mat(0x4f7a3a, { rough: 0.9 }));
  lawn.position.set(campus.x, 0.01, campus.z + 2.2);
  g.add(lawn);

  // Ring road with trucks on it.
  const asphalt = mat(0x30343b, { rough: 0.85 });
  const ringPts = RING.map(([x, z]) => v3(x, 0.02, z));
  for (let i = 1; i < ringPts.length; i += 1) {
    const a = ringPts[i - 1];
    const b = ringPts[i];
    const seg = new THREE.Mesh(new THREE.BoxGeometry(a.distanceTo(b) + 0.05, 0.03, 0.5), asphalt);
    seg.position.copy(a).lerp(b, 0.5);
    seg.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
    g.add(seg);
  }
  const fleet = trucks(ringPts.map((p) => p.clone().setY(0.05)), 6, 2.4);
  g.add(fleet.group);

  g.add(
    tag('the datacenter', v3(dc.x, 0.9, dc.z - 1.4)),
    tag('NIET, Greater Noida', v3(campus.x, 2.6, campus.z), '', ['dissertation', 'education']),
    tag('delivery trucks on the ring road', v3(22, 0.8, 0)),
  );

  return {
    id: 'city',
    name: 'City',
    size: 'about 10 km',
    group: g,
    slot: { pos: dc.clone().setY(0.01), scale: 1 / 16 },
    view: { dir: v3(0.5, 1, 1.1), dist: 3.3, center: v3(0, 0, 0) },
    focus: {
      campus: { center: v3(campus.x + 0.4, 0.6, campus.z), dir: v3(0.55, 0.85, 1), dist: 1.25 },
      education: { center: v3(campus.x + 1, 1, campus.z - 0.4), dir: v3(-0.35, 0.6, 1), dist: 0.8 },
    },
    update(dt, t) {
      headlights.update(t);
      taillights.update(t);
      fleet.update(t);
    },
  };
}

// Notes:
// - The window shader reads `instanceMatrix * position`, not world position:
//   world position changes as the whole city is scaled during the zoom, and
//   the windows would crawl.
// - customProgramCacheKey makes three compile one program per window colour
//   instead of reusing the first one it built.
// - Buildings near the ring road, the river, the campus and the datacenter are
//   skipped so those features stay readable from above.
