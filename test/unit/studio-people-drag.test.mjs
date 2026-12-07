import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dragDelta, grabHeight } from '../../styles/stick-man/studio/people.js';
import { projUV } from '../../styles/stick-man/engine/camproj.js';

const cam = { pos: [0.4, -6, 1.6], aim: [0, 0, 1], lens: 50 }, aspect = 9 / 16;
const o = [cam.pos[0], cam.pos[2], -cam.pos[1]];
const dir = q => [q[0] - o[0], q[2] - o[1], -q[1] - o[2]];

test('a point grabbed at chest height follows the cursor, not the ground behind it', () => {
  const q = [0.1, 0.2, 1.2], moved = [q[0] + 0.3, q[1], q[2]];
  const d = dragDelta(o, dir(q), dir(moved), [0.1, 0.2]);
  assert.ok(Math.abs(d[0] - 0.3) < 0.005 && Math.abs(d[1]) < 0.005, JSON.stringify(d));
  const px = p => projUV(cam, p, aspect).map((v, i) => v * [540, 960][i]);
  const after = px([q[0] + d[0], q[1] + d[1], q[2]]), cursor = px(moved);
  assert.ok(Math.hypot(after[0] - cursor[0], after[1] - cursor[1]) < 1);
});

test('the grab height is the height of the point under the cursor', () => {
  const h = grabHeight(o, dir([0.1, 0.2, 1.2]), [0.1, 0.2]);
  assert.ok(Math.abs(h - 1.2) < 0.01, String(h));
  assert.ok(Math.abs(grabHeight(o, dir([0.1, 0.2, 0]), [0.1, 0.2])) < 0.01);
});
