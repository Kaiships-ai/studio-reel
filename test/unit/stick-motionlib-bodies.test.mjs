// tier: heavy
// The stick-man motion library (styles/stick-man/motion-lib) and the two rig rules it leans on: a hand on a target stays
// there or says how far it is off (rig K4), and a carried prop is a solid with mass (rig K5).
// Split in three so the legs run them side by side: this one is how each body performs its own way (the body gate, the shape check, acting); stick-motionlib.test.mjs and stick-motionlib-library.test.mjs hold the rest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import fs from 'node:fs';
import { checkClip } from '../../styles/stick-man/tools/gates/motionlib.mjs';
import { ALL, getClip, placeClip } from '../../styles/stick-man/motion-lib/index.js';
import { BODIES } from '../../styles/stick-man/motion-lib/bodies.js';
import { DOSE_E } from '../../styles/stick-man/motion-lib/base.js';

// ------------------------------------------------------------------ rig K4: a hand on its target

// ------------------------------------------------------------------ the same rules through the real rig (cast.js, headless)
import { rigClip } from '../../styles/stick-man/tools/gates/motionlib.mjs';

// ------------------------------------------------------------------ the solved-joint gate: the film's own measure

// Faults the gate passed and the batch 1 contact sheets and review showed (25/11)
import { lifeFails, lifeAgainst, shapeAgainst, shapeOf, BODY_LIFE, READ_PX, PX_PER_M, SHAPE_C, SHAPE_REL, SHAPE_CM, NEAREST, stillSpans, STILL_F, STILL_IN, STILL_CM, faceHidden, FACE_SEEN } from '../../styles/stick-man/tools/gates/bodylife.mjs';
import { clipLife, onBody, adultTwin, adultNear, bodyFails, motionFails, floorFails, BODY_KNOWN, BODY_KNOWN_DATE, bodyGate, stillFails } from '../../styles/stick-man/tools/gates/motionlib.mjs';
import { act } from '../../styles/stick-man/motion-lib/acts/act.js';
import { mocapClip, captureBase, floorClip, ownGait, bridgeKeys, poleSpans, BASES } from '../../styles/stick-man/motion-lib/base.js';
import { ownSource, retime, follow, HAND_MAX } from '../../styles/stick-man/motion-lib/ref/perform.js';
import { mocapCycle } from '../../styles/stick-man/motion-lib/ref/mocap.js';
import SAD_WALK from '../../styles/stick-man/motion-lib/ref/mixamo/sad_walk.js';
// a walk that is not in the library (a film's start and stop on it failed the review of the five adult clips), kept here as it was for
// the checks below: a captured gait on every body, and the slowest adult walk there has been
const sadWalk = act({ clip: 'Move_SadWalk_Fwd_Loop', loop: true }, body => ownGait({ body, mocap: SAD_WALK, loopIntro: true, strike: true, life: { lift: { spine: 16, neck: 20, beat: 5 } } }));
// the floor's standard poses (acts/floor.js) held, on no clip of the library's
const heldPose = name => act({ clip: `Idle_${name}_Loop`, loop: true, base: name }, body => floorClip(name, body))('adult');
const acts = fs.readdirSync(new URL('../../styles/stick-man/motion-lib/acts/', import.meta.url)).map(f => f.replace('.js', '')).filter(n => n !== 'act');
const MINE = ALL.filter(C => acts.includes(C.clip)), of = clip => MINE.filter(C => C.clip === clip);
// every clip PR 202 made (the acts, and the elder's old walk): none may sit on the baseline of older faults
const NEW = [...MINE, getClip('Move_OldWalk_Fwd_Loop', 'elder')];
const ROWS = new Map();
const rigRows = async (clip, body, C = getClip(clip, body)) => { const id = `${body} ${clip}`; if (!ROWS.has(id)) { const rows = [];
  await rigClip(C, body, { each: (f, S, w) => { const h = S.parts.head, e = h.matrixWorld.elements, up = new THREE.Vector3(e[4], e[5], e[6]).normalize();
    const P = v => { const q = h.localToWorld(new THREE.Vector3(...v)); return [q.x, -q.z, q.y]; };
    rows.push({ ...w, face: Math.atan2(e[8], e[10]) * 180 / Math.PI, roll: Math.asin(Math.max(-1, Math.min(1, -up.z))) * 180 / Math.PI, mouth: P([0, -0.10, 0.34]), eyeL: P([-0.12, 0, 0.33]), eyeR: P([0.12, 0, 0.33]) }); } }); ROWS.set(id, rows); } return ROWS.get(id); };
const once = async C => (await rigRows(C.clip, C.body, C)).slice(0, C.frames + 1);
const capOf = async C => (await rigRows(C.clip, C.body, C)).slice(C.captured[0], C.captured[1] + 1);
const d3 = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])), sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((t, x, i) => t + x * b[i], 0);
// how close two limb lines come (sampled along one)
const segs = (p, q, a, b) => { let m = 9; const d = sub(b, a); for (let i = 0; i <= 10; i++) { const x = p.map((v, k) => v + (q[k] - v) * i / 10), t = Math.max(0, Math.min(1, dot(sub(x, a), d) / (dot(d, d) || 1))); m = Math.min(m, d3(x, a.map((v, k) => v + d[k] * t))); } return m; };
const armGap = w => Math.min(segs(w.L.shoulder, w.L.elbow, w.R.shoulder, w.R.elbow), segs(w.L.elbow, w.L.hand, w.R.elbow, w.R.hand), segs(w.L.shoulder, w.L.elbow, w.R.elbow, w.R.hand), segs(w.L.elbow, w.L.hand, w.R.shoulder, w.R.elbow));
const speed = rows => Math.max(...rows.slice(1).flatMap((w, i) => ['L', 'R'].map(s => 100 * d3(w[s].hand, rows[i][s].hand))));
const offFront = rows => rows.map(w => Math.abs(((w.face - rows[0].face + 540) % 360) - 180));

test('each body performs its own way: the gate fails one capture on every body at one clock and one size', async () => {
  // the fixture: batch 1 as first made (one mocapClip recipe, every frame on every body). The check, run on cdc0a51a before any
  // clip was touched, failed all 38 of its clips that have an adult twin (time 1 on each; the list is in PR 202)
  const { default: YAWN } = await import('../../styles/stick-man/motion-lib/ref/mixamo/yawn.js'), { default: CRY } = await import('../../styles/stick-man/motion-lib/ref/mixamo/crying.js');
  const { gaitLoop } = await import('../../styles/stick-man/motion-lib/base.js');
  const same = (src, o = {}) => body => act({ clip: 'Gest_Same_Once', loop: false }, b => mocapClip({ body: b, src, ...o }))(body);
  for (const src of [YAWN, CRY]) { const C = same(src), A = C('adult');
    for (const b of Object.keys(BODY_LIFE)) { const f = lifeFails(b, await clipLife(A), await clipLife(C(b)), { on: await onBody(A, b) }); for (const r of [/time is 1 of/, /arc/, /shape/]) assert.ok(f.some(x => r.test(x)), `${b} passes ${r}: ${f}`); } }
  const G = b => ({ name: `${b} walk`, clip: 'Move_Same_Loop', needs: {}, loop: true, ...gaitLoop({ body: b, kind: 'walk', mocap: SAD_WALK, loopIntro: true, strike: true }), body: b }), A = G('adult');
  for (const b of ['thin', 'elder', 'heavy']) assert.deepEqual(lifeFails(b, await clipLife(A), await clipLife(G(b)), { on: await onBody(A, b) }).map(x => x.match(/'s (\w+)/)[1]), ['time', 'stride', 'shape']);
});
// Studio 25/11 after REVIEW-3, gate (a): a body's clip made of the ADULT's own values (bodies.js life and perform, the recipe and the
// body's own gait numbers as they are) fails, and so does the adult's performance on the body's own clock and reach (its life) alone:
// both by their shape, on every body. (REVIEW-3: Heavy and Elder SadWalk and Heavy NodYes passed the first shape mark this way.)
// SHAPE_C was set from the geometry of a resize (bodylife.mjs) before these were measured
test('gate (a): the adult\'s own values, and the adult retimed and resized, fail the shape check on every body', async () => {
  assert.equal(SHAPE_C, 0.85); assert.ok(Math.abs(SHAPE_REL - Math.sqrt(1 - 0.85 ** 2)) < 1e-12); assert.equal(SHAPE_CM, 1.4);
  for (const clip of ['Move_SadWalk_Fwd_Loop', 'Gest_NodYes_Once', 'React_Defeated_Once', 'React_Terrified_Once', 'Gest_Point_Once', 'Gest_ShakeNo_Once']) {
    const walk = clip === 'Move_SadWalk_Fwd_Loop', recipe = walk ? sadWalk : (await import(`../../styles/stick-man/motion-lib/acts/${clip}.js`)).default, A = walk ? sadWalk('adult') : getClip(clip, 'adult');
    for (const body of Object.keys(BODY_LIFE)) for (const life of [BODIES.adult.life, BODIES[body].life]) {
      const B = BODIES[body], was = [B.life, B.perform]; let C;
      try { B.life = life; B.perform = BODIES.adult.perform; C = recipe(body); } finally { [B.life, B.perform] = was; }
      const L = await clipLife(C), on = await onBody(A, body), s = shapeOf(body, on, L), f = lifeFails(body, await clipLife(A), L, { on });
      assert.ok(f.some(x => /'s shape/.test(x)), `${clip} ${body} (${life === B.life ? 'retimed' : 'adult values'}): the gate passes a copy (${s.shape.toFixed(2)}, ${s.cm.toFixed(1)} cm ${s.part})`);
      assert.ok(s.c > 0.9, `${clip} ${body}: a copy's correlation ${s.c.toFixed(3)}`);
    } }
});
test('the shape check passes another performance: an act of its own on the same body, and one drawn-out hold is not another shape', async () => {
  const A = getClip('Gest_Point_Once', 'adult'), on = await onBody(A, 'heavy');
  const s = shapeAgainst(on, await onBody(getClip('Gest_Yawn_Once', 'adult'), 'heavy')); assert.ok(s.shape >= SHAPE_REL && s.cm >= SHAPE_CM, JSON.stringify(s));
  const P = on.paths.handL.length >> 1, held = { paths: Object.fromEntries(Object.entries(on.paths).map(([n, p]) => [n, [...p.slice(0, P), ...Array(P >> 1).fill(p[P]), ...p.slice(P)]])) };
  assert.ok(shapeAgainst(on, held).shape < 0.15, JSON.stringify(shapeAgainst(on, held)));
});
// REVIEW-3: rigClip played the registered clip of that name, so altered keys could not be checked: it plays the record it is given
test('the rig plays the clip it is given', async () => {
  const C = getClip('Gest_NodYes_Once', 'adult'), bowed = { ...C, keys: C.keys.map(k => ({ ...k, neck: { ...k.neck, nod: 40 } })) };
  const low = async X => Math.max(...(await rigClip(X)).paths.map(r => r.down)); assert.ok(await low(bowed) > await low(C) + 30);
  assert.match(checkClip({ ...C, keys: C.keys.map(k => (k.f === 0 ? { ...k, armR: { ...k.armR, raise: 170, elbow: 0 } } : k)) }, 'body/adult/Adult_Gest_NodYes_Once_v01.js').fails.join(), /joint gate/);
});
test('a new clip on another body passes the body check (it measures copies, not acting), and two bodies of one clip differ in time and size', async () => {
  for (const C of NEW) assert.deepEqual(await bodyFails(C), [], C.name);
  // two bodies of one clip, in time (on the move: how fast they cover ground) and, where it is big enough to read, in the size
  // of the arc: 8 % at least, the least difference seen across a cut (bodylife.mjs)
  for (const clip of acts) { const L = []; for (const C of of(clip)) L.push([C.body, await clipLife(C)]);
    for (const [i, [a, A]] of L.entries()) for (const [b, B] of L.slice(i + 1)) {
      const t = A.moves ? (A.stride / A.frames) / (B.stride / B.frames) : A.frames / B.frames; assert.ok(Math.max(t, 1 / t) >= 1.08, `${clip} ${a} ${b}: time ${t.toFixed(3)}`);
      const lead = Object.keys(A.size).reduce((x, y) => (A.size[y] > A.size[x] ? y : x)); if (A.moves || Math.max(A.size[lead], B.size[lead]) * 0.08 * PX_PER_M < READ_PX) continue;
      const r = A.size[lead] / B.size[lead]; assert.ok(Math.max(r, 1 / r) >= 1.08, `${clip} ${a} ${b}: ${lead} arc ${r.toFixed(3)}`); } }
});
test('each body performs its own way: the gate itself runs the check (no clip passes motionlib.mjs without it)', async () => {
  // the adult's yawn handed to the heavy body as its own: what checkAll pushes for it
  const A = getClip('Gest_Yawn_Once', 'adult'), g = await rigClip(A, 'adult'), f = await motionFails({ ...A, body: 'heavy', name: 'Heavy_Gest_Yawn_Once' }, g, g);
  assert.match(f.join('; '), /heavy's time is 1 of the adult's \(>= 1.1\).*heavy's arc.*heavy's shape/);
  assert.match(fs.readFileSync(new URL('../../styles/stick-man/tools/gates/motionlib.mjs', import.meta.url), 'utf8'), /bodyGate\(r, C, await motionFails\(C, g, g0\)\)/);
  // (no new clip is on a body with an adult twin: REVIEW-3 and this check took them all out; the older ones are in BODY_KNOWN or pass)
  assert.deepEqual(NEW.filter(C => adultTwin(C)).map(C => C.name), []); assert.ok(ALL.some(C => C.body !== 'adult' && adultTwin(C)));
});
// Studio 25/11, gate (b): the child's stride limit became cadence after measuring. Old: stride >= 1.05 of the adult's for its leg;
// new: steps >= 15 % quicker, stride <= 1. Old -> new on each child gait: Move_Walk 0.71 FAIL -> cadence 1.55, stride 0.71 PASS;
// Move_Run 0.58 FAIL -> cadence 1.19, stride 0.58 PASS. Thin keeps its stride >= 1.05 (bodies.js "long light steps")
test('gate (b): a child is held to quick steps (cadence) and steps no longer than the adult\'s; thin keeps its stride', async () => {
  assert.deepEqual(BODY_LIFE.child.stride, [0, 1.0]); assert.deepEqual(BODY_LIFE.child.cadence, [1.15, Infinity]); assert.deepEqual(BODY_LIFE.thin.stride, [1.05, Infinity]);
  for (const clip of ['Move_Walk_Fwd_Loop', 'Move_Run_Fwd_Loop']) { const r = lifeAgainst('child', await clipLife(getClip(clip, 'adult')), await clipLife(getClip(clip, 'child')), { on: await onBody(getClip(clip, 'adult'), 'child') });
    assert.deepEqual(r.map(x => [x.n, x.ok]), [['cadence', true], ['stride', true], ['shape', true]], `${clip}: ${JSON.stringify(r)}`); }
  // a child that strides out like the adult, at the adult's cadence, fails both
  const A = await clipLife(getClip('Move_Walk_Fwd_Loop', 'adult')); assert.deepEqual(lifeFails('child', A, { ...A, stride: A.stride * 1.1 }).map(x => x.match(/'s (\w+)/)[1]), ['cadence', 'stride', 'shape']);
});
// Studio 25/11, gate (c): the clips on main before 25/11 that still fail the body check, named and dated; each must fail exactly
// as listed (motionlib.mjs bodyGate, run by checkAll in the first test), a fixed one must leave, and none is a clip PR 202 made
test('gate (c): the baseline lists only older clips, dated, each failing as listed', async () => {
  assert.equal(BODY_KNOWN_DATE, '25/11');
  const names = new Set(NEW.map(C => C.name)); for (const n of Object.keys(BODY_KNOWN)) { assert.ok(!names.has(n), `${n} is a new clip`); assert.ok(ALL.some(C => C.name === n), n); }
  for (const [n, [want]] of Object.entries(BODY_KNOWN)) { const C = ALL.find(c => c.name === n), r = { fails: [] }; bodyGate(r, C, await bodyFails(C)); assert.deepEqual(r.fails, [], n); assert.match(r.known, new RegExp(want.join('|'))); }
  // a listed clip that passes, or fails another way, fails
  const C = ALL.find(c => c.name === 'Thin_Move_Walk_Fwd_Loop'), r1 = { fails: [] }, r2 = { fails: [] };
  bodyGate(r1, C, []); assert.match(r1.fails[0], /fixed, delete it/);
  bodyGate(r2, C, ["body: thin's time is 1 of the adult's (<= 0.92)"]); assert.match(r2.fails.join(), /BODY_KNOWN lists stride/);
});
// a twinless clip on the move is held to its nearest adult gait; in place, to the stated rule (never still, its posture)
test('a clip with no adult twin: the old walk against the adult walk, the stooped idle never still', async () => {
  assert.deepEqual(NEAREST, { Move_OldWalk_Fwd_Loop: 'Move_Walk_Fwd_Loop' });
  const O = getClip('Move_OldWalk_Fwd_Loop', 'elder'); assert.equal(adultNear(O).name, 'Adult_Move_Walk_Fwd_Loop');
  assert.deepEqual((await bodyFails(O)).filter(x => !/near/.test(x)), []);
  const fake = { ...O, keys: O.keys, frames: Math.round(O.frames * 0.5) }; assert.match((await bodyFails(fake, await rigClip(O))).join(), /elder's time .*near: Adult_Move_Walk_Fwd_Loop/);
  assert.deepEqual(stillSpans((await rigClip(getClip('Idle_Stooped_Loop', 'elder'))).paths), []);
});
// REVIEW-2 FIX (Gest_Clap child): both hands open and close (the captured right did the work: from three-quarter front, one hand
// flapping), each travelling at least 40 % of the opening
test('a clap: the hands meet and never pass through each other, both open wide between two meetings', async () => {
  for (const [clip, body, open] of [['Gest_Clap_Loop', 'adult', 25], ['Gest_SitClap_Loop', 'adult', 20]]) {
    const C = getClip(clip, body), R = await capOf(C), axis = w => { const a = sub(w.R.shoulder, w.L.shoulder), l = Math.hypot(...a); return a.map(x => x / l); }, mid = w => w.L.shoulder.map((x, i) => (x + w.R.shoulder[i]) / 2);
    const gap = R.map(w => 100 * dot(sub(w.R.hand, w.L.hand), axis(w)));
    assert.ok(Math.min(...gap) > -2 && Math.min(...gap) < 2, `${body} ${clip}: ${Math.min(...gap).toFixed(1)} cm`);
    const meets = gap.filter((g, i) => i && i < gap.length - 1 && g < 6 && g <= gap[i - 1] && g < gap[i + 1]).length, wide = Math.max(...gap);
    assert.ok(meets >= 3, `${body} ${clip}: ${meets} meetings`); assert.ok(wide >= open, `${body} ${clip}: opens ${wide.toFixed(0)} cm`);
    const travel = s => { const v = R.map(w => 100 * dot(sub(w[s].hand, mid(w)), axis(w))); return Math.max(...v) - Math.min(...v); };
    for (const s of ['L', 'R']) assert.ok(travel(s) >= 0.4 * wide, `${body} ${clip}: the ${s} hand travels ${travel(s).toFixed(0)} of ${wide.toFixed(0)} cm`);
  }
});
test('seated claps are at the chest, not the knees', async () => {
  for (const C of of('Gest_SitClap_Loop')) { const R = (await once(C)).slice(C.captured[0], C.captured[1]); for (const w of R) assert.ok(Math.min(w.L.hand[2], w.R.hand[2]) > w.L.knee[2] + 0.12, `${C.name}: hand ${w.L.hand[2]} knee ${w.L.knee[2]}`); }
});
// (played twice, so the frame after the capture's last is the next lap's first: played once it is the blend back to the standard
// pose, whose first frame the engine plays its own way, which this test is not about)
test('a loop in place repeats without skipping a frame: the hands move on at the seam as they did before it', async () => {
  for (const C of MINE.filter(C => C.loop && !C.advance)) { const r = placeClip({ f: 0, clip: C.clip, body: C.body, times: 2 }, { pos: [0, 0], yaw: 90 }), R = [];
    await rigClip({ ...C, keys: r.keys, frames: r.keys.at(-1).f }, C.body, { each: (f, S, w) => R.push(w) });
    const [, b] = C.captured, v = f => Math.max(...['L', 'R'].map(s => 100 * d3(R[f][s].hand, R[f - 1][s].hand)));
    assert.ok(v(b + 1) < 1.35 * Math.max(v(b), v(b + 2)) + 0.6, `${C.name}: ${v(b + 1).toFixed(1)} cm after ${v(b).toFixed(1)}`); }
});
// (the poses a film can key by hand, acts/floor.js; no clip of the library is on them. The kneel clip was seen with its shins in the
// floor and passed this: it reads the ankles and toes being too high, not a limb too low)
test('the KNEEL and FLOOR poses have their feet on the floor', async () => {
  for (const name of ['KNEEL', 'FLOOR']) { const C = heldPose(name); assert.deepEqual(floorFails(C, await rigClip(C)), [], name); }
  assert.match(floorFails({ base: 'KNEEL' }, { paths: [{ feet: [[0.116, 0.105], [0.016, 0.013]] }] })[0], /11\.6 cm above the floor/);
});
test('the KNEEL pose stands on its knees: hips over them, the shins back along the floor', async () => {
  const R = []; await rigClip(heldPose('KNEEL'), 'adult', { each: (f, S, w) => R.push(w) });
  for (const w of R.slice(30, 60)) for (const s of ['L', 'R']) {
    assert.ok(w[s].kneeFlex > 80, `knee ${w[s].kneeFlex}`);
    assert.ok(Math.abs(w[s].knee[0] - w[s].hip[0]) < 0.12 && w[s].knee[2] < 0.1, `knee at ${w[s].knee}`);
  }
});
test('an elder stays stooped through a standing clip (it stood up to 3 deg for a nod)', async () => {
  for (const clip of ['Idle_Stooped_Loop', 'Act_Give_Once']) {
    const lean = (await rigRows(clip, 'elder')).map(w => w.torsoLean); assert.ok(Math.min(...lean) > 12, `${clip}: ${Math.min(...lean)} deg`);
  }
});
test('an arm keeps 3 cm off the other one (thin shoulders brought the arms of five clips together)', async () => {
  for (const C of MINE.filter(C => !/Clap/.test(C.clip))) { const n = (await once(C)).filter(w => 100 * armGap(w) < 3).length; assert.equal(n, 0, `${C.name}: ${n} frames`); }
});
test('a seated body keeps its hips on the seat', async () => {
  for (const C of MINE.filter(C => C.base === 'SIT')) { const z = (await once(C)).map(w => 100 * w.skel.pelvis[2]); assert.ok(Math.max(...z) - Math.min(...z) < 1, `${C.name}: ${(Math.max(...z) - Math.min(...z)).toFixed(1)} cm`); }
});
// Limits re-set from principle (Studio 25/11, gate (d)), written before the clips were measured against them:
// HAND_CM (was 12, "from seen values"): the library's own cap on a hand, perform.js HAND_MAX (8 cm a frame, 2.4 m/s, a quick
// gesture), as the 'kaiships' dose plays it (DOSE_E: every angle 1.3 times as far from the act's first key): 10.4 cm a frame
const HAND_CM = 100 * HAND_MAX * DOSE_E;
test('no hand snaps', async () => {
  assert.ok(Math.abs(HAND_CM - 10.4) < 1e-9);
  for (const C of NEW) { const v = speed(await once(C)); assert.ok(v <= HAND_CM, `${C.name}: ${v.toFixed(1)} cm/f`); }
});
// the clap caps (were hand 0.14, limb 22, raised for the claps): the library's own, HAND_MAX and LIMB_MAX: a clap is no faster than any
// other quick gesture (a clapping hand meets the other at 1.5-2 m/s, under the cap's 2.4)
test('the claps keep the library\'s speed caps', () => {
  for (const f of ['Gest_Clap_Loop', 'Gest_SitClap_Loop']) assert.doesNotMatch(fs.readFileSync(new URL(`../../styles/stick-man/motion-lib/acts/${f}.js`, import.meta.url), 'utf8'), /hand: 0\.1|limb: 2/);
});
// ONCE (Terrified was <= 5.3 s, its own 5.23): the adult's Terrified is its act (the capture's span) plus the library's way in (14
// frames) and the rise out of the crouch, which may take no more than 60 frames (2 s: twice a brisk sit-to-stand; the capture never
// stands up, so the rise is the clip's own). RISE: the head never comes up faster than 2.5 cm a frame (0.75 m/s, a brisk
// sit-to-stand's), whatever the body's size (the legs push a light body up as fast).
// (Set after the first measure, unlike the others: the first rise limit scaled with the root of the body's size and assumed an
// easing whose peak is 1.5 times its mean; the library's 'slow' ease peaks at 2.3, and no child rise fitted both that and the
// child's quick clock. ONCE in seconds is longer than before, 6.2 s against 5.3: the rise was 8 frames, now it is acted)
const ONCE_IN = 14, ONCE_RISE = 60, RISE_CM = 2.5;
// the gate's face check (bodylife.mjs FACE_SEEN) reads the head's turn and its look down. REVIEW-3: it read the turn only, and left
// out SadWalk (70 deg down), Cry and Sad
test('a clip a film cuts to shows its face: turned away or bowed is the exception, the last frame is front, and a once is short', async () => {
  for (const C of MINE.filter(C => FACE_SEEN[C.clip])) { const g = await rigClip(C); assert.deepEqual(faceHidden(C.clip, g.paths), [], C.name); }
  for (const clip of ['React_Defeated_Once', 'React_Terrified_Once']) for (const C of of(clip)) { const off = offFront(await once(C)); assert.ok(off[off.length - 1] < 5, `${C.name} ends ${off[off.length - 1].toFixed(0)} deg off`); }
  assert.ok(getClip('Gest_SitTalk_Loop', 'adult').frames <= 8 * 30);
  const T = getClip('React_Terrified_Once', 'adult'); assert.ok(T.frames <= T.captured[1] - T.captured[0] + ONCE_IN + ONCE_RISE, `Terrified: ${T.frames} f for a ${T.captured[1] - T.captured[0]} f act`);
});
test('the face check reads the look down as well as the turn', async () => {
  for (const n of ['Move_SadWalk_Fwd_Loop', 'React_Cry_Loop', 'Idle_Sad_Loop']) assert.ok(FACE_SEEN[n], n);
  // a bowed head fails, a turned one too, and SadWalk at its old 70 deg
  const W = sadWalk('adult'), bow = o => ({ ...W, keys: W.keys.map(k => ({ ...k, neck: { ...k.neck, ...o(k) } })) });
  assert.match(faceHidden(W.clip, (await rigClip(bow(k => ({ nod: k.neck.nod + 45 })))).paths).join(), /hidden .* looks \d+ deg down \(max 35/);
  assert.match(faceHidden('Idle_Sad_Loop', [0, 1, 2].map(() => ({ yaw: 0, down: 70 }))).join(), /hidden .* 100 %/);
  assert.match(faceHidden('React_Cry_Loop', [0, 60, 60].map(yaw => ({ yaw, down: 0 }))).join(), /turned over 40/);
});
// REVIEW-2 FIX (React_Terrified child: folded into a ball 2 s, sprang up in 8 frames, head 6 cm a frame, the fear gone)
test('a frightened body rises out of its crouch, never springs up', async () => {
  for (const C of of('React_Terrified_Once')) { const z = (await once(C)).map(w => w.skel.head[2]), v = Math.max(...z.slice(1).map((x, i) => 100 * (x - z[i])));
    assert.ok(v <= RISE_CM, `${C.name}: the head rises ${v.toFixed(2)} cm/f`); }
});
// REVIEW-3 (Surprise: a 0.7 s bow first, then a near-still 2 s hold): the hands are up (nine tenths of their way) within the first half
// second, nothing bows before they are (the trunk within 3 deg of upright, forward), and they hold for a beat: 0.4 to 1.2 s
test('a surprise is an accent: hands up and body back within half a second, no bow first, a short beat held', async () => {
  for (const C of of('React_Surprise_Once')) { const R = await once(C), z = R.map(w => (w.L.hand[2] + w.R.hand[2]) / 2), top = Math.max(...z), up = z.findIndex(x => x > z[0] + 0.9 * (top - z[0]));
    assert.ok(top - z[0] > 0.32, `${C.name}: the hands rise ${(100 * (top - z[0])).toFixed(0)} cm`); assert.ok(up <= 15, `${C.name}: up at ${up}`);
    const lean = R.slice(0, up + 1).map(w => w.torsoLean); assert.ok(Math.max(...lean) < 3, `${C.name}: bows ${Math.max(...lean).toFixed(0)} deg first`); assert.ok(Math.min(...R.map(w => w.torsoLean)) < -8, `${C.name}: never goes back`);
    const held = z.filter(x => x > top - 0.06).length; assert.ok(held >= 12 && held <= 36, `${C.name}: held ${held} f`); }
});
// REVIEW-3 (Type: an arm held straight out for 2 s, no key struck): on a figure with no fingers the hand itself goes down and up, 3 cm
// or more (13 px on a full-height figure), two strikes a second or more over the loop, from both hands, the elbows bent
test('typing: both hands strike down and up, no arm held straight out', async () => {
  for (const C of of('Act_Type_Loop')) { const R = await capOf(C), hit = [];
    for (const s of ['L', 'R']) { const z = R.map(w => 100 * w[s].hand[2]); let n = 0;
      for (let i = 1; i < z.length - 1; i++) if (z[i] < z[i - 1] && z[i] <= z[i + 1] && Math.min(Math.max(...z.slice(Math.max(0, i - 6), i)), Math.max(...z.slice(i, i + 7))) - z[i] >= 3) n++;
      hit.push(n); const el = Math.min(...R.map(w => w[s].elbowFlex)); assert.ok(el > 45, `${C.name} ${s}: elbow ${el.toFixed(0)} deg`); }
    assert.ok(Math.min(...hit) >= 8 && (hit[0] + hit[1]) / R.length * 30 >= 2, `${C.name}: ${hit} strikes in ${R.length} f`); }
});
test('a phone at the ear stays against the head all through the call (it hung 7 cm off it)', async () => {
  for (const C of of('Gest_PhoneTalk_Loop')) { const [a, b] = C.captured; let worst = 0;
    // the phone's corners in the head's own frame, against the head (0.30 x 0.282 x 0.30 m)
    await rigClip(C, C.body, { each: (f, S, w) => { if (f < a || f > b) return; const h = S.parts.head;
      worst = Math.max(worst, 100 * 0.3 * (Math.min(...w.R.heldPts.map(p => { const v = h.worldToLocal(new THREE.Vector3(p[0], p[2], -p[1])); return Math.hypot(v.x / 0.3, v.y / 0.282, v.z / 0.3); })) - 1)); } });
    assert.ok(worst < 4, `${C.name}: ${worst.toFixed(1)} cm off the head`); }
});
test('a retime keeps the capture\'s ends and its limbs\' lengths, slows a hand to its cap, and a body at 1 changes nothing', async () => {
  const { default: YAWN } = await import('../../styles/stick-man/motion-lib/ref/mixamo/yawn.js'), len = (f, a, b) => d3(f[a], f[b]);
  const N = ownSource(YAWN, BODIES.adult.life, { cap: false }); assert.equal(N.frames.length, YAWN.frames.length); assert.ok(d3(N.frames[100].LeftHand, YAWN.frames[100].LeftHand) < 1e-9);
  const E = ownSource(YAWN, BODIES.elder.life), n = E.frames.length; assert.ok(n > 1.2 * YAWN.frames.length);
  assert.ok(d3(E.frames[n - 1].Hips, YAWN.frames.at(-1).Hips) < 1e-6);
  for (const f of E.frames) assert.ok(Math.abs(len(f, 'LeftArm', 'LeftForeArm') / len(YAWN.frames[0], 'LeftArm', 'LeftForeArm') - 1) < 0.03);
  const v = F => Math.max(...F.slice(1).map((f, i) => d3(f.RightHand, F[i].RightHand))); assert.ok(v(YAWN.frames) > 0.07 && v(retime(YAWN, { hand: 0.05 }).frames) <= 0.055);
});
test('a standard pose taken from a capture belongs to that capture; bridgeKeys takes frames between two keys', () => {
  const src = {}; assert.throws(() => captureBase('KNEEL', src), /taken from another capture/);
  const K = [0, 4, 8, 12].map(f => ({ f, armR: { raise: 80, swing: f * 10, elbow: 0, roll: f } })), B = bridgeKeys(K, [['armR', 1, 11]]);
  assert.equal(B[0].armR.swing, 0); assert.equal(B[3].armR.swing, 120); assert.ok(B[1].armR.swing > 0 && B[1].armR.swing < B[2].armR.swing);
  assert.deepEqual(poleSpans([0, 1, 2].map(f => ({ f, armL: { raise: 0, swing: 0, roll: 0 }, armR: { raise: 88, swing: f === 2 ? 200 : 0, roll: 0 } }))), [['armR', -4, 7]]);
});
// REVIEW-2 FIX (holds froze: Idle_Kneel 176 frames, Idle_Sad 315, Idle_SitFloor 209-293, Gest_SitTalk elder "nearly frozen"): no
// clip a body performs stops dead (bodylife.mjs STILL_F, STILL_IN, STILL_CM; the gate's stillFails), and the talking hand of a
// seated talk keeps talking
test('a hold never freezes: every new clip moves within each 2 s, the talking hand too', async () => {
  for (const C of NEW) { assert.ok(C.perform, C.name); assert.deepEqual(stillSpans((await once(C)).map(w => ({ head: w.skel.head, handL: w.L.hand, handR: w.R.hand, pelvis: w.skel.pelvis }))), [], C.name); }
  for (const C of of('Gest_SitTalk_Loop')) { const R = await capOf(C), v = R.slice(STILL_IN).map((w, i) => 100 * d3(w.R.hand, R[i].R.hand)), lazy = [];
    for (let a = 0; a + STILL_F - STILL_IN <= v.length; a++) if (Math.max(...v.slice(a, a + STILL_F - STILL_IN)) < STILL_CM) lazy.push(a);
    assert.deepEqual(lazy.slice(0, 3), [], C.name); }
});
// (STILL_CM: 2.0, then 2.8 after measuring, then 2.0 again, after measuring too. At 2.0 the kneel REVIEW-3 saw still for 62 frames passes:
// it moves 2.48 cm in half a second at its stillest. That is this check's blind spot, asserted so it is not forgotten)
test('the still check: a frozen figure fails, one under 2 cm in half a second fails, and it does not see the kneel REVIEW-3 saw still', async () => {
  assert.deepEqual([STILL_F, STILL_IN, STILL_CM], [60, 15, 2]);
  const at = cm => ({ paths: Array.from({ length: 120 }, (_, f) => ({ head: [0, 0, 1], handL: [cm / 100 * (Math.floor(f / 15) % 2), 0, 1], handR: [0, 0, 1], pelvis: [0, 0, 0.6] })) });
  for (const cm of [0, 1.9]) assert.match(stillFails({ perform: true }, at(cm))[0], /^still: nothing moves 2 cm/, `${cm} cm`);
  assert.deepEqual(stillFails({ perform: true }, at(2.1)), []);
  const K = heldPose('KNEEL'); assert.deepEqual(stillFails(K, await rigClip(K)), []);
});
// REVIEW-2 FIX (Gest_NodYes elder: the head tilted to one side f21-133, read as a tilt): a yes keeps its head within 10 deg of
// upright to the side (a head rolled further reads as a tilt, a question, not a nod)
test('a yes is a nod, not a tilt', async () => {
  for (const C of of('Gest_NodYes_Once')) { const r = Math.max(...(await capOf(C)).map(w => Math.abs(w.roll))); assert.ok(r <= 10, `${C.name}: the head rolls ${r.toFixed(0)} deg`); }
});
// REVIEW-2 FIX (Gest_Yawn: the elder's hand never reached the face, 53 cm off the head's centre; the heavy's 49; per-body tables and
// no check): the yawning hand covers the mouth (its centre within 5 cm of where it covers it, mocap_reach.mjs 'mouth', the fist's
// own radius) for at least half a second, on every body
test('a yawn: the hand comes to the mouth on every body', async () => {
  for (const C of of('Gest_Yawn_Once')) { const n = (await capOf(C)).filter(w => 100 * d3(w.L.hand, w.mouth) < 5).length; assert.ok(n >= 15, `${C.name}: ${n} frames at the mouth`); }
});
// REVIEW-2 FIX (React_Cry: the hands went to the chin, read worried or thinking): the hands press on the eyes, each within 6 cm of
// where it covers its eye (mocap_reach.mjs 'eye') for at least 30 % of the loop, and while a hand is at the face it is at the
// eye, not the chin
test('a cry: the hands go to the eyes', async () => {
  for (const C of of('React_Cry_Loop')) { const R = await capOf(C);
    for (const s of ['L', 'R']) { const at = R.filter(w => 100 * d3(w[s].hand, w['eye' + s]) < 6).length / R.length; assert.ok(at >= 0.3, `${C.name} ${s}: ${(100 * at).toFixed(0)} % at the eye`);
      for (const w of R) if (100 * d3(w[s].hand, w.mouth) < 6) assert.ok(d3(w[s].hand, w['eye' + s]) < d3(w[s].hand, w.mouth), `${C.name} ${s}: a hand at the chin`); } }
});
// REVIEW-2 FIX (Move_OldWalk elder: the hips pumped 9 cm a step, the knees 28-70 deg, a crouched creep, not frail): over its cycles
// the old walk's hips rise and fall less than the adult's sad walk's (the slowest adult gait in the library), and no knee bends past
// 50 deg (the elder's own made walk, swing included)
test('an old walk is frail, not a crouched creep', async () => {
  const hips = async C => { const R = await capOf(C), z = R.map(w => w.skel.pelvis[2]); return [100 * (Math.max(...z) - Math.min(...z)), Math.max(...R.flatMap(w => [w.L.kneeFlex, w.R.kneeFlex]))]; };
  const [h, k] = await hips(getClip('Move_OldWalk_Fwd_Loop', 'elder')), [ha] = await hips(sadWalk('adult'));
  assert.ok(h < ha, `old walk hips ${h.toFixed(1)} cm, adult sad walk ${ha.toFixed(1)}`); assert.ok(k <= 50, `old walk knee ${k.toFixed(0)} deg`);
});
// the shape layer: a spring that follows, a loop that closes on itself, a body that leans in to a hand at its face
test('perform: a part follows as a spring (lag, overshoot on stop), a loop closes, the adult is not reshaped', () => {
  const x = [...Array(30).fill(0), ...Array(60).fill(1)], y = follow(x, [1.5, 0.45]); assert.ok(y[31] < 0.2 && Math.max(...y) > 1.1 && Math.abs(y.at(-1) - 1) < 0.02);
  const c = follow(Array.from({ length: 61 }, (_, i) => Math.sin(i / 60 * 2 * Math.PI)), [2, 0.5], true); assert.ok(Math.abs(c[0] - c[60]) < 1e-12 && Math.abs(c[1] - c[0]) < 0.2);
  assert.deepEqual(Object.keys(BODIES.adult.perform), ['weight']);
  for (const b of ['heavy', 'thin', 'child', 'elder']) for (const k of ['trunk', 'arms', 'head']) assert.equal(BODIES[b].perform[k].length, 2, `${b} ${k}`);
});
// REVIEW-2 code findings: KNEEL and FLOOR exist as soon as the library loads, before any clip (they existed only after a clip
// that used them was imported; index.js now imports acts/floor.js first); mocap.js's second pass (a walk whose capture does not
// open on a left strike) keeps `closed` and `strike`
test('KNEEL and FLOOR are standard poses from the start; mocapCycle\'s second pass keeps its options', async () => {
  assert.equal(typeof BASES.KNEEL, 'function'); assert.equal(typeof BASES.FLOOR, 'function');
  const idx = fs.readFileSync(new URL('../../styles/stick-man/motion-lib/index.js', import.meta.url), 'utf8');
  assert.ok(idx.indexOf("from './acts/floor.js'") < idx.indexOf("from './body/"), 'index.js registers the floor poses before it imports a clip');
  const SW = SAD_WALK, a = mocapCycle(SW, { legM: 0.8, strike: true }), b = mocapCycle(SW, { legM: 0.8, strike: true, closed: true });
  assert.ok(d3(SW.frames[0].Hips, SW.frames.at(-1).Hips) < 1e-3); assert.equal(b.cycle, a.cycle + 1);
});
// Studio 25/11: what is left of batch 1, the list itself (READY-V4.md): no new clip is thin's, heavy's or a child's own, and a clip that
// did not pass in motion, or fails the gate, is gone, not listed as known
test('batch 1 is 14 adult clips and the elder\'s old walk and stooped idle; nothing new on thin, heavy or child', () => {
  const by = Object.groupBy(NEW, C => C.body), names = b => (by[b] || []).map(C => C.clip).sort();
  assert.deepEqual(names('adult'), ['Act_Type_Loop', 'Gest_Clap_Loop', 'Gest_NodYes_Once', 'Gest_PhoneTalk_Loop', 'Gest_Point_Once', 'Gest_ShakeNo_Once', 'Gest_SitClap_Loop', 'Gest_SitTalk_Loop', 'Gest_Yawn_Once', 'React_Cry_Loop', 'React_Defeated_Once', 'React_SitDisbelief_Once', 'React_Surprise_Once', 'React_Terrified_Once']);
  assert.deepEqual(names('elder'), ['Idle_Stooped_Loop', 'Move_OldWalk_Fwd_Loop']); assert.deepEqual(Object.keys(by).sort(), ['adult', 'elder']);
  assert.ok(!ALL.some(C => /Idle_Kneel|Idle_Sad|Idle_SitFloor|Move_RunTired|Move_SadWalk/.test(C.clip)));
});
// Studio 25/11 after REVIEW-3: a body clip that did not pass in motion is gone, and nothing stands in for it
test('a (clip, body) with no own clip throws: the adult clip is never a hidden stand-in', () => {
  for (const [clip, body] of [['Act_Type_Loop', 'thin'], ['Gest_NodYes_Once', 'elder'], ['React_Terrified_Once', 'heavy'], ['Gest_Clap_Loop', 'child'], ['React_Defeated_Once', 'thin']]) assert.throws(() => getClip(clip, body), new RegExp(`has no ${body} version`));
  for (const C of NEW) assert.ok(C.body && getClip(C.clip, C.body) === C, C.name);
});
// REVIEW-3: the reach tool's way round the head had changed what the older tables bake to
test('mocap_reach bakes an older table (near in metres) as it did', async () => {
  const { spawnSync } = await import('node:child_process'), os = await import('node:os'), path = await import('node:path');
  const root = new URL('../../', import.meta.url), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'reach-')), 'phone_ear.js');
  const r = spawnSync(process.execPath, ['styles/stick-man/tools/run/mocap_reach.mjs', 'Act_Phone_Once', 'R', 'ear', '0.42', '10', out], { cwd: root, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const rows = t => JSON.parse(t.match(/rows: (\[.*\])/)[1]), a = rows(fs.readFileSync(out, 'utf8')), b = rows(fs.readFileSync(new URL('styles/stick-man/motion-lib/ref/reach/phone_ear.js', root), 'utf8'));
  assert.equal(a.length, b.length); a.forEach((row, i) => row.forEach((v, j) => assert.ok(Math.abs(v - b[i][j]) < 1e-3, `row ${i} ${j}: ${v} ${b[i][j]}`)));
});
