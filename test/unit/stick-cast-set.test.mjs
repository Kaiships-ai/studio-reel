// engine/visible.js castSet (P1 A1 r1, the rows stage 183 ms a frame with 9 people): the dbg row's `cross` ray cast only on
// what can count, never on a hidden subtree, a shown figure or a held prop. The hit play.js keeps (the nearest that opaque()
// and the figure/held filter let through) must be the same as three's intersectObject(scene, true) then that filter, on a
// scene with a hidden act, figures in front of the set, a held prop and a see-through pane.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const { castSet, opaque } = await import('../../styles/stick-man/engine/visible.js');

function scene() {
  const sc = new THREE.Scene(), box = (name, x, parent = sc, mat = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial(mat)); m.name = name; m.position.set(x, 0, 0); parent.add(m); return m; };
  const hidden = new THREE.Group(); hidden.visible = false; sc.add(hidden); box('hidden act wall', 1, hidden);
  const fig = new THREE.Group(); fig.userData.stick = true; sc.add(fig); box('figure body', 2, fig);
  const held = box('held tin', 3);
  box('glass', 4, sc, { transparent: true, opacity: 0.3 });
  const act = new THREE.Group(); sc.add(act); box('desk', 5, act); box('wall', 7, act);
  sc.updateMatrixWorld(true);
  return { sc, live: new Set([fig]), heldO: new Set([held]) };
}
// play.js's filter, as before (skip) and the cast that leaves those subtrees out
const pick = (sc, live, heldO, ray, pruned) => {
  const skip = x => { if (!opaque(x)) return true; for (let q = x.object; q; q = q.parent) if (live.has(q) || heldO.has(q)) return true; return false; };
  const hits = pruned ? castSet(ray, sc, o => live.has(o) || heldO.has(o)) : ray.intersectObject(sc, true);
  return { first: hits.find(x => !skip(x))?.object.name ?? null, cast: hits.length };
};

test('castSet keeps the same first hit as intersectObject(scene) then the filter, and casts only what can count', () => {
  const { sc, live, heldO } = scene(), ray = new THREE.Raycaster();
  for (const [from, far, want] of [[0, 10, 'desk'], [0, 4.6, null], [5.5, 3, 'wall'], [2.2, 10, 'desk']]) {
    ray.set(new THREE.Vector3(from, 0.05, 0.07), new THREE.Vector3(1, 0, 0)); ray.near = 0; ray.far = far;
    const a = pick(sc, live, heldO, ray, false), b = pick(sc, live, heldO, ray, true);
    assert.equal(b.first, a.first, `ray from x ${from}, far ${far}`); assert.equal(b.first, want);
    if (from === 0 && far === 10) assert.deepEqual([a.cast, b.cast], [6, 3], 'three cast the figure, the held tin and the hidden act; castSet only the glass, the desk and the wall');
  }
});

test('control: casting without leaving the figure out lets its body be the first hit', () => {
  const { sc, heldO } = scene(), ray = new THREE.Raycaster(); ray.set(new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0));
  assert.equal(castSet(ray, sc, o => heldO.has(o)).find(x => opaque(x))?.object.name, 'figure body');
});
