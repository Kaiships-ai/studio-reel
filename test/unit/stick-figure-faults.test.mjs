// createFigure's review faults (PR #221 round 1), each a behaviour a dashboard sees: a job outfit or a wardrobe call on one
// figure never writes the hair every figure of the same style shares; a colour param takes only the form its factory
// takes; a costume hat's flying twin lives under fig.root and never piles up; a costume that throws leaves nothing built
// behind; a throwaway part cache can be cleared.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';
import { POSE } from './hair-swap.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
const { wardrobe } = await S_('kit/cast/wardrobe.js');
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { PartCache } = await S_('engine/figure/cache.js');
const { parseLook, LookError } = await S_('engine/figure/look.js'), { definePart } = await S_('engine/figure/part.js'), { HOOKS } = await S_('engine/play.js');
const { TOON_HAIR } = await S_('kit/cast/parts/hair.js');

const BODY = CATALOG.cast.GUARD.body;
const side = (body = BODY) => ({ name: 'faults', body, parts: { hair: { part: 'toonHair', params: { style: 'side' } } } });
const seen = S => (S.pose2(POSE), hashFigure(S).hash);
const scalp = f => f.S.parts.hair.children[0].children[0];
const geometries = top => { const out = new Set(); top.traverse(o => o.geometry && out.add(o.geometry)); return [...out]; };
const watchDispose = list => { const gone = new Set(); for (const g of list) g.addEventListener('dispose', () => gone.add(g)); return gone; };

test('a job outfit and a direct wardrobe call each tuck their own copy of the hair; the figure sharing the shape keeps its own', () => {
  const cache = new PartCache(), A = createFigure(side(), CATALOG, { cache }), a0 = seen(A.S);
  const B = createFigure(side({ ...BODY, costume: ['job:police'] }), CATALOG, { cache });
  assert.notEqual(scalp(B).geometry, scalp(A).geometry, 'job:police (a cap:police inside) tucks its own copy');
  assert.equal(seen(A.S), a0, 'job:police left the shared hair as built');
  const C = createFigure(side(), CATALOG, { cache });
  assert.equal(scalp(C).geometry, scalp(A).geometry, 'a figure with no costume shares the shape');
  wardrobe(C.S, ['cap:pilot']);
  assert.notEqual(scalp(C).geometry, scalp(A).geometry, 'a wardrobe call on a built figure copies before it writes');
  assert.equal(seen(A.S), a0, 'the wardrobe call left the shared hair as built');
  for (const f of [A, B, C]) f.dispose();
  cache.clear();
});

test('a colour param takes only the form its factory takes, and a part must name the form', () => {
  const look = parts => ({ body: {}, parts });
  const refuse = (parts, field, form) => assert.throws(() => parseLook(look(parts), CATALOG), e => e instanceof LookError && e.field === field && e.message.includes(form), field);
  refuse({ head: { part: 'bowler', params: { c: '#112233' } } }, 'parts.head.params.c', '[r, g, b]');
  refuse({ hair: { part: 'toonHair', params: { col: '#112233' } } }, 'parts.hair.params.col', '[r, g, b]');
  refuse({ head: { part: 'railCap', params: { a: [0.1, 0.2, 0.3] } } }, 'parts.head.params.a', "'#rrggbb'");
  assert.equal(parseLook(look({ head: { part: 'railCap', params: { a: '#112233' } } }), CATALOG).parts.head.params.a, '#112233');
  assert.deepEqual(parseLook(look({ head: { part: 'bowler', params: { c: [0.1, 0.2, 0.3] } } }), CATALOG).parts.head.params.c, [0.1, 0.2, 0.3]);
  assert.throws(() => definePart({ name: 'p', slot: 'head', label: 'P', params: { c: { kind: 'colour', label: 'C', default: [0, 0, 0], cost: 'dress' } }, build: () => null }), /names its form/);
});

test('a costume hat\'s flying twin sits under fig.root, and a rebuild and dispose() clear and dispose the old one', () => {
  const fig = createFigure(side({ ...BODY, costume: ['cap:police'] }), CATALOG), loose = () => fig.root.children.filter(o => o !== fig.S.root);
  assert.deepEqual(loose(), [fig.group], 'the loose group is in the figure');
  assert.equal(fig.group.children.length, 1, 'one flying twin');
  const first = watchDispose(geometries(fig.group));
  assert.ok(fig.apply({ body: { shirt: [0.2, 0.3, 0.4] } }).ok);
  assert.deepEqual(loose(), [fig.group]); assert.equal(fig.group.children.length, 1, 'still one twin after a rebuild');
  assert.ok(first.size > 0, 'the old twin\'s geometry disposed');
  const second = watchDispose(geometries(fig.group)), group = fig.group;
  fig.dispose();
  assert.equal(group.children.length, 0); assert.ok(second.size > 0, 'dispose() disposes the twin');
});

test('a costume that throws leaves nothing behind: createFigure and a figure-cost apply dispose the half-built figure', t => {
  const prev = HOOKS.costume, built = [];
  HOOKS.costume = (S, list, o) => {
    prev(S, list.filter(x => x !== 'boom'), o);
    if (list.includes('boom')) { const own = [...geometries(S.root), ...geometries(o.group)].filter(g => !g.userData.cached); built.push({ S, group: o.group, n: own.length, gone: watchDispose(own) }); throw new Error('boom'); }
  };
  t.after(() => { HOOKS.costume = prev; });
  const half = b => {
    assert.equal(b.S.root.parent, null, 'never added');
    assert.equal(b.gone.size, b.n, 'every geometry it built disposed');
    assert.equal(b.group.children.length, 0, 'its loose group emptied');
  };
  assert.throws(() => createFigure(side({ ...BODY, costume: ['cap:police', 'boom'] }), CATALOG), /boom/);
  half(built[0]);
  const fig = createFigure(side(), CATALOG), S = fig.S, kids = [...fig.root.children];
  const r = fig.apply({ body: { costume: ['cap:police', 'boom'] } });
  assert.deepEqual([r.ok, r.error], [false, 'boom']);
  assert.equal(fig.S, S); assert.deepEqual(fig.root.children, kids, 'the figure as it was');
  half(built[1]);
  fig.dispose();
});

test('cache.clear() disposes every shape it holds, and refuses while a figure wears one', () => {
  const cache = new PartCache(), { key, shape } = cache.acquire(TOON_HAIR, { style: 'afro', col: null });
  const gone = watchDispose([shape.scalp.geo, shape.scalp.hull]);
  assert.throws(() => cache.clear(), /still worn/);
  cache.release(key); cache.clear();
  assert.equal(cache.entries.size, 0); assert.equal(gone.size, 2);
});
