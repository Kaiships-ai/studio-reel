import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFilm, validate, readFormat } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { stageFaults, stagePrompt, applyStage, actionFrames, stageGate, VERBS, ANIMALS } from '../../styles/stick-man/tools/run/oneline-staging.mjs';
import { pathAt } from '../../styles/stick-man/kit/fx/creature-path.js';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PLACE = { name: 'village bullring', words: ['bullring'], time: 'day', dark: true, practicals: [[-2, 4, 2.5]], lightAt: [3.6, 3, 1], srcR: 0.6, about: 'a village bullring' };
const bulls = () => { const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/s3-world/bulls-r2-places.json'), 'utf8'));
  for (const p of S.places) p.set = { kind: 'built', slug: 'bullring', module: '/styles/stick-man/kit/sets/places/bullring.js', place: PLACE }; return S; };
const wordsOf = S => S.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 5 + i * 0.25, t1: k * 5 + i * 0.25 + 0.2 })));
const LAYERS = readRecipe('ricksclips').recipe.layers;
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
    [{ who: 'lead', verb: 'run', word: 'zebra' }, /word "zebra"/], [{ who: 'bull', verb: 'wave', word: l.stage[0].word }, /an animal can/], [{ who: 'lead', verb: 'run', target: 'lead', word: l.stage[0].word }, /the same/]]) {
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
  assert.ok(A.anim.you.some(k => k.clip === 'React_Startle_Once' && Math.abs(k.f + 4 - fFlinch) <= 1));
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

test('a hero placed far from the lead is aimed at on the lead\'s side toward it, so the action stays in the shot', () => {
  const S = bulls(), l = S.lines[4];
  l.stage = [{ who: 'bull', verb: 'charge', target: 'hero', word: wordOf(l, 1) }];
  const B = buildFilm(S, wordsOf(S), 'b', 30, LAYERS), A = B.data.find(d => d.lines.includes(l.id)), end = A.make.creature_bull.keys.at(-1).p, lead = A.anim.you[0].pos;
  assert.ok(Math.abs(end[0] - lead[0]) < 1.8, JSON.stringify({ end, lead }));
  assert.deepEqual(stageGate(B.data, B.staging).warnings, []);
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
