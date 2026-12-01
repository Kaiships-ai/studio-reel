// One world for a whole reel (oneline.mjs --world one, kit/templates/oneworld.js): every spot of the act built once by
// kit/sets/worlds.js in its own frame, then moved to its x along the city; one sky (the world's), one ground under the gaps,
// and the sun's shadow box carried to the spot the camera is in.
// setOpts: { sky: <world>, surface?, mood?, spots: [{ world, x, from, ...that world's setOpts }], doors?, city? }   from: the spot's first frame
//   doors: [{ world, x, kind: 'out' | 'in' }] a dark doorway (templates/oneworld.js DOOR) the camera leaves or arrives through
//   city: true: a city of blocks round the spots and one avenue in front of them; each interior in a building with a shop front
import * as THREE from 'three';
import { createKit, B, rng, tex } from '/styles/stick-man/kit/sets/kit.js';
import { build as buildSpot, SUN_DIR, SUN_CENTER as C0, SUN_HALF, CAMERA_SIDE } from '/styles/stick-man/kit/sets/worlds.js';
import { SKY, DOOR, DOOR_SIZE, FOOT_Y, EXT, AVENUE, INTERIOR } from '/styles/stick-man/kit/templates/oneworld.js';
import { skins } from '/styles/stick-man/kit/sets/surfaces.js';
import { pieceGroup } from '/styles/stick-man/kit/sets/dress.js';

export { SUN_DIR, SUN_HALF, CAMERA_SIDE };
export const SUN_CENTER = C0, PLACES = {}, MARKS = {}, COLLIDE = [], CAMERA_ROOM = [[[-120, -60], [1400, 60]]];
const isSky = o => o.isMesh && o.renderOrder === -10 && o.material?.side === THREE.BackSide;

export async function build(stage, o = {}) {
  const spots = o.spots || [], world = o.sky || spots[0]?.world || 'city', anims = [];
  for (const { x = 0, from, ...so } of spots) {
    const before = new Set(stage.scene.children);
    const { props } = await buildSpot(stage, { ...so, surface: o.surface, mood: o.mood });
    // everything this spot added at the top of the scene (its kit root, the catalog props) moves to its place in the city
    for (const c of stage.scene.children) if (!before.has(c)) { c.position.x += x; c.traverse(q => { if (isSky(q)) q.visible = false; }); }
    if (props.world) anims.push(props.world.userData.anim);
  }
  const K = createKit(stage, {});
  const xs = spots.map(s => s.x ?? 0), x0 = Math.min(0, ...xs) - 120, x1 = Math.max(0, ...xs) + 140;
  K.box([x0, -80, -0.32], [x1, 160, -0.26], K.mat([0.34, 0.33, 0.36], 0.9), { r: 0, cast: false });   // the city's ground under the gaps between spots
  const S = o.surface ? skins(K, world) : {};
  if (S.sky) S.sky(); else K.skyDome({ ...(SKY[world] || SKY.city), r: 300 });
  for (const d of o.doors || []) doorway(K, d);
  if (o.city) city(K, spots, world);
  // the shadow box (SUN_HALF round SUN_CENTER) follows the spot the camera is in: setSun ran this frame, so move its target
  // and the sun by the same step (a pure function of the frame)
  const at = f => { let k = 0; spots.forEach((s, i) => { if ((s.from ?? 0) <= f) k = i; }); return spots[k]?.x ?? 0; };
  const { sun, fill } = stage;
  K.anim('world', K.group([0, 0, 0]), (f, v) => {
    for (const a of anims) a(f, v);
    if (!sun) return;
    const c = B(SUN_CENTER[0] + at(f), SUN_CENTER[1], SUN_CENTER[2]), d = sun.position.clone().sub(sun.target.position);
    sun.target.position.copy(c); sun.position.copy(c).add(d); sun.target.updateMatrixWorld();
    if (fill) { const df = fill.position.clone().sub(fill.target.position); fill.target.position.copy(c); fill.position.copy(c).add(df); fill.target.updateMatrixWorld(); }
  });
  K.props.world.userData.anim(0);
  return { props: K.props };
}

// a dark doorway: jambs and a lintel of the wall's colour round an opening DOOR_SIZE, a box behind it black inside (the camera
// stands in it for the one frame that jumps); out: on the far side facing the camera (-y), in: on the camera side facing the set
const DARK = (() => { const m = new THREE.MeshBasicMaterial({ color: 0x000000 }); m.userData.noToon = true; return m; })();
function doorway(K, { world, x, kind }) {
  const D = DOOR[world], S = DOOR_SIZE, [dx, dy] = D[kind], cx = x + dx, hw = S.w / 2, t = 0.4, H = S.h + 0.6;
  const y0 = kind === 'out' ? dy - S.d : dy, y1 = kind === 'out' ? dy : dy + S.d;   // the box; its opening at y0 (out) or y1 (in)
  const trim = K.mat([0.42, 0.36, 0.4], 0.8);
  K.box([cx - hw - t, y0, 0], [cx - hw, y1, H], trim, { r: 0.01 }); K.box([cx + hw, y0, 0], [cx + hw + t, y1, H], trim, { r: 0.01 });
  K.box([cx - hw, y0, S.h], [cx + hw, y1, H], trim, { r: 0.01 });
  if (D.free && kind === 'out') K.box([cx - hw - 1.2, y1, 0], [cx + hw + 1.2, y1 + 1.6, H + 0.4], K.mat([0.5, 0.4, 0.46], 0.8), { r: 0.02 });   // the hut the doorway leads into
  // the dark inside: thin black slabs facing in (a back-faced box rendered see-through in the look's passes, round 1)
  const e = 0.04, far = kind === 'out' ? [y1 - e - 0.05, y1 - 0.05] : [y0 + 0.05, y0 + 0.05 + e], ya = y0 + 0.02, yb = y1 - 0.02;
  for (const [lo, hi] of [[[cx - hw, far[0], 0], [cx + hw, far[1], S.h]], [[cx - hw, ya, 0], [cx - hw + e, yb, S.h]], [[cx + hw - e, ya, 0], [cx + hw, yb, S.h]],
    [[cx - hw, ya, S.h - e], [cx + hw, yb, S.h]], [[cx - hw, ya, 0.005], [cx + hw, yb, 0.005 + e]]]) K.box(lo, hi, DARK, { r: 0, cast: false });
}
// the city: an avenue along every spot's front, blocks of buildings everywhere else (round every spot's footprint, across the
// avenue, between the spots, behind them to the horizon), each interior inside a building whose front is a shop front
function city(K, spots, world) {
  const r = rng(41), day = ['office', 'nature', 'ruins'].includes(world), A = AVENUE;
  const foot = spots.map(s => [s.x + EXT[s.world][0], s.x + EXT[s.world][1], ...FOOT_Y[s.world]]);
  const xs = spots.map(s => s.x), X0 = Math.min(...xs) - 160, X1 = Math.max(...xs) + 200;
  K.box([X0, A.y0, -0.03], [X1, A.y1, -0.005], K.mat([0.16, 0.15, 0.2], 0.4, { metal: 0.2 }), { r: 0, cast: false });   // the avenue
  for (let x = X0; x < X1; x += 9) K.box([x, (A.y0 + A.y1) / 2 - 0.1, -0.004], [x + 4, (A.y0 + A.y1) / 2 + 0.1, 0], K.mat([0.9, 0.82, 0.5], 0.6), { r: 0, cast: false });
  K.box([X0, A.y0 - 3, 0], [X1, A.y0, 0.16], K.mat([0.4, 0.37, 0.44], 0.7), { r: 0, cast: false });   // the far sidewalk
  // what a real avenue has along it: lamps both sides, trees, a bus stop, kiosks, bins, parked boxes of cars
  const piece = (kind, at, rot = 0, opts = {}) => { const g = pieceGroup(kind, opts); g.position.copy(B(...at)); g.rotation.y = rot * Math.PI / 180; K.add(g, K.root); };
  const street = ['tree', 'bin', 'hydrant', 'newsbox', 'bench', 'mailbox', 'tree', 'busstop', 'kiosk', 'bikerack'];
  const nearFoot = x => foot.some(([a, b]) => x > a - 1 && x < b + 1);
  for (let x = X0 + 4, i = 0; x < X1; x += 11, i++) {
    piece('lamp', [x, A.y0 - 1.2, 0], 0); piece(street[i % street.length], [x + 5, A.y0 - 1.6, 0], 180);
    if (!nearFoot(x)) { piece('lamp', [x + 2, A.y1 - 0.8, 0], 180); piece(street[(i + 3) % street.length], [x + 7, A.y1 - 1.2, 0], 0); }
    const lane = i % 3 === 0 ? A.y0 + 2.6 : i % 3 === 1 ? A.y1 - 2.6 : null;   // a parked car: a body, a cabin, four wheels
    if (lane != null && !nearFoot(x + 3)) { const c = K.mat([[0.7, 0.2, 0.2], [0.2, 0.35, 0.6], [0.85, 0.7, 0.2]][i % 3], 0.4, { metal: 0.3 });
      K.box([x + 1, lane - 0.9, 0.3], [x + 5.4, lane + 0.9, 1.1], c, { r: 0.12 }); K.box([x + 2.1, lane - 0.8, 1.1], [x + 4.4, lane + 0.8, 1.7], K.mat([0.2, 0.25, 0.32], 0.2, { metal: 0.5 }), { r: 0.12 });
      for (const [wx, wy] of [[1.9, -0.9], [4.5, -0.9], [1.9, 0.9], [4.5, 0.9]]) K.cyl([x + wx, lane + wy, 0.32], 0.32, 0.25, K.mat([0.08, 0.08, 0.08], 0.7), { axis: 'y' }); }
  }
  const win = (seed, base) => tex(128, 256, (g, w, h) => { const q = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 6; y < h - 8; y += 14) for (let x = 6; x < w - 8; x += 12) { const v = q(); g.fillStyle = day ? (v < 0.5 ? '#c8d8ea' : '#6a7a8e') : v < 0.45 ? (q() < 0.75 ? '#ffc979' : '#ff9d6a') : v < 0.55 ? '#7fe0ff' : '#151020'; g.fillRect(x, y, 7, 9); } });
  const BASE = day ? ['#8a8f9c', '#a39a8e', '#7d8899', '#9a8f86'] : ['#2c2240', '#3a2638', '#24283c', '#33263f'];
  const mats = BASE.map((c, i) => K.mat([1, 1, 1], 0.8, { map: win(i + 3, c), emit: day ? null : [1, 1, 1], emitK: day ? 0 : 0.0 }));
  // emissive windows at night: the window texture itself lights the building faces (a lit city to the horizon)
  if (!day) for (const m of mats) { m.emissiveMap = m.map; m.emissive = new THREE.Color(0.85, 0.85, 0.85); m.emissiveIntensity = 0.9; }
  const blocks = [];
  const free = (x0, x1, y0, y1) => foot.every(([a, b, c, d]) => x1 < a - 2 || x0 > b + 2 || y1 < c - 2 || y0 > d + 2) && (y1 < A.y0 - 3 || y0 > A.y1);
  const add = (x0, x1, y0, y1, h) => blocks.push([x0, x1, y0, y1, h]);
  for (let y = A.y0 - 4; y > -260; y -= 17) for (let x = X0; x < X1; x += 15) { const w = 10 + 3 * r(), d = 10 + 4 * r(); add(x, x + w, y - d, y, 8 + 34 * r() * r() + (y < -80 ? 10 : 0)); }   // across the avenue
  for (let y = A.y1 + 1; y < 320; y += 17) for (let x = X0; x < X1; x += 15) { const w = 10 + 3 * r(), d = 10 + 4 * r(), x0 = x, y0 = y;
    if (free(x0, x0 + w, y0, y0 + d)) add(x0, x0 + w, y0, y0 + d, 9 + 40 * r() * r() + (y > 60 ? 14 : 0)); }   // the spots' side: between and behind them
  // interiors: a building round the room, a shop front where the room's open side is
  for (const s of spots) if (INTERIOR.has(s.world)) {
    const [a, b] = [s.x + EXT[s.world][0] + 0.6, s.x + EXT[s.world][1] - 0.6], [y0, y1] = FOOT_Y[s.world], h = s.world === 'hall' ? 8.2 : 4.2, H = 14 + 6 * r(), m = mats[0];
    const cx = s.x + DOOR[s.world].in[0], ow = 7, fy = y0 + 0.6;
    K.box([a - 0.6, fy, 0], [a, y1, H], m, { r: 0 }); K.box([b, fy, 0], [b + 0.6, y1, H], m, { r: 0 }); K.box([a, y1 - 0.4, 0], [b, y1, H], m, { r: 0 });
    K.box([a - 0.6, fy - 0.4, 0], [cx - ow / 2, fy, H], m, { r: 0 }); K.box([cx + ow / 2, fy - 0.4, 0], [b + 0.6, fy, H], m, { r: 0 }); K.box([cx - ow / 2, fy - 0.4, h], [cx + ow / 2, fy, H], m, { r: 0 });
    K.box([a - 0.6, fy - 0.4, H], [b + 0.6, y1, H + 0.3], m, { r: 0, cast: false });
    K.box([cx - ow / 2 - 0.2, fy - 1.4, h - 0.1], [cx + ow / 2 + 0.2, fy - 0.4, h + 0.15], K.mat([0.7, 0.2, 0.2], 0.6), { r: 0.02 });   // an awning over the shop front
  }
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  mats.forEach((m, k) => { const mine = blocks.filter((_, i) => i % mats.length === k), im = new THREE.InstancedMesh(geo, m, mine.length), M = new THREE.Matrix4();
    mine.forEach(([x0, x1, y0, y1, h], i) => { M.compose(B((x0 + x1) / 2, (y0 + y1) / 2, 0), new THREE.Quaternion(), new THREE.Vector3(x1 - x0, h, y1 - y0)); im.setMatrixAt(i, M); });
    im.castShadow = false; im.receiveShadow = true; im.userData.noInk = true; K.root.add(im); });
}
