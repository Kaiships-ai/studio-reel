// tier: heavy (~9 s)
// A scarf worn with a hoodie lies over the hoodie (Kai 29/11, hoodie + scarf: the drawstrings over the scarf, the scarf cut by
// the hoodie): no point of the scarf is inside the hoodie's jersey (hood down: nor its collar), and no drawstring hangs in front of a scarf end.
// The scarf alone is the look:sweater + scarf golden case (stick-look-golden), unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { recordingDocument } from './look-fingerprint.mjs';
globalThis.document ??= recordingDocument();
const { play } = await import('./wardrobe-measure.mjs');

const world = m => { m.updateMatrixWorld(true); const A = m.geometry.attributes.position, I = m.geometry.index?.array ?? Array.from({ length: A.count }, (_, i) => i), P = [], T = [];
  for (let i = 0; i < A.count; i++) P.push(new THREE.Vector3().fromBufferAttribute(A, i).applyMatrix4(m.matrixWorld));
  for (let t = 0; t < I.length; t += 3) T.push([P[I[t]], P[I[t + 1]], P[I[t + 2]]]); return { P, T }; };
const ray = new THREE.Ray(), q = new THREE.Vector3();
const crossings = (p, d, T) => T.filter(t => ray.set(p, d).intersectTriangle(t[0], t[1], t[2], false, q)).length;

for (const wear of [['hoodie:grey', 'scarf:mustard'], ['hoodie:grey:down', 'scarf:mustard']]) test(`${wear.join(' + ')}: the scarf lies over the jersey, the drawstrings under its ends`, async () => {
  const S = await play(wear, 'adult', 'stand', { to: 4 }); S.root.updateMatrixWorld(true);
  const hoodie = S.root.getObjectByName('hoodie'), head = S.parts.head.getWorldPosition(new THREE.Vector3()), out = p => new THREE.Vector3(p.x - head.x, 0, p.z - head.z).normalize();
  // the jersey, and hood down the collar, pad and bunch (the cloth solids with an ink hull; the hood shell and its black rim left out: they lie over the band)
  const jersey = hoodie.children.filter(m => m.isMesh && m.children.length && !m.material.isMeshBasicMaterial && m.geometry.attributes.position.count > 1000 && m.geometry.attributes.position.count < 14000).flatMap(m => world(m).T);
  const scarf = [...S.root.getObjectByName('wardrobe').children.filter(m => m.isMesh), ...S.wardrobe.drapes.map(d => d.sheet.mesh)];
  let n = 0; const inside = [];
  for (const m of scarf) for (const p of world(m).P) { n++; if (crossings(p, out(p), jersey) % 2) inside.push(p.y.toFixed(3)); }
  assert.ok(n > 400, `the scarf was measured (${n} points)`);
  // a drawstring point in front of an end: looking in toward the neck from it, it crosses both faces of the end's thin sheet
  const faults = [...(inside.length ? [`${inside.length} of ${n} scarf points inside the jersey`] : [])];
  if (wear[0].endsWith('down')) return assert.deepEqual(faults, []);
  const ends = S.wardrobe.drapes.flatMap(d => world(d.sheet.mesh).T), cords = hoodie.children.filter(m => m.isMesh && m.material.color?.r > 0.5 && m.geometry.attributes.position.count < 400).map(m => world(m).P);
  assert.equal(cords.length, 2, 'two drawstrings');
  const over = cords.flat().filter(p => crossings(p, out(p).negate(), ends) >= 2);
  if (over.length) faults.push(`${over.length} drawstring points in front of a scarf end`);
  assert.deepEqual(faults, []);
});
