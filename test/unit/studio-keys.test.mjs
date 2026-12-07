import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyEdits, splitShot, shotsOf } from '../../styles/stick-man/engine/camedit.js';
import { createCaptions } from '../../styles/stick-man/engine/captions.js';

const row = (f, why) => ({ at: { f }, why, cam: { pos: [3, 0, 1], aim: [0, 0, 1], focus: [0, 0, 1], lens: 30 } });
const act = () => ({ camera: { edit: { a: { size: 'close' } }, direct: [0, 1, 2, 3, 4].map(f => row(f, 'a')) } });

test('a key added at the playhead splits the shot there and the picture rows stay the same', () => {
  const A = act(), before = JSON.stringify(A.camera.direct.map(r => r.cam));
  const r = splitShot(A, 3);
  assert.deepEqual(shotsOf(A.camera.direct).map(s => [s.why, s.f0, s.f1]), [['a', 0, 2], ['a @3', 3, 4]]);
  assert.equal(JSON.stringify(A.camera.direct.map(r => r.cam)), before);
  assert.deepEqual(A.camera.edit['a @3'], { size: 'close' });
  assert.equal(r.why, 'a @3');
});

test('no key is added where one already starts or outside a hand camera', () => {
  const A = act();
  assert.equal(splitShot(A, 0), null);
  assert.equal(splitShot({ camera: {} }, 2), null);
  assert.equal(splitShot(A, 99), null);
});

test('the lens edit sets the lens of every row of the shot and nothing else', () => {
  const A = act(), rows = applyEdits(A.camera.direct, { a: { lens: 60 } });
  assert.deepEqual(rows.map(r => r.cam.lens), [60, 60, 60, 60, 60]);
  assert.deepEqual(rows[2].cam.pos, A.camera.direct[2].cam.pos);
});

test('a follow caption sits under the lead head, and the centre caption does not move with it', () => {
  globalThis.document = { createElement: () => ({ getContext: () => ({ measureText: () => ({ width: 300 }), clearRect() {}, save() {}, restore() {}, translate() {}, scale() {}, strokeText() {}, fillText() {} }) }) };
  const words = [{ line: 'L1', i: 0, word: 'hello', t0: 0, t1: 0.5 }], cap = createCaptions({ words, lines: ['L1'], fps: 30, width: 540, height: 960 });
  const centre = cap.boxAt(3);
  cap.follow([100, 300]); cap.set({ place: 'follow' });
  const f = cap.boxAt(3);
  assert.ok(f.box[1] < centre.box[1], 'higher on the frame than the centre caption');
  assert.ok(f.box[0] < centre.box[0], 'further left than the centre caption');
  cap.set({ place: 'center' });
  assert.deepEqual(cap.boxAt(3), centre);
});
