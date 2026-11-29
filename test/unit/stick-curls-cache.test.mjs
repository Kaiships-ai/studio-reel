// Curls keep their mass in the part cache, as a toon hair does (Q1 29/11: every click on the Tủ's curls tile built the
// mass twice, 139 ms of a 155 ms click): a figure wearing curls again, or a second figure, takes the same geometry; a
// tilt has a shape of its own; a hat copies the mass before it tucks it, so the figure sharing it keeps its own
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';
import { POSE } from './hair-swap.mjs';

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
