// tier: heavy (~125 s)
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
