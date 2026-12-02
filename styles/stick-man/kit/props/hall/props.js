// The turned, cut and hung hall props (p1q all-out lane A2): rick's seismoscope jar, the hall's stone (columns, arcade
// arches, wall bays, lattice and rose windows, a door), its cloth (curtains, banners, the throne hanging, the carpet), its
// lights (candelabrum, wall torch, brazier), the feast (long table, wine bowl), the camp pot, the jar's insides (pendulum,
// iron rod, ball) and a collapsed palace for the skyline. Three axes inside (y up, front +z), painted maps (paint.js),
// gold and bronze in metal (lib.js metal), flames as crossed self-lit cards named 'flame' (a film flickers them).
import * as THREE from 'three';
import { v3, mesh, lathe, extrude, boxUV, flameGeo, painted, metal, flat, glowMat, markGlow, canvas, texOf, css, once, INK } from './lib.js';
import { stoneBlocks, jarCast, velvet, hanging, carpet as carpetTex, bannerTex, latticeGlass, roseGlass, planks, flameTex, glowTex, cloth, ironTex } from './paint.js';
import { rubble } from './sculpt.js';

const GEO = new Map();
const cached = (k, f) => GEO.has(k) ? GEO.get(k) : GEO.set(k, f()).get(k);
// a lathe's UVs in metres: u round its widest girth over tileU, v along the profile's length over tileV
function latheUV(geo, pts, tileU = 1, tileV = 1) {
  const n = pts.length, seg = Math.round(geo.attributes.position.count / n) - 1, uv = geo.attributes.uv, L = [0];
  for (let j = 1; j < n; j++) L.push(L[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
  const girth = 2 * Math.PI * Math.max(...pts.map(p => p[0]));
  for (let i = 0; i <= seg; i++) for (let j = 0; j < n; j++) uv.setXY(i * n + j, (i / seg) * girth / tileU, L[j] / tileV);
  return geo;
}
const stoneMat = (key, o = {}) => painted(`stone:${key}`, () => stoneBlocks(o), { rough: 0.92, relief: 0.8 });
const gold = () => metal('gold:plain', [0.82, 0.62, 0.24], { rough: 0.3 });
const iron = () => painted('iron', () => ironTex(), { rough: 0.55 });
const flameM = () => glowMat('flame', flameTex());
const glowM = () => glowMat('glow', glowTex(), { opacity: 0.8 });
// a flame of w x h at `at` (its base), named so a film can flicker it; the prop's own bounds hold no glow (glowCards adds
// the soft halos a film wants, after the prop is placed)
function flame(g, at, w, h) {
  const f = markGlow(mesh(cached(`flame:${w}:${h}`, () => flameGeo(w, h)), flameM(), at, { name: 'flame', shadow: false })); g.add(f);
  f.userData.flame = [w, h]; return f;
}
// a soft camera-facing glow round every flame of a placed prop (k: its size against the flame)
export function glowCards(root, k = 2.6) {
  const out = []; root.updateMatrixWorld(true);
  root.traverse(f => { if (!f.userData.flame || f.userData.glowed) return; f.userData.glowed = true; const [w, h] = f.userData.flame;
    const s = markGlow(mesh(cached('glowcard', () => new THREE.PlaneGeometry(1, 1)), glowM(), [0, h * 0.45, 0], { s: [Math.max(w, h) * k, Math.max(w, h) * k, 1], name: 'flame:glow', shadow: false }));
    s.onBeforeRender = (r, sc, cam) => { s.parent.getWorldQuaternion(s.quaternion).invert().multiply(cam.quaternion); }; f.add(s); out.push(s); });
  return out;
}
// every flame of a placed prop, for a film's flicker: flames(root).forEach((f, i) => f.scale.y = 1 + 0.15 * Math.sin(t + i))
export const flames = root => { const out = []; root.traverse(o => { if (o.userData.flame) out.push(o); }); return out; };
const arch = (w, spring, { pointed = false } = {}) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, spring);
  if (pointed) { s.quadraticCurveTo(r, spring + r * 1.1, 0, spring + r * 1.5); s.quadraticCurveTo(-r, spring + r * 1.1, -r, spring); } else s.absarc(0, spring, r, 0, Math.PI, false); s.lineTo(-r, 0); return s; };
const archPath = (w, spring) => { const p = new THREE.Path(), r = w / 2; p.moveTo(-r, 0); p.lineTo(-r, spring); p.absarc(0, spring, r, Math.PI, 0, true); p.lineTo(r, 0); p.lineTo(-r, 0); return p; };

// ---------------------------------------------------------------- the jar (rick's seismoscope vessel, 2.45 m)
// rick's smooth pale grey cast: a foot ring, a broad belly, raised bands under the eight dragon heads and on the shoulder, a domed lid with a
// rolled rim, a petal frieze and a knob on a collar; relief friezes between the bands (paint.js jarCast). One wrap of the
// map round the jar, v by height, so each frieze lands between its bands.
const JAR_BODY = [[0.001, 0], [0.9, 0], [0.92, 0.03], [0.95, 0.06], [0.93, 0.1], [0.95, 0.14], [0.975, 0.45], [0.985, 0.8], [0.976, 1.02], [0.995, 1.05], [0.995, 1.1], [0.97, 1.13],
  [0.952, 1.3], [0.93, 1.42], [0.945, 1.45], [0.93, 1.49], [0.87, 1.55], [0.82, 1.6], [0.001, 1.6]];
const JAR_LID = [[0.001, 1.6], [0.88, 1.6], [0.905, 1.625], [0.9, 1.665], [0.86, 1.685], [0.8, 1.7], [0.76, 1.79], [0.66, 1.94], [0.5, 2.07], [0.3, 2.17], [0.14, 2.22], [0.15, 2.25], [0.09, 2.27],
  [0.075, 2.31], [0.13, 2.35], [0.14, 2.39], [0.1, 2.43], [0.001, 2.45]];
export const JAR = { headR: 0.94, headY: 1.32, lidY: 1.6, h: 2.45 };   // where rick's eight heads sit (a film hangs the kit dragon heads there)
const vUV = (geo, H) => { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) / H); return geo; };
export function jar(g) {
  const G = cached('jar2', () => ({ body: vUV(lathe(JAR_BODY, 40), 2.45), lid: vUV(lathe(JAR_LID, 40), 2.45) }));
  const v = y => y / 2.45, t = jarCast({ bands: [[v(0.02), v(0.11)], [v(1.02), v(1.12)], [v(1.42), v(1.5)], [v(1.6), v(1.7)], [v(2.2), v(2.28)]],
    friezes: { scroll: [v(0.18), v(0.96)], fret: [v(1.16), v(1.28)], wave: [v(1.3), v(1.4)], petal: [v(1.74), v(2.12)] } });
  const m = metal('jar:cast', [0.8, 0.8, 0.8], { map: t.map, normal: t.normal, rough: 0.55, metalness: 0.2, env: 0.6 });
  g.add(mesh(G.body, m, [0, 0, 0], { name: 'jar:body' })); g.add(mesh(G.lid, m, [0, 0, 0], { name: 'jar:lid' }));
}

// ---------------------------------------------------------------- stone: a column, an arcade arch, a wall bay
const COL = { base: [[0.001, 0.32], [0.52, 0.32], [0.53, 0.38], [0.5, 0.44], [0.46, 0.46], [0.47, 0.52], [0.43, 0.56], [0.4, 0.58], [0.001, 0.58]],
  shaft: [[0.4, 0.58], [0.395, 1.6], [0.385, 2.8], [0.37, 3.9]],
  cap: [[0.001, 3.9], [0.37, 3.9], [0.41, 3.92], [0.41, 3.98], [0.39, 4.0], [0.44, 4.12], [0.52, 4.26], [0.57, 4.36], [0.58, 4.4], [0.001, 4.4]] };
function capitalTex() {   // carved leaves round the capital's bell: pale stone leaves, inked, on a shaded ground
  return once('capital', () => texOf(canvas(512, 128, (c, w, h) => {
    c.fillStyle = css([0.5, 0.47, 0.44]); c.fillRect(0, 0, w, h);
    for (let k = 0; k < 8; k++) { const x = (k + 0.5) * w / 8; c.fillStyle = css([0.74, 0.7, 0.65]); c.strokeStyle = css(INK, 0.8); c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(x - 26, h); c.quadraticCurveTo(x - 30, h * 0.35, x, h * 0.08); c.quadraticCurveTo(x + 30, h * 0.35, x + 26, h); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(x, h * 0.15); c.lineTo(x, h); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.arc(x + s * 18, h * 0.3, 8, 0, 7); c.stroke(); } }
    c.fillStyle = css([0.84, 0.8, 0.74]); c.fillRect(0, 0, w, 10); c.strokeStyle = css(INK, 0.8); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 10); c.lineTo(w, 10); c.stroke();
  })));
}
export function column(g) {
  const G = cached('column', () => ({ base: latheUV(lathe(COL.base, 32), COL.base, 3.3, 1.2), shaft: latheUV(lathe(COL.shaft, 32), COL.shaft, 2.5, 1.2), cap: lathe(COL.cap, 32),
    plinth: boxUV(1.12, 0.32, 1.12, 1.2), abacus: boxUV(1.24, 0.2, 1.24, 1.2) }));
  const S = stoneMat('hall', { base: [0.68, 0.65, 0.62], rows: 2, cols: 2, seed: 12 }), D = stoneMat('drum', { base: [0.7, 0.67, 0.63], rows: 2, cols: 1, seed: 14, chips: false });
  const cap = painted('capital', () => ({ map: capitalTex() }), { rough: 0.9 });
  g.add(mesh(G.plinth, S, [0, 0.16, 0], { name: 'column:plinth' })); g.add(mesh(G.base, S, [0, 0, 0])); g.add(mesh(G.shaft, D, [0, 0, 0], { name: 'column:shaft' }));
  g.add(mesh(G.cap, cap, [0, 0, 0], { name: 'column:capital' })); g.add(mesh(G.abacus, S, [0, 4.5, 0], { name: 'column:abacus' }));
}
// an arch over one bay of an arcade: a spandrel wall 4 m wide with a round opening, its voussoirs proud of it
function voussoirTex() {   // wedge stones round the arch (the extrude's x/y box: the ring's centre at the bottom middle)
  return once('voussoir', () => texOf(canvas(512, 256, (c, w, h) => {
    c.fillStyle = css([0.72, 0.68, 0.63]); c.fillRect(0, 0, w, h); const cx = w / 2, cy = h;
    for (let k = 0; k <= 15; k++) { const a = Math.PI * k / 15; c.strokeStyle = css(INK, 0.75); c.lineWidth = 3; c.beginPath(); c.moveTo(cx + Math.cos(a) * w * 0.3, cy - Math.sin(a) * h * 0.6); c.lineTo(cx + Math.cos(a) * w * 0.55, cy - Math.sin(a) * h * 1.1); c.stroke();
      const b = Math.PI * (k + 0.5) / 15; c.fillStyle = k % 2 ? 'rgba(255,246,225,0.12)' : 'rgba(50,30,25,0.1)'; c.beginPath(); c.arc(cx + Math.cos(b) * w * 0.4, cy - Math.sin(b) * h * 0.78, 14, 0, 7); c.fill(); }
  })));
}
export function arcade(g) {
  const W = 4, H = 2.6, R = 1.42, D = 0.6;
  const G = cached('arcade', () => { const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(-R, 0); s.absarc(0, 0, R, Math.PI, 0, true); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.lineTo(-W / 2, 0);
    const wall = extrude(s, D, { bevel: 0.01, curve: 24 });
    const ring = new THREE.Shape(); ring.moveTo(-R - 0.34, 0); ring.absarc(0, 0, R + 0.34, Math.PI, 0, true); ring.lineTo(R, 0); ring.absarc(0, 0, R, 0, Math.PI, false); ring.lineTo(-R - 0.34, 0);
    const vs = extrude(ring, D + 0.12, { bevel: 0.02, curve: 24 });
    const cornice = boxUV(W + 0.1, 0.22, D + 0.24, 1.2);
    // UVs of the wall in metres (its blocks at the wall's own scale)
    const p = wall.attributes.position, uv = wall.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + W / 2) / 2, p.getY(i) / 2);
    return { wall, vs, cornice }; });
  g.add(mesh(G.wall, stoneMat('hall', { base: [0.68, 0.65, 0.62], rows: 2, cols: 2, seed: 12 }), [0, 0, -D / 2], { name: 'arcade:wall' }));
  g.add(mesh(G.vs, painted('voussoir', () => ({ map: voussoirTex() }), { rough: 0.9 }), [0, 0, -D / 2 - 0.06], { name: 'arcade:voussoirs' }));
  g.add(mesh(G.cornice, stoneMat('hall', { base: [0.68, 0.65, 0.62], rows: 2, cols: 2, seed: 12 }), [0, H + 0.11, 0], { name: 'arcade:cornice' }));
}
// a 4 x 4.5 m bay of the hall's side wall: cut blocks, a plinth course, a string course and a cornice, a pilaster each side
export function stoneWall(g) {
  const W = 4, H = 4.5, D = 0.5;
  const G = cached('wall', () => ({ wall: boxUV(W, H, D, 2), plinth: boxUV(W, 0.55, D + 0.16, 1.2), course: boxUV(W, 0.16, D + 0.14, 1.2), cornice: boxUV(W, 0.3, D + 0.3, 1.2), pil: boxUV(0.5, H, 0.16, 1.2) }));
  const S = stoneMat('wall', { base: [0.66, 0.63, 0.6], rows: 4, cols: 2, seed: 21 }), P = stoneMat('plinth', { base: [0.52, 0.49, 0.47], rows: 2, cols: 2, seed: 22 }), T = stoneMat('hall', { base: [0.68, 0.65, 0.62], rows: 2, cols: 2, seed: 12 });
  g.add(mesh(G.wall, S, [0, H / 2, 0], { name: 'wall:blocks' })); g.add(mesh(G.plinth, P, [0, 0.275, 0], { name: 'wall:plinth' }));
  g.add(mesh(G.course, T, [0, 3.0, 0], { name: 'wall:course' })); g.add(mesh(G.cornice, T, [0, H - 0.15, 0], { name: 'wall:cornice' }));
  for (const sx of [-1, 1]) g.add(mesh(G.pil, T, [sx * (W / 2 - 0.25), H / 2, D / 2 + 0.08], { name: 'wall:pilaster' }));
}
// a tall round-headed window: a stone surround, a sill, leaded glass lit from behind (self-lit: a night film keeps it warm)
export function latticeWindow(g, { cool = false } = {}) {
  const w = 1.1, spring = 1.75, F = 0.2;
  const G = cached('window', () => { const outer = arch(w + 2 * F, spring); outer.holes.push(archPath(w, spring));
    return { frame: extrude(outer, 0.3, { bevel: 0.02, curve: 20 }), glass: new THREE.ShapeGeometry(arch(w, spring), 20), sill: boxUV(w + 2 * F + 0.16, 0.12, 0.42, 1.2), mull: new THREE.BoxGeometry(0.05, spring + w / 2, 0.05) }; });
  const gb = G.glass; { const p = gb.attributes.position, uv = gb.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / (spring + w / 2)); }
  g.add(mesh(G.frame, stoneMat('hall', { base: [0.68, 0.65, 0.62], rows: 2, cols: 2, seed: 12 }), [0, 0.12, -0.15], { name: 'window:frame' }));
  const glass = new THREE.MeshBasicMaterial({ map: latticeGlass({ cool }), toneMapped: false }); glass.userData.noToon = true; glass.userData.light = true;
  g.add(markGlow(mesh(G.glass, glass, [0, 0.12, 0.1], { name: 'window:glass' })));
  g.add(mesh(G.sill, stoneMat('plinth', { base: [0.52, 0.49, 0.47], rows: 2, cols: 2, seed: 22 }), [0, 0.06, 0.02], { name: 'window:sill' }));
  g.add(mesh(G.mull, flat('window:bar', [0.3, 0.28, 0.27], { rough: 0.5 }), [0, 0.12 + (spring + w / 2) / 2, 0.11], { name: 'window:mullion' }));
}
// a round rose window, 2.4 m: a stone ring, red / blue / gold glass with stone tracery
export function roseWindow(g) {
  const R = 1.2;
  const G = cached('rose', () => { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI * 2, false); const hole = new THREE.Path(); hole.absarc(0, 0, R - 0.18, 0, Math.PI * 2, true); s.holes.push(hole);
    const glass = new THREE.CircleGeometry(R - 0.17, 48); return { ring: extrude(s, 0.3, { bevel: 0.03, curve: 40 }), glass }; });
  g.add(mesh(G.ring, stoneMat('hall', { base: [0.68, 0.65, 0.62], rows: 2, cols: 2, seed: 12 }), [0, R, -0.15], { name: 'rose:ring' }));
  const glass = new THREE.MeshBasicMaterial({ map: roseGlass(), toneMapped: false, transparent: true, alphaTest: 0.1 }); glass.userData.noToon = true; glass.userData.light = true;
  g.add(markGlow(mesh(G.glass, glass, [0, R, 0.1], { name: 'rose:glass' })));
}
// an arched double door of oak planks: iron strap hinges, studs, ring pulls, in a stone surround (3.3 m)
export function door(g) {
  const w = 2.0, spring = 2.3, F = 0.28;
  const G = cached('door', () => { const outer = arch(w + 2 * F, spring); outer.holes.push(archPath(w, spring));
    const half = sx => { const s = new THREE.Shape(), r = w / 2; s.moveTo(0, 0); s.lineTo(sx * r, 0); s.lineTo(sx * r, spring); s.absarc(0, spring, r, sx > 0 ? 0 : Math.PI, Math.PI / 2, sx < 0); s.lineTo(0, 0); return s; };
    return { frame: extrude(outer, 0.4, { bevel: 0.03, curve: 10 }), L: extrude(half(-1), 0.1, { bevel: 0.01, curve: 8 }), R: extrude(half(1), 0.1, { bevel: 0.01, curve: 8 }),
      strap: new THREE.BoxGeometry(0.86, 0.08, 0.025), stud: new THREE.SphereGeometry(0.022, 6, 4), ring: new THREE.TorusGeometry(0.08, 0.014, 5, 10) }; });
  g.add(mesh(G.frame, stoneMat('hall', { base: [0.68, 0.65, 0.62], rows: 2, cols: 2, seed: 12 }), [0, 0, -0.2], { name: 'door:frame' }));
  const wood = painted('door:planks', () => planks({ base: [0.42, 0.25, 0.12], n: 5, seed: 83 }), { rough: 0.75 }), I = iron();
  for (const [geo, sx] of [[G.L, -1], [G.R, 1]]) { g.add(mesh(geo, wood, [sx * 0.004, 0, 0.02], { name: 'door:leaf' }));
    for (const y of [0.45, 1.3, 2.15]) { g.add(mesh(G.strap, I, [sx * 0.5, y, 0.135], { name: 'door:strap' })); for (let k = 0; k < 4; k++) g.add(mesh(G.stud, I, [sx * (0.18 + k * 0.22), y, 0.15])); }
    g.add(mesh(G.ring, I, [sx * 0.16, 1.25, 0.16], { name: 'door:ring' })); }
}

// ---------------------------------------------------------------- cloth: curtain, banner, wall hanging, carpet
// a red velvet curtain 1.6 x 4.4 m in deep folds, a scalloped valance with a gold fringe at its head
export function curtain(g) {
  const W = 1.6, H = 4.4, folds = 6;
  const G = cached('curtain', () => { const geo = new THREE.PlaneGeometry(W, H, folds * 8, 10), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), t = (y + H / 2) / H; p.setZ(i, 0.09 * (1.15 - 0.35 * t) * Math.sin((x / W + 0.5) * folds * Math.PI * 2) + 0.03 * (1 - t)); p.setX(i, x * (1 + 0.06 * (1 - t))); }
    geo.computeVertexNormals(); geo.translate(0, H / 2, 0);
    const val = new THREE.PlaneGeometry(W + 0.12, 0.5, 40, 2), q = val.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), u = (x / (W + 0.12) + 0.5) * 4; if (y < 0) q.setY(i, y + 0.12 * (1 - Math.abs(Math.sin(u * Math.PI)))); q.setZ(i, 0.04 * Math.sin(u * Math.PI * 2)); }
    val.computeVertexNormals(); return { geo, val }; });
  const m = painted('velvet', () => velvet({ folds }), { rough: 0.8, side: THREE.DoubleSide, relief: 0.8 });
  const v = painted('velvet:valance', () => velvet({ folds: 12, fringe: true, seed: 33 }), { rough: 0.8, side: THREE.DoubleSide });
  g.add(mesh(G.geo, m, [0, 0, 0], { name: 'curtain:drape' })); g.add(mesh(G.val, v, [0, H - 0.2, 0.17], { name: 'curtain:valance' }));
  g.add(mesh(cached('rail', () => new THREE.CylinderGeometry(0.035, 0.035, W + 0.3, 10).rotateZ(Math.PI / 2)), gold(), [0, H + 0.02, 0.1], { name: 'curtain:rail' }));
}
// a red banner 1.0 x 3.0 m with a gold rampant dragon, a swallowtail foot, a gilt rod with finials
export function banner(g) {
  const W = 1.0, H = 3.0;
  const G = cached('banner', () => {   // a tessellated plane cut to the swallowtail, its folds displaced
    const t = new THREE.PlaneGeometry(W, H, 16, 24), tp = t.attributes.position, tuv = t.attributes.uv;
    for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), y = tp.getY(i) + H / 2, cut = Math.abs(x) / (W / 2) * 0.34; if (y < cut - 1e-3) tp.setY(i, cut - H / 2); tp.setZ(i, 0.05 * Math.sin((x / W + 0.5) * Math.PI * 3) * (1 - y / H * 0.6)); }
    t.computeVertexNormals(); t.translate(0, H / 2, 0); for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tp.getX(i) / W + 0.5, tp.getY(i) / H * (592 / 640) + 48 / 640);
    return t; });
  g.add(mesh(G, painted('banner', () => ({ map: bannerTex() }), { rough: 0.85, side: THREE.DoubleSide }), [0, 0, 0], { name: 'banner:cloth' }));
  g.add(mesh(cached('brod', () => new THREE.CylinderGeometry(0.03, 0.03, W + 0.24, 10).rotateZ(Math.PI / 2)), gold(), [0, H + 0.03, 0.02], { name: 'banner:rod' }));
  for (const sx of [-1, 1]) g.add(mesh(cached('fin', () => new THREE.SphereGeometry(0.055, 10, 8)), gold(), [sx * (W / 2 + 0.14), H + 0.03, 0.02]));
}
// the throne wall hanging, 2.6 x 3.4 m: red with a gold lattice of fleurs-de-lis, a gilt rail and tassels
export function wallHanging(g) {
  const W = 2.6, H = 3.4;
  const G = cached('hanging', () => { const t = new THREE.PlaneGeometry(W, H, 24, 8), p = t.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.035 * Math.sin((p.getX(i) / W + 0.5) * Math.PI * 8)); t.computeVertexNormals(); t.translate(0, H / 2, 0); return t; });
  g.add(mesh(G, painted('hanging', () => ({ map: hanging() }), { rough: 0.85, side: THREE.DoubleSide }), [0, 0, 0], { name: 'hanging:cloth' }));
  g.add(mesh(cached('hrail', () => new THREE.CylinderGeometry(0.05, 0.05, W + 0.4, 12).rotateZ(Math.PI / 2)), gold(), [0, H + 0.03, 0.12], { name: 'hanging:rail' }));
  for (const sx of [-1, 1]) { g.add(mesh(cached('hfin', () => new THREE.SphereGeometry(0.08, 10, 8)), gold(), [sx * (W / 2 + 0.22), H + 0.03, 0.12]));
    g.add(mesh(cached('tassel', () => new THREE.ConeGeometry(0.05, 0.24, 8)), gold(), [sx * (W / 2 - 0.05), -0.1, 0.04], { rot: [0, 0, 0] })); }
}
// the hall runner, 2.4 x 6 m, 2 cm thick: blue field, red border with a gold diamond chain, a red medallion (rick's SH110)
export function carpet(g) {
  g.add(mesh(cached('carpet', () => new THREE.BoxGeometry(2.4, 0.02, 6)), painted('carpet', () => ({ map: carpetTex() }), { rough: 0.95 }), [0, 0.01, 0], { name: 'carpet:rug' }));
}

// ---------------------------------------------------------------- lights: candelabrum, wall torch, brazier
const candle = () => flat('candle', [0.86, 0.82, 0.7], { rough: 0.6 });
export function candelabrum(g) {
  const stem = [[0.001, 0], [0.24, 0], [0.26, 0.03], [0.2, 0.06], [0.07, 0.1], [0.05, 0.18], [0.09, 0.24], [0.04, 0.3], [0.03, 0.8], [0.065, 0.86], [0.03, 0.92], [0.03, 1.3], [0.07, 1.36], [0.05, 1.42], [0.001, 1.42]];
  const G = cached('candelabrum', () => ({ stem: lathe(stem, 20), cup: lathe([[0.001, 0], [0.03, 0], [0.06, 0.03], [0.065, 0.045], [0.04, 0.04], [0.001, 0.04]], 14), wax: new THREE.CylinderGeometry(0.022, 0.024, 0.2, 10), foot: new THREE.SphereGeometry(0.05, 8, 6) }));
  const M = gold(), arms = [];
  g.add(mesh(G.stem, M, [0, 0, 0], { name: 'candelabrum:stem' }));
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; g.add(mesh(G.foot, M, [Math.cos(a) * 0.22, 0.03, Math.sin(a) * 0.22], { s: [1.2, 0.7, 1.2] })); }
  const top = 1.42;
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3, cur = new THREE.QuadraticBezierCurve3(v3(0, top - 0.06, 0), v3(x * 1.05, top - 0.1, z * 1.05), v3(x, top + 0.12, z));
    arms.push(mesh(cached(`arm${k}`, () => new THREE.TubeGeometry(cur, 10, 0.016, 6, false)), M, [0, 0, 0]));
    g.add(mesh(G.cup, M, [x, top + 0.11, z])); g.add(mesh(G.wax, candle(), [x, top + 0.25, z], { name: 'candle' })); flame(g, [x, top + 0.35, z], 0.05, 0.11); }
  g.add(mesh(G.cup, M, [0, top, 0])); g.add(mesh(G.wax, candle(), [0, top + 0.13, 0], { name: 'candle' })); flame(g, [0, top + 0.23, 0], 0.05, 0.11);
  for (const a of arms) g.add(a);
}
// a wall torch: an iron back plate and ring, a tapered stave leaning out, a pitch-wrapped head, a big flame (0.75 m)
export function torch(g) {
  const G = cached('torch', () => ({ plate: new THREE.BoxGeometry(0.12, 0.3, 0.025), ring: new THREE.TorusGeometry(0.05, 0.012, 6, 14), arm: new THREE.BoxGeometry(0.03, 0.03, 0.12),
    stave: new THREE.CylinderGeometry(0.03, 0.02, 0.4, 8), head: new THREE.CylinderGeometry(0.048, 0.035, 0.12, 9) }));
  const I = iron(), W = painted('torch:wood', () => planks({ base: [0.4, 0.24, 0.12], n: 2, seed: 85, N: 128 }), { rough: 0.8 }), P = flat('torch:pitch', [0.48, 0.34, 0.24]);
  g.add(mesh(G.plate, I, [0, 0.3, 0.012], { name: 'torch:plate' })); g.add(mesh(G.arm, I, [0, 0.3, 0.08]));
  g.add(mesh(G.ring, I, [0, 0.3, 0.14], { rot: [Math.PI / 2, 0, 0] }));
  const lean = 0.3, sg = new THREE.Group(); sg.position.set(0, 0.32, 0.14); sg.rotation.x = lean; g.add(sg);
  sg.add(mesh(G.stave, W, [0, 0.0, 0], { name: 'torch:stave' })); sg.add(mesh(G.head, P, [0, 0.24, 0], { name: 'torch:head' })); flame(sg, [0, 0.28, 0], 0.15, 0.26);
}
// a standing fire bowl: three curved bronze legs, a hammered bowl with a rolled rim, glowing coals, tall flames (1.05 m)
export function brazier(g) {
  const bowl = [[0.001, 0.56], [0.12, 0.56], [0.26, 0.6], [0.36, 0.68], [0.4, 0.74], [0.42, 0.76], [0.4, 0.78], [0.37, 0.73], [0.28, 0.67], [0.001, 0.64]];
  const G = cached('brazier', () => ({ bowl: lathe(bowl, 28), coal: new THREE.DodecahedronGeometry(0.06, 0), foot: new THREE.SphereGeometry(0.045, 8, 6) }));
  const M = metal('bronze', [0.62, 0.44, 0.22], { rough: 0.38, metalness: 0.75 });
  g.add(mesh(G.bowl, M, [0, 0, 0], { name: 'brazier:bowl' }));
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2, c = new THREE.CatmullRomCurve3([v3(Math.cos(a) * 0.14, 0.6, Math.sin(a) * 0.14), v3(Math.cos(a) * 0.3, 0.32, Math.sin(a) * 0.3), v3(Math.cos(a) * 0.36, 0.03, Math.sin(a) * 0.36)]);
    g.add(mesh(cached(`bleg${k}`, () => new THREE.TubeGeometry(c, 10, 0.022, 6, false)), M, [0, 0, 0], { name: 'brazier:leg' })); g.add(mesh(G.foot, M, [Math.cos(a) * 0.36, 0.03, Math.sin(a) * 0.36], { s: [1.2, 0.6, 1.2] })); }
  const coal = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.35, 0.1, 0.06, THREE.SRGBColorSpace), emissive: new THREE.Color().setRGB(0.9, 0.3, 0.06, THREE.SRGBColorSpace), emissiveIntensity: 0.9, roughness: 0.9 }); coal.userData.noToon = true;
  for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.08 + 0.2 * ((k * 0.37) % 1); g.add(mesh(G.coal, coal, [Math.cos(a) * r, 0.7 + 0.02 * (k % 3), Math.sin(a) * r], { rot: [k, k * 2, 0], name: 'brazier:coal' })); }
  flame(g, [0, 0.68, 0], 0.5, 0.42); flame(g, [0.1, 0.68, 0.06], 0.3, 0.3); flame(g, [-0.1, 0.68, -0.05], 0.3, 0.34);
}

// ---------------------------------------------------------------- the feast and the camp
// a long trestle table 6 x 1.1 m, its top in oak planks, a linen cloth with a red and gold band hanging over the sides
export function longTable(g) {
  const L = 6, Wd = 1.1, T = 0.76;
  const G = cached('table', () => ({ top: boxUV(Wd, 0.07, L, 1.2), cloth: new THREE.BoxGeometry(Wd * 0.86, 0.012, L - 0.3), drop: new THREE.PlaneGeometry(L - 0.3, 0.26, 24, 1), leg: boxUV(0.12, T - 0.07, 0.9, 1.2), foot: boxUV(0.2, 0.08, 1.0, 1.2), stretch: boxUV(0.1, 0.1, L - 1.2, 1.2) }));
  const wood = painted('table:planks', () => planks({ base: [0.5, 0.31, 0.16], n: 4, seed: 87 }), { rough: 0.7 }), C = painted('cloth', () => ({ map: cloth() }), { rough: 0.9, side: THREE.DoubleSide });
  g.add(mesh(G.top, wood, [0, T - 0.035, 0], { name: 'table:top' }));
  g.add(mesh(G.cloth, C, [0, T + 0.006, 0], { name: 'table:cloth' }));
  for (const sx of [-1, 1]) g.add(mesh(G.drop, C, [sx * Wd * 0.43, T - 0.12, 0], { rot: [0, sx * Math.PI / 2, 0], name: 'table:cloth' }));
  for (const z of [-L / 2 + 0.6, 0, L / 2 - 0.6]) { g.add(mesh(G.leg, wood, [0, (T - 0.07) / 2, z], { rot: [0, Math.PI / 2, 0], name: 'table:trestle' })); g.add(mesh(G.foot, wood, [0, 0.04, z], { rot: [0, Math.PI / 2, 0] })); }
  g.add(mesh(G.stretch, wood, [0, 0.24, 0], { name: 'table:stretcher' }));
}
// a shallow gold wine bowl on a foot, wine in it (0.2 m across, 0.085 m)
export function wineBowl(g) {
  const pts = [[0.001, 0], [0.05, 0], [0.052, 0.008], [0.022, 0.016], [0.02, 0.03], [0.05, 0.036], [0.085, 0.055], [0.1, 0.08], [0.104, 0.085], [0.096, 0.083], [0.08, 0.06], [0.045, 0.045], [0.001, 0.042]];
  g.add(mesh(cached('wbowl', () => lathe(pts, 20)), gold(), [0, 0, 0], { name: 'bowl:gold' }));
  g.add(mesh(cached('wine', () => new THREE.CircleGeometry(0.088, 24).rotateX(-Math.PI / 2)), flat('wine', [0.42, 0.06, 0.1], { rough: 0.15 }), [0, 0.07, 0], { name: 'bowl:wine' }));
  g.add(mesh(cached('wbead', () => new THREE.TorusGeometry(0.1, 0.006, 4, 20).rotateX(Math.PI / 2)), gold(), [0, 0.084, 0]));
}
// a cast-iron camp pot on three stub feet, a bail handle, stew in it (0.42 m to the handle)
export function cookingPot(g) {
  const pts = [[0.001, 0.04], [0.12, 0.04], [0.17, 0.07], [0.19, 0.14], [0.185, 0.22], [0.165, 0.27], [0.175, 0.28], [0.18, 0.3], [0.165, 0.3], [0.15, 0.28], [0.001, 0.26]];
  const G = cached('pot', () => ({ body: latheUV(lathe(pts, 16), pts, 0.6, 0.6), foot: new THREE.CylinderGeometry(0.02, 0.025, 0.06, 6), bail: new THREE.TorusGeometry(0.18, 0.008, 5, 12, Math.PI), lug: new THREE.TorusGeometry(0.02, 0.008, 4, 8), stew: new THREE.CircleGeometry(0.15, 14).rotateX(-Math.PI / 2) }));
  const I = iron(); g.add(mesh(G.body, I, [0, 0, 0], { name: 'pot:body' }));
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; g.add(mesh(G.foot, I, [Math.cos(a) * 0.11, 0.03, Math.sin(a) * 0.11])); }
  g.add(mesh(G.bail, I, [0, 0.29, 0], { name: 'pot:bail' })); for (const sx of [-1, 1]) g.add(mesh(G.lug, I, [sx * 0.18, 0.28, 0], { rot: [0, Math.PI / 2, 0] }));
  g.add(mesh(G.stew, flat('stew', [0.5, 0.32, 0.16]), [0, 0.265, 0], { name: 'pot:stew' }));
}

// ---------------------------------------------------------------- the jar's insides
// the central pendulum: an iron rod hung from its pivot, a gold urn bob, a collar with eight sockets for the rods (1.4 m)
export function pendulum(g) {
  const bob = [[0.001, 0], [0.09, 0], [0.18, 0.04], [0.25, 0.12], [0.27, 0.22], [0.24, 0.3], [0.2, 0.34], [0.22, 0.36], [0.22, 0.4], [0.14, 0.44], [0.07, 0.48], [0.05, 0.5], [0.001, 0.5]];
  const G = cached('pend', () => ({ bob: lathe(bob, 32), rod: new THREE.CylinderGeometry(0.03, 0.03, 0.95, 10), collar: new THREE.TorusGeometry(0.235, 0.03, 8, 32).rotateX(Math.PI / 2), sock: new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8).rotateZ(Math.PI / 2), pivot: new THREE.SphereGeometry(0.06, 10, 8) }));
  const M = gold(), I = iron();
  g.add(mesh(G.bob, M, [0, 0, 0], { name: 'pendulum:bob' })); g.add(mesh(G.collar, M, [0, 0.38, 0], { name: 'pendulum:collar' }));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.add(mesh(G.sock, M, [Math.cos(a) * 0.27, 0.38, Math.sin(a) * 0.27], { rot: [0, -a, 0] })); }
  g.add(mesh(G.rod, I, [0, 0.5 + 0.475, 0], { name: 'pendulum:rod' })); g.add(mesh(G.pivot, M, [0, 1.46, 0], { name: 'pendulum:pivot' }));
}
// one of the eight iron rods, stood up: a gold sleeve at its middle, a gold ring at its head that meets the ball (0.9 m)
export function ironRod(g) {
  const G = cached('rod', () => ({ rod: new THREE.CylinderGeometry(0.018, 0.018, 0.86, 8), sleeve: new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), ring: new THREE.TorusGeometry(0.035, 0.01, 6, 16), knob: new THREE.SphereGeometry(0.026, 8, 6) }));
  g.add(mesh(G.rod, iron(), [0, 0.43, 0], { name: 'rod:iron' })); g.add(mesh(G.sleeve, gold(), [0, 0.45, 0], { name: 'rod:sleeve' }));
  g.add(mesh(G.ring, gold(), [0, 0.88, 0], { name: 'rod:ring' })); g.add(mesh(G.knob, gold(), [0, 0.02, 0]));
}
// the bronze ball a dragon drops (9 cm)
export function ball(g) { g.add(mesh(cached('ball', () => new THREE.SphereGeometry(0.045, 20, 14)), metal('bronze:ball', [0.7, 0.48, 0.22], { rough: 0.22, metalness: 0.85 }), [0, 0.045, 0], { name: 'ball:bronze' })); }

// ---------------------------------------------------------------- the collapsed palace (skyline, 26 x 17 m)
// a curtain wall with its battlements broken, three towers snapped off at different heights, the keep's shell open to the
// sky, rubble slopes at their feet; pale cream stone (rick's SH200 palace)
function jagged(geo, top, depth, seed) {   // drop the top ring of a cylinder's vertices by a seeded saw
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 1e-3) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, top - depth * (0.5 + 0.5 * Math.sin(a * 3 + seed) * Math.cos(a * 7 - seed))); } geo.computeVertexNormals(); return geo;
}
export function collapsedPalace(g) {
  const S = stoneMat('palace', { base: [0.92, 0.87, 0.78], rows: 4, cols: 2, seed: 41 }), roof = flat('palace:roof', [0.42, 0.46, 0.66]);
  const G = cached('palace', () => {
    const wall = new THREE.Shape(); wall.moveTo(-13, 0); wall.lineTo(13, 0); const top = [[13, 7], [10, 7], [9, 5.2], [7.5, 6.4], [5, 3.2], [3, 4.4], [1, 2.5], [-1.5, 3.8], [-3, 2.8], [-5, 5.6], [-7, 6.8], [-9.5, 7], [-13, 7]];
    for (const [x, y] of top) wall.lineTo(x, y); wall.lineTo(-13, 0);
    for (const x of [-10, -7, 8, 10.5]) { const h = new THREE.Path(); h.moveTo(x - 0.4, 3.2); h.lineTo(x + 0.4, 3.2); h.lineTo(x + 0.4, 4.6); h.absarc(x, 4.6, 0.4, 0, Math.PI, false); h.lineTo(x - 0.4, 3.2); wall.holes.push(h); }
    const w = extrude(wall, 1.6, { bevel: 0, curve: 4 }); { const p = w.attributes.position, uv = w.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2, p.getY(i) / 2); }
    const tower = (r, h, d, s) => { const t = jagged(new THREE.CylinderGeometry(r, r * 1.06, h, 12, 1, true), h / 2, d, s); return latheTowerUV(t, r); };
    const keep = new THREE.Shape(); keep.moveTo(-4, 0); keep.lineTo(4, 0); for (const [x, y] of [[4, 9], [3, 11.5], [1.5, 10], [0.5, 13], [-1, 11], [-2.5, 12.5], [-4, 8]]) keep.lineTo(x, y); keep.lineTo(-4, 0);
    const kh = new THREE.Path(); kh.moveTo(-0.9, 5); kh.lineTo(0.9, 5); kh.lineTo(0.9, 7.5); kh.absarc(0, 7.5, 0.9, 0, Math.PI, false); kh.lineTo(-0.9, 5); keep.holes.push(kh);
    const k = extrude(keep, 1.2, { bevel: 0, curve: 4 }); { const p = k.attributes.position, uv = k.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2, p.getY(i) / 2); }
    return { w, k, t1: tower(2.2, 14, 3.5, 1), t2: tower(1.8, 9, 2.5, 4), t3: tower(2.0, 16, 2, 2.2), cone: new THREE.ConeGeometry(2.5, 4.5, 10) };
  });
  g.add(mesh(G.w, S, [0, 0, -0.8], { name: 'palace:wall' })); g.add(mesh(G.k, S, [0, 0, -4], { name: 'palace:keep' }));
  for (const [geo, x, h, z] of [[G.t1, -11.5, 14, -1.5], [G.t2, 11.8, 9, -1.2], [G.t3, 5.5, 16, -5]]) g.add(mesh(geo, painted('stone:palace-tower', () => stoneBlocks({ base: [0.9, 0.85, 0.76], rows: 4, cols: 2, seed: 43 }), { rough: 0.92, side: THREE.DoubleSide }), [x, h / 2, z], { name: 'palace:tower' }));
  g.add(mesh(G.cone, roof, [5.5, 16 - 0.6, -5], { rot: [0.5, 0, 0.35], s: [1, 1, 1], name: 'palace:fallen-roof' }));
  for (const [x, z, s] of [[-6, 1.4, 2.2], [3.5, 1.6, 2.6], [10, 1.2, 1.8], [-1, -2.5, 2.4]]) { const r = new THREE.Group(); rubble(r, { tris: 90 }); r.scale.setScalar(s); r.position.set(x, 0, z); g.add(r); }
}
function latheTowerUV(geo, r) { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.atan2(p.getZ(i), p.getX(i)) / (2 * Math.PI) + 0.5) * 2 * Math.PI * r / 2, (p.getY(i) + 10) / 2); return geo; }
