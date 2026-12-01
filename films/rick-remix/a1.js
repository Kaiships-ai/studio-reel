// rick-remix with p1q all-out lane A1's outdoor worlds (02/12), opt-in by ?try=ALLOUT:1 (or globalThis.RR_ALLOUT), on top of
// CANON (and L2): the outdoor places rebuilt in sculpted, painted volume from the kit's outdoor sets (kit/sets/outdoor-*.js)
// and props (kit/props/outdoor/), laid out to rick's frames per shot. Off: nothing here runs.
//   hill (SH130)        the sunset hillside, the hand cart, the sun with its rays, the pink range, lilac clouds
//   farm (SH140 SH190 SH220 SH230) the castle on its hill, the town, the patchwork plain, the winding path, the peak
//   farm night (SH150), gate (SH120), bars (SH160), wallwalk (SH170), street (SH180), ruins (SH200), balcony (SH070), jarin (SH210)
// Each place's dresser hides the stand-in pieces it replaces (by what they are, never by index) and adds its own; per-frame
// pieces (the sun's rays, birds) run from one anim, 'a1Anim', that acts.js keys on every act when ALLOUT is on.
import * as THREE from 'three';
import { rng } from '/styles/stick-man/engine/rng.js';
import { terrain, groundAt, groundPaint, bump, mountain, range, ribbon, fields, grassClumps, tree, crops } from '/styles/stick-man/kit/sets/outdoor-land.js';
import { castle, gatehouse, tower, squareTower, wall, banner, archWall, bars as cellBars, arcade, ringTrack, PALETTES } from '/styles/stick-man/kit/sets/outdoor-castle.js';
import { town, house, TOWN_PALETTES } from '/styles/stick-man/kit/sets/outdoor-town.js';
import { glowMat as glowMatW } from '/styles/stick-man/kit/sets/outdoor-paint.js';
import { builtGroup } from '/styles/stick-man/kit/props/built.js';
import { sun, moon, cloud, birds, skyDome } from '/styles/stick-man/kit/sets/outdoor-sky.js';
import { grassMap, dirtMap, stoneMap, paintMat, noise2 } from '/styles/stick-man/kit/sets/outdoor-paint.js';

const QS = new URLSearchParams(globalThis.location?.search || '');
export const ALLOUT = (QS.get('try') || '').split(',').map(x => x.split(':')).find(([k]) => k === 'ALLOUT')?.[1] || globalThis.RR_ALLOUT || null;

// ---------------------------------------------------------------- helpers
const centre = (o, c = new THREE.Vector3()) => new THREE.Box3().setFromObject(o).getCenter(c);
// hide every mesh under K.root that `pred(mesh, centreInBlender, size)` picks; returns how many
function hide(K, pred) { K.root.updateMatrixWorld(true); const b = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(); let n = 0;
  K.root.traverse(o => { if (!o.isMesh || !o.visible || o.userData.a1) return; b.setFromObject(o); b.getCenter(c); b.getSize(s); if (pred(o, [c.x, -c.z, c.y], [s.x, s.z, s.y])) { o.visible = false; n++; } }); return n; }
// repaint: the stand-in meshes pred picks keep their place and their anims, and take a painted material
function repaint(K, pred, mat) { K.root.updateMatrixWorld(true); const b = new THREE.Box3(), c = new THREE.Vector3(), z = new THREE.Vector3(); let n = 0;
  K.root.traverse(o => { if (!o.isMesh || !o.visible || o.userData.a1) return; b.setFromObject(o); b.getCenter(c); b.getSize(z); if (pred(o, [c.x, -c.z, c.y], [z.x, z.z, z.y])) { o.material = typeof mat === 'function' ? mat(o) : mat; n++; } }); return n; }
const isDome = o => o.renderOrder <= -10 && o.material?.side === THREE.BackSide && o.geometry?.type === 'SphereGeometry';
const isCard = o => o.geometry?.type === 'PlaneGeometry' && o.material?.isMeshBasicMaterial && o.material.userData?.canon;
function put(K, obj) { obj.traverse(o => { o.userData.a1 ??= true; }); K.root.add(obj); return obj; }
// a kit prop (kit/props/outdoor/outdoor.js, built.js) stood at Blender [x, y, z], turned yaw degrees (0: front to -y)
function prop(K, name, [x, y, z = 0], yaw = 0, s = 1) { const g = builtGroup(name); g.position.copy(K.B(x, y, z)); g.rotation.y = yaw * Math.PI / 180; g.scale.setScalar(s); return put(K, g); }
// every act keys 'a1Anim' (acts.js), so every place has one: a place's per-frame updates run in it, none for a still place
const LIVE = new WeakMap();
function animate(K, list) { LIVE.get(K).push(...list.filter(Boolean)); }

// ---------------------------------------------------------------- SH130 the hill at sunset
function hill(K) {
  const slab = []; K.root.traverse(o => { if (o.isMesh && o.geometry?.type === 'BoxGeometry' && o.geometry.parameters.width === 60) slab.push(o); });
  const base = groundAt(K.root, { meshes: slab });   // the slope the cast and the cart stand on (rises to +x)
  // the hand cart under the jar: the kit's cart (spoked wheels, plank bed, shafts to him) for the block bed and drum wheels
  const cx = -1.4, cz = Math.tan(0.22) * cx;
  hide(K, (m, c) => !m.material?.isMeshBasicMaterial && Math.abs(c[0] - cx) < 1.1 && Math.abs(c[1]) < 0.75 && c[2] < cz + 0.6 && c[2] > cz - 0.1 && (m.geometry?.type === 'BoxGeometry' || m.geometry?.type === 'CylinderGeometry'));
  hide(K, (m, c, sz) => m.geometry?.type === 'BoxGeometry' && c[0] > cx + 0.9 && c[0] < 0.7 && Math.abs(c[1]) < 0.1 && sz[2] < 0.1);   // the old shaft
  { const g = prop(K, 'outdoor/hand-cart', [cx - 0.1, 0, cz - 0.08], 90, 0.95); g.rotation.order = 'ZYX'; g.rotation.z = 0.22; }
  // the old sun disc and its block rays, the canon's range card
  hide(K, (o, c) => (c[1] > 38 && c[1] < 42 && o.material?.isMeshBasicMaterial) || isCard(o) || isDome(o));
  put(K, skyDome({ zenith: [0.5, 0.34, 0.62], mid: [0.96, 0.52, 0.56], horizon: [1, 0.82, 0.56], top: 0.25, midAt: 0.8, glow: [1, 0.86, 0.6], glowAz: 7, glowW: 0.18, wisps: 26, wisp: [1, 0.8, 0.82], seed: 31 }).group);
  const dusk = [0.58, 0.3, 0.46], far = [0.86, 0.5, 0.56];
  const height = (x, y) => base(x, y) + 0.012 + Math.max(0, 0.5 * (Math.sin(x * 0.35 + y * 0.2) + 0.6 * Math.sin(x * 0.11 - y * 0.3)) + 0.3) * Math.min(1, Math.max(0, y - 2.5) / 6);
  put(K, terrain({ x0: -30, x1: 30, y0: -12, y1: 16, nx: 140, ny: 90, bias: 1.4, height, tile: 1.6, map: grassMap({ base: [0.6, 0.38, 0.52], seed: 31, flowers: false, blades: 9000 }),
    paint: (x, y, z, s, n) => { const rim = Math.max(0, Math.min(1, (y - 8) / 8)); return [dusk[0] + 0.5 * rim, dusk[1] + 0.22 * rim, dusk[2] + 0.06 * rim].map(v => v * (0.9 + 0.2 * n.fbm(x * 0.2, y * 0.2))); }, name: 'a1-hill' }));
  // grass in volume over the slope, taller and darker on the crest against the sun
  put(K, grassClumps({ x0: -14, x1: 14, y0: -8, y1: 14, n: 5200, h: 0.2, height, root: [0.26, 0.1, 0.22], tip: [0.56, 0.3, 0.44], seed: 31, lean: 0.4, keep: (x, y) => !(Math.abs(y) < 1.4 && x > -3.4 && x < 1.8) }));
  put(K, grassClumps({ x0: -30, x1: 30, y0: 6, y1: 16, n: 3000, h: 0.5, height, root: [0.22, 0.08, 0.2], tip: [0.45, 0.22, 0.34], seed: 32, lean: 0.35 }));
  // the pink range low at left, paler with distance
  const pink = range({ x0: -260, x1: -20, y: 260, n: 4, h: [30, 55], R: [60, 90], seed: 7, snow: null, gullies: 0.25, rock: [0.95, 0.6, 0.72], far: [1, 0.74, 0.7], farK: 0.2 });
  put(K, pink);
  const S = sun({ at: [38, 300, 40], r: 34, color: [1, 0.96, 0.76], halo: [1, 0.6, 0.36], rays: [1, 0.82, 0.6], rayK: 1.0, haloK: 1.1 }); put(K, S.group);
  for (const [x, z, w, s] of [[-70, 66, 80, 3], [-20, 100, 64, 5], [60, 84, 90, 9], [-110, 36, 60, 11], [110, 120, 70, 15]]) put(K, cloud({ at: [x, 280, z], w, seed: s, top: [1, 0.84, 0.82], under: [0.62, 0.44, 0.74], puffs: 9, flat: 0.42 }).group);
  const fl = birds({ at: [52, 120, 26], n: 6, spread: [14, 4, 5], size: 1.3, drift: [-0.04, 0, 0.005], seed: 13 }); put(K, fl.group);
  animate(K, [S.update, fl.update]);
}


// ---------------------------------------------------------------- the farm: SH140 SH190 SH220 SH230 (day), SH150 (night)
// rick SH140: the pink castle on its plateau over a town, the patchwork plain with hedgerows and round trees, the path winding
// from the camp to the castle, the sun low behind the keep, pink ranges in the haze; SH230 tilts down the snowy peak at right
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const PEAK = [95, 480, 150];   // SH230's peak (x, y, height), behind the castle and right of it as in rick's SH140 (acts.js re-aims SH230 on it)
const PATH = [[1.1, -12], [1.05, 4], [0.2, 12], [-2.5, 22], [2, 38], [-1, 56], [-6, 78], [-9, 96], [-12, 108]];
function farmLand(night) {
  const plateau = (x, y) => { const u = (x + 14) / 46, v = (y - 124) / 22, d = Math.hypot(u, v); return 13 * smooth((1.15 - d) / 0.45); };
  const roll = (x, y) => (y < 10 ? 0 : 1.6 * smooth((y - 10) / 20) * (Math.sin(x * 0.07 + y * 0.03) + 0.7 * Math.sin(x * 0.023 - y * 0.05 + 1)));
  const height = (x, y) => (Math.abs(x) < 14 && y < 10 ? 0 : Math.max(roll(x, y), plateau(x, y)) * smooth((Math.max(Math.abs(x) - 14, y - 10)) / 12 + 0.0001)) + (y > 180 ? (y - 180) * 0.25 : 0);
  return { height, plateau };
}
function farm(K, o, night = false) {
  hide(K, (m, c, sz) => isCard(m) || isDome(m) || (c[1] > 9 && c[1] < 66 && sz[2] < 0.2 && sz[0] > 50) || (c[1] > 76 && c[1] < 112 && sz[0] < 12) || (m.material?.isMeshBasicMaterial && c[1] > 100 && c[2] > 20) || (Math.abs(c[0] - 60) < 12 && Math.abs(c[1] - 230) < 12));   // the cards, the block city and castle, the old cone peak and its cap
  hide(K, (m, c, sz) => m.geometry?.type === 'BoxGeometry' && sz[0] >= 150 && sz[2] < 0.3);   // the flat ground box: the terrain below replaces it
  hide(K, (m, c, sz) => m.geometry?.type === 'BoxGeometry' && Math.abs(c[0] - 1.1) < 0.2 && sz[0] < 1.2 && sz[1] > 15 && sz[2] < 0.05);   // review r1: the set's straight 1 m path strip (the wide orange path): the ribbon below replaces it
  const { height } = farmLand(night), sky = night ? null : [1, 0.82, 0.7];
  // the camp's laundry line: the kit's line with its cloths for the block posts and cloth panels
  hide(K, (m, c, sz) => m.geometry?.type === 'BoxGeometry' && c[1] > 2.15 && c[1] < 2.35 && c[0] > -3.7 && c[0] < -0.2 && sz[1] < 0.2);
  prop(K, 'outdoor/laundry-line', [-1.95, 2.25, 0], 0, 1.1);
  const near = night ? [0.26, 0.4, 0.42] : [0.5, 0.7, 0.3], fieldP = fields({ seed: 33, rowK: 0.32, palette: night ? [[0.2, 0.32, 0.4], [0.26, 0.36, 0.42], [0.22, 0.3, 0.36]] : undefined });   // review r1: furrows, not flat fields
  const paint = (x, y, z, sl, n) => { const b = 0.9 + 0.2 * n.fbm(x * 0.08, y * 0.08); let c = y < 14 ? near.map(v => v * b) : fieldP(x, y).map(v => v * b);
    if (y > 96 && y < 150) c = c.map((v, i) => v + ((night ? [0.24, 0.3, 0.36] : [0.6, 0.66, 0.34])[i] - v) * smooth((y - 96) / 10));
    if (sky) c = c.map((v, i) => v + (sky[i] - v) * 0.5 * smooth((y - 60) / 160)); return c.map(v => v * (1 - Math.min(0.25, sl * 0.4))); };
  const G = put(K, terrain({ x0: -160, x1: 160, y0: -14, y1: 320, nx: 220, ny: 200, bias: 2.0, height, paint, tile: 2.2, map: grassMap({ base: [0.86, 0.9, 0.78], seed: 41 }), name: 'a1-farm' }));
  // the path from the camp to the castle gate
  put(K, ribbon({ pts: PATH, w: t => 0.34 + 0.9 * t, height, lift: 0.025, map: dirtMap({ base: night ? [0.4, 0.36, 0.48] : [0.6, 0.4, 0.3], seed: 6 }), tile: 1.1 }));   // review r1: a foot path, earth brown, not a wide orange road
  // the castle on its plateau and the town on the slope below it
  const C = castle({ at: [-14, 128, height(-14, 128)], s: 1.15, P: night ? PALETTES.night : PALETTES.pink, night, seed: 31, spires: 7, glow: night ? 0.15 : 0.35, fog: false }); put(K, C);
  put(K, town({ x0: -60, x1: 30, y0: 96, y1: 118, n: 70, seed: 17, height, face: [0, -10], pal: night ? TOWN_PALETTES.night : { ...TOWN_PALETTES.pink, fog: false }, avoid: (x, y) => Math.abs(x + 14) < 26 && y > 110, scale: 0.9 }));
  put(K, town({ x0: -110, x1: 90, y0: 120, y1: 170, n: 60, seed: 18, height, face: [0, -10], pal: night ? TOWN_PALETTES.night : TOWN_PALETTES.pink, avoid: (x, y) => Math.abs(x + 14) < 30 && y < 150, scale: 0.9 }));
  // round trees along the hedgerows and the path, a big tree at the camp's right
  const r = rng(5); for (let i = 0; i < 70; i++) { const x = -90 + 180 * r(), y = 16 + 90 * r(); if (Math.abs(x) < 6 && y < 30) continue; put(K, tree({ at: [x, y, height(x, y)], h: 3 + 3 * r(), crown: 1.2 + 1.2 * r(), lumps: 4, seed: 100 + i, leaf: night ? [0.12, 0.22, 0.24] : [0.3, 0.5, 0.22] })); }
  // the far range in the haze, the snowy peak at right (SH230's)
  put(K, range({ x0: -420, x1: 380, y: 420, n: 7, h: [60, 120], R: [90, 140], seed: 9, snow: null, gullies: 0.25, rock: night ? [0.26, 0.28, 0.5] : [0.95, 0.68, 0.66], far: night ? [0.2, 0.24, 0.45] : [1, 0.82, 0.72], farK: 0.55 }));
  put(K, mountain({ at: [PEAK[0], PEAK[1]], R: 100, H: PEAK[2], seed: 23, gullies: 0.7, snow: 0.84, rock: night ? [0.3, 0.32, 0.55] : [0.93, 0.86, 0.95], shade: night ? [0.18, 0.2, 0.4] : [0.6, 0.52, 0.72], far: night ? [0.2, 0.24, 0.45] : [1, 0.86, 0.8], farK: 0.06, tile: 22, snowCol: [1, 0.96, 0.98],
    strata: 11, flutes: 34, na: 260, nr: 96 }));   // review r1: rock beds and fluted cliffs in pale lilac (rick SH230), not a flat cone
  // sky, sun or moon
  if (night) { put(K, skyDome({ zenith: [0.06, 0.1, 0.3], mid: [0.15, 0.22, 0.5], horizon: [0.26, 0.34, 0.6], top: 0.3, midAt: 0.8, stars: 320, seed: 33 }).group); const Mn = moon({ at: [-40, 220, 70], r: 6 }); put(K, Mn.group); }
  else { put(K, skyDome({ zenith: [0.95, 0.62, 0.5], mid: [1, 0.76, 0.56], horizon: [1, 0.9, 0.66], top: 0.2, midAt: 0.75, glow: [1, 0.94, 0.7], glowAz: 2, glowW: 0.14, wisps: 20, wisp: [1, 0.9, 0.85], seed: 34 }).group);
    const S = sun({ at: [58, 460, 62], r: 24, color: [1, 0.97, 0.82], halo: [1, 0.78, 0.5], rays: [1, 0.9, 0.7], rayK: 0.35, haloK: 1.1 }); put(K, S.group);
    const fl = birds({ at: [16, 70, 22], n: 5, spread: [8, 3, 3], size: 0.9, seed: 14 }); put(K, fl.group); animate(K, [S.update, fl.update]); }
  // grass in volume at the lens, off the path and the camp
  const off = (x, y) => !(Math.abs(x - 1.1) < 0.9 && y < 14) && !(x > -5 && x < 5 && y > -1.5 && y < 3.2);
  // a vegetable patch before the camp, left of the path (rick SH140's cabbages), and a short row right of it
  if (!night) { put(K, crops({ x0: -3.6, x1: 0.2, y0: -4.6, rows: 4, gap: 0.62, step: 0.5, size: 0.2, height, leaf: [0.16, 0.4, 0.12], heart: [0.46, 0.7, 0.24], seed: 52, keep: (x, y) => Math.abs(x - 1.1) > 0.7 }));
    put(K, crops({ x0: 2.4, x1: 5.2, y0: -3.6, rows: 2, gap: 0.7, step: 0.55, size: 0.17, height, leaf: [0.3, 0.46, 0.1], heart: [0.7, 0.72, 0.26], seed: 53 })); }
  put(K, grassClumps({ x0: -8, x1: 9, y0: -8, y1: 10, n: 2600, h: 0.22, height, root: night ? [0.08, 0.16, 0.2] : [0.22, 0.36, 0.14], tip: night ? [0.24, 0.4, 0.44] : [0.62, 0.8, 0.36], seed: 41, keep: off }));
}
function farmNight(K, o) { farm(K, o, true); }

// ---------------------------------------------------------------- SH120 the city gate
// rick: the gate fills the frame, two round towers with grey caps and banners, a crenellated block, a round arch with a
// voussoir ring, the gate leaves open on a sunny street of white houses, a sandy road with ruts, grass at its edges
function gate(K) {
  hide(K, (m, c, sz) => isCard(m) || (c[1] > 10.5 && c[1] < 15 && sz[2] > 1) || (c[1] > 15 && c[1] < 50 && sz[0] < 8) || (m.geometry?.type === 'SphereGeometry' && c[2] > 1.5 && Math.abs(c[0]) > 7)
    || (m.geometry?.type === 'CylinderGeometry' && sz[2] > 2 && Math.abs(c[0]) > 7 && c[1] < 12));
  hide(K, (m, c, sz) => m.geometry?.type === 'BoxGeometry' && sz[0] >= 100 && sz[2] < 0.3);   // the flat ground: the terrain replaces it
  const height = (x, y) => (Math.abs(x) < 3 && y < 11 ? 0 : 0.04 * Math.sin(x * 1.3) * Math.sin(y * 0.7));
  const sand = [0.95, 0.84, 0.62];
  put(K, terrain({ x0: -60, x1: 60, y0: -20, y1: 90, nx: 140, ny: 120, bias: 1.8, height, tile: 1.8, map: dirtMap({ base: [0.9, 0.8, 0.6], seed: 8 }),
    paint: (x, y, z, sl, n) => { const edge = Math.max(0, Math.min(1, (Math.abs(x) - 3.4) / 2.5)), g = [0.6, 0.72, 0.36]; return sand.map((v, i) => (v + (g[i] - v) * edge * (n.fbm(x * 0.4, y * 0.4) > 0.45 ? 1 : 0.35)) * (0.92 + 0.12 * n.fbm(x * 0.2, y * 0.2))); }, name: 'a1-gate-ground' }));
  for (const sx of [-0.75, 0.75]) put(K, ribbon({ pts: [[sx, -20], [sx * 1.05, -6], [sx * 0.95, 4], [sx, 11]], w: 0.22, height, lift: 0.01, map: dirtMap({ base: [0.72, 0.58, 0.4], seed: 9 }), tile: 0.8, wobble: 0.25, name: 'a1-rut' }));
  const G = gatehouse({ w: 5, h: 6.4, W: 11.5, H: 15, D: 6, r: 3.7, Ht: 20, P: PALETTES.white, seed: 41 }); G.position.copy(K.B(0, 11, 0)); put(K, G);
  // the wall running off either side, and a tall castle tower far behind over the gate
  for (const sx of [-1, 1]) put(K, wall({ a: [sx * 13, 13], b: [sx * 40, 14], h: 12, t: 2, P: PALETTES.white, seed: 44 }));
  const far = tower({ r: 4, h: 34, roof: 'cone', roofH: 12, P: PALETTES.white, seed: 45, windows: 4 }); far.position.copy(K.B(-3, 60, 0)); put(K, far);
  // the street beyond the arch: white houses either side of a road running away
  put(K, town({ x0: -26, x1: 26, y0: 19, y1: 70, n: 46, seed: 29, height, face: [0, -11], jitter: 0.3, pal: TOWN_PALETTES.day, avoid: (x, y) => Math.abs(x) < 3.2, scale: 1.0, timber: 0.5 }));
  prop(K, 'outdoor/market-stall', [-3.4, 7.2], 90); prop(K, 'outdoor/market-stall', [3.5, 8.6], -90); prop(K, 'outdoor/hand-cart', [3.6, -1.5], 200);
  put(K, grassClumps({ x0: -9, x1: 9, y0: -12, y1: 9, n: 900, h: 0.26, height, root: [0.3, 0.42, 0.16], tip: [0.66, 0.8, 0.34], seed: 51, keep: (x, y) => Math.abs(x) > 3.3 }));
}

// ---------------------------------------------------------------- night pieces shared by SH160 and SH170: rick's moonlit hill
// a teal-blue hill with a pale road zigzagging up it, a lone tree on the crest, the moon, a deep blue starry sky
function nightHill(K, { base = 0, hills = [[4, 34, 16, 10, 9]], road = null, treeAt = null, moonAt = [0.5, 90, 30], moonR = 3.2, x0 = -60, x1 = 60, y0 = 1, y1 = 160, flat = 10 } = {}) {
  const hs = hills.map(([x, y, rx, ry, h]) => bump(x, y, rx, ry, h));
  const height = (x, y) => base + hs.reduce((t, f) => Math.max(t, f(x, y)), 0) * smooth((y - flat) / 6);
  put(K, terrain({ x0, x1, y0, y1, nx: 120, ny: 110, bias: 1.5, height, tile: 2.4, map: grassMap({ base: [0.8, 0.9, 0.95], seed: 61, flowers: false }),
    paint: (x, y, z, sl, n) => [0.2, 0.36, 0.44].map((v, i) => v * (0.85 + 0.35 * Math.min(1, Math.max(0, (z - base) / 9))) * (0.9 + 0.2 * n.fbm(x * 0.2, y * 0.2)) * (i === 2 ? 1.05 : 1)), name: 'a1-nighthill' }));
  if (road) put(K, ribbon({ pts: road, w: 1.1, height, lift: 0.04, map: dirtMap({ base: [0.8, 0.82, 0.95], seed: 7 }), tile: 1.6, wobble: 0.15, name: 'a1-road' }));
  if (treeAt) put(K, tree({ at: [treeAt[0], treeAt[1], height(treeAt[0], treeAt[1])], h: 5, crown: 1.6, lumps: 5, seed: 71, leaf: [0.1, 0.2, 0.24], bark: [0.16, 0.12, 0.16] }));
  put(K, skyDome({ zenith: [0.04, 0.08, 0.3], mid: [0.12, 0.2, 0.52], horizon: [0.3, 0.4, 0.7], top: 0.25, midAt: 0.8, stars: 380, seed: 62 }).group);
  put(K, moon({ at: moonAt, r: moonR, haloK: 0.9 }).group);
  return height;
}
// SH160 the cell: a thick stone wall pierced by an arched window, timber bars with iron straps, the moonlit hill outside
function barsPlace(K) {
  hide(K, (m, c, sz) => isCard(m) || isDome(m) || (c[1] > -0.2 && c[1] < 1.2 && sz[2] > 0.9 && !(m.material?.isMeshBasicMaterial)) || (m.geometry?.type === 'CylinderGeometry' && m.geometry.parameters.radiusTop < 0.04 && c[1] > 0 && c[1] < 1)
    || (c[1] > 0.3 && c[1] < 0.5 && sz[2] < 0.1 && sz[0] > 2.5) || (c[1] > 11 && sz[0] < 6) || (m.material?.isMeshBasicMaterial && c[1] > 50 && m.geometry?.type === 'SphereGeometry'));
  hide(K, (m, c, sz) => m.geometry?.type === 'BoxGeometry' && sz[0] >= 15 && sz[2] < 0.3);
  put(K, archWall({ w: 3.0, spring: 3.9, W: 10, H: 9, thick: 1.0, P: PALETTES.night, seed: 51 }));
  const b = cellBars({ w: 2.9, spring: 3.9, n: 6 }); b.position.copy(K.B(0, 0.45, 0)); put(K, b);
  const height = nightHill(K, { hills: [[5, 30, 14, 9, 10], [-16, 42, 14, 10, 6]], road: [[2, 9], [7, 17], [1, 23], [8, 29], [4, 34]], treeAt: [5.5, 31], moonAt: [0.3, 90, 31], moonR: 3.4 });
  for (const [x, y, k] of [[-4.6, 13, 0], [-8, 17, 1], [7.5, 15, 2]]) { const h = house({ pal: TOWN_PALETTES.night, k, w: 4, d: 4, h: 3, rh: 2.4, seed: 80 + k }); h.position.copy(K.B(x, y, height(x, y) - 0.05)); h.rotation.y = 0.3 * (k - 1); put(K, h); }
}
// SH170 the wall walk: flagstones running to a round tower with a lit door and a steep slate cone, a parapet of merlons at
// right, the moonlit hill with its road beyond, far below
function wallwalkPlace(K) {
  hide(K, (m, c, sz) => isCard(m) || isDome(m) || (Math.abs(c[0] + 4.5) < 3 && Math.abs(c[1] - 6) < 3) || (c[0] > 2.9 && c[0] < 3.6 && sz[1] < 3 && sz[2] < 1)
    || (c[0] > 2.9 && c[0] < 3.6 && sz[1] > 20) || (c[0] < -2.9 && c[0] > -3.6 && sz[1] > 20) || (m.geometry?.type === 'PlaneGeometry' && Math.abs(c[0] + 2.4) < 0.3));
  const flag = paintMat('a1flag', stoneMap({ base: [0.62, 0.62, 0.82], rows: 4, cols: 3, seed: 63 }).map, { repeat: [1 / 3, 1 / 3] });
  hide(K, (m, c, sz) => sz[0] > 5.9 && sz[0] < 6.1 && sz[1] > 39);   // the walk's plain top: flagstones instead
  const walk = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 40), flag); walk.position.copy(K.B(0, 10, -0.15)); const uv = walk.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 40); put(K, walk);
  put(K, wall({ a: [3.25, 30], b: [3.25, -10], h: 1.25, t: 0.55, P: PALETTES.night, seed: 64 }));
  put(K, wall({ a: [-3.25, -10], b: [-3.25, 30], h: 0.9, t: 0.45, crenel: false, P: PALETTES.night, seed: 65 }));
  const T = tower({ r: 2.4, h: 9, roof: 'cone', roofH: 7.5, crenel: false, P: PALETTES.night, night: true, seed: 66, windows: 2 }); T.position.copy(K.B(-4.6, 6, 0)); put(K, T);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.1), glowMatW([1, 0.7, 0.36], 1.5)); door.position.copy(K.B(-2.17, 6, 1.05)); door.rotation.y = Math.PI / 2; put(K, door);
  nightHill(K, { base: -16, hills: [[10, 70, 30, 22, 34], [-30, 90, 30, 20, 18]], road: [[2, 48], [16, 56], [4, 64], [18, 72], [8, 80], [14, 88]], treeAt: [12, 74], moonAt: [-2, 120, 50], moonR: 4.5, y0: 30, flat: 36 });
}

// ---------------------------------------------------------------- SH070 the balcony over the courtyard (voidgate fix)
// rick: a long paved courtyard, arcaded wings with red banners either side, banner poles along the red carpet, a six-tower
// gate at its end, the city climbing the hills behind and snow mountains on the horizon. The old set showed the edge of the
// world here (voidgate 0.46: sky under the horizon, bare plaza past the army): the land now rises to a ridge and a range that
// close every line of sight inside the haze, and the courtyard is built wall to wall.
function balconyPlace(K) {
  const pz = -14;
  hide(K, (m, c, sz) => isDome(m) || (c[1] > 100 && c[2] > pz - 1) || (c[1] > 300) || (m.geometry?.type === 'BoxGeometry' && sz[0] >= 100 && Math.abs(c[2] - pz + 0.1) < 0.3));
  // the dome stands past the range (r 650, the film's far plane is 900): at the set's 300 the town and the mountains stood outside the sky
  put(K, skyDome({ zenith: [0.34, 0.56, 0.9], mid: [0.6, 0.78, 0.95], horizon: [0.86, 0.92, 0.97], top: 0.3, midAt: 0.75, wisps: 10, seed: 86, r: 650 }).group);
  const height = (x, y) => { const t = smooth((y - 104) / 260), side = smooth((Math.abs(x) - 70) / 160); return pz + Math.max(t * 70, side * 50 * smooth((y - 20) / 60)) + (t + side) * 6 * Math.sin(x * 0.05 + y * 0.03); };
  put(K, terrain({ x0: -320, x1: 320, y0: 2, y1: 470, nx: 170, ny: 150, bias: 1.6, height, tile: 3, map: grassMap({ base: [0.9, 0.95, 0.85], seed: 81, flowers: false }),
    paint: (x, y, z, sl, n) => { const paved = Math.abs(x) < 26 && y < 104, g = [0.5, 0.66, 0.36].map(v => v * (0.9 + 0.2 * n.fbm(x * 0.05, y * 0.05)));
      return paved ? [0.8, 0.77, 0.72].map(v => v * (0.94 + 0.08 * n.fbm(x * 0.5, y * 0.5))) : g; }, name: 'a1-balcony-land' }));
  for (const sx of [-1, 1]) {
    put(K, arcade({ a: [sx * 18.5, sx > 0 ? 4 : 100], b: [sx * 18.5, sx > 0 ? 100 : 4], h: 11, d: 12, bay: 4.2, seed: 61 + sx }).translateY(pz));
    for (let y = 10; y < 100; y += 8) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.5, 8), paintMat('a1pole', null, { color: [0.56, 0.42, 0.2] })); p.position.copy(K.B(sx * 2.3, y, pz + 2.75)); put(K, p);
      const bn = banner({ w: 0.8, h: 2.8, seed: 90 + y }); bn.position.copy(K.B(sx * 2.3 + sx * 0.05, y - 0.2, pz + 5.3)); put(K, bn); }
  }
  for (const y of [-1, 4]) for (const sx of [-1, 1]) { const T = tower({ r: 3.4, h: 22, roof: 'cone', roofH: 9, P: PALETTES.white, seed: 70 + y + sx, windows: 3 }); T.position.copy(K.B(sx * (y < 0 ? 20 : 12), 102, pz)); put(K, T); }
  const G = gatehouse({ w: 5, h: 7, W: 16, H: 14, D: 7, r: 3.3, Ht: 19, P: PALETTES.white, seed: 72 }); G.position.copy(K.B(0, 104, pz)); put(K, G);
  for (const sx of [-1, 1]) { put(K, wall({ a: [sx * 15, 104], b: [sx * 21, 104], h: 12, t: 2.4, P: PALETTES.white, seed: 73 }).translateY(pz)); put(K, wall({ a: [sx * 23, 104], b: [sx * 140, 112], h: 11, t: 2.4, P: PALETTES.white, seed: 74 }).translateY(pz)); }
  put(K, town({ x0: -150, x1: 150, y0: 118, y1: 330, n: 260, seed: 83, height, face: [0, -3], jitter: 0.4, pal: TOWN_PALETTES.day, scale: 1.25, timber: 0.4 }));
  for (const [x, y] of [[-14, 210], [26, 250], [-60, 270]]) { const T = tower({ r: 4.5, h: 30, roof: 'cone', roofH: 12, P: PALETTES.white, seed: 75 + x, windows: 4 }); T.position.copy(K.B(x, y, height(x, y))); put(K, T); }
  put(K, range({ x0: -420, x1: 420, y: 440, n: 11, h: [70, 125], R: [60, 95], seed: 84, snow: 0.55, rock: [0.62, 0.68, 0.82], shade: [0.42, 0.46, 0.64], far: [0.78, 0.84, 0.94], farK: 0.3, z: height(0, 430) - 4 }));
  for (let i = 0; i < 6; i++) put(K, cloud({ at: [-150 + i * 60, 560, 150 + 30 * (i % 2)], w: 50 + 14 * (i % 3), seed: 85 + i, k: 1, puffs: 8, flat: 0.4 }).group);
}

// ---------------------------------------------------------------- SH200 the city from the hill, the palace falls
// rick: from a wooded hill, the walled city spread below in warm haze, its roofs packed tight, the palace in the middle
// breaking up under a column of dust, birds lifting off. The palace shell, the falling blocks and the dust column stay.
function ruinsPlace(K) {
  const puff = m => m.material?.transparent && m.position.lengthSq() === 0;   // the dust column's puffs: placed by their anim, at the origin until then
  hide(K, (m, c, sz) => !puff(m) && (isCard(m) || isDome(m) || (m.geometry?.type === 'BoxGeometry' && sz[0] >= 200) || (c[1] < 34 && !(m.material?.isMeshBasicMaterial))
    || (c[1] > 34 && c[1] < 84 && !(Math.abs(c[0]) < 12 && c[1] > 58 && c[1] < 76) && !(m.material?.isMeshBasicMaterial) && sz[2] < 14)));
  // review r1: the palace's shell and its falling blocks were flat tan boxes: dressed stone now, the blocks courses of it
  const shellM = paintMat('a1:palace-shell', stoneMap({ base: [0.95, 0.86, 0.8], rows: 10, cols: 5, seed: 141 }).map, { normal: stoneMap({ base: [0.95, 0.86, 0.8], rows: 10, cols: 5, seed: 141 }).normal, normalScale: 0.8, repeat: [1.5, 3], rough: 0.9 });
  const blockM = paintMat('a1:palace-block', stoneMap({ base: [0.9, 0.8, 0.74], rows: 3, cols: 2, seed: 142 }).map, { normal: stoneMap({ base: [0.9, 0.8, 0.74], rows: 3, cols: 2, seed: 142 }).normal, normalScale: 0.8, rough: 0.92 });
  repaint(K, (m, c, sz) => !puff(m) && m.geometry?.type === 'BoxGeometry' && Math.abs(c[0]) < 12 && c[1] > 56 && c[1] < 78 && !m.material?.transparent, m => (Math.max(...new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).toArray()) > 6 ? shellM : blockM));
  const plateau = (x, y) => 0.25 * Math.sin(x * 0.2) * Math.sin(y * 0.17);
  const height = (x, y) => Math.max(plateau(x, y), bump(0, -48, 80, 20, 16)(x, y), bump(-90, 120, 70, 50, 26)(x, y), bump(110, 140, 80, 50, 32)(x, y)) + smooth((y - 150) / 150) * 30;
  put(K, terrain({ x0: -300, x1: 300, y0: -84, y1: 600, nx: 170, ny: 190, bias: 1.4, height, tile: 3, map: grassMap({ base: [0.95, 0.9, 0.82], seed: 91, flowers: false }),
    paint: (x, y, z, sl, n) => [0.6, 0.66, 0.34].map(v => v * (0.88 + 0.22 * n.fbm(x * 0.03, y * 0.03))), name: 'a1-ruins-land' }));
  const inCity = (x, y) => ((x / 64) ** 2 + ((y - 64) / 40) ** 2) < 1;
  put(K, town({ x0: -64, x1: 64, y0: 24, y1: 104, n: 300, seed: 92, height, face: [0, -90], jitter: 0.3, pal: TOWN_PALETTES.day, scale: 0.85, timber: 0.45, avoid: (x, y) => !inCity(x, y) || (Math.abs(x) < 18 && y > 46 && y < 84) }));   // review r1: an open square round the palace, so its fall reads
  const ring = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI * 2; ring.push([Math.cos(a) * 68, 64 + Math.sin(a) * 44]); }
  for (let i = 0; i < 18; i++) { put(K, wall({ a: ring[i], b: ring[i + 1], h: 7, t: 2, P: PALETTES.white, seed: 93 + i }));
    const T = tower({ r: 2.6, h: 11, roof: i % 3 ? 'crenel' : 'cone', roofH: 5, P: PALETTES.white, seed: 110 + i, windows: 2 }); T.position.copy(K.B(ring[i][0], ring[i][1], 0)); put(K, T); }
  for (const [x, y, h] of [[-9, 68, 20], [8, 71, 15], [-2, 74, 24]]) { const T = tower({ r: 3, h, roof: 'crenel', P: PALETTES.white, seed: 130 + x, windows: 3 }); T.position.copy(K.B(x, y, 0)); put(K, T); }
  const r1 = rng(140), r2 = rng(200);   // one stream per row: rng(seed + i) starts every row at almost the same draw
  for (let i = 0; i < 16; i++) { const r = r1, x = -22 + 44 * r(), y = -14 + 14 * r(); put(K, tree({ at: [x, y, height(x, y)], h: 4 + 3 * r(), crown: 1.6 + r(), lumps: 5, seed: 150 + i, leaf: [0.3, 0.52, 0.2] })); }
  for (let i = 0; i < 40; i++) { const r = r2, x = -200 + 400 * r(), y = 110 + 50 * r(); if (!inCity(x, y)) put(K, tree({ at: [x, y, height(x, y)], h: 6 + 3 * r(), crown: 2.4, lumps: 4, seed: 240 + i, leaf: [0.32, 0.5, 0.24] })); }
  // the collapse: a mound of broken masonry round the palace's foot, snapped roof timbers, stones thrown into the streets
  { const n = noise2(143), mg = new THREE.IcosahedronGeometry(1, 4), mp = mg.attributes.position;
    for (let i = 0; i < mp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(mp, i), k = 1 + 0.35 * (n.fbm(v.x * 2.2, v.z * 2.2 + v.y) - 0.5); v.set(v.x * k, Math.max(0, v.y) * k, v.z * k); mp.setXYZ(i, v.x, v.y, v.z); }
    mg.computeVertexNormals(); const mound = new THREE.Mesh(mg, paintMat('a1:rubble-mound', stoneMap({ base: [0.84, 0.74, 0.68], rows: 14, cols: 9, seed: 144 }).map, { normal: stoneMap({ base: [0.84, 0.74, 0.68], rows: 14, cols: 9, seed: 144 }).normal, normalScale: 0.8, repeat: [4, 2], rough: 0.95 }));
    mound.scale.set(15, 4.5, 7); mound.position.copy(K.B(0, 67, 0)); mound.castShadow = mound.receiveShadow = true; put(K, mound);
    const r3 = rng(145), stone = new THREE.DodecahedronGeometry(1, 0), sm = new THREE.InstancedMesh(stone, blockM, 220), T = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler();
    for (let i = 0; i < 220; i++) { const a = r3() * 6.28, d = Math.pow(r3(), 0.6), x = Math.cos(a) * d * 26, y = 67 + Math.sin(a) * d * 14, s2 = 0.35 + 1.1 * r3() * (1 - d * 0.6), z = d < 0.55 ? 4.5 * Math.sqrt(Math.max(0, 1 - (x / 15) ** 2 - ((y - 67) / 7) ** 2)) : height(x, y);
      T.compose(new THREE.Vector3(x, z, -y), q.setFromEuler(E.set(r3() * 3, r3() * 3, r3() * 3)), new THREE.Vector3(s2, s2 * (0.5 + 0.4 * r3()), s2)); sm.setMatrixAt(i, T); }
    sm.castShadow = sm.receiveShadow = true; put(K, sm);
    const beam = paintMat('a1:beam', null, { color: [0.24, 0.16, 0.12], rough: 0.9 });
    for (let i = 0; i < 9; i++) { const L = 5 + 5 * r3(), b = new THREE.Mesh(new THREE.BoxGeometry(0.45, L, 0.45), beam); b.position.copy(K.B(-10 + 20 * r3(), 62 + 10 * r3(), 3 + 3 * r3())); b.rotation.set(r3() * 1.2 - 0.6, r3() * 3, 0.5 + r3() * 0.8); b.castShadow = true; put(K, b); } }
  // the dust column in volume (rick: a tower of round opaque puffs, warm on the lit side, lilac in shade) round the
  // set's sprite column, rising and swelling from the fall (f 1415), turning slowly
  { const n2 = noise2(146), r4 = rng(147), pg = new THREE.IcosahedronGeometry(1, 5), pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pp, i), k = 1 + 0.1 * (n2.fbm(v.x * 1.8 + 3, v.y * 1.8 + v.z) - 0.5) * 2; pp.setXYZ(i, v.x * k, v.y * k, v.z * k); }
    pg.computeVertexNormals(); const dm = [paintMat('a1:dust-warm', null, { color: [0.98, 0.76, 0.58], rough: 1 }), paintMat('a1:dust-dusk', null, { color: [0.72, 0.56, 0.7], rough: 1 })];
    const col = new THREE.Group(), ps = []; col.name = 'a1-dust';
    for (let i = 0; i < 46; i++) { const t = i / 46, m = new THREE.Mesh(pg, dm[t > 0.45 && r4() < 0.45 ? 1 : 0]); m.castShadow = true; col.add(m);
      ps.push({ m, z: t * 62, a: r4() * 6.28, rr: (0.3 + r4()) * (1.2 + 4.5 * t), w: 3.2 + 7 * t + 2 * r4(), sp: 0.5 + r4() }); }
    const at = [0, 67, 3], place = f => { const k = Math.max(0, f - 1415) / 30; for (const p of ps) { const z = Math.min(p.z + k * 3.5 * p.sp, 74), a = p.a + k * 0.2 * p.sp;
      p.m.position.copy(K.B(at[0] + Math.cos(a) * p.rr, at[1] + Math.sin(a) * p.rr * 0.5, at[2] + z)); p.m.scale.setScalar(p.w * (0.55 + 0.45 * Math.min(1, k + 0.3))); } };
    place(1415); put(K, col); animate(K, [place]); }
  put(K, range({ x0: -380, x1: 380, y: 520, z: 26, n: 9, h: [70, 130], R: [70, 110], seed: 95, fog: true, snow: 0.6, rock: [0.86, 0.68, 0.64], shade: [0.62, 0.46, 0.5], far: [1, 0.84, 0.7], farK: 0.6, gullies: 0.6 }));
  put(K, skyDome({ zenith: [0.62, 0.66, 0.86], mid: [0.98, 0.8, 0.62], horizon: [1, 0.88, 0.7], top: 0.3, midAt: 0.75, glow: [1, 0.9, 0.7], glowAz: 0, wisps: 8, seed: 96, r: 700 }).group);
  const bd = birds({ at: [6, 60, 34], n: 14, spread: [40, 10, 10], size: 0.9, color: [0.22, 0.16, 0.18], drift: [0.03, 0, 0.012], seed: 97 }); put(K, bd.group); animate(K, [bd.update]);
}

// ---------------------------------------------------------------- SH180 the road before the wall at night
// rick: the road in rain, a rail fence along its left, a haystack, a small grave-stone at right, round dark bushes on the verges,
// wet glints on the road from the gate's lamps. Set3's wall, gate and lamps stay.
function streetNight(K) {
  hide(K, (m, c, sz) => m.geometry?.type === 'SphereGeometry' && sz[0] > 3 && sz[2] < 5 && ((Math.abs(c[0] - 5.4) < 1 && Math.abs(c[1] - 17.5) < 1) || (Math.abs(c[0] + 4.6) < 1 && Math.abs(c[1] - 16) < 1)));   // Set3's sphere haystack
  prop(K, 'outdoor/haystack', [-1.7, 13.5], 20, 1.05);
  const road = (x, y) => 0;
  put(K, grassClumps({ x0: -6, x1: 7, y0: 0, y1: 20, n: 1400, h: 0.3, height: road, root: [0.1, 0.16, 0.24], tip: [0.26, 0.4, 0.46], seed: 182, keep: (x, y) => Math.abs(x - 0.6) > 1.9 && Math.abs(x - 0.6) < 4.2 }));
  for (const sx of [-0.55, 0.55]) put(K, ribbon({ pts: [[0.6 + sx, -2], [0.6 + sx * 1.1, 6], [0.7 + sx, 14], [0.8 + sx, 22]], w: 0.16, height: road, lift: 0.012, map: dirtMap({ base: [0.32, 0.32, 0.5], seed: 183 }), tile: 0.8, wobble: 0.2, name: 'a1-rut' }));
  const rp = rng(184), peb = paintMat('a1pebble', null, { color: [0.5, 0.5, 0.66], rough: 0.8 }); for (let i = 0; i < 40; i++) { const x = -0.8 + 2.9 * rp(), y = -1 + 18 * rp(), w = 0.04 + 0.06 * rp(); const pb = new THREE.Mesh(new THREE.IcosahedronGeometry(w, 0), peb); pb.scale.set(1, 0.6, 1.2); pb.position.copy(K.B(x, y, w * 0.4)); put(K, pb); }
  prop(K, 'outdoor/fence', [-2.3, 6.2], 70); prop(K, 'outdoor/fence', [-3.4, 9.2], 76);
  prop(K, 'outdoor/grave', [2.5, 6.8], -20, 0.9);
  for (const [x, y, s] of [[-4.6, 12, 1.1], [4.2, 13.5, 1], [-1.8, 15.5, 0.8], [5.6, 9.5, 1.2]]) prop(K, 'outdoor/bush', [x, y], 30 * x, s);
  const r = rng(181); for (let i = 0; i < 14; i++) { const x = -0.6 + 2.6 * r(), y = 1.5 + 14 * r(), w = 0.3 + 0.7 * r();
    const g = new THREE.Mesh(new THREE.CircleGeometry(1, 18), glowMatW([0.7, 0.78, 1], 0.55, { opacity: 0.35 + 0.3 * r() })); g.scale.set(w, w * 0.35, 1); g.rotation.x = -Math.PI / 2; g.position.copy(K.B(x, y, 0.025)); g.userData.noInk = true; g.userData.noPrepass = true; put(K, g); }
}

// ---------------------------------------------------------------- SH210 inside the jar: the floor's ring tracks (lane A2 owns the rest)
// rick: seen from above, riveted iron channels round the centre, each with its ball running in the groove
function jarRings(K) {
  hide(K, m => m.geometry?.type === 'TorusGeometry' && Math.abs(m.geometry.parameters.tube - 0.05) < 1e-6);
  const balls = [];
  for (const [r, n, sp] of [[2.3, 3, 1], [1.5, 2, -1.4]]) { const t = ringTrack({ r, w: 0.2, h: 0.08 }); t.position.copy(K.B(0, 0, -1.0)); put(K, t);
    for (let i = 0; i < n; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), paintMat('a1ball', null, { color: [0.86, 0.64, 0.22], rough: 0.3 })); put(K, b); balls.push({ b, r, a0: i * 2 * Math.PI / n, sp }); } }
  animate(K, [f => { for (const { b, r, a0, sp } of balls) { const a = a0 + sp * (f - 1459) / 40; b.position.copy(K.B(Math.cos(a) * r, Math.sin(a) * r, -1.0 + 0.028 + 0.075)); } }]);
}

const DRESS = { jarin: jarRings, nightstreet: streetNight, hill, farm, farmNight, gate, bars: barsPlace, wallwalk: wallwalkPlace, balcony: balconyPlace, ruins: ruinsPlace };
export async function a1Dress(K, o, place) {
  const live = []; LIVE.set(K, live); K.anim('a1Anim', K.group([0, 0, 0]), f => { for (const u of live) u(f); });
  const D = DRESS[o.night ? `${place}Night` : place]; if (D) await D(K, o);
}
