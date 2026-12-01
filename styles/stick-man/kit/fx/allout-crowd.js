// A crowd of stick-man soldiers in ranks, with banners (p1q lane A3, 02/12; rick SH070 "I have the biggest army in the world":
// the plaza below the balcony packed with soldiers in blocks either side of the red road, banners standing up out of the
// ranks). Opt-in: nothing here runs unless a film calls it.
// Each soldier is the kit's own figure in miniature, not a pin: the big round cream head (W_M 0.60 m, its centre at 2.43 W),
// a grey helmet with a gold band and a red plume, grey scale armour over a red skirt, thin dark legs and arms, a spear in the
// right fist. What makes a crowd read at phone size is contrast, not detail: a light head under a mid-grey helmet over a dark
// red body, and a black ink rim round each part (an inverted hull a fixed 2.5 cm thick, so it thins with distance as rick's
// far ranks do). Parts are instanced (one draw per part, thousands of soldiers); the hull is the ink, so the crowd is left
// out of the screen ink prepass (whose shader does not place instances).
//   army(root, o)  -> { group, update(f), count, tris }   o.blocks: [{ x: [x0, x1], y: [y0, y1], dx, dy }], o.z ground height (m)
//   soldierParts() -> [{ name, geo, color, ink }]        one soldier (three axes, y up, facing +z = Blender -y), for a sheet or export
//   banner(o)      -> Mesh                                a red banner with a gold emblem, its pole; waves when update(f) is called
// Every random number comes from engine/rng.js (the seed); no other source of chance is used.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { B } from '#engine/look.js';
import { rng } from '#engine/rng.js';

const W = 0.60, HC = 2.43 * W, HA = 0.5 * W, HB = 0.5 * 0.94 * W;   // engine/cast.js W_M, HEAD_C, head half width / half height
const lin = c => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
export const ARMY_COLORS = { head: [0.9, 0.88, 0.84], helmet: [0.76, 0.78, 0.8], gold: [0.8, 0.58, 0.2], red: [0.72, 0.1, 0.08], armour: [0.6, 0.62, 0.68], dark: [0.1, 0.08, 0.09], wood: [0.44, 0.28, 0.14] };

// ---------------------------------------------------------------- one soldier, parts by colour
const at = (g, x, y, z) => g.translate(x, y, z);
const tube = (a, b, r, seg = 4) => { const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const m = A.clone().add(Bv).multiplyScalar(0.5); return g.translate(m.x, m.y, m.z); };
const strip = g => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal') x.deleteAttribute(k); return x; };
const merge = list => mergeGeometries(list.map(strip));
let PARTS = null;
export function soldierParts(C = ARMY_COLORS) {
  if (PARTS) return PARTS.map(P => ({ ...P, color: C[P.key] }));
  const head = at(new THREE.SphereGeometry(1, 11, 7).scale(HA, HB, HA * 0.96), 0, HC, 0);
  const helmet = at(new THREE.SphereGeometry(1, 11, 4, 0, Math.PI * 2, 0, Math.PI * 0.47).scale(HA + 0.018, HB + 0.03, HA + 0.018), 0, HC + 0.035, 0);
  const band = at(new THREE.TorusGeometry(HA + 0.02, 0.022, 3, 11).rotateX(Math.PI / 2), 0, HC + 0.045, 0);
  const knob = at(new THREE.SphereGeometry(0.045, 5, 3), 0, HC + HB + 0.07, 0);
  const plume = at(new THREE.ConeGeometry(0.06, 0.2, 6), 0, HC + HB + 0.19, 0);
  const torso = new THREE.LatheGeometry([[0.06, 1.3], [0.15, 1.27], [0.19, 1.15], [0.19, 0.95], [0.16, 0.8], [0.0, 0.79]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 9);
  const belt = at(new THREE.TorusGeometry(0.17, 0.022, 3, 9).rotateX(Math.PI / 2), 0, 0.84, 0);
  const skirt = at(new THREE.CylinderGeometry(0.165, 0.23, 0.32, 9, 1, true), 0, 0.68, 0);
  const legs = merge([tube([-0.07, 0.53, 0], [-0.08, 0.02, 0], 0.024), tube([0.07, 0.53, 0], [0.08, 0.02, 0], 0.024), at(new THREE.BoxGeometry(0.07, 0.04, 0.13), -0.08, 0.02, 0.03), at(new THREE.BoxGeometry(0.07, 0.04, 0.13), 0.08, 0.02, 0.03)]);
  const arms = merge([tube([-0.19, 1.2, 0], [-0.25, 0.86, 0.04], 0.024), tube([0.19, 1.2, 0], [0.26, 0.98, 0.08], 0.024)]);
  const hands = merge([at(new THREE.SphereGeometry(0.04, 5, 3), -0.25, 0.85, 0.04), at(new THREE.SphereGeometry(0.04, 5, 3), 0.26, 0.98, 0.09)]);
  const eyes = merge([at(new THREE.SphereGeometry(0.026, 4, 3).scale(1, 1.4, 0.6), -0.085, HC - 0.01, HA * 0.93), at(new THREE.SphereGeometry(0.026, 4, 3).scale(1, 1.4, 0.6), 0.085, HC - 0.01, HA * 0.93)]);
  const pole = tube([0.27, 0.05, 0.09], [0.27, 2.45, 0.09], 0.017);
  const tip = merge([at(new THREE.ConeGeometry(0.035, 0.2, 4), 0.27, 2.55, 0.09)]);
  const tassel = at(new THREE.SphereGeometry(0.045, 5, 3).scale(1, 1.4, 1), 0.27, 2.4, 0.09);
  PARTS = [
    { name: 'head', key: 'head', geo: merge([head, hands]), color: C.head, ink: true },
    { name: 'helmet', key: 'helmet', geo: merge([helmet, tip]), color: C.helmet, ink: true },
    { name: 'gold', key: 'gold', geo: merge([band, knob, belt]), color: C.gold, ink: false },
    { name: 'red', key: 'red', geo: merge([plume, skirt, tassel]), color: C.red, ink: true },
    { name: 'armour', key: 'armour', geo: merge([torso]), color: C.armour, ink: true },
    { name: 'dark', key: 'dark', geo: merge([legs, arms, eyes]), color: C.dark, ink: false },
    { name: 'wood', key: 'wood', geo: merge([pole]), color: C.wood, ink: false },
  ];
  return PARTS.map(P => ({ ...P, color: C[P.key] }));
}
// the ink: the part pushed out along its normals by t, drawn back faces only in near-black
function hullOf(geo, t) { const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * t, p.getY(i) + n.getY(i) * t, p.getZ(i) + n.getZ(i) * t); return g; }
const INK = new THREE.MeshBasicMaterial({ color: lin([0.012, 0.01, 0.014]), side: THREE.BackSide });

// ---------------------------------------------------------------- banners
const TEX = new Map();
function bannerTex(red, gold) { const k = red.join() + gold.join(); if (TEX.has(k)) return TEX.get(k);
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const c = cv.getContext('2d'), css = (x, a = 1) => `rgba(${x.map(v => Math.round(255 * v)).join(',')},${a})`;
  c.fillStyle = css(red); c.fillRect(0, 0, 128, 256);
  c.fillStyle = css(red.map(v => v * 0.7)); for (let x = 0; x < 128; x += 16) c.fillRect(x, 0, 5, 256);            // cloth folds, painted
  c.strokeStyle = css(gold); c.lineWidth = 6; c.strokeRect(9, 9, 110, 222);
  c.beginPath(); c.arc(64, 100, 30, 0, Math.PI * 2); c.fillStyle = css(gold); c.fill(); c.lineWidth = 3; c.strokeStyle = css([0.3, 0.16, 0.04]); c.stroke();
  c.fillStyle = css(red); c.beginPath(); c.moveTo(64, 78); c.lineTo(80, 108); c.lineTo(64, 100); c.lineTo(48, 108); c.closePath(); c.fill();   // a mark in the disc
  c.fillStyle = css(gold); c.beginPath(); c.moveTo(9, 231); c.lineTo(64, 251); c.lineTo(119, 231); c.closePath(); c.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; TEX.set(k, t); return t; }
// a banner: a pole (h m), a crossbar, the cloth (w x hh m) hanging from it; waves about its top edge (amp m) when update(f) runs
export function banner({ h = 4.2, w = 0.8, hh = 1.6, red = [0.66, 0.06, 0.05], gold = [0.85, 0.62, 0.2], seed = 1, amp = 0.06 } = {}) {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: lin([0.4, 0.26, 0.13]), roughness: 0.8 }), r = rng(seed);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, h, 8), wood); pole.position.y = h / 2; g.add(pole);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, w + 0.12, 6).rotateZ(Math.PI / 2), wood); bar.position.set(w / 2, h - 0.1, 0); g.add(bar);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: lin(gold), roughness: 0.4 })); knob.position.y = h + 0.04; g.add(knob);
  const geo = new THREE.PlaneGeometry(w, hh, 6, 10).translate(w / 2 + 0.03, h - 0.1 - hh / 2, 0), base = geo.attributes.position.array.slice();
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: bannerTex(red, gold), roughness: 0.85, side: THREE.DoubleSide })); g.add(cloth);
  for (const m of [pole, bar, knob, cloth]) { m.castShadow = true; m.receiveShadow = true; }
  const ph = r() * 6.28, top = h - 0.1;
  g.userData.update = f => { const p = geo.attributes.position.array; for (let i = 0; i < p.length; i += 3) { const d = top - base[i + 1], u = base[i] / w; p[i + 2] = base[i + 2] + amp * d * Math.sin(f * 0.09 + ph + u * 3 + d * 1.5); }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); };
  g.userData.update(0); return g;
}

// ---------------------------------------------------------------- the army
// blocks: rectangles of ranks in Blender metres; dx/dy: the spacing (m) across / between ranks; face: the yaw they face
// (degrees about up, 0 = toward the camera side -y); jitter: m a soldier stands off his mark; banners: { every: [k cols, k rows]
// } or a list of Blender points; scale: the figure's size (1 = the kit's adult); ink: hull thickness m (0: none)
export function army(root, o = {}) {
  const { blocks = [{ x: [2, 12], y: [8, 60], dx: 0.9, dy: 1.4 }], z = 0, face = 0, jitter = 0.06, seed = 70, scale = 1, ink = 0.025, colors = {}, shadow = false,
    banners = { every: [6, 7] }, bannerOpts = {}, keep = () => true } = o;
  const C = { ...ARMY_COLORS, ...colors }, r = rng(seed), group = new THREE.Group(); group.name = 'allout:army'; root.add(group);
  // the marks: every block's grid, a banner every k-th column and rank (the soldier on that mark carries it instead)
  const marks = [], flags = [];
  for (const b of blocks) { const nx = Math.round((b.x[1] - b.x[0]) / b.dx), ny = Math.round((b.y[1] - b.y[0]) / b.dy);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = b.x[0] + i * b.dx + (r() - 0.5) * jitter * 2, y = b.y[0] + j * b.dy + (r() - 0.5) * jitter * 2;
      if (!keep(x, y)) continue;
      if (banners?.every && i % banners.every[0] === Math.floor(banners.every[0] / 2) && j % banners.every[1] === 2) flags.push([x, y]); else marks.push([x, y, face + (r() - 0.5) * 14, scale * (0.96 + 0.08 * r()), r()]); } }
  if (Array.isArray(banners)) flags.push(...banners);
  const parts = soldierParts(C), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  let tris = 0;
  for (const P of parts) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: P.name === 'helmet' ? 0.45 : 0.8, metalness: P.name === 'helmet' ? 0.08 : 0 });
    const mesh = new THREE.InstancedMesh(P.geo, mat, marks.length), hull = ink > 0 && P.ink ? new THREE.InstancedMesh(hullOf(P.geo, ink), INK, marks.length) : null;
    marks.forEach(([x, y, yaw, sc, k], i) => { q.setFromAxisAngle(up, yaw * Math.PI / 180); s.setScalar(sc); M.compose(B(x, y, z), q, s); mesh.setMatrixAt(i, M); hull?.setMatrixAt(i, M);
      tint.copy(lin(P.color)).multiplyScalar(0.9 + 0.2 * k); mesh.setColorAt(i, tint); });
    for (const m of [mesh, hull]) if (m) { Object.assign(m.userData, { noPrepass: true, noInk: true }); m.castShadow = shadow; m.receiveShadow = false; m.frustumCulled = false; m.name = `army:${P.name}${m === hull ? ':ink' : ''}`; group.add(m); }
    tris += (P.geo.index ? P.geo.index.count : P.geo.attributes.position.count) / 3 * marks.length * (hull ? 2 : 1);
  }
  const flagMeshes = flags.map(([x, y], i) => { const b = banner({ seed: seed + i, ...bannerOpts }); b.position.copy(B(x, y, z)); b.rotation.y = face * Math.PI / 180; b.scale.setScalar(scale); group.add(b); return b; });
  const update = f => { for (const b of flagMeshes) b.userData.update(f); };
  return { group, update, count: marks.length, banners: flagMeshes.length, tris: Math.round(tris) };
}
