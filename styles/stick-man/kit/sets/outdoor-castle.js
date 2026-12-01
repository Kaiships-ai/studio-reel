// Outdoor castle pieces (p1q all-out lane A1, 02/12): rick's storybook castle built in volume, every stone painted.
//   tower()       a round tower: dressed stone (blocks keep their real size whatever the tower's), a corbel ring, merlons or
//                 a flared cone roof of scalloped tiles with a finial and a pennant, arched windows (lit at night)
//   squareTower() the same, square (a gate tower, a keep)
//   wall()        a curtain wall from a to b: stone, a walk, merlons along the outer edge
//   castle()      a whole castle on its hill: curtain wall, round corner towers, a tall keep crowned with turrets and spires
//   gatehouse()   rick's city gate (SH120): two round towers with grey cone caps, a crenellated gate block, a big round arch
//                 with a dressed voussoir ring, an open timber gate, two arrow-slit crosses, a crest, and four hung banners
//   banner()      a red cloth banner, gold border, a diamond chain and a medallion, hanging with a soft wave
// Blender metres (x right, y in, z up); each returns a THREE.Group with its origin at the foot centre, front to -y.
import * as THREE from 'three';
import { rng } from '#engine/rng.js';
import { stoneMap, tileMap, woodMap, paintMat, glowMat, canvas, texOf, css, INK, once } from './outdoor-paint.js';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);
// scale a geometry's uv so a map of `tile` metres keeps its size: u by su, v by sv
const uvs = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); uv.needsUpdate = true; return geo; };
const mesh = (geo, mat, at = [0, 0, 0], parent = null) => { const m = new THREE.Mesh(geo, mat); m.position.copy(B(...at)); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; };

// palettes: rick's pale grey-white gate stone, the pink sunset castle, the lavender night stone
export const PALETTES = {
  white: { stone: [0.9, 0.88, 0.84], roof: [0.52, 0.56, 0.66], trim: [0.8, 0.78, 0.74], win: [0.2, 0.16, 0.2], lit: [1, 0.72, 0.36] },
  pink: { stone: [1, 0.74, 0.76], roof: [0.5, 0.32, 0.72], trim: [0.98, 0.66, 0.7], win: [0.42, 0.24, 0.34], lit: [1, 0.74, 0.4] },
  night: { stone: [0.6, 0.6, 0.82], roof: [0.2, 0.22, 0.48], trim: [0.5, 0.5, 0.72], win: [0.12, 0.1, 0.2], lit: [1, 0.7, 0.32] },
};
const mats = (P, { seed = 7, night = false, block = [0.9, 0.42], glow = 0, fog = true } = {}) => ({
  stone: paintMat(`a1stone:${P.stone}`, stoneMap({ base: P.stone, rows: 8, cols: 4, seed }).map, { normal: stoneMap({ base: P.stone, rows: 8, cols: 4, seed }).normal, normalScale: 0.6, glow, fog }),
  trim: paintMat(`a1trim:${P.trim}`, stoneMap({ base: P.trim, rows: 4, cols: 2, seed: seed + 1 }).map, { glow, fog }),
  roof: paintMat(`a1roof:${P.roof}`, tileMap({ base: P.roof, seed: seed + 2 }), { rough: 0.7, glow, fog }),
  win: night ? glowMat(P.lit, 1.4) : paintMat(`a1win:${P.win}`, null, { color: P.win, rough: 1 }),
  wood: paintMat('a1wood', woodMap({ base: [0.52, 0.32, 0.18] })),
  dark: paintMat('a1dark', null, { color: [0.16, 0.1, 0.12], rough: 1 }),
  red: paintMat('a1red', null, { color: [0.78, 0.12, 0.12], rough: 0.8 }),
  block, // metres per stone block (w, h): 4 x 8 blocks per map tile
});

// an arched opening's outline (w wide, h tall to the arch top), as a flat shape
function archShape(w, h) { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, 0); s.closePath(); return s; }
// an arched window on a surface: a dark (or lit) arch, set 3 cm proud; yaw turns it about up (0 faces -y, the front)
function windowAt(g, M, at, yaw, w = 0.5, h = 1.0) {
  const m = new THREE.Mesh(new THREE.ShapeGeometry(archShape(w, h), 6), M.win); m.position.copy(B(...at)); m.rotation.y = yaw; g.add(m); return m;
}

// ---------------------------------------------------------------- towers
export function tower({ r = 2, h = 12, roof = 'cone', roofH = null, crenel = roof !== 'cone', P = PALETTES.white, M = null, windows = 3, flag = true, seed = 1, night = false, lean = 0 } = {}) {
  M ||= mats(P, { night, seed }); const g = new THREE.Group(), rr = rng(seed), circ = 2 * Math.PI * r;
  mesh(uvs(new THREE.CylinderGeometry(r, r * 1.04, h, Math.max(16, Math.round(r * 10)), 1, true), circ / (M.block[0] * 4), h / (M.block[1] * 8)), M.stone, [0, 0, h / 2], g);
  mesh(uvs(new THREE.CylinderGeometry(r * 1.1, r * 1.02, 0.5, Math.max(16, Math.round(r * 10))), circ / 2, 1), M.trim, [0, 0, h + 0.25], g);   // the corbel ring
  if (roof === 'cone') { const H = roofH ?? r * 3.2, prof = [[r * 1.22, 0], [r * 1.12, H * 0.06], [r * 0.82, H * 0.3], [r * 0.45, H * 0.62], [r * 0.12, H * 0.92], [0.02, H]];
    mesh(uvs(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), Math.max(16, Math.round(r * 10))), circ / 1.6, H / 1.4), M.roof, [0, 0, h + 0.5], g);
    mesh(new THREE.SphereGeometry(Math.max(0.08, r * 0.06), 10, 8), M.trim, [0, 0, h + 0.5 + H], g);
    if (flag) { mesh(new THREE.CylinderGeometry(0.03, 0.03, Math.max(1, r * 0.8), 6), M.dark, [0, 0, h + 0.5 + H + Math.max(0.5, r * 0.4)], g);
      const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(Math.max(0.7, r * 0.6), -0.15 * Math.max(1, r * 0.4)); f.lineTo(0, -0.3 * Math.max(1, r * 0.4)); f.closePath();
      const p = new THREE.Mesh(new THREE.ShapeGeometry(f), M.red); p.material.side = THREE.DoubleSide; p.position.copy(B(0, 0, h + 0.5 + H + Math.max(1, r * 0.8))); p.rotation.y = rr() * 6; g.add(p); } }
  else if (roof === 'cap') { const H = roofH ?? r * 1.4; mesh(uvs(new THREE.SphereGeometry(r * 1.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), circ / 1.6, H / 1.4), M.roof, [0, 0, h + 0.5], g).scale.set(1, H / (r * 1.1), 1); }
  if (crenel) { const n = Math.max(6, Math.round(circ / 1.3)); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2;
    const b = mesh(uvs(new THREE.BoxGeometry(circ / n * 0.55, 0.8, 0.45), 0.3, 0.4), M.trim, [Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05, h + 0.9], g); b.rotation.y = -a; } }
  for (let k = 0; k < windows; k++) { const a = -Math.PI / 2 + (rr() - 0.5) * 1.6, z = h * (0.3 + 0.55 * (k + rr() * 0.5) / Math.max(1, windows));
    windowAt(g, M, [Math.cos(a) * (r + 0.03), Math.sin(a) * (r + 0.03), z], Math.atan2(Math.cos(a), -Math.sin(a)), Math.min(0.6, r * 0.3), Math.min(1.2, r * 0.6)); }
  if (lean) g.rotation.z = lean;
  g.userData.a1 = 'tower'; return g;
}
export function squareTower({ w = 4, d = 4, h = 14, roof = 'crenel', roofH = null, P = PALETTES.white, M = null, windows = 2, seed = 2, night = false } = {}) {
  M ||= mats(P, { night, seed }); const g = new THREE.Group(), rr = rng(seed);
  const box = new THREE.BoxGeometry(w, h, d); uvBox(box, w, h, d, M.block); mesh(box, M.stone, [0, 0, h / 2], g);
  mesh(uvBox(new THREE.BoxGeometry(w + 0.4, 0.45, d + 0.4), w + 0.4, 0.45, d + 0.4, [0.6, 0.45]), M.trim, [0, 0, h + 0.22], g);
  if (roof === 'crenel') { for (const [ax, L, o] of [[0, w, -d / 2], [0, w, d / 2], [1, d, -w / 2], [1, d, w / 2]]) { const n = Math.max(2, Math.round(L / 1.1));
    for (let i = 0; i < n; i++) { const t = -L / 2 + (i + 0.5) * L / n, at = ax ? [o * 1.02 + (o > 0 ? 0.1 : -0.1), t, h + 0.85] : [t, o * 1.02 + (o > 0 ? 0.1 : -0.1), h + 0.85];
      mesh(uvBox(new THREE.BoxGeometry(ax ? 0.4 : L / n * 0.55, 0.8, ax ? L / n * 0.55 : 0.4), 0.5, 0.8, 0.5, [0.6, 0.45]), M.trim, at, g); } } }
  else { const H = roofH ?? Math.max(w, d) * 1.4, c = new THREE.ConeGeometry(Math.max(w, d) * 0.78, H, 4, 1, true); c.rotateY(Math.PI / 4); uvs(c, Math.max(w, d) * 3 / 1.6, H / 1.4); mesh(c, M.roof, [0, 0, h + 0.45 + H / 2], g); }
  for (let k = 0; k < windows; k++) windowAt(g, M, [(rr() - 0.5) * w * 0.5, -d / 2 - 0.03, h * (0.35 + 0.45 * k / Math.max(1, windows))], 0, Math.min(0.55, w * 0.14), Math.min(1.1, w * 0.28));
  g.userData.a1 = 'tower'; return g;
}
// a box's uv in metres of the block map (each face u along its width, v along its height)
function uvBox(geo, w, h, d, block) {
  const uv = geo.attributes.uv, tw = block[0] * 4, th = block[1] * 8;   // faces: +x, -x, +y, -y, +z, -z (three axes) -> sizes
  const S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * S[f][0] / tw, uv.getY(i) * S[f][1] / th); }
  uv.needsUpdate = true; return geo;
}
// ---------------------------------------------------------------- walls
export function wall({ a = [-5, 0], b = [5, 0], h = 6, t = 1.6, crenel = true, P = PALETTES.white, M = null, seed = 3, night = false } = {}) {
  M ||= mats(P, { night, seed }); const g = new THREE.Group(), L = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
  mesh(uvBox(new THREE.BoxGeometry(L, h, t), L, h, t, M.block), M.stone, [0, 0, h / 2], g);
  if (crenel) { const n = Math.max(2, Math.round(L / 1.1)); for (let i = 0; i < n; i++) mesh(uvBox(new THREE.BoxGeometry(L / n * 0.55, 0.85, 0.4), 0.5, 0.85, 0.4, [0.6, 0.45]), M.trim, [-L / 2 + (i + 0.5) * L / n, -t / 2 + 0.2, h + 0.42], g); }
  g.position.copy(B((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0)); g.rotation.y = yaw; g.userData.a1 = 'wall'; return g;
}

// ---------------------------------------------------------------- a whole castle on its hill
// at: the foot centre; s: overall scale (1 = a curtain 40 m wide); P: palette; spires: how many tall turrets crown the keep
export function castle({ at = [0, 0, 0], s = 1, P = PALETTES.pink, night = false, seed = 31, spires = 7, yaw = 0, glow = 0, fog = true } = {}) {
  const r = rng(seed), M = mats(P, { night, seed, block: [0.9 * s, 0.42 * s], glow, fog }), g = new THREE.Group(); g.name = 'a1-castle';
  const W = 40 * s, D = 26 * s, Hw = 8 * s;
  // the curtain: four walls, round towers on the corners and midway along the front
  for (const [p, q] of [[[-W / 2, -D / 2], [W / 2, -D / 2]], [[W / 2, -D / 2], [W / 2, D / 2]], [[W / 2, D / 2], [-W / 2, D / 2]], [[-W / 2, D / 2], [-W / 2, -D / 2]]]) g.add(wall({ a: p, b: q, h: Hw, t: 1.4 * s, P, M, night }));
  for (const [x, y, k] of [[-W / 2, -D / 2, 1], [W / 2, -D / 2, 1], [W / 2, D / 2, 0.9], [-W / 2, D / 2, 0.9], [-W / 6, -D / 2, 0.8], [W / 6, -D / 2, 0.8]]) {
    const t = tower({ r: 2.6 * s * k, h: (12 + 4 * r()) * s * k, roof: 'cone', roofH: 9 * s * k, P, M, seed: Math.floor(r() * 999), night, windows: 2 }); t.position.copy(B(x, y, 0)); g.add(t); }
  // the gate between the two front towers: a dark arch
  const gate = new THREE.Mesh(new THREE.ShapeGeometry(archShape(4 * s, 5.5 * s), 8), M.dark); gate.position.copy(B(0, -D / 2 - 0.72 * s, 0)); g.add(gate);
  // the keep: a tall block crowned by a cluster of turrets and spires, the tallest in the middle
  const kp = squareTower({ w: 14 * s, d: 10 * s, h: 22 * s, roof: 'crenel', P, M, windows: 4, seed: seed + 5, night }); kp.position.copy(B(0, 3 * s, 0)); g.add(kp);
  const hall = squareTower({ w: 22 * s, d: 8 * s, h: 13 * s, roof: 'hip', roofH: 5 * s, P, M, windows: 5, seed: seed + 6, night }); hall.position.copy(B(-4 * s, 6 * s, 0)); g.add(hall);
  for (let i = 0; i < spires; i++) { const t = i / Math.max(1, spires - 1), x = (t - 0.5) * 16 * s + (r() - 0.5) * 2 * s, mid = 1 - Math.abs(t - 0.5) * 2;
    const tw = tower({ r: (1.1 + 0.9 * r()) * s, h: (20 + 22 * mid + 6 * r()) * s, roof: 'cone', roofH: (7 + 5 * mid) * s, P, M, seed: Math.floor(r() * 999), night, windows: 3 });
    tw.position.copy(B(x, (r() - 0.3) * 8 * s, 0)); g.add(tw); }
  g.position.copy(B(...at)); g.rotation.y = yaw; g.userData.a1 = 'castle'; return g;
}

// ---------------------------------------------------------------- banners (cloth): red field, gold border, diamonds, a medallion
function bannerMap({ field = [0.72, 0.1, 0.12], gold = [0.96, 0.74, 0.3], seed = 3 } = {}) {
  return once(`banner:${field}:${gold}:${seed}`, () => texOf(canvas(128, 512, (g, w, h) => {
    g.fillStyle = css(field); g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,0.25)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = css(gold); g.lineWidth = 7; g.strokeRect(10, 6, w - 20, h - 40);
    g.lineWidth = 5; g.beginPath(); g.arc(w / 2, 90, 28, 0, 7); g.stroke(); g.beginPath(); g.arc(w / 2, 90, 14, 0.4, 5.8); g.stroke();   // the medallion (a coiled dragon)
    g.fillStyle = css(gold); for (let y = 170; y < h - 70; y += 56) { g.beginPath(); g.moveTo(w / 2, y - 16); g.lineTo(w / 2 + 14, y); g.lineTo(w / 2, y + 16); g.lineTo(w / 2 - 14, y); g.closePath(); g.fill(); }
    g.fillStyle = css(field, 0.8); g.beginPath(); g.moveTo(0, h - 34); g.lineTo(w / 2, h); g.lineTo(w, h - 34); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.globalCompositeOperation = 'destination-out'; g.fill(); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = css(INK, 1, 0.7); g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, h - 34); g.lineTo(w / 2, h); g.lineTo(w, h - 34); g.lineTo(w, 0); g.stroke();
  }), { repeat: false }));
}
export function banner({ w = 1.2, h = 4.4, seed = 3, wave = 0.06, field, gold } = {}) {
  const geo = new THREE.PlaneGeometry(w, h, 6, 12), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -wave * Math.sin(x / w * Math.PI * 2 + y * 1.3) - 0.05 * Math.cos(x / w * Math.PI)); }
  geo.computeVertexNormals(); geo.translate(0, -h / 2, 0);
  const m = new THREE.MeshStandardMaterial({ map: bannerMap({ field, gold, seed }), transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 }); m.userData.a1 = true;
  const g = new THREE.Group(), b = new THREE.Mesh(geo, m); b.castShadow = true; g.add(b);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, w + 0.3, 6), paintMat('a1gold', null, { color: [0.85, 0.62, 0.22], rough: 0.4 })); rod.rotation.z = Math.PI / 2; g.add(rod);
  g.userData.a1 = 'banner'; return g;   // the rod at the origin, the cloth hangs down; face -y
}

// a crest: a red shield with a gold rim and a crown above, on a pale plaque (the gate's)
function crestMap() {
  return once('crest-a1', () => texOf(canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#e9e2d6'; g.fillRect(0, 0, w, h); g.strokeStyle = css(INK, 1, 0.8); g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#d6a640'; g.beginPath(); g.moveTo(90, 70); g.lineTo(100, 40); g.lineTo(115, 62); g.lineTo(128, 34); g.lineTo(141, 62); g.lineTo(156, 40); g.lineTo(166, 70); g.closePath(); g.fill(); g.lineWidth = 3; g.stroke();
    g.fillStyle = '#c42a28'; g.beginPath(); g.moveTo(78, 80); g.lineTo(178, 80); g.lineTo(178, 140); g.quadraticCurveTo(178, 200, 128, 222); g.quadraticCurveTo(78, 200, 78, 140); g.closePath(); g.fill(); g.strokeStyle = '#d6a640'; g.lineWidth = 7; g.stroke();
    g.strokeStyle = '#f0c860'; g.lineWidth = 6; g.beginPath(); g.arc(128, 145, 26, 0.2, 5.6); g.stroke(); g.beginPath(); g.arc(128, 145, 10, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(110,140,200,0.8)'; g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 60, 110); g.quadraticCurveTo(128 + s * 100, 150, 128 + s * 70, 200); g.stroke(); }
  }), { repeat: false }));
}

// ---------------------------------------------------------------- the city gate (SH120)
// gate opening w x h (to the arch top); the block between the towers is W wide, H tall; towers r, Ht; arch centred on x = 0, front at y = 0
export function gatehouse({ w = 5.2, h = 7, W = 14, H = 13, D = 6, r = 3.4, Ht = 17, P = PALETTES.white, seed = 41, night = false, open = 0.9 } = {}) {
  const M = mats(P, { night, seed }), g = new THREE.Group(); g.name = 'a1-gatehouse';
  // the gate block as an extruded shape with the arch cut through it
  const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath(); s.holes.push(new THREE.Path(archShape(w, h).getPoints(24)));
  const ex = new THREE.ExtrudeGeometry(s, { depth: D, bevelEnabled: false, curveSegments: 24 }); const uv = ex.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (M.block[0] * 4), uv.getY(i) / (M.block[1] * 8));
  const blk = new THREE.Mesh(ex, M.stone); blk.position.copy(B(0, D, 0)); blk.castShadow = blk.receiveShadow = true; g.add(blk);   // extruded along three +z (Blender -y): from y = D to y = 0
  // the voussoir ring round the arch: wedge stones, a keystone
  const vs = 15; for (let i = 0; i <= vs; i++) { const a = Math.PI * i / vs, R = w / 2 + 0.35, cx = Math.cos(a) * R, cz = h - w / 2 + Math.sin(a) * R;
    const st = mesh(uvBox(new THREE.BoxGeometry(0.62, i === Math.round(vs / 2) ? 0.95 : 0.7, 0.3), 0.6, 0.7, 0.3, [0.5, 0.25]), M.trim, [cx, -0.12, cz], g); st.rotation.z = a - Math.PI / 2; }
  for (const sx of [-1, 1]) for (let z = 0.4; z < h - w / 2; z += 0.75) mesh(uvBox(new THREE.BoxGeometry(0.6, 0.68, 0.3), 0.6, 0.68, 0.3, [0.5, 0.25]), M.trim, [sx * (w / 2 + 0.33), -0.12, z], g);
  // the passage's floor and the timber gate leaves, swung open into the passage
  for (const sx of [-1, 1]) { const leaf = new THREE.Group(); leaf.position.copy(B(sx * w / 2, 0.4, 0)); g.add(leaf);
    const lw = w / 2 - 0.05, lh = h - 0.2, l = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, 0.14), paintMat('a1gatewood', woodMap({ base: [0.46, 0.28, 0.16], n: 6, seed: 17 }), { repeat: [1, 1] }));
    l.position.set(-sx * lw / 2, lh / 2, 0); leaf.add(l); for (const z of [0.9, lh - 1.2]) { const st = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.12, 0.18), M.dark); st.position.set(-sx * lw / 2, z, 0); leaf.add(st); }
    leaf.rotation.y = -sx * open * Math.PI / 2; }
  // merlons along the block's top front and back
  for (const y of [0, D - 0.4]) { const n = Math.round(W / 1.15); for (let i = 0; i < n; i++) mesh(uvBox(new THREE.BoxGeometry(W / n * 0.56, 0.95, 0.42), 0.6, 0.95, 0.42, [0.5, 0.25]), M.trim, [-W / 2 + (i + 0.5) * W / n, y - 0.05 + 0.2, H + 0.47], g); }
  mesh(uvBox(new THREE.BoxGeometry(W + 0.3, 0.35, 0.5), W, 0.35, 0.5, [0.6, 0.45]), M.trim, [0, -0.1, H - 0.15], g);   // a string course
  // two arrow-slit crosses and the crest
  for (const sx of [-1, 1]) { mesh(new THREE.BoxGeometry(0.16, 1.3, 0.05), M.dark, [sx * W * 0.3, -0.03, H * 0.72], g); mesh(new THREE.BoxGeometry(0.7, 0.16, 0.05), M.dark, [sx * W * 0.3, -0.03, H * 0.74], g); }
  const cr = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), paintMat('a1crest', crestMap(), { rough: 0.8 })); cr.position.copy(B(0, -0.04, H * 0.74)); cr.rotation.y = 0; g.add(cr);
  // the towers either side, their fronts a little proud of the block
  for (const sx of [-1, 1]) { const t = tower({ r, h: Ht, roof: 'cone', roofH: r * 1.5, crenel: true, P, M, windows: 2, seed: seed + (sx > 0 ? 3 : 4), night, flag: false }); t.position.copy(B(sx * (W / 2 + r * 0.55), D * 0.35, 0)); g.add(t);
    const bn = banner({ w: 1.3, h: 5.6, seed: 3 }); bn.position.copy(B(sx * (W / 2 + r * 0.2), D * 0.35 - r * 0.94 - 0.1, H * 0.78)); g.add(bn); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.a1 = 'gatehouse'; return g;
}

// ---------------------------------------------------------------- a thick stone wall pierced by an arched opening (a cell window, SH160)
// the opening w wide, its arch springing at `spring` (z) so its top is spring + w/2; the wall W x H, `thick` deep, front at y = 0;
// a ring of wedge voussoirs and a keystone round the arch, dressed jamb stones down both sides, a sill
export function archWall({ w = 2.9, spring = 3.9, W = 9, H = 8, thick = 1.0, P = PALETTES.night, seed = 51, night = true, sill = true } = {}) {
  const M = mats(P, { night, seed }), g = new THREE.Group(); g.name = 'a1-archwall';
  const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath();
  s.holes.push(new THREE.Path(archShape(w, spring + w / 2).getPoints(28)));
  const ex = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 28 }), uv = ex.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (M.block[0] * 4), uv.getY(i) / (M.block[1] * 8));
  const wl = new THREE.Mesh(ex, M.stone); wl.position.copy(B(0, thick, 0)); g.add(wl);
  const n = 13; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n, R = w / 2 + 0.24, st = mesh(uvBox(new THREE.BoxGeometry(0.5, i === Math.round(n / 2) ? 0.7 : 0.48, 0.16), 0.5, 0.5, 0.16, [0.4, 0.22]), M.trim, [Math.cos(a) * R, -0.08, spring + Math.sin(a) * R], g); st.rotation.z = a - Math.PI / 2; }
  for (const sx of [-1, 1]) for (let z = 0.25; z < spring; z += 0.55) mesh(uvBox(new THREE.BoxGeometry(0.46, 0.5, 0.16), 0.46, 0.5, 0.16, [0.4, 0.22]), M.trim, [sx * (w / 2 + 0.23), -0.08, z], g);
  if (sill) mesh(uvBox(new THREE.BoxGeometry(w + 0.8, 0.22, thick + 0.3), w + 0.8, 0.22, thick + 0.3, [0.5, 0.25]), M.trim, [0, thick / 2 - 0.15, 0.11], g);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.a1 = 'archwall'; return g;
}
// cell bars: a grid of rough timber bars (rick's are wood) with iron straps and rivets across, in an arched opening w x (spring + w/2)
export function bars({ w = 2.9, spring = 3.9, n = 6, straps = [0.9, 2.2, 3.5], seed = 52 } = {}) {
  const g = new THREE.Group(), r = rng(seed), wood = paintMat('a1barwood', woodMap({ base: [0.4, 0.26, 0.17], n: 2, seed: 18 })), iron = paintMat('a1iron', null, { color: [0.26, 0.26, 0.3], rough: 0.5 });
  const top = x => spring + Math.sqrt(Math.max(0, (w / 2) ** 2 - x * x));
  for (let i = 0; i < n; i++) { const x = -w / 2 + w * (i + 0.5) / n, L = top(x) + 0.1, b = new THREE.Mesh(new THREE.BoxGeometry(0.11 + 0.02 * r(), L, 0.11), wood); b.position.copy(B(x, 0, L / 2)); b.rotation.z = (r() - 0.5) * 0.02; g.add(b); }
  for (const z of straps) { const half = Math.sqrt(Math.max(0, (w / 2) ** 2 - Math.max(0, z - spring) ** 2)), L = 2 * (z > spring ? half : w / 2), s = new THREE.Mesh(new THREE.BoxGeometry(L, 0.09, 0.05), iron); s.position.copy(B(0, -0.08, z)); g.add(s);
    for (let i = 0; i < n; i++) { const x = -w / 2 + w * (i + 0.5) / n; if (Math.abs(x) < L / 2) { const rv = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), iron); rv.position.copy(B(x, -0.11, z)); g.add(rv); } } }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.a1 = 'bars'; return g;
}

// ---------------------------------------------------------------- an arcaded wing (a palace courtyard side, SH070)
// a long two-storey building from a to b (its front to the right of a->b), an arcade of round arches at the foot, a row of
// windows above, a cornice and a slate hip roof; banners hang between the arches every `every` bays
export function arcade({ a = [0, 0], b = [40, 0], h = 9, d = 7, bay = 3.2, P = PALETTES.white, seed = 61, night = false, every = 2 } = {}) {
  const M = mats(P, { night, seed }), g = new THREE.Group(), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / bay)), bw = L / n;
  const s = new THREE.Shape(); s.moveTo(-L / 2, 0); s.lineTo(L / 2, 0); s.lineTo(L / 2, h); s.lineTo(-L / 2, h); s.closePath();
  for (let i = 0; i < n; i++) { const x = -L / 2 + bw * (i + 0.5), w = bw * 0.62, hole = archShape(w, h * 0.42); hole.getPoints(10).forEach(() => {}); s.holes.push(new THREE.Path(hole.getPoints(14).map(p => new THREE.Vector2(p.x + x, p.y))));
    const win = new THREE.Path(archShape(bw * 0.3, h * 0.2).getPoints(8).map(p => new THREE.Vector2(p.x + x, p.y + h * 0.58))); s.holes.push(win); }
  const ex = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false, curveSegments: 10 }), uv = ex.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (M.block[0] * 4), uv.getY(i) / (M.block[1] * 8));
  const front = new THREE.Mesh(ex, M.stone); front.castShadow = front.receiveShadow = true; g.add(front);
  // the dark inside behind the arches and windows, the body, the cornice and the roof
  mesh(new THREE.BoxGeometry(L, h - 0.2, 0.1), M.win, [0, 1.2, h / 2 - 0.1], g).rotation.set(0, 0, 0);
  mesh(uvBox(new THREE.BoxGeometry(L, h, d - 1.4), L, h, d - 1.4, M.block), M.stone, [0, 1.4 + (d - 1.4) / 2, h / 2], g);
  mesh(uvBox(new THREE.BoxGeometry(L + 0.6, 0.45, d + 0.4), L + 0.6, 0.45, d + 0.4, [0.5, 0.25]), M.trim, [0, d / 2 - 0.3, h + 0.22], g);
  const rf = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4), M.roof); rf.scale.set((L + 0.6) / Math.SQRT2 * 1.0, 3.2, (d + 0.6) / Math.SQRT2); rf.position.copy(B(0, d / 2 - 0.3, h + 0.45 + 1.6)); g.add(rf);
  for (let i = 0; i < n; i++) if (i % every === 0) { const bn = banner({ w: 0.9, h: 3.4, seed: seed + i }); bn.position.copy(B(-L / 2 + bw * i, -0.25, h * 0.86)); g.add(bn); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const wrap = new THREE.Group(); wrap.add(g); wrap.position.copy(B((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0)); wrap.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  wrap.userData.a1 = 'arcade'; return wrap;
}

// ---------------------------------------------------------------- a ring track (the jar's floor rails, SH210): a turned iron channel
// of radius r, w wide, its two lips riveted every `step` degrees; a ball rolls in its groove. Origin at the ring's centre, flat on z = 0.
export function ringTrack({ r = 2.3, w = 0.16, h = 0.07, seg = 56, rivets = 24 } = {}) {
  // the rivets are painted on the lips (the small-prop budget is 800 triangles: 7 profile faces x 2 x 56 = 784)
  const a = r - w / 2, b = r + w / 2, p = [[a, 0], [a, h], [a + 0.03, h], [a + 0.04, h * 0.35], [b - 0.04, h * 0.35], [b - 0.03, h], [b, h], [b, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  const map = texOf(canvas(256, 256, (g, W, H) => { g.fillStyle = css([0.44, 0.42, 0.46]); g.fillRect(0, 0, W, H);
    for (let k = 0; k < 40; k++) { g.fillStyle = css(k % 2 ? [0.52, 0.5, 0.54] : [0.36, 0.34, 0.38], 1, 0.35); g.fillRect(0, (k * 37) % H, W, 2); }   // brushed iron
    g.fillStyle = css([0.24, 0.22, 0.26]); g.fillRect(0, H * (1 - 5 / 7), W, H * 3 / 7 - H * 1 / 7 + 2);   // the groove, darker
    for (const v of [1.5 / 7, 5.5 / 7]) { const y = H * (1 - v); g.fillStyle = css([0.2, 0.16, 0.14]); g.beginPath(); g.arc(W / 2 + 3, y + 3, 30, 0, 7); g.fill();
      g.fillStyle = css([0.72, 0.6, 0.34]); g.beginPath(); g.arc(W / 2, y, 28, 0, 7); g.fill(); g.fillStyle = css([0.95, 0.86, 0.6]); g.beginPath(); g.arc(W / 2 - 9, y - 9, 8, 0, 7); g.fill(); } }));
  const t = new THREE.Mesh(new THREE.LatheGeometry(p, seg), paintMat('a1ringiron', map, { rough: 0.45 })); uvs(t.geometry, rivets, 1);
  t.castShadow = t.receiveShadow = true; const g = new THREE.Group(); g.add(t);
  g.userData.a1 = 'ringtrack'; return g;
}
