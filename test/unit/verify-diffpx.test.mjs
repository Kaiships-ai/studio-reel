import test from 'node:test';
import assert from 'node:assert/strict';
import { diffRgba } from '../../.claude/skills/verify/diffpx.mjs';

const px = (...p) => Uint8ClampedArray.from(p.flat());

test('identical buffers differ in 0 pixels', () => {
  const a = px([1, 2, 3, 255], [9, 9, 9, 255]);
  assert.deepEqual(diffRgba(a, px([1, 2, 3, 255], [9, 9, 9, 255])), { px: 0, of: 2, maxDelta: 0, meanDelta: 0 });
});

test('two different pictures count each changed pixel once, with the largest step', () => {
  const r = diffRgba(px([0, 0, 0, 255], [10, 10, 10, 255], [0, 0, 0, 255]), px([255, 0, 0, 255], [10, 10, 10, 255], [0, 0, 1, 255]));
  assert.deepEqual(r, { px: 2, of: 3, maxDelta: 255, meanDelta: 128 });
});

test('buffers of different size are reported as -1', () => {
  assert.equal(diffRgba(px([0, 0, 0, 255]), px([0, 0, 0, 255], [0, 0, 0, 255])).px, -1);
});
