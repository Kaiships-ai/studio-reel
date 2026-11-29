// The figure's body as solid volumes, so arms obey physics and anatomy (Kai, 2026-11-12: "làm gì có con người nào gãi
// đầu mà tay đâm xuyên qua đầu"). Ground truths, each one rule here:
//   - two solids never share space: the head and the torso are volumes the size they are drawn, an arm is a tube as thick
//     as its ink line; a hand that reaches into a volume stops on its surface (contact), an elbow is pushed outside
//   - bones keep their length: contact moves the hand and re-solves the elbow, it never stretches the arm
//   - joints bend within a range: JOINTS (deg), from clinical range-of-motion norms (shoulder 0-180, elbow 0-145, one way)
// All positions are the figure's root space in W units (head width = 1), the space cast.js S.pose2 works in.
import * as THREE from 'three';

// Above this share of full reach a limb's joint eases toward straight, so a target inside reach is reached exactly (feet
// never slide, props stay in the hand). Legs straighten fully (a standing leg never flickers bent) and never stretch
// (cast.js ik); arms keep a soft 12 deg bend, easing over a wide range so a fast reach never snaps.
export const SOFT = { leg: 0.965, arm: 0.96 };
// how much a foot stands on the ground (0..1) from its height above it (m): fully up to 1 cm, not at all from 5 cm
export const footDown = h => Math.max(0, Math.min(1, 1 - (h - 0.01) / 0.04));
const smooth01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the hip-to-ankle distance (share of full leg length) at which the leg shows a knee flex of `flex` deg (cast.js ik)
export function legReach(flex) {
  const s = SOFT.leg, fs = 2 * Math.acos(s) * 180 / Math.PI;
  if (flex >= fs) return Math.cos(flex / 2 * Math.PI / 180);
  let a = s, b = 1;
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (fs * (1 - smooth01(s, 1, m)) > flex) a = m; else b = m; }
  return (a + b) / 2;
}
// swing is forward (cast.js armDir): flexion to 180, extension behind the body to 60 (it was the other way round, so an
// arm could swing back over the head and never reach forward past 60; Kai's run reference showed it, 2026-11-14)
export const JOINTS = { raise: [-20, 180], swing: [-60, 180], elbow: [0, 145] };
// the rest of the body's joint ranges (deg), clinical norms (AAOS): spine and neck channels as the pose gives them, hip
// / knee / ankle as measured on the solved leg. The ankle's 40 is weight-bearing (a deep squat needs ~38; 20 is the
// unloaded norm); past it the heel comes off the ground instead of the ankle bending further.
export const ROM = { bend: [-25, 80], side: [-35, 35], twist: [-45, 45], nod: [-45, 45], tilt: [-45, 45], turn: [-70, 70],
  hipFlex: [-20, 120], hipAbd: [-30, 45], knee: [0, 140], ankleDF: [-50, 40] };
// the spine and neck channels held inside their ranges; returns the pose with them clamped and how many were out
export function limitBody(Q = {}) {
  let hits = 0; const o = { ...Q };
  if (!PHYS.rom) return { Q: o, hits };
  for (const [part, keys] of [['spine', ['bend', 'side', 'twist']], ['neck', ['nod', 'tilt', 'turn']]]) {
    if (!Q[part]) continue; o[part] = { ...Q[part] };
    for (const k of keys) if (typeof Q[part][k] === 'number') { const c = clamp(Q[part][k], ROM[k]); if (c !== Q[part][k]) hits++; o[part][k] = c; }
  }
  return { Q: o, hits };
}
// segment masses as shares of the whole body (Winter, Biomechanics and Motor Control of Human Movement, table 4.1):
// a cartoon head is drawn big, but the body it moves is a person's, so balance uses a person's mass split
export const MASS = { head: 0.081, trunk: 0.497, upper: 0.028, fore: 0.022, thigh: 0.100, shank: 0.0465, foot: 0.0145 };
// the body's centre of mass from its joints (each segment's mass at its middle; head and trunk at their centres)
// K.extra: carried loads [{ p, w }] (w = the load's mass over the body's, a 25 kg bag on a 70 kg body = 0.36), so a held bag
// pulls the centre of mass toward it and balance leans the body away
export function centreOfMass(K) {
  const c = new THREE.Vector3(), mid = (a, b) => a.clone().add(b).multiplyScalar(0.5); let m = 0;
  const add = (p, w) => { c.addScaledVector(p, w); m += w; };
  for (const e of K.extra || []) if (e.w > 0) add(e.p, e.w);
  add(K.head, MASS.head); add(K.trunk, MASS.trunk);
  for (const s of [K.L, K.R]) { add(mid(s.shoulder, s.elbow), MASS.upper); add(mid(s.elbow, s.hand), MASS.fore);
    add(mid(s.hip, s.knee), MASS.thigh); add(mid(s.knee, s.ankle), MASS.shank); add(mid(s.heel || s.ankle, s.toe), MASS.foot); }
  return c.multiplyScalar(1 / m);
}
// PHYS.on = false skips the contact solve (joint ranges still hold): only for a side-by-side proof, never in a reel
export const PHYS = { on: true, rom: true, balance: true, gravity: true };
// balance (rig B4): with both soles on the ground a body stands only if its centre of mass is over the area its feet
// cover. Returns the horizontal shift (root space x, z, W) that brings it back inside, or null when it is inside or the
// body is not standing (stepping, jumping, falling are not standing). feet: [{ heel, toe, ankle }], gnd
export function balanceShift(com, feet, gnd = 0, { sole = 0.022, margin = 0.02, k: k0 } = {}) {
  // how much each foot carries the body: 1 on the ground, fading to 0 as it lifts 6 cm (a step or a jump), so the
  // correction comes and goes smoothly instead of snapping when a foot leaves the ground (k: the caller's own weight,
  // cast.js passes 1 when motion.js has eased the standing weight over frames already)
  const k = k0 ?? Math.min(...feet.map(f => Math.max(0, Math.min(1, 1 - (Math.min(f.heel.y, f.toe.y, f.ankle.y) - sole - gnd - 0.012) / 0.1))));
  if (k <= 0) return null;
  const P = feet.flatMap(f => [[f.heel.x, f.heel.z], [f.toe.x, f.toe.z], [f.ankle.x, f.ankle.z]]);
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of [...P].reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  const H = lo.slice(0, -1).concat(up.slice(0, -1)); if (H.length < 3) return null;
  const c = [com.x, com.z], cx = H.reduce((a, p) => a + p[0], 0) / H.length, cz = H.reduce((a, p) => a + p[1], 0) / H.length;
  // shrink the area by the margin so the answer lands a little inside, not on the edge
  const S = H.map(([x, z]) => { const dx = cx - x, dz = cz - z, l = Math.hypot(dx, dz) || 1, k = Math.min(margin, l * 0.5) / l; return [x + dx * k, z + dz * k]; });
  if (S.every((p, i) => cr(p, S[(i + 1) % S.length], c) >= 0)) return null;
  let best = null;
  for (let i = 0; i < S.length; i++) { const a = S[i], b = S[(i + 1) % S.length], ab = [b[0] - a[0], b[1] - a[1]], L2 = ab[0] ** 2 + ab[1] ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((c[0] - a[0]) * ab[0] + (c[1] - a[1]) * ab[1]) / L2)), q = [a[0] + ab[0] * t, a[1] + ab[1] * t], d = Math.hypot(q[0] - c[0], q[1] - c[1]);
    if (!best || d < best.d) best = { d, x: q[0] - c[0], z: q[1] - c[1] }; }
  return { d: best.d * k, x: best.x * k, z: best.z * k };
}
const clamp = (x, [a, b]) => Math.min(b, Math.max(a, x));

// FK arm channels held inside the joint ranges; returns the clamped channels and how many were out of range
export function limitArm(A = {}) {
  let hits = 0; const o = { ...A };
  for (const k of ['raise', 'swing', 'elbow']) if (typeof A[k] === 'number') { const c = clamp(A[k], JOINTS[k]); if (c !== A[k]) hits++; o[k] = c; }
  return { A: o, hits };
}

// the torso's rest shape as stacked elliptic slices (from its geometry, once): { y, cx, cz, rx, rz } in body space, W
export function torsoSlices(pos, { girth = 1, gz = 1, W, y0, n = 9 }) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < pos.length; i += 3) { const y = pos[i] / W + y0; lo = Math.min(lo, y); hi = Math.max(hi, y); }
  const S = Array.from({ length: n }, () => ({ x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }));
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i] * girth / W, y = pos[i + 1] / W + y0, z = pos[i + 2] * gz / W;
    const s = S[Math.min(n - 1, Math.floor((y - lo) / (hi - lo) * n))];
    s.x0 = Math.min(s.x0, x); s.x1 = Math.max(s.x1, x); s.z0 = Math.min(s.z0, z); s.z1 = Math.max(s.z1, z);
  }
  const step = (hi - lo) / n;
  return S.filter(s => s.x1 > s.x0).map((s, i) => ({ y: lo + (i + 0.5) * step, cx: (s.x0 + s.x1) / 2, cz: (s.z0 + s.z1) / 2,
    rx: (s.x1 - s.x0) / 2, rz: (s.z1 - s.z0) / 2, ry: step * 0.85 }));
}

// a piece of the set (a wall, a sill): an axis-aligned box in the world (Blender metres, lo..hi) seen from the figure's
// root space (W): toW / fromW carry a point between the two, k = world metres per W unit. The same test / push as a body
// volume, so a hand (and a held prop) that reaches into a wall stops on its face, the nearest one, like it stops on the
// belly. kind 'set': solveArm treats it like any volume.
// ledge (m): a surface to rest on (a sill, a counter): a point less than that far under its top leaves upward, onto it,
// whichever face is nearer (a hand reaching down past a sill's edge lands on the sill, not on the wall's far face)
export function worldBox(lo, hi, toW, fromW, k, kind = 'set', ledge = 0) {
  const out = (w, m) => { const d = [w[0] - lo[0] + m, hi[0] + m - w[0], w[1] - lo[1] + m, hi[1] + m - w[1], w[2] - lo[2] + m, hi[2] + m - w[2]];
    if (d.some(x => x <= 0)) return null; let i = 0; for (let j = 1; j < 6; j++) if (d[j] < d[i]) i = j;
    if (ledge && d[5] < ledge + m) i = 5; return { depth: d[i], i }; };
  const N = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];
  const dirL = (pL, nW) => { const a = toW(pL), b = fromW([a[0] + nW[0] * 0.01, a[1] + nW[1] * 0.01, a[2] + nW[2] * 0.01]); return b.sub(pL).normalize(); };
  return {
    kind, lo, hi,
    // a held prop (an oriented box in root space, W) against this piece: its world extent tested as a box, not by sample
    // points (a crate's corners stepped over a 14 cm wall: it went through, Move_PushHeavy_Loop in ep01's room). It leaves
    // toward the body that holds it (`from`, root space: a thin wall never pushes it out the far side), along the
    // horizontal axis that takes least, or up onto the top when that takes less than the ledge (or 5 cm); null when clear
    // or when the body itself stands inside the piece's footprint
    boxPush({ c, q, h }, from) {
      const P = []; for (let i = 0; i < 8; i++) P.push(toW(new THREE.Vector3(i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]).applyQuaternion(q).add(c)));
      const pl = [0, 1, 2].map(i => Math.min(...P.map(p => p[i]))), ph = [0, 1, 2].map(i => Math.max(...P.map(p => p[i])));
      if ([0, 1, 2].some(i => ph[i] <= lo[i] || pl[i] >= hi[i])) return null;
      const fw = toW(from), opts = [];
      for (const i of [0, 1]) { if (fw[i] <= lo[i]) opts.push([i, -1, ph[i] - lo[i]]); else if (fw[i] >= hi[i]) opts.push([i, 1, hi[i] - pl[i]]); }
      const top = hi[2] - pl[2]; if (top < Math.max(ledge, 0.05)) opts.push([2, 1, top]);
      if (!opts.length) return null;
      const [i, sg, amt] = opts.reduce((a, b) => (b[2] < a[2] ? b : a)), e = amt * 1.0005 + 0.002;
      const a = fromW([0, 0, 0]), b = fromW([N[2 * i + (sg > 0 ? 1 : 0)][0] * e, N[2 * i + (sg > 0 ? 1 : 0)][1] * e, N[2 * i + (sg > 0 ? 1 : 0)][2] * e]);
      return { depth: amt / k, push: b.sub(a) };
    },
    test(p, margin = 0) { const w = toW(p), h = out(w, margin * k); return h ? { depth: h.depth / k, n: dirL(p, N[h.i]) } : null; },
    push(p, margin = 0) { const w = toW(p), h = out(w, margin * k); if (!h) return null; const n = N[h.i], e = h.depth * 1.0005;
      return fromW([w[0] + n[0] * e, w[1] + n[1] * e, w[2] + n[2] * e]); },
  };
}

// where a captured elbow sticks out to, as an ik pole (root space, W): its offset from the middle of its own shoulder-hand
// line. A near straight arm (under 0.1 W off its line, ~25 deg of flex) has no side of its own, so it eases onto a
// person's resting one: out, a little down, back (cast.js S.pose's default). tools/run/mocap_contact.mjs and mocap_reach.mjs
// bake it into their tables, so the hand going onto ik keeps the capture's own elbow
export function elbowSide(off, side) {
  const n = new THREE.Vector3(side === 'L' ? -0.6 : 0.6, -0.2, -0.75).normalize(), w = Math.max(0, Math.min(1, (off.length() - 0.02) / 0.08)), s = w * w * (3 - 2 * w);
  return off.clone().normalize().multiplyScalar(s).addScaledVector(n, 1 - s);
}
// an ellipsoid volume: centre c, orientation q, radii r; depth of a point inside (0 outside) and the outward normal
export function ellipsoid(c, q, r, kind) {
  const qi = q.clone().invert(), l = new THREE.Vector3();
  return {
    kind, c, q, r,
    test(p, margin = 0) {
      l.copy(p).sub(c).applyQuaternion(qi);
      const R = r.map(x => x + margin), s = Math.hypot(l.x / R[0], l.y / R[1], l.z / R[2]);
      if (s >= 1) return null;
      const depth = s < 1e-6 ? Math.min(...R) : l.length() * (1 / s - 1);
      const n = new THREE.Vector3(l.x / (R[0] * R[0]), l.y / (R[1] * R[1]), l.z / (R[2] * R[2]));
      if (n.lengthSq() < 1e-12) n.set(0, 0, 1);
      return { depth, n: n.normalize().applyQuaternion(q) };
    },
    // the nearest way out, continuous in p: a head pushes a point straight out from its centre; a torso slice pushes
    // it out sideways in the slice's own plane (the torso is a stack of slices, so a hand slides over the belly at its
    // own height instead of popping over the top of a slice). Returns the point on the surface, or null if p is outside.
    push(p, margin = 0) {
      l.copy(p).sub(c).applyQuaternion(qi);
      const R = r.map(x => x + margin);
      if (Math.hypot(l.x / R[0], l.y / R[1], l.z / R[2]) >= 1) return null;
      if (kind === 'torso') {
        // out from a point 0.8 of the depth behind the centre: a hand in front of the spine always leaves by the front
        // (where arms work), so a target crossing the middle does not flip the hand to the other side
        const bz = -0.8 * R[2], dx = l.x / R[0], dz = (l.z - bz) / R[2];
        // walk out along (dx, dz) from the back point to the ellipse x^2 + z^2 = 1 (scaled): solve |b + t d| = 1
        const B0 = bz / R[2], a2 = dx * dx + dz * dz;
        if (a2 < 1e-12) { l.x = 0; l.z = R[2]; }
        else { const bq = 2 * B0 * dz, cq = B0 * B0 - 1, t = (-bq + Math.sqrt(bq * bq - 4 * a2 * cq)) / (2 * a2); l.x = t * dx * R[0]; l.z = (B0 + t * dz) * R[2]; }
      } else { const s = Math.max(1e-6, Math.hypot(l.x / R[0], l.y / R[1], l.z / R[2])); l.multiplyScalar(1 / s); }
      return l.clone().multiplyScalar(1.0005).applyQuaternion(q).add(c);
    },
  };
}

// What the figure wears on its head (hair, a cap, a hat), as a solid a held prop stops on as it does on the skull (the
// guard's cap reaches 3.6 cm past the skull all round and its peak 0.55 m ahead: a pistol baked 3 cm off the skull went
// through the cap while the check read 0 cm, Hot Money ep01 SH172 frames 72-88). Built once in head space (metres: x,
// y up, z ahead; the skull's half sizes ha, hb, ha) from the worn meshes' vertices:
//   crown: what hugs the head (hair, a cap's crown), as how far out it reaches in each direction from the head's centre,
//          in skull radii (1 = the skull)
//   sheet: what sticks out thin (a peak, a brim: geometry.userData.sheet), as balls of its half thickness over its surface
//          (one direction from the centre passes along a brim, so the crown's measure would fill the space under it)
const SHELL_LAT = 24, SHELL_LON = 48, CELL = 0.02;
const shellBin = (x, y, z) => { const s = Math.hypot(x, y, z) || 1, la = Math.min(SHELL_LAT - 1, Math.floor((Math.asin(Math.max(-1, Math.min(1, y / s))) / Math.PI + 0.5) * SHELL_LAT));
  const lo = Math.min(SHELL_LON - 1, Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 0.5) * SHELL_LON)); return la * SHELL_LON + lo; };
const cellKey = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
export const shellGrid = () => new Float32Array(SHELL_LAT * SHELL_LON);
// a crown vertex (head space) into a grid: it covers its own direction and the eight round it (the meshes' vertices are
// sparser than the bins). A bin keeps the farthest reach, so grids of the meshes apart, merged bin by bin, are the grid of all
export function crownAdd(grid, vx, vy, vz, ha, hb) {
  const x = vx / ha, y = vy / hb, z = vz / ha, s = Math.hypot(x, y, z); if (s <= 1) return;
  const b = shellBin(x, y, z), la = Math.floor(b / SHELL_LON), lo = b % SHELL_LON;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = la + i; if (a < 0 || a >= SHELL_LAT) continue; const k = a * SHELL_LON + (lo + j + SHELL_LON) % SHELL_LON; if (s > grid[k]) grid[k] = s; }
}
// crown: vertices (THREE.Vector3, head space), added to grid (one with meshes already binned in it); sheets: triangles
// [[a, b, c], ...] (head space); half: a sheet's half thickness
export function headWear(crown, sheets, ha, hb, { half = 0.01, step = 0.01, grid = shellGrid() } = {}) {
  for (const v of crown) crownAdd(grid, v.x, v.y, v.z, ha, hb);
  const balls = new Map(); let n = 0;
  for (const [a, b, c] of sheets) { const u = b.clone().sub(a), v = c.clone().sub(a), m = Math.max(1, Math.ceil(Math.max(u.length(), v.length(), c.distanceTo(b)) / step));
    for (let i = 0; i <= m; i++) for (let j = 0; i + j <= m; j++) { const p = a.clone().addScaledVector(u, i / m).addScaledVector(v, j / m), k = cellKey(p.x, p.y, p.z);
      if (!balls.has(k)) balls.set(k, []); balls.get(k).push(p); n++; } }
  return grid.some(x => x > 1) || n ? { grid, balls, half: half + step / 2, ha, hb } : null;
}
// the worn solid as a volume on the head's ellipsoid (its centre c, orientation q, radii r, root space W)
export function wearVolume(c, q, r, wear, kind = 'hat') {
  const qi = q.clone().invert(), l = new THREE.Vector3(), h = new THREE.Vector3(), k = wear.ha / r[0];   // metres a W unit of this head
  return {
    kind, c, q, r,
    test(p, margin = 0) {
      l.copy(p).sub(c).applyQuaternion(qi);
      const x = l.x / r[0], y = l.y / r[1], z = l.z / r[2], s = Math.hypot(x, y, z), out = wear.grid[shellBin(x, y, z)], m = s > 1e-6 ? margin * s / l.length() : 0;
      let best = out && s < out + m ? { depth: s < 1e-6 ? out * Math.min(...r) : l.length() * ((out + m) / s - 1), n: l.clone().normalize().applyQuaternion(q) } : null;
      h.set(x * wear.ha, y * wear.hb, z * wear.ha);
      const R = wear.half + margin * k;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let t = -1; t <= 1; t++) {
        for (const b of wear.balls.get(cellKey(h.x + i * CELL, h.y + j * CELL, h.z + t * CELL)) || []) { const d = h.distanceTo(b); if (d >= R) continue;
          const depth = (R - d) / k; if (!best || depth > best.depth) { const nv = h.clone().sub(b); best = { depth, n: new THREE.Vector3(nv.x / wear.ha * r[0], nv.y / wear.hb * r[1], nv.z / wear.ha * r[2]).normalize().applyQuaternion(q) }; } } }
      return best;
    },
  };
}

// the deepest point of an arm (shoulder sh -> elbow -> hand) inside any volume. Near the shoulder the upper arm is
// inside the torso by construction (the shoulder sits in it), so the torso only tests its outer half.
const _p = new THREE.Vector3();
export function armPenetration(sh, elbow, hand, vols, { limb = 0.023, handR = 0.05 } = {}) {
  let worst = null;
  const probe = (a, b, t0, n, seg, r) => {
    for (let i = 0; i <= n; i++) {
      const t = n ? t0 + (1 - t0) * i / n : 1; _p.copy(a).lerp(b, t);
      for (const v of vols) {
        // the upper arm's first half against the trunk or the head: the shoulder is fixed to them and moving the arm cannot
        // clear it (this figure's big head, nodded down over a bend, overlaps the shoulder's root: the solve then stepped the
        // fist out 9.6 cm, its whole range, for an overlap no arm can leave)
        if ((v.kind === 'torso' || v.kind === 'head') && seg === 'upper' && t < 0.5) continue;
        const h = v.test(_p, seg === 'hand' ? handR : r);
        if (h && (!worst || h.depth > worst.depth)) worst = { ...h, seg, kind: v.kind, t };
      }
    }
  };
  probe(sh, elbow, 0.25, 6, 'upper', limb); probe(elbow, hand, 0, 8, 'fore', limb); probe(hand, hand, 0, 0, 'hand', limb);
  return worst;
}

// contact solve, from first principles and stateless (a pure function of the wanted pose, so neighbouring frames get
// neighbouring answers):
//   1. reach: the elbow folds at most JOINTS.elbow[1], so the hand comes no closer to the shoulder than dMin
//   2. the hand: a hand inside a volume goes to that volume's nearest surface (push), repeated while volumes overlap
//   3. the elbow: the bones keep their length, so the elbow lies on a circle round the shoulder-hand line; it stays on
//      the wanted side when it can, else turns round that line by the smallest angle (5 deg steps) that clears the body
//   4. if no small turn (at most 15 deg) clears it, the hand steps 2 cm out toward this arm's own side and front (an arm
//      cannot reach deep across its own body) and 3 is tried again, at most STEPS times; then any turn; then the arm that
//      overlaps least (a hand flung a metre out to a straight arm, as 40 steps did, popped the elbow 70 deg in a frame)
//   keep (the hand is on a target: an ik grip, a held prop): at the target itself every elbow turn is tried before the
//      hand may step off it (a hand on a bag handle or a window sill stays there; the elbow finds another way round)
// gap = how far the hand ended from where it was wanted (W): never hidden, shot.mjs reports it per frame
// how many 2 cm steps the hand may take off its target before the arm settles for the least overlap
const STEPS = 8;
export function solveArm({ sh, elbow, hand, pole, l, vols, ik, flex, limb, handR, out = new THREE.Vector3(1, 0, 0.3), keep = false }) {
  const before = armPenetration(sh, elbow, hand, vols, { limb, handR });
  const dMin = 2 * l * Math.cos(JOINTS.elbow[1] / 2 * Math.PI / 180), o = out.clone().normalize();
  if (!before && hand.distanceTo(sh) >= dMin) return { elbow: elbow.clone(), hand: hand.clone(), flex, pen0: 0, pen: 0, limits: 0, moved: false, gap: 0 };
  let H = hand.clone(), limits = 0;
  const reach = () => { const dv = H.clone().sub(sh), d = dv.length(); if (d >= dMin) return false; H = sh.clone().addScaledVector(d > 1e-6 ? dv.normalize() : o, dMin); limits = 1; return true; };
  const place = () => { for (let i = 0; i < 6; i++) { let moved = reach();
      for (const v of vols) { const q = v.push(H, handR, o); if (q) { H.copy(q); moved = true; } }
      if (!moved) return; } };
  // the wanted elbow's own side of the shoulder-hand line, so an arm that needs no turn keeps exactly the elbow it was
  // given (an IK pole is not the same plane as the FK elbow: using it made the elbow jump at the first touch)
  const a0 = hand.clone().sub(sh).normalize(), e0 = elbow.clone().sub(sh), P0 = e0.addScaledVector(a0, -e0.dot(a0));
  if (P0.lengthSq() < 1e-9) P0.copy(pole.lengthSq() > 1e-9 ? pole : o); P0.normalize();
  let best = null, least = null;
  for (let tries = 0; tries <= STEPS && !best; tries++) {
    place();
    const ax = H.clone().sub(sh).normalize();
    let w0 = null;
    for (let k = 0; k <= ((keep && tries === 0) || tries === STEPS ? 72 : 6); k++) {
      const P = P0.clone().applyAxisAngle(ax, (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 5 * Math.PI / 180), r = ik(sh, H, l, P);
      const w = armPenetration(sh, r.joint, r.end, vols, { limb, handR });
      if (!w) { best = r; break; }
      if (!k) w0 = w;
      if (!least || w.depth < least.d) least = { r, d: w.depth };
    }
    // a gripping hand (keep: on an ik target or holding a prop) that no elbow turn clears stays on its grip: the arm that
    // goes in least, the hand where it holds (this figure's big head beside arms reaching forward to push or lift: the
    // fists stepped 9.6 cm off the crate, the elbows flipping between frames); the overlap is reported (pen)
    if (!best && keep && tries === 0) break;
    // no small turn clears it: the hand steps out of what the arm is in, along that surface's normal by the overlap (at
    // most 2 cm a step; toward its own side and front where the normal points back into the body, or across it). A fixed
    // 2 cm toward the side and front, whatever the arm touched, took 8 steps to clear a forearm 2 cm inside the trunk of a
    // body lying down, and the elbow opened 19 deg in a frame (Trans_LieDown_Once frame 44)
    if (!best && tries < STEPS) { const n = w0?.n, d = w0 ? Math.min(0.02, w0.depth + 0.004) : 0.02;
      H.addScaledVector(n && n.dot(o) > -0.2 ? n : o, d); }
  }
  // nothing clears it within STEPS: the arm that goes in least (not a straight arm flung out: that reads as a pop)
  const r = best || least.r, after = best ? null : armPenetration(sh, r.joint, r.end, vols, { limb, handR });
  return { elbow: r.joint, hand: r.end, flex: r.flex, pen0: before ? before.depth : 0, pen: after ? after.depth : 0, limits, moved: true, gap: r.end.distanceTo(hand) };
}

// a carried prop against the body (rig K5): the prop as an oriented box { c, q, h: half sizes } in the figure's root
// space (W), the legs as segments [[a, b], ...] (thighs, shins: a tube of radius limb) and the trunk and head as volumes.
// Returns the deepest overlap and the move that takes the prop out of it ({ depth, push }), or null when it is clear.
// The prop never pushes the body: the hand that holds it moves (cast.js re-solves that arm and reports the hand's gap).
export function propPush({ c, q, h }, segs, vols, { limb = 0.023, n = 6, from = new THREE.Vector3(0, 1.5, 0), step = 0.02 / 0.6 } = {}) {
  const qi = q.clone().invert(); let best = null;
  const take = (depth, push, kind = 'body') => { if (depth > 1e-5 && (!best || depth > best.depth)) best = { depth, push, kind }; };
  // the set's pieces as boxes (worldBox boxPush): the prop stops on a wall, the hands holding it stay on it
  for (const v of vols) if (v.boxPush) { const r = v.boxPush({ c, q, h }, from); if (r) take(r.depth, r.push, 'set'); }
  for (const [a, b] of segs) for (let i = 0; i <= n; i++) {
    const l = a.clone().lerp(b, i / n).sub(c).applyQuaternion(qi), L = [l.x, l.y, l.z];
    const e = L.map((x, k) => h[k] + limb - Math.abs(x)); if (e.some(x => x <= 0)) continue;
    const k = e.indexOf(Math.min(...e)), d = new THREE.Vector3(); d.setComponent(k, -(Math.sign(L[k]) || 1) * e[k]);
    take(e[k], d.applyQuaternion(q));                                             // the box leaves by its nearest face, away from the leg
  }
  for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) for (const sz of [-1, 0, 1]) {
    const p = new THREE.Vector3(sx * h[0], sy * h[1], sz * h[2]).applyQuaternion(q).add(c);
    for (const v of vols) { if (v.boxPush || v.kind === 'hat') continue; const t = v.test(p); if (t) take(t.depth, t.n.clone().multiplyScalar(t.depth), v.kind); }
  }
  // what the head wears is thin (a peak 2 cm thick): its test samples the box's surface every `step` (2 cm), where the 27
  // points above, half the box apart, let a pistol's barrel cross a cap's peak between two of them
  const wear = vols.filter(v => v.kind === 'hat'); if (!wear.length) return best;
  const N = h.map(x => Math.max(2, Math.ceil(2 * x / step))), at = (k, i) => -h[k] + 2 * h[k] * i / N[k];
  for (let i = 0; i <= N[0]; i++) for (let j = 0; j <= N[1]; j++) for (let k = 0; k <= N[2]; k++) {
    if (i && i < N[0] && j && j < N[1] && k && k < N[2]) continue;
    const p = new THREE.Vector3(at(0, i), at(1, j), at(2, k)).applyQuaternion(q).add(c);
    for (const v of wear) { const t = v.test(p); if (t) take(t.depth, t.n.clone().multiplyScalar(t.depth), v.kind); }
  }
  return best;
}
