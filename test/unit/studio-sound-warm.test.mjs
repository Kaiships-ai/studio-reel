import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preview, warm } from '../../styles/stick-man/studio/sound.js';

test('selecting a sound fetches it without playing it; Preview then plays it from the kept copy', async () => {
  const played = [], fetched = [];
  globalThis.fetch = async u => { fetched.push(u); return { ok: true, blob: async () => 'wav' }; };
  globalThis.URL.createObjectURL = () => 'blob:x';
  globalThis.Audio = class { constructor(u) { this.u = u; } play() { played.push(this.u); return Promise.resolve(); } };
  warm('ting'); await new Promise(r => setTimeout(r, 10));
  assert.equal(fetched.length, 1); assert.deepEqual(played, [], 'nothing is heard');
  await preview('ting');
  assert.deepEqual(played, ['blob:x']); assert.equal(fetched.length, 1, 'Preview does not fetch again');
});
