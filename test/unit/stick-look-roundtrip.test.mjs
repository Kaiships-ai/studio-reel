// tier: heavy (~44 s)
// A Look is plain JSON: a figure built from JSON.parse(JSON.stringify(fig.look)) is the figure itself, for every golden case
// (test/golden/looks.json). Every cast spec of the repo (engine SPECS, kit/cast/extras.js, kit/cast/rail.js) gives a Look
// no part is missing from; a spec with an untagged closure gives an opaque one, which can be read and not built. parseLook
// is the boundary: what it refuses names the field and what the field allows, and mergeLook is a JSON merge patch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { APPROVALS, GOLDEN, ROOT, fingerprintAll, judge, readJSON, recordingDocument } from './look-fingerprint.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const { CATALOG } = await S_('kit/cast/catalog.js'), { lookOf, specOf } = await S_('kit/cast/legacy.js'), { createFigure } = await S_('engine/figure.js');
const { parseLook, mergeLook } = await S_('engine/figure/look.js'), { SPECS: ENGINE } = await S_('engine/play.js'), EXTRAS = await S_('kit/cast/extras.js'), { KAI } = await S_('engine/cast.js');
// every cast spec of the repo: the engine's, the rail's (registered into it by a film that loads rail.js; the catalog
// loads only its data, kit/cast/railspecs.js) and the extras' (the catalog's cast)
await S_('kit/cast/rail.js');
const SPECS = { ...ENGINE, ...Object.fromEntries(Object.entries(EXTRAS).filter(([, v]) => v?.name && v.shirt)) };
const roundtrip = await fingerprintAll({ via: 'json' });

test('every golden case built again from its Look sent through JSON keeps its fingerprint', () => {
  const golden = readJSON(GOLDEN);
  assert.deepEqual(Object.keys(roundtrip.cases).sort(), Object.keys(golden.cases).sort());
  assert.deepEqual(judge(golden, readJSON(APPROVALS), roundtrip.cases), []);
});

test('all 17 cast specs give a Look with no opaque flag, listed in the catalog whatever loaded first', () => {
  assert.equal(Object.keys(CATALOG.cast).length, 17);
  assert.deepEqual(Object.keys(CATALOG.cast).sort(), Object.keys(SPECS).sort());
  for (const [k, spec] of Object.entries(SPECS)) {
    const look = lookOf(spec, CATALOG);
    assert.equal(look.opaque, undefined, `${k}: ${JSON.stringify(look.parts)}`);
    assert.deepEqual(look, CATALOG.cast[k]);
    assert.equal(JSON.stringify(lookOf(specOf(look, CATALOG), CATALOG)), JSON.stringify(look), `${k}: spec -> Look -> spec -> Look`);
  }
});

test('a spec with an untagged closure gives an opaque Look: read, never built', () => {
  const look = lookOf({ ...KAI, hair: [KAI.hair[0], () => null] }, CATALOG);
  assert.equal(look.opaque, true);
  assert.equal(look.parts.hair.part, 'legacy:closure');
  assert.match(look.parts.hair.params.why, /untagged closure/);
  assert.deepEqual(JSON.parse(JSON.stringify(look)), look);
  assert.throws(() => createFigure(look, CATALOG), /opaque/);
  assert.throws(() => specOf(look, CATALOG), /opaque/);
  assert.equal(lookOf({ ...KAI, hair: [KAI.hair[1], KAI.hair[0]] }, CATALOG).opaque, true, 'a hat before the hair: an order the slots cannot keep');
});

test('parseLook names the field it refuses and what the field allows; it fills defaults and freezes', () => {
  const refuse = (raw, field) => { try { parseLook(raw, CATALOG); } catch (e) { assert.equal(e.field, field, JSON.stringify(raw)); return e; } assert.fail(`parsed ${JSON.stringify(raw)}`); };
  assert.deepEqual(refuse({ parts: { hair: { part: 'toonHair', params: { style: 'mohawk' } } } }, 'parts.hair.params.style').allowed, CATALOG.parts.toonHair.params.style.values);
  refuse({ parts: { hair: { part: 'bowler' } } }, 'parts.hair.part');
  refuse({ parts: { hair: { part: 'curls', params: { tilt: 99 } } } }, 'parts.hair.params.tilt');
  refuse({ parts: { hair: { part: 'curls', params: { col: [2, 0, 0] } } } }, 'parts.hair.params.col');
  refuse({ body: { girth: Infinity } }, 'body.girth');
  refuse({ body: { hair: [] } }, 'body.hair');
  refuse({ v: 2 }, 'v');
  refuse({ skin: [1, 1, 1] }, 'skin');
  const look = parseLook({ parts: { hair: { part: 'curls' } } }, CATALOG);
  assert.deepEqual(look.parts.hair.params, { col: [0.45, 0.25, 0.12], tilt: 18 });
  assert.ok(Object.isFrozen(look.parts.hair.params.col));
});

test('mergeLook is a JSON merge patch; a slot patch naming another part replaces the slot', () => {
  const look = CATALOG.cast.KAI;
  assert.deepEqual(mergeLook(look, { parts: { head: null } }).parts, { hair: look.parts.hair });
  assert.deepEqual(mergeLook(look, { parts: { hair: { params: { tilt: 10 } } } }).parts.hair.params, { ...look.parts.hair.params, tilt: 10 });
  assert.deepEqual(mergeLook(look, { parts: { hair: { part: 'toonHair', params: { style: 'afro' } } } }).parts.hair, { part: 'toonHair', params: { style: 'afro' } });
  assert.deepEqual(mergeLook(look, { body: { shirt: [0, 0, 0] } }).body.shirt, [0, 0, 0]);
  assert.equal(look.parts.head.part, 'bandana', 'the Look merged into stays as it was');
});
