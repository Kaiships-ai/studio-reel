// Station 5's split judge (stations/judge.mjs): the right-object checklist is decided by majority per question, a read
// needs evidence before each answer, code measures size and colour, and the pairwise look question cancels position
// bias by asking both orders. Controls that must fail: a wrong colour box, a half-size rug, a judge who always picks
// image 1, a read with no evidence.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { askObject, askPair, objectRead, objectVerdict, lookRead, pairOutcome, lookVerdict, sizeCheck, colourCheck, topHue, objectPrompt, QUESTIONS } from '../../styles/stick-man/stations/judge.mjs';

const yes = Object.fromEntries(QUESTIONS.map(q => [q, 'yes']));
const read = (judge, a = {}) => ({ judge, answers: { ...yes, ...a } });

test('a read is every question with evidence first and an answer of yes, no or unsure', () => {
  const r = Object.fromEntries(QUESTIONS.map(q => [q, { evidence: 'a blue rug with a red border', answer: 'Yes' }]));
  assert.deepEqual(objectRead(r).answers, yes);
  assert.equal(objectRead({ ...r, pattern: { evidence: '', answer: 'yes' } }), null, 'no evidence is no read');
  assert.equal(objectRead({ ...r, size: { evidence: 'looks fine to me', answer: 7 } }), null, 'a score is not an answer');
  const { era: _, ...short } = r; assert.equal(objectRead(short), null, 'a question dropped');
});

test('right object: majority per question of distinct judges; "no" blocks, no majority is unmeasured', () => {
  assert.equal(objectVerdict([read('a'), read('b'), read('c')]).state, 'PASS');
  assert.equal(objectVerdict([read('a', { size: 'no' }), read('b', { size: 'no' }), read('c')]).state, 'FAIL');
  assert.equal(objectVerdict([read('a', { colour: 'no' }), read('b', { size: 'no' }), read('c')]).state, 'PASS', 'one no on two questions');
  const adv = objectVerdict([read('a', { pattern: 'no' }), read('b', { pattern: 'no' }), read('c')]);
  assert.equal(adv.state, 'PASS', 'pattern is advisory: it said no to the pendulum Kai passed'); assert.deepEqual(adv.advisory, ['pattern']);
  assert.equal(objectVerdict([read('a', { pattern: 'no' }), read('b', { pattern: 'no' }), read('c')], 3, QUESTIONS).state, 'FAIL', 'control: with every question blocking it fails');
  assert.equal(objectVerdict([read('a', { era: 'unsure' }), read('b', { era: 'unsure' }), read('c')]).state, 'UNMEASURED');
  assert.equal(objectVerdict([read('a'), read('a'), read('a')]).state, 'UNMEASURED', 'one judge three times');
  assert.equal(objectVerdict([read('a'), read('b')]).state, 'UNMEASURED', 'fewer reads than judges');
  // 5 judges: 2 no is not a majority, 3 is
  const five = n => ['a', 'b', 'c', 'd', 'e'].map((j, i) => read(j, i < n ? { colour: 'no' } : {}));
  assert.equal(objectVerdict(five(2), 5).state, 'PASS'); assert.equal(objectVerdict(five(3), 5).state, 'FAIL');
  assert.equal(objectVerdict(five(2).slice(0, 4), 4).state, 'UNMEASURED', 'two no and two yes of four: no majority');
});

test('a judge whose reply is not JSON is a lost read, never a crash and never a pass', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'judge-ask-')), f = path.join(d, 'x.png'); fs.writeFileSync(f, Buffer.from('not really a picture'));
  const bad = async () => { throw new Error('reply is not JSON'); };
  const reads = await askObject({ name: 'carpet', cat: 'prop', era: 'period' }, f, f, 3, bad);
  assert.equal(reads.length, 3); assert.ok(reads.every(r => r.answers === null && /not JSON/.test(r.error)));
  assert.equal(objectVerdict(reads).state, 'UNMEASURED');
  assert.ok((await askObject({ name: 'carpet' }, f, f, 1, async () => null))[0].error, 'a null reply is a lost read');
  const pairs = await askPair(f, f, 2, bad); assert.equal(pairs.length, 4); assert.ok(pairs.every(r => r.vote === null));
  assert.equal(lookVerdict(pairs.map(r => r.vote).filter(Boolean), ['candidate']), 'UNMEASURED');
});

test('fits the look: both orders cancel a judge who always picks image 1', () => {
  const always1 = first => lookRead({ better: 1 }, first);
  const votes = [true, true, true, false, false, false].map(always1);
  assert.equal(pairOutcome(votes), 'tie', 'position bias alone is a tie, never a win');
  assert.equal(pairOutcome(votes.slice(0, 3)), 'win', 'control: one order alone reads the bias as a win');
  assert.equal(lookRead({ better: 'same' }, true), 'same'); assert.equal(lookRead({ better: 'x' }, true), null);
  assert.equal(lookVerdict(['candidate', 'anchor'], ['candidate', 'candidate']), 'PASS', 'ties the passed anchor, beats the worse');
  assert.equal(lookVerdict(['anchor', 'anchor'], ['candidate', 'candidate']), 'FAIL');
  assert.equal(lookVerdict(['candidate'], ['anchor']), 'FAIL', 'beaten by the worse anchor');
  assert.equal(lookVerdict(['candidate'], ['same']), 'FAIL', 'a tie with the worse anchor is not a win');
  assert.equal(lookVerdict([], ['candidate']), 'UNMEASURED');
});

test('size from the file: a flat piece is held by its width as well as its thickness', () => {
  const spec = { acceptance: { height: { pass: [0.8, 3.8] }, width: { pass: [144, 500] } } }, G = { size: [2.4, 0.02, 6] };
  const st = s => sizeCheck(spec, G, s).map(c => `${c.name} ${c.state}`).join(', ');
  assert.equal(st(1), 'height PASS, width PASS');
  assert.equal(st(0.5), 'height PASS, width FAIL', 'a half-size rug: thickness alone cannot see it');
  assert.equal(st(2), 'height FAIL, width PASS');
  assert.equal(sizeCheck(spec, null)[0].state, 'UNMEASURED');
});

const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
test('colour: the dailies top hue against a box on the reference', { skip: !ffmpeg && 'no ffmpeg' }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'judge-colour-'));
  const make = (f, c) => spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${c}:s=160x90`, '-frames:v', '1', path.join(d, f)]);
  make('ref.png', '0x1a2a8a'); make('blue.png', '0x2030a0'); make('gold.png', '0xc89020'); make('grey.png', '0x777777');
  assert.equal(topHue(path.join(d, 'grey.png')), null, 'no saturated pixels: nothing to read');
  const c = f => colourCheck(path.join(d, 'ref.png'), [0, 0, 80, 40], path.join(d, f)).state;
  assert.equal(c('blue.png'), 'PASS'); assert.equal(c('gold.png'), 'FAIL', 'a blue rug built gold');
  assert.equal(c('grey.png'), 'UNMEASURED', 'a grey asset is never a colour pass');
  make('red-ref.png', '0xa01030'); make('red.png', '0xa03010');
  assert.equal(colourCheck(path.join(d, 'red-ref.png'), [0, 0, 80, 40], path.join(d, 'red.png')).state, 'PASS', 'red at 345 and 8 degrees: the hue wraps round');
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x2030a0:s=150x90', '-vf', 'drawbox=x=50:y=0:w=50:h=90:color=0x20a030:t=fill,drawbox=x=100:y=0:w=50:h=90:color=0xc03020:t=fill', '-frames:v', '1', path.join(d, 'mix.png')]);
  assert.equal(c('mix.png'), 'UNMEASURED', 'a third of the colour is not the asset\'s: a small prop beside figures in other colours');
  assert.equal(colourCheck(path.join(d, 'ref.png'), null, path.join(d, 'blue.png')).state, 'N/A');
});

test('the checklist prompt names the sheet and never asks about style', () => {
  const p = objectPrompt({ name: 'carpet', cat: 'prop', era: 'period', detail: ['with a red border'], size: { cm: [1, 3], kind: 'carpet' } });
  for (const w of ['carpet', 'period', 'with a red border', ...QUESTIONS]) assert.ok(p.includes(w), w);
  assert.ok(!/\b(1-10|closeness|how close)\b/i.test(p), 'no 1-10 closeness');
});
