// planet.js: layer 8, the Earth, 12,742 km across.
// The city from layer 7 sits on top of the sphere. The surface is drawn in a
// shader (continents, ice, clouds, night lights, sun glint), with a glowing
// atmosphere, undersea cables carrying traffic, satellites and the Moon.
import * as THREE from 'three';
import { v3, seeded, mat, block, pulses, tag } from '../kit.js';

const VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vP;
void main() {
  vN = normalize(position);
  vP = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`;

const SURFACE = /* glsl */ `
uniform vec3 uSun;
uniform float uTime;
varying vec3 vN;
varying vec3 vP;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p, int octaves) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { if (i >= octaves) break; s += a * noise(p); p *= 2.03; a *= 0.5; }
  return s;
}
void main() {
  vec3 n0 = normalize(vN);
  // The city sits at the very top of the mesh. Tilt the geography so that
  // spot is about 28.5 degrees north (Greater Noida), not the North Pole.
  float ca = cos(1.07), sa = sin(1.07);
  vec3 n = vec3(n0.x, ca * n0.y - sa * n0.z, sa * n0.y + ca * n0.z);

  float land = fbm(n * 2.2 + 3.1, 6) + 0.4 * smoothstep(0.9, 0.99, n0.y); // make sure the city is on land
  float isLand = smoothstep(0.52, 0.535, land);
  float lat = abs(n.y);
  vec3 ocean = mix(vec3(0.02, 0.11, 0.24), vec3(0.05, 0.22, 0.36), smoothstep(0.35, 0.52, land));
  vec3 ground = mix(vec3(0.16, 0.26, 0.12), vec3(0.45, 0.38, 0.24), smoothstep(0.56, 0.7, land));
  ground = mix(ground, vec3(0.92), smoothstep(0.86, 0.95, lat) * (1.0 - smoothstep(0.97, 0.995, n0.y)));
  vec3 col = mix(ocean, ground, isLand);

  float day = smoothstep(-0.15, 0.3, dot(n0, normalize(uSun)));
  col *= 0.15 + 0.95 * day;
  float lights = step(0.78, noise(n * 60.0)) * step(0.6, noise(n * 7.0)) * isLand;
  col += vec3(1.0, 0.75, 0.4) * lights * (1.0 - day) * 0.55;          // cities at night
  float cloud = smoothstep(0.55, 0.75, fbm(n * 4.0 + vec3(uTime * 0.01, 0.0, 0.0), 3) * 1.14);
  col = mix(col, vec3(1.0) * (0.2 + 0.9 * day), cloud * 0.55);
  vec3 v = normalize(cameraPosition - vP);
  vec3 h = normalize(normalize(uSun) + v);
  col += (1.0 - isLand) * (1.0 - cloud) * pow(max(dot(n0, h), 0.0), 60.0) * 0.6 * day; // glint on water
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const AIR = /* glsl */ `
uniform vec3 uSun;
varying vec3 vN;
varying vec3 vP;
void main() {
  vec3 v = normalize(cameraPosition - vP);
  float rim = pow(1.0 - abs(dot(normalize(vN), v)), 3.0);
  float lit = smoothstep(-0.4, 0.4, dot(normalize(vN), normalize(uSun)));
  gl_FragColor = vec4(vec3(0.3, 0.55, 1.0) * rim * (0.15 + 0.6 * lit), rim * 0.8);
  #include <colorspace_fragment>
}`;

export function planet() {
  const g = new THREE.Group();
  const rand = seeded(81);
  const R = 10;
  const centre = v3(0, -R, 0); // so the top of the sphere is at the origin, under the city
  const uniforms = { uSun: { value: v3(0.95, 0.3, 0.55).normalize() }, uTime: { value: 0 } };

  const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 120), new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: SURFACE }));
  earth.position.copy(centre);
  earth.position.y -= 0.004; // tuck it just under the city disc
  g.add(earth);
  const air = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.035, 96, 64),
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: AIR, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide }),
  );
  air.position.copy(centre);
  g.add(air);

  // Undersea cables: arcs between landing points, with packets on them.
  const onSphere = (lat, lon, lift = 0) => {
    const a = (lat * Math.PI) / 180;
    const b = (lon * Math.PI) / 180;
    return v3(Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)).multiplyScalar(R + lift).add(centre);
  };
  const landings = [[88, 0], [40, -74], [51, 0], [35, 139], [1, 103], [-33, 151], [-23, -46], [19, 72], [25, 55], [37, -122]];
  const cableMat = new THREE.LineBasicMaterial({ color: 0x3fb8ff, transparent: true, opacity: 0.35 });
  const cablePaths = [];
  for (let i = 0; i < landings.length; i += 1) {
    for (let k = 0; k < 2; k += 1) {
      const j = (i + 1 + Math.floor(rand() * (landings.length - 1))) % landings.length;
      const a = onSphere(...landings[i]).sub(centre);
      const b = onSphere(...landings[j]).sub(centre);
      const pts = [];
      for (let s = 0; s <= 48; s += 1) {
        const lift = Math.sin((s / 48) * Math.PI) * 1.4 + 0.05; // arc up off the surface
        pts.push(a.clone().lerp(b, s / 48).normalize().multiplyScalar(R + lift).add(centre));
      }
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
      cablePaths.push({ pts, speed: 3 + rand() * 2, count: 2, offset: rand() * 30 });
    }
  }
  const packets = pulses(cablePaths, { size: 0.07, color: 0x9fdcff, strength: 1.3 });
  g.add(packets.mesh);

  // Satellites on tilted orbits.
  const sats = [];
  const orbitMat = new THREE.LineBasicMaterial({ color: 0x6f8aa8, transparent: true, opacity: 0.18 });
  for (let i = 0; i < 6; i += 1) {
    const s = new THREE.Group();
    s.add(block(0.12, 0.1, 0.1, mat(0xd4af6a, { metal: 0.9, rough: 0.3 }), 0, -0.05, 0));
    s.add(block(0.5, 0.01, 0.14, mat(0x2a3f7a, { metal: 0.5, rough: 0.3 }), 0, 0, 0)); // solar panels
    s.userData = { r: R * (1.25 + rand() * 0.35), tilt: rand() * Math.PI, speed: 0.1 + rand() * 0.15, phase: rand() * 6.28 };
    const ring = [];
    for (let k = 0; k <= 96; k += 1) {
      const a = (k / 96) * Math.PI * 2;
      const u = s.userData;
      ring.push(v3(Math.cos(a) * u.r, Math.sin(a) * u.r * Math.cos(u.tilt), Math.sin(a) * u.r * Math.sin(u.tilt)).add(centre));
    }
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ring), orbitMat), s);
    sats.push(s);
  }

  // The Moon (not to scale, or it would be off screen) and a field of stars.
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.7, 48, 32), mat(0x9a9894, { rough: 0.95 }));
  moon.position.copy(centre).add(v3(-34, 14, -46));
  g.add(moon);
  const starPos = [];
  for (let i = 0; i < 2500; i += 1) {
    const p = v3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(260 + rand() * 60);
    starPos.push(p.x, p.y, p.z);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  g.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, sizeAttenuation: true })));

  g.add(tag('Greater Noida', v3(0, 0.8, 0)), tag('undersea cables', onSphere(10, 60, 1.2)));

  return {
    id: 'planet',
    name: 'Planet',
    size: '12,742 km',
    group: g,
    slot: { pos: v3(0, 0, 0), scale: 1 / 44 },
    view: { dir: v3(0.05, 0.62, 1), dist: 3.4, center: centre.clone().add(v3(0, 2, 0)) },
    focus: {
      home: { center: centre.clone().add(v3(0, 4, 0)), dir: v3(0.3, 0.9, 1), dist: 2.4 },
    },
    update(dt, t) {
      uniforms.uTime.value = t;
      packets.update(t);
      for (const s of sats) {
        const u = s.userData;
        const a = t * u.speed + u.phase;
        s.position.set(Math.cos(a) * u.r, Math.sin(a) * u.r * Math.cos(u.tilt), Math.sin(a) * u.r * Math.sin(u.tilt)).add(centre);
        s.lookAt(centre);
      }
    },
  };
}

// Notes:
// - The sphere's centre is 10 units below the origin, so the city layer can
//   sit at the origin like every other slot; the city disc (34 units across
//   at 1/44) covers a patch about as big as a real city on a 10-unit Earth.
// - The surface needs no textures: fbm noise makes the continents, and the
//   same noise at high frequency makes the night-side city lights.
// - The atmosphere is a slightly bigger sphere drawn inside-out with additive
//   blending, so only its rim glows.
