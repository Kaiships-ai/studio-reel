// tier: heavy (~95 s)
import test from 'node:test';
import assert from 'node:assert/strict';
import { stampCopy } from './hair-stamp-copy.mjs';

test('control (3/3): the torso triangles and the verdict code move every row', () => {
  const { base, moved, done } = stampCopy();
  try {
    assert.deepEqual(moved('styles/stick-man/engine/cast.js', 'const g = lathe(pr, 64); g.scale(1, 1, T.depth);', 'const g = lathe(pr, 64); g.scale(1, 1, T.depth); g.index.array.reverse();').length, Object.keys(base).length, 'the torso\'s triangles rewound, its vertices kept: every row');
    assert.deepEqual(moved('styles/stick-man/tools/gates/fits_kinds.mjs', 'Math.max(-100, +x.mm.toFixed(1))', 'Math.max(-100, +x.mm.toFixed(2))').length, Object.keys(base).length, 'the verdict code (hairRows) changed: every row');
  } finally { done(); }
});
