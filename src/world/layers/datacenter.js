// datacenter.js: layer 6, a datacenter floor about 100 m across.
// Four halls of server racks under cable trays full of traffic. The laptop
// from layer 5 sits on an operator's desk in the corner. On the Work stop, a
// highlight carries one booking through the four halls, which stand for the
// parts of the SpeedoExpress backend.
import * as THREE from 'three';
import { v3, seeded, mat, block, blocks, pulses, tag, paint, glowMat } from '../kit.js';

const HALLS = [
  { name: 'sign-in + access rules', x0: -19, color: 0x2f6fcf, step: 'booking received · user checked by row-level security' },
  { name: 'driver matching', x0: -8.5, color: 0xe0b03a, step: 'nearest free driver found with PostGIS' },
  { name: 'routing + ETA', x0: 2, color: 0x39c0a8, step: 'truck route planned with Valhalla · ETA sent' },
  { name: 'payments', x0: 12.5, color: 0xb07ae0, step: 'Razorpay webhook verified · booking paid' },
];
const RACKS_PER_ROW = 34;
const RACK_PITCH = 0.26;
const ROW_Z = (r) => -13 + Math.floor(r / 2) * 3.4 + (r % 2) * 0.62; // rows come in facing pairs

// A rack front: server slots and status lights.
function rackTexture() {
  return paint(64, 256, (ctx, w, h) => {
    ctx.fillStyle = '#16181d';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i += 1) {
      const y = 4 + i * 6.2;
      ctx.fillStyle = i % 7 === 3 ? '#262a31' : '#1f2228';
      ctx.fillRect(3, y, w - 6, 5);
      ctx.fillStyle = '#30343c';
      for (let x = 8; x < w - 18; x += 4) ctx.fillRect(x, y + 1.5, 2, 2);
      ctx.fillStyle = (i * 37) % 11 === 0 ? '#b59a2a' : '#2f7a4a';
      ctx.fillRect(w - 12, y + 1.5, 4, 2);
    }
  });
}

export function datacenter() {
  const g = new THREE.Group();
  const rand = seeded(61);

  // Floor: raised tiles.
  g.add(block(44, 0.2, 34, mat(0x3a3f46, { rough: 0.8 }), 0, -0.2, 0.5));
  const tiles = paint(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#454b53';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#353a41';
    ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.moveTo(0, x);
      ctx.lineTo(w, x);
      ctx.stroke();
    }
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  tiles.repeat.set(22, 17);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 34).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.85 }));
  floor.position.set(0, 0.001, 0.5);
  g.add(floor);

  // Racks, and three status lights on each rack front.
  const racks = [];
  const leds = [];
  HALLS.forEach((hall) => {
    for (let r = 0; r < 16; r += 1) {
      const z = ROW_Z(r);
      const face = r % 2 ? -1 : 1; // which side of the rack faces the aisle
      for (let k = 0; k < RACKS_PER_ROW; k += 1) {
        const x = hall.x0 + k * RACK_PITCH;
        racks.push({ x, y: 0, z, w: 0.24, h: 0.88, d: 0.19, color: 0xc4c8ce });
        for (let n = 0; n < 3; n += 1) {
          leds.push({ x, y: 0.1 + rand() * 0.68, z: z + face * (0.095 + 0.003), w: 0.1, h: 0.018, d: 0.004, color: hall.color });
        }
      }
    }
    g.add(tag(hall.name, v3(hall.x0 + 4.4, 1.9, -14.2)));
  });
  g.add(blocks(racks, new THREE.MeshStandardMaterial({ map: rackTexture(), metalness: 0.4, roughness: 0.55 })));
  g.add(blocks(leds, new THREE.MeshBasicMaterial({ color: 0x8a8a8a })));

  // Overhead: light strips and cable trays with network traffic on them.
  const lights = [];
  const ladders = [];
  for (let p = 0; p < 8; p += 1) {
    const z = ROW_Z(p * 2) + 0.31;
    lights.push({ x: 0, y: 2.1, z, w: 40, h: 0.03, d: 0.08 });
    for (let x = -19.5; x < 20; x += 0.5) ladders.push({ x, y: 1.25, z: z + 1.2, w: 0.04, h: 0.03, d: 0.5 });
    ladders.push({ x: 0, y: 1.25, z: z + 0.96, w: 40, h: 0.04, d: 0.03 }, { x: 0, y: 1.25, z: z + 1.44, w: 40, h: 0.04, d: 0.03 });
  }
  g.add(blocks(lights, mat(0x9aa0a8, { emissive: 0xd8dee3, glow: 0.08 })));
  g.add(blocks(ladders, mat(0x8a8f98, { metal: 0.7, rough: 0.4 })));

  const tray = mat(0xd9a23a, { metal: 0.6, rough: 0.4 });
  const paths = [];
  for (let p = 0; p < 8; p += 1) {
    const z = ROW_Z(p * 2) + 0.31;
    g.add(block(40, 0.05, 0.3, tray, 0, 1.45, z));
    paths.push({ pts: [v3(-19.5, 1.55, z), v3(21, 1.55, z)], speed: 5 + rand() * 3, count: 5, offset: rand() * 40 });
  }
  for (const x of [-9, 1.5, 12]) {
    g.add(block(0.3, 0.05, 28, tray, x, 1.45, -1));
    paths.push({ pts: [v3(x, 1.55, -13), v3(x, 1.55, 12)], speed: 4, count: 6, offset: rand() * 20 });
  }
  const traffic = pulses(paths, { size: 0.09, color: 0x9fd8ff, strength: 1.15 });
  g.add(traffic.mesh);

  // Walls (low, so you can see in) and cooling units along them.
  const wall = mat(0xa83a2c, { rough: 0.5 });
  for (const z of [-15.8, 16.6]) g.add(block(44, 0.06, 0.06, wall, 0, 2.3, z));
  const cooling = mat(0xdfe4e8, { rough: 0.6 });
  for (let i = 0; i < 7; i += 1) g.add(block(1.2, 1.2, 0.8, cooling, -18 + i * 6, 0, 16.3));
  for (let i = 0; i < 8; i += 1) g.add(block(1.2, 1.2, 0.8, cooling, -20 + i * 5.6, 0, -15.3));

  // The operator's desk and chair; the laptop layer sits on the desk top.
  const desk = v3(-15, 0.33, 14.2);
  const steel = mat(0x2a2e35, { metal: 0.6, rough: 0.4 });
  for (const [dx, dz] of [[-0.28, -0.17], [0.28, -0.17], [-0.28, 0.17], [0.28, 0.17]]) g.add(block(0.025, 0.32, 0.025, steel, desk.x + dx, 0, desk.z + dz));
  const chair = new THREE.Group();
  const seat = mat(0x1c2025, { rough: 0.7 });
  chair.add(block(0.2, 0.02, 0.2, seat, 0, 0.2, 0), block(0.2, 0.25, 0.03, seat, 0, 0.22, 0.1), block(0.03, 0.2, 0.03, steel, 0, 0, 0));
  chair.position.set(desk.x, 0, desk.z + 0.36);
  g.add(chair);

  // The booking walk-through: a glowing frame that hops hall to hall.
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.4, 1.1, 1.3)), new THREE.LineBasicMaterial({ color: 0x56d6c8, transparent: true, opacity: 0 }));
  g.add(frame);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), glowMat(0x56d6c8, 1.3));
  beacon.visible = false;
  g.add(beacon);
  const status = tag('', v3(0, 1.6, 0), 'left', ['work']);
  g.add(status);
  const spot = (i) => v3(HALLS[i].x0 + 4.4, 0.55, ROW_Z(6) + 0.31); // the same aisle in each hall

  const STEP = 3.6; // seconds per hall
  const CYCLE = HALLS.length * STEP + 2.5;
  // The camera on the Work stop looks at `follow`, which trails the booking,
  // so the shot drifts from hall to hall with it.
  const follow = spot(0);
  let started = 0;
  return {
    id: 'datacenter',
    name: 'Datacenter',
    size: 'about 100 m',
    group: g,
    slot: { pos: desk, scale: 1 / 230 },
    view: { dir: v3(0.7, 0.85, 1.15), dist: 2.8, center: v3(0, 0.4, 0) },
    focus: {
      booking: { center: follow, dir: v3(0.4, 1.0, 1.0), dist: 2.1 },
    },
    update(dt, t, { stop, z }) {
      traffic.update(t);
      const live = stop?.id === 'work';
      frame.material.opacity = 0;
      beacon.visible = false;
      if (!live || Math.abs(z - 6) > 0.6) {
        started = t; // start from the first hall on every visit
        follow.copy(spot(0));
        return;
      }
      const c = (t - started) % CYCLE;
      const i = Math.min(HALLS.length - 1, Math.floor(c / STEP));
      const into = c / STEP - i; // 0..1 within this hall
      const done = c >= HALLS.length * STEP;
      // Slide from the previous hall in the first fifth of each step.
      const from = spot(Math.max(0, i - (into < 0.2 && i > 0 ? 1 : 0)));
      const to = spot(i);
      const pos = i > 0 && into < 0.2 ? from.lerp(to, into / 0.2) : to;
      frame.position.copy(pos);
      follow.lerp(pos, 1 - Math.exp(-3 * dt)); // a little behind the frame, so the camera glides
      frame.material.opacity = done ? 0.4 : 0.95;
      frame.material.color.setHex(done ? 0x57ab5a : HALLS[i].color);
      beacon.visible = true;
      beacon.position.copy(pos).add(v3(0, 0.9 + Math.sin(t * 6) * 0.05, 0));
      status.position.copy(pos).add(v3(1.3, 1.0, 0));
      const text = done ? 'delivered: four halls, one booking' : HALLS[i].step;
      if (status.element.textContent !== text) status.element.textContent = text;
      status.element.classList.toggle('ok', done);
    },
  };
}

// Notes:
// - 2,176 racks and 6,528 lights are two instanced meshes; the rack texture
//   supplies the server slots so each rack is still just one box.
// - The desk is the only thing at laptop scale: the whole laptop scene,
//   desk top included, shrinks by 1/230 to become this desk's surface.
// - The walk-through is an illustration of the internship work (which parts
//   a booking passes through), not a trace of real traffic.
