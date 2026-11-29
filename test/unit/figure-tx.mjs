// What the fig.apply transaction tests (stick-figure-apply*.test.mjs) share. A refused patch, from a throw at a stage
// (onStage) or a real fault, must leave the figure as it was: the same fig.S, objects, Look and fingerprint, the same cache
// counts, nothing built left undisposed, nothing of the live figure disposed, and { ok: false } returned, never thrown.
// Then the figure still swaps, as a fresh build.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';
import { POSE } from './hair-swap.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { PartCache } = await S_('engine/figure/cache.js');
const { definePart, defineCatalog } = await S_('engine/figure/part.js'), { SHARED } = await S_('engine/cast.js');

// a part that throws where it is told to: in its shape, in its dress, or in the tuck under a hat (a see-through mesh with
// no vertices: the worn shell skips it, tuckHair reads its positions)
const BOOM = definePart({
  name: 'boom', slot: 'eyes', label: 'Boom',
  params: { at: { kind: 'enum', label: 'At', values: ['none', 'shape', 'dress', 'tuck'], default: 'none', cost: 'dress', shape: true } },
  shape: p => { if (p.at === 'shape') throw new Error('boom: shape'); return { geo: new THREE.BoxGeometry(0.01, 0.01, 0.01) }; },
  dress: (sh, p) => {
    if (p.at === 'dress') throw new Error('boom: dress');
    const g = new THREE.Group(); g.add(new THREE.Mesh(sh.geo, new THREE.MeshBasicMaterial()));
    if (p.at === 'tuck') g.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true })));
    return g;
  },
});
// an outfit layer whose dresser throws after the wardrobe put the cap on the new figure
const CAPE = definePart({ name: 'cape', slot: 'cape', label: 'Cape', wear: 'boom', cost: 'figure', read: it => (it === 'boom' ? {} : null), item: () => 'boom' });
const BOOMS = { name: 'boom', takes: it => it === 'boom', put: () => { throw new Error('boom: costume'); } };
const CAT = defineCatalog({ ...CATALOG, slots: [...CATALOG.slots, 'cape'], parts: [...Object.values(CATALOG.parts), BOOM, CAPE], dressers: [...CATALOG.dressers, BOOMS] });
// the outfit slots a costume list fills
export const outfit = list => CATALOG.lookOf({ costume: list }).parts;
const LOOK = { name: 'tx', body: CATALOG.cast.GUARD.body, parts: { hair: { part: 'toonHair', params: { style: 'side' } }, eyes: { part: 'boom' }, ...outfit(['cap:police']) } };

export const cache = new PartCache();   // shared, as the dashboard's is: the counts must come back to what they were
const seen = S => (S.pose2(POSE), hashFigure(S).hash);
const counts = cache => Object.fromEntries([...cache.entries].filter(([, e]) => e.refs).map(([k, e]) => [k, e.refs]));
const resources = top => { const out = new Set(); top.traverse(o => { if (o.geometry) out.add(o.geometry); for (const m of [o.material].flat()) if (m) out.add(m); }); return out; };
const KEEP = new Set([SHARED.inkMat, SHARED.hullMat]);

// what a call builds and disposes: every object added under another, every geometry and material disposed
export function watch(f) {
  const P = THREE.Object3D.prototype, G = THREE.BufferGeometry.prototype, M = THREE.Material.prototype, [add, gd, md] = [P.add, G.dispose, M.dispose];
  const added = new Set(), gone = new Set();
  P.add = function (...os) { for (const o of os) added.add(o); return add.apply(this, os); };
  G.dispose = function () { gone.add(this); return gd.call(this); };
  M.dispose = function () { gone.add(this); return md.call(this); };
  let out; try { out = f(); } finally { [P.add, G.dispose, M.dispose] = [add, gd, md]; }
  // a mesh built off the figure whose own geometry or material was never disposed
  const leaks = live => [...added].filter(o => o.isMesh && !live.has(o)).flatMap(o => [o.geometry, ...[o.material].flat()])
    .filter(x => x && !x.userData?.cached && !KEEP.has(x) && !gone.has(x));
  return { out, gone, leaks };
}

// one figure a test, refused patch after patch: each leaves it as it was, and at the end it still swaps like a fresh build
export function figure(t) {
  let armed = null;
  const fig = createFigure(LOOK, CAT, { cache, onStage: s => { if (s === armed) throw new Error(`stage ${s}`); } }), fp = seen(fig.S);
  const refuses = ({ patch, at, error, field }) => {
    const S = fig.S, look0 = fig.look, kids = [...fig.root.children], hair = [...S.parts.hair.children], refs = counts(cache);
    const live = resources(fig.root), liveObjects = new Set(); fig.root.traverse(o => liveObjects.add(o));
    armed = at;
    const w = watch(() => fig.apply(patch)); armed = null;
    const r = w.out;
    assert.equal(r.ok, false, 'ok is false');
    if (error) assert.match(r.error, error);
    if (field) assert.equal(r.field, field);
    assert.equal(fig.look, look0, 'the Look as it was');
    assert.equal(fig.S, S, 'the same fig.S'); assert.deepEqual(fig.root.children, kids); assert.deepEqual(S.parts.hair.children, hair, 'the same hair');
    assert.equal(seen(fig.S), fp, 'the same fingerprint');
    assert.deepEqual(counts(cache), refs, 'the cache counts as they were');
    assert.deepEqual(w.leaks(liveObjects), [], 'everything built off the figure disposed');
    assert.deepEqual([...live].filter(x => w.gone.has(x)), [], 'nothing of the live figure disposed');
    t.diagnostic(`${at ?? 'data'}: ${r.error}`);
  };
  const swaps = () => {
    assert.ok(fig.apply({ parts: { hair: { params: { style: 'crop' } } } }).ok, 'the figure still swaps after them');
    const fresh = createFigure(fig.look, CAT, { cache });
    assert.equal(seen(fig.S), seen(fresh.S), 'and equals a fresh build');
    fresh.dispose(); fig.dispose();
  };
  return { fig, refuses, swaps };
}

export const DRESS = { parts: { hair: { params: { style: 'crop' } } } }, FIGURE = { body: { shirt: [0.2, 0.3, 0.4] } };
