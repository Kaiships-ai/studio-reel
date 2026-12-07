// tier: heavy (~125 s)
// Part 2 of 3: edits that change no stamp, and the limit. Part of the stamp control (hair-stamp.mjs on a copy of the repo, hair-stamp-copy.mjs), split out of stick-hair-body.test.mjs
// so each file fits test/tier.mjs's 480 s: a style's geometry or a clip's keys move their rows' stamps only, the limit, the torso's
// triangles and the verdict code every row, a renamed function or a comment none. The seconds are an estimate (CI 07/12: 283 s as one file).
import test from 'node:test';
import assert from 'node:assert/strict';
import { stampCopy } from './hair-stamp-copy.mjs';

test('control (2/3): a renamed function and a comment move no stamp; the limit moves every row', () => {
  const { base, moved, done } = stampCopy();
  try {
    assert.deepEqual(moved('styles/stick-man/kit/cast/hair.js', 'lerpA', 'lerpAlong'), [], 'a function renamed in hair.js');
    assert.deepEqual(moved('styles/stick-man/motion-lib/acts/Gest_NodYes_Once.js', '// A plain yes nod.', '// A plain yes nod, edited.'), [], 'a comment in a clip');
    assert.deepEqual(moved('test/unit/hair-measure.mjs', 'export const HAIR_IN_MM = 4;', 'export const HAIR_IN_MM = 5;').length, Object.keys(base).length, 'the limit changed: every row');
  } finally { done(); }
});
