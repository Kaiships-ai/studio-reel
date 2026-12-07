import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePlan, SIZES } from '../../styles/stick-man/tools/run/studiomake.mjs';

const F = { acts: [{ frames: [0, 90] }, { frames: [90, 2009] }] };

test('makePlan: each size renders at exactly its frame size, the whole film by default', () => {
  const sizes = { '1080p': [1080, 1920], '720p': [720, 1280], '480p': [480, 854], '360p': [360, 640] };
  for (const [k, [w, h]] of Object.entries(sizes)) {
    const p = makePlan(F, { size: k });
    assert.deepEqual([p.w, p.h, p.range, p.whole], [w, h, [0, 2009], true], k);
  }
  assert.deepEqual(Object.keys(SIZES).sort(), Object.keys(sizes).sort());
});

test('makePlan: only 1080p records Kai\'s go for the full-quality render', () => {
  assert.equal(makePlan(F, { size: '1080p' }).kaiOk, true);
  for (const k of ['720p', '480p', '360p']) assert.ok(!makePlan(F, { size: k }).kaiOk, k);
});

test('makePlan: a moment is its own frames inside the film, whole numbers only', () => {
  const p = makePlan(F, { size: '720p', range: [300, 449] });
  assert.deepEqual([p.range, p.whole], [[300, 449], false]);
  for (const bad of [[-1, 10], [10, 2010], [20, 10], [1.5, 9], ['0; id', 9], [0], 'x'])
    assert.throws(() => makePlan(F, { range: bad }), /whole frames inside/, JSON.stringify(bad));
  assert.throws(() => makePlan(F, { size: '4k' }), /not one of/);
});
