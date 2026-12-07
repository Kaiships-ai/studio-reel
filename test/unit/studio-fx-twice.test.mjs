import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyWorld } from '../../styles/stick-man/studio/world.js';

const F0 = JSON.parse(readFileSync(new URL('../../films/bulls-allout/film.json', import.meta.url)));

test('adding the same effect twice on one frame leaves one effect and one fire beat', () => {
  for (const fx of ['dust', 'smoke']) {
    const F = structuredClone(F0), f = F.acts[0].frames[0] + 3;
    applyWorld(F, { kind: 'fxAdd', act: 0, fx, f, who: null });
    const once = structuredClone(F.acts[0]);
    applyWorld(F, { kind: 'fxAdd', act: 0, fx, f, who: null });
    assert.deepEqual(F.acts[0], once, fx);
  }
});

test('a smoke added at a new frame still gets its own fire beat', () => {
  const F = structuredClone(F0), [f0] = F.acts[0].frames, n0 = (F.acts[0].beats || []).length;
  applyWorld(F, { kind: 'fxAdd', act: 0, fx: 'smoke', f: f0 + 3, who: null });
  applyWorld(F, { kind: 'fxAdd', act: 0, fx: 'smoke', f: f0 + 5, who: null });
  assert.equal(F.acts[0].beats.length, n0 + 2);
});
