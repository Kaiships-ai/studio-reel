// layergate (P1q world r2): the layer count from a frame's depth bands, on frames measured by voidpass.html (01/12), and the
// camera's shots and drift from its pose per frame
import test from 'node:test'; import assert from 'node:assert/strict';
import { layerCount, shotsOf, BANDS } from '../../styles/stick-man/tools/gates/layergate.mjs';

test('layer count: a measured rick-like frame has 3, the A1 floating room and an open frame with nothing near do not', () => {
  assert.deepEqual(BANDS, { near: 0.03, mid: 0.05, far: 0.20 }, 'the limits written before the first measure');
  // r2-final f300 (ruins: a lamp at the lens, the lead, the scaffolded block behind)
  assert.equal(layerCount({ near: 0.1367, mid: 0.3137, far: 0.2327 }), 3);
  // ow3-whatif f318 and f324 (A1 0:10, the room floating on a purple void): only the room
  assert.equal(layerCount({ near: 0, mid: 0.24, far: 0.002 }), 1);
  assert.equal(layerCount({ near: 0, mid: 0.2154, far: 0.0003 }), 1);
  // cast r1 f900 (the neon street, nothing at the lens)
  assert.equal(layerCount({ near: 0, mid: 0.4156, far: 0.4713 }), 2);
  assert.equal(layerCount(null), null);
});

test('shots and drift: a jump is a cut, a run of jumps is one transition, a held camera does not drift', () => {
  const eye = (x, y = -3, fx = 0, fy = 1) => [x, y, 1.3, fx, fy, 0];
  const held = Array.from({ length: 30 }, (_, f) => ({ f, eye: eye(0) }));
  const push = Array.from({ length: 30 }, (_, f) => ({ f: 30 + f, eye: eye(5, -3 + f * 0.01) }));
  const S = shotsOf([...held, ...push]);
  assert.equal(S.length, 2); assert.equal(S[0].drift, false); assert.equal(S[1].drift, true);
  const whip = [0, 1, 2].map(k => ({ f: 60 + k, eye: eye(10 + k) }));   // three jumping frames, then a shot
  const after = Array.from({ length: 20 }, (_, f) => ({ f: 63 + f, eye: eye(20, -3 + f * 0.01) }));
  assert.equal(shotsOf([...held, ...whip, ...after]).length, 2, 'the whip joins the shot after it');
});
