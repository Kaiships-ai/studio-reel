// tier: heavy (~125 s)
// Part 1 of 3: the copy stamps as the repo does; a style's lift and a clip's key move their rows only. Part of the stamp control (hair-stamp.mjs on a copy of the repo, hair-stamp-copy.mjs), split out of stick-hair-body.test.mjs
// so each file fits test/tier.mjs's 480 s: a style's geometry or a clip's keys move their rows' stamps only, the limit, the torso's
// triangles and the verdict code every row, a renamed function or a comment none. The seconds are an estimate (CI 07/12: 283 s as one file).
import test from 'node:test';
import assert from 'node:assert/strict';
import { hairStamps } from './hair-stamp.mjs';
import { STYLES, CLIPS, stampCopy } from './hair-stamp-copy.mjs';

const NOW = await hairStamps({ styles: STYLES, clips: CLIPS });

test('control (1/3): the copy stamps as the repo does; a style geometry and a clip key move their own rows stamps only', () => {
  const { base, moved, done } = stampCopy();
  try {
    assert.deepEqual(Object.fromEntries(Object.keys(base).map(k => [k, NOW[k]])), base, 'the copy stamps as the repo does');
    assert.deepEqual(moved('styles/stick-man/kit/cast/hair.js', 'lift: 0.050, tips: 0.050, part: 0.17', 'lift: 0.060, tips: 0.050, part: 0.17'),
      ['hair|side|Gest_NodYes_Once', 'hair|side|Idle_LookAround_Loop'], 'side\'s locks lifted: side\'s rows only');
    assert.deepEqual(moved('styles/stick-man/motion-lib/acts/Gest_NodYes_Once.js', 'tilt: 0.2 }', 'tilt: 0.3 }'),
      ['hair|crop|Gest_NodYes_Once', 'hair|side|Gest_NodYes_Once'], 'the nod\'s tilt changed: the nod\'s rows only');
  } finally { done(); }
});
