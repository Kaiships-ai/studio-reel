import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { run, env } from '../../kit/env.mjs';
import { numbers, verdict, sheets, judge, barFaults, keptFaults, recipeSha, rule, ruleBlock, wilsonLow, coinChance, kaiNumbers, kaiVerdict, pairPlan, windows, readPicks, kaiRow, barFile, pipelineHash, RULE, STEPS, OFFSETS, KAI } from '../../styles/stick-man/tools/run/recipebar.mjs';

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

test('a judge that keeps the ladder, splits every null pair across offsets and puts v1 over bare passes, as advice only', () => {
  const N = numbers(readsBy(ranker()));
  assert.deepEqual(STEPS.map(s => N.ladder[s].share), STEPS.map(() => 1));
  assert.equal(N.ladder['own>other'].sheets, 3 * 2 * OFFSETS.length * 2);
  assert.equal(N.ladder['other>hue'].low, wilsonLow(1, 48));
  assert.ok(Object.values(N.null).every(p => p.share === 0.5 && p.offsets === OFFSETS.length));
  assert.deepEqual([N.v1_vs_bare.share, N.v1_vs_rick.share, N.discrimination], [1, 0, 1]);
  assert.equal(verdict(N).status, 'advisory-pass');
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
const side = (clip, k) => ({ clip, from: k, to: k + KAI.seconds, file: `${clip}-${k}.mp4`, sha256: sha(`${clip}${k}`) });
const kaiPairs = v1OverBare => Array.from({ length: KAI.pairs }, (_, i) => ({ id: `b${i}`, test: 'v1>bare', left: side('v1', i), right: side('bare', i), picked: i < v1OverBare ? 'left' : 'right' }));

test('Kai sets default only when he picks v1 over bare in at least KAI.share of at least KAI.pairs pairs', () => {
  const k = Math.ceil(KAI.share * KAI.pairs);
  assert.equal(coinChance(k, KAI.pairs), 0.019, '10 of 12 by a coin: 79/4096');
  assert.equal(kaiVerdict(kaiNumbers(kaiPairs(k))).status, 'default');
  assert.match(kaiVerdict(kaiNumbers(kaiPairs(k - 1))).why, new RegExp(`picked v1 over bare ${k - 1} of ${KAI.pairs}, under ${KAI.share}$`));
  assert.match(kaiVerdict(kaiNumbers(kaiPairs(KAI.pairs).slice(1))).why, new RegExp(`only ${KAI.pairs - 1} v1-vs-bare pairs`));
  const flipped = kaiPairs(k).map(p => ({ ...p, left: p.right, right: p.left, picked: p.picked === 'left' ? 'right' : 'left' }));
  assert.deepEqual(kaiNumbers(flipped), kaiNumbers(kaiPairs(k)), 'the side v1 sat on does not matter, only which clip was picked');
  assert.deepEqual(Object.keys(kaiNumbers(kaiPairs(k))), ['v1_vs_bare'], 'nothing about rick is recorded');
});

test('pairs: v1 and bare cut at the same script line, one pair a line, every side a coin, all in random order', () => {
  const anchors = Array.from({ length: 12 }, (_, i) => 3 + i * 6.5), bareA = anchors.map(a => a * 0.86);
  let flips = 0;
  const P = pairPlan({ v1: { anchors, dur: 84.4 }, bare: { anchors: bareA, dur: 72.4 }, coin: () => flips++ % 2, rank: () => 0 });
  assert.equal(P.length, KAI.pairs);
  assert.deepEqual(P.map(p => p.id).slice(0, 3), ['p01', 'p02', 'p03']);
  assert.ok(P.every(p => p.test === 'v1>bare' && [p.left.clip, p.right.clip].sort().join() === 'bare,v1'));
  assert.equal(P.filter(p => p.left.clip === 'v1').length, KAI.pairs / 2, 'v1 left in half the pairs');
  assert.equal(new Set(P.map(p => p.line)).size, KAI.pairs, 'no line twice');
  const W = windows(anchors, 84.4, KAI.pairs), WB = windows(bareA, 72.4, KAI.pairs), of = (p, c) => (p.left.clip === c ? p.left : p.right);
  for (const p of P) {
    assert.equal(of(p, 'v1').from, W.find(w => w.line === p.line).from);
    assert.equal(of(p, 'bare').from, WB.find(w => w.line === p.line).from, `${p.id}: bare at v1's line`);
    assert.equal(+(of(p, 'v1').to - of(p, 'v1').from).toFixed(2), KAI.seconds);
  }
  assert.ok(W.every(w => w.from >= 0 && w.from + KAI.seconds <= 84.4));
});

test('kai: every pair picked on the very mp4s pairs.json names, by the page owner, else no row', () => {
  const B0 = JSON.parse(fs.readFileSync(barFile('ricksclips'), 'utf8')), cut = { pipeline: B0.pipeline, kept: B0.kept, renders: Object.fromEntries(Object.entries(B0.renders).map(([id, r]) => [id, r.sha256])) };
  const M = { seconds: KAI.seconds, ...cut, ref: side('rick:a', 0), pairs: kaiPairs(0).map(({ picked, ...p }) => p) };
  const docs = M.pairs.map((p, i) => ({ id: p.id, data: { side: i % 3 ? 'left' : 'right', left: p.left.sha256, right: p.right.sha256, at: `2026-12-03T10:${String(i).padStart(2, '0')}:00Z`, by: 'u1', owner: true } }));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-picks-'));
  for (const d of docs) fs.writeFileSync(path.join(dir, `${d.id}.json`), JSON.stringify(d.data));
  fs.writeFileSync(path.join(dir, 'list.json'), JSON.stringify(docs));
  const picks = readPicks(path.join(dir, 'list.json'));
  fs.rmSync(path.join(dir, 'list.json'));
  assert.deepEqual(readPicks(dir), picks, 'the out_dir folder and the list json read the same');
  const row = kaiRow({ format: 'ricksclips', manifest: M, picks, artifact: 'https://claude.ai/artifact/x' });
  assert.deepEqual([row.judge, row.who.by, row.when.first, row.pairs.length], ['kai', ['u1'], '2026-12-03T10:00:00Z', KAI.pairs]);
  assert.deepEqual(row.numbers, kaiNumbers(row.pairs));
  const { [M.pairs[3].id]: _, ...short } = picks;
  assert.deepEqual([row.pipeline, row.renders, row.kept], [cut.pipeline, cut.renders, cut.kept], 'the stamp is the one the pairs were cut from');
  const bar = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-rejudged-')), rejudged = { ...B0, pipeline: { v1: { sha: 'head', hash: pipelineHash() }, bare: { sha: 'head', hash: pipelineHash() } }, kept: 'pro:films/new', renders: { ...B0.renders, v1: { ...B0.renders.v1, sha256: sha('new v1') } } };
  fs.writeFileSync(path.join(bar, 'ricksclips.json'), JSON.stringify(B0));
  assert.deepEqual(kaiRow({ format: 'ricksclips', manifest: M, picks, artifact: 'x', bar }).pipeline, cut.pipeline, 'control: the same bar row passes');
  fs.writeFileSync(path.join(bar, 'ricksclips.json'), JSON.stringify(rejudged));
  assert.throws(() => kaiRow({ format: 'ricksclips', manifest: M, picks, artifact: 'x', bar }), /cut from other renders or another pipeline/, 'judge re-run at HEAD after cutting must not stamp old picks with HEAD');
  const { pipeline: _p, renders: _r, ...old } = M;
  assert.throws(() => kaiRow({ format: 'ricksclips', manifest: old, picks, artifact: 'x' }), /records no renders or pipeline/);
  assert.throws(() => kaiRow({ format: 'ricksclips', manifest: M, picks: short, artifact: 'x' }), /^Error: UNMEASURED: 1 of 12 pairs not picked yet \(b3\)/);
  assert.throws(() => kaiRow({ format: 'ricksclips', manifest: M, picks: { ...picks, b0: { ...picks.b0, left: sha('other') } }, artifact: 'x' }), /b0: picked on other mp4s/);
  assert.throws(() => kaiRow({ format: 'ricksclips', manifest: M, picks: { ...picks, b1: { ...picks.b1, owner: false } }, artifact: 'x' }), /b1: picked by someone who is not the page's owner/);
});

test('a default recipe needs a fresh Kai row whose numbers and verdict are its picks\'; an AI row never sets default', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-check-')), rec = path.join(d, 'recipes'), bar = path.join(d, 'bar');
  fs.mkdirSync(rec); fs.mkdirSync(bar);
  const recipe = JSON.parse(fs.readFileSync(path.join(RECIPES, 'ricksclips.json'), 'utf8'));
  const put = (status, extra = {}) => fs.writeFileSync(path.join(rec, 'ricksclips.json'), JSON.stringify({ ...recipe, status, ...extra }));
  const head = { pipeline: 'p1' }, faults = h => barFaults({ recipes: rec, bar, head: h || head }).join();
  const reads = readsBy(ranker()), ai = { blind: true, numbers: numbers(reads), verdict: 'advisory-pass', reads, renders: { v1: { sha256: 's1' } } };
  const pairs = kaiPairs(Math.ceil(KAI.share * KAI.pairs)), kai = { judge: 'kai', blind: true, recipe_sha: recipeSha('ricksclips'), renders: { v1: 's1' }, pipeline: { v1: { sha: 'abc', hash: 'p1' }, bare: { sha: 'abc', hash: 'p1' } }, pairs, numbers: kaiNumbers(pairs), verdict: 'default' };
  const write = (r, f = 'ricksclips.kai.json') => fs.writeFileSync(path.join(bar, f), JSON.stringify(r));
  put('candidate'); assert.equal(faults(), '');
  write(ai, 'ricksclips.json'); put('default'); assert.match(faults(), /no Kai row .*an AI read never sets default/, 'a passing AI row alone');
  write(kai); assert.equal(faults(), '');
  assert.match(faults({ pipeline: 'p2' }), /v1 built at abc, bare built at abc; the pipeline is not HEAD's/);
  write({ ...kai, pipeline: { ...kai.pipeline, bare: { sha: 'old', hash: 'p0' } } }); assert.match(faults(), /\(bare built at old;/, 'v1 and bare from two pipelines');
  put('default', { version: 2 }); write(kai); assert.match(faults(), /recipe or its look changed/);
  put('default');
  write({ ...kai, numbers: { ...kai.numbers, v1_vs_bare: { ...kai.numbers.v1_vs_bare, v1: KAI.pairs } } }); assert.match(faults(), /Kai row's numbers .* hand edit/);
  const flipped = pairs.map(p => (p.id === 'b0' ? { ...p, picked: 'right' } : p));
  write({ ...kai, pairs: flipped, numbers: kaiNumbers(flipped) });
  assert.match(faults(), /Kai row's verdict default is not its picks' candidate[\s\S]*status default but Kai's picks give candidate/);
  write({ ...kai, pairs: [{ ...pairs[0], picked: undefined }, ...pairs.slice(1)] }); assert.match(faults(), /has no pick/);
  write({ ...kai, judge: 'sonnet' }); assert.match(faults(), /not Kai's blind picks/);
  write({ ...ai, numbers: { ...ai.numbers, discrimination: 0.5 } }, 'ricksclips.json'); write(kai); assert.match(faults(), /AI bar row's numbers .* hand edit/);
  write({ ...kai, renders: { v1: 'other' } }); assert.match(faults(), /picks of other renders than the AI bar row holds/); write(kai);
  put('candidate'); write({ ...kai, pairs: flipped, numbers: kaiNumbers(flipped), verdict: 'candidate', pipeline: {} }); write(ai, 'ricksclips.json');
  assert.equal(faults(), '', 'a stale candidate row blocks nothing');
});

test('kept mp4s: a missing file is UNMEASURED, a changed one a fault, the judged one passes', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-kept-')), bar = path.join(d, 'bar'), kept = path.join(d, 'kept');
  fs.mkdirSync(bar); fs.mkdirSync(kept);
  fs.writeFileSync(path.join(bar, 'x.json'), JSON.stringify({ kept: 'pro:films/bar-x', renders: { v1: { file: 'v1.mp4', sha256: sha('v1') }, bare: { file: 'bare.mp4', sha256: sha('bare') } } }));
  fs.writeFileSync(path.join(bar, 'x.script.json'), '{}'); fs.writeFileSync(path.join(bar, 'x.kai.json'), '{}');
  const rec = path.join(d, 'recipes'); fs.mkdirSync(rec);
  const status = s => fs.writeFileSync(path.join(rec, 'x.json'), JSON.stringify({ status: s }));
  status('candidate');
  assert.deepEqual(keptFaults(undefined, { bar, recipes: rec }).unmeasured.length, 2);
  assert.deepEqual(keptFaults(kept, { bar, recipes: rec }).blocking, [], 'a candidate\'s absent mp4s block nothing');
  status('default');
  assert.equal(keptFaults(kept, { bar, recipes: rec }).blocking.length, 2, 'a default recipe\'s absent mp4s block');
  assert.equal(keptFaults(undefined, { bar, recipes: rec }).blocking.length, 0, 'no --kept: nothing to measure against');
  fs.writeFileSync(path.join(kept, 'v1.mp4'), 'v1'); fs.writeFileSync(path.join(kept, 'bare.mp4'), 'bare?');
  const K = keptFaults(kept, { bar, recipes: rec });
  assert.deepEqual([K.unmeasured, K.faults.length, K.blocking], [[], 1, []]);
  assert.match(K.faults[0], /bare/);
});

test('the bar rule in formats/README.md is the one the code applies', () => {
  assert.equal(ruleBlock(), rule(), 'run: node styles/stick-man/tools/run/recipebar.mjs readme');
  assert.match(rule(), new RegExp(`at least ${RULE.ladder} of at least ${RULE.minSheets}`));
  assert.match(rule(), new RegExp(`Kai picks v1 over bare in at least ${KAI.share} of at least ${KAI.pairs} pairs`));
});

test('the repo\'s recipes pass the bar check', () => assert.deepEqual(barFaults(), []));
