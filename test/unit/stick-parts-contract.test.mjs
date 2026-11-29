// tier: heavy
// The part contract, generated from the catalog (kit/cast/catalog.js): for every part and every param, each value the
// param can take at its edges (its default, min and max, each enum value, two swatches), fig.apply on a posed figure gives
// what a fresh makeStick build of that Look gives after the same pose: the same fingerprint and the same worn shell. Then
// apply's own rules: the same patch twice plans nothing, a bad patch changes nothing and names the field, a part that
// throws leaves the figure as it was, the part cache shares a shape between two figures and gives a figure that writes its
// hair (a wardrobe hat tucks it) its own copy, and a swap on one figure leaves the other as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ROOT, hashFigure, recordingDocument, stickBuilder } from './look-fingerprint.mjs';
import { POSE, shellHash } from './hair-swap.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
await S_('kit/cast/wardrobe.js');
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { specOf } = await S_('kit/cast/legacy.js');
const stick = await stickBuilder(), { PartCache } = await S_('engine/figure/cache.js');
const { definePart, defineCatalog } = await S_('engine/figure/part.js');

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
