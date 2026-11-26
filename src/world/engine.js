// engine.js: renders the nine nested scenes and flies the camera between stops.
//
// How the zoom works: every scene ("layer") is built at a comfortable size of
// a few dozen units. Layer i+1 says where layer i sits inside it (`slot.pos`)
// and how much smaller it is (`slot.scale`, e.g. 1/16). Each frame we draw at
// most four layers: the current outer one at scale 1, the one inside it, the
// one inside that, and the next one out (scaled up). So the numbers stay
// small no matter whether we are looking at 50 nm or 12,000 km.
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

export const UNIT = 10; // view distances in the layer files are in tens of units

const ease = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => t * t * (3 - 2 * t);
const logLerp = (a, b, t) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * t);
const FORWARD = new THREE.Vector3(0, 0, 1);

// Rotate direction `a` towards `b` along the sphere (so turns look natural).
const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
function slerpDir(a, b, t, out = new THREE.Vector3()) {
  qa.setFromUnitVectors(FORWARD, a);
  qb.setFromUnitVectors(FORWARD, b);
  return out.copy(FORWARD).applyQuaternion(qa.slerp(qb, t)).normalize();
}

export function createEngine(canvas, labelRoot, layers, stops) {
  const count = layers.length;

  // ---- Renderer, camera, lights -------------------------------------------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setClearColor(0x05070b, 1);

  const labels = new CSS2DRenderer({ element: labelRoot });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 1000);

  const sky = new THREE.HemisphereLight(0xdfe9ff, 0x1a1410, 0.9);
  const key = new THREE.DirectionalLight(0xfff1e0, 2.2); // warm key light, follows the camera
  const fill = new THREE.DirectionalLight(0x7fb5ff, 0.8); // cool fill from the other side
  scene.add(sky, key, key.target, fill, fill.target);

  // Each layer gets a holder group we can move and scale freely.
  const holders = layers.map((layer) => {
    const g = new THREE.Group();
    g.add(layer.group);
    g.visible = false;
    scene.add(g);
    return g;
  });
  const tagsByLayer = layers.map((layer) => {
    const list = [];
    layer.group.traverse((o) => o.isCSS2DObject && list.push(o));
    return list;
  });

  // ---- Layout: keep the subject clear of the text panel ---------------------
  let portraitBoost = 1;
  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    labels.setSize(w, h);
    camera.aspect = w / h;
    const shortLandscape = h < 560 && w < 1200;
    const phone = w < 820 || shortLandscape;
    camera.fov = phone && !shortLandscape ? 56 : 38;
    // Desktop: panel on the left, so shift the picture right.
    // Phone: panel at the bottom, so shift the picture up.
    const offX = !phone || shortLandscape ? -w * (shortLandscape ? 0.24 : 0.17) : 0;
    const offY = phone && !shortLandscape ? h * 0.21 : 0;
    camera.setViewOffset(w, h, offX, offY, w, h);
    portraitBoost = w / h < 1 ? Math.min(1.9, 0.8 / (w / h)) : 1; // back off on tall screens
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  // A layer's default camera, and a stop's camera (its focus, if it has one).
  const viewOf = (layer) => ({
    c: (layer.view.center || new THREE.Vector3()).clone(),
    d: (layer.view.dist || 2.4) * UNIT,
    dir: layer.view.dir.clone().normalize(),
  });
  function shotOf(stop) {
    const layer = layers[stop.z];
    const f = stop.focus && layer.focus?.[stop.focus];
    return f ? { c: f.center.clone(), d: f.dist * UNIT, dir: f.dir.clone().normalize() } : viewOf(layer);
  }

  function place(i, pos, scale) {
    const h = holders[i];
    h.visible = true;
    h.position.copy(pos);
    h.scale.setScalar(scale);
  }

  // ---- State ------------------------------------------------------------------
  const state = {
    stop: 0,
    z: stops[0].z, // continuous layer index: 2.5 = halfway from layer 2 to 3
    time: 0,
    yaw: 0, pitch: 0, yawT: 0, pitchT: 0, // drag-to-look offsets
    drag: null,
    shotLayer: -1, // the "shot" eases between focus points on one layer
    shotC: new THREE.Vector3(),
    shotD: 1,
    shotDir: new THREE.Vector3(0, 0, 1),
  };

  const tmp = new THREE.Vector3();
  const euler = new THREE.Euler();

  function frame(dt) {
    state.time += dt;
    const stop = stops[state.stop];

    // 1. Ease the zoom level and the drag offsets.
    state.z = ease(state.z, stop.z, 2.1, dt);
    if (Math.abs(state.z - stop.z) < 1e-4) state.z = stop.z;
    state.yaw = ease(state.yaw, state.yawT, 4, dt);
    state.pitch = ease(state.pitch, state.pitchT, 4, dt);
    if (!state.drag) {
      state.yawT = ease(state.yawT, 0, 0.5, dt); // drift back to centre after a drag
      state.pitchT = ease(state.pitchT, 0, 0.5, dt);
    }

    // 2. Ease the focus shot (in the stop layer's own coordinates).
    const want = shotOf(stop);
    if (state.shotLayer !== stop.z) {
      const base = viewOf(layers[stop.z]);
      state.shotC.copy(base.c);
      state.shotD = base.d;
      state.shotDir.copy(base.dir);
      state.shotLayer = stop.z;
    }
    const k = 1 - Math.exp(-2.4 * dt);
    state.shotC.lerp(want.c, k);
    state.shotD = logLerp(state.shotD, want.d, k);
    slerpDir(state.shotDir, want.dir, k, state.shotDir);

    // 3. Which layers are on screen. `outer` is drawn at scale 1.
    const u = clamp(state.z, 0, count - 1);
    const outer = u >= count - 1 ? count - 1 : Math.floor(u) + 1;
    const f = u >= count - 1 ? 1 : u - Math.floor(u); // 0 = at the inner layer, 1 = at outer
    const O = layers[outer];
    const I = layers[outer - 1];

    holders.forEach((h) => (h.visible = false));
    place(outer, tmp.set(0, 0, 0), 1);
    if (I) {
      place(outer - 1, O.slot.pos, O.slot.scale);
      if (layers[outer - 2]) {
        place(outer - 2, O.slot.pos.clone().addScaledVector(I.slot.pos, O.slot.scale), O.slot.scale * I.slot.scale);
      }
    }
    const next = layers[outer + 1];
    if (next) {
      const s = 1 / next.slot.scale;
      place(outer + 1, next.slot.pos.clone().multiplyScalar(-s), s);
    }

    // 4. Camera on the path between the inner layer's view and the outer's.
    let center;
    let dist;
    let dir;
    const ov = viewOf(O);
    if (I) {
      const iv = viewOf(I);
      const ic = O.slot.pos.clone().addScaledVector(iv.c, O.slot.scale); // inner view, in outer coords
      const id = iv.d * O.slot.scale;
      dist = logLerp(id, ov.d, f); // zoom evenly in log space
      const m = clamp((dist - id) / (ov.d - id), 0, 1); // move the centre in step with distance
      center = ic.lerp(ov.c, m);
      dir = slerpDir(iv.dir, ov.dir, smooth(f));
    } else {
      center = ov.c;
      dist = ov.d;
      dir = ov.dir;
    }

    // 5. Near the stop, blend into the stop's own shot (its focus close-up).
    const target = stop.z;
    const near = 1 - clamp(Math.abs(u - target) / 0.6, 0, 1);
    if (near > 0 && (target === outer || target === outer - 1)) {
      const s = target === outer ? 1 : O.slot.scale;
      const off = target === outer ? tmp.set(0, 0, 0) : O.slot.pos;
      const sc = state.shotC.clone().multiplyScalar(s).add(off);
      const sd = state.shotD * s;
      const b = smooth(near);
      center.lerp(sc, b);
      dist = logLerp(dist, sd, b);
      dir = slerpDir(dir.normalize(), state.shotDir, b);
    }

    // 6. Place the camera; lights move with it so every scale is lit the same.
    dir.applyEuler(euler.set(state.pitch, state.yaw, 0, 'YXZ'));
    dist *= portraitBoost;
    camera.position.copy(center).addScaledVector(dir, dist);
    camera.up.set(0, 1, 0);
    if (Math.abs(dir.y) > 0.985) camera.up.set(0, 0, -1); // looking straight down
    camera.lookAt(center);
    camera.near = dist * 0.012;
    camera.far = dist * 160;
    camera.updateProjectionMatrix();
    key.position.copy(camera.position).add(tmp.set(dist * 0.6, dist * 1.2, dist * 0.4));
    key.target.position.copy(center);
    fill.position.copy(center).add(tmp.set(-dist, dist * 0.3, -dist));
    fill.target.position.copy(center);

    // 7. Labels for the layer we are at, then per-layer animation.
    const info = { z: u, stop: stops[state.stop], time: state.time };
    for (let i = 0; i < count; i += 1) {
      const here = holders[i].visible && Math.abs(u - i) < 0.2;
      for (const t of tagsByLayer[i]) {
        const show = here && (!t.userData.stops || t.userData.stops.includes(info.stop.id));
        if (t.visible !== show || t.userData.shown !== show) {
          t.visible = show;
          t.userData.shown = show;
          t.element.style.display = show ? '' : 'none';
        }
      }
      if (holders[i].visible) layers[i].update?.(dt, state.time, info);
    }

    renderer.render(scene, camera);
    labels.render(scene, camera);
  }

  // ---- Warm up: compile every shader and upload every texture once ------------
  // Otherwise the first zoom into each scene would stutter.
  holders.forEach((h) => (h.visible = true));
  const culled = [];
  scene.traverse((o) => {
    if (o.isMesh || o.isLine || o.isPoints) {
      culled.push([o, o.frustumCulled]);
      o.frustumCulled = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) for (const slot of ['map', 'emissiveMap']) if (m?.[slot]) renderer.initTexture(m[slot]);
    }
  });
  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  culled.forEach(([o, was]) => (o.frustumCulled = was));
  holders.forEach((h) => (h.visible = false));

  // ---- Loop -------------------------------------------------------------------
  let last = performance.now();
  let running = true;
  function loop(now) {
    if (!running) return;
    frame(Math.min(0.05, (now - last) / 1000)); // cap dt so a slow frame never jumps
    last = now;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Drag to look around a little; it springs back when released.
  canvas.addEventListener('pointerdown', (e) => {
    state.drag = { x: e.clientX, y: e.clientY, yaw: state.yawT, pitch: state.pitchT };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.drag) return;
    state.yawT = clamp(state.drag.yaw - (e.clientX - state.drag.x) * 0.004, -0.9, 0.9);
    state.pitchT = clamp(state.drag.pitch - (e.clientY - state.drag.y) * 0.003, -0.5, 0.5);
  });
  const release = () => (state.drag = null);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  return {
    go(i) {
      state.stop = clamp(i, 0, stops.length - 1);
    },
    get stop() {
      return state.stop;
    },
    get z() {
      return state.z;
    },
    pause(hidden) {
      running = !hidden;
      if (running) {
        last = performance.now();
        requestAnimationFrame(loop);
      }
    },
  };
}

// Notes:
// - `z` is the whole story: stops just set a target layer index, and every
//   frame eases z towards it. Holders, camera and labels are all derived from z.
// - Distances are interpolated in log space, so going from 50 nm to 2 µm takes
//   as long as going from 10 km to the planet: every level gets equal time.
// - The "shot" handles moving between two stops on the same layer (two
//   projects on the laptop screen): the camera pans instead of zooming.
// - `outer - 2` is drawn too, so while zooming out of a scene you still see the
//   scene inside it as a speck, which sells the continuity.
