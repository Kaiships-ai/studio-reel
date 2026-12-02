// The prop taste judge (styles/stick-man/tools/gates/tastejudge.mjs): its labels are Kai's own words with a fixed
// held-out split, and its agreement numbers are recomputed offline from the stored verdicts and features (no network).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { FIX, HELD_SHARE, loadLabels, split, scoreAll, featuresOf, fitStump, agreement } from '../../styles/stick-man/tools/gates/tastejudge.mjs';

const labels = loadLabels();

test('every label quotes Kai, names its source and pins its picture; no private path in the fixtures', () => {
  assert.ok(labels.length >= 20, `${labels.length} labels`);
  for (const l of labels) {
    assert.match(l.verdict, /^(like|dislike)$/, l.id);
    assert.match(l.quote, /Kai/, l.id);
    assert.match(l.quote, /"[^"]{3,}"/, `${l.id} carries Kai's words in quotes`);
    assert.ok(l.source && !l.source.startsWith('/'), l.id);
    assert.match(l.sha256, /^[0-9a-f]{64}$/, l.id);
  }
  assert.equal(new Set(labels.map((l) => l.id)).size, labels.length, 'ids are unique');
  for (const f of readdirSync(FIX)) assert.doesNotMatch(readFileSync(join(FIX, f), 'utf8'), /\/Users\/|\/home\//, f);
});

test('the stored split is the seeded one, and at least 30 % of each verdict is held out', () => {
  const s = split(labels);
  for (const l of labels) assert.equal(l.split, s[l.id], l.id);
  for (const v of ['like', 'dislike']) {
    const of = labels.filter((l) => l.verdict === v);
    assert.ok(of.filter((l) => l.split === 'held').length >= HELD_SHARE * of.length, v);
  }
});

test('the agreement table recomputed from the stored verdicts and features', () => {
  const t = Object.fromEntries(scoreAll().map((r) => [r.approach, r]));
  const got = Object.fromEntries(Object.entries(t).map(([a, r]) => [a, [r.held.right, r.held.n, r.dev.right, r.dev.n]]));
  assert.deepEqual(got, EXPECTED);
  assert.equal(t.stump.rule, STUMP_RULE);
});

test('a control: flipping one held-out verdict moves the held-out number by one', () => {
  const t0 = scoreAll().find((r) => r.approach === 'stump').held.right;
  const held = labels.find((l) => l.split === 'held');
  const flipped = labels.map((l) => (l === held ? { ...l, verdict: l.verdict === 'like' ? 'dislike' : 'like' } : l));
  const t1 = scoreAll({ labels: flipped }).find((r) => r.approach === 'stump').held.right;
  assert.equal(Math.abs(t1 - t0), 1);
});

test('features and the stump on known pictures', () => {
  const black = Buffer.alloc(72 * 128 * 3), white = Buffer.alloc(72 * 128 * 3, 255);
  assert.equal(featuresOf(black).luma, 0);
  assert.equal(featuresOf(white).luma, 255);
  assert.equal(featuresOf(white).detail, 0);
  const rows = [10, 20, 80, 90].map((luma, i) => ({ x: { luma, sat: 0, colourful: 0, detail: 0, edges: 0, contrast: 0 }, y: i > 1 ? 1 : 0 }));
  const s = fitStump(rows);
  assert.deepEqual([s.f, s.dir, s.t, s.ok], ['luma', '>', 50, 4]);
  const parts = { a: 'held', b: 'held' }, L = [{ id: 'a', verdict: 'like' }, { id: 'b', verdict: 'dislike' }];
  assert.deepEqual(agreement(L, parts, { a: 'like' }, 'held'), { n: 2, right: 1, pct: 50, tp: 1, fn: 0, fp: 0, tn: 0, missing: 1 });
});

// pinned from `node styles/stick-man/tools/gates/tastejudge.mjs score` (held right, held n, dev right, dev n)
const EXPECTED = {
  stump: [6, 8, 13, 14],
  rubric: [8, 8, 13, 14],
  fewshot: [8, 8, 13, 14],
  'rubric-repeat': [7, 8, 13, 14],
  'baseline: always like': [5, 8, 9, 14],
};
const STUMP_RULE = 'luma > 64.253';
