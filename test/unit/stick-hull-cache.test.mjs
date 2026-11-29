// An ink hull made again from the same source (engine/cast.js hullGeo) is the hull made the first time, drawn from the same
// number of Math.random calls (a page's AO noise comes from what is left: test/unit/stick-sheet-random.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, recordingDocument } from './look-fingerprint.mjs';

globalThis.document = recordingDocument();
const THREE = await import('three'), { hullGeo, INK_T } = await import(pathToFileURL(join(ROOT, 'styles/stick-man/engine/cast.js')).href);
const draws = fn => { const r = Math.random; let n = 0; Math.random = () => { n++; return r(); }; try { return [fn(), n]; } finally { Math.random = r; } };
const dump = g => JSON.stringify([g.constructor.name, g.type, g.parameters, g.boundingBox, g.boundingSphere, Object.entries(g.attributes).map(([k, a]) => [k, a.itemSize, a.normalized, [...a.array]]), g.index && [...g.index.array], g.groups, g.drawRange, g.name, g.userData]);

test('the same source gives the same hull, a new object each time, from as many random draws', () => {
  for (const src of [new THREE.SphereGeometry(0.2, 12, 8), new THREE.BoxGeometry(0.3, 0.2, 0.1)]) {
    const [a, b] = [hullGeo(src, INK_T), hullGeo(src, INK_T)];
    assert.equal(dump(b), dump(a), `the same ${src.type} hull`);
    assert.ok(b instanceof src.constructor, `a ${src.type}'s hull is a ${src.type}, as a fresh one is (quay/stage.js headBall, engine/solids.js read it)`);
  }
  const src = new THREE.CylinderGeometry(0.1, 0.12, 0.4, 13, 3); src.name = 'tube'; src.userData.k = 1;
  const [a, na] = draws(() => hullGeo(src, INK_T)), [b, nb] = draws(() => hullGeo(src, INK_T));
  assert.equal(dump(b), dump(a), 'the same hull');
  assert.equal(nb, na, 'as many Math.random draws as making it');
  assert.notEqual(b, a); assert.notEqual(b.attributes.position.array, a.attributes.position.array, 'its own arrays');
  b.attributes.position.array[0] += 1; assert.equal(dump(hullGeo(src, INK_T)), dump(a), 'a hull changed after it was handed out changes no later one');
  const moved = src.clone(); moved.attributes.position.array[4] += 1e-3;
  assert.notEqual(dump(hullGeo(moved, INK_T)), dump(a), 'control: a moved vertex is another hull');
  assert.notEqual(dump(hullGeo(src, INK_T * 0.7)), dump(a), 'control: another width is another hull');
  const grouped = src.clone(); grouped.clearGroups(); assert.notEqual(dump(hullGeo(grouped, INK_T)), dump(a), 'control: other groups');
  assert.equal(b.userData, src.userData, 'its source\'s userData, the same object, as a fresh hull has it'); assert.equal(a.userData, src.userData);
  const other = src.clone(); other.userData = { k: 2, f: () => 1 }; other.name = 'other'; const c = hullGeo(other, INK_T);
  assert.equal(c.userData, other.userData, 'the same arrays from another source: that source\'s userData'); assert.equal(c.name, 'other');
  const circ = src.clone(); circ.userData = {}; circ.userData.self = circ.userData; assert.equal(hullGeo(circ, INK_T).userData, circ.userData, 'a userData JSON cannot write is no trouble');
});
