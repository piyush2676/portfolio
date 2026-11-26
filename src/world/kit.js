// kit.js: small building blocks shared by all nine scenes.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Seeded random numbers (mulberry32), so every visit builds the same city.
export function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Materials ------------------------------------------------------------
// Shared, cached PBR materials. Pass { own: true } for a material you plan to
// animate, so changing it does not change every other mesh using the same look.
const cache = new Map();
export function mat(color, opts = {}) {
  const { metal = 0, rough = 0.6, emissive = 0x000000, glow = 0, opacity = 1, flat = false, side = THREE.FrontSide, own = false } = opts;
  const make = () =>
    new THREE.MeshStandardMaterial({
      color,
      metalness: metal,
      roughness: rough,
      emissive,
      emissiveIntensity: glow,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
      flatShading: flat,
      side,
    });
  if (own) return make();
  const key = [color, metal, rough, emissive, glow, opacity, flat, side].join('|');
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

export const copper = () => mat(0xc97a3e, { metal: 0.9, rough: 0.32 });
export const gold = () => mat(0xd4af6a, { metal: 0.95, rough: 0.28 });
export const silicon = () => mat(0x2b3547, { metal: 0.25, rough: 0.45 });

// A glowing, unlit material for lights, LEDs and signal dots.
export function glowMat(color, strength = 1) {
  const m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  m.color.multiplyScalar(strength);
  return m;
}

// ---- Geometry -------------------------------------------------------------
// One box whose bottom sits at y (handy for stacking things on a floor).
export function block(w, h, d, material, x = 0, y = 0, z = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(0, h / 2, 0);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  return mesh;
}

// Many boxes in one draw call. Each item: { x, y, z, w, h, d, ry?, color? }.
// With per-item colours, give a white material: three multiplies the two.
export function blocks(items, material) {
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, items.length));
  mesh.count = items.length;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);
  items.forEach((it, i) => {
    q.setFromAxisAngle(up, it.ry || 0);
    m.compose(p.set(it.x, it.y || 0, it.z), q, s.set(it.w, it.h, it.d));
    mesh.setMatrixAt(i, m);
    if (it.color != null) mesh.setColorAt(i, c.set(it.color));
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

// A flat wire along a polyline of [x, y, z] points, made of box segments.
export function wire(points, width, height, material) {
  const segs = [];
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0, z0] = points[i - 1];
    const [x1, , z1] = points[i];
    const dx = x1 - x0;
    const dz = z1 - z0;
    segs.push({
      x: (x0 + x1) / 2,
      y: y0,
      z: (z0 + z1) / 2,
      w: Math.hypot(dx, dz) + width, // + width so corners overlap
      h: height,
      d: width,
      ry: -Math.atan2(dz, dx),
    });
  }
  return segs.length ? blocks(segs, material) : new THREE.Group();
}

// Drop the items that overlap a rectangle (used to keep a hole for the
// smaller scene that sits inside this one).
export function outside(items, cx, cz, hx, hz) {
  return items.filter((it) => Math.abs(it.x - cx) > hx + it.w / 2 || Math.abs(it.z - cz) > hz + it.d / 2);
}

// ---- Moving signals -------------------------------------------------------
// Glowing dots that run along polylines: electrons, packets, car lights.
// paths: [{ pts: Vector3[], speed, count, offset }]. Call update(time).
export function pulses(paths, { size = 0.08, color = 0x7fe6ff, strength = 1.2 } = {}) {
  const total = paths.reduce((n, p) => n + (p.count || 1), 0);
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 8, 6), glowMat(color, strength), Math.max(1, total));
  mesh.count = total;
  mesh.frustumCulled = false; // positions change every frame

  // Pre-compute each path's cumulative lengths once.
  const tracks = paths.map((p) => {
    const lens = [0];
    for (let i = 1; i < p.pts.length; i += 1) lens.push(lens[i - 1] + p.pts[i].distanceTo(p.pts[i - 1]));
    return { ...p, lens, length: lens[lens.length - 1] || 1 };
  });

  const m = new THREE.Matrix4();
  const at = new THREE.Vector3();
  function pointAt(tr, dist) {
    const d = ((dist % tr.length) + tr.length) % tr.length;
    let i = 1;
    while (i < tr.lens.length - 1 && tr.lens[i] < d) i += 1;
    const f = (d - tr.lens[i - 1]) / (tr.lens[i] - tr.lens[i - 1] || 1);
    return at.lerpVectors(tr.pts[i - 1], tr.pts[i], f);
  }

  function update(time) {
    let k = 0;
    for (const tr of tracks) {
      const n = tr.count || 1;
      for (let j = 0; j < n; j += 1) {
        const p = pointAt(tr, time * (tr.speed || 1) + (j / n) * tr.length + (tr.offset || 0));
        mesh.setMatrixAt(k, m.makeTranslation(p.x, p.y, p.z));
        k += 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { mesh, update };
}

// ---- Labels and textures --------------------------------------------------
// A text label pinned to a point in the scene. `stops` limits it to certain
// tour stops (by id); without it the label shows whenever its scene is in view.
export function tag(text, pos, cls = '', stops = null) {
  const el = document.createElement('div');
  el.className = `tag ${cls}`.trim();
  el.textContent = text;
  const obj = new CSS2DObject(el);
  obj.position.copy(pos);
  if (stops) obj.userData.stops = stops;
  return obj;
}

// A texture painted with the 2D canvas API.
export function paint(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// A flat textured rectangle lying on the floor (facing up).
export function decal(w, d, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), material);
  mesh.position.set(x, y, z);
  return mesh;
}

// Notes:
// - Every scene is built from a few thousand boxes, so `blocks` (one
//   InstancedMesh per material) keeps the whole tour to a few hundred draw calls.
// - Box geometry is translated up by half its height so `y` always means
//   "the floor this sits on", which keeps the layer files readable.
// - Labels are DOM elements (CSS2DRenderer), so they stay sharp and use the
//   page's fonts; the engine shows only the labels of the scene in view.
