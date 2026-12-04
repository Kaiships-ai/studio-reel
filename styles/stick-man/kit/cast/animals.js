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
