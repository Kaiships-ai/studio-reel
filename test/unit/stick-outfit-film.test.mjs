// tier: heavy
// A film's cast is dressed as trunk dressed it (PR #227 review 3 and the hm-ep01 render diff): every string goes to the
// dresser that takes it as the reel gives it, so whatever trunk drew draws the same figure; a string no dresser takes (a
// typo) or a preset no job names throws, unless a film registered its name in KNOWN; a costume with no catalog throws; the
// stick-man pack's catalog names the extras; and loading the catalog never draws from the page's Math.random, so a seeded
// render of a film is the same to the byte. TRUNK: fingerprints of 0fa277aa (makeStick(GUARD), then its HOOKS.costume
// chain: wardrobe.js then hoodie.js loaded, or costume.js then hoodie.js as hm-ep01 loads them for the hat shorthands), unposed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const play = await S_('engine/play.js'), { CATALOG } = await S_('kit/cast/catalog.js'), { COSTUME_CATALOG } = await S_('kit/cast/parts/costume.js');
const W = await S_('kit/cast/wardrobe.js');

const TRUNK = {
  'nametag:navy': '2a7bb6c954ab4636', 'cardigan:navy:mustard': '0d0aaaca7c333ee9', 'scarf:mustard:x': '1696b38fa50abdc3', 'hat:flat:aa3300': '4c271d09b5dc472d',
  hat: '94ceff1ca5742a8a', 'hat:aa3300': 'ac44cd65de75a5b5',
  'spec:JUNE': 'dadb91e8e0cf3f06', 'spec:OFFICER': 'a1b324df6f2eca02',
};
const cast = (c, catalog = CATALOG) => {
  const kit = play.HOOKS.catalog; play.HOOKS.catalog = catalog;
  try { const group = new THREE.Group(), S = play.castFigure('x', { spec: 'GUARD', ...c }, {}, group); return hashFigure(S, group).hash; } finally { play.HOOKS.catalog = kit; }
};

test('every string trunk drew draws the same figure on a film: the hat shorthands, args the drawer reads or leaves', () => {
  for (const it of ['nametag:navy', 'cardigan:navy:mustard', 'scarf:mustard:x', 'hat:flat:aa3300', 'hat', 'hat:aa3300']) assert.equal(cast({ costume: [it] }), TRUNK[it], it);
});

test('a string no dresser takes and a preset no job names throw on a film, after the film took its own; a name a film registered in KNOWN is the film\'s', () => {
  for (const it of ['hat:cowbo', 'shrit:office', 'cap', 'star']) assert.throws(() => cast({ costume: ['hoodie:grey:down', it] }), new RegExp(`costume "${it}": no such layer`), it);
  assert.throws(() => cast({ costume: ['job:nobody'] }), /job:nobody: no such job/);
  W.KNOWN.add('star');
  try { assert.equal(cast({ costume: ['star', 'belt'] }), cast({ costume: ['belt'] }), 'star is left to the film\'s wrapper'); } finally { W.KNOWN.delete('star'); }
  W.KNOWN.add('hat');
  try { assert.throws(() => cast({ costume: ['hat:cowbo'] }), /no such layer/, 'a film that registers a kit name takes no kit layer\'s typo'); } finally { W.KNOWN.delete('hat'); }
});

test('a costume with no catalog throws; a cast entry with none builds', () => {
  assert.throws(() => cast({ costume: ['belt'] }, null), /cast x: a costume needs the kit's catalog/);
  assert.doesNotThrow(() => cast({}, null));
});

test("the stick-man pack's catalog names the extras as trunk's SPECS did, and dresses costume.js's layers", () => {
  for (const n of ['JUNE', 'OFFICER']) { const kit = play.HOOKS.catalog; play.HOOKS.catalog = COSTUME_CATALOG; try { const g = new THREE.Group(); assert.equal(hashFigure(play.castFigure(n, { spec: n }, {}, g), g).hash, TRUNK['spec:' + n], n); } finally { play.HOOKS.catalog = kit; } }
  assert.deepEqual(Object.keys(COSTUME_CATALOG.specs).sort(), ['BRAM', 'JUNE', 'MABEL', 'OFFICER', 'OTIS', 'WARREN', 'WREN']);
  assert.throws(() => cast({ costume: ['shirt:office'] }, COSTUME_CATALOG), /no such layer/, 'no wardrobe ships in the pack');
});

// a film's page: the engine and the film's own kit modules (hm-ep01 loads costume.js, hoodie.js, rail.js), then the catalog
const draws = how => +execFileSync(process.execPath, ['--input-type=module', '-e', `
  import { pathToFileURL } from 'node:url';
  const R = ${JSON.stringify(ROOT)}, S_ = p => import(pathToFileURL(R + '/styles/stick-man/' + p).href);
  globalThis.document = (await import(pathToFileURL(R + '/test/unit/look-fingerprint.mjs').href)).recordingDocument();
  (await S_('tools/gates/cordjump.mjs')).serveRoot();
  const play = await S_('engine/play.js'); for (const m of ['kit/cast/costume.js', 'kit/cast/hoodie.js', 'kit/cast/rail.js']) await S_(m);
  let n = 0; const r = Math.random; Math.random = () => { n++; return r(); };
  const load = () => S_('kit/cast/catalog.js').then(m => m.CATALOG);
  const cat = ${how === 'boot' ? 'await play.loadCatalog(load)' : 'await load()'};
  process.stdout.write('\\n' + (cat.dressers.length ? n : -1));`], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').pop();

test('loading the catalog as boot() does draws nothing from the page\'s Math.random, and reel.html loads it that way', () => {
  assert.ok(draws('import') > 0, 'control: a plain import of the catalog draws from it (the wardrobe\'s hull material)');
  assert.equal(draws('boot'), 0);
  for (const page of ['reel.html', 'tools/run/camtry-page.js']) {
    const src = readFileSync(join(ROOT, 'styles/stick-man', page), 'utf8');
    assert.doesNotMatch(src, /^import .*kit\/cast\/catalog\.js/m, `${page} imports no catalog before the film`);
    assert.match(src, /catalog: \(\) => import\(/, `${page} hands boot() a loader`);
  }
});

test('a Look\'s outfit goes to the dresser its part names: every outfit part\'s string, at each value of its first param, is taken by its own dresser', () => {
  const owner = it => CATALOG.dressers.find(d => d.takes(it))?.name;
  for (const P of Object.values(CATALOG.parts).filter(q => q.wear)) {
    const [first] = Object.entries(P.params), values = first?.[1].values?.length ? first[1].values : [first?.[1].default ?? null];
    for (const v of values) { const it = P.item({ ...Object.fromEntries(Object.entries(P.params).map(([k, d]) => [k, d.default])), ...(first && { [first[0]]: v }) }); assert.equal(owner(it), P.wear, `${P.name}: ${it}`); }
  }
});

test('fits.mjs checks the strings a film\'s wrapper hands the kit, not the film\'s own word', async () => {
  const { reachesKit, costumeFault } = await S_('tools/gates/fits.mjs'), prev = play.HOOKS.costume;
  play.HOOKS.costume = (S, l, o) => { const rest = l.filter(x => x !== 'star').map(x => (x === 'cop' ? 'job:police' : x)); if (rest.length) prev(S, rest, o); };
  try { assert.deepEqual([reachesKit(play.HOOKS, 'cop'), reachesKit(play.HOOKS, 'star')], [['job:police'], []]); } finally { play.HOOKS.costume = prev; }
  assert.equal(costumeFault(CATALOG)('job:police'), null);
});

test('an outfit part costs figure: one without it is refused, as a dress swap would leave the old layer on', async () => {
  const { definePart } = await S_('engine/figure/part.js'), base = { name: 'x', slot: 'x', label: 'X', wear: 'costume', read: () => ({}), item: () => 'belt', params: {} };
  assert.throws(() => definePart(base), /costs figure/);
  assert.doesNotThrow(() => definePart({ ...base, cost: 'figure' }));
});
