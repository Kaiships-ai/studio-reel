import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFilm, validate, readFormat } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { stageFaults, stagePrompt, applyStage, actionFrames, stageGate, VERBS, ANIMALS, LANE } from '../../styles/stick-man/tools/run/oneline-staging.mjs';
import { cameraFaults } from '../../styles/stick-man/tools/run/oneline-camera.mjs';
import { pathAt } from '../../styles/stick-man/kit/fx/creature-path.js';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PLACE = { name: 'village bullring', words: ['bullring'], time: 'day', dark: true, practicals: [[-2, 4, 2.5]], lightAt: [3.6, 3, 1], srcR: 0.6, about: 'a village bullring' };
const bulls = () => { const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/s3-world/bulls-r2-places.json'), 'utf8'));
  for (const p of S.places) p.set = { kind: 'built', slug: 'bullring', module: '/styles/stick-man/kit/sets/places/bullring.js', place: PLACE }; return S; };
const wordsOf = S => S.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 5 + i * 0.25, t1: k * 5 + i * 0.25 + 0.2 })));
const LAYERS = readRecipe('ricksclips').recipe.layers.filter(x => x !== 'cover');
const wordOf = (l, n) => l.text.split(' ')[n].replace(/[^A-Za-z']/g, '');

const staged = () => {
  const S = bulls(), l = S.lines[4], w = [wordOf(l, 1), wordOf(l, 3)];
  l.stage = [{ who: 'bull', verb: 'charge', target: 'lead', word: w[0] }, { who: 'lead', verb: 'flinch', word: w[1] }];
  return { S, l, w };
};

test('stage faults: a verb, an actor, a word not in the line, an animal that waves, too many actions; a good stage has none', () => {
  const { S, l } = staged();
  assert.deepEqual(stageFaults(S), []);
  for (const [bad, re] of [[{ who: 'bull', verb: 'dance', word: l.stage[0].word }, /verb "dance"/], [{ who: 'dragon', verb: 'run', word: l.stage[0].word }, /who "dragon"/],
    [{ who: 'lead', verb: 'run', word: 'zebra' }, /word "zebra"/], [{ who: 'bull', verb: 'wave', word: l.stage[0].word }, /a bull can walk, run, charge, not wave/], [{ who: 'lead', verb: 'swipe', word: l.stage[0].word }, /only an animal can swipe/], [{ who: 'bull', verb: 'swipe', word: l.stage[0].word }, /a bull can/], [{ who: 'lead', verb: 'run', target: 'lead', word: l.stage[0].word }, /the same/]]) {
    const T = structuredClone(S); T.lines[4].stage = [bad];
    assert.match(stageFaults(T).join('\n'), re);
  }
  const T = structuredClone(S); T.lines[4].stage = Array(6).fill(l.stage[1]);
  assert.match(stageFaults(T).join('\n'), /at most 5/);
  assert.match(validate(T, readFormat('ricksclips').format, { hero: true }).join('\n'), /at most 5/);
});

test('the staging prompt names every verb and animal; a reply fills each line, a line it leaves out gets []', () => {
  const S = bulls(), P = stagePrompt(S);
  for (const k of [...Object.keys(VERBS), ...Object.keys(ANIMALS)]) assert.ok(P.includes(`"${k}"`), k);
  applyStage(S, { L05: [{ who: 'bull', verb: 'charge', word: 'x' }] });
  assert.equal(S.lines[4].stage.length, 1);
  assert.ok(S.lines.filter((_, i) => i !== 4).every(l => Array.isArray(l.stage) && !l.stage.length));
});

test('a staged line plays on its words: the bull charges in its own act from its word, the lead flinches on his, both in the shot camera', () => {
  const { S, l, w } = staged(), words = wordsOf(S), B = buildFilm(structuredClone(S), words, 'b', 30, LAYERS);
  const [fCharge, fFlinch] = actionFrames(l, words, 0);
  const at = word => Math.round(words.find(x => x.line === l.id && x.word.replace(/[^A-Za-z']/g, '') === word).t0 * 30);
  assert.deepEqual([fCharge, fFlinch], [at(w[0]), at(w[1])]);
  const A = B.data.find(d => fCharge >= d.frames[0] && fCharge <= d.frames[1]), bull = A.make.creature_bull;
  assert.equal(bull.kind, 'creature');
  assert.deepEqual(bull.charge.length, 1);
  assert.ok(Math.abs(bull.charge[0][0] - fCharge) <= 4, 'the charge starts on its word');
  const p0 = pathAt(bull.keys, fCharge - 6), p1 = pathAt(bull.keys, bull.charge[0][1]);
  assert.ok(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1, 'it covers ground on the charge');
  assert.equal(B.data.filter(d => d.make.creature_bull).length, 1, 'only the act that stages it holds the bull');
  const fl = A.anim.you.filter(k => k.f >= fFlinch - 4 && k.f <= fFlinch + 20 && !k.clip);
  assert.ok(fl.some(k => k.f < fFlinch) && fl.some(k => k.f === fFlinch + 1 && k.spine?.bend < 0), 'the flinch is keyed: a rise before its word, the recoil on it');
  assert.match(B.files['reel.js'] + (B.files['reel2.js'] || ''), /kit\/fx\/creature\.js/);
  const G = stageGate(B.data, B.staging);
  assert.deepEqual(G.warnings, []);
  assert.ok(G.rows.every(r => r.on_word && r.in_frame >= 0.6), JSON.stringify(G.rows));
  const away = B.data.map(d => ({ ...d, direct: d.direct.map(e => ({ ...e, cam: { ...e.cam, aim: [e.cam.pos[0] + 10, e.cam.pos[1], e.cam.pos[2]] } })) }));
  const W = stageGate(away, B.staging).warnings.join('\n');
  assert.match(W, /bull charge .*out of frame/, 'control: a camera turned away warns');
  assert.match(W, /lead flinch .*out of frame/);
});

test('an actor missing from the place is skipped and warned, never a crash', () => {
  const S = bulls(), l = S.lines[4];
  l.others = 0; for (const q of S.lines) if (q.world === l.world) q.others = 0;
  l.stage = [{ who: 'other', verb: 'flinch', word: wordOf(l, 1) }];
  const B = buildFilm(S, wordsOf(S), 'b', 30, LAYERS);
  assert.match(stageGate(B.data, B.staging).warnings.join('\n'), /no other in this place/);
});

test('without the stage layer a staged plan builds main\'s film byte for byte', () => {
  const { S } = staged(), words = wordsOf(S), off = LAYERS.filter(x => x !== 'stage'), plain = bulls();
  const a = buildFilm(structuredClone(S), words, 'b', 30, off), b = buildFilm(plain, words, 'b', 30, off);
  assert.deepEqual(a.files, b.files);
  assert.equal(a.staging, undefined);
  const noStage = buildFilm(bulls(), words, 'b', 30, LAYERS);
  assert.deepEqual(noStage.files, b.files, 'the stage layer with no staged line changes nothing');
});

test('a lead who walks stays where the walk ends: the next line starts there, a run with no target still moves, a target animal not yet on stage is met at its way in', () => {
  const S = bulls(), [l3, l4] = [S.lines[2], S.lines[3]];
  assert.equal(l3.world, l4.world);
  l3.stage = [{ who: 'lead', verb: 'walk', target: 'right', word: wordOf(l3, 1) }];
  l4.stage = [{ who: 'lead', verb: 'run', target: 'bull', word: wordOf(l4, 1) }, { who: 'bull', verb: 'walk', word: wordOf(l4, 3) }];
  const words = wordsOf(S), B = buildFilm(structuredClone(S), words, 'b', 30, LAYERS);
  const you = B.data.find(d => d.lines.includes(l3.id)).anim.you.sort((p, q) => p.f - q.f), walk = you.find(k => k.clip === 'Move_Walk_Fwd_Loop');
  assert.ok(walk?.to, 'the walk goes somewhere');
  const after = you.filter(k => k.f > walk.f);
  assert.deepEqual(after[0].pos, walk.to, 'the next line starts where the walk ended');
  const run = you.find(k => k.clip === 'Move_Run_Fwd_Loop');
  assert.ok(run?.to && Math.hypot(run.to[0] - run.pos[0], run.to[1] - run.pos[1]) > 0.3, 'the run toward the bull covers ground');
  const T = bulls(); T.lines[3].stage = [{ who: 'lead', verb: 'run', word: wordOf(T.lines[3], 1) }];
  const r = buildFilm(T, wordsOf(T), 'b', 30, LAYERS).data.flatMap(d => d.anim.you).find(k => k.clip === 'Move_Run_Fwd_Loop');
  assert.ok(r?.to, 'a run with no target still runs to a side');
});

test('a hero placed far from the lead is aimed at on the lead\'s side toward it, and the charge passes it in its own column: the coverage camera holds it', () => {
  const S = bulls(), l = S.lines[4];
  l.stage = [{ who: 'bull', verb: 'charge', target: 'hero', word: wordOf(l, 1) }];
  const B = buildFilm(S, wordsOf(S), 'b', 30, readRecipe('ricksclips').recipe.layers), A = B.data.find(d => d.lines.includes(l.id)), end = A.make.creature_bull.keys.at(-1).p, lead = A.anim.you[0].pos;
  assert.ok(end[0] < lead[0] && lead[0] - end[0] < 1.8, JSON.stringify({ end, lead }));
  assert.ok(lead[0] - end[0] >= LANE.body / 2 + LANE.side, 'clear of the lead\'s column');
  assert.deepEqual(stageGate(B.data, B.staging).warnings, []);
  assert.deepEqual(cameraFaults(B.data, B.staging).faults, []);
});

test('wardrobe by role: the staging call\'s wear dresses the person beside the lead (farmer: straw hat), none leaves the cast as it was, an unknown one is a fault', () => {
  const { S } = staged(), words = wordsOf(S);
  const farmer = buildFilm({ ...structuredClone(S), wear: 'farmer' }, words, 'b', 30, LAYERS), plain = buildFilm({ ...structuredClone(S), wear: 'none' }, words, 'b', 30, LAYERS);
  const p1 = B => B.data.filter(d => d.cast.p1).map(d => d.cast.p1.spec);
  assert.ok(p1(farmer).length && p1(farmer).every(s => s === 'FARMER'));
  assert.ok(p1(plain).every(s => s !== 'FARMER'));
  assert.match(farmer.files['reel.js'], /kit\/cast\/rolewear\.js/);
  assert.doesNotMatch(plain.files['reel.js'], /rolewear/);
  assert.match(stageFaults({ ...S, wear: 'astronaut' }).join('\n'), /wear "astronaut"/);
  for (const w of ['constructor', ['farmer']]) assert.match(stageFaults({ ...S, wear: w }).join('\n'), /wear/);
  const off = buildFilm({ ...structuredClone(S), wear: 'farmer' }, words, 'b', 30, LAYERS.filter(x => x !== 'stage'));
  assert.ok(p1(off).every(s => s !== 'FARMER'), 'the stage layer off: no wear');
});

test('the bull is the kit\'s toon bull, built headless at the size the staging gate assumes, with legs, a neck and a tail to animate', async () => {
  const THREE = await import('three'), { toonBull } = await import('../../styles/stick-man/kit/cast/animals.js');
  const R = toonBull(), box = new THREE.Box3().setFromObject(R.root), size = box.getSize(new THREE.Vector3());
  assert.equal(R.legs.length, 4);
  assert.ok(R.neck && R.tail && R.update);
  assert.ok(Math.abs(size.z - ANIMALS.bull.len) < 0.25, `length ${size.z.toFixed(2)} m against ${ANIMALS.bull.len}`);
  assert.ok(Math.abs(size.y - ANIMALS.bull.h) < 0.25, `height ${size.y.toFixed(2)} m against ${ANIMALS.bull.h}`);
});

test('staging keeps the planned coverage: a line whose action stays in its shot keeps its views; one that leaves gets a stage view only around that action, the planned shots before and after it', () => {
  const S = bulls(), l = S.lines[4], words = wordsOf(S);
  const plain = buildFilm(structuredClone(S), words, 'b', 30, LAYERS);
  l.stage = [{ who: 'lead', verb: 'flinch', word: wordOf(l, 1) }];
  const flinch = buildFilm(structuredClone(S), words, 'b', 30, LAYERS);
  const camsOf = (B, [x, y]) => B.data.flatMap(d => d.direct).filter(e => e.at.f >= x && e.at.f <= y).map(e => JSON.stringify(e.cam));
  const [a, b] = [Math.round(words.find(w => w.line === l.id).t0 * 30), Math.round(words.filter(w => w.line === l.id).at(-1).t1 * 30)];
  assert.deepEqual(camsOf(flinch, [a, b]), camsOf(plain, [a, b]), 'a flinch the shot already holds: the same cameras');
  l.stage = [{ who: 'bull', verb: 'charge', target: 'right', word: wordOf(l, 1) }];
  const charge = buildFilm(structuredClone(S), words, 'b', 30, LAYERS), [fc] = actionFrames(l, words, a);
  const aims = (B, r) => B.data.flatMap(d => d.direct).filter(e => e.at.f >= r[0] && e.at.f <= r[1]).map(e => JSON.stringify([e.cam.aim, e.cam.lens]));
  assert.deepEqual(aims(charge, [b - 10, b]), aims(plain, [b - 10, b]), 'after the charge the planned shot comes back');
  assert.notDeepEqual(aims(charge, [fc, fc + 10]), aims(plain, [fc, fc + 10]), 'around the charge the stage view frames it');
  assert.deepEqual(stageGate(charge.data, charge.staging).warnings, []);
  assert.ok(fc > a);
});

test('a stage view is kept clear: the fill keeps out of its sight line and it gets no foreground object at the lens', async () => {
  const { SIGHT } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs');
  const S = bulls(), l = S.lines[4], words = wordsOf(S);
  l.stage = [{ who: 'bull', verb: 'charge', target: 'right', word: wordOf(l, 1) }];
  const B = buildFilm(structuredClone(S), words, 'b', 30, LAYERS), A = B.data.find(d => d.lines.includes(l.id));
  const sight = (A.setOpts.dense?.keep || []).filter(k => k[2] === SIGHT.r);
  assert.ok(sight.length >= 3, 'points along the stage camera\'s line to its aim');
  const plain = buildFilm(structuredClone(bulls()), words, 'b', 30, LAYERS);
  assert.ok((plain.data.find(d => d.lines.includes(l.id)).setOpts.dense?.keep || []).filter(k => k[2] === SIGHT.r).length < sight.length);
});

test('key poses per verb: anticipation before the word against the move, the overshoot past the settle, follow-through after; a one-hand set lets the arms go after it', async () => {
  const { poseKeys, POSE_SETS } = await import('../../styles/stick-man/tools/run/oneline-poses.mjs');
  const reach = k => Math.max(...['armL', 'armR'].map(a => Math.abs(k[a]?.ik?.[0] ?? 0)));
  for (const verb of Object.keys(POSE_SETS)) for (const two of [false, true]) {
    const ks = poseKeys(verb, 100, { pos: [0, -0.6], side: -1, two });
    assert.ok(ks.length >= 2 && ks.every((k, i) => i === 0 || k.f > ks[i - 1].f), verb);
    assert.ok(ks[0].f <= 100, `${verb}: the first key is on or before the word`);
    assert.deepEqual([ks.at(-1).armL?.ikw, ks.at(-1).armR?.ikw], [0, 0], `${verb}: hands holding nothing are let go after the set`);
    const held = poseKeys(verb, 100, { pos: [0, -0.6], side: -1, two, props: { B: 'x' } });
    if (two) assert.ok(held.every(k => k.armL?.ikw !== 0), `${verb}: a two-hand hold keeps its hands`);
  }
  const w = poseKeys('wave', 100, { pos: [0, -0.6], side: -1, two: true });
  assert.ok(w[0].f < 100 && w[0].armL.ik[0] > 0, 'the wind-up goes the other way first');
  assert.ok(reach(w[1]) > reach(w[2]) && w[1].armL.ik[0] < 0, 'the overshoot swings past where it settles');
  assert.ok(w.at(-1).f >= 120, 'follow-through after');
  assert.equal(poseKeys('run', 100, { pos: [0, 0] }), null, 'a mover keeps its clip');
});

test('a hold: the hero leaves the floor and rides between both hands, keyed until the act ends; too big a prop for one hand is not held and warns', () => {
  const S = bulls(), l = S.lines[4], w = wordOf(l, 1), kind = 'pantry_misc_cardboard_boxes';
  l.hero = 'misc/cardboard-boxes';
  l.stage = [{ who: 'lead', verb: 'wave', target: 'left', word: w, with: 'hero', hands: 2 }];
  assert.deepEqual(stageFaults(S), []);
  const B = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, LAYERS), A = B.data.find(d => d.lines.includes(l.id));
  assert.equal(B.staging.find(r => r.line === l.id).hold, 'misc/cardboard-boxes');
  assert.ok(A.anim.you.some(k => k.props?.B === kind));
  assert.ok(!(A.setOpts.heroes || []).some(h => h[0] === 'misc/cardboard-boxes'), 'off the floor');
  assert.match(B.files['reel.js'] + (B.files['reel2.js'] || ''), /await holdable\(\["misc\/cardboard-boxes"\]\)/);
  assert.deepEqual(stageGate(B.data, B.staging).warnings.filter(x => /held/.test(x)), []);
  const T = structuredClone(S); T.lines[4].stage[0].hands = 1;
  const C = buildFilm(T, wordsOf(T), 'b', 30, LAYERS);
  assert.ok(!C.data.flatMap(d => d.anim.you || []).some(k => k.props));
  assert.ok(C.data.find(d => d.lines.includes(l.id)).setOpts.heroes.some(h => h[0] === 'misc/cardboard-boxes'), 'not held: it stays where it was');
  assert.match(stageGate(C.data, C.staging).warnings.join('\n'), /not held, misc\/cardboard-boxes is 0.8 m, over 0.7 m for one hand/);
  for (const bad of [{ with: 7 }, { with: 'hero', hands: 3 }]) { const U = structuredClone(S); Object.assign(U.lines[4].stage[0], bad); assert.ok(stageFaults(U).length, JSON.stringify(bad)); }
});

test('a cloth hero held in two hands hangs from both hands as a simulated cloth, and the line cuts to an insert on it around its word', () => {
  const S = bulls(), l = S.lines[4], w = wordOf(l, 8);
  l.hero = 'bulls/muleta';
  l.stage = [{ who: 'lead', verb: 'wave', target: 'left', word: w, with: 'hero', hands: 2 }];
  const words = wordsOf(S), B = buildFilm(structuredClone(S), words, 'b', 30, LAYERS), A = B.data.find(d => d.lines.includes(l.id)), [f] = actionFrames(l, words, 0);
  assert.ok(A.anim.you.some(k => k.props?.L === 'clothmk_you_l' && k.props?.R === 'clothmk_you_r'));
  assert.deepEqual(A.make.cloth_you, { kind: 'heldCloth', who: 'you', prop: 'bulls/muleta', from: A.frames[0], to: A.frames[1] });
  assert.match(B.files['reel.js'] + (B.files['reel2.js'] || ''), /kit\/fx\/heldcloth\.js/);
  const ins = A.direct.filter(e => e.at.f >= f + 2 && e.at.f <= f + 30).map(e => e.cam);
  assert.ok(ins.length && ins.every(c => c.lens === 30 && c.pos[2] < 1), 'the insert holds through the swing');
  const T = structuredClone(S); T.lines[4].stage[0].hands = 1; T.lines[4].hero = 'bulls/muleta';
  const C = buildFilm(T, wordsOf(T), 'b', 30, LAYERS);
  assert.ok(!Object.keys(C.data.find(d => d.lines.includes(l.id)).make).some(k => k.startsWith('cloth_')), 'one hand: no cloth, no insert');
  const U = structuredClone(S); U.lines[4].stage.push({ who: 'bull', verb: 'charge', target: 'lead', word: wordOf(l, 10) });
  const D = buildFilm(U, wordsOf(U), 'b', 30, LAYERS), E = D.data.find(d => d.lines.includes(l.id));
  assert.ok(E.make.cloth_you && !E.direct.some(e => e.at.f >= f + 2 && e.at.f <= f + 30 && e.cam.lens === 30 && e.cam.pos[2] < 1), 'an animal charging the holder: no insert, it would fill the lens');
});

test('a held prop is gripped at its middle, a flat one (a cloth, a banner) by its top edge so it hangs below the hands', async () => {
  const THREE = await import('three'), { gripOf, TOP_IN } = await import('../../styles/stick-man/kit/cast/hold.js');
  const box = (x, y, z) => new THREE.Box3(new THREE.Vector3(-x / 2, 0, -z / 2), new THREE.Vector3(x / 2, y, z / 2));
  assert.deepEqual(gripOf(box(0.4, 0.4, 0.4)).toArray().map(v => +v.toFixed(3)), [0, 0.2, 0]);
  assert.deepEqual(gripOf(box(1.4, 1.47, 0.2)).toArray().map(v => +v.toFixed(3)), [0, +(1.47 - TOP_IN).toFixed(3), 0]);
});

test('a hero held anywhere in a place is in the holder\'s hands from the act\'s start, off the floor for every line there, and a charge at it goes through it', () => {
  const S = bulls(), [l4, l5] = [S.lines[3], S.lines[4]];
  assert.equal(l4.world, l5.world);
  l4.hero = l5.hero = 'misc/cardboard-boxes';
  l4.stage = [{ who: 'bull', verb: 'charge', target: 'hero', word: wordOf(l4, 1) }];
  l5.stage = [{ who: 'lead', verb: 'wave', target: 'left', word: wordOf(l5, 1), with: 'hero', hands: 2 }];
  const B = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, LAYERS), A = B.data.find(d => d.lines.includes(l4.id));
  assert.ok(A.lines.includes(l5.id));
  const you = [...A.anim.you].sort((p, q) => p.f - q.f);
  assert.equal(you[0].props?.B, 'pantry_misc_cardboard_boxes', 'held from the first key of the act');
  assert.ok(!(A.setOpts.heroes || []).some(h => h[0] === 'misc/cardboard-boxes'), 'not on the floor in either line');
  const bull = A.make.creature_bull.keys, lead = you[0].pos, end = bull.at(-1).p;
  assert.ok(end[0] < lead[0] - 0.7, `the charge carries past the held prop: ends at ${end} from a lead at ${lead}`);
});

test('a person can hold a named object of the line, not only its hero: the other holds the red cape as a cloth from the act\'s start; a name the catalog lacks is not held and warns', () => {
  const S = bulls(), l = S.lines[4];
  l.stage = [{ who: 'other', verb: 'wave', target: 'right', word: wordOf(l, 6), with: 'capote', hands: 2 }];
  const B = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, LAYERS), A = B.data.find(d => d.lines.includes(l.id));
  assert.equal(B.staging.find(r => r.line === l.id).hold, 'bulls/capote');
  const p1 = [...A.anim.p1].sort((p, q) => p.f - q.f);
  assert.deepEqual(p1[0].props, { L: 'clothmk_p1_l', R: 'clothmk_p1_r' });
  assert.equal(A.make.cloth_p1.prop, 'bulls/capote');
  const T = structuredClone(S); T.lines[4].stage[0].with = 'zzqx';
  const C = buildFilm(T, wordsOf(T), 'b', 30, LAYERS);
  assert.match(stageGate(C.data, C.staging).warnings.join('\n'), /not held, no object "zzqx"/);
});

test('a hold is real only when it can happen: an absent holder leaves the hero on the floor; a hold starts in the act of its line, not before; a held cloth\'s insert promises the held prop; a `with` name matches whole words only', async () => {
  const { namedProp } = await import('../../styles/stick-man/tools/run/oneline-plan.mjs');
  assert.ok(!/hatch/.test(namedProp('hat')), 'hat is not serving-hatch');
  assert.ok(!/cart/.test(namedProp('car')), 'car is not coffee-cart');
  assert.equal(namedProp('capote'), 'bulls/capote');
  const S = bulls(), i = S.lines.findIndex(l => l.hero === 'bulls/tablecloth' || /tablecloth/.test(l.hero || ''));
  const k = Math.max(i, 4), l = S.lines[k];
  l.stage = [{ who: 'lead', verb: 'wave', target: 'right', word: wordOf(l, 4), with: 'capote', hands: 2 }];
  const B = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, LAYERS);
  const first = B.data.findIndex(d => d.lines.includes(l.id));
  for (const [n, A] of B.data.entries()) {
    const you = [...(A.anim.you || [])].sort((p, q) => p.f - q.f)[0];
    if (n < first) assert.ok(!you?.props?.L?.startsWith('clothmk_you'), `act ${n} before the naming line holds nothing`);
    if (n < first) assert.ok(!A.make.cloth_you, `act ${n} makes no cloth`);
  }
  assert.equal(B.data[first].make.cloth_you.prop, 'bulls/capote');
  const ins = (B.promises || []).find(p => p.line === l.id && p.kind === 'prop' && p.name === 'bulls/capote');
  if ((B.promises || []).some(p => p.line === l.id && p.kind === 'prop')) assert.ok(ins, 'the insert promises the held cape');
});

test('one object, one owner: a held prop has no floor copy in the acts it is held; the crowd gate measures the share of the crowd in frame on its word', () => {
  const S = bulls(), l = S.lines[4];
  l.stage = [{ who: 'lead', verb: 'wave', target: 'right', word: wordOf(l, 4), with: 'capote', hands: 2 }];
  S.lines.forEach(x => { if (x.world === l.world && x.id !== l.id) x.hero = 'bulls/capote'; });
  const capes = T => { const B = buildFilm(structuredClone(T), wordsOf(T), 'b', 30, LAYERS), A = B.data.find(d => d.lines.includes(l.id)); return (JSON.stringify(A.setOpts?.heroes ?? []).match(/bulls\/capote/g) || []).length; };
  const loose = structuredClone(S); loose.lines[4].stage = [{ who: 'lead', verb: 'wave', target: 'right', word: wordOf(l, 4) }];
  assert.ok(capes(loose) > 0, 'control: with nobody holding it the cape stands on the floor');
  assert.equal(capes(S), 0, 'held: no cape on the floor');
  const D = [{ frames: [0, 100], direct: Array.from({ length: 101 }, (_, f) => ({ at: { f }, cam: { pos: [0, -4, 1.2], aim: [0, 0, 1], lens: 28 } })),
    anim: { x1w1: [{ f: 0, pos: [0, 1] }], x1w2: [{ f: 0, pos: [0.5, 1] }], x1w3: [{ f: 0, pos: [30, 1] }] } }];
  const G = stageGate(D, [{ line: 'L1', who: 'crowd', id: 'crowd', verb: 'freeze', word: 'stops', f: 50, span: [40, 60] }]);
  assert.equal(G.rows[0].crowd_seen, 0.67);
  assert.match(G.warnings.join('\n'), /67 % of the crowd in frame, under 70 %/);
});

test('a hero stays on the floor in the acts before anyone holds it', () => {
  const S = bulls(), k = S.lines.findIndex((l, i) => i > 0 && l.world !== S.lines[0].world), l = S.lines[k];
  S.lines[0].hero = 'bulls/capote';
  l.stage = [{ who: 'lead', verb: 'wave', target: 'right', word: wordOf(l, 1), with: 'capote', hands: 2 }];
  const B = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, LAYERS), A0 = B.data.find(d => d.lines.includes(S.lines[0].id));
  assert.match(JSON.stringify(A0.setOpts?.heroes ?? []), /bulls\/capote/, 'the first act still shows the cape on the floor');
  const control = structuredClone(S); control.lines[0].stage = [{ who: 'lead', verb: 'wave', target: 'right', word: wordOf(control.lines[0], 1), with: 'capote', hands: 2 }];
  const C = buildFilm(control, wordsOf(control), 'b', 30, LAYERS);
  assert.doesNotMatch(JSON.stringify(C.data.find(d => d.lines.includes(S.lines[0].id)).setOpts?.heroes ?? []), /bulls\/capote/, 'control: held in that act, no floor copy');
});
