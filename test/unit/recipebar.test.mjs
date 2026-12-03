import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { run, env } from '../../kit/env.mjs';
import { numbers, verdict, sheets, judge, barFaults, keptFaults, recipeSha, rule, ruleBlock, wilsonLow, RULE, STEPS, OFFSETS } from '../../styles/stick-man/tools/run/recipebar.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RECIPES = path.join(ROOT, 'styles/stick-man/recipes');
const T = env().tools, skip = !(T?.ffmpeg && T?.ffprobe) && 'needs ffmpeg (pixi run studio install)';
const RICKS = ['rick:a', 'rick:b', 'rick:c'];

const at = row => Number(row.slice(row.lastIndexOf('@') + 1)), clip = row => row.slice(0, row.lastIndexOf('@'));
const level = (row, R, { v1, deg }) => {
  const c = clip(row);
  if (c === 'bare#h1') return 3; if (c === 'v1#h1') return v1; if (c.includes('~')) return deg;
  return c.startsWith(R.slice(0, R.indexOf('#')) + '#') ? 0 : 1;
};
const ranker = ({ v1 = 2.5, deg = 2, early = (R, c, o) => o === 0 || o === 0.3 } = {}) => shown => {
  const [R, , A, B] = shown, a = level(A, R, { v1, deg }), b = level(B, R, { v1, deg });
  if (clip(A) === clip(B) && at(A) !== at(B)) return { shown, judge: 0, closer: early(clip(R), clip(A), Math.min(at(A), at(B))) === at(A) < at(B) ? 'A' : 'B' };
  return { shown, judge: 0, closer: a === b ? 'A' : a < b ? 'A' : 'B' };
};
const readsBy = (judgeOf, offsets) => sheets(RICKS, offsets).map(judgeOf);

test('a judge that keeps the ladder, splits every null pair across offsets and puts v1 over bare sets default', () => {
  const N = numbers(readsBy(ranker()));
  assert.deepEqual(STEPS.map(s => N.ladder[s].share), STEPS.map(() => 1));
  assert.equal(N.ladder['own>other'].sheets, 3 * 2 * OFFSETS.length * 2);
  assert.equal(N.ladder['other>hue'].low, wilsonLow(1, 48));
  assert.ok(Object.values(N.null).every(p => p.share === 0.5 && p.offsets === OFFSETS.length));
  assert.deepEqual([N.v1_vs_bare.share, N.v1_vs_rick.share, N.discrimination], [1, 0, 1]);
  assert.equal(verdict(N).status, 'default');
});

test('a sheet read many times counts once', () => {
  const R = readsBy(ranker()), flipped = R.filter(r => clip(r.shown[3]) === 'bare#h1' && r.shown[2].includes('~')).map(r => ({ ...r, closer: 'B' }));
  const again = numbers([...R, ...flipped]);
  assert.equal(again.sheets, numbers(R).sheets);
  assert.equal(again.ladder['hue>bare'].share, 0.75);
  assert.equal(again.reads, R.length + flipped.length);
});

test('controls: each way the judge can fail to measure likeness leaves the recipe candidate', () => {
  assert.match(verdict(numbers(readsBy(ranker({ deg: 0.5 })))).why, /does not keep the likeness ladder: other>hue held on 0 /, 'a judge that prefers R\'s own frames when degraded (content, not style)');
  assert.match(verdict(numbers(readsBy(s => ({ shown: s, closer: 'A' })))).why, /does not keep the likeness ladder: own>other held on 0.5 /, 'a judge that always picks the middle row');
  const decisive = numbers(readsBy(ranker({ early: (R, c) => c < R })));
  assert.equal(Object.values(decisive.null).reduce((s, p) => s + p.share, 0) / Object.keys(decisive.null).length, 0.5, 'pooled, the null still looks fair');
  assert.match(verdict(decisive).why, /null pair rick:a#h0\+rick:b#h0\|rick:c#h1 picked its earlier row 0 over 4 offsets/);
  assert.match(verdict(numbers(readsBy(ranker({ early: () => true })))).why, /picked its earlier row 1 over 4/, 'a judge that always takes the earlier frames');
  assert.match(verdict(numbers(readsBy(ranker(), [0, 0.15, 0.3]))).why, /over 3 offsets/, 'fewer than 4 offsets');
  const weakV1 = numbers(readsBy(ranker({ v1: 3 })));
  assert.equal(weakV1.v1_vs_bare.share, 0.5);
  assert.match(verdict(weakV1).why, /v1 beats bare on 0.5 of 48 sheets, under the ladder's discrimination 1/);
});

test('every sheet is shown in both orders, at every offset, for every R and S, with a null pair on the third clip', () => {
  const P = sheets(RICKS);
  assert.equal(P.length, 3 * 2 * OFFSETS.length * 2 * (1 + 2 * 3 + 2 + 1));
  assert.throws(() => sheets(['rick:a', 'rick:b']), /at least 3 rick clips/);
  const keys = new Set(P.map(s => s.join('|')));
  assert.equal(keys.size, P.length, 'no sheet twice');
  for (const [R, S, a, b] of P) assert.ok(keys.has([R, S, b, a].join('|')), `${R} ${a} ${b} in one order only`);
  assert.ok(P.some(s => s.join() === 'rick:a#h0@0.15,rick:b#h0@0.15,rick:c#h1@0.15,rick:c#h1@0.65'), 'a null pair: the third clip half a step apart');
});

test('wilsonLow is the 95 % lower bound', () => {
  assert.equal(wilsonLow(0.8, 24), 0.604); assert.equal(wilsonLow(1, 8), 0.676); assert.equal(wilsonLow(0.5, 0), null);
});

test('judge reads each distinct sheet once, builds halves and degraded halves, and drops a reply that is not A, B or same', { skip }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-')), files = {};
  for (const [id, c] of [['v1', 'red'], ['bare', 'blue'], ['rick:a', 'green'], ['rick:b', 'white'], ['rick:c', 'gray']]) {
    files[id] = path.join(d, `${id.replace(':', '-')}.mp4`);
    assert.equal(run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=${c}:s=72x128:d=2:r=8`, '-pix_fmt', 'yuv420p', files[id]], { capture: true }).status, 0);
  }
  let calls = 0;
  const review = async content => { calls++; assert.equal(content[1].type, 'image'); return calls <= 3 ? { closer: 'tie' } : { closer: 'A', reasons: ['middle'], cost_usd: 0.01 }; };
  const list = sheets(['rick:a', 'rick:b', 'rick:c'], [0]);
  const { reads, lost, cost_usd } = await judge({ files, sheets: [...list, ...list], work: path.join(d, 'w'), review, width: 1 });
  assert.equal(reads.length + lost.length, list.length);
  assert.equal(lost.length, 1, 'three bad replies to one sheet lose that read'); assert.ok(reads.every(r => r.closer === 'A'));
  assert.equal(cost_usd, +(reads.length * 0.01).toFixed(2));
  assert.ok(fs.existsSync(path.join(d, 'w', 'rick-a-h1-hue.mp4')));
});

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
test('a default recipe needs a fresh bar row whose numbers and verdict are its reads\' and whose pipeline, gate and recipe are HEAD\'s', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-check-')), rec = path.join(d, 'recipes'), bar = path.join(d, 'bar');
  fs.mkdirSync(rec); fs.mkdirSync(bar);
  const recipe = JSON.parse(fs.readFileSync(path.join(RECIPES, 'ricksclips.json'), 'utf8'));
  const put = (status, extra = {}) => fs.writeFileSync(path.join(rec, 'ricksclips.json'), JSON.stringify({ ...recipe, status, ...extra }));
  const head = { pipeline: 'p1', gate: 'g1' }, faults = h => barFaults({ recipes: rec, bar, head: h || head }).join();
  const reads = readsBy(ranker()), row = { blind: true, recipe_sha: recipeSha('ricksclips'), pipeline: { v1: { sha: 'abc', hash: 'p1' }, bare: { sha: 'abc', hash: 'p1' } }, gate: 'g1', numbers: numbers(reads), verdict: 'default', reads };
  const write = r => fs.writeFileSync(path.join(bar, 'ricksclips.json'), JSON.stringify(r));
  put('candidate'); assert.equal(faults(), '');
  put('default'); assert.match(faults(), /no bar row/);
  write(row); assert.equal(faults(), '');
  assert.match(faults({ pipeline: 'p2', gate: 'g1' }), /v1 built at abc, bare built at abc; the pipeline is not HEAD's/);
  write({ ...row, pipeline: { ...row.pipeline, bare: { sha: 'old', hash: 'p0' } } }); assert.match(faults(), /\(bare built at old;/, 'v1 and bare from two pipelines');
  write(row);
  assert.match(faults({ pipeline: 'p1', gate: 'g2' }), /gate changed/);
  put('default', { version: 2 }); assert.match(faults(), /recipe or its look changed/);
  put('default');
  write({ ...row, numbers: { ...row.numbers, discrimination: 0.9 } }); assert.match(faults(), /hand edit/);
  const lose = readsBy(ranker({ v1: 3.5 }));
  write({ ...row, reads: lose, numbers: numbers(lose) });
  assert.match(faults(), /verdict default is not its reads' candidate[\s\S]*status default but the bar's verdict is candidate/);
  put('candidate'); write({ ...row, reads: lose, numbers: numbers(lose), verdict: 'candidate', pipeline: {} });
  assert.equal(faults(), '', 'a stale candidate row blocks nothing');
});

test('kept mp4s: a missing file is UNMEASURED, a changed one a fault, the judged one passes', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-kept-')), bar = path.join(d, 'bar'), kept = path.join(d, 'kept');
  fs.mkdirSync(bar); fs.mkdirSync(kept);
  fs.writeFileSync(path.join(bar, 'x.json'), JSON.stringify({ kept: 'pro:films/bar-x', renders: { v1: { file: 'v1.mp4', sha256: sha('v1') }, bare: { file: 'bare.mp4', sha256: sha('bare') } } }));
  fs.writeFileSync(path.join(bar, 'x.script.json'), '{}');
  assert.deepEqual(keptFaults(undefined, { bar }).unmeasured.length, 2);
  fs.writeFileSync(path.join(kept, 'v1.mp4'), 'v1'); fs.writeFileSync(path.join(kept, 'bare.mp4'), 'bare?');
  const K = keptFaults(kept, { bar });
  assert.deepEqual([K.unmeasured, K.faults.length], [[], 1]);
  assert.match(K.faults[0], /bare/);
});

test('the bar rule in formats/README.md is the one the code applies', () => {
  assert.equal(ruleBlock(), rule(), 'run: node styles/stick-man/tools/run/recipebar.mjs readme');
  assert.match(rule(), new RegExp(`at least ${RULE.ladder} of at least ${RULE.minSheets}`));
});

test('the repo\'s recipes pass the bar check', () => assert.deepEqual(barFaults(), []));
