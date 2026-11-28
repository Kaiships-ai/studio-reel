// tier: heavy
// Outfits in catalog slots dress as trunk dressed them (PR #227 review 1): a film's own layer still goes on through
// HOOKS.costume, after the kit's, with the cast entry's name; a Look keeps its costume list's order; the hoodie takes any
// colour and its :down; 'holster:R' is a right holster; a bare cap, jacket or badge is refused. TRUNK holds the fingerprints
// of 0fa277aa (makeStick and its HOOKS.costume chain, wardrobe.js then hoodie.js loaded), posed as the golden looks are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const play = await S_('engine/play.js'), engineHook = play.HOOKS?.costume;
const { CATALOG, putOn } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { LookError, parseLook } = await S_('engine/figure/look.js');
await S_('kit/cast/wardrobe.js');
const { play: posed } = await import('./wardrobe-measure.mjs'), { plan } = await S_('engine/figure/plan.js');
const F = await S_('kit/film.js'), { CAST_SPECS } = await S_('kit/cast/castspecs.js');

const TRUNK = {
  'pens,badge:police,apron:slate,skirt:navy': '66bc69cb4151362e',
  'badge:police,pens,skirt:navy,apron:slate': '22c987113f449d8d',
  'hoodie:black': 'a53c15f4d2b40cfb',
  'hoodie:grey:down': '83aab9281324909e',
  'holster:R': '4b47a4088f063867',
};
const viaLook = json => (spec, list) => {
  let fig = createFigure(CATALOG.lookOf({ ...spec, costume: list }), CATALOG);
  if (json) { const look = JSON.parse(JSON.stringify(fig.look)); fig.dispose(); fig = createFigure(look, CATALOG); }
  return { S: fig.S, group: fig.group };
};
const hashes = async list => Object.fromEntries(await Promise.all([['putOn', undefined], ['figure', viaLook(false)], ['json', viaLook(true)]]
  .map(async ([via, make]) => [via, hashFigure(await posed(list, 'adult', 'stand', { to: 4, make })).hash])));

test('the kit never writes HOOKS.costume: costume.js, wardrobe.js, hoodie.js and the catalog load and leave the engine\'s own', () => {
  assert.equal(typeof engineHook, 'function', 'play.js exports HOOKS with a costume hook');
  assert.equal(play.HOOKS.costume, engineHook);
});

test('a film that wraps HOOKS.costume dresses its own layer after the kit\'s, on the entries its o.name picks', async () => {
  const film = await import(pathToFileURL(join(ROOT, 'test/fixtures/film-layer/cast.js')).href), group = new THREE.Group(), X = { catalog: CATALOG };
  const kip = play.castFigure('kip', { spec: 'KAI', costume: ['shirt:office', 'tie:navy'] }, X, group);
  const bob = play.castFigure('bob', { spec: 'KAI', costume: ['hat:flat'] }, X, group);
  play.castFigure('ann', { spec: 'KAI' }, X, group);
  const mask = S => S.parts.head.parent.children.filter(o => o.name === 'film-mask').length;
  assert.deepEqual(film.calls.map(c => [c.name, c.list, c.worn, c.group === group]), [['kip', ['shirt:office', 'tie:navy'], ['shirt:office', 'tie:navy'], true], ['bob', ['hat:flat'], null, true]],
    'the hook sees each entry with a costume once, its list as given, the kit\'s layers already on, the act\'s group');
  assert.deepEqual([mask(kip), mask(bob)], [1, 0]);
  assert.ok(kip.root.parent?.parent === group && bob.root.parent?.parent === group, 'each figure is in the act\'s group');
});

test('a costume with no catalog says how to pass one', () => {
  assert.throws(() => play.castFigure('kip', { spec: 'KAI', costume: ['belt'] }, {}, new THREE.Group()), /cast kip: costume needs boot\(\{ catalog: CATALOG \}\), CATALOG from '\/styles\/stick-man\/kit\/cast\/catalog\.js'/);
});

test('a Look keeps its costume list\'s order: pens before or after the badge, the apron before or after the skirt, as trunk drew them', async () => {
  for (const list of [['pens', 'badge:police', 'apron:slate', 'skirt:navy'], ['badge:police', 'pens', 'skirt:navy', 'apron:slate']]) {
    const want = TRUNK[list.join(',')];
    assert.deepEqual(await hashes(list), { putOn: want, figure: want, json: want }, list.join(','));
    assert.deepEqual(CATALOG.lookOf({ costume: list }).layers, list.map(it => it.split(':')[0]));
  }
  const a = CATALOG.lookOf({ costume: ['pens', 'badge:police'] }), b = parseLook({ ...a, layers: ['badge', 'pens'] }, CATALOG);
  assert.deepEqual(plan(a, b, CATALOG), { cost: 'figure', steps: [{ slot: 'layers', cost: 'figure', keys: ['layers'] }] }, 'a new order builds the figure again');
  assert.deepEqual(parseLook({ ...a, parts: { ...a.parts, scarf: { part: 'scarf' } } }, CATALOG).layers, ['pens', 'badge', 'scarf'], 'a layer a patch adds goes on last');
  assert.deepEqual(parseLook({ ...a, parts: { badge: a.parts.badge } }, CATALOG).layers, ['badge'], 'a layer a patch takes off leaves the order');
  for (const layers of [['hair'], ['pens', 'pens'], 'pens']) assert.throws(() => parseLook({ ...a, layers }, CATALOG), LookError, JSON.stringify(layers));
});

test('the hoodie takes any colour (it is drawn grey) and its :down third field, as trunk drew them', async () => {
  for (const list of [['hoodie:black'], ['hoodie:grey:down']]) {
    const want = TRUNK[list.join(',')];
    assert.deepEqual(await hashes(list), { putOn: want, figure: want, json: want }, list.join(','));
  }
  assert.deepEqual(CATALOG.specOf(CATALOG.lookOf({ costume: ['hoodie:grey:down'] })).costume, ['hoodie:grey:down']);
});

test("'holster:R' is the right holster trunk drew; a bare cap, jacket or badge is refused, as trunk refused it", async () => {
  const want = TRUNK['holster:R'];
  assert.deepEqual(await hashes(['holster:R']), { putOn: want, figure: want, json: want });
  for (const it of ['cap', 'jacket', 'badge']) {
    assert.throws(() => putOn(createFigure(CATALOG.lookOf({ name: 'bare', shirt: [1, 1, 1] }), CATALOG).S, [it]), LookError, it);
    assert.throws(() => CATALOG.lookOf({ costume: [it] }), LookError, it);
  }
});

test("person() refuses a name of the catalog's cast, not every export of extras.js", () => {
  // (the fits table is checked after the name: what person() says past the name is not this test's)
  const taken = name => { try { F.person({ name, outfit: ['shirt:work'], clips: ['Idle_Stand_Loop'], bald: true }); return false; } catch (e) { return /the name is taken/.test(e.message); } };
  assert.deepEqual(['JUNE', 'PASSERS', 'newspaper'].map(taken), [true, false, false], 'JUNE is a cast spec; PASSERS and newspaper are an extras list and a prop');
  assert.deepEqual(Object.keys(CAST_SPECS).sort(), Object.keys(CATALOG.cast).sort(), 'the names film.js refuses are the catalog\'s cast');
});
