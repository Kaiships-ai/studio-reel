// p1q all-out lane A3 (kit/fx/allout-*.js, kit/cast/extras-allout.js): the crowds and FX are a function of the seed and the
// frame (the same seed draws the same army, smoke and debris, another seed others), they draw only from engine/rng.js, and
// the measured pieces keep the budgets their order lines set (one soldier <= 800 triangles, the campfire <= 3000).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import fs from 'node:fs';

const ctx = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? () => ({ data: new Uint8ClampedArray(4 * 512 * 512) })
  : k === 'createRadialGradient' || k === 'createLinearGradient' || k === 'createPattern' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const K = '../../styles/stick-man/kit/';
const { army, soldierParts } = await import(K + 'fx/allout-crowd.js');
const { smokeColumn, debris, rockSlide } = await import(K + 'fx/allout-smoke.js');
const { campfire } = await import(K + 'fx/allout-fire.js');
const { BUILD } = await import(K + 'cast/handprops.js'); await import(K + 'fx/allout-props.js');
const { courtiers, bystanders, guard } = await import(K + 'cast/extras-allout.js');

// every vertex and instance a group draws, as one flat list of rounded numbers
function snap(g) {
  const out = [], m = new THREE.Matrix4(); g.updateMatrixWorld(true);
  g.traverse(o => { if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); out.push(...m.elements.map(x => +x.toFixed(4))); }
    else if (o.isMesh || o.isPoints) { out.push(...o.matrixWorld.elements.map(x => +x.toFixed(4))); const p = o.geometry.attributes.position; out.push(p.count, +p.getX(0).toFixed(4)); } });
  return out;
}
const tris = g => { let n = 0; g.traverse(o => { if (o.isMesh && o.visible && o.material?.colorWrite !== false && o.material?.blending !== THREE.AdditiveBlending) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return n; };

test('the same seed draws the same army, smoke, debris and slide at a frame; another seed another', () => {
  const make = seed => { const root = new THREE.Group();
    const A = army(root, { seed, blocks: [{ x: [-3, 3], y: [0, 6], dx: 0.9, dy: 1.4 }], banners: [[0, 3]] }); A.update(40);
    const S = smokeColumn(root, { at: [0, 0, 0], height: 20, n: 12, seed, f0: 0 }); S.update(55);
    const D = debris(root, { at: [0, 0, 0], n: 10, seed, f0: 0 }); D.update(20);
    const R = rockSlide(root, { path: [[0, 0, 20], [-10, 0, 0]], n: 10, seed, f0: 0 }); R.update(30);
    return snap(root); };
  const a = make(7), b = make(7), c = make(8);
  assert.ok(a.length > 200);
  assert.deepEqual(a, b, 'one seed, two builds: the same frame');
  assert.notDeepEqual(a, c, 'another seed must draw another crowd and smoke');
});

test('the FX move with the frame (a still frame would mean update() does nothing)', () => {
  const root = new THREE.Group(), S = smokeColumn(root, { at: [0, 0, 0], height: 20, n: 12, seed: 3, f0: 0 });
  S.update(10); const x = snap(root); S.update(40); assert.notDeepEqual(snap(root), x);
});

test('the A3 sources draw only from engine/rng.js', () => {
  for (const f of ['fx/allout-crowd.js', 'fx/allout-smoke.js', 'fx/allout-fire.js', 'fx/allout-sculpt.js', 'fx/allout-props.js', 'cast/extras-allout.js']) {
    const src = fs.readFileSync(new URL(K + f, import.meta.url), 'utf8');
    assert.ok(!/Math\s*\.\s*random/.test(src), `${f} names Math.random`);
  }
});

test('budgets: one soldier <= 800 triangles (M39 small), the campfire <= 3000 (M25 furniture), the spear 1.8-2.6 m', () => {
  const soldier = soldierParts().reduce((t, P) => t + P.geo.attributes.position.count / 3, 0);
  assert.ok(soldier <= 800, `soldier ${soldier} triangles`);
  const g = new THREE.Group(); campfire(g, { at: [0, 0, 0], size: 0.36, flame: 0.55 });
  assert.ok(tris(g) <= 3000, `campfire ${tris(g)} triangles`);
  const s = BUILD.spear(), box = new THREE.Box3().setFromObject(s), h = box.max.y - box.min.y;
  assert.ok(h >= 1.8 && h <= 2.6, `spear ${h.toFixed(2)} m`);
});

test('the extras wear only the kit wardrobe: names are unique, no extra has a new face', () => {
  const all = [...courtiers('T'), ...bystanders('T'), guard('T')];
  assert.equal(new Set(all.map(d => d.name)).size, all.length);
  for (const d of all) { assert.ok(Array.isArray(d.outfit) && d.outfit.length); assert.equal(d.face, undefined, `${d.name} sets a face`); }
});
