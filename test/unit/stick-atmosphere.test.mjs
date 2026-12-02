// kit/look/atmosphere.js (p1q L2): the air is a function of the seed and the frame (the same seed draws the same motes, rain
// and smoke, another seed others; three's own uuids aside, it draws from engine/rng.js only), it adds nothing when nothing is asked, and a carried lamp's pool is there only while the
// lamp is shown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import fs from 'node:fs';

const ctx = new Proxy({}, { get: (_, k) => k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const { atmosphere } = await import('../../styles/stick-man/kit/look/atmosphere.js');

const ALL = { dust: { box: [[-1, -1, 0], [1, 1, 2]], n: 40 }, rain: { box: [[-2, -2, 0], [2, 2, 4]], n: 60 }, smoke: [{ at: [0, 0, 0], n: 5 }] };
// every position the air drew at frame f, flattened
function draw(seed, f) {
  const scene = new THREE.Scene(), air = atmosphere(scene, { seed, ...ALL }); air.update(f); scene.updateMatrixWorld(true); const out = [];
  air.root.traverse(o => { if (o.geometry?.attributes?.position && (o.isPoints || o.isLineSegments)) out.push(...o.geometry.attributes.position.array); if (o.isSprite) out.push(o.position.x, o.position.y, o.position.z, o.material.opacity); });
  return out;
}

test('atmosphere: the same seed and frame draw the same air; another seed or frame draws other air', () => {
  const a = draw(7, 30), b = draw(7, 30);
  assert.ok(a.length > 300, `${a.length} numbers drawn`);
  assert.deepEqual(a, b);
  assert.notDeepEqual(draw(8, 30), a, 'another seed');
  assert.notDeepEqual(draw(7, 31), a, 'another frame');
  const s = new THREE.Scene(), air = atmosphere(s, { seed: 7, ...ALL }); air.update(90); air.update(30); s.updateMatrixWorld(true);
  const c = []; air.root.traverse(o => { if (o.geometry?.attributes?.position && (o.isPoints || o.isLineSegments)) c.push(...o.geometry.attributes.position.array); if (o.isSprite) c.push(o.position.x, o.position.y, o.position.z, o.material.opacity); });
  assert.deepEqual(c.slice(0, 120 + 360), a.slice(0, 120 + 360), 'a frame drawn after another is the same as drawn first (no running state)');
});

test('atmosphere: nothing asked adds nothing but its empty group; its draws come from engine/rng.js, never Math.random', () => {
  const s = new THREE.Scene(), air = atmosphere(s, {}); air.update(12);
  assert.equal(air.root.children.length, 0); assert.equal(s.children.length, 1);
  const src = fs.readFileSync(new URL('../../styles/stick-man/kit/look/atmosphere.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '');
  assert.ok(!/Math\.random/.test(src), 'atmosphere.js calls Math.random'); assert.match(src, /import \{ rng \} from '#engine\/rng\.js'/);
});

test('atmosphere: a carried lamp has its pool on the ground while shown, none when hidden', () => {
  const s = new THREE.Scene(), hand = new THREE.Group(), lamp = new THREE.Group(); hand.position.set(1.5, 0.8, -2); lamp.userData.lamp = { r: 1.4 }; hand.add(lamp); s.add(hand);
  const air = atmosphere(s, { lamps: { ground: 0.02 } }), pools = () => air.root.children.filter(d => d.visible);
  air.update(0); assert.equal(pools().length, 1); const d = pools()[0];
  assert.ok(Math.abs(d.position.x - 1.5) < 1e-9 && Math.abs(d.position.z + 2) < 1e-9 && Math.abs(d.position.y - 0.026) < 1e-9, `${d.position.toArray()}`);
  hand.visible = false; air.update(1); assert.equal(pools().length, 0, 'a hidden lamp lays no pool');
});
