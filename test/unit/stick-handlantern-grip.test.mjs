// The hand lantern's grip (p1q L2 review, 02/12). The fits row hand|handLantern|adult|hand (tools/gates/fits_kinds.mjs hands(),
// engine/grip.js) measures the air between the fist's drawn edge and the nearest drawn surface of the prop. The engine snaps
// the prop's grip socket onto the hand, so the fist always touches the prop wherever the socket sits on it: the row cannot
// see a socket set 2-4.8 cm off the bail (review probe; only +20 cm failed). Until the gate measures the socket against the part
// meant to be held (RESULT.md root-fix row), this file (1) pins the lantern's socket to the top of its bail, and (2) keeps
// the blind spot visible: the row still passes with the socket 2 cm off. When the gate learns to see it, (2) fails: flip it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// the same no-op canvas tools/gates/motionlib.mjs gives the headless rig (the fits measure below runs on it)
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (t[k] = k === 'measureText' ? () => ({ width: 10 }) : /^create(Linear|Radial)Gradient$|^createPattern$/.test(String(k)) ? () => ({ addColorStop() {} })
  : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ width: 1, height: 1, style: {}, getContext: () => ctx, addEventListener() {}, toDataURL: () => '' });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { BUILD } = await import('../../styles/stick-man/kit/cast/handprops.js');

// the top of the bail: the highest point of its wire's centre line (the torus the fist closes on, its ink hull left out)
function bailTop() {
  const g = BUILD.handLantern(); let top = null;
  for (const o of g.children) if (o.isMesh && o.geometry.type === 'TorusGeometry') top = new THREE.Vector3(o.position.x, o.position.y + o.geometry.parameters.radius, o.position.z);
  return { g, top };
}

test('hand lantern: its grip socket sits on the top of its bail (within 5 mm)', () => {
  const { g, top } = bailTop(); assert.ok(top, 'a bail');
  const d = new THREE.Vector3(...g.userData.grip).distanceTo(top);
  assert.ok(d <= 0.005, `grip ${g.userData.grip} is ${(100 * d).toFixed(1)} cm off the bail top ${top.toArray().map(v => v.toFixed(3))}`);
  // control: the review's +2 cm socket fails this check
  assert.ok(new THREE.Vector3(...g.userData.grip).add(new THREE.Vector3(0, 0.02, 0)).distanceTo(top) > 0.005);
});

test('blind spot (tracked): the fits hand row passes the lantern with its socket 2 cm off the bail', async () => {
  const { hands } = await import('../../styles/stick-man/tools/gates/fits_kinds.mjs'), make = BUILD.handLantern;
  BUILD.handLantern = () => { const g = make(); g.userData.grip = [g.userData.grip[0], g.userData.grip[1] + 0.02, g.userData.grip[2]]; return g; };
  try {
    const R = await hands(['handLantern']), adult = R.rows.find(r => r.pair === 'hand|handLantern|adult|hand');
    assert.equal(adult.verdict, 'pass', 'the gate now sees a 2 cm socket offset: turn this into a must-fail control (RESULT.md root-fix row)');
  } finally { BUILD.handLantern = make; }
});
