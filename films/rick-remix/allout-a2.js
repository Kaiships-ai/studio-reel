// rick-remix with p1q all-out lane A2's hall props (02/12), opt-in by ?try=ALLOUT:1 (or globalThis.RR_ALLOUT), on top of
// CANON and L2 (canon.js hooks() calls it last, before toKitLook):
//   hall (SH010-SH060, SH080, SH090, SH110)  the jar body and its eight toads are the kit's (hall/jar, hall/frog); the arcade of
//      stone columns and round arches, cut-stone side walls with lit lattice windows, torches, banners (kit/sets/hall-palace.js)
//      in place of the plain columns, brick walls and box banners; candelabra and the brazier are the kit's; a rose window
//      over the throne wall
//   farm, farm night (SH140, SH150, SH190, SH220)  the same jar and toads (night: lilac stone, the toads' eyes lit); the camp's
//      cooking pot (hall/cooking-pot)
//   banquet (SH100)  stone columns, banners, a cut-stone wall, torches; the roasts are the kit's glazed roast (hall/roast), a gold
//      wine bowl by each goblet
//   jarin (SH210)  the jar's inside (kit/sets/hall-jar.js): cut-stone chamber, wall lamps, ringed floor, ring track, eight rods
//      with gold sleeves; the film's pendulum swing drives the kit's rod and gold urn bob
//   balcony (SH070)  the stone lion (hall/statue) on the rail; ruins (SH200)  the collapsed palace and debris (hall/collapsed-
//      palace, hall/debris) in place of the box shell
// Off: nothing here runs (canon.js calls it only when ALLOUT is on).
import * as THREE from 'three';
import { builtGroup } from '/styles/stick-man/kit/props/built.js';
import { palaceHall, put, ruinedPalace } from '/styles/stick-man/kit/sets/hall-palace.js';
import { jarInterior, pendulumIn } from '/styles/stick-man/kit/sets/hall-jar.js';
import { flames as flamesOf, glowCards } from '/styles/stick-man/kit/props/hall/props.js';

const QS = new URLSearchParams(globalThis.location?.search || '');
export const ALLOUT = (QS.get('try') || '').split(',').map(x => x.split(':')).find(([k]) => k === 'ALLOUT')?.[1] || globalThis.RR_ALLOUT || null;
const ON = ALLOUT && ALLOUT !== '0';
const DEG = Math.PI / 180, V = new THREE.Vector3(), BX = new THREE.Box3(), SZ = new THREE.Vector3();

// every set mesh whose world box passes test(centre, size) (Blender axes: x, y = -three z, z = three y), hidden
function hideWhere(K, test, keep = new Set()) {
  K.root.updateMatrixWorld(true); let n = 0;
  K.root.traverse(o => { if (!o.isMesh || !o.visible || keep.has(o)) return; let p = o.parent; while (p) { if (keep.has(p)) return; p = p.parent; }
    BX.setFromObject(o); BX.getCenter(V); BX.getSize(SZ); if (test([V.x, -V.z, V.y], [SZ.x, SZ.z, SZ.y], o)) { o.visible = false; n++; } });
  return n;
}
const STONE = new Map();
function retiled(u, v) {
  const k = `${u.toFixed(1)}:${v.toFixed(1)}`; if (STONE.has(k)) return STONE.get(k);
  const base = builtGroup('hall/stone-wall').getObjectByName('wall:blocks').material, m = base.clone();
  for (const t of ['map', 'normalMap']) if (base[t]) { m[t] = base[t].clone(); m[t].wrapS = m[t].wrapT = THREE.RepeatWrapping; m[t].repeat.set(u, v); m[t].needsUpdate = true; }
  m.userData = { ...base.userData, canon: true }; STONE.set(k, m); return m;
}
const flicker = (K, name, fl) => { if (fl.length) K.anim(name, K.group([0, 0, 0]), f => { for (let i = 0; i < fl.length; i++) fl[i].scale.set(1 + 0.06 * Math.sin(f * 0.9 + i * 2.3), 1 + 0.16 * Math.sin(f * 0.7 + i * 1.7), 1); }); };

// the jar's own body and bands hidden, the kit jar in their place; each toad (a group 1.55 S out from the axis) the kit toad
function jarAndFrogs(K, o) {
  const j = K.props.jar; if (!j) return;
  const S = (j.userData.heads?.[0]?.h.children[0]?.geometry?.parameters?.radius || 0.16) / 0.16;
  for (const ch of j.children) if (ch.isMesh && ['LatheGeometry', 'TorusGeometry'].includes(ch.geometry?.type)) ch.visible = false;
  const body = builtGroup('hall/jar'); body.scale.setScalar(S); body.userData.a2 = true; j.add(body);
  if (o.night) body.traverse(m => { if (m.isMesh && m.material?.map) { m.material = m.material.clone(); m.material.color.setRGB(0.62, 0.64, 0.84); } });
  let proto = null;
  for (const g of [...j.children]) {
    if (!g.isGroup || g.userData.a2 || Math.abs(Math.hypot(g.position.x, g.position.z) - 1.55 * S) > 0.2 * S) continue;
    const ball = g.children.find(m => m.isMesh && m.geometry?.type === 'SphereGeometry' && m.position.y > 0.5 * S && m.material?.metalness > 0.5);
    for (const m of g.children) m.visible = false;
    proto ||= frogProto(o.night); const f = proto.clone(); f.rotation.y = Math.PI / 2; f.scale.setScalar(1.35 * S); g.add(f);   // the toad's front (+z) to the group's outward +x
    if (ball) { ball.visible = true; ball.position.set(0.1 * S, 0.47 * S, 0); }
  }
}
function frogProto(night) {
  const f = builtGroup('hall/frog');
  if (night) f.traverse(m => { if (!m.isMesh) return; if (m.name === 'frog:body') { m.material = m.material.clone(); m.material.color.setRGB(0.74, 0.7, 0.92); }
    if (m.name === 'frog:eye') { m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1, 0.72, 0.3, THREE.SRGBColorSpace), toneMapped: false }); m.material.userData.light = true; m.material.userData.noToon = true; } });
  return f;
}

function hall(K, o) {
  jarAndFrogs(K, o);
  const ty = o.throneY ?? 9.5, bz = o.brazier ?? [-1.7, 0.6];
  // b1a's plain columns (|x| 5.2), its box banners (|x| 7.6), its candle stands (|x| 3.6), its brazier, its brick side walls
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.abs(Math.abs(x) - 5.2) < 0.75 && w < 1.5 && d < 1.5 && Math.abs(y) < 11);
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.abs(Math.abs(x) - 7.6) < 0.7 && w < 1.4 && h > 2.5 && Math.abs(y) < 13);
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.abs(Math.abs(x) - 3.6) < 0.45 && w < 0.9 && h < 2.2 && Math.abs(y) < 10);
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.hypot(x - bz[0], y - bz[1]) < 0.55 && z < 1.6 && w < 1.0);
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.abs(Math.abs(x) - 9.3) < 0.3 && h > 8);
  // the arcade, the side walls with a window in each bay (not the one set3 lit behind SH020's dragon), torches, banners
  const P = palaceHall(K, { x: 5.2, y0: -10, y1: 10, bay: 4, wallX: 9.1, h: 12, wallY: [-14, 14],
    candles: [-1, 1].flatMap(sx => [-9, -4.5, 0, 4.5, 9].map(y => [sx * 3.6, y])), brazier: [bz[0], bz[1], 1.05],
    rose: [0, ty + 0.9 + 1.32, 7.4, 1.5] });
  flicker(K, 'a2HallFlames', P.flames);
  // SH020's background: set3's lit grid window gives way to the arcade's own lattice windows; its two plain columns (x 6.4)
  // are the kit's; L2's ball in the hero dragon's mouth is the kit's bronze ball
  hideWhere(K, ([x, y, z], [w, d, h]) => x > 8.9 && x < 9.1 && y > 0 && y < 3.2 && z > 1.5 && z < 7);
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.abs(x - 6.4) < 0.5 && (Math.abs(y + 1.2) < 0.5 || Math.abs(y - 4.2) < 0.5) && w < 1 && h > 5);
  for (const y of [-1.2, 4.2]) put(K, 'hall/column', [6.4, y, 0], { s: 1.5 });
  K.root.traverse(g => { if (g.userData.rrHero !== 'dragon') return;
    for (const m of g.children) if (m.isMesh && m.geometry?.type === 'SphereGeometry' && Math.abs(m.geometry.parameters.radius - 0.092) < 1e-3) {
      m.visible = false; const b = builtGroup('hall/ball'); b.scale.setScalar(2.04); b.position.copy(m.position); b.position.y -= 0.092; g.add(b); } });
  // the throne-end walls (b1a's back wall, set3's wall behind the hanging) in the kit's cut stone, its blocks at their real size
  K.root.updateMatrixWorld(true);
  K.root.traverse(m => { if (!m.isMesh || !m.visible || m.userData.a2) return; BX.setFromObject(m); BX.getCenter(V); BX.getSize(SZ);
    if (-V.z > 10.5 && -V.z < 12.8 && SZ.x > 10 && SZ.y > 5 && SZ.z < 0.6) m.material = retiled(SZ.x / 2, SZ.y / 2); });
  K.point([bz[0] + 0.2, bz[1] - 0.6, 1.5], [1.0, 0.62, 0.3], 6, 5);
}

function farm(K, o) {
  jarAndFrogs(K, o);
  const fx = o.fireAt ?? [-1.6, 0.4];
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.hypot(x - fx[0], y - fx[1]) < 0.3 && Math.abs(z - 0.9) < 0.2 && w < 0.6);   // the box pot
  put(K, 'hall/cooking-pot', [fx[0], fx[1], 0.66], { s: 1.3, yaw: 20 });
}

function banquet(K) {
  // the roasts: the kit's glazed bird on its own platter where each canon roast lay (a squashed sphere 0.42 wide on the table)
  const spots = [];
  hideWhere(K, ([x, y, z], [w, d, h], m) => { const hit = m.geometry?.type === 'SphereGeometry' && Math.abs(z - 0.9) < 0.12 && w > 0.35 && w < 0.5 && h < 0.25; if (hit) spots.push([x, y]); return hit; });
  spots.forEach(([x, y], i) => put(K, 'hall/roast', [x, y, 0.875], { s: 0.9, yaw: 30 + 70 * i }));
  for (const [x, y] of [[-0.45, -4.2], [0.5, -2.1], [-0.4, 0.3], [0.45, 2.6], [-0.5, 4.6]]) put(K, 'hall/wine-bowl', [x, y, 0.875], { s: 1.2 });
  // the wall behind in cut stone, b1a's columns the kit's, a banner between each pair, a torch on each column
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.abs(y - 7.5) < 0.7 && w < 1.4 && h > 6);                               // b1a's columns
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.abs(y - 8.92) < 0.1 && w < 1.4 && h > 2.5);                             // box banners
  const groups = [];
  for (let x = -10; x <= 10; x += 4) for (const z of [0, 6]) groups.push(put(K, 'hall/stone-wall', [x, 8.85, z], { s: 1 }));
  for (let x = -8; x <= 8; x += 4) { groups.push(put(K, 'hall/column', [x, 7.5, 0], { s: 1.5 })); groups.push(put(K, 'hall/torch', [x, 7.08, 2.6], { s: 1.3 })); }
  for (let x = -6; x <= 6; x += 4) groups.push(put(K, 'hall/banner', [x, 8.42, 6.6], { s: 1.1 }));
  groups.push(put(K, 'hall/rose-window', [0, 8.4, 7.4], { s: 1.2 }));
  const fl = []; for (const g of groups) { glowCards(g); fl.push(...flamesOf(g)); } flicker(K, 'a2BanquetFlames', fl);
}

function jarin(K) {
  const pend = K.root.children.find(g => g.isGroup && g.children.some(m => m.isMesh && m.geometry?.type === 'SphereGeometry' && m.geometry.parameters.radius === 0.35));
  const keep = new Set(pend ? [pend] : []);
  hideWhere(K, () => true, keep);
  if (pend) { for (const m of pend.children) m.visible = false; pendulumIn(K, pend, { length: 5.1, s: 1.3 });
    K.anim('pendulum', pend, f => { pend.rotation.x = 0.06 * Math.sin((f - 1459) / 11); }); }   // rick's bob hangs near still under the camera (set.js swung it 0.32 rad, out of SH210's frame)
  jarInterior(K, { r: 3.2, floor: -1.0, top: 5, rodZ: -0.85, rise: 1.4, collarR: 0.5, ringR: 2.4 });
}

function balcony(K) {
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.hypot(x - 2.9, y - 1.05) < 0.4 && z > 1.0 && w < 0.7);
  put(K, 'hall/statue', [0.62, 1.05, 1.1], { s: 0.36, yaw: -30 });   // on the rail right of the hero, inside SH070b's frame (rick's lion)
}

function ruins(K) {
  // b1a's box shell and the 60 cubes of the falling palace (x -10..10, y 62..72)
  hideWhere(K, ([x, y, z], [w, d, h]) => Math.abs(x) < 11 && y > 61 && y < 73 && Math.max(w, d) < 5);
  ruinedPalace(K, [0, 69, 0], { s: 1.0 });
  // the rubble mounds in front of the broken walls, big enough to rise over the city wall from the hill (rick's heap)
  for (const [x, y, s, a] of [[-6.5, 66.4, 7.2, 20], [5.5, 66.8, 7.8, -30], [0, 65.6, 6.6, 170], [-2, 69, 7, 80], [10, 67.8, 5.4, -120]]) put(K, 'hall/debris', [x, y, 0], { s, yaw: a });
}

const PLACES = { hall, farm, banquet, jarin, balcony, ruins };
export async function alloutA2(K, o, place) { if (ON && PLACES[place]) PLACES[place](K, o); }
