// tier: heavy (~116 s)
// The part contract, generated from the catalog (kit/cast/catalog.js): for every part and every param, each value the
// param can take at its edges (its default, min and max, each enum value, two swatches), fig.apply on a posed figure gives
// what a fresh createFigure build of that Look gives after the same pose: the same fingerprint and the same worn shell. Then
// apply's own rules: the same patch twice plans nothing, a bad patch changes nothing and names the field, a part that
// throws leaves the figure as it was, the part cache shares a shape between two figures and gives a figure that writes its
// hair (a wardrobe hat tucks it) its own copy, and a swap on one figure leaves the other as it was. A live change (a toon
// hair's colour, the skin, the mass and, on a figure that wears no outfit, the sizes) plans only live steps, keeps the figure
// and every object on it, equals a fresh build, and touches nothing another figure or SHARED holds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ROOT, hashFigure, recordingDocument, stickBuilder } from './look-fingerprint.mjs';
import { POSE, sharedHash, shellHash } from './hair-swap.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
await S_('kit/cast/wardrobe.js');
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { specOf } = await S_('kit/cast/legacy.js');
const stick = await stickBuilder(), { PartCache } = await S_('engine/figure/cache.js');
const { definePart, defineCatalog } = await S_('engine/figure/part.js'), { SHARED } = await S_('engine/cast.js');

const BODY = CATALOG.cast.GUARD.body;
const lookWith = (slot, part, params = {}) => ({ name: 'contract', body: BODY, parts: { [slot]: { part, params } } });
const seen = S => ({ hash: hashFigure(S).hash, shell: shellHash(S.wornShell) });
const fresh = look => { const S = stick(specOf(look, CATALOG)); S.pose2(POSE); return seen(S); };
const valuesOf = d => [...new Set([d.default, ...(d.kind === 'enum' ? d.values : []), ...(d.kind === 'number' ? [d.min, d.max] : []), ...(d.swatches || []).slice(0, 2)].map(v => JSON.stringify(v)))].map(v => JSON.parse(v));

test('every part and every param value: apply on a posed figure equals a fresh build after one pose', () => {
  let n = 0;
  for (const P of Object.values(CATALOG.parts)) {
    const fig = createFigure(lookWith(P.slot, P.name), CATALOG); fig.S.pose2(POSE);
    for (const [k, d] of Object.entries(P.params)) for (const v of valuesOf(d)) {
      const r = fig.apply({ parts: { [P.slot]: { params: { [k]: v } } } });
      assert.ok(r.ok, `${P.name}.${k}=${JSON.stringify(v)}: ${r.error}`);
      fig.S.pose2(POSE);
      assert.deepEqual(seen(fig.S), fresh(fig.look), `${P.name}.${k}=${JSON.stringify(v)}`);
      n++;
    }
    fig.dispose();
  }
  assert.ok(n >= 60, `${n} part values`);
});

test('a part swapped for another in its slot, and a slot emptied with null and worn again, equal fresh builds', () => {
  const fig = createFigure(lookWith('hair', 'toonHair', { style: 'pompadour' }), CATALOG); fig.S.pose2(POSE);
  for (const patch of [{ parts: { hair: { part: 'curls' } } }, { parts: { head: { part: 'bowler' } } }, { parts: { hair: null } }, { parts: { hair: { part: 'toonHair', params: { style: 'afro' } } } }]) {
    const r = fig.apply(patch); assert.ok(r.ok, r.error); fig.S.pose2(POSE);
    assert.deepEqual(seen(fig.S), fresh(fig.look), JSON.stringify(patch));
  }
  assert.deepEqual(Object.keys(fig.look.parts), ['hair', 'head']);
});

test('the same patch twice: the second plans nothing and leaves the figure as it is', () => {
  const fig = createFigure(lookWith('hair', 'toonHair'), CATALOG), patch = { parts: { hair: { params: { style: 'afro' } } } };
  assert.equal(fig.apply(patch).plan.cost, 'dress');
  fig.S.pose2(POSE); const before = seen(fig.S), S = fig.S, again = fig.apply(patch);
  assert.deepEqual([again.ok, again.plan.steps], [true, []]);
  assert.equal(fig.S, S); fig.S.pose2(POSE); assert.deepEqual(seen(fig.S), before);
});

test('a bad patch changes nothing and names the field and what it allows', () => {
  const fig = createFigure(lookWith('hair', 'toonHair'), CATALOG); fig.S.pose2(POSE);
  const look = fig.look, before = seen(fig.S);
  const r = fig.apply({ parts: { hair: { params: { style: 'mohawk' } } } });
  assert.equal(r.ok, false); assert.equal(r.field, 'parts.hair.params.style'); assert.ok(r.allowed.includes('afro')); assert.match(r.error, /mohawk.*afro/);
  for (const [bad, field] of [[{ parts: { cape: {} } }, 'parts.cape'], [{ parts: { hat: {} } }, 'parts.hat.part'], [{ parts: { hair: { params: { tint: 1 } } } }, 'parts.hair.params.tint'], [{ parts: { head: { part: 'curls' } } }, 'parts.head.part'], [{ body: { hair: [] } }, 'body.hair']])
    assert.equal(fig.apply(bad).field, field, JSON.stringify(bad));
  assert.equal(fig.look, look); fig.S.pose2(POSE); assert.deepEqual(seen(fig.S), before);
});

test('a part that throws leaves the figure and its Look as they were, and its cache hold is let go', () => {
  const boom = definePart({ name: 'boom', slot: 'head', label: 'Boom', params: { on: { kind: 'bool', label: 'On', default: false, cost: 'dress' } }, build: p => { if (p.on) throw new Error('boom'); return new THREE.Group(); } });
  const cat = defineCatalog({ ...CATALOG, parts: [...Object.values(CATALOG.parts), boom] }), cache = new PartCache();
  const fig = createFigure({ body: BODY, parts: { hair: { part: 'toonHair' }, head: { part: 'boom' } } }, cat, { cache }); fig.S.pose2(POSE);
  const look = fig.look, before = seen(fig.S);
  const r = fig.apply({ parts: { hair: { params: { style: 'afro' } }, head: { params: { on: true } } } });
  assert.deepEqual([r.ok, r.error], [false, 'boom']);
  assert.equal(fig.look, look); fig.S.pose2(POSE); assert.deepEqual(seen(fig.S), before);
  assert.deepEqual([...cache.entries.values()].map(e => e.refs), [1, 0], 'side still worn, afro let go');
});

test('two figures share one cached hair shape; a figure under a wardrobe hat gets its own copy and the other keeps its hair', () => {
  const cache = new PartCache(), look = lookWith('hair', 'toonHair', { style: 'pompadour' });
  const A = createFigure(look, CATALOG, { cache }), B = createFigure(look, CATALOG, { cache });
  const scalp = f => f.S.parts.hair.children[0].children[0];
  assert.equal(scalp(A).geometry, scalp(B).geometry, 'one shape, shared');
  assert.equal(cache.refs([...cache.entries.keys()][0]), 2);
  A.S.pose2(POSE); const b0 = (B.S.pose2(POSE), seen(B.S));
  const C = createFigure({ ...look, parts: { ...look.parts, ...CATALOG.lookOf({ costume: ['cap:police'] }).parts } }, CATALOG, { cache });
  assert.notEqual(scalp(C).geometry, scalp(A).geometry, 'tucked under the cap: its own copy');
  B.S.pose2(POSE); assert.deepEqual(seen(B.S), b0, 'the cap tucked only its own figure\'s hair');
  A.apply({ parts: { hair: { params: { style: 'afro' } } } });
  B.S.pose2(POSE); assert.deepEqual(seen(B.S), b0, 'a swap on A leaves B as it was');
  A.dispose(); C.dispose();
  B.S.pose2(POSE); assert.deepEqual(seen(B.S), b0, 'disposing A and C leaves B\'s shared shape whole');
});

// what a live apply must keep: the figure, its hair group's children and their textures, each object as it was
const objects = S => { const out = [S]; S.root.traverse(o => { out.push(o); for (const m of [o.material].flat().filter(Boolean)) { out.push(m); if (m.map) out.push(m.map); } }); return out; };
const LIVE = [
  ['hair colour', { parts: { hair: { params: { col: [0.62, 0.44, 0.26] } } } }],
  ['hair colour back to its own', { parts: { hair: { params: { col: null } } } }],
  ['skin', { body: { skin: [0.55, 0.36, 0.24] } }],
  ['skin left out', { body: { skin: null } }],
  ['height', { body: { scale: 1.3 } }],
  ['head size', { body: { headScale: 1.4 } }],
  ['leg length', { body: { legScale: 0.7 } }],
  ['mass', { body: { kg: 95 } }],
  ['all of them at once', { body: { skin: [0.8, 0.6, 0.5], scale: 0.8, headScale: 0.9, legScale: 1.1, kg: 50 }, parts: { hair: { params: { col: [0.2, 0.3, 0.9] } } } }],
];

test('a live change plans only live steps, keeps every object on the figure, and equals a fresh build after one pose', () => {
  for (const style of ['side', 'afro', 'ponytail']) {
    const fig = createFigure(lookWith('hair', 'toonHair', { style }), CATALOG); fig.S.pose2(POSE);
    for (const [what, patch] of LIVE) {
      const before = objects(fig.S), maps = before.filter(o => o.isTexture).map(t => t.version), r = fig.apply(patch);
      assert.ok(r.ok, `${style} ${what}: ${r.error}`);
      assert.equal(r.plan.cost, 'live', `${style} ${what}`);
      assert.ok(r.plan.steps.length && r.plan.steps.every(s => s.cost === 'live'), `${style} ${what}: ${JSON.stringify(r.plan.steps)}`);
      assert.deepEqual(objects(fig.S), before, `${style} ${what}: nothing built or let go`);
      if (patch.parts) assert.ok(before.filter(o => o.isTexture).some((t, i) => t.version > maps[i]), `${style} ${what}: the hair map sent again`);
      fig.S.pose2(POSE);
      assert.deepEqual(seen(fig.S), fresh(fig.look), `${style} ${what}`);
    }
    fig.dispose();
  }
});

test('the head\'s builders take a live colour: a hair style swapped after it keeps it, and the spec reads it back', () => {
  const fig = createFigure(lookWith('hair', 'toonHair', { style: 'side' }), CATALOG), col = [0.3, 0.5, 0.2];
  fig.apply({ parts: { hair: { params: { col } } } });
  assert.deepEqual(fig.S.spec.hair[0].params.col, col);
  assert.deepEqual(CATALOG.lookOf(fig.S.spec).parts.hair, fig.look.parts.hair);
  const r = fig.apply({ parts: { hair: { params: { style: 'afro' } } } }); fig.S.pose2(POSE);
  assert.equal(r.plan.cost, 'dress'); assert.deepEqual(seen(fig.S), fresh(fig.look));
  fig.dispose();
});

test('a dress or figure change with a live one: the dress stages the hair in its colour, a body live step still runs', () => {
  const fig = createFigure(lookWith('hair', 'toonHair', { style: 'side' }), CATALOG); fig.S.pose2(POSE);
  let r = fig.apply({ body: { skin: [0.5, 0.3, 0.2] }, parts: { hair: { params: { style: 'afro', col: [0.6, 0.1, 0.1] } } } });
  assert.deepEqual(r.plan, { cost: 'dress', steps: [{ slot: 'body', cost: 'live', keys: ['skin'] }, { slot: 'hair', cost: 'dress', keys: ['style', 'col'] }] });
  fig.S.pose2(POSE); assert.deepEqual(seen(fig.S), fresh(fig.look));
  r = fig.apply({ body: { girth: 1.3, kg: 90 } });
  assert.deepEqual(r.plan, { cost: 'figure', steps: [{ slot: 'body', cost: 'figure', keys: ['girth', 'kg'] }] });
  fig.S.pose2(POSE); assert.deepEqual(seen(fig.S), fresh(fig.look));
  fig.dispose();
});

test('a figure in an outfit: its skin and mass are live, its sizes build it again (the outfit was cut to them)', () => {
  const look = { ...lookWith('hair', 'toonHair'), ...CATALOG.lookOf({ costume: ['job:doctor'] }), name: 'contract', body: BODY };
  look.parts = { ...look.parts, hair: { part: 'toonHair', params: {} } };
  const fig = createFigure(look, CATALOG); fig.S.pose2(POSE);
  for (const [patch, cost] of [[{ body: { skin: [0.6, 0.4, 0.3] } }, 'live'], [{ body: { kg: 85 } }, 'live'], [{ body: { scale: 1.2 } }, 'figure'], [{ body: { headScale: 1.2 } }, 'figure'], [{ body: { legScale: 0.8 } }, 'figure'], [{ parts: { hair: { params: { col: [0.7, 0.6, 0.2] } } } }, 'live']]) {
    const r = fig.apply(patch); assert.ok(r.ok, r.error); assert.equal(r.plan.cost, cost, JSON.stringify(patch));
    fig.S.pose2(POSE); assert.deepEqual(seen(fig.S), fresh(fig.look), JSON.stringify(patch));
  }
  fig.dispose();
});

test('a live drag on one of two figures sharing a hair shape leaves the other and SHARED as they were', () => {
  const cache = new PartCache(), look = lookWith('hair', 'toonHair', { style: 'afro' });
  const A = createFigure(look, CATALOG, { cache }), B = createFigure(look, CATALOG, { cache });
  B.S.pose2(POSE); const b0 = seen(B.S), shared0 = sharedHash(SHARED);
  for (let i = 0; i <= 30; i++) { const t = i / 30; A.apply({ parts: { hair: { params: { col: [0.1 + 0.8 * t, 0.1, 0.9 - 0.8 * t] } } }, body: { skin: [0.9 - 0.4 * t, 0.7, 0.6], headScale: 0.8 + 0.6 * t } }); }
  B.S.pose2(POSE); assert.deepEqual(seen(B.S), b0, 'the other figure');
  assert.equal(sharedHash(SHARED), shared0, 'SHARED (the ink, the outline)');
  A.S.pose2(POSE); assert.deepEqual(seen(A.S), fresh(A.look), 'the dragged figure at the end of the drag');
  A.dispose(); B.dispose();
});

test('a drag undone with one patch: the figure is back to its start fingerprint', () => {
  const fig = createFigure(lookWith('hair', 'toonHair', { style: 'ponytail' }), CATALOG); fig.S.pose2(POSE);
  const start = seen(fig.S), look0 = fig.look;
  for (let i = 1; i <= 10; i++) fig.apply({ parts: { hair: { params: { col: [i / 10, 0.2, 0.3] } } }, body: { skin: [0.5, i / 10, 0.4], scale: 1 + i / 50 } });
  const r = fig.apply({ parts: { hair: { params: { col: look0.parts.hair.params.col } } }, body: { skin: null, scale: null } });
  assert.equal(r.plan.cost, 'live'); fig.S.pose2(POSE);
  assert.deepEqual(seen(fig.S), start); assert.deepEqual(fig.look, look0);
  fig.dispose();
});

test('a live update that throws: apply returns ok false, the body field it set goes back, the figure and its Look as they were', () => {
  const boom = definePart({ name: 'boom', slot: 'head', label: 'Boom', params: { n: { kind: 'number', label: 'N', min: 0, max: 1, default: 0, cost: 'live' } }, build: () => new THREE.Group(), update: (d, p) => { if (p.n > 0.5) throw new Error('boom'); } });
  const cat = defineCatalog({ ...CATALOG, parts: [...Object.values(CATALOG.parts), boom] });
  const fig = createFigure({ body: BODY, parts: { hair: { part: 'toonHair' }, head: { part: 'boom' } } }, cat); fig.S.pose2(POSE);
  const look = fig.look, before = seen(fig.S), r = fig.apply({ body: { skin: [0.4, 0.3, 0.2] }, parts: { head: { params: { n: 1 } } } });
  assert.deepEqual([r.ok, r.error, r.plan.cost], [false, 'boom', 'live']);
  assert.equal(fig.look, look); fig.S.pose2(POSE); assert.deepEqual(seen(fig.S), before);
  assert.ok(fig.apply({ parts: { head: { params: { n: 0.3 } } } }).ok);
  fig.dispose();
});
