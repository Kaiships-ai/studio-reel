// rick-remix places (b1a): one set module, one place per act (setOpts.place). Built on the kit's createKit primitives only;
// the jar, the dragons, the frogs, the throne, the army and the mechanism are this film's own (the kit has none of them).
// Blender metres: x right, y into the set, z up; the camera stands on the -y side unless a shot says otherwise.
import * as THREE from 'three';
import { createKit, SURF, rng, tex } from '/styles/stick-man/kit/sets/kit.js';
import { farStage } from '/styles/stick-man/kit/sets/street.js';
import { toonSky } from '/styles/stick-man/kit/sets/surfaces.js';
import { paintStone, paintGround, paintCobble, toKitLook, smokeColumn, rubble } from '/films/rick-remix/fixes.js';
import { set3Hall, set3Street, HIDE_HEADS } from '/films/rick-remix/set3.js';   // ?try=SET3:a|b|c (set3.js); off: nothing changes
import { paintPlace, canonDress } from '/films/rick-remix/canon.js';
import { FLAT, flatten } from '/films/rick-remix/flat.js';   // ?try=FLAT:1 (flat.js); off: nothing changes   // ?try=CANON:1 (canon.js); off: nothing changes
import { A3, a3Army, a3Sun, a3Camp, a3WallWalk, a3Ruins, a3Slide } from '/films/rick-remix/a3.js';   // ?try=ALLOUT:1 (a3.js); off: nothing changes

export const SUN_DIR = [0.45, 0.6, -0.65], SUN_CENTER = [0, 2, 1], SUN_HALF = 14;
export const MARKS = {}, PLACES = {}, CAMERA_SIDE = [0, -1], CAMERA_ROOM = [[[-200, -200], [200, 200]]], COLLIDE = [];

const GOLD = [0.85, 0.55, 0.14], BRONZE = [0.5, 0.52, 0.55], STONE = [0.62, 0.6, 0.58], RED = [0.55, 0.05, 0.05], BLUE = [0.08, 0.16, 0.48];

// ---- props (this film's own)
// the jar: a squat grey-bronze urn ~2.3 m, a domed lid, eight gold dragon heads round the shoulder, a ball in each mouth;
// a frog under each dragon with its mouth open. o.dragons: how many heads (8), o.frogs (true), o.balls: which mouths still hold a ball
export function jar(K, at = [0, 0, 0], o = {}) {
  const g = K.group(at, o.rot ?? 0), metal = K.mat(o.night ? [0.3, 0.33, 0.45] : [0.44, 0.45, 0.48], 0.6, { metal: 0.2 }), gold = K.mat(GOLD, 0.3, { metal: 0.85 }), dark = K.mat([0.08, 0.06, 0.05], 0.6);
  const S = o.s ?? 1, prof = [[0, 0], [0.72, 0], [0.86, 0.35], [0.95, 0.85], [0.9, 1.35], [0.72, 1.62], [0.66, 1.7], [0.78, 1.74], [0.7, 1.9], [0.45, 2.12], [0.18, 2.22], [0.12, 2.3], [0.16, 2.38], [0, 2.42]].map(([r, z]) => [r * S, z * S]);
  K.lathe([0, 0, 0], prof, metal, { parent: g, seg: 48 });
  for (const z of [0.55, 1.5]) K.torus([0, 0, z * S], 0.93 * S, 0.035 * S, gold, { parent: g });
  const n = o.dragons ?? 8, heads = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (o.phase ?? -Math.PI / 2), c = Math.cos(a), s = Math.sin(a), R = 0.98 * S, z = 1.32 * S;
    const h = new THREE.Group(); h.position.set(R * c, z, -R * s); h.rotation.y = a; g.add(h);   // three space: x, z up = y, y = -z
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16 * S, 20, 14).scale(1.7, 1, 1), gold); head.position.set(0.18 * S, 0, 0); head.castShadow = true; h.add(head);
    const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.1 * S, 0.34 * S, 14).rotateZ(-Math.PI / 2), gold); jaw.position.set(0.42 * S, -0.05 * S, 0); h.add(jaw);
    for (const sz of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.035 * S, 0.26 * S, 8).rotateZ(0.9), gold); horn.position.set(0.06 * S, 0.17 * S, sz * 0.08 * S); h.add(horn); }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.075 * S, 16, 12), dark); ball.position.set(0.52 * S, -0.06 * S, 0); h.add(ball);
    ball.visible = !(o.dropped || []).includes(i); heads.push({ h, ball });
  }
  if (o.frogs !== false) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (o.phase ?? -Math.PI / 2); frog(K, [1.55 * S * Math.cos(a), 1.55 * S * Math.sin(a), 0], { parent: g, s: 0.9 * S, yaw: (a * 180) / Math.PI, ball: (o.ballFrogs || []).includes(i) });
  }
  g.userData.heads = heads; return g;
}
// a squat stone toad, mouth open to the sky
export function frog(K, at, { parent = K.root, s = 1, yaw = 0, ball = false } = {}) {
  const g = new THREE.Group(); g.position.set(at[0], at[2], -at[1]); g.rotation.y = (yaw * Math.PI) / 180; parent.add(g);
  const st = K.mat([0.34, 0.36, 0.4], 0.8), dark = K.mat([0.06, 0.05, 0.05], 0.7);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 20, 14).scale(1, 0.75, 1.15), st); body.position.set(0, 0.2 * s, 0); body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 20, 14).scale(1, 0.8, 1.1), st); head.position.set(-0.05 * s, 0.42 * s, 0); g.add(head);
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.11 * s, 18), dark); mouth.position.set(-0.05 * s, 0.58 * s, 0); mouth.rotation.x = -Math.PI / 2; g.add(mouth);
  for (const sz of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06 * s, 12, 8), st); eye.position.set(-0.1 * s, 0.55 * s, sz * 0.12 * s); g.add(eye); }
  if (ball) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 16, 12), K.mat(GOLD, 0.3, { metal: 0.8 })); b.position.set(-0.05 * s, 0.6 * s, 0); g.add(b); }
  return g;
}
const curtain = (K, x0, x1, y, h, z0 = 0, c = RED) => { const m = K.mat(c, 0.75, { physical: true, sheen: 0.6, sheenColor: [1, 0.5, 0.4] }); for (let x = x0; x < x1; x += 0.32) K.cyl([x + 0.16, y, z0 + h / 2], 0.18, h, m, { seg: 12 }); };
const column = (K, x, y, h, r = 0.42, m) => { K.cyl([x, y, h / 2], r, h, m, { seg: 24 }); K.box([x - r - 0.12, y - r - 0.12, 0], [x + r + 0.12, y + r + 0.12, 0.35], m); K.box([x - r - 0.15, y - r - 0.15, h - 0.3], [x + r + 0.15, y + r + 0.15, h], m); };
const candelabra = (K, x, y, glow) => { const gm = K.mat(GOLD, 0.3, { metal: 0.85 }); K.cyl([x, y, 0.9], 0.03, 1.8, gm); K.box([x - 0.35, y - 0.03, 1.7], [x + 0.35, y + 0.03, 1.74], gm); for (const dx of [-0.35, 0, 0.35]) { K.cyl([x + dx, y, 1.82], 0.025, 0.16, K.mat([0.95, 0.92, 0.85], 0.6)); K.sphere([x + dx, y, 1.95], 0.035, glow); } };
const banner = (K, x, y, z, w, h, c = RED, emblem = GOLD) => { K.box([x - w / 2, y, z - h], [x + w / 2, y + 0.04, z], K.mat(c, 0.8)); K.cyl([x, y - 0.03, z - h * 0.45], w * 0.22, 0.02, K.mat(emblem, 0.4, { metal: 0.6 }), { axis: 'y' }); };
function throne(K, at) {
  const [x, y] = at, red = K.mat([0.62, 0.06, 0.06], 0.7, { physical: true, sheen: 0.5, sheenColor: [1, 0.5, 0.4] }), gold = K.mat(GOLD, 0.3, { metal: 0.85 });
  K.box([x - 2.2, y - 1.6, 0], [x + 2.2, y + 1.2, 0.35], K.mat([0.28, 0.2, 0.32], 0.7));                 // dais
  K.box([x - 0.75, y - 0.2, 0.35], [x + 0.75, y + 0.6, 0.85], red); K.box([x - 0.85, y + 0.5, 0.35], [x + 0.85, y + 0.75, 3.2], red);
  K.box([x - 0.95, y + 0.48, 3.1], [x + 0.95, y + 0.8, 3.35], gold); for (const sx of [-1, 1]) { K.box([x + sx * 0.75, y + 0.48, 0.35], [x + sx * 0.95, y + 0.8, 3.1], gold); K.box([x + sx * 0.75, y - 0.25, 0.35], [x + sx * 0.95, y + 0.55, 1.15], gold); }
  K.cyl([x, y + 0.42, 2.6], 0.32, 0.05, K.mat(BLUE, 0.5), { axis: 'y' }); K.cyl([x, y + 0.4, 2.6], 0.12, 0.05, gold, { axis: 'y' });   // blue crest
}
function hall(K, o, glow) {
  const floor = K.mat([1, 1, 1], 0.55, { map: SURF.tiles('#b9a890', '#8e7c66'), repeat: [10, 18] });
  K.box([-14, -14, -0.2], [14, 16, 0], floor, { r: 0 });
  const wall = K.mat([1, 1, 1], 0.9, { map: SURF.brick('#77726f', '#55514f'), repeat: [8, 4] }), stone = K.mat([0.42, 0.41, 0.4], 0.85, { map: SURF.plaster('#8a857f', 7) });
  K.box([-14, 12, 0], [14, 12.4, 12], wall, { r: 0 }); K.box([-9.5, -14, 0], [-9.1, 12, 12], wall, { r: 0 }); K.box([9.1, -14, 0], [9.5, 12, 12], wall, { r: 0 });
  K.box([-9.5, -14, 12], [9.5, 12.4, 12.3], K.mat([0.35, 0.3, 0.28], 0.9), { r: 0, cast: false });
  // the throne end (y 8-12): dais, throne, red curtains with a gold pelmet, the rose window above
  const ty = o.throneY ?? 9.5; if (!o.set3) { throne(K, [0, ty]); curtain(K, -2.2, 2.2, ty + 1.6, 4.6, 0.35, [0.38, 0.03, 0.04]); K.box([-2.4, ty + 1.3, 4.9], [2.4, ty + 1.7, 5.3], K.mat(GOLD, 0.3, { metal: 0.8 }));
  for (const sx of [-1, 1]) curtain(K, sx > 0 ? 2.6 : -3.4, sx > 0 ? 3.4 : -2.6, ty + 0.6, 4.6, 0.35, [0.45, 0.04, 0.04]); }
  K.cyl([0, 12, 8.3], 1.6, 0.1, K.glow([0.9, 0.55, 0.45], 1.3), { axis: 'y', seg: 40 }); K.torus([0, 11.92, 8.3], 1.6, 0.12, stone, { rx: 0 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; K.box([0.0 + Math.cos(a) * 0.0, 11.9, 8.3], [Math.cos(a) * 1.5 + 0.04, 11.95, 8.3 + Math.sin(a) * 1.5 + 0.04], stone, { r: 0 }); }
  // the carpet: blue with a red border, from the jar to the dais
  if (!o.set3) { K.box([-1.3, -12, 0], [1.3, ty - 1.6, 0.012], K.mat(RED, 0.9), { r: 0 }); K.box([-1.05, -12, 0.012], [1.05, ty - 1.6, 0.018], K.mat(BLUE, 0.9), { r: 0 }); }
  // columns along both sides, arches of banners between
  for (let y = -10; y <= 10; y += 4) for (const sx of [-1, 1]) { column(K, sx * 5.2, y, 9, 0.5, stone); banner(K, sx * 7.6, y + 2, 7.5, 1.2, 3.2); }
  for (const sx of [-1, 1]) for (let y = -9; y <= 9; y += 4.5) { candelabra(K, sx * 3.6, y, glow); K.point([sx * 3.6, y - 0.3, 2.2], [1.0, 0.7, 0.4], 3, 6); }
  // the brazier at the inventor's left, torches on the columns
  const bz = o.brazier ?? [-1.7, 0.6]; K.cyl([bz[0], bz[1], 0.45], 0.08, 0.9, K.mat([0.2, 0.15, 0.1], 0.5)); K.cyl([bz[0], bz[1], 0.95], 0.42, 0.22, K.mat([0.35, 0.22, 0.1], 0.4, { metal: 0.7 }), { r2: 0.25 });
  for (let k = 0; k < 4; k++) K.sphere([bz[0] + 0.12 * Math.cos(k * 1.7), bz[1] + 0.12 * Math.sin(k * 1.7), 1.15 + 0.1 * k], 0.18 - 0.03 * k, K.glow([1.0, 0.55 - 0.08 * k, 0.12], 2.4), { sz: 1.5 });
  K.point([bz[0] + 0.2, bz[1] - 0.6, 1.5], [1.0, 0.6, 0.25], 9, 6);
  // the jar and its frogs (centre, y = 0)
  const j = jar(K, o.jarAt ?? [0.9, 0.3, 0], { dropped: o.dropped, dragons: o.dragons ?? 8, phase: o.jarPhase, ballFrogs: o.ballFrogs });
  K.prop('jar', j);
  // the throne lights
  K.point([0, ty - 3, 4], [1.0, 0.78, 0.55], 18, 14); K.point([0, -4, 5], [0.9, 0.85, 0.8], 10, 16);
}
function balcony(K, o) {
  const sky = toonSky(K, { zenith: '#5f9fe8', mid: '#9cc8f2', horizon: '#e8f2fa', clouds: 18 });
  const stone = K.mat([0.86, 0.84, 0.8], 0.8, { map: SURF.plaster('#ddd8cf', 4) }), red = K.mat(RED, 0.8);
  K.box([-4, -3, -0.2], [4, 1.2, 0], K.mat([0.6, 0.06, 0.06], 0.85), { r: 0 });                 // the balcony floor (red carpet)
  for (let x = -3.6; x <= 3.6; x += 0.45) K.lathe([x, 1.0, 0], [[0, 0], [0.12, 0], [0.08, 0.3], [0.13, 0.55], [0.07, 0.8], [0.12, 0.95], [0, 0.95]], stone);
  K.box([-4, 0.85, 0.95], [4, 1.25, 1.1], stone); banner(K, -3.2, -0.5, 3.6, 1.0, 3.4); K.box([-4.2, -1.5, 0], [-3.4, 1.2, 4.2], stone);
  // a stone statue on the rail at right
  K.cyl([2.9, 1.05, 1.5], 0.25, 0.8, stone); K.sphere([2.9, 1.05, 2.1], 0.3, stone, { sz: 1.3 });
  // the plaza far below: the red carpet road, the army in ranks either side, the city and the mountains
  const pz = -14, army = K.mat([0.18, 0.1, 0.1], 0.8), helm = K.mat([0.55, 0.55, 0.58], 0.5, { metal: 0.6 });
  K.box([-60, 2, pz - 0.2], [60, 140, pz], K.mat([0.7, 0.66, 0.6], 0.9, { map: SURF.plaster('#b6ad9f', 9), repeat: [8, 8] }), { r: 0 });
  K.box([-1.6, 2, pz], [1.6, 120, pz + 0.03], K.mat([0.7, 0.07, 0.07], 0.9), { r: 0 });
  if (A3) a3Army(K, pz); else {   // ALLOUT: lane A3's soldiers and banners (a3.js) in place of the pins
    const geoB = new THREE.BoxGeometry(0.42, 0.9, 0.3), geoH = new THREE.SphereGeometry(0.17, 8, 6);
    const N = 2600, mB = new THREE.InstancedMesh(geoB, army, N), mH = new THREE.InstancedMesh(geoH, helm, N), M = new THREE.Matrix4(); let k = 0;
    for (let y = 8; y < 100 && k < N; y += 1.4) for (const sx of [-1, 1]) for (let x = 2.4; x < 15 && k < N; x += 0.9) { M.makeTranslation(sx * x, pz + 0.45, -y); mB.setMatrixAt(k, M); M.makeTranslation(sx * x, pz + 1.05, -y); mH.setMatrixAt(k, M); k++; }
    mB.count = mH.count = k; K.root.add(mB); K.root.add(mH);
    for (let y = 12; y < 100; y += 10) for (const sx of [-1, 1]) { K.cyl([sx * 15.5, y, pz + 2.5], 0.06, 5, K.mat([0.3, 0.22, 0.14], 0.6)); K.box([sx * 15.5, y, pz + 3.2], [sx * 15.5 + 0.9, y + 0.05, pz + 5], red); }
  }
  const city = K.mat([0.82, 0.78, 0.74], 0.85), roof = K.mat([0.35, 0.42, 0.62], 0.7), q = rng(7);
  for (let i = 0; i < 70; i++) { const x = (q() - 0.5) * 120, y = 105 + q() * 60, w = 4 + q() * 6, h = 4 + q() * 10; K.box([x, y, pz], [x + w, y + w, pz + h], city); K.cyl([x + w / 2, y + w / 2, pz + h + 1.6], w * 0.55, 3.2, roof, { r2: 0.05, seg: 4 }); }
  K.box([-12, 150, pz], [12, 162, pz + 28], city); for (const sx of [-1, 1]) { K.cyl([sx * 12, 156, pz + 18], 4, 36, city); K.cyl([sx * 12, 156, pz + 40], 5, 8, roof, { r2: 0.05 }); }
  for (let i = 0; i < 7; i++) K.cyl([-160 + i * 55, 330, pz + 20], 60, 120, K.mat([0.62, 0.68, 0.8], 0.95), { r2: 1, seg: 7 });
  return sky;
}
function banquet(K, glow) {
  const floor = K.mat([1, 1, 1], 0.6, { map: SURF.wood('#7a5230'), repeat: [6, 6] }), wall = K.mat([1, 1, 1], 0.9, { map: SURF.plaster('#8e7f6c', 2) });
  K.box([-12, -10, -0.2], [12, 14, 0], floor, { r: 0 }); K.box([-12, 9, 0], [12, 9.4, 10], wall, { r: 0 });
  for (let x = -8; x <= 8; x += 4) { column(K, x, 7.5, 9, 0.45, K.mat(STONE, 0.85)); banner(K, x + 2, 8.9, 7, 1.1, 3.4); }
  const wood = K.mat([0.45, 0.27, 0.13], 0.55), cloth = K.mat([0.72, 0.68, 0.6], 0.85);
  K.box([-1.2, -6, 0.75], [1.2, 6, 0.85], wood); K.box([-1.25, -6.05, 0.85], [1.25, 6.05, 0.87], cloth);
  for (const y of [-5, -1, 3]) for (const sx of [-1, 1]) K.box([sx * 1.1 - 0.06, y - 0.05, 0], [sx * 1.1 + 0.06, y + 0.05, 0.75], wood);
  for (const sx of [-1, 1]) K.box([sx * 1.75 - 0.25, -6, 0.42], [sx * 1.75 + 0.25, 6, 0.5], wood);   // benches
  for (let y = -5; y <= 5; y += 2) { K.cyl([0, y, 0.95], 0.03, 0.16, K.mat([0.95, 0.92, 0.85], 0.6)); K.sphere([0, y, 1.07], 0.035, glow); K.point([0, y, 1.3], [1.0, 0.72, 0.42], 2.5, 4); }
  for (let y = -4; y <= 4; y += 4) { K.sphere([0.2, y, 0.98], 0.2, K.mat([0.6, 0.3, 0.1], 0.5), { sz: 0.6, sx: 1.4 }); K.cyl([0.2, y, 0.88], 0.32, 0.03, K.mat([0.8, 0.8, 0.78], 0.3, { metal: 0.6 })); }
  K.point([0, 2, 4], [1.0, 0.75, 0.5], 14, 14); K.point([-3, -4, 3], [1.0, 0.72, 0.45], 8, 10);
}
function gate(K, o = {}) {
  const P = !!o.paint;   // PAINT:1 painted surfaces (fixes.js)
  const sky = toonSky(K, { zenith: '#6fa6e6', mid: '#a7cdf0', horizon: '#eef4f8', clouds: 12 });
  const wallM = K.mat([1, 1, 1], 0.9, { map: P ? paintStone([0.86, 0.82, 0.76]) : SURF.brick('#cfc6b8', '#a39a8c'), repeat: [6, 3] }), stone = K.mat([0.8, 0.77, 0.72], 0.85);
  K.box([-60, -30, -0.2], [60, 80, 0], K.mat(P ? [1, 1, 1] : [0.62, 0.5, 0.36], 0.95, { map: P ? paintGround([0.55, 0.62, 0.32], { seed: 6 }) : SURF.plaster('#a08868', 5), repeat: [10, 10] }), { r: 0 });
  // road with ruts toward the gate
  K.box([-2.2, -30, 0], [2.2, 12, 0.01], K.mat(P ? [1, 1, 1] : [0.72, 0.6, 0.44], 0.95, P ? { map: paintGround([0.78, 0.66, 0.48]), repeat: [1, 6] } : {}), { r: 0 });
  // the wall, the arch, two towers
  const wy = 12; K.box([-30, wy, 0], [-2.2, wy + 2, 9], wallM, { r: 0 }); K.box([2.2, wy, 0], [30, wy + 2, 9], wallM, { r: 0 }); K.box([-2.2, wy, 5.4], [2.2, wy + 2, 9], wallM, { r: 0 });
  K.cyl([0, wy, 5.4], 2.2, 2, wallM, { axis: 'y', seg: 32, open: true });
  for (let x = -29; x <= 29; x += 1.2) K.box([x, wy, 9], [x + 0.7, wy + 2, 9.7], wallM);
  for (const sx of [-1, 1]) { K.box([sx * 3.2 - 1.6, wy - 0.6, 0], [sx * 3.2 + 1.6, wy + 2.4, 12], wallM); for (let x = -1.6; x < 1.6; x += 0.9) K.box([sx * 3.2 + x, wy - 0.6, 12], [sx * 3.2 + x + 0.5, wy + 2.4, 12.7], wallM); }
  for (const x of [-8, -5.6, 5.6, 8]) banner(K, x, wy - 0.05, 8.5, 1.4, 4.5, RED, GOLD);
  // the city behind the wall (beyond the arch)
  const q = rng(3); for (let i = 0; i < 30; i++) { const x = (q() - 0.5) * 50, y = 16 + q() * 30, w = 3 + q() * 4, h = 6 + q() * 10; K.box([x, y, 0], [x + w, y + w, h], K.mat([0.85, 0.8, 0.72], 0.85)); K.cyl([x + w / 2, y + w / 2, h + 1.4], w * 0.6, 2.8, K.mat([0.55, 0.2, 0.15], 0.7), { r2: 0.05, seg: 4 }); }
  // market stalls either side of the road
  const awn = [[0.75, 0.2, 0.15], [0.2, 0.42, 0.7], [0.85, 0.65, 0.2]];
  for (let i = 0; i < 6; i++) { const sx = i % 2 ? 1 : -1, y = -6 + Math.floor(i / 2) * 5, x = sx * 4.6, m = K.mat(awn[i % 3], 0.8);
    K.box([x - 1.2, y - 0.8, 0.8], [x + 1.2, y + 0.8, 0.95], K.mat([0.5, 0.33, 0.18], 0.6)); for (const d of [-1.1, 1.1]) K.box([x + d - 0.05, y - 0.75, 0], [x + d + 0.05, y - 0.65, 2.2], K.mat([0.4, 0.26, 0.14], 0.6));
    K.box([x - 1.3, y - 1.1, 2.2], [x + 1.3, y + 0.9, 2.3], m); for (let k = 0; k < 5; k++) K.sphere([x - 0.8 + k * 0.4, y, 1.05], 0.12, K.mat(awn[(k + i) % 3], 0.6)); }
  return sky;
}
function hill(K) {
  const sky = toonSky(K, { zenith: '#8a5aa6', mid: '#e58a7a', horizon: '#ffcf8a', clouds: 8 });
  const grass = K.mat([0.62, 0.36, 0.3], 0.95, { map: SURF.plaster('#9a5a52', 6), repeat: [6, 6] });
  // the slope rises to the right: a big tilted slab, the path along it
  const slope = new THREE.Mesh(new THREE.BoxGeometry(60, 0.4, 30), grass); slope.rotation.z = 0.22; slope.position.set(0, -0.2, -2); slope.receiveShadow = true; K.root.add(slope);
  // the sun with rays (a glowing disc low behind the hill), pink mountains
  if (A3) a3Sun(K); else K.cyl([3, 40, 8], 4.5, 0.2, K.glow([1.0, 0.88, 0.55], 2.4), { axis: 'y', seg: 48 });   // ALLOUT: the sun, its halo and rays (a3.js)
  if (!A3) for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; K.box([3 + Math.cos(a) * 5.5, 40.5, 8 + Math.sin(a) * 5.5], [3 + Math.cos(a) * 11 + 0.5, 40.6, 8 + Math.sin(a) * 11 + 0.5], K.glow([1.0, 0.8, 0.5], 1.0), { r: 0, cast: false }); }
  for (let i = 0; i < 6; i++) K.cyl([-80 + i * 32, 90, 10], 22, 34, K.mat([0.82, 0.5, 0.6], 0.95), { r2: 1, seg: 6 });
  K.point([2, 20, 4], [1.0, 0.65, 0.4], 30, 40);
  const cx = -1.4, cz = Math.tan(0.22) * cx; const wood = K.mat([0.4, 0.25, 0.12], 0.7);
  K.box([cx - 1.0, -0.6, cz + 0.35], [cx + 1.0, 0.6, cz + 0.5], wood); for (const dx of [-0.6, 0.6]) for (const sy of [-1, 1]) K.cyl([cx + dx, sy * 0.65, cz + 0.3], 0.3, 0.08, wood, { axis: 'y' });
  K.box([cx + 1.0, -0.05, cz + 0.4], [0.6, 0.05, cz + 0.46], wood);
  K.prop('jar', jar(K, [cx, 0, cz + 0.5], { s: 0.75, frogs: false }));
  return sky;
}
function farm(K, o, glow) {
  const night = !!o.night;
  const sky = toonSky(K, night ? { zenith: '#101a46', mid: '#26386e', horizon: '#3d4e86', clouds: 4, stars: 260, moon: true } : { zenith: '#f0b27a', mid: '#f6d2a0', horizon: '#fbe6c4', clouds: 10 });
  K.box([-80, -40, -0.2], [80, 160, 0], K.mat([0.42, 0.55, 0.22], 0.95, { map: SURF.plaster('#6f8e3a', 8), repeat: [16, 16] }), { r: 0 });
  // field rows toward the city, the path
  for (let i = 0; i < 18; i++) K.box([-40, 10 + i * 3, 0], [40, 10.8 + i * 3, 0.15], K.mat(i % 2 ? [0.55, 0.62, 0.25] : [0.48, 0.38, 0.2], 0.95), { r: 0 });
  K.box([0.6, -10, 0], [1.6, 10, 0.012], K.mat([0.68, 0.38, 0.22], 0.95), { r: 0 });
  // the city and castle on the horizon (y ~ 80-110)
  const city = K.mat(night ? [0.45, 0.45, 0.6] : [0.92, 0.78, 0.72], 0.85), roof = K.mat(night ? [0.3, 0.3, 0.45] : [0.75, 0.42, 0.45], 0.7), q = rng(11);
  for (let i = 0; i < 40; i++) { const x = -40 + q() * 80, y = 80 + q() * 20, w = 3 + q() * 4, h = 4 + q() * 9; K.box([x, y, 0], [x + w, y + w, h], city); K.cyl([x + w / 2, y + w / 2, h + 1.3], w * 0.6, 2.6, roof, { r2: 0.05, seg: 4 }); }
  if (!o.ruined) { K.box([-6, 46, 0], [6, 52, 13], city); for (const sx of [-1, 0, 1]) { K.cyl([sx * 6, 49, 9], 1.6, 18, city); K.cyl([sx * 6, 49, 19.5], 2, 4, roof, { r2: 0.05 }); } }
  K.prop('palace', K.group([0, 108, 0]));
  // the mountain far behind the city (SH230 tilts down from its peak)
  K.cyl([60, 230, 60], 60, 120, K.mat(night ? [0.3, 0.32, 0.5] : [0.78, 0.72, 0.84], 0.95), { r2: 1, seg: 7 }); K.cyl([60, 230, 112], 10, 16, K.mat([0.95, 0.94, 0.98], 0.9), { r2: 1, seg: 7 });
  // the camp: jar, campfire with pot, laundry line, lantern pole, a fence
  const j = jar(K, o.jarAt ?? [2.4, 1.2, 0], { dropped: o.dropped, phase: o.jarPhase, night, ballFrogs: o.ballFrogs }); K.prop('jar', j);
  const fx = o.fireAt ?? [-1.6, 0.4]; if (A3) a3Camp(K, fx, night); else for (let k = 0; k < 5; k++) K.box([fx[0] - 0.4 + k * 0.2, fx[1] - 0.05, 0], [fx[0] - 0.3 + k * 0.2, fx[1] + 0.05, 0.1], K.mat([0.35, 0.22, 0.12], 0.7));
  if (!night && !A3) for (let k = 0; k < 3; k++) K.sphere([fx[0], fx[1], 0.25 + 0.12 * k], 0.2 - 0.05 * k, K.glow([1.0, 0.55 - 0.1 * k, 0.15], 2.2), { sz: 1.5 });
  if (!A3) K.point([fx[0], fx[1] - 0.5, 0.8], [1.0, 0.6, 0.25], night ? 2 : 5, 6);
  for (const dx of [-0.5, 0.5]) K.box([fx[0] + dx - 0.03, fx[1] - 0.03, 0], [fx[0] + dx + 0.03, fx[1] + 0.03, 1.3], K.mat([0.35, 0.22, 0.12], 0.7));
  K.box([fx[0] - 0.55, fx[1] - 0.02, 1.28], [fx[0] + 0.55, fx[1] + 0.02, 1.32], K.mat([0.35, 0.22, 0.12], 0.7)); K.cyl([fx[0], fx[1], 0.9], 0.25, 0.32, K.mat([0.15, 0.15, 0.16], 0.5, { metal: 0.6 }));
  K.box([-3.6, 2.2, 0], [-3.5, 2.3, 2.0], K.mat([0.35, 0.22, 0.12], 0.7)); K.box([-0.4, 2.2, 0], [-0.3, 2.3, 2.0], K.mat([0.35, 0.22, 0.12], 0.7)); K.box([-3.6, 2.24, 1.9], [-0.3, 2.26, 1.92], K.mat([0.3, 0.3, 0.3], 0.5));
  K.box([-3.0, 2.2, 1.2], [-2.3, 2.3, 1.9], K.mat([0.2, 0.35, 0.7], 0.8)); K.box([-1.9, 2.2, 1.35], [-1.3, 2.3, 1.9], K.mat([0.9, 0.88, 0.8], 0.8));
  K.box([-4.4, -0.4, 0], [-4.32, -0.32, 2.4], K.mat([0.35, 0.22, 0.12], 0.7)); K.box([-4.4, -0.4, 2.3], [-3.9, -0.32, 2.36], K.mat([0.35, 0.22, 0.12], 0.7)); K.sphere([-3.95, -0.36, 2.1], 0.12, night ? K.glow([1, 0.7, 0.4], 2) : K.mat([0.8, 0.2, 0.1], 0.6));
  for (let x = -6; x < 6; x += 0.8) { K.box([x, -2.2, 0], [x + 0.08, -2.12, 0.6], K.mat([0.45, 0.3, 0.18], 0.7)); } K.box([-6, -2.2, 0.45], [6, -2.14, 0.5], K.mat([0.45, 0.3, 0.18], 0.7));
  // a tree at right
  K.cyl([6, 3, 1.5], 0.22, 3, K.mat([0.35, 0.24, 0.14], 0.8)); K.sphere([6, 3, 3.6], 1.6, K.mat(night ? [0.1, 0.2, 0.15] : [0.28, 0.46, 0.2], 0.9), { sz: 0.8 });
  if (night) K.sphere([-18, 120, 40], 4, K.glow([1, 0.98, 0.9], 2.2));
  if (A3 && !night) a3Slide(K);   // ALLOUT: SH230's rock slide (a3.js)
  return sky;
}
function bars(K) {
  const sky = toonSky(K, { zenith: '#0f1a4a', mid: '#243c7a', horizon: '#3a5aa0', clouds: 4, stars: 200, moon: true });
  const st = K.mat([0.58, 0.55, 0.62], 0.85, { map: SURF.brick('#8e8aa0', '#5e5a70'), repeat: [3, 3] }), iron = K.mat([0.35, 0.22, 0.12], 0.6, { metal: 0.3 });
  K.box([-8, -6, -0.2], [8, 30, 0], K.mat([0.4, 0.38, 0.45], 0.9), { r: 0 });
  K.box([-6, 0, 0], [-1.5, 1, 7], st, { r: 0 }); K.box([1.5, 0, 0], [6, 1, 7], st, { r: 0 }); K.box([-1.5, 0, 5.2], [1.5, 1, 7], st, { r: 0 }); K.cyl([0, 0.5, 4.2], 1.5, 1, st, { axis: 'y' });
  for (let x = -1.35; x <= 1.36; x += 0.3) K.cyl([x, 0.4, 2.8], 0.035, 5.6, iron, { seg: 8 }); for (const z of [1.2, 2.6, 4.0]) K.box([-1.5, 0.35, z], [1.5, 0.45, z + 0.07], iron);
  for (const sx of [-1, 1]) { K.cyl([sx * 2.1, -0.1, 2.4], 0.05, 0.6, K.mat([0.3, 0.2, 0.1], 0.6)); K.sphere([sx * 2.1, -0.15, 2.8], 0.12, K.glow([1, 0.6, 0.2], 2.5), { sz: 1.6 }); K.point([sx * 2.1, -0.6, 2.8], [1, 0.6, 0.25], 6, 6); }
  const q = rng(5); for (let i = 0; i < 40; i++) { const x = (q() - 0.5) * 40, y = 12 + q() * 30, w = 2 + q() * 3, h = 3 + q() * 7; K.box([x, y, 0], [x + w, y + w, h], K.mat([0.32, 0.34, 0.5], 0.85)); K.cyl([x + w / 2, y + w / 2, h + 1], w * 0.6, 2, K.mat([0.22, 0.24, 0.4], 0.8), { r2: 0.05, seg: 4 }); if (q() < 0.5) K.card([x + w / 2, y - 0.02, h * 0.6], 0.5, 0.6, null, { emissive: 1 }); }
  K.sphere([6, 60, 20], 3, K.glow([1, 0.98, 0.9], 2.2));
  return sky;
}
function wallwalk(K) {
  const sky = toonSky(K, { zenith: '#16204e', mid: '#384a8a', horizon: '#5a6aa8', clouds: 6, stars: 160 });
  const st = K.mat([0.6, 0.55, 0.62], 0.85, { map: SURF.brick('#9a90a0', '#6a6070'), repeat: [4, 2] });
  K.box([-3, -10, -0.3], [3, 30, 0], K.mat([0.62, 0.56, 0.6], 0.85, { map: SURF.plaster('#8a8090', 2), repeat: [3, 12] }), { r: 0 });   // the walk
  K.box([3, -10, 0], [3.5, 30, 1.2], st, { r: 0 }); for (let y = -10; y < 30; y += 1.2) K.box([3, y, 1.2], [3.5, y + 0.7, 1.9], st);   // battlement at right
  K.box([-3.5, -10, 0], [-3, 30, 1.0], st, { r: 0 });
  K.cyl([-4.5, 6, 6], 2.2, 12, st, { seg: 24 }); K.cyl([-4.5, 6, 13.5], 2.6, 3, K.mat([0.3, 0.26, 0.45], 0.7), { r2: 0.05 });   // the tower
  K.card([-2.4, 5.0, 4], 0.6, 0.9, null, { emissive: 1 }); K.point([-2.2, 4.5, 4], [1, 0.7, 0.4], 4, 6);
  K.cyl([2.8, 1, 1.6], 0.04, 0.6, K.mat([0.3, 0.2, 0.1], 0.6)); if (A3) a3WallWalk(K); else { K.sphere([2.8, 1, 2.0], 0.1, K.glow([1, 0.6, 0.2], 2.4), { sz: 1.6 }); K.point([2.4, 0.6, 2.1], [1, 0.6, 0.25], 6, 7); }   // ALLOUT: a burning torch, the door's glow (a3.js)
  for (let i = 0; i < 6; i++) K.cyl([-60 + i * 30, 120, 6], 20, 24, K.mat([0.24, 0.28, 0.5], 0.95), { r2: 1, seg: 6 });
  return sky;
}
function nightstreet(K, o = {}) {
  if (o.set3) return toonSky(K, { zenith: '#0e2468', mid: '#28408e', horizon: '#5060a8', clouds: 3, stars: 160, moon: false });   // set3Street builds the rest, its own moon (r2: the sky's was a second disc)
  const P = !!o.paint;   // PAINT:1 painted surfaces (fixes.js)
  const sky = toonSky(K, { zenith: '#101c4a', mid: '#2a3f7c', horizon: '#4a5f9a', clouds: 4, stars: 200, moon: true });
  const st = K.mat(P ? [1, 1, 1] : [0.55, 0.52, 0.62], 0.85, { map: P ? paintStone([0.62, 0.6, 0.78], { seed: 12 }) : SURF.brick('#7e7896', '#545070'), repeat: [8, 3] });
  K.box([-20, -10, -0.2], [20, 30, 0], K.mat(P ? [1, 1, 1] : [0.32, 0.34, 0.48], 0.4, { map: P ? paintCobble([0.5, 0.52, 0.7]) : SURF.tiles('#5a5c78', '#3c3e58'), repeat: [14, 14] }), { r: 0 });
  K.box([-20, 8, 0], [20, 9.5, 5.5], st, { r: 0 }); for (let x = -20; x < 20; x += 1.2) K.box([x, 8, 5.5], [x + 0.7, 9.5, 6.2], st);
  for (const x of [-7, 0.2, 7]) { K.cyl([x, 10, 5], 1.6, 10, st, { seg: 20 }); K.cyl([x, 10, 11], 2.0, 2.4, K.mat([0.25, 0.25, 0.42], 0.7), { r2: 0.05 }); K.card([x, 8.35, 6.5], 0.5, 0.7, null, { emissive: 1 }); }
  for (const x of [-4, 3.5]) { K.box([x - 0.9, 7.85, 0], [x + 0.9, 8.0, 2.6], K.mat([0.4, 0.24, 0.12], 0.7)); K.cyl([x, 7.9, 2.6], 0.9, 0.1, K.mat([0.4, 0.24, 0.12], 0.7), { axis: 'y' }); K.point([x, 7.3, 3.2], [1, 0.65, 0.35], 4, 5); }
  for (let x = -12; x < 12; x += 1.0) K.box([x, -3, 0], [x + 0.08, -2.92, 0.9], K.mat([0.4, 0.3, 0.2], 0.7)); K.box([-12, -3, 0.75], [12, -2.94, 0.8], K.mat([0.4, 0.3, 0.2], 0.7));
  K.sphere([-6, 50, 22], 3, K.glow([1, 0.98, 0.9], 2.2));
  return sky;
}
function ruins(K, glow, o = {}) {
  const sky = toonSky(K, { zenith: '#d8a070', mid: '#ecc49a', horizon: '#f6dcb8', clouds: 6 });
  K.box([-120, -40, -0.2], [120, 200, 0], K.mat([0.62, 0.62, 0.3], 0.95, { map: SURF.plaster('#8e9450', 4), repeat: [20, 20] }), { r: 0 });
  const city = K.mat([0.92, 0.82, 0.72], 0.85), roof = K.mat([0.7, 0.42, 0.4], 0.7), q = rng(13);
  for (let i = 0; i < 70; i++) { const x = -60 + q() * 120, y = 40 + q() * 40, w = 3 + q() * 4, h = 3 + q() * 7; K.box([x, y, 0], [x + w, y + w, h], city); K.cyl([x + w / 2, y + w / 2, h + 1.3], w * 0.6, 2.6, roof, { r2: 0.05, seg: 4 }); }
  K.box([-40, 50, 0], [40, 52, 8], city);
  // the palace collapsing: a broken shell and a pile of blocks; the dust column rises from it
  for (let i = 0; i < 60; i++) { const x = -10 + q() * 20, y = 62 + q() * 10, s = 1 + q() * 2.5; K.cube([x, y, s * 0.4 + q() * 3], [s, s, s], city, { rotZ: q() * 90 }); }
  K.box([-10, 66, 0], [-6, 70, 18], city); K.box([4, 66, 0], [8, 70, 11], city);
  if (A3) a3Ruins(K);   // ALLOUT: lane A3's sculpted column, dust, debris and rubble (a3.js)
  else if (o.smoke) { smokeColumn(K, [0, 70, 4]); rubble(K, [0, 64], city); }   // SMOKE:1 (fixes.js)
  for (let i = 0; i < 30; i++) K.cyl([-80 + q() * 160, 0 + q() * 30, 3], 0.4, 6, K.mat([0.35, 0.25, 0.15], 0.8)) && K.sphere([-80 + q() * 160, q() * 30, 6], 2.2, K.mat([0.32, 0.5, 0.22], 0.9));
  return sky;
}
function jarIn(K, glow) {
  const wall = K.mat([0.6, 0.6, 0.62], 0.5, { metal: 0.5, side: THREE.BackSide }), gold = K.mat(GOLD, 0.3, { metal: 0.85 }), iron = K.mat([0.18, 0.17, 0.17], 0.5, { metal: 0.6 });
  K.cyl([0, 0, 2], 3.2, 6, wall, { seg: 64, open: true }); K.cyl([0, 0, -1.05], 3.2, 0.1, K.mat([0.5, 0.5, 0.52], 0.6, { metal: 0.4 }), { seg: 64 });
  for (const r of [2.3, 1.5]) K.torus([0, 0, -0.95], r, 0.05, iron, { rx: 0 });
  K.cyl([0, 0, -0.7], 0.7, 0.5, gold, { seg: 48 }); K.cyl([0, 0, -0.4], 0.45, 0.2, gold, { seg: 48 });
  const pend = K.group([0, 0, 4.8]); const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5, 12), iron); rod.position.y = -2.5; pend.add(rod);
  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 16), gold); bob.position.y = -5.1; pend.add(bob); K.anim('pendulum', pend, f => { pend.rotation.x = 0.32 * Math.sin((f - 1459) / 11); });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const g = K.group([Math.cos(a) * 1.6, Math.sin(a) * 1.6, -0.6]); const r2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 8).rotateZ(Math.PI / 2), iron); r2.rotation.y = a; r2.position.set(Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6); g.add(r2);
    const lev = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.12), gold); lev.position.set(Math.cos(a) * 1.4, 0.15, -Math.sin(a) * 1.4); g.add(lev); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; K.sphere([Math.cos(a) * 3.0, Math.sin(a) * 3.0, 3.5], 0.12, glow); K.point([Math.cos(a) * 2.6, Math.sin(a) * 2.6, 3.3], [1, 0.75, 0.45], 4, 6); }
}

export async function build(stage, o = {}) {
  farStage(stage, 900);
  const day = !['bars', 'wallwalk', 'nightstreet'].includes(o.place) && !o.night;
  const K = createKit(stage, { env: day ? { top: [0.65, 0.68, 0.78], mid: [0.78, 0.68, 0.55], bottom: [0.38, 0.3, 0.22] } : { top: [0.1, 0.12, 0.28], mid: [0.2, 0.2, 0.32], bottom: [0.1, 0.08, 0.1] }, envK: o.envK ?? (day ? 0.8 : 0.5) });
  stage.scene.background = null;
  const glow = K.glow([1.0, 0.78, 0.45], 2.4);
  const P = o.place;
  if (P === 'hall') hall(K, o, glow);
  else if (P === 'balcony') balcony(K, o);
  else if (P === 'banquet') banquet(K, glow);
  else if (P === 'gate') gate(K, o);
  else if (P === 'hill') hill(K);
  else if (P === 'farm') farm(K, o, glow);
  else if (P === 'bars') bars(K);
  else if (P === 'wallwalk') wallwalk(K);
  else if (P === 'nightstreet') nightstreet(K, o);
  else if (P === 'ruins') ruins(K, glow, o);
  else if (P === 'jarin') jarIn(K, glow);
  if (o.canon) paintPlace(K, P);   // CANON: the place's own surfaces painted, before Set3 adds its painted pieces
  if (o.set3 && P === 'hall') { await set3Hall(K, o, o.throneY ?? 9.5); for (const i of HIDE_HEADS) { const h = K.props.jar?.userData.heads?.[i]; if (h) h.h.visible = false; } }
  if (o.set3 && P === 'nightstreet') await set3Street(K, o);
  if (o.canon) await canonDress(K, o, P);   // CANON: layers, backdrops and light per place (canon.js)
  if (o.set3 || o.canon) { toKitLook(K.root); K.root.traverse(x => { if (x.material?.userData?.pbr) x.material.userData.noToon = true; }); }   // r2: the dragon's gold keeps three's shading   // Set3: every way in the kit's toon ramp and ink (rick's inked look), the people untouched
  if (o.paint) toKitLook(K.root);   // PAINT:1 the kit's toon ramp and ink on this place's set (fixes.js)
  if (FLAT) flatten(K.root);   // FLAT:1 the flat-2D look test (flat.js)
  return { props: K.props };
}
