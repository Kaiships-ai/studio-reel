import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edSig, setWordTimes, setTypedCaptions } from '../../styles/stick-man/engine/framecache.js';

const fj = { acts: [{ frames: [0, 100], words: { captions: { size: 'L' } } }] };

test('a kept frame is not shown after a line is read again: new word times give another signature', () => {
  const before = edSig(fj, 10);
  setWordTimes([{ t0: 1, t1: 1.4 }, { t0: 1.5, t1: 2 }]); const a = edSig(fj, 10);
  setWordTimes([{ t0: 1, t1: 1.4 }, { t0: 1.6, t1: 2.1 }]); const b = edSig(fj, 10);
  assert.notEqual(before, a); assert.notEqual(a, b);
  setWordTimes([{ t0: 1, t1: 1.4 }, { t0: 1.5, t1: 2 }]); assert.equal(edSig(fj, 10), a);
  setWordTimes([]);
});

test('a caption being typed shows at once: its text is part of the signature until it is saved', () => {
  const saved = edSig(fj, 10);
  setTypedCaptions({ size: 'L', text: { hello: 'hullo' } });
  assert.notEqual(edSig(fj, 10), saved);
  setTypedCaptions(null);
  assert.equal(edSig(fj, 10), saved);
});
