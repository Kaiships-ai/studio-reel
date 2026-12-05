import test from 'node:test';
import assert from 'node:assert/strict';
import { blankFrames } from '../../tools/run/picturecheck.mjs';

const stats = frames => frames.map(([lo, hi], i) => `frame:${i}\nlavfi.signalstats.YMIN=${lo}\nlavfi.signalstats.YMAX=${hi}\n`).join('');

test('a black clip fails, a clip with a picture passes', () => {
  assert.equal(blankFrames(stats(Array(60).fill([16, 16]))).fail, true);
  assert.equal(blankFrames(stats(Array(60).fill([18, 230]))).fail, false);
});

test('a short fade from black passes, a clip mostly one flat colour fails, no frames fails', () => {
  assert.equal(blankFrames(stats([...Array(10).fill([16, 16]), ...Array(50).fill([20, 200])])).fail, false);
  assert.equal(blankFrames(stats([...Array(40).fill([120, 125]), ...Array(20).fill([20, 200])])).fail, true);
  assert.equal(blankFrames('').fail, true);
});
