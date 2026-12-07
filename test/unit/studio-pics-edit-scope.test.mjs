// tier: fast
import test from 'node:test';
import assert from 'node:assert/strict';
import { picKey, picPlan, restamp, momentFrame } from '../../styles/stick-man/engine/picsig.js';

const acts = n => Array.from({ length: n }, (_, i) => ({ name: 'a' + i, frames: [i * 300, i * 300 + 299], fps: 30, light: 'day' }));
const film = a => ({ acts: a });
const cards = fj => [{ f: 0, poster: true }, ...fj.acts.map((a, i) => ({ f: momentFrame(a.frames[0], a.frames[1] + 1), m: i }))].map(p => ({ ...p, key: picKey(fj, p.f), on: true, exact: true, rough: false }));
const actAt = f => Math.min(5, Math.floor(f / 300));

test('a light edit on act 2 restamps only the cards of act 2', () => {
  const fj = film(acts(6)), pics = cards(fj), before = pics.map(p => p.key);
  const fj2 = film(acts(6)); fj2.acts[2].light = 'night';
  const stale = restamp(fj2, pics);
  assert.deepEqual(stale.map(p => p.m), [2]);
  assert.deepEqual(pics.map((p, i) => p.key === before[i]), [true, true, true, false, true, true, true]);
});

test('an edit pass draws the playhead card first, then the act, and leaves other acts rough cards alone', () => {
  const fj = film(acts(6)), pics = cards(fj);
  pics[1].on = true; pics[1].exact = false; pics[1].rough = true;
  pics[6].exact = false; pics[6].rough = true;
  const fj2 = film(acts(6)); fj2.acts[2].light = 'night';
  const stale = restamp(fj2, pics);
  const plan = picPlan(pics, { m0: 2, a0: 2, actAt, scope: new Set(stale) });
  assert.deepEqual(plan.map(p => p.m), [2]);
  const all = picPlan(pics, { m0: 2, a0: 2, actAt });
  assert.deepEqual(all.map(p => p.m), [2, 0, 5]);
});
