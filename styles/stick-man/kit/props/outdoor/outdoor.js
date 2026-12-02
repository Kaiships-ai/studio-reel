// Code-built outdoor props for rick's storybook shots (p1q all-out lane A1, 02/12): seven pieces no CC0 model covers in the
// hand-painted look. Same contract as built.js BUILT (Blender metres, origin bottom centre, front to -y, <= 3000 triangles
// each); built.js spreads OUTDOOR into BUILT. Surfaces are the painters of kit/sets/outdoor-paint.js (a painted map under the
// kit's toon ramp and ink outline), never a flat colour. Every builder draws in Blender axes through B() and is re-based by settle().
//   outdoor/haystack      a lumpy golden dome of straw strokes, loose tufts at its foot and a twist on top
//   outdoor/fence         a rustic fence, 3 m: five irregular round-topped posts (one leaning), two rails
//   outdoor/grave         a pale grey stone with a carved cross, a moss patch, on a low earth mound
//   outdoor/hand-cart     a two-wheeled wooden hand cart: plank bed, side boards, twelve-spoke wheels with iron tyres, two shafts
//   outdoor/laundry-line  two posts, a sagging rope, a blue tunic, a cream towel and a beige cloth on wooden pegs
//   outdoor/bush          a round dark-green bush of four lumpy leaf balls
//   outdoor/market-stall  four posts, a plank counter with produce, a sagging red and cream awning with a scalloped edge, a sign
import * as THREE from 'three';
import { B } from '#engine/look.js';
import { rng } from '#engine/rng.js';
import { canvas, texOf, once, css, INK, noise2, paintMat, woodMap, strawMap, leafMap, stoneMap, dirtMap } from '#kit/sets/outdoor-paint.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
// place a mesh at a Blender point (rot in three's axes: x right, y up, z toward the camera = -y Blender)
function put(g, geo, mat, at, rot = [0, 0, 0], sc = null) {
  const m = new THREE.Mesh(geo, mat); m.position.copy(B(...at)); m.rotation.set(...rot); if (sc) m.scale.set(...sc); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
// a box between two Blender corners, its UVs in metres / tile so a board texture keeps its plank width on any face
function boxGeo(w, h, d, tile) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  return geo;
}
function box(g, lo, hi, mat, tile = 1, rot = [0, 0, 0]) {
  const a = B(...lo), b = B(...hi), m = new THREE.Mesh(boxGeo(Math.abs(b.x - a.x), Math.abs(b.y - a.y), Math.abs(b.z - a.z), tile), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
// a round post / tube along Blender z (axis 'z'), x or y
function cyl(g, at, r0, r1, len, mat, axis = 'z', seg = 8) {
  const m = put(g, new THREE.CylinderGeometry(r1, r0, len, seg), mat, at); if (axis === 'x') m.rotation.z = Math.PI / 2; if (axis === 'y') m.rotation.x = Math.PI / 2; return m;
}
// a lumpy ball: an icosphere pushed by noise, its underside pressed flat (a bush, a haystack, a mound)
function lump(rad, n, seed, { sq = [1, 1, 1], flat = -0.35, amp = 0.22, detail = 3 } = {}) {
  const geo = new THREE.IcosahedronGeometry(rad, detail), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = v3().fromBufferAttribute(p, i), k = 1 + amp * (n.fbm(v.x * 1.3 / rad + seed, v.y * 1.3 / rad + v.z * 0.7 / rad + seed * 0.3) - 0.5) * 2; v.multiplyScalar(k); v.x *= sq[0]; v.y *= sq[1]; v.z *= sq[2];
    if (v.y < rad * sq[1] * flat) v.y = rad * sq[1] * flat - (v.y - rad * sq[1] * flat) * 0.3; p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); return geo;
}
// a hanging cloth: a grid hung from its top edge at a Blender point, soft folds across, a swing about y for a sleeve
function cloth(g, mat, { at, w, h, folds = 2.2, amp = 0.025, phase = 0, swing = 0, topZ = null, nu = 14, nv = 10 }) {
  const pos = [], uv = [], ind = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, t = j / nv, x = (u - 0.5) * w, z = -t * h, y = amp * Math.sin((u * folds + phase) * 2 * Math.PI) * (0.25 + 0.75 * t) - 0.01 * t;
    const xr = x * Math.cos(swing) + z * Math.sin(swing), zr = -x * Math.sin(swing) + z * Math.cos(swing), top = topZ ? topZ(at[0] + xr) - at[2] : 0;
    const q = B(at[0] + xr, at[1] + y, at[2] + zr + top * (1 - t * 0.6)); pos.push(q.x, q.y, q.z); uv.push(u, 1 - t);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ind.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ind); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m;
}
// every piece's bounds measured and set: origin at the bottom centre
function settle(g) { g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g, true), c = b.getCenter(v3()); for (const ch of g.children) ch.position.sub(v3(c.x, b.min.y, c.z)); return g; }

// ---------------------------------------------------------------- materials
const wood = (key = 'w', o = {}) => paintMat(`a1p:wood:${key}`, woodMap({ n: o.n || 5, seed: o.seed || 13 }), { color: o.color || [1, 1, 1], rough: 0.9, side: o.side });
const woodGrey = () => wood('grey', { color: [0.82, 0.78, 0.74], seed: 21 });
const iron = () => paintMat('a1p:iron', null, { color: [0.3, 0.3, 0.34], rough: 0.5 });
const rope = () => paintMat('a1p:rope', null, { color: [0.68, 0.55, 0.36], rough: 0.95 });
const DS = THREE.DoubleSide;
const flat = (k, c, o = {}) => paintMat(`a1p:${k}`, null, { color: c, rough: 0.85, ...o });

// ---------------------------------------------------------------- haystack
function haystack(g) {
  const n = noise2(41), r = rng(41), hm = paintMat('a1p:straw', strawMap({ seed: 15 }), { rough: 1, color: [1, 0.96, 0.86] });
  const geo = lump(1.1, n, 3, { sq: [1, 1.38, 1], flat: -0.05, amp: 0.1, detail: 4 }), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, 0);                                   // the foot rests on the ground
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 1.3) p.setY(i, y + 0.1 * (y - 1.3)); }   // a soft peak
  geo.computeVertexNormals(); const m = put(g, geo, hm, [0, 0, 0]); m.rotation.y = 0.4;
  const tuft = new THREE.ConeGeometry(0.014, 0.42, 3, 1), wisp = paintMat('a1p:wisp', null, { color: [0.82, 0.64, 0.3], rough: 1 });
  for (let i = 0; i < 44; i++) { const a = Math.PI * (1.05 + 0.9 * r()), d = 1.0 + 0.2 * r(), len = 0.5 + 0.6 * r();   // loose straw spilled at the front foot
    put(g, tuft, wisp, [Math.cos(a) * d, Math.sin(a) * d, 0.015 + 0.02 * r()], [Math.PI / 2 + (r() - 0.5) * 0.4, 0, Math.PI / 2 - a + (r() - 0.5) * 0.4], [1, len, 1]).rotation.order = 'YXZ'; }
  for (let i = 0; i < 5; i++) { const a = r() * 6.28; put(g, tuft, wisp, [Math.cos(a) * 0.05, Math.sin(a) * 0.05, 1.5], [(r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7], [2.5, 1.0, 2.5]); }   // the twist on top
}

// ---------------------------------------------------------------- fence
function fence(g) {
  const r = rng(52), pm = woodGrey(), rm = wood('rail', { n: 2, seed: 23, color: [0.95, 0.88, 0.8] });
  const xs = [-1.5, -0.75, 0, 0.75, 1.5];
  xs.forEach((x, i) => { const h = 1.0 + 0.18 * r(), rad = 0.055 + 0.015 * r(), lean = i === 3 ? 0.13 : (r() - 0.5) * 0.04;
    const post = new THREE.Group(); post.position.copy(B(x + (r() - 0.5) * 0.06, 0, 0)); post.rotation.z = lean; g.add(post);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.88, rad * 1.1, h, 9, 3), pm); body.position.y = h / 2; body.castShadow = body.receiveShadow = true; post.add(body);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.88, 9, 5, 0, 6.2832, 0, Math.PI / 2), pm); cap.position.y = h; cap.scale.y = 0.8; post.add(cap);
    const knot = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.3, rad * 0.1, 4, 8), rm); knot.position.set(0, h * 0.55, rad * 0.9); post.add(knot); });
  for (const [z, tilt, t] of [[0.88, 0.012, 0.075], [0.46, -0.015, 0.08]]) {
    const rail = box(g, [-1.62, -0.085, z - 0.045], [1.62, -0.085 + t, z + 0.045], rm, 0.5); rail.rotation.z = tilt;
    for (const e of [-1.62, 1.62]) put(g, new THREE.SphereGeometry(0.045, 6, 4), rm, [e, -0.085 + t / 2, z], [0, 0, 0], [0.6, 1, 1]); }
}

// ---------------------------------------------------------------- grave
function grave(g) {
  const n = noise2(61), earth = paintMat('a1p:earth', dirtMap({ base: [0.55, 0.42, 0.3], seed: 6 }), { rough: 1 });
  put(g, lump(0.5, n, 5, { sq: [1.0, 0.3, 0.75], flat: -0.1, amp: 0.15 }), earth, [0, 0.08, 0.0]);
  const grass = paintMat('a1p:moss', leafMap({ base: [0.35, 0.5, 0.24], seed: 19 }), { rough: 1 });
  put(g, lump(0.16, n, 9, { sq: [1.5, 0.3, 1], flat: 0, amp: 0.3, detail: 2 }), grass, [-0.42, -0.2, 0.03]);
  put(g, lump(0.12, n, 11, { sq: [1.4, 0.3, 1], flat: 0, amp: 0.3, detail: 2 }), grass, [0.4, -0.15, 0.04]);
  const st = stoneMap({ base: [0.78, 0.77, 0.74], rows: 3, cols: 2, seed: 8, moss: 1.5 }), sm = paintMat('a1p:grave-stone', st.map, { rough: 0.95 });
  const W = 0.44, Hh = 0.6, rr = W / 2, slab = new THREE.Shape();
  slab.moveTo(-W / 2, 0); slab.lineTo(W / 2, 0); slab.lineTo(W / 2, Hh - rr); slab.absarc(0, Hh - rr, rr, 0, Math.PI, false); slab.lineTo(-W / 2, 0);
  const cs = 0.045, cross = new THREE.Shape(), arm = [[-cs, 0.0], [cs, 0.0], [cs, 0.18], [0.1, 0.18], [0.1, 0.28], [cs, 0.28], [cs, 0.4], [-cs, 0.4], [-cs, 0.28], [-0.1, 0.28], [-0.1, 0.18], [-cs, 0.18]];
  cross.moveTo(...arm[0]); for (const q of arm.slice(1)) cross.lineTo(...q); cross.closePath();
  const hole = new THREE.Path(); hole.moveTo(...arm[0].map((v, i) => v + (i ? 0.1 : 0))); arm.slice(1).forEach(q => hole.lineTo(q[0], q[1] + 0.1)); hole.closePath(); slab.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(slab, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 10 });
  const bb = new THREE.Box3().setFromBufferAttribute(geo.attributes.position), uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (p.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  const s = new THREE.Mesh(geo, sm); s.rotation.y = Math.PI; s.position.copy(B(0, 0.12, 0.1)); s.rotation.z = 0.025; s.castShadow = s.receiveShadow = true; g.add(s);
  const back = new THREE.Mesh(new THREE.ShapeGeometry(cross), flat('grave-cut', [0.3, 0.27, 0.26])); back.position.set(0, 0.2, -0.12 - 0.04); g.add(back);
  const mossP = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 5), grass); mossP.scale.set(1.6, 0.9, 0.3); mossP.position.copy(B(0.12, 0.105, 0.2)); g.add(mossP);
  const mossT = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 4), grass); mossT.scale.set(1.5, 0.7, 0.3); mossT.position.copy(B(-0.1, 0.108, 0.58)); g.add(mossT);
}

// ---------------------------------------------------------------- hand cart
function wheel(R, spokes = 12) {
  const w = new THREE.Group(), wm = wood('wheel', { n: 3, seed: 27, color: [0.95, 0.85, 0.72] }), im = iron();
  w.add(new THREE.Mesh(new THREE.TorusGeometry(R - 0.04, 0.035, 6, 36), wm));                // the felloe
  w.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.018, 5, 40).scale(1, 1, 1.4), im));       // the iron tyre
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.17, 10), wm); hub.rotation.x = Math.PI / 2; w.add(hub);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), im); cap.rotation.x = Math.PI / 2; w.add(cap);
  const L = R - 0.07 - 0.04;
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * Math.PI * 2, s = new THREE.Mesh(new THREE.BoxGeometry(0.03, L, 0.03), wm); s.position.set(-Math.sin(a) * (0.075 + L / 2), Math.cos(a) * (0.075 + L / 2), 0); s.rotation.z = a; w.add(s); }
  w.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return w;
}
function handCart(g) {
  const bed = wood('bed', { n: 6, seed: 29, color: [1, 0.92, 0.82] }), side = wood('side', { n: 3, seed: 31, color: [0.95, 0.85, 0.75] }), shaft = wood('shaft', { n: 2, seed: 33, color: [0.9, 0.78, 0.65] }), R = 0.5, zb = 0.5;
  box(g, [-0.5, -0.9, zb], [0.5, 0.95, zb + 0.06], bed, 0.9);                                  // the plank bed
  for (const sx of [-1, 1]) box(g, [sx * 0.5 - 0.025 + (sx > 0 ? 0 : 0), -0.9, zb + 0.06], [sx * 0.5 + 0.025, 0.95, zb + 0.34], side, 0.7);       // the side boards
  box(g, [-0.5, 0.92, zb + 0.06], [0.5, 0.97, zb + 0.34], side, 0.7);                           // the tail board
  box(g, [-0.5, -0.92, zb + 0.06], [0.5, -0.88, zb + 0.26], side, 0.7);                          // a lower front board
  for (const sx of [-1, 1]) { const a = sx * 0.56;
    const w = wheel(R); w.position.copy(B(a, 0.0, R)); w.rotation.y = Math.PI / 2; g.add(w);
    box(g, [sx * 0.5 - 0.04, -0.15, zb - 0.1], [sx * 0.5 + 0.04, 0.15, zb], shaft, 0.4);       // the axle block under the bed
    // the shaft: from the bed's back, past its front, sloping down to the ground
    const x0 = sx * 0.33, len = 2.55, sh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, len, 7), shaft);
    const a0 = B(x0, 0.85, zb - 0.03), a1 = B(x0, -1.7, 0.2); sh.position.copy(a0).add(a1).multiplyScalar(0.5);
    sh.quaternion.setFromUnitVectors(v3(0, 1, 0), a1.clone().sub(a0).normalize()); sh.castShadow = true; g.add(sh); }
  box(g, [-0.38, -1.5, 0.255], [0.38, -1.44, 0.32], shaft, 0.4);                              // the cross bar between the shafts
  cyl(g, [0, 0, R], 0.025, 0.025, 1.3, iron(), 'x', 6);                                        // the axle
  box(g, [-0.5, 0.0, 0.5 - 0.06], [0.5, 0.06, 0.5], shaft, 0.4);                              // a bed bearer
  cyl(g, [0, 0.55, zb + 0.34], 0.012, 0.012, 1.0, rope(), 'x', 4);                              // a rope laid over the tail
}

// ---------------------------------------------------------------- laundry line
function laundryLine(g) {
  const pm = wood('post', { n: 3, seed: 35, color: [0.9, 0.78, 0.66] }), L = 1.4, Z = 1.45, sag = 0.2;
  const zAt = x => Z - sag * (1 - (x / L) ** 2);
  for (const sx of [-1, 1]) { cyl(g, [sx * L, 0, Z / 2], 0.05, 0.04, Z, pm, 'z', 8); put(g, new THREE.SphereGeometry(0.043, 8, 5), pm, [sx * L, 0, Z]); box(g, [sx * L - 0.1, -0.06, Z - 0.18], [sx * L + 0.1, -0.02, Z - 0.14], pm, 0.4, [0, 0, 0]); }
  const pts = []; for (let i = 0; i <= 28; i++) { const x = -L + (2 * L * i) / 28; pts.push(B(x, 0, zAt(x))); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.012, 4), rope()));
  const tunic = once('a1p:tunic', () => texOf(canvas(128, 160, (c, w, h) => { c.fillStyle = css([0.2, 0.34, 0.74]); c.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { c.fillStyle = css([0.28, 0.44, 0.84], 1, 0.4); c.fillRect(i * 9.5, 0, 3, h); }
    c.fillStyle = css([0.9, 0.7, 0.2]); c.fillRect(0, h * 0.5, w, h * 0.11); c.strokeStyle = css(INK, 1, 0.7); c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2);
    c.fillStyle = css([0.12, 0.2, 0.5]); c.beginPath(); c.moveTo(w * 0.38, 0); c.lineTo(w * 0.5, h * 0.14); c.lineTo(w * 0.62, 0); c.fill(); })));
  const towel = once('a1p:towel', () => texOf(canvas(96, 128, (c, w, h) => { c.fillStyle = css([0.9, 0.84, 0.7]); c.fillRect(0, 0, w, h);
    for (const y of [h * 0.78, h * 0.86]) { c.fillStyle = css([0.74, 0.28, 0.24]); c.fillRect(0, y, w, 7); }
    for (let i = 0; i < 90; i++) { c.fillStyle = css([0.8, 0.72, 0.58], 1, 0.4); c.fillRect((i * 37) % w, (i * 53) % h, 6, 1.5); } c.strokeStyle = css(INK, 1, 0.6); c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2); })));
  const wm0 = () => flat('linen', [0.85, 0.78, 0.62]), tm = paintMat('a1p:tunic-m', tunic, { side: DS, rough: 1 }), wm = paintMat('a1p:towel-m', towel, { side: DS, rough: 1 }), bm = flat('beige', [0.82, 0.7, 0.52], { side: DS, rough: 1 });
  const peg = x => { box(g, [x - 0.012, -0.03, zAt(x) - 0.04], [x + 0.012, 0.03, zAt(x) + 0.03], wood('peg', { n: 1, seed: 37, color: [0.95, 0.8, 0.55] }), 0.2); };
  const hang = (mat, x, w, h, o = {}) => { cloth(g, mat, { at: [x, 0, zAt(x) - 0.01], w, h, topZ: zAt, ...o }); peg(x - w / 2 + 0.04); peg(x + w / 2 - 0.04); };
  const bs = paintMat('a1p:basket-w', strawMap({ base: [0.75, 0.55, 0.28], seed: 45 }), { rough: 1, color: [1, 0.92, 0.8], side: DS });
  put(g, new THREE.CylinderGeometry(0.3, 0.22, 0.34, 14, 1, true), bs, [0.55, -0.55, 0.17]);   // a wicker wash basket on the grass, in front
  put(g, new THREE.CircleGeometry(0.22, 12), bs, [0.55, -0.55, 0.02], [-Math.PI / 2, 0, 0]);
  put(g, new THREE.SphereGeometry(0.26, 10, 6), wm0(), [0.55, -0.55, 0.3], [0, 0, 0], [1, 0.35, 1]);   // folded linen heaped in it
  hang(tm, -0.65, 0.5, 0.72, { folds: 1.6, phase: 0.1 });
  for (const sx of [-1, 1]) cloth(g, tm, { at: [-0.65 + sx * 0.25, 0.005, zAt(-0.65 + sx * 0.25) - 0.01], w: 0.2, h: 0.36, swing: sx * 0.35, folds: 1.2, phase: 0.3, amp: 0.012, nu: 6, nv: 6 });
  hang(wm, 0.15, 0.44, 0.62, { folds: 1.8, phase: 0.4 });
  hang(bm, 0.78, 0.38, 0.48, { folds: 2.4, phase: 0.8 });
}

// ---------------------------------------------------------------- bush
function bush(g) {
  const n = noise2(71), lm = paintMat('a1p:bushleaf', leafMap({ base: [0.2, 0.38, 0.2], seed: 17 }), { rough: 0.9 }), r = rng(71);
  [[0, 0, 0.5, 0.55], [-0.5, 0.05, 0.4, 0.42], [0.5, -0.05, 0.38, 0.4], [0.05, 0.3, 0.45, 0.4]].forEach(([x, y, z, rad], i) => put(g, lump(rad, n, i * 3 + 1, { amp: 0.2, flat: -0.45 }), lm, [x, y, z + (r() - 0.5) * 0.04]));
  const dark = paintMat('a1p:bushleaf-d', leafMap({ base: [0.14, 0.28, 0.16], seed: 23 }), { rough: 0.9 });
  put(g, lump(0.45, n, 20, { sq: [1.6, 1, 1.2], flat: -0.2, amp: 0.15, detail: 2 }), dark, [0, -0.05, 0.2]);   // a dark base fills the gaps
}

// ---------------------------------------------------------------- market stall
function stall(g) {
  const wm = wood('stall', { n: 5, seed: 39, color: [1, 0.9, 0.78] }), post = wood('stallpost', { n: 3, seed: 41, color: [0.88, 0.74, 0.6] });
  const W = 2.2, D = 1.2, zf = 2.25, zb = 2.62, yf = -D / 2, yb = D / 2;
  for (const [x, y, h] of [[-W / 2, yf, zf], [W / 2, yf, zf], [-W / 2, yb, zb], [W / 2, yb, zb]]) cyl(g, [x, y, h / 2], 0.06, 0.05, h, post, 'z', 8);
  // the counter: a plank front, a top of boards, a back shelf
  box(g, [-W / 2 + 0.04, yf + 0.05, 0.05], [W / 2 - 0.04, yf + 0.1, 0.9], wm, 0.6);
  box(g, [-W / 2 + 0.04, yf + 0.1, 0.05], [W / 2 - 0.04, yf + 0.14, 0.88], post, 0.6);
  box(g, [-W / 2 - 0.02, yf - 0.1, 0.9], [W / 2 + 0.02, yf + 0.5, 0.95], wm, 0.6);
  box(g, [-W / 2 + 0.04, yb - 0.1, 0.05], [W / 2 - 0.04, yb - 0.05, 0.6], post, 0.6);
  box(g, [-W / 2 + 0.04, yf + 0.5, 0.05], [-W / 2 + 0.08, yb - 0.05, 0.5], post, 0.6);
  box(g, [-W / 2 + 0.04, yf + 0.5, 0.05], [W / 2 - 0.04, yf + 0.52, 0.06], post, 0.6);
  // the awning: stripes red and cream, hung from the back posts down over the front, sagging between the posts
  const stripe = once('a1p:stripes', () => texOf(canvas(256, 64, (c, w, h) => { const n = 8; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? css([0.93, 0.86, 0.7]) : css([0.82, 0.2, 0.18]); c.fillRect(i * w / n, 0, w / n + 1, h); c.fillStyle = css(INK, 1, 0.5); c.fillRect(i * w / n, 0, 2, h); }
    for (let i = 0; i < 70; i++) { c.fillStyle = css([0.5, 0.3, 0.2], 1, 0.12); c.fillRect((i * 41) % w, (i * 17) % h, 3, 14); } c.fillStyle = css(INK, 1, 0.5); c.fillRect(0, h - 3, w, 3); })));
  const am = paintMat('a1p:awning', stripe, { side: DS, rough: 1 }), AW = W + 0.4, yb2 = yb + 0.12, yf2 = yf - 0.55, nu = 24, nv = 8, pos = [], uv = [], ind = [], zTop = zb + 0.1, zBot = zf - 0.08;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, t = j / nv, x = (u - 0.5) * AW, sagv = -0.06 * Math.sin(Math.PI * t) * (1 - (2 * u - 1) ** 2) - 0.05 * Math.sin(u * Math.PI) * t;
    const q = B(x, yb2 + (yf2 - yb2) * t, zTop + (zBot - zTop) * t + sagv); pos.push(q.x, q.y, q.z); uv.push(u, 0.5); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ind.push(a, c, b, b, c, d); }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ag.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ag.setIndex(ind); ag.computeVertexNormals();
  const aw = new THREE.Mesh(ag, am); aw.castShadow = true; g.add(aw);
  // the scalloped front edge: a half disc hung at each stripe
  const red = flat('awn-red', [0.82, 0.2, 0.18], { side: DS, rough: 1 }), cream = flat('awn-cream', [0.9, 0.82, 0.66], { side: DS, rough: 1 }), n8 = 8, sw = AW / n8;
  for (let i = 0; i < n8; i++) { const x = (i + 0.5 - n8 / 2) * sw, sg = new THREE.Mesh(new THREE.CircleGeometry(sw / 2, 10, Math.PI, Math.PI), i % 2 ? cream : red);
    const sagE = -0.05 * Math.sin(((i + 0.5) / n8) * Math.PI);
    sg.rotation.x = 0; sg.position.copy(B(x, yf2 - 0.0, zBot + sagE - 0.0)); sg.position.y += 0; g.add(sg); const ring = new THREE.Mesh(new THREE.TorusGeometry(sw / 2, 0.006, 3, 10, Math.PI).rotateZ(Math.PI), flat('awn-ink', INK)); ring.position.copy(sg.position); g.add(ring); }
  // produce: a crate of round fruit, a basket of loaves, jars
  const crate = wood('crate', { n: 3, seed: 43, color: [1, 0.85, 0.65] }), fruits = [[0.85, 0.2, 0.15], [0.88, 0.58, 0.15], [0.9, 0.8, 0.25], [0.8, 0.28, 0.2]], r = rng(81), zc = 0.95;
  box(g, [-0.9, yf + 0.1, zc], [-0.3, yf + 0.5, zc + 0.16], crate, 0.4);
  for (let i = 0; i < 12; i++) { const gx = i % 4, gy = Math.floor(i / 4); put(g, new THREE.SphereGeometry(0.075, 8, 6), flat(`fruit${i % 4}`, fruits[i % 4], { rough: 0.6 }), [-0.82 + gx * 0.16, yf + 0.17 + gy * 0.13, zc + 0.2 + 0.015 * r()]); }
  const basket = paintMat('a1p:basket', strawMap({ base: [0.75, 0.55, 0.28], seed: 45 }), { rough: 1, color: [1, 0.92, 0.8] });
  const bk = put(g, new THREE.CylinderGeometry(0.2, 0.14, 0.2, 14, 1, true), basket, [0.15, yf + 0.28, zc + 0.12]); bk.material = basket;
  put(g, new THREE.CircleGeometry(0.14, 12), basket, [0.15, yf + 0.28, zc + 0.03], [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) put(g, new THREE.SphereGeometry(0.075, 8, 6), flat('loaf', [0.78, 0.55, 0.28], { rough: 0.8 }), [0.15 + 0.09 * Math.cos(i * 1.6), yf + 0.28 + 0.09 * Math.sin(i * 1.6), zc + 0.2], [0, 0, 0], [1.3, 1, 0.8]);
  [[0.62, [0.7, 0.3, 0.2]], [0.78, [0.5, 0.65, 0.3]], [0.94, [0.9, 0.7, 0.25]]].forEach(([x, c]) => { cyl(g, [x, yf + 0.3, zc + 0.1], 0.055, 0.055, 0.2, flat(`jar${c}`, c, { rough: 0.3 }), 'z', 10); cyl(g, [x, yf + 0.3, zc + 0.215], 0.058, 0.058, 0.03, wm, 'z', 10); });
  // a hanging sign: a board on two cords from the awning's edge
  const sign = once('a1p:sign', () => texOf(canvas(128, 80, (c, w, h) => { c.fillStyle = css([0.85, 0.66, 0.38]); c.fillRect(0, 0, w, h); c.strokeStyle = css(INK, 1, 0.8); c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6);
    c.fillStyle = css([0.82, 0.2, 0.18]); c.beginPath(); c.arc(w * 0.5, h * 0.55, 20, 0, 7); c.fill(); c.strokeStyle = css(INK, 1, 0.8); c.lineWidth = 3; c.stroke(); c.fillStyle = css([0.3, 0.55, 0.22]); c.beginPath(); c.ellipse(w * 0.56, h * 0.24, 10, 5, -0.5, 0, 7); c.fill(); })), { repeat: false });
  const sm = paintMat('a1p:signboard', sign, { rough: 0.9 }), sx = 0.55, sy = yf2 - 0.02;
  box(g, [sx - 0.3, sy - 0.02, 1.55], [sx + 0.3, sy + 0.02, 1.95], sm, 0.6);
  for (const dx of [-0.24, 0.24]) cyl(g, [sx + dx, sy, 2.07], 0.006, 0.006, 0.26, rope(), 'z', 4);
  box(g, [-W / 2 - 0.03, yb - 0.04, zb - 0.02], [W / 2 + 0.03, yb + 0.02, zb + 0.04], post, 0.4);   // the back beam under the awning
}

export const OUTDOOR = {
  'outdoor/haystack': { size: [2.26, 2.42, 1.77], make(k) { haystack(k.g); settle(k.g); } },
  'outdoor/fence': { size: [3.29, 0.16, 1.23], make(k) { fence(k.g); settle(k.g); } },
  'outdoor/grave': { size: [1.23, 0.89, 0.72], make(k) { grave(k.g); settle(k.g); } },
  'outdoor/hand-cart': { size: [1.34, 2.67, 1.04], make(k) { handCart(k.g); settle(k.g); } },
  'outdoor/laundry-line': { size: [3.0, 0.9, 1.49], make(k) { laundryLine(k.g); settle(k.g); } },
  'outdoor/bush': { size: [1.85, 1.36, 0.91], make(k) { bush(k.g); settle(k.g); } },
  'outdoor/market-stall': { size: [2.61, 1.91, 2.72], make(k) { stall(k.g); settle(k.g); } },
};
