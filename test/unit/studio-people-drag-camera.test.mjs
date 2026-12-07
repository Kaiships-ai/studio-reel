import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { dragTrack } from '../../styles/stick-man/studio/people.js';

const size = [540, 960], aim = (c, pos, at, fov) => { c.fov = fov; c.position.set(...pos); c.lookAt(...at); c.updateProjectionMatrix(); c.updateMatrixWorld(true); };

test('a drag measures against the camera of the press, not the one a background draw leaves on the stage', () => {
  const live = new PerspectiveCamera(30, size[0] / size[1], 0.1, 100);
  aim(live, [0.4, 1.6, 6], [0, 1, 0], 30);
  const track = dragTrack(live, size, [0, 0], [270, 480]), at = track([356, 480]);
  aim(live, [40, 3, -25], [10, 0, 5], 70);
  const later = track([356, 480]);
  assert.deepEqual(later, at);
  assert.ok(Math.abs(at[0]) < 1 && Math.abs(at[0]) > 0.05, JSON.stringify(at));
});
