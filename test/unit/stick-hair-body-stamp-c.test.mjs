// tier: heavy (~95 s)
// Part 3 of 3: the torso's triangles and the verdict code. Part of the stamp control (hair-stamp.mjs on a copy of the repo, hair-stamp-copy.mjs), split out of stick-hair-body.test.mjs
// so each file fits test/tier.mjs's 480 s: a style's geometry or a clip's keys move their rows' stamps only, the limit, the torso's
// triangles and the verdict code every row, a renamed function or a comment none. The seconds are an estimate (CI 07/12: 283 s as one file).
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
