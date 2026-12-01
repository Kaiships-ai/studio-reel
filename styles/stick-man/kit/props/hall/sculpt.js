// The sculpted hall props (p1q all-out lane A2): each one a signed-distance sculpt (three axes, y up, front +z) meshed
// inside its budget and painted by the bake (lib.js bakeSphere): its colour, its crevices inked, a soft painted top light,
// an object-space normal map. Geometry and bakes are cached per page (a prop built twice costs one build).
//   frog      rick's cast toad under each dragon head: a squat body, folded haunches, front legs on splayed toes, a big head
//             with its mouth open to the sky (it catches the ball), bulging eyes (their own meshes: a night film lights them)
//   roast     a glazed roast bird on a gold platter, drumsticks up, a sprig
//   statue    a seated stone lion on a plinth (the balcony's guardian)
//   rubble    a heap of broken stone blocks and a fallen drum (a debris pile)
import * as THREE from 'three';
import { v3, ell, sph, rcone, rbox, torusY, smin, smax, rotY, rotX, netsBudget, sculptBudget, castPainted, sphereUV, bakeSphere, paintVerts, mesh, metal, painted, flat, mix, smooth, clamp01, lathe, once } from './lib.js';

// smooth value noise (seeded by its constants), 0..1
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t, h = (a, b, c) => hash(ix + a, iy + b, iz + c);
  return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const GEO = new Map();
const cached = (k, f) => GEO.has(k) ? GEO.get(k) : GEO.set(k, f()).get(k);

// ---------------------------------------------------------------- the frog (0.45 m, small budget: 800 triangles in all)
// rick's cast toad, the seismoscope's catcher: it squats low on folded haunches, front legs braced straight down to
// splayed hands, its broad head thrown back so the round mouth gapes at the sky (the ball drops into it), eyes bulging on top,
// a warty back; one closed sculpt (a fine net brought down to the budget), its eyes their own meshes (a night film lights them)
const MOUTH = [0, 0.33, 0.085], MOUTH_TILT = 0.62;   // the lip ring's centre and its lean toward the front (about x)
const wart = p => (noise(p.x * 34, p.y * 34, p.z * 34) - 0.5) * 0.007;
export function frogField(p) {
  const P = { x: Math.abs(p.x), y: p.y, z: p.z };
  let d = ell(p, [0, 0.13, -0.035], [0.135, 0.125, 0.125]);                                  // the squat body
  d = smin(d, ell(p, [0, 0.1, 0.035], [0.11, 0.09, 0.085]), 0.05);                           // the chest
  const h = rotX(p, [0, 0.27, 0.03], -MOUTH_TILT * 0.7);                                       // the head, thrown back
  d = smin(d, ell(h, [0, 0.27, 0.035], [0.17, 0.09, 0.135]), 0.05);
  d = smin(d, sph(P, [0.105, 0.33, 0.0], 0.05), 0.035);                                       // eye sockets, high on the head
  const m = rotX(p, MOUTH, MOUTH_TILT);
  d = smin(d, torusY(m, MOUTH, 0.078, 0.026), 0.02);                                          // the thick round lip
  d = smax(d, -ell(m, [MOUTH[0], MOUTH[1] + 0.02, MOUTH[2]], [0.07, 0.075, 0.07]), 0.008);    // the gape, shallow: the head stays closed behind it
  let l = ell(P, [0.125, 0.085, -0.06], [0.07, 0.085, 0.11]);                                 // haunches, folded
  l = smin(l, ell(P, [0.17, 0.018, 0.04], [0.06, 0.018, 0.085]), 0.03);                       // the back feet, forward
  for (const a of [-0.45, 0, 0.45]) l = smin(l, rcone(P, [0.19, 0.016, 0.09], [0.19 + 0.08 * Math.sin(a), 0.012, 0.09 + 0.08 * Math.cos(a)], 0.016, 0.012), 0.012);   // three webbed toes
  d = smin(d, l, 0.03);
  let f = rcone(P, [0.08, 0.17, 0.07], [0.098, 0.03, 0.12], 0.034, 0.026);                   // front legs braced straight down
  for (const a of [-0.6, 0, 0.6]) f = smin(f, rcone(P, [0.098, 0.016, 0.125], [0.098 + 0.05 * Math.sin(a), 0.01, 0.125 + 0.05 * Math.cos(a)], 0.014, 0.01), 0.012);   // splayed fingers
  d = smin(d, f, 0.016);
  return d + wart(p) * smooth(0.05, 0.2, p.y) * smooth(0.02, -0.08, p.z);                     // warts on the back only
}
const FROG = { lo: [-0.3, -0.02, -0.21], hi: [0.3, 0.44, 0.26], eye: [0.108, 0.365, 0.012] };
// rick's smooth pale grey (sampled from his SH010 frame): lighter on the high points, a cooler grey in the folds, a dark throat
function frogPaint(p, n, ao) {
  const nz = noise(p.x * 18, p.y * 18, p.z * 18);
  let c = [0.62, 0.62, 0.65].map(v => v * (0.94 + 0.1 * nz));
  c = mix3(c, [0.46, 0.46, 0.52], clamp01(1.2 - ao * 1.2) * 0.75);                              // cooler grey in the folds
  c = mix3(c, [0.76, 0.76, 0.78], smooth(0.75, 1, ao) * smooth(0.2, 0.9, n.y) * 0.4);           // lighter on top
  const m = rotX(p, MOUTH, MOUTH_TILT), r = Math.hypot(m.x - MOUTH[0], m.z - MOUTH[2]);
  if (r < 0.066 && m.y > MOUTH[1] - 0.07 && m.y < MOUTH[1] + 0.025) c = [0.13, 0.06, 0.05];    // inside the gape
  return c;
}
export function frog(g) {
  const G = cached('frog', () => ({ geo: paintVerts(sculptBudget(frogField, FROG.lo, FROG.hi, 620, 0.009), frogField, frogPaint, { inkAt: 0.45, step: 0.01, light: 0.16 }), eye: new THREE.SphereGeometry(0.034, 7, 4), throat: new THREE.CircleGeometry(0.056, 9) }));
  const eye = metal('frog:eye', [0.66, 0.66, 0.69], { rough: 0.4, metalness: 0.2, env: 0.6 });   // grey like the body by day (a night film lights them gold)
  const pupil = flat('frog:pupil', [0.2, 0.11, 0.09], { rough: 0.3 });
  g.add(mesh(G.geo, castPainted('frog:skin', { metalness: 0.15, rough: 0.55, env: 0.5 }), [0, 0, 0], { name: 'frog:body' }));
  // the dark throat inside the gape (a vertex-painted floor that thin would lose its colour to the budget)
  const ax = rotX({ x: 0, y: MOUTH[1] + 1, z: MOUTH[2] }, MOUTH, -MOUTH_TILT), at = rotX({ x: 0, y: MOUTH[1] - 0.004, z: MOUTH[2] }, MOUTH, -MOUTH_TILT);
  const tm = flat('frog:throat', [0.14, 0.07, 0.05], { rough: 0.9 }); tm.side = THREE.DoubleSide;
  const throat = mesh(G.throat, tm, [at.x, at.y, at.z], { name: 'frog:throat', shadow: false });
  throat.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(ax.x - MOUTH[0], ax.y - MOUTH[1], ax.z - MOUTH[2]).normalize()); g.add(throat);
  for (const sx of [-1, 1]) {
    g.add(mesh(G.eye, eye, [sx * FROG.eye[0], FROG.eye[1], FROG.eye[2]], { name: 'frog:eye' }));
    g.add(mesh(G.eye, pupil, [sx * (FROG.eye[0] + 0.008), FROG.eye[1] + 0.006, FROG.eye[2] + 0.026], { s: [0.28, 0.55, 0.28], name: 'frog:pupil' }));
  }
}

// ---------------------------------------------------------------- the roast bird on its platter (0.2 m; small budget)
function roastField(p) {
  const P = { x: Math.abs(p.x), y: p.y, z: p.z };
  let d = ell(p, [0, 0.1, 0], [0.11, 0.075, 0.14]);                                          // the body
  d = smin(d, ell(p, [0, 0.13, 0.02], [0.09, 0.05, 0.11]), 0.04);                            // the breast
  d = smin(d, rcone(P, [0.07, 0.09, -0.06], [0.1, 0.13, -0.16], 0.04, 0.022), 0.03);        // drumsticks, up and back
  d = smin(d, sph(P, [0.1, 0.135, -0.17], 0.022), 0.01);
  d = smin(d, ell(P, [0.1, 0.09, 0.05], [0.035, 0.03, 0.06]), 0.03);                         // wings tucked
  d = smax(d, -(p.y - 0.035), 0.01);                                                          // sits flat on the platter
  return d + 0.002 * (noise(p.x * 60, p.y * 60, p.z * 60) - 0.5);
}
function roastPaint(p, n) {
  const t = noise(p.x * 30, p.y * 30, p.z * 30), crisp = smooth(0.4, 0.95, n.y);
  let c = [0.62, 0.32, 0.12].map((v, i) => v * (0.86 + 0.3 * t) + [0.18, 0.12, 0.02][i] * crisp);            // glazed brown, golden on top
  if (Math.abs(p.x) > 0.085 && p.z < -0.15 && p.y > 0.11) c = [0.9, 0.86, 0.76];                               // bone ends
  return c;
}
export function roast(g) {
  const G = cached('roast', () => {
    const c = v3(0, 0.1, -0.02), geo = sphereUV(netsBudget(roastField, [-0.16, 0.02, -0.22], [0.16, 0.2, 0.17], 440, 0.012), c, v3(1, 0, 0));
    return { geo, bake: bakeSphere(roastField, c, 0.3, roastPaint, { w: 256, h: 128, inkAt: 0.45, light: 0.3, seed: 9 }) };
  });
  const plate = metal('gold:plain', [0.82, 0.62, 0.24], { rough: 0.3 });
  g.add(mesh(lathe([[0.001, 0], [0.13, 0], [0.2, 0.012], [0.235, 0.03], [0.225, 0.034], [0.19, 0.02], [0.001, 0.02]], 18), plate, [0, 0, 0], { name: 'roast:platter' }));
  g.add(mesh(G.geo, painted('roast', () => G.bake, { rough: 0.45, objNormal: true }), [0, -0.012, 0], { name: 'roast:bird' }));
  const leaf = flat('roast:herb', [0.3, 0.52, 0.2]);
  for (const [x, z, a] of [[0.1, 0.2, 0.3], [-0.07, 0.21, -0.4], [0.17, 0.13, 2.8]]) g.add(mesh(new THREE.SphereGeometry(0.03, 6, 4), leaf, [x, 0.03, z], { s: [1.4, 0.4, 0.7], rot: [0, a, 0] }));
}

// ---------------------------------------------------------------- the seated stone lion on its plinth (2.1 m; 3000)
function lionField(p) {
  const P = { x: Math.abs(p.x), y: p.y, z: p.z };
  let d = rbox(p, [0, 0.45, 0], [0.42, 0.45, 0.62], 0.03);                                     // plinth
  d = Math.min(d, rbox(p, [0, 0.93, 0], [0.47, 0.05, 0.67], 0.02));                           // its cap
  let l = ell(p, [0, 1.38, -0.12], [0.26, 0.36, 0.3]);                                         // haunch and body, upright
  l = smin(l, ell(p, [0, 1.62, 0.02], [0.22, 0.3, 0.24]), 0.12);                               // chest
  l = smin(l, ell(P, [0.2, 1.18, -0.16], [0.13, 0.17, 0.27]), 0.08);                           // hind legs folded
  l = smin(l, rcone(P, [0.12, 1.55, 0.18], [0.12, 1.01, 0.3], 0.07, 0.06), 0.06);              // forelegs straight down
  l = smin(l, ell(P, [0.12, 1.02, 0.36], [0.075, 0.04, 0.1]), 0.04);                          // paws
  l = smin(l, ell(p, [0, 2.0, 0.12], [0.24, 0.24, 0.22]), 0.1);                                // the mane
  for (let k = 0; k < 9; k++) { const a = (k / 8 - 0.5) * 2.6; l = smin(l, sph(p, [Math.sin(a) * 0.25, 2.0 + Math.cos(a) * 0.22, 0.06], 0.075), 0.05); }   // mane curls
  l = smin(l, ell(p, [0, 1.96, 0.3], [0.13, 0.12, 0.12]), 0.07);                              // the face
  l = smin(l, ell(p, [0, 1.9, 0.4], [0.08, 0.06, 0.07]), 0.04);                               // the muzzle
  l = smax(l, -ell(p, [0, 1.84, 0.44], [0.06, 0.018, 0.04]), 0.01);                           // the mouth line
  for (const sx of [-1, 1]) l = smax(l, -sph(p, [sx * 0.065, 2.0, 0.405], 0.024), 0.012);     // eye sockets
  l = smin(l, rcone(P, [0.0, 1.06, -0.4], [0.28, 1.02, -0.2], 0.035, 0.03), 0.03);            // the tail round the plinth
  return Math.min(d, l);
}
function stonePaint(p) {
  const t = noise(p.x * 6, p.y * 6, p.z * 6), f = noise(p.x * 25, p.y * 25, p.z * 25);
  let c = [0.86, 0.84, 0.8].map(v => v * (0.88 + 0.14 * t + 0.06 * f));
  if (p.y < 0.98) c = c.map(v => v * 0.92);                                                    // the plinth a shade darker
  return c;
}
export function statue(g) {
  const G = cached('statue', () => {
    const c = v3(0, 1.2, 0), geo = sphereUV(netsBudget(lionField, [-0.55, -0.02, -0.75], [0.55, 2.3, 0.75], 2900, 0.04), c, v3(0, 1, 0));
    return { geo, bake: bakeSphere(lionField, c, 1.6, stonePaint, { w: 512, h: 512, axis: v3(0, 1, 0), inkAt: 0.5, seed: 13 }) };
  });
  g.add(mesh(G.geo, painted('statue', () => G.bake, { rough: 0.9, objNormal: true }), [0, 0, 0], { name: 'statue:lion' }));
}

// ---------------------------------------------------------------- a pile of broken stone (debris), 1.2 x 3 m; 3000
const RUB = (() => { const out = [], R = (i, k) => hash(i * 3.1, k * 7.7, 1.3);
  for (let i = 0; i < 22; i++) { const a = R(i, 1) * Math.PI * 2, rr = Math.sqrt(R(i, 2)) * 1.25, s = 0.16 + 0.22 * R(i, 3), y = Math.max(0, 0.9 - rr * 0.65) * R(i, 4) + s * 0.6;
    out.push({ c: [Math.cos(a) * rr, y, Math.sin(a) * rr * 0.6], h: [s * (1 + R(i, 5)), s * 0.7, s * (0.8 + 0.6 * R(i, 6))], a: R(i, 7) * 3, t: R(i, 8) * 0.6 }); }
  return out; })();
export function rubbleField(p) {
  let d = ell(p, [0, -0.05, 0.26], [1.3, 0.6, 0.74]);                                              // the heap's earth
  for (const b of RUB) d = smin(d, rbox(rotX(rotY(p, b.c, b.a), b.c, b.t), b.c, b.h, 0.03), 0.02);
  d = smin(d, rcone(p, [-0.6, 0.32, 0.35], [0.4, 0.62, 0.55], 0.2), 0.03);                     // a fallen column drum
  d = smax(d, -(p.y + 0.0), 0.02);
  return d + 0.006 * (noise(p.x * 14, p.y * 14, p.z * 14) - 0.5);
}
function rubblePaint(p) {
  const t = noise(p.x * 3, p.y * 3, p.z * 3), f = noise(p.x * 20, p.y * 20, p.z * 20);
  let c = [0.82, 0.76, 0.68].map(v => v * (0.84 + 0.2 * t + 0.08 * f));
  if (p.y < 0.12) c = mix3(c, [0.56, 0.5, 0.4], 0.6);                                          // dust and earth at the foot
  return c;
}
export function rubble(g, { tris = 2900 } = {}) {
  const G = cached(`rubble:${tris}`, () => {
    const c = v3(0, 0.25, 0), geo = sphereUV(sculptBudget(rubbleField, [-1.5, -0.04, -1.0], [1.5, 1.25, 1.0], tris, 0.045), c, v3(0, 1, 0));
    return { geo, bake: cached('rubble:bake', () => bakeSphere(rubbleField, c, 1.8, rubblePaint, { w: 512, h: 256, axis: v3(0, 1, 0), inkAt: 0.55, seed: 17 })) };
  });
  g.add(mesh(G.geo, painted('rubble', () => G.bake, { rough: 0.95, objNormal: true }), [0, 0, 0], { name: 'rubble:heap' }));
}
export { once };
