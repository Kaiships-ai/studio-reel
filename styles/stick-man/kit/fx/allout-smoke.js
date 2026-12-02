// Sculpted smoke, dust, debris and a rock slide (p1q lane A3, 02/12; rick SH200 "the palace is a pile of rubble", SH230 "a nudge
// sends a rock slide down a mountain far away"). Opt-in: nothing here runs unless a film calls it.
// Rick's smoke is not a blur: it is a stack of cauliflower puffs, each lit like a painted ball (a warm lit top, a violet
// shade, a bright rim where the sun is behind it), with soft edges and no ink. So each puff here is a sculpt (allout-sculpt.js
// puffGeo: a core and lobes, smooth-unioned) drawn by a painted toon shader: a three-step ramp broken by brush noise, a
// rim, a soft silhouette, the act's fog. Debris and rubble are sculpted rocks with a painted stone map, in the kit's toon and
// ink (createStage toonifies a plain MeshStandardMaterial and inks it, as every set piece).
//   smokeColumn(root, o) -> { group, update(f) }   a column fed from its foot: puffs rise, slow, grow and drift with the wind
//   dustSkirt(root, o)   -> { group, update(f) }   a low ring of dust rolling out over the ground from a point
//   debris(root, o)      -> { group, update(f) }   rock chunks thrown up and out on ballistic arcs, tumbling, resting on the ground
//   rubble(root, o)      -> group                  a static heap of sculpted rocks
//   rockSlide(root, o)   -> { group, update(f) }   a dust cloud and rocks running down a path (a mountain flank) from f0
// Positions are Blender metres (x right, y into the scene, z up), as kit/sets; light: the direction toward the light, Blender.
// Motion is a function of the frame (a re-render is the same picture); every random number comes from engine/rng.js.
import * as THREE from 'three';
import { B } from '#engine/look.js';
import { rng } from '#engine/rng.js';
import { puffGeo, rockGeo, stoneTex } from './allout-sculpt.js';

const lin = c => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
const dirB = d => B(...d).normalize();
const quiet = o => { Object.assign(o.userData, { noInk: true, noPrepass: true }); o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; return o; };
const clamp01 = x => Math.max(0, Math.min(1, x));
const fract = x => x - Math.floor(x);

const PUFF_V = `#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
varying vec3 vN; varying vec3 vV; varying vec3 vO;
void main(){
  vO = position; vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;   // three's own path: the depth shell's depth exactly
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const PUFF_F = `#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
uniform vec3 uLit, uMid, uShade, uRim, uL; uniform float uOp, uSoft, uRimK, uBack, uSeed, uBrush;
varying vec3 vN; varying vec3 vV; varying vec3 vO;
float hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vN), V = normalize(vV);
  float br = vn(vO * 2.6 + uSeed) * 0.62 + vn(vO * 6.5 + uSeed * 1.7) * 0.38;      // brush: the light's edge wanders like a painted one
  float ndl = dot(N, uL) + (br - 0.5) * uBrush;
  vec3 c = mix(uShade, uMid, smoothstep(-0.38, -0.12, ndl));
  c = mix(c, uLit, smoothstep(0.22, 0.42, ndl));
  float fr = 1.0 - max(dot(N, V), 0.0), back = max(dot(-V, uL), 0.0);
  c += uRim * pow(fr, 2.2) * (uRimK + uBack * back);
  float a = uOp * smoothstep(0.0, uSoft, dot(N, V));
  if (any(isnan(c)) || isnan(a) || any(isinf(c))) discard;   // a NaN here (a degenerate normal on some GPUs: the Mac Pro) spreads through post FX into a black block
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
// one puff's material: its own opacity (so each fades on its own), the palette and light shared by value
export function puffMaterial({ lit = [0.98, 0.86, 0.7], mid = [0.86, 0.66, 0.56], shade = [0.56, 0.44, 0.56], rim = [1, 0.8, 0.55], light = [-0.6, -0.3, 0.75],
  opacity = 1, soft = 0.38, rimK = 0.25, back = 0.9, seed = 0, brush = 0.36 } = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: PUFF_V, fragmentShader: PUFF_F, transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uLit: { value: lin(lit) }, uMid: { value: lin(mid) }, uShade: { value: lin(shade) }, uRim: { value: lin(rim) },
      uL: { value: dirB(light) }, uOp: { value: opacity }, uSoft: { value: soft }, uRimK: { value: rimK }, uBack: { value: back }, uSeed: { value: seed }, uBrush: { value: brush } }]) });
  m.userData.noToon = true; return m;
}
const DEPTH = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true });   // a puff's own depth first, so its far lobes never paint over its near ones
// a puff: a depth-only shell drawn just before its colour (same place: three sorts them together, the shell first by id)
function puff(group, geo, mat) {
  // the depth shell also stands in the ink prepass as a plain occluder (id 0: never inked itself), so a rock or a wall behind
  // the puff loses its ink line where the puff covers it (without it the line drew over the smoke: a hollow outlined rock)
  const d = quiet(new THREE.Mesh(geo, DEPTH)), m = quiet(new THREE.Mesh(geo, mat)); d.userData.noPrepass = false; d.userData.inkable = false; group.add(d); group.add(m);
  return { set(p, s, q, op) { for (const x of [d, m]) { x.position.copy(p); x.scale.set(s[0], s[1], s[2]); x.quaternion.copy(q); x.visible = op > 0.004; } mat.uniforms.uOp.value = op; } };
}
const geos = (seed, n, o) => Array.from({ length: n }, (_, i) => puffGeo(seed * 13 + i, o));
const Q = new THREE.Quaternion(), E = new THREE.Euler();

// ---------------------------------------------------------------- the column
// at: its foot; height (m) it climbs to; r0/r1: puff radius at the foot / the top; n puffs; life: frames a puff takes from
// the foot to the top; wind: [x, y] m of drift per m climbed; swirl: m of sideways roll; dark: share of puffs in the dark
// palette (rick: violet-grey smoke beside the cream dust), darkSide: which side (+x) they lean; f0: the frame the shot looks
// at first, the column is full by then (it has been rising for `life` frames)
export function smokeColumn(root, o) {
  const { at, height = 60, r0 = 4, r1 = 12, n = 46, life = 240, wind = [0.12, 0], swirl = 3, dark = 0.3, darkSide = 1, f0 = 0, seed = 7, light, opacity = 1,
    palette = {}, darkPalette = {}, lobes = 7, h = 0.17 } = o;
  const group = new THREE.Group(); group.name = 'allout:smokeColumn'; root.add(group);
  const r = rng(seed), G = geos(seed, 6, { lobes, h }), list = [];
  for (let i = 0; i < n; i++) {
    const isDark = r() < dark, pal = isDark ? { lit: [0.72, 0.62, 0.68], mid: [0.52, 0.44, 0.54], shade: [0.34, 0.28, 0.38], rim: [0.9, 0.62, 0.48], ...darkPalette } : palette;
    const mat = puffMaterial({ light, seed: r() * 50, ...pal });
    list.push({ p: puff(group, G[i % G.length], mat), ph: i / n, a: r() * Math.PI * 2, rr: r(), side: isDark ? darkSide * (0.5 + 0.6 * r()) : (r() - 0.5) * 0.8,
      sp: 0.85 + 0.3 * r(), rot: [r() * 6.3, r() * 6.3, r() * 6.3], spin: (r() - 0.5) * 0.004, sq: 0.82 + 0.25 * r() });
  }
  const p = new THREE.Vector3();
  function update(f) {
    for (const q of list) {
      const a = fract((f - f0) / life * q.sp + q.ph), z = height * Math.pow(a, 0.72), s = r0 + (r1 - r0) * Math.pow(a, 0.85);
      const ang = q.a + a * 2.2, x = at[0] + wind[0] * z + Math.cos(ang) * swirl * (0.3 + 0.7 * q.rr) * (0.4 + a) + q.side * s * 0.9, y = at[1] + wind[1] * z + Math.sin(ang) * swirl * 0.35;
      p.copy(B(x, y, at[2] + z + s * 0.4));
      E.set(q.rot[0], q.rot[1] + f * q.spin, q.rot[2]); Q.setFromEuler(E);
      const op = opacity * clamp01(a / 0.06) * clamp01((1 - a) / 0.18);
      q.p.set(p, [s, s * q.sq, s], Q, op);
    }
  }
  update(f0); return { group, update };
}

// ---------------------------------------------------------------- dust rolling out over the ground
// at: the centre on the ground; R: how far it rolls (m); r0/r1: puff radius small / grown; n puffs; life (frames); f0
export function dustSkirt(root, o) {
  const { at, R = 30, r0 = 2, r1 = 7, n = 30, life = 150, f0 = 0, seed = 11, light, opacity = 0.9, palette = {}, flat = 0.55, rise = 4 } = o;
  const group = new THREE.Group(); group.name = 'allout:dustSkirt'; root.add(group);
  const r = rng(seed), G = geos(seed + 40, 5, { lobes: 6 }), list = [];
  for (let i = 0; i < n; i++) list.push({ p: puff(group, G[i % G.length], puffMaterial({ light, seed: r() * 50, lit: [0.96, 0.86, 0.72], mid: [0.84, 0.7, 0.6], shade: [0.6, 0.5, 0.56], soft: 0.5, ...palette })),
    ph: i / n, a: (i / n) * Math.PI * 2 + r() * 0.5, k: 0.6 + 0.5 * r(), rot: r() * 6.3, sq: 0.8 + 0.3 * r() });
  const p = new THREE.Vector3();
  function update(f) {
    for (const q of list) {
      const a = fract((f - f0) / life + q.ph), d = R * q.k * (1 - (1 - a) ** 2), s = r0 + (r1 - r0) * Math.sqrt(a);
      p.copy(B(at[0] + Math.cos(q.a) * d, at[1] + Math.sin(q.a) * d * 0.6, at[2] + s * flat * 0.6 + rise * a));
      E.set(0, q.rot + a * 0.5, 0); Q.setFromEuler(E);
      q.p.set(p, [s, s * flat * q.sq, s], Q, opacity * clamp01(a / 0.08) * clamp01((1 - a) / 0.35));
    }
  }
  update(f0); return { group, update };
}

// ---------------------------------------------------------------- rocks
const STONE = new Map();
// a painted stone material in the kit's toon and ink (createStage toonifies a plain standard material; ink by default)
export function stoneMat(base = [0.62, 0.58, 0.56]) { const k = base.join(); if (STONE.has(k)) return STONE.get(k);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: stoneTex(base), roughness: 0.92 }); STONE.set(k, m); return m; }
function rock(group, seed, size, mat) { const m = new THREE.Mesh(rockGeo(seed % 9), mat); m.scale.setScalar(size); m.castShadow = true; m.receiveShadow = true; group.add(m); return m; }

// chunks thrown up from at over [f0, f0 + span]: each its own launch frame, speed up and out, gravity g (m/s^2); a chunk on
// the ground rests where it landed. size: [min, max] m; spread: how far out (m/s); up: [min, max] m/s
export function debris(root, o) {
  const { at, n = 40, f0 = 0, span = 40, size = [0.5, 1.6], spread = 9, up = [10, 22], g = 18, fps = 30, seed = 23, colors = [[0.62, 0.58, 0.56], [0.5, 0.46, 0.48], [0.74, 0.66, 0.58]], ground = 0, loop = 0 } = o;
  const group = new THREE.Group(); group.name = 'allout:debris'; root.add(group);
  const r = rng(seed), list = [];
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, sp = spread * (0.3 + 0.7 * r()), s = size[0] + (size[1] - size[0]) * r() ** 2;
    list.push({ m: rock(group, i, s, stoneMat(colors[i % colors.length])), t0: f0 + r() * span, v: [Math.cos(a) * sp, Math.sin(a) * sp * 0.5, up[0] + (up[1] - up[0]) * r()],
      x0: [at[0] + (r() - 0.5) * 6, at[1] + (r() - 0.5) * 3, at[2] + r() * 3], s, spin: [(r() - 0.5) * 9, (r() - 0.5) * 9, (r() - 0.5) * 9], rot: [r() * 6, r() * 6, r() * 6] }); }
  function update(f) {
    for (const q of list) {
      let t = (f - q.t0) / fps; if (loop) t = ((t % loop) + loop) % loop;
      if (t < 0) { q.m.visible = false; continue; } q.m.visible = true;
      const tl = (q.v[2] + Math.sqrt(q.v[2] ** 2 + 2 * g * Math.max(0, q.x0[2] - ground))) / g, tt = Math.min(t, tl), z = Math.max(ground + q.s * 0.3, q.x0[2] + q.v[2] * tt - 0.5 * g * tt * tt);
      q.m.position.copy(B(q.x0[0] + q.v[0] * tt, q.x0[1] + q.v[1] * tt, z));
      q.m.rotation.set(q.rot[0] + q.spin[0] * tt, q.rot[1] + q.spin[1] * tt, q.rot[2] + q.spin[2] * tt);
    }
  }
  update(f0); return { group, update };
}
// a heap: n rocks in a mound (radius R m, height H m), biggest at the foot, a few slabs leaning
export function rubble(root, o) {
  const { at, n = 70, R = 14, H = 6, size = [0.8, 3.2], seed = 31, colors = [[0.86, 0.8, 0.72], [0.7, 0.64, 0.6], [0.6, 0.56, 0.56]] } = o;
  const group = new THREE.Group(); group.name = 'allout:rubble'; root.add(group); const r = rng(seed);
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = R * Math.sqrt(r()), s = size[0] + (size[1] - size[0]) * r() * (1 - 0.5 * d / R), z = H * (1 - (d / R) ** 2) * (0.6 + 0.4 * r());
    const m = rock(group, i + 3, s, stoneMat(colors[i % colors.length])); m.position.copy(B(at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d * 0.6, at[2] + z)); m.rotation.set(r() * 6, r() * 6, r() * 6); }
  return group;
}

// ---------------------------------------------------------------- a rock slide down a flank
// path: Blender points from the top down; f0 the frame it starts, dur frames the front takes to run the path; a puff is born
// where the front passes and keeps rolling down and out, growing, fading; rocks bounce along just ahead of the cloud
export function rockSlide(root, o) {
  const { path, f0 = 0, dur = 90, n = 34, r0 = 1.5, r1 = 7, life = 120, roll = 10, rocks = 16, rockSize = [0.6, 2.2], seed = 41, light, opacity = 1, palette = {} } = o;
  const group = new THREE.Group(); group.name = 'allout:rockSlide'; root.add(group);
  const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p))), r = rng(seed), G = geos(seed + 70, 5, { lobes: 6 }), puffs = [], stones = [];
  const pal = { lit: [0.86, 0.74, 0.6], mid: [0.7, 0.58, 0.5], shade: [0.46, 0.38, 0.42], rim: [1, 0.78, 0.5], soft: 0.45, ...palette };
  for (let i = 0; i < n; i++) puffs.push({ p: puff(group, G[i % G.length], puffMaterial({ light, seed: r() * 50, ...pal })), s: (i + r() * 0.8) / n, k: 0.7 + 0.6 * r(), side: (r() - 0.5) * 2, rot: r() * 6.3, sq: 0.75 + 0.3 * r() });
  for (let i = 0; i < rocks; i++) stones.push({ m: rock(group, i + 50, rockSize[0] + (rockSize[1] - rockSize[0]) * r(), stoneMat([0.5, 0.44, 0.42])), lead: 0.02 + 0.08 * r(), side: (r() - 0.5) * 6, hop: 1 + 2 * r(), ph: r() * 6, spin: (r() - 0.5) * 0.4 });
  const tan = new THREE.Vector3(), pt = new THREE.Vector3(), p = new THREE.Vector3();
  function update(f) {
    const front = clamp01((f - f0) / dur);
    for (const q of puffs) {
      const born = f0 + q.s * dur, a = (f - born) / life;
      if (a < 0 || front <= 0) { q.p.set(p, [1e-3, 1e-3, 1e-3], Q, 0); continue; }
      const s = Math.min(1, q.s + roll * Math.min(a, 1) / 100); curve.getPointAt(s, pt); curve.getTangentAt(s, tan);
      const sz = (r0 + (r1 - r0) * Math.sqrt(Math.min(a, 1))) * q.k;
      p.copy(B(pt.x + q.side * sz * 0.8, pt.y - 2 - a * 3, pt.z + sz * 0.5 + a * 3));
      E.set(0, q.rot + a, 0.3 * q.side); Q.setFromEuler(E);
      q.p.set(p, [sz, sz * q.sq, sz], Q, opacity * clamp01(a / 0.1) * clamp01((1.6 - a) / 0.9));
    }
    for (const q of stones) {
      const s = front + q.lead; if (front <= 0 || s > 1.05) { q.m.visible = false; continue; } q.m.visible = true; curve.getPointAt(Math.min(1, s), pt);
      const hop = Math.abs(Math.sin((f - f0) * 0.22 + q.ph)) * q.hop;
      q.m.position.copy(B(pt.x + q.side, pt.y - 2.5, pt.z + hop + 0.5)); q.m.rotation.set((f - f0) * q.spin, (f - f0) * q.spin * 0.7, q.ph);
    }
  }
  update(f0); return { group, update };
}
