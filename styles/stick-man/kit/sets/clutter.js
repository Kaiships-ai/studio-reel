// Clutter layer (P1q round 3, rank 1 "set dressing"): rick's places are full in every frame (a throne hall of banners, arches,
// tables, braziers). This fills each world of kit/sets/worlds.js with many small things that belong there, each its own object:
// the back wall (frames, posters, shelves, clocks, boards), the mid band behind the lead (furniture with things on it), the
// low fore band (papers, stones, grass: nothing over 0.35 m between the camera and the lead), and for the outdoor worlds a far
// skyline to the horizon. Only with `clutter: true` in a worlds.js set's options (oneline `--add clutter`); no other set reads it.
// Layout as worlds.js: Blender metres, the lead's line at y -0.6 from x 0 to ~8, cameras on -y. Everything keeps out of
// `keep` ([x, y, r]: the lead's spots, people, heroes, cameras) and off the practicals the pictures gate reads (srcX).
import * as THREE from 'three';
import { P, posterTex, signTex } from '/styles/stick-man/kit/sets/dress.js';
import { canvasTex } from '/styles/stick-man/kit/sets/canvas.js';

const PAL = { red: [0.72, 0.16, 0.12], blue: [0.18, 0.36, 0.7], yellow: [0.85, 0.66, 0.16], green: [0.2, 0.5, 0.24], cream: [0.9, 0.84, 0.68],
  teal: [0.14, 0.5, 0.52], orange: [0.86, 0.42, 0.12], purple: [0.46, 0.28, 0.66], pink: [0.86, 0.44, 0.58], paper: [0.95, 0.94, 0.88],
  wood: [0.52, 0.3, 0.12], woodD: [0.3, 0.16, 0.07], steel: [0.56, 0.6, 0.64], greyD: [0.24, 0.25, 0.28], leaf: [0.24, 0.56, 0.22],
  leafD: [0.13, 0.4, 0.16], stone: [0.62, 0.6, 0.56], soil: [0.32, 0.2, 0.12], brick: [0.62, 0.32, 0.22], rust: [0.48, 0.26, 0.14], gold: [0.9, 0.66, 0.22] };
const BRIGHT = ['red', 'blue', 'yellow', 'green', 'teal', 'orange', 'purple', 'pink'];
const CITY = [0.46, 0.38, 0.38];   // unify layer (P1q A/B): the far towers in the reel's one brick-and-stone (kit/sets/worlds.js ARCH)

// small things, each a function of the piece builder p (dress.js P) and a random r; origin bottom centre, front to -y
const T = {
  papers: (p, r) => { for (let i = 0; i < 2 + (r() * 3 | 0); i++) p.box([-0.15 + 0.03 * r(), -0.11, i * 0.012], [0.15 + 0.03 * r(), 0.11, i * 0.012 + 0.01], 'paper', { ink: false }); },
  binders: (p, r) => { for (let i = 0; i < 3 + (r() * 3 | 0); i++) p.box([-0.2 + i * 0.07, -0.12, 0], [-0.14 + i * 0.07, 0.12, 0.28], PAL[BRIGHT[(r() * 8) | 0]]); },
  mug: (p, r) => { p.cyl([0, 0, 0.05], 0.04, 0.1, PAL[BRIGHT[(r() * 8) | 0]]); p.tor([0.05, 0, 0.05], 0.025, 0.008, 'greyD'); },
  lamp: (p) => { p.cyl([0, 0, 0.01], 0.07, 0.02, 'greyD'); p.cyl([0, 0, 0.18], 0.012, 0.34, 'greyD'); p.cyl([0.04, 0, 0.36], 0.07, 0.1, PAL.yellow, { r2: 0.04 }); },
  books: (p, r) => { for (let i = 0; i < 2 + (r() * 4 | 0); i++) p.box([-0.12 + 0.02 * r(), -0.09, i * 0.04], [0.12 + 0.02 * r(), 0.09, i * 0.04 + 0.035], PAL[BRIGHT[(r() * 8) | 0]]); },
  plantS: (p) => { p.cyl([0, 0, 0.07], 0.07, 0.14, 'terracotta', { r2: 0.09 }); p.sph([0, 0, 0.22], 0.11, 'leaf'); p.sph([0.05, -0.03, 0.28], 0.07, 'leafD'); },
  bottle: (p, r) => { p.cyl([0, 0, 0.1], 0.035, 0.2, PAL[['green', 'teal', 'blue'][(r() * 3) | 0]]); p.cyl([0, 0, 0.23], 0.012, 0.06, 'greyD'); },
  box: (p, r) => { const s = 0.3 + 0.25 * r(); p.box([-s / 2, -s / 2, 0], [s / 2, s / 2, s * 0.8], [0.6, 0.42, 0.24]); p.box([-s / 2 - 0.005, -0.03, s * 0.8 - 0.002], [s / 2 + 0.005, 0.03, s * 0.8 + 0.004], [0.8, 0.72, 0.5], { ink: false }); },
  boxes: (p, r) => { T.box(p, r); const s = 0.25 + 0.15 * r(); p.box([-s / 2 + 0.05, -s / 2, 0.42], [s / 2 + 0.05, s / 2, 0.42 + s * 0.8], [0.66, 0.48, 0.28]); },
  bin: (p, r) => { p.cyl([0, 0, 0.18], 0.15, 0.36, PAL[['greyD', 'blue', 'green'][(r() * 3) | 0]], { r2: 0.17 }); p.sph([0.04, 0, 0.36], 0.07, 'paper', { sz: 0.6 }); },
  cabinet: (p, r) => { p.box([-0.3, -0.3, 0], [0.3, 0.3, 1.0], PAL.steel); for (let k = 0; k < 3; k++) { p.box([-0.26, -0.31, 0.06 + k * 0.32], [0.26, -0.3, 0.32 + k * 0.32], [0.48, 0.52, 0.56]); p.box([-0.06, -0.33, 0.24 + k * 0.32], [0.06, -0.31, 0.26 + k * 0.32], 'greyD'); } T.papers(p, r); },
  cooler: (p) => { p.box([-0.17, -0.17, 0], [0.17, 0.17, 0.95], [0.9, 0.9, 0.88]); p.cyl([0, 0, 1.15], 0.15, 0.4, [0.5, 0.75, 0.95], { r2: 0.13 }); p.box([-0.05, -0.2, 0.7], [0.05, -0.17, 0.76], PAL.blue); },
  divider: (p, r) => { p.box([-0.7, -0.03, 0], [0.7, 0.03, 1.25], [0.42, 0.5, 0.6]); for (let i = 0; i < 3; i++) p.card([-0.4 + i * 0.35 + 0.1 * r(), -0.035, 0.85 + 0.2 * r()], 0.18, 0.24, posterTex('', { bg: PAL[BRIGHT[(r() * 8) | 0]], shape: 'stripes', seed: i + 3 })); },
  frame: (p, r) => { const w = 0.4 + 0.35 * r(), h = 0.3 + 0.3 * r(); p.box([-w / 2 - 0.04, 0, -h / 2 - 0.04], [w / 2 + 0.04, 0.03, h / 2 + 0.04], PAL[r() < 0.5 ? 'gold' : 'woodD']);
    p.card([0, -0.002, 0], w, h, posterTex('', { bg: PAL[BRIGHT[(r() * 8) | 0]], shape: ['circle', 'bars', 'star', 'stripes'][(r() * 4) | 0], seed: (r() * 99) | 0 })); },
  poster: (p, r) => p.card([0, -0.002, 0], 0.55, 0.78, posterTex(['SALE', 'TEAM', 'GOALS', 'FOCUS', 'Q3', 'NEWS', 'PARTY'][(r() * 7) | 0], { bg: PAL[BRIGHT[(r() * 8) | 0]], shape: ['circle', 'bars', 'star', 'note'][(r() * 4) | 0], seed: (r() * 99) | 0 })),
  shelfW: (p, r) => { p.box([-0.5, 0, 0], [0.5, 0.25, 0.03], 'woodD'); for (let x = -0.45; x < 0.42; x += 0.06 + 0.05 * r()) p.box([x, 0.02, 0.03], [x + 0.045, 0.22, 0.2 + 0.12 * r()], PAL[BRIGHT[(r() * 8) | 0]]); },
  grass: (p, r) => { for (let i = 0; i < 4 + (r() * 4 | 0); i++) p.cone([(r() - 0.5) * 0.35, (r() - 0.5) * 0.3, 0.12 + 0.1 * r()], 0.03 + 0.02 * r(), 0.25 + 0.22 * r(), PAL[r() < 0.5 ? 'leaf' : 'leafD'], { seg: 5 }); },
  fern: (p, r) => { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r(); p.sph([0.22 * Math.cos(a), 0.22 * Math.sin(a), 0.14], 0.16, PAL[i % 2 ? 'leaf' : 'leafD'], { sz: 0.35, seg: 7 }); } },
  mushroom: (p, r) => { for (let i = 0; i < 3; i++) { const x = (r() - 0.5) * 0.3, y = (r() - 0.5) * 0.3, h = 0.08 + 0.08 * r(); p.cyl([x, y, h / 2], 0.018, h, 'cream'); p.sph([x, y, h], 0.05, PAL.red, { sz: 0.55, seg: 8 }); } },
  log: (p, r) => { p.cyl([0, 0, 0.16], 0.16, 1.2 + 0.6 * r(), PAL.woodD, { axis: 'x', seg: 10 }); p.cyl([0.65, 0, 0.16], 0.13, 0.02, PAL.wood, { axis: 'x', seg: 10 }); },
  stump: (p) => { p.cyl([0, 0, 0.2], 0.24, 0.4, PAL.woodD, { r2: 0.2, seg: 10 }); p.cyl([0, 0, 0.405], 0.2, 0.01, PAL.cream, { seg: 10 }); },
  flowers: (p, r) => { for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 0.5, y = (r() - 0.5) * 0.4, h = 0.18 + 0.15 * r(); p.cyl([x, y, h / 2], 0.008, h, 'leafD', { seg: 4 }); p.sph([x, y, h], 0.04, PAL[['pink', 'yellow', 'red', 'purple', 'cream'][(r() * 5) | 0]], { seg: 6 }); } },
  stone: (p, r) => { for (let i = 0; i < 2 + (r() * 3 | 0); i++) p.sph([(r() - 0.5) * 0.5, (r() - 0.5) * 0.4, 0.05], 0.06 + 0.08 * r(), PAL.stone, { sz: 0.6, seg: 6 }); },
  fence: (p) => { for (let x = -0.9; x <= 0.9; x += 0.3) p.box([x - 0.03, -0.03, 0], [x + 0.03, 0.03, 0.85], PAL.wood); for (const z of [0.3, 0.65]) p.box([-0.95, -0.05, z], [0.95, -0.02, z + 0.07], PAL.woodD); },
  signpost: (p, r) => { p.box([-0.04, -0.04, 0], [0.04, 0.04, 1.5], PAL.woodD); p.card([0, -0.05, 1.3], 0.6, 0.22, signTex(['TRAIL', 'LAKE 2 km', 'PARK', 'CAMP'][(r() * 4) | 0], { bg: [0.5, 0.3, 0.14], fg: [0.95, 0.9, 0.75], border: [0.25, 0.12, 0.05], w: 256, h: 96 })); },
  rubble: (p, r) => { for (let i = 0; i < 6 + (r() * 6 | 0); i++) { const s = 0.08 + 0.2 * r(); const b = p.box([-s, -s, 0], [s, s, s * 1.2], PAL[r() < 0.5 ? 'stone' : r() < 0.6 ? 'brick' : 'greyD']); b.position.x += (r() - 0.5) * 0.9; b.position.z += (r() - 0.5) * 0.7; b.rotation.y = r() * 3; b.rotation.x = r() * 0.5; } },
  wallbit: (p, r) => { const w = 1.2 + 1.4 * r(), h = 0.8 + 1.4 * r(); p.box([-w / 2, -0.12, 0], [w / 2, 0.12, h], PAL[r() < 0.5 ? 'brick' : 'stone']); p.box([-w / 2 + 0.2, -0.13, h], [w / 2 - 0.4 * r(), 0.13, h + 0.3 * r()], PAL[r() < 0.5 ? 'brick' : 'stone']); },
  pole: (p, r) => { const b = p.box([-0.05, -0.05, 0], [0.05, 0.05, 2.6], PAL.greyD); b.rotation.x = 0.2 + 0.25 * r(); },
  tyre: (p) => p.tor([0, 0, 0.1], 0.28, 0.1, [0.06, 0.06, 0.07], { axis: 'z' }),
  barrelR: (p) => { p.cyl([0, 0, 0.45], 0.3, 0.9, PAL.rust, { seg: 12 }); p.cyl([0, 0, 0.3], 0.31, 0.05, 'greyD', { seg: 12 }); },
  cart: (p) => { p.box([-0.4, -0.25, 0.4], [0.4, 0.25, 0.75], PAL.steel); for (const x of [-0.3, 0.3]) p.cyl([x, -0.2, 0.08], 0.08, 0.04, 'greyD', { axis: 'y' }); p.box([0.38, -0.25, 0.75], [0.42, 0.25, 1.0], PAL.steel); },
  signDown: (p, r) => { const b = p.box([-0.4, -0.02, 0], [0.4, 0.02, 0.4], PAL[['red', 'yellow', 'blue'][(r() * 3) | 0]]); b.rotation.x = 1.3; b.position.z = 0.05; },
  stall: (p, r) => { p.box([-0.8, -0.4, 0], [0.8, 0.4, 0.9], PAL.wood); for (let i = 0; i < 8; i++) p.sph([-0.65 + i * 0.18, -0.15 + 0.2 * r(), 0.95], 0.08, PAL[['red', 'orange', 'yellow', 'green'][(r() * 4) | 0]], { seg: 8 });
    for (const x of [-0.78, 0.78]) p.box([x - 0.03, -0.42, 0.9], [x + 0.03, -0.36, 2.2], PAL.woodD); for (let i = 0; i < 6; i++) p.box([-0.85 + i * 0.283, -0.6, 2.2], [-0.85 + (i + 1) * 0.283, 0.4, 2.26], PAL[i % 2 ? 'red' : 'cream']); },
  planter: (p, r) => { p.box([-0.4, -0.25, 0], [0.4, 0.25, 0.4], PAL.woodD); for (let i = 0; i < 4; i++) p.sph([-0.28 + i * 0.19, 0, 0.5], 0.13, PAL[r() < 0.5 ? 'leaf' : 'pink'], { seg: 8 }); },
  vase: (p, r) => { p.cyl([0, 0, 0.3], 0.14, 0.6, PAL[['blue', 'gold', 'cream'][(r() * 3) | 0]], { r2: 0.08 }); p.sph([0, 0, 0.75], 0.18, PAL.leaf, { seg: 8 }); },
  banner: (p, r) => { const c = PAL[['red', 'blue', 'purple'][(r() * 3) | 0]]; p.box([-0.4, -0.02, -2.0], [0.4, 0.0, 0], c); p.box([-0.45, -0.04, -0.05], [0.45, 0.01, 0.03], PAL.gold); p.sph([0, -0.03, -1.1], 0.14, PAL.gold, { sz: 0.25, seg: 8 }); },
  bust: (p) => { p.box([-0.22, -0.22, 0], [0.22, 0.22, 1.0], [0.85, 0.82, 0.76]); p.sph([0, 0, 1.2], 0.16, [0.85, 0.82, 0.76], { sz: 1.2 }); p.sph([0, 0, 1.03], 0.2, [0.85, 0.82, 0.76], { sz: 0.5 }); },
  candela: (p) => { p.cyl([0, 0, 0.7], 0.03, 1.4, PAL.gold); p.cyl([0, 0, 0.02], 0.18, 0.04, PAL.gold); for (const x of [-0.18, 0, 0.18]) { p.cyl([x, 0, 1.45], 0.025, 0.14, PAL.cream); p.sph([x, 0, 1.55], 0.03, [1, 0.8, 0.4], { seg: 6 }); } p.box([-0.2, -0.02, 1.36], [0.2, 0.02, 1.39], PAL.gold); },
  pot: (p, r) => { p.cyl([0, 0, 0.2], 0.16, 0.4, PAL[r() < 0.5 ? 'orange' : 'stone'], { r2: 0.22 }); p.sph([0, 0, 0.55], 0.25, PAL.leaf, { seg: 8 }); },
  vent: (p) => { p.box([-0.3, -0.3, 0], [0.3, 0.3, 0.5], PAL.steel); p.cyl([0, 0, 0.7], 0.12, 0.4, PAL.steel); p.cone([0, 0, 0.95], 0.2, 0.12, PAL.greyD); },
  antenna: (p) => { p.cyl([0, 0, 1.2], 0.02, 2.4, PAL.greyD); for (let z = 1.4; z < 2.4; z += 0.3) p.box([-0.3, -0.01, z], [0.3, 0.01, z + 0.02], PAL.greyD); },
  toy: (p, r) => { p.box([-0.1, -0.1, 0], [0.1, 0.1, 0.2], PAL[BRIGHT[(r() * 8) | 0]]); p.sph([0.18, 0, 0.08], 0.08, PAL[BRIGHT[(r() * 8) | 0]], { seg: 8 }); },
  cushion: (p, r) => p.sph([0, 0, 0.1], 0.2, PAL[BRIGHT[(r() * 8) | 0]], { sz: 0.45, sx: 1.2, seg: 10 }),
};

/** fill world `name`: ctx = { K, put (catalog), piece (dress.js kinds), keep, srcX, r, glow (c, k) -> material, light (at, c, power, dist), tex? (kit/props/textured.js) } */
export function clutter(name, ctx) {
  const { K, keep = [], srcX = [], r } = ctx;
  let n = 0;
  const clear = (x, y, rad, tall) => keep.every(([kx, ky, kr]) => Math.hypot(x - kx, y - ky) > rad + kr) && (!tall || srcX.every(px => Math.abs(px - x) > 0.9));
  // one small thing as its own object (cast: small things throw no shadow; the shadow pass stays cheap)
  const one = (kind, at, rot = 0, { cast = false, s = 1 } = {}) => { if (!T[kind]) return pc(kind, at, rot); const g = new THREE.Group(), p = P(g); T[kind](p, r);
    const t = ctx.tex?.has('c:' + kind) ? ctx.tex.place('c:' + kind, at, rot, { s }) : null; if (t) { n++; return t; }   // tex layer (P1q A/B): its textured stand-in, built after the flat one so the draws stay the same
    g.position.set(at[0], at[2] || 0, -at[1]); g.rotation.y = rot * Math.PI / 180; g.scale.setScalar(s);
    K.add(g, K.root, { cast }); n++; return g; };
  const pc = (kind, at, rot = 0, opts = {}) => { try { ctx.piece(kind, at, rot, opts); n++; } catch { /* an unknown piece: skip */ } };
  const pick = a => a[Math.floor(r() * a.length)], DENS = 0.5;   // the bands twice as dense as first written (r3-c1: x1.37 objects in view)
  // a ring of low things round each hero (its insert frames them): 0.5-1.3 m out, under 0.45 m tall, clear of the cameras
  const ring = list => { for (const [hx, hy, hz = 0] of ctx.heroes || []) for (let k = 0; k < 9; k++) { const a = r() * 6.283, d = 0.55 + 0.75 * r(), x = hx + d * Math.cos(a), y = hy + d * Math.sin(a);
    if (keep.every(([kx, ky, kr]) => (Math.abs(kx - hx) < 0.05 && Math.abs(ky - hy) < 0.05) || Math.hypot(x - kx, y - ky) > 0.3 + kr)) one(pick(list), [x, y, hz > 0.3 ? 0 : 0], r() * 360); } };
  // a facade's own things (city, ruins): air units, small balconies, signs, pipes on the wall plane y, x0..x1 up to height h
  const facade = (y, x0, x1, h, lit) => { for (let x = x0; x < x1; x += 1.1 + 0.8 * r()) for (let z = 3.2; z < h; z += 2.2 + r()) { const k = r();
    if (k < 0.35) one('vent', [x, y - 0.3, z], 0); else if (k < 0.6) { K.box([x - 0.6, y - 0.6, z], [x + 0.6, y, z + 0.08], K.mat([0.3, 0.28, 0.32], 0.7), { r: 0, cast: false }); K.box([x - 0.6, y - 0.62, z + 0.08], [x + 0.6, y - 0.58, z + 0.6], K.mat([0.2, 0.2, 0.22], 0.6), { r: 0, cast: false }); n += 2; }
    else if (k < 0.8 && lit) { K.card([x, y - 0.03, z + 0.4], 0.9, 0.35, signTex(pick(['HOTEL', 'BAR', 'NAILS', 'DENTAL', 'NOODLE', 'PHO', 'KTV']), { bg: [0.08, 0.04, 0.1], fg: lit, border: lit, w: 256, h: 96 }), { emissive: 1.0 }); n++; }
    else one('pole', [x, y - 0.1, z - 1], 0); } };
  // a band of things: x from x0 to x1 every step (jittered), y in [y0, y1], kinds from list; tall ones keep off the practicals
  const band = (list, x0, x1, step, y0, y1, { rad = 0.35, tall = false, rot = null, z = 0, cast = false } = {}) => {
    for (let x = x0 + r() * step; x < x1; x += DENS * step * (0.7 + 0.6 * r())) { const y = y0 + (y1 - y0) * r(); if (!clear(x, y, rad, tall)) continue;
      const k = pick(list); (T[k] ? one : pc)(k, [x, y, z], rot ?? r() * 360, T[k] ? { cast } : {}); } };
  const wall = (list, y, x0, x1, step, z0, z1, skip = () => false) => { for (let x = x0 + r() * step; x < x1; x += step * (0.75 + 0.5 * r())) { if (skip(x)) continue; one(pick(list), [x, y, z0 + (z1 - z0) * r()], 0); } };
  const surface = (x, y, z, w = 0.9) => { for (let k = 0; k < 3; k++) one(pick(['papers', 'mug', 'binders', 'books', 'plantS', 'bottle', 'lamp']), [x - w / 2 + 0.15 + (w - 0.3) * r(), y + (r() - 0.5) * 0.2, z], (r() - 0.5) * 40); };
  const sky = (n0, y0, y1, hmin, hmax, c, lit) => { for (let x = -120, i = 0; x < 140 && i < n0; i++) { const w = 6 + 10 * r(), h = hmin + (hmax - hmin) * r(), y = y0 + (y1 - y0) * r();
    K.box([x, y, 0], [x + w, y + w * 0.8, h], K.mat(c.map(v => v * (0.8 + 0.4 * r())), 0.9), { r: 0, cast: false }); n++;
    if (lit) for (let k = 0; k < 4; k++) { const ww = 0.9, zz = 2 + (h - 4) * r(), xx = x + 1 + (w - 2) * r(); K.box([xx, y - 0.05, zz], [xx + ww, y, zz + 1.1], ctx.glow(lit, 1.2), { r: 0, cast: false }); }
    x += w + 2 + 8 * r(); } };

  // a ceiling that reads as one (the judge, 01/12: an office wide's flat ceiling read as a void): a panel grid, ducts, vents
  const ceiling = (h, x0, x1, y0, y1, c = [0.62, 0.62, 0.66], ducts = true) => { const m = K.mat(c, 0.7), d = K.mat([0.7, 0.72, 0.76], 0.4, { metal: 0.5 });
    for (let x = x0; x <= x1; x += 1.2) { K.box([x - 0.025, y0, h - 0.04], [x + 0.025, y1, h - 0.005], m, { r: 0, cast: false }); n++; }
    for (let y = y0; y <= y1; y += 1.2) { K.box([x0, y - 0.025, h - 0.04], [x1, y + 0.025, h - 0.005], m, { r: 0, cast: false }); n++; }
    if (ducts) for (const y of [y0 + 2, y1 - 1.5]) { K.cyl([(x0 + x1) / 2, y, h - 0.35], 0.22, x1 - x0, d, { axis: 'x', seg: 16 }); n++; }
    if (ducts) for (let x = x0 + 1; x < x1; x += 3.6) for (let y = y0 + 1.5; y < y1; y += 3.6) { K.box([x - 0.3, y - 0.3, h - 0.06], [x + 0.3, y + 0.3, h - 0.02], K.mat([0.85, 0.86, 0.88], 0.5), { r: 0, cast: false }); n++; } };
  const W = {
    office() {
      ceiling(3.6, -9, 15, -12, 6.2);
      // under the windows: low cabinets with things on top; between windows (x -4.9, -0.7, 3.5, 7.7, 11.9) tall things
      for (const x of [-4.9, -0.7, 3.5, 7.7, 11.9]) { const k = pick(['cooler', 'cabinet', 'shelf', 'lockers', 'vending']); (T[k] ? one : pc)(k, [x, 5.75, 0], 0, T[k] ? { cast: true } : { w: 1.0, h: 1.9, seed: x | 0 }); one('poster', [x, 6.08, 2.6], 0); }
      for (let x = -8.2; x < 14; x += 1.3) { if ([-4.9, -0.7, 3.5, 7.7, 11.9].some(g => Math.abs(g - x) < 0.8)) continue; one(pick(['cabinet', 'boxes', 'cabinet']), [x, 5.75, 0], 0, { cast: true }); surface(x, 5.75, 1.0, 0.55); }
      // each desk (worlds.js office: x -2.2 1.6 5.4 9.0, y 2.6 and 4.6, top at 0.75): papers, binders, a mug, a lamp; a divider behind
      for (const x of [-2.2, 1.6, 5.4, 9.0]) for (const y of [2.6, 4.6]) { surface(x, y + 0.4, 0.75, 1.2); one('divider', [x, y + 0.85, 0], 0); one('bin', [x + 0.75, y + 0.1, 0], 0); }
      band(['box', 'boxes', 'bin', 'cooler', 'plantS'], -8, 14, 1.0, 1.0, 1.9, { rad: 0.4 });
      band(['box', 'bin', 'plantS', 'books', 'papers', 'boxes'], -8, 14, 0.6, 0.35, 1.0, { rad: 0.3 }); ring(['papers', 'books', 'mug', 'box', 'bin', 'plantS']);
      band(['papers', 'books', 'box', 'bin', 'mug'], -6, 13, 0.7, -3.2, -1.3, { rad: 0.3 });
      for (const x of [-8.9, 14.9]) for (let y = -3; y < 6; y += 1.4) one(pick(['frame', 'poster']), [x, y, 1.7], x < 0 ? 270 : 90);
      for (let x = -6; x < 14; x += 2.4) pc('sign', [x, 3.6, 3.0], 0, { text: pick(['SALES', 'HR', 'IT', 'EXIT', 'MEETING', 'TEAM B']), pole: 0.01, w: 0.8, h: 0.3 });
    },
    home() {
      ceiling(3.6, -9, 15, -12, 4.6, [0.42, 0.3, 0.24], false);
      wall(['frame', 'frame', 'shelfW', 'poster', 'frame'], 4.43, -8.5, 14.5, 0.8, 1.3, 2.7, x => Math.abs(x + 5.6) < 1.3 || Math.abs(x - 11.6) < 1.3);
      for (let x = -8.4; x < 14.5; x += 1.5) { if (Math.abs(x + 5.6) < 1.3 || Math.abs(x - 11.6) < 1.3 || !clear(x, 4.0, 0.4, true)) continue; const k = pick(['cabinet', 'shelf', 'pot', 'boxes', 'vase']); (T[k] ? one : pc)(k, [x, 4.05, 0], 0, T[k] ? { cast: true } : { w: 1.1, h: 1.8, seed: x | 0 }); if (k === 'cabinet') surface(x, 4.05, 1.0, 0.55); }
      band(['cushion', 'toy', 'books', 'box', 'plantS', 'bin', 'pot'], -8, 14, 0.75, 1.0, 3.0, { rad: 0.35 });
      band(['toy', 'books', 'cushion', 'box', 'plantS'], -8, 14, 0.6, 0.35, 1.0, { rad: 0.3 }); ring(['toy', 'books', 'cushion', 'mug', 'plantS']);
      band(['toy', 'books', 'cushion', 'papers', 'mug'], -6, 13, 0.6, -3.2, -1.3, { rad: 0.3 });
      for (const x of [-8.9, 14.9]) for (let y = -3; y < 4; y += 1.2) one(pick(['frame', 'shelfW']), [x, y, 1.6], x < 0 ? 270 : 90);
    },
    hall() {
      wall(['banner'], 6.9, -9, 16, 1.5, 6.4, 6.6);
      for (let x = -9; x < 16; x += 1.5) { if (!clear(x, 6.2, 0.5, true)) continue; one(pick(['bust', 'candela', 'vase', 'pot']), [x, 6.4, 0], 0, { cast: true }); }
      band(['vase', 'pot', 'candela', 'box'], -8, 15, 1.1, 1.0, 3.2, { rad: 0.45, tall: true }); ring(['books', 'cushion', 'papers', 'vase']);
      band(['papers', 'books', 'cushion'], -6, 13, 0.8, -3.2, -1.3, { rad: 0.3 });
      for (const x of [-9.9, 15.9]) for (let y = -3; y < 7; y += 1.5) one(pick(['frame', 'banner']), [x, y, 3], x < 0 ? 270 : 90);
      for (let x = -8; x < 15; x += 2.2) for (const y of [2.0, 4.0]) one('candela', [x, y, 0], 0);
    },
    nature() {
      if (ctx.unify) {   // unify (P1q A/B): the city's park, not a forest: lawn things, planters, benches, bins, the towers behind
        band(['grass', 'flowers', 'papers', 'stone'], -12, 20, 0.5, -3.5, -1.2, { rad: 0.25 });
        band(['planter', 'bench', 'bin', 'flowers', 'bush', 'bollard', 'grass'], -12, 20, 0.6, 0.6, 3.0, { rad: 0.4 });
        band(['grass', 'flowers', 'papers'], -12, 20, 0.35, 0.2, 0.9, { rad: 0.25 }); ring(['grass', 'flowers', 'papers', 'stone']);
        band(['tree', 'bush', 'planter', 'bench', 'signpost', 'hedge', 'fountain'], -14, 22, 0.9, 3.0, 8.0, { rad: 0.6, tall: true });
        facade(10.5, -30, 40, 14, [1.0, 0.78, 0.45]);
        sky(30, 40, 90, 30, 80, CITY, [1.0, 0.78, 0.45]); return;
      }
      band(['grass', 'grass', 'fern', 'flowers', 'mushroom', 'stone'], -12, 20, 0.45, -3.5, -1.2, { rad: 0.25 });
      band(['grass', 'fern', 'flowers', 'stump', 'log', 'stone', 'mushroom', 'grass'], -12, 20, 0.4, 0.6, 3.0, { rad: 0.35 });
      band(['grass', 'flowers', 'fern', 'stone', 'mushroom'], -12, 20, 0.3, 0.2, 0.9, { rad: 0.25 }); ring(['grass', 'flowers', 'fern', 'stone', 'mushroom']);
      band(['fence', 'signpost', 'stump', 'log', 'bush', 'tree', 'pine', 'flowerbed'], -14, 22, 0.9, 3.0, 8.0, { rad: 0.6, tall: true });
      band(['grass', 'fern', 'flowers', 'bush'], -16, 24, 0.5, 3.0, 10.0, { rad: 0.3 });
      for (let k = 0; k < 40; k++) { const kind = r() < 0.6 ? 'pine' : 'tree', at = [-50 + 110 * r(), 12 + 30 * r(), 0], yaw = r() * 360, s = 1.6 + 1.6 * r(); if (!ctx.unify || at[1] < 15) pc(ctx.unify ? 'tree' : kind, at, yaw, { s }); }
      if (ctx.unify) sky(30, 50, 110, 30, 80, CITY, [1.0, 0.78, 0.45]);   // unify (P1q A/B): the city's towers to the horizon, not green ridges
      else sky(14, 120, 190, 18, 40, [0.4, 0.5, 0.62], null);   // far ridges to the horizon
    },
    ruins() {
      band(['rubble', 'stone', 'papers', 'signDown', 'tyre', 'rubble'], -12, 20, 0.5, -3.5, -1.2, { rad: 0.3 });
      band(['rubble', 'barrelR', 'cart', 'tyre', 'box', 'signDown', 'pole', 'rubble'], -12, 20, 0.55, 0.8, 3.2, { rad: 0.4 });
      band(['rubble', 'stone', 'papers', 'tyre', 'box'], -12, 20, 0.4, 0.2, 0.9, { rad: 0.25 }); ring(['rubble', 'stone', 'papers', 'tyre', 'signDown']);
      band(['wallbit', 'wallbit', 'rubble', 'pole', 'barrelR', 'crates', 'scaffold'], -16, 24, 1.1, 3.4, 8.5, { rad: 0.7, tall: true });
      // a broken skyline to the horizon (tall shells, a few warm fires in their windows)
      sky(22, 40, 90, 14, 46, ctx.unify ? CITY : [0.52, 0.44, 0.4], null);
      sky(16, 110, 170, 20, 60, ctx.unify ? CITY : [0.6, 0.52, 0.5], null);
    },
    city() {
      for (let x = -24; x < 38; x += 3.2 + 1.5 * r()) { if (!clear(x, 6.6, 0.6, true)) continue; const k = pick(['stall', 'planter', 'newsbox', 'mailbox', 'bin', 'bike', 'kiosk', 'phonebooth', 'cafetable']); (T[k] ? one : pc)(k, [x, 6.4, 0], 0, T[k] ? { cast: true } : {}); }
      for (let x = -24; x < 38; x += 2.2) one('poster', [x, 7.55, 1.6 + 0.5 * r()], 0);
      band(['planter', 'bin', 'box', 'bike', 'cafetable', 'chair', 'bollard', 'cone', 'hydrant'], -12, 20, 0.9, 4.6, 6.2, { rad: 0.4, tall: true });
      band(['papers', 'box', 'bin', 'signDown'], -10, 18, 0.9, -3.4, -1.2, { rad: 0.3 });
      band(['cone', 'box', 'papers', 'tyre'], -12, 20, 1.2, 0.6, 3.6, { rad: 0.5 }); ring(['papers', 'box', 'bin', 'cone']);
      facade(7.6, -24, 38, 14, [1.0, 0.5, 0.75]);
      for (let x = -24; x < 38; x += 1.6) one(pick(['plantS', 'bottle', 'box', 'bin']), [x, 7.3, 0], 0);
      sky(30, 30, 70, 30, 80, ctx.unify ? CITY : [0.2, 0.16, 0.3], [1.0, 0.78, 0.45]);
    },
    rooftop() {
      band(['pot', 'vent', 'antenna', 'box', 'boxes', 'cooler', 'barrelR', 'chair'], -12, 20, 0.8, 1.0, 5.6, { rad: 0.45, tall: true });
      band(['pot', 'box', 'papers', 'bin', 'plantS'], -10, 18, 0.7, -3.3, -1.3, { rad: 0.3 }); ring(['plantS', 'box', 'bottle', 'papers']);
      for (let x = -12; x < 20; x += 1.4) one(pick(['plantS', 'bottle', 'pot']), [x, 6.15, 1.1], 0);
    },
  };
  W[name]?.();
  return n;
}

// hero layer (P1q round 3, rank 3 "hero prop"): the reel's one hero is built far finer than a set prop and has its own light,
// on only through its insert. A clock (the line's "every clock keeps ticking") is a twin-bell alarm clock: a turned brass case,
// a painted dial (60 minute marks, 12 numerals), a glass, three hands with the second hand ticking each second, two bells and a
// hammer, feet. Other heroes keep their catalog model and get the light. Returns { group | null, tick(f) }.
const dialTex = () => canvasTex(512, 512, (g, w) => { g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, w, w); const c = w / 2; g.translate(c, c);
  for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * Math.PI / 30); g.fillStyle = '#2a2420'; const big = i % 5 === 0; g.fillRect(big ? -5 : -2, -c * 0.94, big ? 10 : 4, big ? 34 : 18); g.restore(); }
  g.fillStyle = '#2a2420'; g.font = '900 64px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6; g.fillText(String(i), Math.sin(a) * c * 0.68, -Math.cos(a) * c * 0.68); }
  g.font = 'italic 700 30px Georgia, serif'; g.fillStyle = '#8a1e14'; g.fillText('KEEPS TIME', 0, c * 0.32); });
export function heroProp(K, name, at, yaw, { frames = [0, 0] } = {}) {
  const [x, y, z] = at, out = { group: null, lights: [] };
  if (/clock/.test(name)) {
    const g = new THREE.Group(), R = 0.15, brass = K.mat([0.95, 0.66, 0.22], 0.28, { metal: 0.85 }), dark = K.mat([0.12, 0.1, 0.09], 0.5), red = K.mat([0.8, 0.12, 0.08], 0.4);
    const mesh = (geo, m, p = [0, 0, 0], r = [0, 0, 0]) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    const H = R + 0.06;   // the dial's centre above the feet (three: x right, y up, z toward the camera side is -y Blender)
    mesh(new THREE.LatheGeometry([[R * 0.9, -0.03], [R * 1.02, -0.03], [R * 1.08, -0.02], [R * 1.1, 0.0], [R * 1.08, 0.02], [R * 1.02, 0.03], [R * 0.95, 0.03]].map(([a, b]) => new THREE.Vector2(a, b)), 128), brass, [0, H, 0], [Math.PI / 2, 0, 0]);
    mesh(new THREE.CylinderGeometry(R * 1.0, R * 1.0, 0.06, 128, 1, false), brass, [0, H, 0.012], [Math.PI / 2, 0, 0]);
    mesh(new THREE.TorusGeometry(R * 0.98, 0.012, 24, 128), brass, [0, H, -0.032]);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(R * 0.93, 128), new THREE.MeshStandardMaterial({ map: dialTex(), roughness: 0.7 })); dial.position.set(0, H, -0.025); dial.rotation.y = Math.PI; dial.userData.noInk = true; g.add(dial);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(R * 1.6, 96, 24, 0, Math.PI * 2, 0, 0.62), Object.assign(new THREE.MeshStandardMaterial({ color: 0xddeeff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false })));
    glass.position.set(0, H, R * 1.6 * Math.cos(0.62) - 0.04); glass.rotation.x = -Math.PI / 2; glass.userData.noInk = true; g.add(glass);
    const hand = (len, w, m, zoff) => { const p = new THREE.Group(); p.position.set(0, H, -0.03 - zoff); const b = mesh(new THREE.BoxGeometry(w, len, 0.004, 1, 8, 1), m, [0, len / 2 - 0.012, 0]); g.remove(b); p.add(b); g.add(p); return p; };
    const hh = hand(R * 0.5, 0.014, dark, 0.002), mh = hand(R * 0.78, 0.009, dark, 0.006), sh = hand(R * 0.86, 0.004, red, 0.01);
    mesh(new THREE.SphereGeometry(0.012, 32, 16), brass, [0, H, -0.045]);
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(0.065, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), brass, [s * 0.09, H + R * 0.95, 0.01], [0, 0, s * -0.5]);
      mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 24), brass, [s * 0.06, H + R * 0.85, 0.01], [0, 0, s * -0.5]);
      mesh(new THREE.CylinderGeometry(0.01, 0.02, R + 0.05, 32), brass, [s * R * 0.62, (H - R * 0.55) / 2 + 0.005, 0.01], [0, 0, s * 0.35]);
      mesh(new THREE.SphereGeometry(0.018, 32, 16), dark, [s * R * 0.78, 0.012, 0.01]); }
    mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 16), brass, [0, H + R * 1.12, 0.01], [0, 0, Math.PI / 2]); mesh(new THREE.SphereGeometry(0.014, 24, 12), brass, [0, H + R * 1.12, 0.01]);
    mesh(new THREE.TorusGeometry(0.05, 0.007, 16, 64, Math.PI), brass, [0, H + R * 1.25, 0.03]);
    for (const k of [-1, 1]) mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 24), brass, [k * 0.05, H, 0.055], [Math.PI / 2, 0, 0]);
    g.scale.setScalar(1.15); g.position.copy(new THREE.Vector3(x, z, -y)); g.rotation.y = yaw * Math.PI / 180 + Math.PI; g.name = `${name}@hero`; K.add(g, K.root);   // built facing three -z: turned to face -y as the catalog front
    out.group = g; out.set = f => { const s = Math.floor(f / 30); sh.rotation.z = -s * Math.PI / 30; mh.rotation.z = -(55 + s / 60) * Math.PI / 30; hh.rotation.z = -(10 + 55 / 60) * Math.PI / 6; };
    out.set(0);
  }
  // its own light: a warm key from above the camera side and a small rim from behind, up only through its insert
  const key = K.spot([x - 0.6, y - 1.1, z + 1.3], [x, y, z + 0.2], [1.0, 0.82, 0.55], 0, { angle: 22, pen: 0.5, dist: 4, shadow: true });
  const rim = K.point([x + 0.3, y + 0.5, z + 0.6], [1.0, 0.6, 0.35], 0, 2.5);
  out.lights = [[key, 9], [rim, 2.5]];
  const [a, b] = frames, up = f => Math.min(1, Math.max(0, (f - a) / 6)) * Math.min(1, Math.max(0, (b - f) / 6));
  out.tick = f => { for (const [l, p] of out.lights) l.intensity = p * up(f); out.set?.(f); };
  return out;
}
