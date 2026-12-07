// tier: heavy (~12 s)
// Curls keep their mass in the part cache, as a toon hair does (Q1 29/11: every click on the Tủ's curls tile built the
// mass twice, 139 ms of a 155 ms click): a figure wearing curls again, or a second figure, takes the same geometry; a
// tilt has a shape of its own; a hat copies the mass before it tucks it, so the figure sharing it keeps its own. A hair
// worn again keeps the solid its head wears (cast.js stageHair bins a cached mass once: 30 ms of a click on girl)
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';
import { POSE, shellHash } from './hair-swap.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { PartCache } = await S_('engine/figure/cache.js');

const BODY = CATALOG.cast.GUARD.body;
const look = (params = {}, costume) => ({ name: 'curls', body: BODY, parts: { hair: { part: 'curls', params }, ...(costume && CATALOG.lookOf({ costume }).parts) } });
const mop = f => f.S.parts.hair.children[0].children[0];
const seen = S => (S.pose2(POSE), hashFigure(S).hash);

test('a second figure in curls, and curls worn again after another hair, take the mass the cache holds', () => {
  const cache = new PartCache(), A = createFigure(look(), CATALOG, { cache }), mass = mop(A).geometry;
  assert.equal(mass.userData.cached, true, 'the mass is the cache\'s');
  const B = createFigure(look({ col: [0.1, 0.1, 0.1] }), CATALOG, { cache });
  assert.equal(mop(B).geometry, mass, 'another colour, the same mass');
  assert.equal(mop(B).children[0].geometry, mop(A).children[0].geometry, 'and the same ink hull');
  assert.ok(A.apply({ parts: { hair: { part: 'toonHair', params: { style: 'side' } } } }).ok);
  assert.ok(A.apply({ parts: { hair: { part: 'curls', params: {} } } }).ok);
  assert.equal(mop(A).geometry, mass, 'curls again: nothing built');
  const T = createFigure(look({ tilt: 5 }), CATALOG, { cache });
  assert.notEqual(mop(T).geometry, mass, 'another tilt, another mass');
  for (const f of [A, B, T]) f.dispose();
  cache.clear();
});

test('a hat on curls tucks its own copy of the mass; the figure sharing it looks as built', () => {
  const cache = new PartCache(), A = createFigure(look(), CATALOG, { cache }), a0 = seen(A.S);
  const B = createFigure(look({}, ['cap:police']), CATALOG, { cache });
  assert.notEqual(mop(B).geometry, mop(A).geometry, 'cap:police tucks a copy');
  assert.equal(seen(A.S), a0, 'the shared mass is as built');
  for (const f of [A, B]) f.dispose();
  cache.clear();
});

test('a hair worn again, on another body or under a hat, wears the solid a build from an empty cache gives', async () => {
  const { rigStick } = await S_('tools/gates/motionlib.mjs');
  const body = { adult: BODY, child: CATALOG.lookOf((await rigStick('child')).S.spec).body };
  const wear = (part, params, b, costume, cache) => createFigure({ ...look({}, costume), body: body[b], parts: { hair: { part, params }, ...(costume && CATALOG.lookOf({ costume }).parts) } }, CATALOG, { cache });
  const shared = new PartCache();
  const girl = ['toonHair', { style: 'girl' }], curls = ['curls', {}];
  for (const [[part, params], b, costume] of [[girl, 'adult'], [girl, 'child'], [girl, 'adult', ['cap:police']], [curls, 'child']]) {
    const fresh = new PartCache(), F = wear(part, params, b, costume, fresh), want = shellHash(F.S.wornShell);
    F.dispose(); fresh.clear();
    for (const n of [1, 2]) { const G = wear(part, params, b, costume, shared); assert.equal(shellHash(G.S.wornShell), want, `${part} ${b} ${costume ?? ''} worn ${n}`); G.dispose(); }
  }
  shared.clear();
});
