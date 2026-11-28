// fig.apply is a transaction. A throw at every stage, from a hook (onStage) and from real faults (a
// patch that throws when read, a Look person() refuses, a part whose shape, dress or tuck throws, a costume that throws),
// must leave the figure as it was: the same fig.S, objects and fingerprint, the same cache counts, nothing built left
// undisposed, nothing of the live figure disposed, and { ok: false } returned, never thrown. Then the figure still swaps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';
import { POSE } from './hair-swap.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
await S_('kit/cast/wardrobe.js');
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { PartCache } = await S_('engine/figure/cache.js');
const { definePart, defineCatalog } = await S_('engine/figure/part.js'), { HOOKS } = await S_('engine/play.js'), { SHARED } = await S_('engine/cast.js');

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
const CAT = defineCatalog({ slots: CATALOG.slots, parts: [...Object.values(CATALOG.parts), BOOM], check: CATALOG.check });
const LOOK = { name: 'tx', body: { ...CATALOG.cast.GUARD.body, costume: ['cap:police'] }, parts: { hair: { part: 'toonHair', params: { style: 'side' } }, eyes: { part: 'boom' } } };

const cache = new PartCache();   // shared, as the dashboard's is: the counts must come back to what they were
test.after(() => cache.clear());
const seen = S => (S.pose2(POSE), hashFigure(S).hash);
const counts = cache => Object.fromEntries([...cache.entries].filter(([, e]) => e.refs).map(([k, e]) => [k, e.refs]));
const resources = top => { const out = new Set(); top.traverse(o => { if (o.geometry) out.add(o.geometry); for (const m of [o.material].flat()) if (m) out.add(m); }); return out; };
const KEEP = new Set([SHARED.inkMat, SHARED.hullMat]);

// what a call builds and disposes: every object added under another, every geometry and material disposed
function watch(f) {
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

function refuses(t, { patch, at, cat = CAT, look = LOOK, error, field }) {
  let armed = null;
  const fig = createFigure(look, cat, { cache, onStage: s => { if (s === armed) throw new Error(`stage ${s}`); } });
  const S = fig.S, look0 = fig.look, kids = [...fig.root.children], hair = [...S.parts.hair.children], fp = seen(S), refs = counts(cache);
  const live = resources(fig.root), liveObjects = new Set(); fig.root.traverse(o => liveObjects.add(o));
  armed = at;
  const w = watch(() => fig.apply(typeof patch === 'function' ? patch() : patch)); armed = null;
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
  const ok = fig.apply({ parts: { hair: { params: { style: 'afro' } } } });
  assert.ok(ok.ok, 'the figure still swaps after it');
  const fresh = createFigure(fig.look, cat, { cache });
  assert.equal(seen(fig.S), seen(fresh.S), 'and equals a fresh build');
  fresh.dispose(); fig.dispose();
  t.diagnostic(`${at ?? 'data'}: ${r.error}`);
}

const DRESS = { parts: { hair: { params: { style: 'afro' } } } }, FIGURE = { body: { shirt: [0.2, 0.3, 0.4] } };

test('a throw at each stage of a dress apply (a hair swap) leaves the figure, the cache and the scene as they were', t => {
  for (const at of ['parse', 'check', 'shape', 'dress', 'commit']) refuses(t, { patch: DRESS, at, error: new RegExp(`stage ${at}`) });
});

test('a throw at each stage of a figure apply (a shirt) leaves the figure, the cache and the scene as they were', t => {
  for (const at of ['parse', 'check', 'shape', 'dress', 'costume', 'commit']) refuses(t, { patch: FIGURE, at, error: new RegExp(`stage ${at}`) });
});

test('parse: a patch that throws when read, an unknown part and an opaque Look are refused', t => {
  refuses(t, { patch: { get parts() { throw new TypeError('boom: parse'); } }, error: /boom: parse/ });
  refuses(t, { patch: { parts: { hair: { part: 'nope' } } }, field: 'parts.hair.part' });
  refuses(t, { patch: { opaque: true }, field: 'opaque' });
  refuses(t, { patch: { opaque: true, parts: { hair: { part: 'legacy:closure' } } }, field: 'opaque' });
});

test('check: waivers that are not a list of { pair, why, by } and a job no costume has are refused, by field', t => {
  refuses(t, { patch: { body: { waivers: 'x' } }, field: 'body.waivers' });
  refuses(t, { patch: { body: { waivers: [{ pair: 'face|child|heavy' }] } }, field: 'body.waivers' });
  refuses(t, { patch: { body: { costume: ['job:unknown'] } }, field: 'body.costume', error: /no such job/ });
});

test('shape, dress and tuck: a part that throws in each, on a hair swap and on a figure rebuild', t => {
  for (const at of ['shape', 'dress', 'tuck']) {
    refuses(t, { patch: { parts: { eyes: { params: { at } } } } });
    refuses(t, { patch: { ...FIGURE, parts: { eyes: { params: { at } } } } });
  }
});

test('costume: a costume that throws after it put things on the new figure', t => {
  const prev = HOOKS.costume; t.after(() => { HOOKS.costume = prev; });
  HOOKS.costume = (S, list, o) => { prev(S, list.filter(x => x !== 'boom'), o); if (list.includes('boom')) throw new Error('boom: costume'); };
  refuses(t, { patch: { body: { costume: ['cap:police', 'boom'] } }, error: /boom: costume/ });
});

test('control: the leak check sees a mesh built and never disposed', () => {
  const w = watch(() => new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())));
  assert.equal(w.leaks(new Set()).length, 2);
});
