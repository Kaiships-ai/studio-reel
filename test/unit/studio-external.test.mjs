import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffExternal } from '../../styles/stick-man/studio/external.js';

const film = () => ({ fps: 30, acts: [
  { frames: [0, 99], words: { captions: 1 }, camera: { direct: [{ why: 'a' }] }, place: { id: 'bar' } },
  { frames: [100, 199], words: { captions: 1 }, camera: { direct: [{ why: 'b' }] }, light: { sun: 1 } },
] });

test('the same film is no change, whatever the key order', () => {
  const b = film(); b.acts[0] = Object.fromEntries(Object.entries(b.acts[0]).reverse());
  assert.deepEqual(diffExternal(b, film()), { reload: false, edited: [], cams: [] });
});

test('a camera key edit names only its act and rebuilds nothing', () => {
  const n = film(); n.acts[1].camera.edit = { b: { size: 'wide' } };
  assert.deepEqual(diffExternal(n, film()), { reload: false, edited: [], cams: [1] });
});

test('a place edit names only its act as edited, not as a camera change', () => {
  const n = film(); n.acts[0].place = { id: 'roof' };
  assert.deepEqual(diffExternal(n, film()), { reload: false, edited: [0], cams: [] });
});

test('an act count, header, words or direct camera change needs a reload', () => {
  const head = film(); head.fps = 24; assert.equal(diffExternal(head, film()).reload, true);
  const words = film(); words.acts[0].words = { captions: 2 }; assert.equal(diffExternal(words, film()).reload, true);
  const direct = film(); direct.acts[1].camera.direct = []; assert.equal(diffExternal(direct, film()).reload, true);
  const fewer = film(); fewer.acts.pop(); assert.equal(diffExternal(fewer, film()).reload, true);
});
