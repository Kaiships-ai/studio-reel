// tier: heavy
// The wardrobe (kit/cast/wardrobe.js), through the real rig, headless. Each check is a fault Kai's director saw on the first
// costume sheets (25/11) and what would have caught it there:
//   seated rag, a scrap out of the chair   cloth: no point in a solid, no limb through it, stretch, area, no fold-over, a lap over the thighs that hangs past the knees
//   an apron like a flap                   APRON: 150 deg round the front, the bib's foot as wide as the skirt it is sewn to
//   a coat's slab tails                    COAT: goes on from the shell with no step, on every girth; closed at the hip
//   a belt off the body                    TRIMS: each piece lies on the shell of that body, and stays there as it bends; no fixed-metre item in a preset
//   a hand through a skirt                 HANDS: no arm line or hand through the cloth, standing, walking and sitting
//   cuffs on bare arms                     SLEEVES: a long-sleeved garment covers the arm line from the shoulder to the wrist
//   a scarf like brass                     STRIPES: hard stripes of two colours, never blended
//   faint trims                            READABLE: each uniform has pieces big enough, inked thick enough, off the cloth in value
import nodeTest from 'node:test';
// the part of this file to run: the file runs the rest; stick-wardrobe-sit-{a,b}.test.mjs set TEST_PART and import it, so the heavy legs run the parts side by side
const PART = globalThis.TEST_PART ?? 'rest', part = p => (PART === p ? nodeTest : () => {}), test = part('rest');
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { rigStick, stickOf } from '../../styles/stick-man/tools/gates/motionlib.mjs';
import { BODIES, CLOTHED, LIMB_R, TRIM_MM, ARM_MM, MOVE_M, ARM_IN, SIT_CLIPS, v3, look, wears, play, clothFaults, summary, trims, trimInArm, sleeveDown, off, _t } from './wardrobe-measure.mjs';

const W = await import('../../styles/stick-man/kit/cast/wardrobe.js'), { putOn } = await import('../../styles/stick-man/kit/cast/catalog.js');
const { CELLS, LOOKS } = await import('../../styles/stick-man/kit/cast/sheetcells.js');
const { at, torsoR, neckY, fitOf, H_T, Y0 } = await import('../../styles/stick-man/kit/cast/wear.js'), { APRON_SPAN, APRON_Y } = await import('../../styles/stick-man/kit/cast/garments.js');
const { PALETTES, UNIFORM } = W, { UNSAFE } = await import('../../styles/stick-man/kit/cast/clothsafe.js'), { SKIRT_Y } = await import('../../styles/stick-man/kit/cast/garments.js'), { css } = await import('../../styles/stick-man/engine/look.js');

// KNOWN, NOT FIXED (25/11): cloth in a run, a jump or a leap through a window (legs through it, a hem that jerks, edges too long). The
// pairs in RUN_CLEAN are clean and stay so (real tests); every other pair runs as a todo and prints its faults. A film that puts a coat, a
// skirt, a dress or an apron on a figure in one of these clips is reported by tools/gates/clothgate.mjs (stick-clothgate.test.mjs). A todo
// that comes out clean fails the last test of its list: it is promoted.
const HURRY = 'cloth in a run or a jump: not clean yet (kit-body costume review 2)', RUN_CLEAN = ['chef on heavy', 'chef on elder', 'dress on elder'];
const todos = { hurry: [], legs: [] }, known = (list, name, bad) => { if (!bad.length) list.push(name); assert.deepEqual(bad, []); };

for (const body of BODIES) for (const n of body === 'adult' ? [...CLOTHED, 'sweater + scarf'] : ['doctor', 'chef', 'dress']) test(`cloth: ${n} on ${body} standing and walking: whole, outside the limbs, and it moves`, async () => {
  const bad = []; let move = 0, rest = null;
  await play(look(n), body, 'stand', { to: 4, each: (f, S, P) => { if (f === 4) for (const d of S.wardrobe.drapes) bad.push(...clothFaults(S, d, P, f)); } });
  await play(look(n), body, 'walk', { each: (f, S, P) => { for (const d of S.wardrobe.drapes) { bad.push(...clothFaults(S, d, P, f));
    if (f < 24) continue; const Mi = S.parts.torso.parent.matrix.clone().invert(), h = d.ST.drawn[(d.rows - 1) * d.cols + (d.cols >> 1)].clone().applyMatrix4(Mi); rest ||= h; if (d === S.wardrobe.drapes[0]) move = Math.max(move, h.distanceTo(rest)); } } });
  assert.deepEqual(summary(bad), []); assert.ok(move >= MOVE_M, `the cloth hardly moves on a walk (${(100 * move).toFixed(1)} cm)`);
});
// Over a seated knee the cloth falls like cloth, not a tray (costume review 2, V1), from what is seen at 720 (~590 px a metre). Both
// limits were chosen with the tray's numbers known (4.7 cm, 30 deg), not set blind; and they look at the three columns nearest the top
// of each knee only: the two or three beside the knee are not measured (review 3: visible corners, up to 46 deg and 3-5 cm lower):
//   DROP  the hem hangs this far below the knee's centre at the columns over each knee: 8 cm = 47 px, three widths of the drawn
//         leg, a fall down the shin and not a lip at the knee
//   FALL  from where the cloth crosses the knee to the hem it runs within this of straight down, deg: cloth hanging over a knee
//         is a knee's width in front of it for 15 cm down (~17 deg); the tray went out as far as it went down
const DROP = 0.08, FALL = 25;
for (const n of CLOTHED) part('sit-a')(`cloth: ${n} sitting down and seated: a lap, not a rag; nothing in the seat; over the knees it falls toward the shins`, async () => {
  const bad = []; let S = null;
  S = await play(look(n), 'adult', 'seated', { each: (f, S_, P) => { for (const d of S_.wardrobe.drapes) bad.push(...clothFaults(S_, d, P, f, 'sit')); } });
  assert.deepEqual(summary(bad), []);
  const d = S.wardrobe.drapes[0], m = q => q.clone().multiplyScalar(0.6), col = j => [...Array(d.rows).keys()].map(i => d.ST.drawn[i * d.cols + j]);
  { const hip = m(S.rig.R.hip), kn = m(S.rig.R.knee); for (const j of d.guide.gap ? [4, d.cols - 5] : [d.cols >> 1]) for (const p of col(j).slice(2)) if (p.z > hip.z + 0.12 && p.z < kn.z - 0.03) assert.ok(p.y > hip.y - 0.02, `the lap sinks under the thighs (${(p.y - hip.y).toFixed(3)} m at column ${j})`); }
  for (const sd of ['L', 'R']) { const kn = m(S.rig[sd].knee);
    // the columns that cross over this knee (a point of theirs above it, within 3 cm of it front to back): the one nearest its top,
    // and its two neighbours
    const over = [...Array(d.cols).keys()].map(j => { let b = 1e9, k = -1; col(j).forEach((p, i) => { const l = p.distanceTo(kn); if (p.y > kn.y && Math.abs(p.z - kn.z) < 0.03 && l < b) { b = l; k = i; } }); return { j, b, k }; }).filter(o => o.k > 0 && o.b < 0.10).sort((a, b) => Math.abs(col(a.j)[a.k].x - kn.x) - Math.abs(col(b.j)[b.k].x - kn.x)).slice(0, 3);
    assert.ok(over.length, `${sd}: no column crosses the knee (the garment stops on the lap)`);
    for (const { j, k } of over) { const c = col(j), h = c[d.rows - 1], kp = c[k], drop = kn.y - h.y, fall = Math.atan2(Math.hypot(h.x - kp.x, h.z - kp.z), kp.y - h.y) * 57.3;
      assert.ok(drop >= DROP, `${sd} column ${j}: the hem hangs ${(100 * drop).toFixed(1)} cm below the knee (${100 * DROP})`); assert.ok(fall <= FALL, `${sd} column ${j}: past the knee it goes ${fall.toFixed(0)} deg off straight down (${FALL})`); } }
});
// every clip of the library that a figure is seated in, whole (costume review 3, M2: only the sit down was played, and an arm drawn in to
// point went 18 mm into the lap of a seat 13 cm higher): no limit of the sit down's is wider here
// a seated clip marked unsafe (clothsafe.js) is played by the same limits and has to be dirty, in every garment: one that comes out clean loses its mark
for (const n of CLOTHED) for (const clip of SIT_CLIPS.filter(c => c !== 'Trans_SitDown_Once')) part(CLOTHED.indexOf(n) < 2 ? 'sit-a' : 'sit-b')(`cloth: ${n}, ${clip}, whole: ${UNSAFE[clip] ? 'marked unsafe, and it is (not clean by the limits of the sit down)' : 'clean as the sit down is'}`, async () => {
  const bad = []; await play(look(n), 'adult', { clip, whole: true }, { each: (f, S, P) => { for (const d of S.wardrobe.drapes) bad.push(...clothFaults(S, d, P, f, 'sit')); } });
  if (UNSAFE[clip]) assert.ok(summary(bad).length, `${clip} is clean in ${n} now: take it out of UNSAFE`); else assert.deepEqual(summary(bad), []);
});
test('a seated clip is listed once, whatever bodies have it (the elder\'s Idle_Sit_Loop and Trans_SitDown_Once are the adult\'s names)', () => { assert.equal(new Set(SIT_CLIPS).size, SIT_CLIPS.length); });
test('the seated clips are the ones that open or end on SIT, nine of them today, and the wardrobe calls exactly one unsafe', () => { assert.deepEqual([...SIT_CLIPS].sort(), ['Act_Drive_Loop', 'Act_Type_Loop', 'Gest_PointSeated_Loop', 'Gest_SitClap_Loop', 'Gest_SitTalk_Loop', 'Idle_Sit_Loop', 'React_SitDisbelief_Once', 'Trans_SitDown_Once', 'Trans_StandUp_Once']); assert.deepEqual(SIT_CLIPS.filter(c => UNSAFE[c]), ['React_SitDisbelief_Once']); });
// M1 (costume review 3): under a skirt the torso is the skirt's own colour, so nothing of the sweater can show there (clothFaults measures that the torso is not past the cloth)
test("a skirt's torso is painted the skirt's colour from its band down, over any garment; a coat keeps its own", async () => {
  for (const [list, c] of [[['sweater:sky', 'skirt:plum'], PALETTES.plum.main], [['shirt:office', 'skirt:forest'], PALETTES.forest.main], [['sweater:sky'], null], [['shirt:office', 'skirt:plum', 'coat:navy'], null]]) {
    const { S } = await rigStick('adult'), rects = [], make = document.createElement; document.createElement = (...a) => { const cv = make(...a), g = cv.getContext('2d'); let fill = null; cv.getContext = () => new Proxy(g, { get: (o, k) => (k === 'fillRect' ? (x, y, w, h) => rects.push({ cv, fill, y, h }) : o[k]), set: (o, k, v) => { if (k === 'fillStyle') fill = v; return true; } }); return cv; };
    try { wears(S, list); } finally { document.createElement = make; }
    const last = rects.filter(r => r.cv.width === 1536 && r.y > 0.75 * 864).at(-1); if (c) { assert.equal(last.fill, css(c), list.join()); assert.ok(last.y / 864 < 1 - (SKIRT_Y - Y0) / H_T + 0.01 && last.y + last.h >= 864, list.join()); } else assert.notEqual(last?.fill, css(PALETTES.plum.main), list.join()); }
});
for (const [body, clips] of [['adult', ['Move_Run_Fwd_Loop', 'Act_Jump_Once', 'Trans_JumpWindow_Once']], ...['heavy', 'thin', 'elder', 'child'].map(b => [b, ['Move_Run_Fwd_Loop']])]) for (const clip of clips) for (const n of ['doctor', 'chef', 'dress']) { const name = `${n} on ${body}`, ok = RUN_CLEAN.includes(name); test(`cloth in a hurry: ${name}, ${clip}`, ok ? {} : { todo: HURRY }, async () => {
  const bad = []; await play(look(n), body, { clip }, { each: (f, S, P) => { for (const d of S.wardrobe.drapes) bad.push(...clothFaults(S, d, P, f, 'fast')); } }); ok ? assert.deepEqual(summary(bad), []) : known(todos.hurry, `${name}, ${clip}`, summary(bad));
}); }
// A leg measured as an arm is (C2, costume review 2): the cloth inside the drawn line's radius, not only its centre through the
// cloth; the same 4 mm (under the ink line's width the leg's edge still reads whole). KNOWN, NOT FIXED (25/11): the cloth's points
// keep clear of a leg but its triangles do not: a straight edge between two rows either side of a bent knee cuts its corner
// (seated up to 12 mm in, walking 6 mm, vertices 19-27 mm off), and the first band, from the sewn row to the next, bridges a
// seated thigh's root (12 mm; at the deepest sit the apron's waistband itself is 12 mm from the thigh's line). Pushing edges out
// as points tore the cloth (edges 400 % long); it needs triangles kept off the limbs inside the solver. These print every fault.
const LEGS_IN = 'cloth inside a drawn leg (triangles, not points, against the limbs): not clean yet (kit-body costume review 2, C2)';
const LEGS_CLEAN = ['doctor, walk', 'chef, walk'];
for (const [n, pose] of [...CLOTHED.map(n => [n, 'walk']), ...CLOTHED.map(n => [n, 'seated']), ['dress', 'pick'], ['chef', 'pick']]) { const ok = LEGS_CLEAN.includes(`${n}, ${pose}`); test(`cloth no deeper than ${ARM_IN} mm in a drawn leg: ${n}, ${pose}`, ok ? {} : { todo: LEGS_IN }, async () => {
  const bad = []; await play(look(n), 'adult', pose, { each: (f, S, P) => { for (const d of S.wardrobe.drapes) if (d.guide) bad.push(...clothFaults(S, d, P, f, pose === 'walk' ? 'walk' : 'sit', true).filter(b => /into leg/.test(b))); } }); ok ? assert.deepEqual(summary(bad), []) : known(todos.legs, `${n}, ${pose}`, summary(bad)); }); }
test('no todo above comes out clean: one that does is promoted to a real test (RUN_CLEAN, LEGS_CLEAN)', () => assert.deepEqual(todos, { hurry: [], legs: [] }));
test('a hand kept outside a lap slides on it: no step of its own through a sit', async () => { const most = async list => { let prev = null, m = 0; await play(list, 'adult', 'seated', { from: 30, to: 100, each: (f, S) => { const h = ['L', 'R'].map(sd => S.rig[sd].hand.clone().multiplyScalar(60)); if (prev) m = Math.max(m, ...h.map((x, i) => x.distanceTo(prev[i]))); prev = h; } }); return m; };
  const bare = await most(['job:manager']); for (const n of CLOTHED) { const m = await most(look(n)); assert.ok(m <= bare + 2.5, `${n}: a hand steps ${m.toFixed(1)} cm in a frame (${bare.toFixed(1)} without the garment)`); } });
test('cloth: reaching to the floor in a skirt and an apron', async () => { for (const n of ['dress', 'chef']) { const bad = []; await play(look(n), 'adult', 'pick', { from: 10, each: (f, S, P) => { for (const d of S.wardrobe.drapes) bad.push(...clothFaults(S, d, P, f, 'sit')); } }); assert.deepEqual(summary(bad), []); } });

// ------------------------------------------------------------------ rigid pieces on the shell
for (const body of BODIES) test(`trims on ${body}: every piece of every look lies on this body's shell (or on a piece that does) and stays there as it bends; none in an arm`, async () => {
  const floats = [];
  for (const [n, list] of LOOKS) { const { S } = await rigStick(body); wears(S, list); const t = trims(S, n); floats.push(...t.floats); assert.ok(t.ring.mm < 14, t.ring.what); assert.ok(t.shift.mm <= TRIM_MM, t.shift.what); }
  assert.deepEqual(floats, []);
});
test('trims on every body clear the arm lines, standing and mid-walk', async () => { for (const body of BODIES) for (const [n, list] of LOOKS) await play(list, body, 'walk', { from: 30, to: 30, each: (f, S) => { const w = trimInArm(S); assert.ok(w.mm <= ARM_MM, `${body} ${n}: piece ${w.k} is ${w.mm.toFixed(1)} mm inside an arm`); } }); });
// ------------------------------------------------------------------ the second review (25/11)
const box = m => new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position), P3 = m => Array.from({ length: m.geometry.attributes.position.count }, (_, i) => v3(m.geometry.attributes.position, i));
// NECK_MM: a collar further than this off the neck's own line has a strip of body between it and the chin (12 mm = 7 px, two ink lines)
const NECK_MM = 12;
for (const body of BODIES) test(`a scarf and a rolled, stand or flat collar go all the way round the neck of ${body}`, async () => { for (const [n, list, front] of [['scarf', ['scarf:mustard']], ['rolled collar', ['sweater:navy']], ['chef collar', ['jacket:chef']], ['dress collar', ['dress:coral'], 0.3], ['shirt collar', ['shirt:office']]]) {
  const { S } = await rigStick(body); wears(S, list); S.pose2({}); const F = fitOf(S.spec), T = S.wardrobe.group.children.flatMap(m => { const A = m.geometry.attributes.position, I = m.geometry.index.array, o = []; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [v3(A, I[t]), v3(A, I[t + 1]), v3(A, I[t + 2])], k = a.clone().add(b).add(c).divideScalar(3); if (_t.set(a, b, c).getArea() > 1e-9) o.push({ a, b, c, m: k, r: Math.max(k.distanceTo(a), k.distanceTo(b), k.distanceTo(c)) }); } return o; }); for (let k = 0; k < 24; k++) { const th = -Math.PI + k * Math.PI / 12; if (front && Math.abs(th) < front) continue; const q = at(F, th, neckY(F, th)), near = 1000 * off(T, q); assert.ok(near <= NECK_MM, `${n}: ${near.toFixed(0)} mm of bare neck at ${(th * 57.3).toFixed(0)} deg`); } } });
// INK_OUT: an outline that goes less than 60 % of its width out across the cloth is under 2 px at 720 somewhere along the edge: it reads as broken
test('the ink line runs whole round every plate, off the cloth', async () => { for (const body of ['adult', 'heavy']) for (const [n, list] of LOOKS) { const { S } = await rigStick(body); wears(S, list); const F = fitOf(S.spec); let plates = 0; S.wardrobe.group.children.forEach((m, k) => {
  const hp = m.children[0].geometry.attributes, ink = hp.inkT.getX(0), B = m.geometry.userData.hull?.border; if (!B) return; plates++; B.forEach((i, j) => { const d = v3(hp.position, i).sub(v3(m.geometry.attributes.position, i)), out = m.geometry.userData.hull.out[j].clone().normalize(); assert.ok(d.dot(out) >= 0.6 * ink, `${body} ${n}: piece ${k} border ${j}: ${(1000 * d.dot(out)).toFixed(1)} of ${(1000 * ink).toFixed(1)} mm`); });
  // and its back edge, which is the line seen from the front, is not under the cloth
  for (let i = hp.position.count / 2; i < hp.position.count; i++) { const p = v3(hp.position, i), q = at(F, Math.atan2(p.x / F.gx, p.z / F.gz), p.y, 0); assert.ok(Math.hypot(p.x / F.gx, p.z / F.gz) >= Math.hypot(q.x / F.gx, q.z / F.gz) - 0.0006, `${body} ${n}: piece ${k}: its line is under the cloth`); } }); if (!/scarf|skirt/.test(n)) assert.ok(plates, n); } });
// a short sleeve shows 4 to 11 cm of itself below the shoulder on every body, tapering without a step over 4 mm (2.5 px)
for (const body of BODIES) test(`a short sleeve comes out of the torso of ${body} and ends on the upper arm`, async () => { for (const n of ['dress', 'nurse']) { const { S } = await rigStick(body); wears(S, look(n)); S.pose2(PLACE_STAND(body)); for (const arm of ['armL', 'armR']) {
  const { cm, outAt, end } = sleeveDown(S, arm); assert.ok(cm >= 4 && cm <= 11 && end < 9, `${body} ${n} ${arm}: ${cm.toFixed(1)} cm of sleeve below ring ${outAt}`);
  for (const s of S.wardrobe.sleeves.filter(q => q.arm === arm)) { const P = s.m.geometry.attributes.position, N = (P.count - 2) / 10, R = Array.from({ length: N }, (_, i) => { const c = new THREE.Vector3(); for (let j = 0; j < 10; j++) c.add(v3(P, i * 10 + j)); c.divideScalar(10); return v3(P, i * 10).distanceTo(c); }); for (let i = 1; i < N; i++) assert.ok(Math.abs(R[i] - R[i - 1]) < 0.004, `${body} ${n}: the sleeve steps ${(1000 * Math.abs(R[i] - R[i - 1])).toFixed(1)} mm`); } } } });
const PLACE_STAND = () => ({ armL: { raise: 8 }, armR: { raise: 8 } });
test("a cap's peak: an even edge (no corner over 15 deg), every face shaded by its own normal (no smear over 20 deg)", async () => { const { hatOf } = await import('../../styles/stick-man/kit/cast/hats.js'); for (const kind of ['police', 'pilot']) { const dark = hatOf(kind).children.filter(m => { const c = m.material.color; return Math.abs(c.r - UNIFORM.dark[0]) < 1e-6 && Math.abs(c.b - UNIFORM.dark[2]) < 1e-6; }); assert.equal(dark.length, 1); const g = dark[0].geometry, A = g.attributes.position, N = g.attributes.normal, I = g.index.array;
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [0, 1, 2].map(i => v3(A, I[t + i])); _t.set(a, b, c); if (_t.getArea() < 1e-9) continue; const n = _t.getNormal(new THREE.Vector3()); for (let i = 0; i < 3; i++) assert.ok(n.angleTo(v3(N, I[t + i])) * 57.3 < 20, `${kind}: a normal ${(n.angleTo(v3(N, I[t + i])) * 57.3).toFixed(0)} deg off its face`); }
  const top = new Map(); for (const p of P3(dark[0])) { const a = Math.round(Math.atan2(p.x, p.z) * 400), r = Math.hypot(p.x, p.z); if (!(top.get(a)?.r > r)) top.set(a, { r, p }); } const e = [...top.entries()].sort((x, y) => x[0] - y[0]).map(x => new THREE.Vector2(x[1].p.x, x[1].p.z)).slice(2, -2); let worst = 0; for (let i = 1; i + 1 < e.length; i++) { const u = e[i].clone().sub(e[i - 1]), w = e[i + 1].clone().sub(e[i]); if (u.length() > 1e-3 && w.length() > 1e-3) worst = Math.max(worst, Math.abs(Math.atan2(u.cross(w), u.dot(w))) * 57.3); } assert.ok(worst < 15, `${kind}: the edge turns ${worst.toFixed(0)} deg`); } });
// a toque's puff is shaded as one round shape (costume review 2, V6: the cel ramp's edge ran along its pleats in grey teeth): going
// round any ring of it, under any light, the lit side turns to the shaded side twice, no more (the pleats show in its outline)
test("a toque's puff: the light-to-shade edge crosses each ring of it twice, not once a pleat", async () => { const { hatOf } = await import('../../styles/stick-man/kit/cast/hats.js'), puff = hatOf('toque').children.reduce((a, m) => (m.geometry.attributes.position.count > a.geometry.attributes.position.count ? m : a)), N = puff.geometry.attributes.normal, n = N.count;
  const Y = puff.geometry.attributes.position, per = Array.from({ length: n }, (_, i) => i).find(i => i && Math.abs(Y.getY(i) - Y.getY(0)) < 1e-7), rings = n / per; let worst = 0;   // (a lathe: its profile's points, ring after ring)
  for (const L of [[0.4, 0.5, 0.77], [-0.6, 0.3, 0.74], [0.8, -0.1, 0.6]].map(v => new THREE.Vector3(...v).normalize())) for (let j = 1; j + 1 < per; j++) { let flips = 0; for (let i = 0; i + 1 < rings; i++) { const a = v3(N, i * per + j).dot(L) > 0.3, b = v3(N, (i + 1) * per + j).dot(L) > 0.3; if (a !== b) flips++; } worst = Math.max(worst, flips); }
  assert.ok(worst <= 2, `the shade's edge crosses a ring ${worst} times`); });
// layers over layers: what a closed garment covers is not drawn over it
const count = async list => { const { S } = await rigStick('adult'); wears(S, list); return S.wardrobe.group.children.length; };
test('layers over layers: a shirt under a sweater, a shirt over a skirt, a sweater tucked into a skirt, a tie under a closed jacket', async () => {
  assert.equal(await count(['shirt:office', 'sweater:navy']), await count(['sweater:navy']), "a shirt's belt, pocket or collar over the sweater"); assert.equal(await count(['shirt:office', 'tie:crimson', 'sweater:navy']), await count(['sweater:navy']), 'a tie over a closed sweater');
  const rings = async list => { const { S } = await rigStick('adult'); wears(S, list); return S.wardrobe.group.children.map(box).filter(b => b.max.x - b.min.x > 0.28 && b.max.z - b.min.z > 0.22 && b.max.y < 0.09).map(b => [b.min.y, b.max.y]); };
  assert.equal((await rings(['shirt:office', 'skirt:plum'])).length, 1, 'a belt under the skirt band'); for (const [lo] of await rings(['sweater:sky', 'skirt:plum'])) assert.ok(lo >= 0.02, "the sweater's rib hangs out below the skirt's band"); });
for (const list of [['coat:doctor', 'dress:coral'], ['shirt:office', 'skirt:plum', 'coat:navy']]) test(`a ${list.join(' + ')}: the inner cloth stays inside the coat, standing and walking`, async () => { for (const pose of ['stand', 'walk']) { let worst = -1, f0 = 0; await play(list, 'adult', pose, { to: 40, each: (f, S) => { const [c, d] = S.wardrobe.drapes; assert.ok(c.guide.gap && d.wrap, 'the coat is drawn first'); const N = c.sheet.mesh.geometry.attributes.normal; for (const p of d.ST.drawn.slice(d.cols)) { let b = 1e9, k = 0; c.ST.drawn.forEach((q, i) => { const l = q.distanceToSquared(p); if (l < b) { b = l; k = i; } }); const h = p.clone().sub(c.ST.drawn[k]).dot(v3(N, k)); if (h > worst) { worst = h; f0 = f; } } } }); assert.ok(1000 * worst <= 2, `${pose} f${f0}: ${(1000 * worst).toFixed(0)} mm outside the coat`); } });
test('a name nobody knows throws: a layer, a colour, a variant', async () => { for (const bad of [['sweeter:navy'], ['cap:pirate'], ['hat:sombrero'], ['sweater:mauvish'], ['shirt:office:nope'], ['skirt:zzz'], ['jacket:bomber'], ['badge:sheriff'], ['apron:forest:lo'], ['backpack:nope'], ['tie:nope']]) { const { S } = await rigStick('adult'); assert.throws(() => wears(S, bad), /no such|one of/, bad[0]); }
  const { S } = await rigStick('adult'); wears(S, ['hat:flat', 'belt', 'sweater:ff8800', 'skirt:plum']); });
// a hand that holds something, or that a clip puts on a target, is not moved by what is worn
test('a held prop stays in the hand, and a hand on a target stays on it, over a lap', async () => { const sit = { bob: -0.6, hip: { z: -0.4 }, legL: { foot: [-0.22, 0.022, 0.3], knee: [0, 0, 1] }, legR: { foot: [0.22, 0.022, 0.3], knee: [0, 0, 1] }, fall: 1 }, low = { swing: 25, elbow: 25 };
  const hands = async (list, Q) => { const { S } = await rigStick('adult'); if (list) wears(S, list); S.pose2(Q); return { L: S.rig.L.hand.clone(), R: S.rig.R.hand.clone() }; };
  for (const [what, Q] of [['a phone in the right hand', { ...sit, armR: low, armL: low, x_hpR_phone: 1 }], ['the right hand on a target', { ...sit, armL: low, armR: { ...low, ik: [0.2, 0.75, 0.45], ikw: 1 } }]]) { const a = await hands(null, Q), b = await hands(['dress:coral'], Q); assert.ok(a.R.distanceTo(b.R) * 60 < 0.1, `${what}: moved ${(60 * a.R.distanceTo(b.R)).toFixed(1)} cm`); assert.ok(a.L.distanceTo(b.L) * 60 > 1, 'the empty hand rests on the lap'); } });
test('lose_hat throws a wardrobe hat too; hair of its own goes in under a hat', async () => { const { S } = await rigStick('adult'), group = new THREE.Group(); putOn(S, ['job:police'], { group }); assert.equal(group.children.length, 1); S.pose({ pos: [0, 0, 0], x_hatfly: 10 }); assert.equal(S.wardrobe.hats[0].visible, false); assert.equal(group.children[0].visible, true); S.pose({ pos: [0, 0, 0] }); assert.equal(S.wardrobe.hats[0].visible, true);
  const { curls, W_M, HEAD_H } = await import('../../styles/stick-man/engine/cast.js'), T = stickOf({ name: 'curly', shirt: [0.5, 0.5, 0.5], hair: [curls()] }); T.pose2({}); wears(T, ['cap:police']); T.root.updateMatrixWorld(true); const Hi = T.parts.head.parent.matrixWorld.clone().invert(), y0 = 0.5 * HEAD_H * W_M * 0.62 - 0.02; let out = 0; T.parts.hair.traverse(o => { if (!o.isMesh) return; const M = Hi.clone().multiply(o.matrixWorld); for (const p of P3(o)) { p.applyMatrix4(M); if (p.y > y0 + 0.06 && Math.hypot(p.x / 0.3, p.y / (0.3 * HEAD_H), p.z / 0.3) > 1.0) out++; } }); assert.equal(out, 0, `${out} points of hair above the cap's band`); });
test('outfits apart: the two students, a tie of its own for each job, a white coat that is cold and not near-white', () => { const main = list => list.map(it => it.split(':')).filter(([k]) => ['cardigan', 'blazer'].includes(k)).map(([, a]) => PALETTES[a]?.main || UNIFORM[a])[0]; const a = main(W.JOBS.student), b = main(W.JOBS['student-blazer']); assert.ok(Math.abs(luma(a) - luma(b)) >= 0.15, 'two students of one value');
  const ties = Object.entries(W.JOBS).map(([j, l]) => [j, l.find(x => x.startsWith('tie:'))]).filter(x => x[1]); for (const [j, t] of ties) assert.ok(ties.filter(x => x[1] === t).length <= (t === 'tie:navy' ? 2 : 1), `${t} on ${j} and another`); const c = UNIFORM.coat; assert.ok(c[2] >= c[0], 'the white coat is warm: it reads as a trench coat (it must be cool, blue at least as strong as red)'); });
test('no preset wears a layer sized in fixed metres (costume.js belt, holster)', () => { for (const [j, list] of Object.entries(W.JOBS)) for (const it of list) assert.ok(W.takes(it), `${j}: ${it}`); });

// ------------------------------------------------------------------ the pieces Kai's director named
test('an apron wraps 150 deg of the front in one piece: the bib is as wide at the waist as the skirt sewn to it', async () => { for (const body of BODIES) for (const n of ['chef', 'florist']) {
  const { S } = await rigStick(body); wears(S, look(n)); S.pose2({}); S.face({ t: 0 }); const d = S.wardrobe.drapes[0], F = S.wardrobe.fit, th = p => Math.atan2(p.x / F.gx, p.z / F.gz); assert.ok(2 * d.guide.span * 180 / Math.PI >= 150, 'span');
  const Mi = S.parts.torso.parent.matrix.clone().invert(), top = d.ST.drawn.slice(0, d.cols).map(p => p.clone().applyMatrix4(Mi)), half = Math.max(...top.map(p => Math.abs(th(p)))); assert.ok(half * 2 * 57.3 >= 150, `${body} ${n}: wraps ${(half * 2 * 57.3).toFixed(0)} deg`);
  const bib = S.wardrobe.group.children.map(m => m.geometry.attributes.position).filter(A => { const b = new THREE.Box3().setFromBufferAttribute(A); return b.max.y > 0.18 && b.min.y < APRON_Y && b.min.y > 0.02 && b.max.x > 0.05 && b.min.x < -0.05; })[0]; assert.ok(bib, 'a bib down to the waist');
  const foot = Math.max(...Array.from({ length: bib.count }, (_, i) => v3(bib, i)).filter(p => p.y < APRON_Y).map(p => Math.abs(th(p)))); assert.ok(Math.abs(foot - APRON_SPAN) < 0.12, `${body} ${n}: the bib's foot is ${(foot * 114.6).toFixed(0)} deg wide, the skirt ${(APRON_SPAN * 114.6).toFixed(0)}`);
} });
test("a coat goes on from the shell: no step at the hip on any girth, closed at the hip, a slit at the hem", async () => { for (const body of BODIES) {
  const { S } = await rigStick(body); wears(S, look('doctor')); S.pose2({}); S.face({ t: 0 }); const d = S.wardrobe.drapes[0], F = S.wardrobe.fit, Mi = S.parts.torso.parent.matrix.clone().invert(), p = (i, j) => d.ST.drawn[i * d.cols + j].clone().applyMatrix4(Mi);
  for (let j = 0; j < d.cols; j++) { const a = p(0, j), s = at(F, Math.atan2(a.x / F.gx, a.z / F.gz), a.y, 0); assert.ok(a.distanceTo(s) < 0.006, `${body}: sewn ${(1000 * a.distanceTo(s)).toFixed(0)} mm off the shell`);
    const r = i => Math.hypot(p(i, j).x, p(i, j).z), out = Math.atan2(r(2) - r(0), a.y - p(2, j).y) * 57.3; if (Math.abs(a.z) < 0.9 * F.gz * torsoR(0.11)) assert.ok(out < 15, `${body}: steps out ${out.toFixed(0)} deg at the hip (column ${j})`); }
  assert.ok(p(1, 0).distanceTo(p(1, d.cols - 1)) < 0.06 * F.gx + 0.02 && p(0, 0).distanceTo(p(0, d.cols - 1)) < 0.03 * F.gx, `${body}: open at the hip`); const hem = p(d.rows - 1, 0).distanceTo(p(d.rows - 1, d.cols - 1)); assert.ok(hem > 0.02 && hem < 0.16 * Math.max(1, F.gx), `${body}: hem gap ${(100 * hem).toFixed(0)} cm`);
} });
test('a long-sleeved garment covers the arm line from the shoulder to the wrist, no thicker than a stick arm reads', async () => { for (const [n, list] of LOOKS) { const { S } = await rigStick('adult'); wears(S, list); S.pose2({ armL: { swing: 30, elbow: 60 } }); const short = /nurse|dress/.test(n);
  for (const arm of ['armL', 'armR']) { const sl = S.wardrobe.sleeves.filter(s => s.arm === arm); assert.ok(sl.length, `${n}: bare arms`); assert.equal(Math.min(...sl.map(s => s.rings[0])), 0); if (!short) assert.ok(Math.max(...sl.map(s => s.rings[1])) >= 13, `${n}: the sleeve stops short`);
    const A = S.parts.limbs[arm].geometry.attributes.position; for (const s of sl) { assert.ok(s.r > LIMB_R && s.r < 2 * LIMB_R, `${n}: sleeve ${s.r}`); const P = s.m.geometry.attributes.position, c = new THREE.Vector3(), q = new THREE.Vector3(); const r0 = Math.floor(s.rings[0]), f = s.rings[0] - r0, q1 = new THREE.Vector3(); for (let j = 0; j < 10; j++) { c.add(v3(P, j)); q.add(v3(A, r0 * 10 + j)); q1.add(v3(A, Math.min(15, r0 + 1) * 10 + j)); } assert.ok(c.divideScalar(10).distanceTo(q.lerp(q1, f).divideScalar(10)) < 0.001); } } } });
test('a scarf is hard stripes of its two colours: no blend between them', async () => { const { S } = await rigStick('adult'); wears(S, ['scarf:mustard']); let maps = 0; S.root.traverse(o => { for (const m of [].concat(o.material || [])) if (m?.map?.isDataTexture) { maps++; assert.equal(m.map.magFilter, THREE.NearestFilter); assert.equal(m.map.minFilter, THREE.NearestFilter); const px = m.map.image.data, set = new Set(); for (let i = 0; i < px.length; i += 4) set.add(px.slice(i, i + 3).join()); assert.ok(set.size <= 2, 'more than two colours'); } });
  assert.ok(maps >= 3, 'the neck and both ends are striped'); for (const d of S.wardrobe.drapes) assert.ok(new Set(d.sheet.mesh.geometry.attributes.color.array).size === 1, 'a tone blended along the scarf'); });
const s8 = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055), srgb = c => c.map(s8), luma = c => { const s = srgb(c); return 0.299 * s[0] + 0.587 * s[1] + 0.114 * s[2]; };
test('every look reads on a phone: at least five pieces 18 mm or more with an ink line of 5 mm (3 px at 720 wide), three of them off the garment in value', async () => { for (const [n, list] of LOOKS) { const { S } = await rigStick('adult'); wears(S, list); const P = S.wardrobe.group.children.map(m => { const b = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position).getSize(new THREE.Vector3()), c = m.material.color, sz = [b.x, b.y, b.z].sort((p, q) => q - p); return { size: sz[1], ink: Math.max(...m.children[0].geometry.attributes.inkT.array), l: m.material.map ? 0.5 : luma([c.r, c.g, c.b]) }; }), big = P.filter(p => p.size >= 0.018 && p.ink >= 0.0049); assert.ok(big.length + 2 * S.wardrobe.drapes.length >= 5, `${n}: ${big.length} readable pieces`);
  const ls = big.map(p => p.l).sort((a, b) => a - b); assert.ok(big.length + 2 * S.wardrobe.drapes.length < 3 || S.wardrobe.drapes.length || ls[ls.length - 1] - ls[0] >= 0.15, `${n}: its pieces are all one value`); } });
test('hats are rigid on the head; a cast with no wardrobe item is left as it was', async () => {
  const { S } = await rigStick('adult'), map = S.parts.torso.material.map; putOn(S, ['belt'], { group: new THREE.Group() }); assert.equal(S.wardrobe, undefined); assert.equal(S.parts.torso.material.map, map);
  for (const j of ['police', 'pilot', 'worker', 'chef', 'nurse']) { const { S: q } = await rigStick('adult'); wears(q, ['job:' + j]); assert.equal(q.wardrobe.hats.length, 1); assert.equal(q.wardrobe.hats[0].parent, q.parts.head.parent); }
  assert.throws(() => wears(S, ['job:astronaut']), /no such job/);
});
test('the sheet shows every look whole from the front and 3/4, and once up close', () => { for (const [n] of LOOKS) { const c = CELLS.filter(x => x.label === n && x.body === 'adult' && x.pose === 'stand'); assert.ok(c.some(x => x.view === 'front' && !x.close) && c.some(x => x.view === '3/4') && c.some(x => x.close), n); } });
const hue = c => { const [r, g, b] = srgb(c), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (d < 1e-6) return 0; const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; }, sat = c => { const s = srgb(c), mx = Math.max(...s); return mx ? (mx - Math.min(...s)) / mx : 0; };
test('outfit palettes: every neighbour differs in value and in hue', () => { const O = W.PALETTE_ORDER, P = O.map(n => PALETTES[n].main); P.forEach((c, i) => { const d = P[(i + 1) % P.length], dh = Math.abs(hue(c) - hue(d)), h = Math.min(dh, 360 - dh); assert.ok(Math.abs(luma(c) - luma(d)) >= 0.15 && h >= 30, `${O[i]} and ${O[(i + 1) % P.length]}`); }); assert.equal(W.outfit(10), W.outfit(0)); });
test('no garment colour is a flat near-white (light budget 0.8; a colourless one at most 0.70 luma, linear)', () => { for (const [n, c] of [...Object.entries(UNIFORM), ...Object.entries(PALETTES).flatMap(([k, p]) => [[k, p.main], [k + ' accent', p.accent]])]) { assert.ok(Math.max(...c) <= 0.8, `${n} over the light budget`); if (sat(c) < 0.2) assert.ok(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] <= 0.70, `${n} is a flat near-white`); } });
