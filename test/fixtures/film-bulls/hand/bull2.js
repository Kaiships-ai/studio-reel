// Sculpted hero bull (film-only): the castle dragon's method on a cartoon bull. Each part is one signed-distance sculpt
// (smooth unions of ellipsoids and round cones) meshed by surface nets, painted per vertex from its own field (a warm hide on
// the lit muscle masses, dark crevices inked, hair dabs, a tan muzzle, two-tone horns) and inked with the kit's inverted hull.
// Same rig contract as kit/cast/animals.js toonBull and hand/bull.js: { root, body, neck, legs, tail, stride, update, look,
// eyes }, plus extra(f, { sniff, brow, blink }); root.userData.rig is the rig. Swapped in as BODIES.bull.
//   body   barrel, deep chest, brisket, morrillo hump, back line, rump, hip and pin bones, shoulder and haunch masses, ribs,
//          flank planes, belly tuck, tail head
//   neck   neck trunk, crest, dewlap
//   head   cranium, poll, horn bosses, heavy brow shelf, eye sockets, cheeks, nasal ridge, broad muzzle with flared nostril
//          cups, philtrum, a smile line, lower jaw and jaw angle, leaf ears with cupped insides, a curly forehead tuft
//   legs   front: forearm muscle to a knee ball; hind: thigh, stifle, gaskin, hock point; one lower leg (cannon, tendon,
//          fetlock, dewclaws, pastern, cloven hoof under a coronet band); the knee is a ball centred on the K pivot
//   tail   a tapered tail and a sculpted hair tuft
import * as THREE from 'three';
import { toon } from '#engine/look.js';
import { solid } from '#engine/cast.js';
import { BODIES } from '#kit/fx/creature.js';
import { BULL_SCALE, PUPIL_SHIFT } from '#kit/cast/animals.js';
import { ell, sph, rcone, smin, smax, rotX, rotZ, surfaceNets, noise, clamp01, mix, smooth } from '#kit/props/craft/index.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// the shade tint: the place's shade is blue ([0.48, 0.5, 0.82] in the ring), so a red-brown hide under the old WARM tint
// went magenta; this one keeps the shadow side a warm dark brown
const WARM = [0.82, 0.6, 0.3];
const INK = [0.05, 0.028, 0.022];
// prod (hand/prod.js sets these before the first bull is built): toon = flat painted regions, no baked light, no fur;
// eyes2d = flat parametric 2D eyes and brows (one shader plate per eye) instead of eyeballs, lids and sculpted brows
export const BULL_OPT = { toon: false, eyes2d: false };
const A = p => ({ x: Math.abs(p.x), y: p.y, z: p.z });   // mirror: paired parts are sculpted on the +x side
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ---------------------------------------------------------------- the sculpts (body units; ground at y = 0)
function bodyF(p) {
  const q = A(p);
  let d = ell(p, [0, 1.0, -0.1], [0.4, 0.4, 0.74]);                                          // barrel
  d = smin(d, ell(p, [0, 1.07, 0.4], [0.42, 0.47, 0.42]), 0.18);                              // forequarter, deep chest
  d = smax(d, q.x - 0.4 - 0.05 * smooth(0.5, 1.2, p.y), 0.16);                               // flank planes
  d = smin(d, ell(p, [0, 0.8, 0.6], [0.23, 0.2, 0.2]), 0.12);                                // brisket
  d = smin(d, ell(rotX(p, [0, 1.46, 0.4], 0.38), [0, 1.46, 0.4], [0.28, 0.24, 0.44]), 0.16);  // the morrillo
  d = smin(d, rcone(p, [0, 1.36, 0.12], [0, 1.27, -0.62], 0.2), 0.14);                        // back line
  d = smin(d, ell(p, [0, 1.1, -0.64], [0.36, 0.37, 0.4]), 0.16);                             // rump
  d = smin(d, rcone(p, [0, 1.28, -0.86], [0, 1.23, -1.0], 0.1, 0.06), 0.08);                  // tail head
  d = smin(d, ell(rotX(q, [0.29, 1.06, 0.46], -0.38), [0.29, 1.06, 0.46], [0.16, 0.34, 0.24]), 0.1);   // shoulder: scapula and triceps
  d = smin(d, ell(q, [0.25, 0.8, 0.48], [0.13, 0.17, 0.15]), 0.08);                          // elbow over the front leg
  d = smin(d, ell(q, [0.28, 0.97, -0.66], [0.15, 0.33, 0.28]), 0.1);                         // haunch
  d = smin(d, sph(q, [0.26, 1.31, -0.47], 0.09), 0.08);                                      // hip point
  d = smin(d, sph(q, [0.12, 1.3, -0.92], 0.07), 0.06);                                       // pin bones
  d = smax(d, -ell(p, [0, 0.5, -0.33], [0.5, 0.2, 0.24]), 0.14);                              // belly tuck before the hind legs
  // rib ridges on the barrel's side
  const rib = smooth(0.25, 0.36, q.x) * smooth(0.72, 0.86, p.y) * smooth(1.2, 1.06, p.y) * smooth(-0.32, -0.2, p.z) * smooth(0.22, 0.1, p.z);
  return d - 0.005 * rib * Math.sin((p.z + 0.4) * Math.PI / 0.1);
}
// neck-local (origin at body (0, 1.18, 0.78)); its back end is buried in the chest and hump
function neckF(p) {
  let d = rcone(p, [0, 0.04, -0.34], [0, -0.03, 0.16], 0.31, 0.24);
  d = smin(d, ell(p, [0, 0.2, -0.14], [0.22, 0.17, 0.32]), 0.12);                           // crest
  d = smin(d, ell(p, [0, -0.25, -0.02], [0.065, 0.2, 0.22]), 0.1);                          // dewlap
  // skin folds round the throat where the neck bends, and down the dewlap
  const side = smooth(0.1, 0.2, Math.abs(p.x)) * smooth(0.22, 0.05, p.y);
  for (const z of [0.02, 0.1, 0.18]) d -= 0.013 * side * Math.exp(-(((p.z - z + 0.1 * p.y) / 0.022) ** 2));
  const dew = smooth(0.08, 0.0, Math.abs(p.x)) * smooth(-0.15, -0.3, p.y);
  d -= 0.008 * dew * Math.sin((p.z + 0.2) * Math.PI / 0.06);
  return smax(d, -0.44 - p.z, 0.04);   // its back end, deep in the chest, is cut away
}
// head-local (origin at neck (0, -0.05, 0.28)); +z is the muzzle
const CURLS = [];
for (const [y, z, n, w] of [[0.255, 0.2, 5, 0.2], [0.215, 0.28, 4, 0.16], [0.17, 0.33, 3, 0.1], [0.27, 0.11, 4, 0.17]])
  for (let i = 0; i < n; i++) { const x = n === 1 ? 0 : -w / 2 + w * i / (n - 1); CURLS.push([x, y - 0.03 * (x / w) ** 2 + 0.012, z - 0.02 * Math.abs(x / w) + 0.008, 0.04 + 0.01 * ((i * 7 + n) % 3) / 2]); }
function headF(p) {
  const q = A(p);
  let d = ell(p, [0, 0.04, 0.1], [0.25, 0.25, 0.27]);                                       // cranium
  d = smin(d, ell(p, [0, 0.19, 0.05], [0.2, 0.08, 0.15]), 0.08);                             // the poll
  d = smin(d, ell(q, [0.17, 0.15, 0.06], [0.085, 0.08, 0.08]), 0.05);                        // horn bosses
  d = smin(d, rcone(p, [0, 0.1, 0.27], [0, -0.06, 0.43], 0.12, 0.15), 0.08);                  // nasal ridge down to the muzzle
  d = smin(d, ell(q, [0.16, -0.06, 0.15], [0.1, 0.15, 0.16]), 0.08);                         // cheeks
  d = smin(d, ell(p, [0, -0.14, 0.43], [0.21, 0.15, 0.155]), 0.07);                          // the broad muzzle
  d = smin(d, ell(p, [0, -0.27, 0.33], [0.15, 0.075, 0.17]), 0.06);                          // lower jaw
  d = smin(d, ell(q, [0.15, -0.18, 0.08], [0.06, 0.1, 0.1]), 0.06);                          // jaw angle
  d = smin(d, rcone(q, [0.05, 0.185, 0.31], [0.24, 0.15, 0.24], 0.05, 0.04), 0.05);          // the heavy brow shelf
  d = smax(d, -ell(q, [0.155, 0.065, 0.33], [0.085, 0.08, 0.06]), 0.025);                    // eye sockets
  d = smin(d, ell(q, [0.088, -0.09, 0.56], [0.066, 0.05, 0.044]), 0.03);                     // nostril rims
  d = smax(d, -ell(q, [0.09, -0.092, 0.6], [0.038, 0.03, 0.042]), 0.014);                 // nostril cups
  d = smax(d, -rcone(p, [0, -0.16, 0.6], [0, -0.235, 0.58], 0.016), 0.012);                  // philtrum
  d = smax(d, -Math.min(rcone(q, [0.18, -0.235, 0.39], [0.085, -0.27, 0.51], 0.018), rcone(q, [0.085, -0.27, 0.51], [0, -0.258, 0.555], 0.018)), 0.012);   // the smile line
  // leaf ears, out to the side and drooping, cupped on the front
  const e = rotZ(q, [0.28, 0.06, 0.0], 0.45), ez = { x: e.x, y: e.y, z: e.z * 2.2 };
  d = smin(d, rcone(ez, [0.29, 0.06, 0], [0.45, 0.05, 0.02], 0.07, 0.022) / 1.6, 0.035);
  d = smax(d, -rcone({ x: e.x, y: e.y, z: (e.z - 0.03) * 2.2 }, [0.31, 0.06, 0], [0.44, 0.05, 0.02], 0.05, 0.012) / 1.6, 0.01);
  // the curly forehead tuft: a mop of round lumps
  for (const [x, y, z, r] of CURLS) d = smin(d, sph(p, [x, y, z], r), 0.016);
  return d;
}
// the tail, hanging from its group (origin at body (0, 1.2, -0.98)): a tuft of hair locks at the end
const LOCKS = [[0, -0.86, -0.04], [0.045, -0.83, -0.01], [-0.045, -0.83, -0.02], [0.02, -0.82, 0.03], [-0.025, -0.84, -0.075], [0.035, -0.8, -0.07], [-0.04, -0.8, 0.025]];
function tailF(p) {
  let d = rcone(p, [0, 0.03, 0], [0, -0.56, -0.03], 0.034, 0.018);
  d = smin(d, ell(p, [0, -0.64, -0.03], [0.05, 0.09, 0.05]), 0.03);
  for (const t of LOCKS) d = smin(d, rcone(p, [t[0] * 0.3, -0.6, -0.03], t, 0.03, 0.009), 0.02);
  return d;
}
// leg-local, L origin (the hip or shoulder pivot); the knee ball is centred on K at (0, -0.5, 0)
function frontUpF(p) {
  return smax(frontUp0(p), p.y - 0.05, 0.03);   // the top is buried in the shoulder: cut it
}
function frontUp0(p) {
  let d = ell(p, [0, -0.04, 0.02], [0.15, 0.2, 0.19]);                                      // buried in the shoulder
  d = smin(d, rcone(p, [0, -0.16, 0.02], [0, -0.46, 0], 0.125, 0.07), 0.08);                  // forearm
  d = smin(d, ell(p, [0.015, -0.27, 0.035], [0.095, 0.16, 0.1]), 0.06);                      // its muscle, front and out
  d = smin(d, ell(p, [0, -0.5, 0], [0.082, 0.088, 0.078]), 0.05);                            // knee
  return d;
}
function hindUpF(p) {
  return smax(hindUp0(p), p.y - 0.06, 0.03);
}
function hindUp0(p) {
  let d = ell(p, [0, -0.06, -0.02], [0.16, 0.26, 0.24]);                                    // thigh, buried in the haunch
  d = smin(d, sph(p, [0, -0.2, 0.1], 0.075), 0.06);                                          // stifle
  d = smin(d, ell(p, [0, -0.31, -0.05], [0.105, 0.17, 0.12]), 0.07);                         // gaskin
  d = smin(d, rcone(p, [0, -0.36, -0.06], [0, -0.48, -0.09], 0.06, 0.045), 0.05);            // the hock's point
  d = smin(d, ell(p, [0, -0.5, 0], [0.08, 0.088, 0.078]), 0.05);                             // hock ball
  return d;
}
function lowF(p) {
  const q = A(p);
  let d = ell(p, [0, 0, 0], [0.076, 0.082, 0.072]);                                         // joint ball (inside the upper's)
  d = smin(d, rcone(p, [0, -0.02, 0], [0, -0.27, 0], 0.058, 0.048), 0.04);                   // cannon
  d = smin(d, rcone(p, [0, -0.07, -0.04], [0, -0.25, -0.035], 0.024), 0.03);                 // tendon
  d = smin(d, ell(p, [0, -0.29, -0.005], [0.06, 0.055, 0.064]), 0.03);                       // fetlock
  d = smin(d, sph(q, [0.028, -0.315, -0.062], 0.016), 0.012);                                // dewclaws
  d = smin(d, rcone(p, [0, -0.3, 0.005], [0, -0.36, 0.028], 0.05), 0.03);                    // pastern
  d = smin(d, ell(p, [0, -0.365, 0.03], [0.07, 0.022, 0.07]), 0.02);                         // coronet band
  let h = ell(q, [0.034, -0.395, 0.04], [0.036, 0.04, 0.064]);                               // the two claws
  h = smax(h, -(p.y + 0.42), 0.006);                                                         // flat on the ground
  h = smax(h, 0.007 - q.x + 0.004 * (p.z - 0.02) / 0.06, 0.004);                              // the cleft
  return smin(d, h, 0.012);
}

// ---------------------------------------------------------------- painting
// each vertex: a region colour, warm on convex muscle masses, a soft painted top light, crevices darkened and inked (the
// castle dragon's bake, per vertex); hair dabs from noise
const HIDE = [0.12, 0.066, 0.04], HIDE_LIT = [0.27, 0.14, 0.07], HIDE_DEEP = [0.05, 0.03, 0.02], BELLY = [0.26, 0.15, 0.09];
const MUZZLE = [0.72, 0.47, 0.38], MUZZLE_DK = [0.36, 0.2, 0.15], HOOF = [0.07, 0.06, 0.055], TUFT = [0.38, 0.2, 0.11], EAR_IN = [0.55, 0.32, 0.26];
function paintGeo(geo, f, region, { s = 0.03, inkAt = 0.5, light = 0.25 } = {}) {
  const P = geo.attributes.position, Nn = geo.attributes.normal, col = new Float32Array(P.count * 3), p = V(), n = V(), t1 = V(), t2 = V(), o = { x: 0, y: 0, z: 0 };
  const at = (x, y, z) => { o.x = x; o.y = y; o.z = z; return f(o); };
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i); n.fromBufferAttribute(Nn, i).normalize();
    let occ = 0; for (let k = 1; k <= 4; k++) { const st = s * 0.5 * k; occ += (st - Math.max(0, at(p.x + n.x * st, p.y + n.y * st, p.z + n.z * st))) / st / (1 << k); }
    const ao = clamp01(1 - 1.7 * occ);
    t1.set(n.y, -n.x, 0); if (t1.lengthSq() < 0.01) t1.set(0, n.z, -n.y); t1.normalize(); t2.crossVectors(n, t1);
    let cv = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) cv += at(p.x + (t1.x * a + t2.x * b) * s, p.y + (t1.y * a + t2.y * b) * s, p.z + (t1.z * a + t2.z * b) * s);
    cv = cv / 4 / (s * s) * 0.5;   // ~ mean curvature x radius scale: + convex
    let c = region(p, n, cv, ao);
    const top = BULL_OPT.toon ? 1 : 1 - light + light * 1.3 * smooth(-0.7, 0.9, n.y), dark = BULL_OPT.toon ? 1 : mix(0.5, 1, smooth(0.25, 0.9, ao));
    c = c.map(x => x * top * dark);
    const ia = BULL_OPT.toon ? inkAt * 0.7 : inkAt;
    if (ao < ia) { const k = smooth(ia, ia - 0.2, ao) * 0.9; c = lerp3(c, INK, k); }
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
}
// the hide: deep brown-black, warm brown on the lit masses (convex, facing up or out), hair dabs and streaks along the body
function hide(p, n, cv, ao, { belly = 0 } = {}) {
  const mass = BULL_OPT.toon ? 0.45 : smooth(0.0, 0.9, cv) * (0.55 + 0.45 * smooth(-0.3, 0.6, n.y));
  let c = lerp3(HIDE, HIDE_LIT, mass * 0.85);
  c = lerp3(c, HIDE_DEEP, smooth(0.0, -0.8, cv) * (BULL_OPT.toon ? 0.18 : 0.6));
  c = lerp3(c, BELLY, belly);
  const dab = noise(p.x * 9 + 3, p.y * 9, p.z * 3.5), dab2 = noise(p.x * 23, p.y * 23 + 7, p.z * 8);
  const k = BULL_OPT.toon ? 1 : 0.78 + 0.32 * dab + 0.18 * (dab2 - 0.5);
  return c.map(x => x * k);
}
const bodyPaint = (p, n, cv, ao) => hide(p, n, cv, ao, { belly: smooth(0.62, 0.5, p.y) * smooth(-0.6, 0.1, n.y * -1) * 0.7 });
const neckPaint = (p, n, cv, ao) => hide(p, n, cv, ao, { belly: smooth(-0.1, -0.35, p.y) * 0.25 });
function headPaint(p, n, cv, ao) {
  const q = A(p);
  let c = hide(p, n, cv * 0.7, ao);
  // the tan muzzle, darker round the nostrils and in the smile
  const mz = smooth(0.3, 0.44, p.z + 0.25 * Math.max(0, p.y + 0.05)) * smooth(0.02, -0.08, p.y + 0.02 * (q.x / 0.2) ** 2);
  c = lerp3(c, lerp3(MUZZLE, MUZZLE_DK, smooth(0.075, 0.035, Math.hypot(q.x - 0.09, p.y + 0.092)) * 0.8), mz);
  // the curls lighter, the ear's cup pinkish
  const tuft = smooth(0.14, 0.18, p.y) * smooth(0.1, 0.2, p.z) * smooth(0.2, 0.12, q.x);
  c = lerp3(c, TUFT.map(x => x * (0.75 + 0.5 * smooth(-0.2, 0.8, cv))), tuft * 0.85);
  const ear = smooth(0.3, 0.36, q.x) * smooth(0.0, 0.6, n.z) * smooth(0.0, 0.2, p.y + 0.1);
  c = lerp3(c, EAR_IN, ear * 0.75);
  return c;
}
const legPaint = (p, n, cv, ao) => hide(p, n, cv, ao);
function lowPaint(p, n, cv, ao) {
  let c = hide(p, n, cv, ao);
  c = lerp3(c, HIDE_DEEP, smooth(-0.15, -0.3, p.y) * 0.6);                                  // darker socks
  const hoof = smooth(-0.37, -0.385, p.y), sheen = 1 + 0.6 * smooth(0.2, 0.9, n.z) * hoof;
  return lerp3(c, HOOF.map(x => x * sheen), hoof);
}
const tailPaint = (p, n, cv, ao) => lerp3(hide(p, n, cv, ao), HIDE_DEEP, smooth(-0.55, -0.68, p.y) * 0.8);

// two-tone horn: cream at the skull to a dark tip, with growth rings near the base
function hornGeo(s) {
  const curve = new THREE.CatmullRomCurve3([V(s * 0.16, 0.15, 0.06), V(s * 0.34, 0.18, 0.07), V(s * 0.47, 0.29, 0.14), V(s * 0.48, 0.45, 0.27), V(s * 0.42, 0.55, 0.37)]);
  const seg = 40, rad = 14, g = new THREE.TubeGeometry(curve, seg, 1, rad, false), P = g.attributes.position, c = V(), v = V(), col = new Float32Array(P.count * 3);
  const CREAM = [0.95, 0.88, 0.72], MID = [0.78, 0.66, 0.48], TIP = [0.13, 0.1, 0.085];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, ring = u < 0.42 ? 0.05 * Math.max(0, Math.sin(u * Math.PI * 16)) ** 3 : 0, r = Math.max(0.004, 0.074 * (1 - u) ** 0.9 + 0.006) * (1 + ring);
    curve.getPointAt(u, c);
    let col3 = u < 0.6 ? lerp3(CREAM, MID, smooth(0.25, 0.6, u)) : lerp3(MID, TIP, smooth(0.62, 0.9, u));
    if (ring > 0.01) col3 = col3.map(x => x * 0.82);
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j; v.fromBufferAttribute(P, k).sub(c).normalize().multiplyScalar(r).add(c); P.setXYZ(k, v.x, v.y, v.z);
      col.set(col3, k * 3);
    }
  }
  // cap the base inside the skull: nothing to do (it is buried); the tip closes to a point
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
// a brow: a short tapered bar, thick at the inner end, slightly arched
function browGeo() {
  const curve = new THREE.CatmullRomCurve3([V(-0.08, -0.008, 0), V(-0.02, 0.008, 0.008), V(0.04, 0.006, 0.004), V(0.085, -0.012, -0.01)]);
  const seg = 14, rad = 10, g = new THREE.TubeGeometry(curve, seg, 1, rad, false), P = g.attributes.position, c = V(), v = V();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, r = 0.03 - 0.014 * u; curve.getPointAt(u, c);
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(P, k).sub(c); v.y *= 0.7; v.normalize().multiplyScalar(r); v.y *= 0.75; v.add(c); P.setXYZ(k, v.x, v.y, v.z); }
  }
  g.computeVertexNormals(); return g;
}

// hair: a brushed stroke map laid on the hide by tri-planar projection in the mesh's own space (no UVs, no seams), multiplied
// into the vertex paint; strokes run down the sides and face and back along the top
let HAIR = null;
function hairTex() {
  if (HAIR) return HAIR;
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d');
  let sd = 0x5eed; const r = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
  c.fillStyle = 'rgb(214,214,214)'; c.fillRect(0, 0, N, N);
  for (let i = 0; i < 1500; i++) {
    const x = r() * N, y = r() * N, l = 9 + 16 * r(), a = Math.PI / 2 + (r() - 0.5) * 0.7, bend = (r() - 0.5) * 6, dk = r() < 0.55;
    c.strokeStyle = dk ? `rgba(110,110,110,${0.25 + 0.3 * r()})` : `rgba(255,255,255,${0.25 + 0.35 * r()})`; c.lineWidth = 1 + 1.8 * r(); c.lineCap = 'round';
    for (const ox of [0, -N, N]) for (const oy of [0, -N, N]) {
      c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 + bend, y + oy + Math.sin(a) * l / 2, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke();
    }
  }
  HAIR = new THREE.CanvasTexture(cv); HAIR.wrapS = HAIR.wrapT = THREE.RepeatWrapping; HAIR.colorSpace = THREE.NoColorSpace; HAIR.anisotropy = 4;
  return HAIR;
}
function hairy(m, k) {
  const prev = m.onBeforeCompile, U = { uHair: { value: hairTex() }, uHairK: { value: k }, uHairS: { value: 3.2 } };
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHairP, vHairN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHairP = position; vHairN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uHair; uniform float uHairK, uHairS; varying vec3 vHairP, vHairN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 w = pow(abs(normalize(vHairN)), vec3(4.0)); w /= (w.x + w.y + w.z); vec3 P = vHairP * uHairS;
          float h = texture2D(uHair, P.zy).r * w.x + texture2D(uHair, vec2(P.x, P.z)).r * w.y + texture2D(uHair, P.xy).r * w.z;
          diffuseColor.rgb *= mix(1.0, h * 1.2, uHairK); }`);
  };
  m.customProgramCacheKey = () => 'bull2-hairy';
  return m;
}

// ---------------------------------------------------------------- the meshes (built once per page, shared by every bull)
const GEO = {};
function geos() {
  if (GEO.body) return GEO;
  const t0 = performance.now(), net = (f, lo, hi, h, paint, o) => paintGeo(surfaceNets(f, lo, hi, h), f, paint, o);
  GEO.body = net(bodyF, [-0.6, 0.42, -1.14], [0.6, 1.8, 1.04], 0.038, bodyPaint, { s: 0.05 });
  GEO.neck = net(neckF, [-0.38, -0.5, -0.5], [0.38, 0.42, 0.44], 0.033, neckPaint, { s: 0.05 });
  GEO.head = net(headF, [-0.56, -0.38, -0.22], [0.56, 0.38, 0.66], 0.0162, headPaint, { s: 0.025, inkAt: 0.36 });
  GEO.frontUp = net(frontUpF, [-0.2, -0.62, -0.25], [0.2, 0.12, 0.25], 0.026, legPaint, { s: 0.03 });
  GEO.hindUp = net(hindUpF, [-0.2, -0.62, -0.3], [0.2, 0.12, 0.26], 0.026, legPaint, { s: 0.03 });
  GEO.low = net(lowF, [-0.1, -0.44, -0.1], [0.1, 0.1, 0.12], 0.019, lowPaint, { s: 0.015 });
  GEO.tail = net(tailF, [-0.1, -0.92, -0.14], [0.1, 0.08, 0.1], 0.018, tailPaint, { s: 0.015 });
  GEO.horn = [-1, 1].map(hornGeo); GEO.brow = browGeo();
  GEO.ms = Math.round(performance.now() - t0);
  return GEO;
}

// ---------------------------------------------------------------- the flat 2D eye (prod): one plate per eye, its shader draws
// a white almond with an ink rim, a lid of hide over its top, a dot pupil with a catchlight, and a thick brow above, all from
// uniforms (Live2D-style parameters): uOpen (lid height), uTilt (lid slope, + = inner end down), uBrowA (+ = angry, - =
// worried), uBrowY, uPup (pupil offset, -1..1), uPupR, uSq (eye height), uHappy (closed into an arc); uInner = which way the nose is
const PLATE_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const PLATE_F = `varying vec2 vUv;
uniform float uOpen, uTilt, uPupR, uBrowA, uBrowY, uHappy, uInner, uSq; uniform vec2 uPup; uniform vec3 uInk, uWhite, uLid, uBrowC;
float sdEll(vec2 p, vec2 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
void main(){
  vec2 p = (vUv - 0.5) * vec2(0.26, 0.32), pi = vec2(p.x * uInner, p.y), c = vec2(0.0, -0.035), r = vec2(0.082, 0.094 * uSq), q = p - c, qi = pi - c;
  vec3 col = vec3(0.0); float a = 0.0;
  float by = 0.086 + uBrowY;
  vec2 ba0 = vec2(-0.075, by + 0.024 * uBrowA), bb = vec2(0.062, by - 0.05 * uBrowA), pa = pi - ba0, bd = bb - ba0;
  float h = clamp(dot(pa, bd) / dot(bd, bd), 0.0, 1.0), m = 1.0 - 4.0 * (h - 0.5) * (h - 0.5);
  float dB = length(pi - ba0 - bd * h - vec2(0.0, 0.02 * m * (1.0 - 0.7 * abs(uBrowA)))) - 0.0175 * (0.45 + 0.55 * m);
  if (dB < 0.0) { col = uBrowC; a = 1.0; }
  float dE = sdEll(q, r);
  if (uHappy > 0.5) {
    float dH = abs(sdEll(q + vec2(0.0, 0.03), r * vec2(0.92, 0.8))) - 0.012;
    if (dH < 0.0 && q.y > -0.035) { col = uInk; a = 1.0; }
  } else if (dE < 0.012) {
    float lid = mix(-r.y * 1.1, r.y * 1.1, uOpen) - uTilt * qi.x * 0.6;
    vec3 c2 = uWhite;
    if (dE > 0.0) c2 = uInk;
    else if (q.y > lid) c2 = uLid;
    else {
      vec2 pc = c + uPup * r * 0.42;
      if (length(p - pc) < 0.037 * uPupR) c2 = uInk;
      if (length(p - pc - vec2(-0.012, 0.014) * uPupR) < 0.0105 * uPupR) c2 = vec3(1.0);
    }
    if (dE <= 0.0 && abs(q.y - lid) < 0.0075 && lid < r.y * 0.98) c2 = uInk;
    col = c2; a = 1.0;
  }
  if (a < 0.5) discard;
  gl_FragColor = vec4(col, 1.0);
}`;
function eyePlate(inner) {
  const v3 = a => new THREE.Vector3(...a);
  return new THREE.ShaderMaterial({ vertexShader: PLATE_V, fragmentShader: PLATE_F, uniforms: {
    uOpen: { value: 0.8 }, uTilt: { value: 0 }, uPupR: { value: 1 }, uBrowA: { value: 0 }, uBrowY: { value: 0 }, uHappy: { value: 0 }, uInner: { value: inner }, uSq: { value: 1 },
    uPup: { value: new THREE.Vector2() }, uInk: { value: v3(INK) }, uWhite: { value: v3([0.9, 0.87, 0.8]) }, uLid: { value: v3([0.2, 0.1, 0.06]) }, uBrowC: { value: v3([0.07, 0.04, 0.03]) } } });
}

export function sculptBull() {
  const G = geos(), root = new THREE.Group(), body = new THREE.Group(), T = 0.016;
  const painted = (o = {}, hairK = 0) => { const m = toon([1, 1, 1], { rough: 0.55, sheen: 0.22, shade: WARM, rim: 0.6, ...o, ...(BULL_OPT.toon ? { sheen: 0.03, rim: 0.22 } : {}) }); m.vertexColors = true; return hairK && !BULL_OPT.toon ? hairy(m, hairK) : m; };
  const hideM = painted({}, 1), hornM = painted({ sheen: 0.45, shade: [0.95, 0.78, 0.5] });
  const white = toon([1, 1, 1], { shade: [1.0, 0.86, 0.5] }), black = toon([0.03, 0.022, 0.02], { sheen: 0.6, rough: 0.2 }), browM = toon([0.06, 0.035, 0.028], { shade: WARM });
  const lidM = toon([0.16, 0.08, 0.055], { shade: WARM, rim: 0.6 }), gold = toon([1.0, 0.76, 0.22], { sheen: 0.8, rough: 0.2 }), nostrilM = toon([0.05, 0.025, 0.02]);
  const put = (geo, m, par, at = [0, 0, 0], t = T) => { const o = solid(geo, m, t); o.position.set(...at); par.add(o); return o; };
  root.add(body); root.scale.setScalar(BULL_SCALE);
  put(G.body, hideM, body);
  const neck = new THREE.Group(); neck.position.set(0, 1.18, 0.78); body.add(neck);
  put(G.neck, hideM, neck);
  const head = new THREE.Group(); head.position.set(0, -0.05, 0.28); neck.add(head);
  const nod = new THREE.Group(); head.add(nod);   // extra(): the sniff's dip, under update()'s head turn
  put(G.head, hideM, nod, [0, 0, 0], 0.012);
  for (const g of G.horn) put(g, hornM, nod, [0, 0, 0], 0.01);
  const ring = solid(new THREE.TorusGeometry(0.044, 0.011, 8, 22), gold, 0.006); ring.position.set(0, -0.215, 0.598); nod.add(ring);
  // eyes in their sockets, a lid over each (rotation.x: -0.5 a sleepy goofy top lid, 1.3 shut), brows on the shelf
  const eyes = [], lids = [], brows = [], nostrils = [];
  const eyeG = new THREE.SphereGeometry(0.074, 22, 14), pupG = new THREE.SphereGeometry(0.036, 18, 12), lidG = new THREE.SphereGeometry(0.084, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const plates = [];
  for (const s of [-1, 1]) {
    if (!BULL_OPT.eyes2d) {
      const w = put(eyeG, white, nod, [s * 0.155, 0.062, 0.318], 0.008); w.scale.set(1, 1, 0.7);
      const pupil = put(pupG, black, nod, [s * 0.158, 0.058, 0.364], 0.004); pupil.scale.set(1, 1.08, 0.5);
      eyes.push({ pupil, p0: pupil.position.clone() });
      const lid = put(lidG, lidM, nod, [s * 0.155, 0.062, 0.318], 0.008); lid.scale.set(1, 1, 0.88); lids.push(lid);
      const brow = put(G.brow, browM, nod, [s * 0.15, 0.175, 0.37], 0.007); brow.scale.x = s; brows.push({ brow, s });
    } else {   // a flat 2D eye and brow, drawn by the plate's shader from a few numbers (eyePlate)
      const m = eyePlate(-s), q = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.32), m);
      q.position.set(s * 0.188, 0.092, 0.37); q.rotation.set(-0.1, s * 0.62, 0, 'YXZ');
      Object.assign(q.userData, { noInk: true, noPrepass: true }); q.castShadow = false; nod.add(q); plates.push({ q, s, U: m.uniforms });
    }
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), nostrilM); hole.position.set(s * 0.09, -0.094, 0.592); hole.scale.set(1, 0.75, 0.5); nod.add(hole); nostrils.push(hole);
  }
  // brow's mesh is made for the -x side (inner end at +x): mirrored by scale.x on the other side (the ink hull mirrors too)
  // breath puffs out of the nostrils (no ink, no shadow)
  const puffM = new THREE.MeshBasicMaterial({ color: 0xfff6ea, transparent: true, opacity: 0, depthWrite: false });
  const puffs = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), puffM); m.userData.noPrepass = true; m.castShadow = false; m.position.set(s * 0.09, -0.12, 0.62); nod.add(m); return { m, s }; });
  const legs = [];
  for (const [x, z, front] of [[-0.25, 0.5, 1], [0.25, 0.5, 1], [-0.25, -0.62, 0], [0.25, -0.62, 0]]) {
    const L = new THREE.Group(); L.position.set(x, 0.92, z); body.add(L);
    put(front ? G.frontUp : G.hindUp, hideM, L);
    const K = new THREE.Group(); K.position.y = -0.5; L.add(K);
    put(G.low, hideM, K, [0, 0, 0], 0.01);
    legs.push({ L, K, front });
  }
  const tail = new THREE.Group(); tail.position.set(0, 1.2, -0.98); body.add(tail);
  put(G.tail, hideM, tail, [0, 0, 0], 0.008);

  const S = { sniff: 0, brow: 0, blink: 0, snortK: 0, f: 0 };
  const puffsAt = f => {
    const sn = S.sniff * (0.5 + 0.5 * Math.sin(f * 0.9)) ** 2, k = Math.max(S.snortK, 0.6 * sn);
    puffM.opacity = 0.45 * k * (1 - 0.6 * k);
    for (const { m, s } of puffs) { const g = 0.5 + 1.3 * k; m.scale.set(g, g * 0.7, g * 1.3); m.position.set(s * (0.1 + 0.08 * k), -0.15 - 0.06 * k, 0.64 + 0.2 * k); m.visible = k > 0.02; }
  };
  const face = () => {
    nod.rotation.x = 0.32 * S.sniff;
    for (const h of nostrils) { const g = 1 + 0.55 * S.sniff * (0.6 + 0.4 * Math.sin(S.f * 0.9)); h.scale.set(g, 0.75 * g, 0.5); }
    for (const { brow, s } of brows) { brow.rotation.z = s * (0.22 - 0.55 * S.brow); brow.position.y = 0.175 + 0.024 * S.brow; brow.position.z = 0.37 - 0.006 * Math.abs(S.brow); }
    // a sleepy top lid at rest; a blink brings it down past the pupil
    for (const l of lids) l.rotation.x = mix(-0.62, 1.62, S.blink);
    for (const e of eyes) e.pupil.visible = S.blink < 0.8;
    // the 2D eyes: a sleepy goofy lid at rest; angry drops the inner lid and brow, worried lifts the brow's inner end, the
    // sniff half-closes them in bliss, a shock opens them wide with small pupils, happy closes them into arcs
    const ang = Math.max(0, -S.brow), wor = Math.max(0, S.brow), sh = S.shock || 0;
    for (const { U } of plates) {
      U.uOpen.value = (1 - S.blink) * mix(0.8 - 0.22 * ang - 0.3 * S.sniff, 1.08, sh);
      U.uTilt.value = 0.55 * ang - 0.35 * wor; U.uBrowA.value = ang - 0.9 * wor; U.uBrowY.value = -0.02 * ang + 0.022 * wor + 0.03 * sh;
      U.uPupR.value = mix(1, 0.62, sh) * (1 + 0.12 * S.sniff); U.uSq.value = 1 + 0.12 * sh - 0.06 * ang; U.uHappy.value = S.happy || 0;
    }
  };
  const update = (f, { run, mov, ph, down, snort }) => {
    S.f = f;
    head.rotation.x = -0.25 * snort; head.rotation.y = 0.15 * Math.sin(f * 0.11) * (1 - mov);
    tail.rotation.z = 0.25 * Math.sin(f * 0.2 + ph * 0.5);
    const breathe = 1 + 0.012 * Math.sin(f * 0.16) * (1 - mov);
    const sq = 1 + 0.06 * run * Math.sin(ph * 2); body.scale.set(breathe / Math.sqrt(sq), 1, sq);
    body.rotation.x = run * 0.06 * Math.sin(ph * 2) - 0.08 * run + 0.04 * down;
    S.snortK = Math.max(snort, run > 0.6 ? 0.35 * Math.max(0, Math.sin(ph * 2)) : 0);
    face(); puffsAt(f);
  };
  const extra = (f, { sniff = 0, brow = 0, blink = 0, happy = 0, shock = 0 } = {}) => { Object.assign(S, { f, sniff, brow, blink, happy, shock }); face(); puffsAt(f); };
  const look = w => { root.updateMatrixWorld(true);
    for (const e of eyes) { const q = e.pupil.parent.worldToLocal(w.clone()).sub(e.p0).normalize();
      e.pupil.position.copy(e.p0).addScaledVector(q, PUPIL_SHIFT); e.pupil.position.z = Math.max(e.pupil.position.z, e.p0.z - 0.005); }
    for (const { q, U } of plates) { const l = q.worldToLocal(w.clone()), z = Math.max(0.05, l.z), x = 1.6 * l.x / z, y = 1.6 * l.y / z, n = Math.hypot(x, y);
      U.uPup.value.set(n > 1 ? x / n : x, n > 1 ? y / n : y); } };
  face();
  const rig = { root, body, neck, legs, tail, stride: 0.9 * BULL_SCALE, update, look, eyes, extra };
  root.userData.rig = rig; root.userData.buildMs = G.ms;
  return rig;
}

BODIES.bull = sculptBull;
