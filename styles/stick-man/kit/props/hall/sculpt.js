// The sculpted hall props (p1q all-out lane A2): each one a signed-distance sculpt (three axes, y up, front +z) meshed
// inside its budget and painted by the bake (lib.js bakeSphere): its colour, its crevices inked, a soft painted top light,
// an object-space normal map. Geometry and bakes are cached per page (a prop built twice costs one build).
//   frog      rick's cast toad under each dragon head: a squat body, folded haunches, front legs on splayed toes, a big head
//             with its mouth open to the sky (it catches the ball), bulging eyes (their own meshes: a night film lights them)
//   roast     a glazed roast bird on a gold platter, drumsticks up, a sprig
//   statue    a seated stone lion on a plinth (the balcony's guardian)
//   rubble    a heap of broken stone blocks and a fallen drum (a debris pile)
import * as THREE from 'three';
import { v3, ell, sph, rcone, rbox, torusY, smin, smax, rotY, rotX, netsBudget, sphereUV, bakeSphere, paintVerts, vertexPainted, mesh, metal, painted, flat, mix, smooth, clamp01, lathe, once } from './lib.js';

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
// rick's toad sits up like a dog: a pear body, front legs straight down to splayed hands, big haunches with webbed feet
// splayed out, a wide head thrown back with its round mouth gaping up and forward (it catches the ball), eyes on top
const MOUTH = [0, 0.37, 0.085], MOUTH_TILT = -0.4;   // the mouth's centre and its lean forward (about x)
export function frogField(p) {
  const P = { x: Math.abs(p.x), y: p.y, z: p.z };
  let d = ell(p, [0, 0.15, -0.04], [0.125, 0.14, 0.12]);                                    // body, upright
  d = smin(d, ell(p, [0, 0.12, 0.02], [0.105, 0.1, 0.09]), 0.04);                           // belly
  d = smin(d, ell(p, [0, 0.305, 0.05], [0.175, 0.095, 0.14]), 0.045);                       // the wide flat head
  d = smin(d, ell(p, [0, 0.265, 0.095], [0.13, 0.06, 0.095]), 0.04);                        // throat and jaw
  d = smin(d, sph(P, [0.118, 0.365, 0.02], 0.046), 0.03);                                     // eye bumps on top
  const m = rotX(p, MOUTH, MOUTH_TILT);
  d = smax(d, -ell(m, [MOUTH[0], MOUTH[1] + 0.02, MOUTH[2]], [0.085, 0.07, 0.075]), 0.012); // the round mouth, gaping
  d = smin(d, torusY(m, MOUTH, 0.088, 0.02), 0.016);                                         // its thick lip
  let l = ell(P, [0.13, 0.08, -0.05], [0.07, 0.08, 0.11]);                                    // haunches
  l = smin(l, ell(P, [0.2, 0.016, 0.045], [0.058, 0.016, 0.08]), 0.025);                     // webbed back feet, splayed
  l = smin(l, ell(P, [0.235, 0.016, 0.11], [0.07, 0.016, 0.05]), 0.03);                     // their webbed toes, fanned
  d = smin(d, l, 0.03);
  let f = rcone(P, [0.088, 0.2, 0.085], [0.1, 0.035, 0.13], 0.032, 0.027);                   // front legs straight down, apart from the belly
  f = smin(f, ell(P, [0.105, 0.016, 0.16], [0.05, 0.016, 0.045]), 0.02);                    // splayed hands
  return smin(d, f, 0.014);
}
const FROG = { lo: [-0.3, -0.02, -0.2], hi: [0.3, 0.44, 0.24], eye: [0.12, 0.38, 0.025] };
// colours: day a warm pale stone (rick's hall toads); a night film tints the material, the eyes catch its lamps
function frogPaint(p, n) {
  const nz = noise(p.x * 22, p.y * 22, p.z * 22), sp = noise(p.x * 11 + 3, p.y * 11, p.z * 11);
  let c = [0.62, 0.64, 0.68].map(v => v * (0.92 + 0.12 * nz));
  const back = smooth(-0.1, 0.4, -n.z) * smooth(0.06, 0.2, p.y);
  if (sp > 0.62) c = c.map(v => v * (1 - 0.18 * back));                                       // warts on the back
  const belly = smooth(0.2, 0.7, n.z) * smooth(0.25, 0.1, p.y);
  c = mix3(c, [0.74, 0.75, 0.77], clamp01(belly) * 0.55);                                       // a paler belly
  const m = rotX(p, MOUTH, MOUTH_TILT), r = Math.hypot(m.x - MOUTH[0], m.z - MOUTH[2]);
  if (r < 0.09 && m.y > MOUTH[1] - 0.1 && m.y < MOUTH[1] + 0.008) c = [0.3, 0.14, 0.13].map(v => v * mix(0.45, 0.9, smooth(MOUTH[1] - 0.09, MOUTH[1], m.y)));   // inside the mouth
  return c;
}
export function frog(g) {
  const G = cached('frog', () => ({ geo: paintVerts(netsBudget(frogField, FROG.lo, FROG.hi, 690, 0.014), frogField, frogPaint, { inkAt: 0.5, step: 0.01 }), eye: new THREE.SphereGeometry(0.036, 7, 4) }));
  const eye = metal('frog:eye', [0.86, 0.62, 0.2], { rough: 0.25, metalness: 0.4, env: 1.1 });
  const pupil = flat('frog:pupil', [0.2, 0.11, 0.09], { rough: 0.3 });
  g.add(mesh(G.geo, vertexPainted('frog:skin'), [0, 0, 0], { name: 'frog:body' }));
  for (const sx of [-1, 1]) {
    g.add(mesh(G.eye, eye, [sx * FROG.eye[0], FROG.eye[1], FROG.eye[2]], { name: 'frog:eye' }));
    g.add(mesh(G.eye, pupil, [sx * (FROG.eye[0] + 0.014), FROG.eye[1] + 0.004, FROG.eye[2] + 0.025], { s: [0.3, 0.6, 0.3], name: 'frog:pupil' }));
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
function rubbleField(p) {
  let d = ell(p, [0, -0.05, 0], [1.3, 0.6, 0.85]);                                              // the heap's earth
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
    const c = v3(0, 0.25, 0), geo = sphereUV(netsBudget(rubbleField, [-1.5, -0.04, -1.0], [1.5, 1.25, 1.0], tris, 0.04), c, v3(0, 1, 0));
    return { geo, bake: cached('rubble:bake', () => bakeSphere(rubbleField, c, 1.8, rubblePaint, { w: 512, h: 256, axis: v3(0, 1, 0), inkAt: 0.55, seed: 17 })) };
  });
  g.add(mesh(G.geo, painted('rubble', () => G.bake, { rough: 0.95, objNormal: true }), [0, 0, 0], { name: 'rubble:heap' }));
}
export { once };
