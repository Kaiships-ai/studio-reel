// tier: heavy (~16 s)
// Outfits in catalog slots dress as trunk dressed them: the kit's dresser is HOOKS.costume's own, so a film that wraps it
// (hm-ep01's shape: its own words taken out, then snapshots of the MeshStandardMaterial meshes that appear inside prev) sees
// the kit's layers appear inside prev (what a string no dresser takes does: stick-outfit-film.test.mjs);
// a Look keeps its costume list's order; a holster on each hip; two hats on one head are refused; the hoodie takes any
// colour and its :down; 'holster:R' is a right holster; a bare cap, jacket or badge is refused. TRUNK holds the fingerprints
// of 0fa277aa (makeStick and its HOOKS.costume chain, wardrobe.js then hoodie.js loaded), posed as the golden looks are;
// TRUNK_FILM those of the film-layer fixture on 0fa277aa (makeStick, then HOOKS.costume, as its buildAct did), unposed.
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
const { CATALOG, putOn } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { LookError, parseLook, readOutfit } = await S_('engine/figure/look.js');
const { COSTUME_CATALOG } = await S_('kit/cast/parts/costume.js');
play.HOOKS.catalog = CATALOG;   // what reel.html hands boot()
await S_('kit/cast/wardrobe.js');
const { play: posed } = await import('./wardrobe-measure.mjs'), { plan } = await S_('engine/figure/plan.js');
const F = await S_('kit/film.js'), { CAST_SPECS } = await S_('kit/cast/castspecs.js');

const TRUNK = {
  'pens,badge:police,apron:slate,skirt:navy': '66bc69cb4151362e',
  'badge:police,pens,skirt:navy,apron:slate': '22c987113f449d8d',
  'hoodie:black': 'a53c15f4d2b40cfb',
  'hoodie:grey:down': '83aab9281324909e',
  'holster:R': '4b47a4088f063867',
  'holster,holster:L': '18af8d51bdf883d6',
  'hat:flat,cap:police': '4c69b4b4e7a241fd',
};
const TRUNK_FILM = { you: 'f6f8b1b681a90e35', you_cap: '4105db7c55c287b0', cop: '4a6d746dcc77ed57', cop2: 'dc20021fcc1427b2', cop3: '60fe347c021d199f' };
const FILM_CAST = [['you', 'YOU', ['hoodie:grey']], ['you_cap', 'YOU', ['hoodie:grey:down']], ['cop', 'GUARD', ['star', 'holster']], ['cop2', 'GUARD', ['star', 'holster', 'scale:1.2']], ['cop3', 'GUARD', ['nocontact', 'belt', 'holster']]];
// costume.js's holster pouch (kit/cast/costume.js holster()): how many a figure wears
const guard = () => play.castFigure('g', { spec: 'GUARD' }, {}, new THREE.Group());   // a bare figure, as a film's act builds it
const pouches = S => { let n = 0; S.root.traverse(m => { const g = m.geometry?.parameters; if (m.isMesh && m.geometry.type === 'BoxGeometry' && g.width === 0.07 && g.height === 0.19 && g.depth === 0.06) n++; }); return n; };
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

test('the kit\'s dresser is HOOKS.costume\'s own: on costume.js\'s layers alone (the stick-man pack\'s reel) it puts the holster on', () => {
  const S = guard(), n0 = pouches(S), o = { group: new THREE.Group(), name: 'x' };
  try { play.HOOKS.catalog = COSTUME_CATALOG; engineHook(S, ['holster', 'belt'], o); } finally { play.HOOKS.catalog = CATALOG; }
  assert.ok(pouches(S) > n0, 'the holster went on');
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

test('a holster on each hip is one Look; two hats on one head are refused as a Look and drawn as trunk drew them on a film', async () => {
  const want = TRUNK['holster,holster:L'];
  assert.deepEqual(await hashes(['holster', 'holster:L']), { putOn: want, figure: want, json: want });
  assert.deepEqual(CATALOG.lookOf({ costume: ['holster', 'holster:L'] }).layers, ['holster', 'holsterL']);
  assert.throws(() => parseLook({ body: { costume: ['hat:flat', 'cap:police'] } }, CATALOG), { name: 'LookError', field: 'body.costume', message: /"hat:flat" and "cap:police" both go in the hat slot/ });
  for (const [list, why] of [[['hat:flat', 'cap:police'], /both go in the hat slot/], [['holster', 'holster:R'], /both go in the holster slot/]]) {
    const look = CATALOG.lookOf({ costume: list });
    assert.ok(look.opaque && why.test(look.parts.hair.params.why), `a spec wearing ${list} gives an opaque Look: read, never built`);
  }
  assert.equal(hashFigure(await posed(['hat:flat', 'cap:police'], 'adult', 'stand', { to: 4 })).hash, TRUNK['hat:flat,cap:police']);
});

test('a costume list\'s faults are LookErrors on body.costume, and an older Look\'s body.costume is its whole outfit', () => {
  assert.throws(() => readOutfit(['job:nobody'], CATALOG), { name: 'LookError', field: 'body.costume', message: /job:nobody: no such job/ });
  const list = ['badge:police', 'pens', 'holster:L', 'hoodie:grey:down'];
  assert.deepEqual(parseLook({ name: 'old', body: { shirt: [1, 1, 1], costume: list } }, CATALOG), CATALOG.lookOf({ name: 'old', shirt: [1, 1, 1], costume: list }));
  const pens = parseLook({ body: { costume: ['pens'] }, parts: { pens: { part: 'pens' }, badge: { part: 'badge', params: { style: 'police' } } } }, CATALOG);
  assert.deepEqual([Object.keys(pens.parts), pens.layers], [['pens'], ['pens']], 'body.costume replaces the outfit slots parts names');
  for (const layers of [7, 'pens', null]) assert.throws(() => parseLook({ body: { costume: ['pens'] }, layers }, CATALOG), { name: 'LookError', field: 'layers' }, JSON.stringify(layers));
});

test("'holster:R' is the right holster trunk drew; a bare cap, jacket or badge throws, as trunk's wardrobe threw", async () => {
  const want = TRUNK['holster:R'];
  assert.deepEqual(await hashes(['holster:R']), { putOn: want, figure: want, json: want });
  for (const it of ['cap', 'jacket', 'badge']) {
    assert.throws(() => putOn(createFigure(CATALOG.lookOf({ name: 'bare', shirt: [1, 1, 1] }), CATALOG).S, [it]), /costume/, it);
    assert.throws(() => parseLook({ body: { costume: [it] } }, CATALOG), LookError, it);
    assert.ok(CATALOG.lookOf({ costume: [it] }).opaque, it);
  }
});

test("person() refuses a name of the catalog's cast, not every export of extras.js", () => {
  // (the fits table is checked after the name: what person() says past the name is not this test's)
  const taken = name => { try { F.person({ name, outfit: ['shirt:work'], clips: ['Idle_Stand_Loop'], bald: true }); return false; } catch (e) { return /the name is taken/.test(e.message); } };
  assert.deepEqual(['JUNE', 'PASSERS', 'newspaper'].map(taken), [true, false, false], 'JUNE is a cast spec; PASSERS and newspaper are an extras list and a prop');
  assert.deepEqual(Object.keys(CAST_SPECS).sort(), Object.keys(CATALOG.cast).sort(), 'the names film.js refuses are the catalog\'s cast');
});

// last: the film's wrappers patch the hoodie's shared materials, as hm-ep01's do
test('a film in hm-ep01\'s shape: its words never reach the kit, the hoodie\'s cloth appears inside prev, nothing is drawn twice, every entry as on trunk', async () => {
  const { seen, MASK } = await import(pathToFileURL(join(ROOT, 'test/fixtures/film-layer/wraps.js')).href), { toKit } = await import(pathToFileURL(join(ROOT, 'test/fixtures/film-layer/cast.js')).href);
  play.SPECS.YOU = { ...play.SPECS.KAI, name: 'You', hair: [] };
  const built = {}, hash = {};
  for (const [name, spec, costume] of FILM_CAST) {
    const group = new THREE.Group();
    built[name] = play.castFigure(name, { spec, costume }, {}, group);
    assert.equal(built[name].root.parent, group, `${name} is in the act's group`);
    hash[name] = hashFigure(built[name], group).hash;
  }
  assert.deepEqual(hash, TRUNK_FILM, 'each cast entry is the figure trunk built, the film\'s shader patches included');
  assert.deepEqual(toKit, [{ name: 'you', rest: ['hoodie:grey'] }, { name: 'you_cap', rest: ['hoodie:grey:down'] }, { name: 'cop3', rest: ['belt'] }], 'the kit is called only with the words the film leaves, never holster');
  for (const name of ['you', 'you_cap']) {
    const rows = seen.filter(r => r.name === name);
    assert.deepEqual(rows.map(r => r.tag), ['hood-lock', 'mask', 'hoodmask', 'hood'], `${name}: every wrapper ran once, innermost first`);
    assert.ok(rows.every(r => r.fresh === 7), `${name}: the hoodie's 7 MeshStandardMaterial meshes are new inside prev for every wrapper (${rows.map(r => r.fresh)})`);
    assert.ok(built[name].hoodie, `${name} wears the hoodie`);
  }
  assert.ok(MASK.you && seen.find(r => r.tag === 'mask' && r.name === 'you').patched && !seen.find(r => r.tag === 'mask' && r.name === 'you_cap').patched, 'the mask picks its entry by o.name');
  const bare = pouches(guard());
  for (const name of ['cop', 'cop2', 'cop3']) {
    const S = built[name], named = k => { let n = 0; S.root.traverse(m => { if (m.name === k) n++; }); return n; };
    assert.deepEqual([named('film-star'), named('film-holster'), pouches(S) - bare], [name === 'cop3' ? 0 : 1, 1, 0], `${name}: the film's star and holster once, no kit holster`);
  }
  assert.equal(built.cop2.root.scale.x, 1.2);
  let disc = null; built.cop3.root.traverse(m => { if (m.geometry?.type === 'CircleGeometry') disc = m; }); assert.equal(disc.visible, false, 'nocontact hides the contact disc');
});
