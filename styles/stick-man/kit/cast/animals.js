import * as THREE from 'three';
import { toon } from '#engine/look.js';
import { solid } from '#engine/cast.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const BULL_SCALE = 0.85, PUPIL_SHIFT = 0.022;

export function toonBull() {
  const root = new THREE.Group(), body = new THREE.Group(), T = 0.016;
  const hide = toon([0.13, 0.075, 0.065], { rough: 0.6, sheen: 0.2 }), belly = toon([0.22, 0.13, 0.10]);
  const horn = toon([0.97, 0.92, 0.80], { sheen: 0.3 }), tip = toon([0.22, 0.18, 0.16]), snout = toon([0.82, 0.58, 0.52]);
  const gold = toon([1.0, 0.75, 0.2], { sheen: 0.7, rough: 0.25 }), white = toon([1, 1, 1]), black = toon([0.05, 0.04, 0.04]);
  const sph = (r, s, mm, at, par = body) => { const geo = new THREE.SphereGeometry(r, 24, 18); geo.scale(...s); const o = solid(geo, mm, T); o.position.set(...at); par.add(o); return o; };
  root.add(body); root.scale.setScalar(BULL_SCALE);
  sph(1, [0.40, 0.40, 0.78], hide, [0, 1.0, -0.05]);
  sph(1, [0.44, 0.46, 0.46], hide, [0, 1.13, 0.48]);
  sph(1, [0.38, 0.38, 0.40], hide, [0, 1.02, -0.62]);
  sph(1, [0.30, 0.18, 0.55], belly, [0, 0.78, 0.02]);
  const neck = new THREE.Group(); neck.position.set(0, 1.18, 0.78); body.add(neck);
  sph(1, [0.30, 0.32, 0.30], hide, [0, -0.02, 0.10], neck);
  const head = new THREE.Group(); head.position.set(0, -0.05, 0.28); neck.add(head);
  sph(1, [0.25, 0.25, 0.30], hide, [0, 0, 0.12], head);
  sph(1, [0.20, 0.15, 0.15], snout, [0, -0.13, 0.36], head);
  for (const s of [-1, 1]) sph(0.028, [1, 1, 0.6], black, [s * 0.07, -0.11, 0.50], head);
  const eyes = [];
  const ring = solid(new THREE.TorusGeometry(0.06, 0.013, 8, 20), gold, 0.008); ring.position.set(0, -0.21, 0.47); head.add(ring);
  for (const s of [-1, 1]) {
    sph(0.065, [1, 1, 0.6], white, [s * 0.15, 0.08, 0.30], head);
    const pupil = sph(0.03, [1, 1, 0.6], black, [s * 0.155, 0.075, 0.345], head); eyes.push({ pupil, p0: pupil.position.clone() });
    const brow = solid(new THREE.BoxGeometry(0.13, 0.03, 0.03), tip, 0.006); brow.position.set(s * 0.14, 0.17, 0.33); brow.rotation.z = s * 0.35; head.add(brow);
    sph(1, [0.12, 0.05, 0.08], hide, [s * 0.28, 0.06, 0.02], head).rotation.z = s * 0.4;
    const pts = [V(s * 0.18, 0.12, 0.05), V(s * 0.36, 0.18, 0.08), V(s * 0.47, 0.34, 0.16), V(s * 0.44, 0.50, 0.28)];
    head.add(solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.045, 10), horn, 0.01));
    const cone = solid(new THREE.ConeGeometry(0.045, 0.1, 10), tip, 0.008); cone.position.copy(pts[3]).add(V(-s * 0.01, 0.03, 0.03)); cone.rotation.set(0.5, 0, s * 0.3); head.add(cone);
  }
  const legs = [];
  for (const [x, z, front] of [[-0.24, 0.5, 1], [0.24, 0.5, 1], [-0.24, -0.62, 0], [0.24, -0.62, 0]]) {
    const L = new THREE.Group(); L.position.set(x, 0.92, z); body.add(L);
    const u = solid(new THREE.CylinderGeometry(0.11, 0.075, 0.5, 12), hide, T); u.position.y = -0.25; L.add(u);
    const K = new THREE.Group(); K.position.y = -0.5; L.add(K);
    const lo = solid(new THREE.CylinderGeometry(0.07, 0.06, 0.36, 10), hide, T); lo.position.y = -0.18; K.add(lo);
    const hoof = solid(new THREE.CylinderGeometry(0.07, 0.085, 0.08, 10), tip, T); hoof.position.y = -0.38; K.add(hoof);
    legs.push({ L, K, front });
  }
  const tail = new THREE.Group(); tail.position.set(0, 1.18, -0.98); body.add(tail);
  const tl = solid(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), hide, 0.008); tl.position.y = -0.3; tail.add(tl);
  sph(1, [0.06, 0.1, 0.06], tip, [0, -0.62, 0], tail);
  const update = (f, { run, mov, ph, down, snort }) => {
    head.rotation.x = -0.25 * snort; head.rotation.y = 0.15 * Math.sin(f * 0.11) * (1 - mov);
    tail.rotation.z = 0.25 * Math.sin(f * 0.2 + ph * 0.5);
    const sq = 1 + 0.06 * run * Math.sin(ph * 2); body.scale.set(1 / Math.sqrt(sq), 1, sq);
    body.rotation.x = run * 0.06 * Math.sin(ph * 2) - 0.08 * run + 0.04 * down;
  };
  const look = w => { root.updateMatrixWorld(true);
    for (const e of eyes) { const q = e.pupil.parent.worldToLocal(w.clone()).sub(e.p0).normalize();
      e.pupil.position.copy(e.p0).addScaledVector(q, PUPIL_SHIFT); e.pupil.position.z = Math.max(e.pupil.position.z, e.p0.z - 0.005); } };
  return { root, body, neck, legs, tail, stride: 0.9 * BULL_SCALE, update, look, eyes };
}

export const CAT = { scale: 1.25, pupil: 0.014, sitPitch: 0.7, sitDrop: 0.1, headTurn: 0.35 };
export const SWIPE_KEYS = [[-12, 'antic'], [-2, 'cock'], [0, 'contact'], [4, 'through'], [14, 'hold'], [24, 'down']];
const SWIPE_POSE = { antic: [-0.5, 0.15, 0.05], cock: [-1.35, -0.25, 0.12], contact: [-0.75, 0.35, -0.1], through: [-0.55, 0.6, -0.15], hold: [-0.6, 0.45, -0.1], down: [0, 0, 0] };
const ease = u => u * u * (3 - 2 * u);
export function swipePose(df) {
  if (df == null || df < SWIPE_KEYS[0][0] || df > SWIPE_KEYS.at(-1)[0]) return null;
  let i = 0; while (i < SWIPE_KEYS.length - 2 && SWIPE_KEYS[i + 1][0] <= df) i++;
  const [f0, a] = SWIPE_KEYS[i], [f1, b] = SWIPE_KEYS[i + 1], u = ease(Math.min(1, Math.max(0, (df - f0) / (f1 - f0)))), A = i ? SWIPE_POSE[a] : [0, 0, 0];
  return SWIPE_POSE[b].map((v, k) => A[k] + (v - A[k]) * u);
}

export function toonCat() {
  const root = new THREE.Group(), body = new THREE.Group(), T = 0.006;
  const fur = toon([0.17, 0.17, 0.2], { rough: 0.7, sheen: 0.15 }), bib = toon([0.97, 0.95, 0.92]), pink = toon([0.95, 0.55, 0.6]);
  const iris = toon([0.78, 0.86, 0.22], { sheen: 0.5, rough: 0.3 }), black = toon([0.03, 0.03, 0.04]), white = toon([1, 1, 1]);
  const sph = (r, s, mm, at, par = body) => { const geo = new THREE.SphereGeometry(r, 22, 16); geo.scale(...s); const o = solid(geo, mm, T); o.position.set(...at); par.add(o); return o; };
  root.add(body); root.scale.setScalar(CAT.scale);
  sph(1, [0.1, 0.1, 0.19], fur, [0, 0.21, -0.03]);
  sph(1, [0.105, 0.11, 0.11], fur, [0, 0.21, -0.14]);
  sph(1, [0.08, 0.09, 0.07], bib, [0, 0.2, 0.1]);
  const neck = new THREE.Group(); neck.position.set(0, 0.27, 0.11); body.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.06, 0.04); neck.add(head);
  sph(1, [0.1, 0.088, 0.088], fur, [0, 0, 0], head);
  sph(1, [0.055, 0.035, 0.04], bib, [0, -0.035, 0.07], head);
  sph(0.012, [1.3, 0.8, 0.8], pink, [0, -0.012, 0.088], head);
  for (const s of [-1, 1]) {
    const ear = solid(new THREE.ConeGeometry(0.042, 0.075, 4), fur, T); ear.position.set(s * 0.058, 0.082, -0.005); ear.rotation.set(-0.15, Math.PI / 4, -s * 0.32); head.add(ear);
    const inner = solid(new THREE.ConeGeometry(0.024, 0.045, 4), pink, 0.003); inner.position.set(s * 0.056, 0.074, 0.012); inner.rotation.set(-0.15, Math.PI / 4, -s * 0.32); head.add(inner);
  }
  const eyes = [];
  for (const s of [-1, 1]) {
    sph(0.036, [1, 1.12, 0.55], iris, [s * 0.044, 0.016, 0.07], head);
    const pupil = sph(0.015, [0.9, 1.5, 0.5], black, [s * 0.044, 0.016, 0.088], head); eyes.push({ pupil, p0: pupil.position.clone() });
    sph(0.006, [1, 1, 0.5], white, [s * 0.036, 0.032, 0.092], head);
  }
  const legs = [];
  for (const [x, z, front] of [[-0.055, 0.1, 1], [0.055, 0.1, 1], [-0.06, -0.15, 0], [0.06, -0.15, 0]]) {
    const L = new THREE.Group(); L.position.set(x, 0.19, z); body.add(L);
    const u = solid(new THREE.CylinderGeometry(0.03, 0.024, 0.1, 10), fur, T); u.position.y = -0.05; L.add(u);
    const K = new THREE.Group(); K.position.y = -0.1; L.add(K);
    const lo = solid(new THREE.CylinderGeometry(0.022, 0.02, 0.08, 10), front ? bib : fur, T); lo.position.y = -0.04; K.add(lo);
    sph(1, [0.026, 0.016, 0.034], bib, [0, -0.085, 0.01], K);
    legs.push({ L, K, front });
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.25, -0.24); body.add(tail);
  const segs = []; let par = tail;
  for (let i = 0; i < 5; i++) { const g = new THREE.Group(); if (i) g.position.y = 0.065; par.add(g);
    const c = solid(new THREE.CylinderGeometry(0.016, 0.018, 0.07, 8), i === 4 ? bib : fur, T); c.position.y = 0.033; g.add(c); segs.push(g); par = g; }
  const hip = new THREE.Vector3(0, 0.13, -0.15), tmp = new THREE.Vector3();
  let gazeYaw = 0;
  const update = (f, { run, sit = 0, swipe = null, side = 1 }) => {
    segs.forEach((g, i) => { g.rotation.x = (i ? 0.32 : -0.5 - 0.5 * sit) - 0.25 * run * (i ? 0 : 1); g.rotation.z = 0.12 * Math.sin(f * 0.09 - i * 0.7) * (1 + sit); });
    tail.rotation.y = sit * 1.1;
    body.rotation.x = -CAT.sitPitch * sit;
    tmp.copy(hip).applyEuler(body.rotation);
    body.position.set(0, body.position.y + hip.y - tmp.y - CAT.sitDrop * sit, hip.z - tmp.z);
    if (sit > 0) for (const l of legs) {
      if (l.front) { l.L.rotation.x = l.L.rotation.x * (1 - sit) + CAT.sitPitch * sit; l.K.rotation.x *= 1 - sit; }
      else { l.L.rotation.x = l.L.rotation.x * (1 - sit) - 1.25 * sit; l.K.rotation.x = l.K.rotation.x * (1 - sit) + 2.3 * sit; }
    }
    const P = swipePose(swipe);
    if (P) { const l = legs[side < 0 ? 0 : 1]; l.L.rotation.x = CAT.sitPitch * sit + P[0]; l.L.rotation.z = side * P[1]; l.K.rotation.x = P[2]; body.rotation.z = -side * 0.08 * Math.abs(P[1]); }
    else { for (const l of legs) l.L.rotation.z = 0; body.rotation.z = 0; }
    neck.rotation.x = 0.85 * CAT.sitPitch * sit; head.rotation.y = gazeYaw;
  };
  const look = w => { root.updateMatrixWorld(true);
    const q = neck.worldToLocal(w.clone()); gazeYaw = Math.max(-CAT.headTurn, Math.min(CAT.headTurn, Math.atan2(q.x, q.z))); head.rotation.y = gazeYaw; root.updateMatrixWorld(true);
    for (const e of eyes) { const d = e.pupil.parent.worldToLocal(w.clone()).sub(e.p0).normalize();
      e.pupil.position.copy(e.p0).addScaledVector(d, CAT.pupil); e.pupil.position.z = Math.max(e.pupil.position.z, e.p0.z - 0.004); } };
  return { root, body, neck, legs, tail, stride: 0.32 * CAT.scale, update, look, eyes };
}
