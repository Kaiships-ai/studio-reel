// The air of a place (p1q lane L2, 02/12): dust in the light, smoke off a fire, light beams through a window, rain, a
// depth haze, and a firmer contact shadow under a figure or a prop. Opt-in: nothing here runs unless a film calls it, so a
// film that does not is drawn exactly as before.
//   const air = atmosphere(stage.scene, { seed: 7, dust: {...}, smoke: [...], beams: [...], rain: {...}, haze: [...], contact: [...] });
//   air.update(f, camera)                     every frame, before the render (motion is a function of the frame: a re-render is the same)
// Positions are Blender metres (x right, y into the scene, z up), as kit/sets: a box is [[x0, y0, z0], [x1, y1, z1]].
//   dust:    { box, n = 260, size = 0.018, color = [1, 0.86, 0.6], opacity = 0.7, drift = 0.0025 }   motes catching the light
//   smoke:   [{ at, n = 7, size = 0.9, rise = 1.6, color = [0.55, 0.5, 0.48], opacity = 0.28, speed = 0.012 }]   puffs rising off a point
//   beams:   [{ from, to, r0 = 0.15, r1 = 0.6, color = [1, 0.85, 0.6], opacity = 0.22 }]   a soft shaft of light, faded at its rim and ends
//   rain:    { box, n = 900, len = 0.32, speed = 0.45, wind = [0.04, 0], color = [0.72, 0.78, 0.95], opacity = 0.45 }   streaks falling
//   haze:    [{ at, w, h, color, opacity = 0.25, yaw? }]   a soft vertical veil, thickest at its foot (distance and depth); it turns to
//            the camera given to update(), else faces -y turned by yaw (degrees)
//   pool:    [{ target, r = 1.2, color = [1, 0.7, 0.35], opacity = 0.5, ground }]   a warm light pool on the ground under target (additive)
//   lamps:   true | { n = 4, ground, opacity, color }   a pool under every carried lamp shown (a hand prop with userData.lamp), none when it is not
//   contact: [{ target, r = 0.32, opacity = 0.6, ground = 0, color = [0.06, 0.04, 0.08] }]   a dark core and a soft ring under target
//            (an Object3D, or its name: looked up in the scene each frame, so a figure cast after the set is found)
// Every random number comes from engine/rng.js (seed): the kit never calls Math.random.
import * as THREE from 'three';
import { B } from '#engine/look.js';
import { rng } from '#engine/rng.js';

const TEX = new Map();
const once = (k, f) => TEX.get(k) || TEX.set(k, f()).get(k);
const lin = c => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
function radial(stops, N = 64) {
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), g = c.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  for (const [t, a] of stops) g.addColorStop(t, `rgba(255,255,255,${a})`); c.fillStyle = g; c.fillRect(0, 0, N, N); return new THREE.CanvasTexture(cv);
}
const moteTex = () => once('mote', () => radial([[0, 1], [0.35, 0.6], [1, 0]]));
const shadowTex = () => once('shadow', () => radial([[0, 1], [0.45, 0.75], [1, 0]]));
// a smoke puff: a few soft lobes, painted (deterministic: its own stream)
const puffTex = () => once('puff', () => { const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), r = rng(0x50f7);
  for (let k = 0; k < 9; k++) { const x = N * (0.3 + 0.4 * r()), y = N * (0.3 + 0.4 * r()), R = N * (0.16 + 0.14 * r()), g = c.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, N, N); }
  return new THREE.CanvasTexture(cv); });
const quiet = o => { o.userData.noInk = true; o.userData.noPrepass = true; o.castShadow = false; o.receiveShadow = false; o.renderOrder = 5; o.frustumCulled = false; return o; };
const mod = (a, n) => ((a % n) + n) % n;

function dust(root, o, r) {
  const n = o.n ?? 260, [lo, hi] = o.box, size = [0, 1, 2].map(k => hi[k] - lo[k]), base = new Float32Array(n * 3), ph = new Float32Array(n), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) base[3 * i + k] = r() * size[k]; ph[i] = r() * Math.PI * 2; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: o.size ?? 0.018, map: moteTex(), color: lin(o.color ?? [1, 0.86, 0.6]), transparent: true, opacity: o.opacity ?? 0.7, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const pts = quiet(new THREE.Points(geo, mat)); root.add(pts);
  const v = o.drift ?? 0.0025, p = new THREE.Vector3();
  return f => { for (let i = 0; i < n; i++) {
    const x = lo[0] + mod(base[3 * i] + v * f * 0.6 + 0.03 * Math.sin(f * 0.02 + ph[i]), size[0]), y = lo[1] + mod(base[3 * i + 1] + 0.03 * Math.cos(f * 0.017 + ph[i]), size[1]), z = lo[2] + mod(base[3 * i + 2] - v * f * 0.3 + 0.02 * Math.sin(f * 0.03 + 2 * ph[i]), size[2]);
    p.copy(B(x, y, z)); pos[3 * i] = p.x; pos[3 * i + 1] = p.y; pos[3 * i + 2] = p.z; }
    geo.attributes.position.needsUpdate = true; };
}
function smoke(root, o, r) {
  const n = o.n ?? 7, rise = o.rise ?? 1.6, sp = o.speed ?? 0.012, at = o.at, list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: puffTex(), color: lin(o.color ?? [0.55, 0.5, 0.48]), transparent: true, opacity: 0, depthWrite: false, rotation: r() * Math.PI * 2 });
    const s = quiet(new THREE.Sprite(m)); root.add(s); list.push({ s, m, ph: i / n, sx: (r() - 0.5) * 0.3, rot: (r() - 0.5) * 0.01 });
  }
  const size = o.size ?? 0.9, op = o.opacity ?? 0.28;
  return f => { for (const q of list) { const t = mod(q.ph + f * sp / rise, 1), h = t * rise;
    q.s.position.copy(B(at[0] + q.sx * t + 0.15 * Math.sin(f * 0.02 + q.ph * 9) * t, at[1], at[2] + h)); q.s.scale.setScalar(size * (0.4 + 1.1 * t));
    q.m.opacity = op * Math.sin(Math.PI * t) ** 1.2; q.m.rotation += q.rot; } };
}
// a soft cone of light: additive, faded along its length and at its rim (by the angle to the eye), so it reads as lit air
const beamMat = (c, a) => new THREE.ShaderMaterial({
  uniforms: { uC: { value: lin(c) }, uA: { value: a } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying float vT; varying vec3 vN, vV; void main(){ vT = uv.y; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-w.xyz); gl_Position = projectionMatrix * w; }',
  fragmentShader: 'uniform vec3 uC; uniform float uA; varying float vT; varying vec3 vN, vV; void main(){ float rim = pow(abs(dot(normalize(vN), normalize(vV))), 2.0); float len = smoothstep(0.0, 0.25, vT) * smoothstep(1.0, 0.55, vT); gl_FragColor = vec4(uC * uA * rim * len, 1.0); }',
});
function beam(root, o) {
  const a = B(...o.from), b = B(...o.to), d = b.clone().sub(a), geo = new THREE.CylinderGeometry(o.r0 ?? 0.15, o.r1 ?? 0.6, d.length(), 24, 1, true);
  geo.rotateX(Math.PI); // uv.y 0 at the source (cylinder top is +y): turned so +y runs from source to target
  const m = quiet(new THREE.Mesh(geo, beamMat(o.color ?? [1, 0.85, 0.6], o.opacity ?? 0.22)));
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); root.add(m); return () => {};
}
function rain(root, o, r) {
  const n = o.n ?? 900, [lo, hi] = o.box, size = [0, 1, 2].map(k => hi[k] - lo[k]), len = o.len ?? 0.32, sp = o.speed ?? 0.45, wind = o.wind ?? [0.04, 0];
  const base = new Float32Array(n * 3), pos = new Float32Array(n * 6), p = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) base[3 * i + k] = r() * size[k];
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: lin(o.color ?? [0.72, 0.78, 0.95]), transparent: true, opacity: o.opacity ?? 0.45, depthWrite: false });
  const ls = quiet(new THREE.LineSegments(geo, mat)); root.add(ls);
  return f => { for (let i = 0; i < n; i++) { const z = mod(base[3 * i + 2] - sp * f, size[2]), fall = (size[2] - z) / sp;
    const x = lo[0] + mod(base[3 * i] + wind[0] * fall, size[0]), y = lo[1] + mod(base[3 * i + 1] + wind[1] * fall, size[1]);
    p.copy(B(x, y, lo[2] + z)); q.copy(B(x - wind[0] * len / sp, y - wind[1] * len / sp, lo[2] + z + len));
    pos.set([p.x, p.y, p.z, q.x, q.y, q.z], 6 * i); }
    geo.attributes.position.needsUpdate = true; };
}
const hazeTex = () => once('haze', () => { const cv = document.createElement('canvas'); cv.width = 8; cv.height = 128; const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 0, 8, 128); return new THREE.CanvasTexture(cv); });
function haze(root, o) {
  const m = new THREE.MeshBasicMaterial({ map: hazeTex(), color: lin(o.color ?? [0.5, 0.55, 0.75]), transparent: true, opacity: o.opacity ?? 0.25, depthWrite: false, fog: false });
  const x = quiet(new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), m)); x.position.copy(B(o.at[0], o.at[1], o.at[2] + o.h / 2)); root.add(x);
  x.rotation.y = (o.yaw ?? 0) * Math.PI / 180;            // faces -y (the usual camera side); yaw turns it as a set piece
  return (f, cam) => { if (cam && o.yaw == null) x.rotation.set(0, Math.atan2(cam.position.x - x.position.x, cam.position.z - x.position.z), 0); };
}
function contact(root, o) {
  const make = (rad, op) => { const m = new THREE.MeshBasicMaterial({ color: lin(o.color ?? [0.06, 0.04, 0.08]), alphaMap: shadowTex(), transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const d = quiet(new THREE.Mesh(new THREE.CircleGeometry(rad, 32), m)); d.rotation.x = -Math.PI / 2; d.renderOrder = 2; root.add(d); return d; };
  const R = o.r ?? 0.32, op = o.opacity ?? 0.6, discs = o.discs || [make(R, op * 0.55), make(R * 0.45, op)], w = new THREE.Vector3(), g = (o.ground ?? 0) + 0.006;
  let top = root; while (top.parent) top = top.parent;
  return () => { const t = typeof o.target === 'string' ? (() => { while (top.parent) top = top.parent; return top.getObjectByName(o.target); })() : o.target;
    for (const d of discs) d.visible = !!t; if (!t) return;
    t.updateWorldMatrix(true, false); t.getWorldPosition(w); for (const d of discs) d.position.set(w.x, g, w.z); };
}

// a warm pool of light on the ground under a carried lamp: additive, follows its target as contact() does
const poolDisc = (root, o) => { const m = new THREE.MeshBasicMaterial({ color: lin(o.color ?? [1, 0.7, 0.35]), alphaMap: shadowTex(), transparent: true, opacity: o.opacity ?? 0.5, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 });
  const d = quiet(new THREE.Mesh(new THREE.CircleGeometry(o.r ?? 1.2, 40), m)); d.rotation.x = -Math.PI / 2; root.add(d); return d; };
function pool(root, o) { return contact(root, { ...o, discs: [poolDisc(root, o)] }); }
// lamps: every carried lamp in the scene (a hand prop with userData.lamp, kit/cast/handprops.js handLantern) gets its pool on
// the ground while it is shown, and none when it is not; up to n at once
const shownUp = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
function lamps(root, o) {
  const n = o.n ?? 4, discs = Array.from({ length: n }, () => poolDisc(root, o)), w = new THREE.Vector3(), g = (o.ground ?? 0) + 0.006;
  return () => { let top = root; while (top.parent) top = top.parent; const found = [];
    top.traverse(x => { if (x.userData?.lamp && found.length < n && shownUp(x)) found.push(x); });
    discs.forEach((d, i) => { const L = found[i]; d.visible = !!L; if (!L) return; L.getWorldPosition(w); d.position.set(w.x, g, w.z);
      if (L.userData.lamp.r) d.scale.setScalar(L.userData.lamp.r / (o.r ?? 1.2)); }); };
}
export function atmosphere(scene, o = {}) {
  const root = new THREE.Group(); root.name = 'atmosphere'; scene.add(root);
  const r = rng(o.seed ?? 1), ups = [];
  if (o.dust) for (const d of [].concat(o.dust)) ups.push(dust(root, d, r.fork('dust')));
  for (const s of o.smoke || []) ups.push(smoke(root, s, r.fork('smoke')));
  for (const b of o.beams || []) ups.push(beam(root, b));
  if (o.rain) ups.push(rain(root, o.rain, r.fork('rain')));
  for (const h of o.haze || []) ups.push(haze(root, h));
  for (const c of o.contact || []) ups.push(contact(root, c));
  for (const c of o.pool || []) ups.push(pool(root, c));
  if (o.lamps) ups.push(lamps(root, o.lamps === true ? {} : o.lamps));
  const update = (f, cam) => { for (const u of ups) u(f, cam); };
  update(0);
  return { root, update };
}
