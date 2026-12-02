// Outdoor town (p1q all-out lane A1, 02/12): rick's storybook houses in volume, for the city behind a gate, the town below
// a castle, the rooftops seen from a cell, the roofs over a night street.
//   house()      one house: plaster walls with the gable built in (extruded, so the plaster keeps its size), dark timber
//                framing on the front, windows and a door (lit at night), a tiled gable roof with an overhang, a chimney
//   town()       many houses scattered over an area on a height field, turned roughly to the lens, merged by material so a
//                town of 200 houses is a handful of draw calls
// Blender metres; a house's origin is its foot centre, front to -y.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '#engine/rng.js';
import { plasterMap, tileMap, paintMat, glowMat } from './outdoor-paint.js';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);
export const TOWN_PALETTES = {
  day: { walls: [[0.97, 0.93, 0.86], [0.95, 0.88, 0.78], [0.98, 0.95, 0.92], [0.93, 0.84, 0.74]], roofs: [[0.78, 0.36, 0.26], [0.84, 0.48, 0.3], [0.68, 0.3, 0.24], [0.42, 0.46, 0.66]], timber: [0.36, 0.22, 0.14], win: [0.28, 0.22, 0.26] },
  pink: { glow: 0.3, walls: [[1, 0.8, 0.76], [0.98, 0.72, 0.7], [1, 0.86, 0.8]], roofs: [[0.86, 0.36, 0.26], [0.78, 0.3, 0.26], [0.5, 0.34, 0.66]], timber: [0.4, 0.24, 0.2], win: [0.36, 0.22, 0.28] },
  night: { walls: [[0.5, 0.52, 0.74], [0.46, 0.48, 0.7], [0.56, 0.56, 0.78]], roofs: [[0.24, 0.26, 0.5], [0.3, 0.28, 0.52], [0.2, 0.22, 0.44]], timber: [0.16, 0.14, 0.26], win: [1, 0.7, 0.32], lit: true },
};

// the parts of one house as geometries per material key, in house space (three axes, foot centre at 0)
function houseParts({ w = 5, d = 6, h = 5, rh = 2.6, over = 0.35, timber = true, chimney = true, windows = 2, seed = 1 } = {}) {
  const r = rng(seed), P = { wall: [], roof: [], timber: [], win: [] };
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(0, h + rh); s.lineTo(-w / 2, h); s.closePath();
  const body = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); body.translate(0, 0, -d / 2); P.wall.push(body);   // gable faces front and back (three +-z)
  const L = Math.hypot(w / 2 + over, rh + over * rh / (w / 2)), ang = Math.atan2(rh, w / 2);
  for (const sx of [-1, 1]) { const g = new THREE.BoxGeometry(L, 0.18, d + 2 * over); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 2.4, uv.getY(i) * (d + 2 * over) / 2.4);
    const ex = w / 2 + over, ez = h - over * rh / (w / 2); g.rotateZ(-sx * ang); g.translate(sx * ex / 2, (h + rh + ez) / 2 + 0.1, 0); P.roof.push(g); }
  if (chimney && r() < 0.7) { const c = new THREE.BoxGeometry(0.5, rh + 0.8, 0.5); c.translate((r() - 0.5) * w * 0.4, h + rh * 0.5 + 0.4, (r() - 0.5) * d * 0.5); P.wall.push(c); }
  const fz = d / 2 + 0.03;
  if (timber) { const t = 0.16; const beam = (x0, y0, x1, y1) => { const L2 = Math.hypot(x1 - x0, y1 - y0), g = new THREE.BoxGeometry(L2, t, 0.06); g.rotateZ(Math.atan2(y1 - y0, x1 - x0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, fz); P.timber.push(g); };
    beam(-w / 2, t / 2, w / 2, t / 2); beam(-w / 2, h * 0.5, w / 2, h * 0.5); beam(-w / 2, h - t / 2, w / 2, h - t / 2); beam(-w / 2 + t / 2, 0, -w / 2 + t / 2, h); beam(w / 2 - t / 2, 0, w / 2 - t / 2, h);
    beam(-w / 2, h, 0, h + rh); beam(0, h + rh, w / 2, h); if (r() < 0.6) { beam(-w / 2, h * 0.5, -w / 6, h); beam(w / 2, h * 0.5, w / 6, h); } }
  for (let k = 0; k < windows; k++) { const x = -w / 2 + w * (k + 0.5) / windows, g = new THREE.BoxGeometry(0.55, 0.75, 0.05); g.translate(x, h * 0.72, fz + 0.01); P.win.push(g);
    if (r() < 0.6) { const g2 = new THREE.BoxGeometry(0.5, 0.65, 0.05); g2.translate(x, h * 0.25 + 0.4, fz + 0.01); P.win.push(g2); } }
  const door = new THREE.BoxGeometry(0.9, 1.7, 0.05); door.translate((r() - 0.5) * w * 0.3, 0.85, fz + 0.01); P.timber.push(door);
  const gw = new THREE.CircleGeometry(0.3, 12); gw.translate(0, h + rh * 0.45, fz + 0.01); P.win.push(gw);
  return P;
}
const matsFor = (pal, k) => ({ wall: paintMat(`a1house:${pal.walls[k % pal.walls.length]}`, plasterMap({ base: pal.walls[k % pal.walls.length], seed: 19 + k }), { repeat: [1 / 3, 1 / 3], glow: pal.glow || 0, fog: pal.fog ?? true }),
  roof: paintMat(`a1houseroof:${pal.roofs[k % pal.roofs.length]}`, tileMap({ base: pal.roofs[k % pal.roofs.length], rows: 10, cols: 8, seed: 23 + k, shape: k % 2 ? 'scale' : 'flat' }), { rough: 0.75, glow: pal.glow || 0, fog: pal.fog ?? true }),
  timber: paintMat(`a1timber:${pal.timber}`, null, { color: pal.timber, rough: 0.9 }),
  win: pal.lit ? glowMat(pal.win, 1.3) : paintMat(`a1housewin:${pal.win}`, null, { color: pal.win, rough: 1 }) });

// one geometry kind for merging: non-indexed, position, normal and uv only (an extruded body and a box differ in both)
const flat = x => { const y = x.index ? x.toNonIndexed() : x.clone(); for (const a of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(a)) y.deleteAttribute(a); return y; };
export function house({ pal = TOWN_PALETTES.day, k = 0, ...o } = {}) {
  const P = houseParts(o), M = matsFor(pal, k), g = new THREE.Group();
  for (const key of Object.keys(P)) if (P[key].length) { const m = new THREE.Mesh(mergeGeometries(P[key].map(flat)), M[key]); m.castShadow = m.receiveShadow = true; g.add(m); }
  g.userData.a1 = 'house'; return g;
}
// a town: n houses over [x0, x1] x [y0, y1] on height(x, y), turned to `face` (a point) +- jitter; avoid(x, y) leaves a spot
// clear (a road, a square); scale: house size; returns one group of merged meshes (by wall/roof colour)
export function town({ x0 = -30, x1 = 30, y0 = 20, y1 = 60, n = 60, seed = 7, height = () => 0, face = [0, -100], jitter = 0.5, pal = TOWN_PALETTES.day, avoid = () => false, scale = 1, timber = 0.6, rows = 0 } = {}) {
  const r = rng(seed), buckets = new Map(), g = new THREE.Group(); g.name = 'a1-town'; const placed = [];
  for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
    let x = x0 + (x1 - x0) * r(), y = y0 + (y1 - y0) * r(); if (rows) y = y0 + Math.round((y - y0) / rows) * rows;
    const w = (3.6 + 2.6 * r()) * scale, d = (4 + 3 * r()) * scale; if (avoid(x, y) || placed.some(([a, b, s]) => Math.abs(a - x) < (s + w) * 0.48 && Math.abs(b - y) < (s + d) * 0.42)) continue;
    placed.push([x, y, w]); i++;
    const k = Math.floor(r() * 4), P = houseParts({ w, d, h: (3.6 + 3.2 * r()) * scale, rh: (1.8 + 1.8 * r()) * scale, timber: r() < timber, seed: Math.floor(r() * 1e6), windows: w > 4.6 * scale ? 3 : 2 });
    const yaw = Math.atan2(face[0] - x, -(face[1] - y)) + (r() - 0.5) * jitter, M4 = new THREE.Matrix4().compose(B(x, y, height(x, y) - 0.05), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
    for (const key of Object.keys(P)) for (const geo of P[key]) { const bk = `${key}:${key === 'wall' || key === 'roof' ? k : 0}`; if (!buckets.has(bk)) buckets.set(bk, []); geo.applyMatrix4(M4); buckets.get(bk).push(geo.toNonIndexed ? (geo.index ? geo.toNonIndexed() : geo) : geo); }
  }
  for (const [bk, list] of buckets) { const [key, k] = bk.split(':'); const geo = mergeGeometries(list.map(flat));
    if (!geo) continue; const m = new THREE.Mesh(geo, matsFor(pal, +k)[key]); m.castShadow = m.receiveShadow = true; m.name = `a1-town-${bk}`; g.add(m); }
  g.userData.a1 = 'town'; g.userData.houses = placed.length; return g;
}
