// The Quầy's Tủ (styles/stick-man/quay/closet.js) reads its shelves from the catalog: every count it shows is the catalog's,
// counted here a second way from the parts themselves, and every tile's patch does what the tile says on a live figure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, recordingDocument } from './look-fingerprint.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { mergeLook, parseLook } = await S_('engine/figure/look.js');
const { HAIR_DRAFTS } = await S_('kit/cast/hair.js'), { LOOKS } = await S_('kit/cast/sheetcells.js'), { BODY_NAMES } = await S_('motion-lib/bodies.js');
const { BODIES: GOLDEN_BODIES } = await import('./look-fingerprint.mjs');
const { shelves, count, tilePatch, worn, firstPatches, CLOSET_BODIES } = await S_('quay/closet.js');
const SH = shelves(CATALOG), shelf = id => SH.find(s => s.id === id), heads = Object.values(CATALOG.parts).filter(P => !P.wear);

test('every shelf count is the catalog\'s count', () => {
  assert.deepEqual(SH.map(s => s.id), ['body', 'hair', 'outfit']);
  assert.equal(count(shelf('hair')), CATALOG.parts.toonHair.params.style.values.length + HAIR_DRAFTS.length + heads.filter(P => P.name !== 'toonHair').length, 'Tóc: the toon styles, the drafts, every other hair, hat and glasses part');
  assert.equal(count(shelf('outfit')), LOOKS.length, 'Quần áo: the costume sheet\'s looks');
  assert.equal(count(shelf('body')), 5, 'Dáng: Kai\'s five bodies');
  for (const s of SH) for (const g of s.groups) assert.ok(g.tiles.length, `${s.id}/${g.id} is not empty`);
  const ids = SH.flatMap(s => s.groups.flatMap(g => g.tiles.map(t => t.id)));
  assert.equal(new Set(ids).size, ids.length, 'every tile id once');
});

test('the five bodies are the golden body cases, each a body type the motion library has', () => {
  assert.deepEqual([...CLOSET_BODIES].sort(), [...GOLDEN_BODIES].sort());
  for (const b of CLOSET_BODIES) assert.ok(BODY_NAMES.includes(b), b);
});

// the empty Tủ's first click: every body gets a figure, in the start's coat where the fits table lets it (not thin)
test('every body can be the first figure from the empty closet', () => {
  const start = mergeLook({ name: 't', body: {}, parts: { hair: { part: 'toonHair', params: { style: 'side' } } } }, shelf('outfit').groups[0].tiles[0].patch), shirt = [];
  for (const t of shelf('body').groups[0].tiles) {
    const [dressed, bare] = firstPatches(t, CATALOG); let f;
    try { f = createFigure(mergeLook(start, dressed), CATALOG); } catch { shirt.push(t.value); f = createFigure(mergeLook(start, bare), CATALOG); }
    assert.ok(worn(t, f.look), t.id); f.dispose();
  }
  assert.deepEqual(shirt, ['thin'], 'only thin starts in its shirt');
});

test('the draped outfits are the looks with a layer that hangs', () => {
  const draped = shelf('outfit').groups[0].tiles.filter(t => t.draped).map(t => t.value);
  assert.deepEqual(draped, ['doctor', 'chef', 'florist', 'dress', 'sweater + skirt']);
});

// one figure, every tile clicked in turn: an open tile is worn after its apply; a draft, and the thin body in the doctor's
// coat (the fits table blocks its stethoscope on that body), are refused with their field and change nothing. The open toon
// styles past the first share one patch shape and differ only in the style's value: their Looks are read by the catalog
// (the same check apply runs) instead of built, as building each one's shape is 4 s here (lane 3 builds them all on the GPU)
test('a tile click wears what the tile names, a refused one says its field and leaves the figure as it was', () => {
  const start = mergeLook({ name: 't', body: { shirt: [0.62, 0.62, 0.66] }, parts: { hair: { part: 'toonHair', params: { style: 'side' } } } }, shelf('outfit').groups[0].tiles[0].patch);
  const fig = createFigure(start, CATALOG), bodies = shelf('body').groups[0].tiles, [first, ...styles] = shelf('hair').groups.find(g => g.id === 'open').tiles;
  for (const t of styles) { const L = mergeLook(fig.look, tilePatch(t, fig.look)); assert.doesNotThrow(() => parseLook(L, CATALOG), t.id); assert.ok(worn(t, L), t.id); }
  const draft = shelf('hair').groups.find(g => g.id === 'drafts').tiles[0];
  assert.throws(() => parseLook(mergeLook(fig.look, tilePatch(draft, fig.look)), CATALOG), /style/, 'control: the same read refuses a draft');
  const tiles = [...bodies.slice(1), bodies[0], first, ...shelf('hair').groups.filter(g => g.id !== 'open').flatMap(g => g.tiles), ...shelf('outfit').groups[0].tiles], refused = [];
  try {
    for (const t of tiles) {
      const before = JSON.stringify(fig.look), r = fig.apply(tilePatch(t, fig.look));
      if (r.ok) { assert.ok(worn(t, fig.look), `${t.id} is worn after its click`); continue; }
      refused.push(`${t.id} ${r.field}`); assert.equal(JSON.stringify(fig.look), before, `${t.id}: the Look is unchanged`);
    }
    assert.deepEqual(refused, ['body:thin body', ...HAIR_DRAFTS.map(v => `draft:${v} parts.hair.params.style`)]);
    const hat = shelf('hair').groups.find(g => g.id === 'head').tiles[0];
    fig.apply(tilePatch(hat, fig.look)); assert.ok(worn(hat, fig.look));
    assert.ok(fig.apply(tilePatch(hat, fig.look)).ok); assert.ok(!worn(hat, fig.look), 'a worn hat clicked again comes off');
  } finally { fig.dispose(); }
});
