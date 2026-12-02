// Fire, a campfire, a glow and sun rays (p1q lane A3, 02/12; rick SH140/SH190 the camp's fire, SH130 "sun with rays",
// SH170 the warm glow at the tower door, SH020 the brazier's flames). Opt-in: nothing here runs unless a film calls it.
// Rick's fire is a painted cartoon flame, not particles: a few teardrop tongues, orange outside, yellow inside, a white-hot
// heart, licking up and swaying; a soft warm glow round it and a pool on the ground. Here each tongue is a lathe teardrop whose
// vertices sway and stretch in the vertex shader (a function of the frame), coloured by height and by how square it faces the
// camera (the rim stays orange, the heart goes yellow), with a soft edge; no ink, unlit, never in the prepass.
//   fire(root, o)     -> { group, update(f) }   flames at o.at (size: flame height m), a glow, a ground pool, embers, a lamp
//   campfire(root, o) -> { group, update(f) }   a ring of sculpted stones, crossed split logs, a charcoal bed, the fire on it
//   glow(root, o)     -> { group, update(f) }   a soft camera-facing glow (additive), optional flicker
//   sunRays(root, o)  -> { group, update(f) }   a sun disc, its halo and a fan of soft rays turning slowly, facing the camera
// Positions are Blender metres (x right, y into the scene, z up). Every random number comes from engine/rng.js.
import * as THREE from 'three';
import { B } from '#engine/look.js';
import { rng } from '#engine/rng.js';
import { rockGeo, logGeo, barkTex } from './allout-sculpt.js';
import { stoneMat } from './allout-smoke.js';

const lin = c => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
const quiet = o => { Object.assign(o.userData, { noInk: true, noPrepass: true }); o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; return o; };
const faceCam = (m, extra) => { const q = new THREE.Quaternion(); m.onBeforeRender = (r, s, cam) => { m.parent.getWorldQuaternion(q); m.quaternion.copy(q.invert().multiply(cam.quaternion)); if (extra) m.quaternion.multiply(extra); m.updateMatrixWorld(); }; return m; };

// ---------------------------------------------------------------- one flame tongue
const FLAME_V = `uniform float uT, uPh, uSway, uLick;
varying float vY; varying vec3 vN; varying vec3 vV;
void main(){
  vec3 p = position; float y = clamp(p.y, 0.0, 1.0);
  float t = uT * 6.0 + uPh;
  float lick = 1.0 + uLick * (0.5 * sin(t * 1.7) + 0.35 * sin(t * 3.1 + 1.3));          // the tongue stretches and shrinks
  p.y *= lick;
  p.x += uSway * y * y * (sin(t + y * 3.0) + 0.4 * sin(t * 2.3 + y * 7.0));             // the tip sways more than the foot
  p.z += uSway * 0.6 * y * y * cos(t * 0.9 + y * 4.0);
  p.xz *= 1.0 - 0.18 * y * sin(t * 2.7 + y * 9.0);                                        // a waist ripples up it
  vY = y; vec4 wp = modelMatrix * vec4(p, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FLAME_F = `uniform vec3 uOut, uMid, uCore; uniform float uOp, uHot;
varying float vY; varying vec3 vN; varying vec3 vV;
void main(){
  float f = max(dot(normalize(vN), normalize(vV)), 0.0);
  float heat = f * (1.0 - 0.7 * vY) * uHot;                                                // facing and low: hot
  vec3 c = mix(uOut, uMid, smoothstep(0.25, 0.55, heat)); c = mix(c, uCore, smoothstep(0.6, 0.85, heat));
  float a = uOp * smoothstep(0.02, 0.3, f) * (1.0 - smoothstep(0.75, 1.0, vY));
  if (any(isnan(c)) || isnan(a) || any(isinf(c))) discard;   // as the puffs: a NaN spreads through post FX into a black block
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const TONGUE = new Map();
// a teardrop of height 1 on y (foot round, tip sharp), r its widest radius
function tongueGeo(r = 0.32) { const k = r.toFixed(2); if (TONGUE.has(k)) return TONGUE.get(k);
  // a flame tongue: a round foot, widest a fifth of the way up, drawn out to a sharp tip
  const pts = []; for (let i = 0; i <= 10; i++) { const y = i / 10, w = r * 1.9 * Math.pow(y, 0.32) * Math.pow(1 - y, 1.35); pts.push(new THREE.Vector2(Math.max(0.0005, w), y)); }
  const g = new THREE.LatheGeometry(pts, 8); TONGUE.set(k, g); return g; }
function tongue(group, { at, h, r, ph, sway, lick, out, mid, core, hot, order, lean = [0, 0] }) {
  const m = new THREE.ShaderMaterial({ vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uPh: { value: ph }, uSway: { value: sway }, uLick: { value: lick }, uOut: { value: lin(out) }, uMid: { value: lin(mid) }, uCore: { value: lin(core) }, uOp: { value: 1 }, uHot: { value: hot } } });
  m.userData.noToon = true;
  const x = quiet(new THREE.Mesh(tongueGeo(r), m)); x.position.copy(at); x.scale.set(h, h, h); x.rotation.set(lean[1], 0, lean[0]); x.renderOrder = order; group.add(x); return m;
}

// ---------------------------------------------------------------- glow (also used by fire)
const GLOW_F = `uniform vec3 uC; uniform float uOp, uCore; varying vec2 vUv;
void main(){ float d = length(vUv - 0.5) * 2.0; float a = uOp * (pow(max(1.0 - d, 0.0), 2.2) + uCore * pow(max(1.0 - d * 2.5, 0.0), 2.0)); gl_FragColor = vec4(uC * a, 1.0); }`;
const UV_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
export function glow(root, o) {
  const { at, r = 1, color = [1, 0.7, 0.35], opacity = 0.6, core = 0.5, flicker = 0, seed = 3, f0 = 0 } = o;
  const group = new THREE.Group(); group.name = 'allout:glow'; root.add(group);
  const m = new THREE.ShaderMaterial({ vertexShader: UV_V, fragmentShader: GLOW_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uC: { value: lin(color) }, uOp: { value: opacity }, uCore: { value: core } } }); m.userData.noToon = true;
  const x = faceCam(quiet(new THREE.Mesh(new THREE.PlaneGeometry(2 * r, 2 * r), m))); x.position.copy(B(...at)); x.renderOrder = 6; group.add(x);
  const ph = rng(seed)() * 6.28;
  const update = f => { m.uniforms.uOp.value = opacity * (1 + flicker * (0.55 * Math.sin((f - f0) * 0.71 + ph) + 0.45 * Math.sin((f - f0) * 1.93 + 2 * ph))); };
  update(f0); return { group, update, mesh: x };
}

// ---------------------------------------------------------------- fire
// at: the flames' foot; size: the tallest tongue (m); n tongues; light: a point light's power (0: none); pool: a warm disc on
// the ground (radius m, 0: none); embers: how many sparks rise
export function fire(root, o) {
  const { at, size = 0.5, n = 7, seed = 5, f0 = 0, light = 3, lightRange = 6, pool = 1.4, embers = 14, glowR = 1.4, ground = null,
    out = [0.95, 0.28, 0.06], mid = [1.0, 0.56, 0.1], core = [1.0, 0.9, 0.55] } = o;
  const group = new THREE.Group(); group.name = 'allout:fire'; root.add(group);
  const r = rng(seed), mats = [], foot = B(...at);
  // the outer ring of tongues, then the tall middle one, then the hot inner ones drawn last
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + r() * 0.4, d = size * 0.16 * (0.6 + 0.6 * r()), hh = size * (0.45 + 0.35 * r());
    mats.push(tongue(group, { at: foot.clone().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d)), h: hh, r: 0.3, ph: r() * 9, sway: 0.12, lick: 0.22, out, mid, core, hot: 1.0, order: 7, lean: [-Math.cos(a) * 0.25, Math.sin(a) * 0.25] })); }
  mats.push(tongue(group, { at: foot.clone(), h: size, r: 0.36, ph: r() * 9, sway: 0.14, lick: 0.18, out, mid, core, hot: 1.15, order: 8 }));
  for (let i = 0; i < 3; i++) { const a = r() * 6.28, d = size * 0.06; mats.push(tongue(group, { at: foot.clone().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d)), h: size * (0.42 + 0.15 * r()), r: 0.26, ph: r() * 9, sway: 0.1, lick: 0.3, out: mid, mid: core, core: [1, 0.97, 0.85], hot: 1.4, order: 9 })); }
  const G = glow(group, { at: [at[0], at[1], at[2] + size * 0.35], r: glowR, color: [1, 0.55, 0.18], opacity: 0.55, core: 0.6, flicker: 0.12, seed: seed + 1, f0 });
  // the ground pool: an additive disc lying on the ground under the fire
  let poolM = null;
  if (pool > 0) { poolM = new THREE.ShaderMaterial({ vertexShader: UV_V, fragmentShader: GLOW_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uC: { value: lin([1, 0.5, 0.18]) }, uOp: { value: 0.45 }, uCore: { value: 0.2 } } }); poolM.userData.noToon = true;
    const d = quiet(new THREE.Mesh(new THREE.PlaneGeometry(2 * pool, 2 * pool), poolM)); d.rotation.x = -Math.PI / 2; d.position.copy(B(at[0], at[1], ground ?? at[2] - 0.02)); d.position.y += 0.012; d.renderOrder = 4; group.add(d); }
  // embers: sparks rising, each on its own loop
  const E = [], em = embers > 0 ? new THREE.PointsMaterial({ size: 0.035 * Math.max(1, size * 2), color: lin([1, 0.62, 0.2]), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }) : null;
  let pts = null, pos = null;
  if (em) { pos = new Float32Array(embers * 3); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pts = quiet(new THREE.Points(geo, em)); pts.renderOrder = 9; group.add(pts);
    for (let i = 0; i < embers; i++) E.push({ ph: r(), sp: 0.5 + r(), a: r() * 6.28, w: 0.1 + 0.3 * r() }); }
  let lamp = null; if (light > 0) { lamp = new THREE.PointLight(lin([1, 0.62, 0.28]), light, lightRange, 2); lamp.position.copy(B(at[0], at[1], at[2] + size * 0.6)); group.add(lamp); }
  const ph = r() * 6.28, v = new THREE.Vector3();
  function update(f) {
    const t = (f - f0) / 30; for (const m of mats) m.uniforms.uT.value = t;
    G.update(f); if (poolM) poolM.uniforms.uOp.value = 0.45 * (1 + 0.12 * Math.sin(f * 0.8 + ph));
    if (lamp) lamp.intensity = light * (1 + 0.14 * Math.sin(f * 0.77 + ph) + 0.08 * Math.sin(f * 2.1 + 2 * ph));
    if (pts) { for (let i = 0; i < E.length; i++) { const q = E[i], a = ((t * q.sp * 0.6 + q.ph) % 1 + 1) % 1, h = size * (0.3 + 2.2 * a);
        v.copy(B(at[0] + Math.cos(q.a + a * 3) * q.w * size * (0.4 + a), at[1] + Math.sin(q.a + a * 3) * q.w * size * 0.4, at[2] + h)); pos[3 * i] = v.x; pos[3 * i + 1] = v.y; pos[3 * i + 2] = v.z; }
      pts.geometry.attributes.position.needsUpdate = true; em.opacity = 0.9; }
  }
  update(f0); return { group, update };
}

// ---------------------------------------------------------------- the campfire
// at: its centre on the ground; size: the stone ring's radius (m); flame: the fire's height (m)
export function campfire(root, o) {
  const { at, size = 0.4, flame = 0.55, seed = 9, f0 = 0, light = 3, stones = 9, logs = 5, stone = [0.6, 0.57, 0.56] } = o;
  const group = new THREE.Group(); group.name = 'allout:campfire'; root.add(group);
  const r = rng(seed), sm = stoneMat(stone), bark = new THREE.MeshStandardMaterial({ color: 0xffffff, map: barkTex(), roughness: 0.9 });
  for (let i = 0; i < stones; i++) { const a = (i / stones) * Math.PI * 2 + r() * 0.25, s = size * (0.2 + 0.08 * r()), m = new THREE.Mesh(rockGeo(i + seed, { h: 0.5 }), sm);
    m.scale.set(s * 1.1, s * 0.75, s); m.position.copy(B(at[0] + Math.cos(a) * size, at[1] + Math.sin(a) * size, at[2] + s * 0.45)); m.rotation.set(r() * 0.4, -a + r(), r() * 0.4); m.castShadow = m.receiveShadow = true; group.add(m); }
  // the bed: charcoal and ash in the ring
  const bed = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.85, size * 0.95, 0.04, 14), new THREE.MeshStandardMaterial({ color: lin([0.14, 0.11, 0.11]), roughness: 1 }));
  bed.position.copy(B(at[0], at[1], at[2] + 0.02)); bed.receiveShadow = true; group.add(bed);
  for (let i = 0; i < 8; i++) { const c = new THREE.Mesh(rockGeo(20 + i, { h: 0.75 }), new THREE.MeshStandardMaterial({ color: lin(i % 3 ? [0.16, 0.12, 0.1] : [0.9, 0.36, 0.08]), roughness: 1 })), a = r() * 6.28, d = r() * size * 0.55;
    c.scale.setScalar(size * 0.07); c.position.copy(B(at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d, at[2] + 0.05)); group.add(c); }
  // split logs leaning in a teepee, their charred tops meeting over the bed
  const L = size * 1.7;
  for (let i = 0; i < logs; i++) { const a = (i / logs) * Math.PI * 2 + r() * 0.3, m = new THREE.Mesh(logGeo(L, size * 0.1, i + seed), bark), tilt = 0.95 + 0.12 * r();
    const foot = [at[0] + Math.cos(a) * size * 0.78, at[1] + Math.sin(a) * size * 0.78, at[2] + 0.03], top = [at[0] + Math.cos(a) * size * 0.08, at[1] + Math.sin(a) * size * 0.08, at[2] + L * Math.sin(tilt) * 0.62];
    const A = B(...foot), Bt = B(...top), d = Bt.clone().sub(A); m.position.copy(A).add(Bt).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.scale.y = A.distanceTo(Bt) / L;
    m.castShadow = m.receiveShadow = true; group.add(m); }
  const F = fire(group, { at: [at[0], at[1], at[2] + 0.04], size: flame, n: 5, seed: seed + 3, f0, light, ground: at[2], pool: size * 3.2, glowR: flame * 2.4 });
  return { group, update: F.update };
}

// ---------------------------------------------------------------- the sun and its rays
const RAYS_F = `uniform vec3 uC; uniform float uOp, uN, uSpin, uR0; varying vec2 vUv;
float hh(float x){ return fract(sin(x * 127.1) * 43758.5453); }
void main(){
  vec2 p = vUv - 0.5; float d = length(p) * 2.0, a = atan(p.y, p.x) + uSpin;
  float k = a / 6.2831853 * uN, i = floor(k), u = fract(k);
  float w = 0.18 + 0.28 * hh(i), len = 0.75 + 0.25 * hh(i + 7.0);                          // each ray its own width and reach
  float ray = smoothstep(w, w * 0.35, abs(u - 0.5)) * step(0.5, fract(i * 0.5));            // every other wedge lit
  float fall = smoothstep(uR0, uR0 + 0.06, d) * pow(1.0 - smoothstep(uR0, len, d), 1.4);
  gl_FragColor = vec4(uC * uOp * ray * fall, 1.0);
}`;
// at: the sun's centre (Blender, far away); r: the disc's radius (m at that distance); rays: their reach (m); n: wedges (half lit)
export function sunRays(root, o) {
  const { at, r = 4, rays = 26, n = 28, color = [1, 0.84, 0.55], opacity = 0.6, spin = 0.0012, disc = [1, 0.93, 0.7], halo = 2.6, haloOp = 0.55, f0 = 0, discOn = true } = o;
  const group = new THREE.Group(); group.name = 'allout:sunRays'; root.add(group);
  const m = new THREE.ShaderMaterial({ vertexShader: UV_V, fragmentShader: RAYS_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uC: { value: lin(color) }, uOp: { value: opacity }, uN: { value: n }, uSpin: { value: 0 }, uR0: { value: r / rays } } }); m.userData.noToon = true;
  const x = faceCam(quiet(new THREE.Mesh(new THREE.PlaneGeometry(2 * rays, 2 * rays), m))); x.position.copy(B(...at)); x.renderOrder = -5; group.add(x);
  const H = glow(group, { at, r: r * halo, color: [1, 0.72, 0.42], opacity: haloOp, core: 0.4, f0 });
  H.mesh.renderOrder = -4;
  if (discOn) { const dm = new THREE.MeshBasicMaterial({ color: lin(disc), toneMapped: false, fog: false }); dm.userData.noToon = true;
    const dd = faceCam(quiet(new THREE.Mesh(new THREE.CircleGeometry(r, 48), dm))); dd.position.copy(B(...at)); dd.renderOrder = -3; group.add(dd); }
  const update = f => { m.uniforms.uSpin.value = (f - f0) * spin; };
  update(f0); return { group, update };
}
