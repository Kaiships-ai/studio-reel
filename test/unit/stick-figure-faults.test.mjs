// tier: heavy (~10 s)
// createFigure's review faults (PR #221 round 1), each a behaviour a dashboard sees: a job outfit or a wardrobe call on one
// figure never writes the hair every figure of the same style shares; a colour param takes only the form its factory
// takes; a costume hat's flying twin lives under fig.root and never piles up; a costume that throws leaves nothing built
// behind; a throwaway part cache can be cleared. Round 2: a figure-cost apply keeps where the figure stands and what it holds;
// the cache drops idle shapes past its byte budget; createFigure refuses what person() refuses; the perf probe's steps are
// all real changes on the cache they claim. Round 3: lookOf and a name that is not a string; the cache walks any shape once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';
import { POSE } from './hair-swap.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const { wardrobe } = await S_('kit/cast/wardrobe.js');
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { PartCache } = await S_('engine/figure/cache.js');
const { parseLook, LookError } = await S_('engine/figure/look.js'), { definePart, defineCatalog } = await S_('engine/figure/part.js');
const { TOON_HAIR } = await S_('kit/cast/parts/hair.js'), { hairShape } = await S_('kit/cast/hair.js'), { lookOf } = await S_('kit/cast/legacy.js');
const { inspect } = await S_('engine/figure/inspect.js'), { swapSeries, seriesFaults } = await S_('tools/run/swapseries.mjs');

const BODY = CATALOG.cast.GUARD.body;
const side = ({ costume, ...body } = BODY, cat = CATALOG) => ({ name: 'faults', body, parts: { hair: { part: 'toonHair', params: { style: 'side' } }, ...(costume && cat.lookOf({ costume }).parts) } });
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

test('a costume that throws leaves nothing behind: createFigure and a figure-cost apply dispose the half-built figure', () => {
  const built = [], boom = { name: 'boom', takes: it => it === 'boom', put: (S, items, o) => { const own = [...geometries(S.root), ...geometries(o.group)].filter(g => !g.userData.cached); built.push({ S, group: o.group, n: own.length, gone: watchDispose(own) }); throw new Error('boom'); } };
  const cape = definePart({ name: 'cape', slot: 'cape', label: 'Cape', wear: 'boom', cost: 'figure', read: it => (it === 'boom' ? {} : null), item: () => 'boom' });
  const cat = defineCatalog({ ...CATALOG, slots: [...CATALOG.slots, 'cape'], parts: [...Object.values(CATALOG.parts), cape], dressers: [...CATALOG.dressers, boom], lookOf: spec => lookOf(spec, cat) });
  const half = b => {
    assert.equal(b.S.root.parent, null, 'never added');
    assert.equal(b.gone.size, b.n, 'every geometry it built disposed');
    assert.equal(b.group.children.length, 0, 'its loose group emptied');
  };
  assert.throws(() => createFigure(side({ ...BODY, costume: ['cap:police', 'boom'] }, cat), cat), /boom/);
  half(built[0]);
  const fig = createFigure(side(), cat), S = fig.S, kids = [...fig.root.children];
  const r = fig.apply({ parts: cat.lookOf({ costume: ['cap:police', 'boom'] }).parts });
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

test('a figure-cost apply keeps the figure where it stands, its solids, its held props and its last face', () => {
  const fig = createFigure(side(), CATALOG), S = fig.S, solid = [{ lo: [0, 0, 0], hi: [1, 1, 1] }];
  S.place({ pos: [1.5, -2, 0], yaw: 30 }); S.obstacles = solid;
  S.pose2({ ...POSE, x_hpR_phone: 1 }); S.face({ t: 0, expr: 'neutral', cam: [0, -4, 1.6] });
  const props = { ...S.props }, at = S.root.position.toArray(), turn = S.root.quaternion.toArray(), roll = S.faceRoll;
  assert.ok(Object.keys(props).length, 'the pose put a prop in the hand');
  assert.ok(fig.apply({ body: { shirt: [0.2, 0.3, 0.4] } }).ok);
  assert.notEqual(fig.S, S, 'a shirt is a figure-cost change: read fig.S again');
  assert.deepEqual(fig.S.root.position.toArray(), at, 'the place');
  assert.deepEqual(fig.S.root.quaternion.toArray(), turn); assert.equal(fig.S.yaw, S.yaw, 'the yaw');
  assert.equal(fig.S.obstacles, solid, 'the set\'s solids');
  for (const [id, o] of Object.entries(props)) { assert.equal(fig.S.props[id], o, id); assert.equal(o.parent, fig.S.root, `${id} moved to the new figure`); }
  assert.equal(fig.S.faceRoll, roll, 'the last face');
  fig.dispose();
});

test('the part cache drops idle shapes past its byte budget, oldest first, and never a worn one', t => {
  const painted = style => { const { key, shape } = cache.acquire(TOON_HAIR, { style, col: null }); for (const m of [shape.scalp, ...shape.buns, ...shape.locks]) m.shade(); return key; };
  const cache = new PartCache({ bytes: 20e6 }), side = painted('side'), one = cache.bytes();
  t.diagnostic(`side, painted: ${(one / 1e6).toFixed(1)} MB held`);
  assert.ok(one > 8e6, 'a painted toon hair holds its geometry and its shade');
  const crop = painted('crop'); assert.deepEqual([cache.refs(side), cache.refs(crop)], [1, 1]);
  painted('afro'); assert.equal(cache.entries.size, 3, 'worn shapes stay past the budget');
  for (const k of [...cache.entries.keys()]) cache.release(k);
  t.diagnostic(`all idle: ${(cache.bytes() / 1e6).toFixed(1)} MB held of a 20 MB budget`);
  assert.ok(cache.bytes() <= 20e6); assert.ok(!cache.entries.has(side), 'the oldest idle shape went first');
  assert.ok(cache.entries.size >= 1);
  cache.clear();
});

test('createFigure and apply refuse a Look person() would refuse, and inspect names a figure with no hair', () => {
  assert.throws(() => createFigure({ body: { motionBody: 'heavy', faceAge: 'child' } }, CATALOG), e => e instanceof LookError && /face\|child\|heavy: untested/.test(e.message));
  const fig = createFigure(side(), CATALOG), S = fig.S, r = fig.apply({ body: { motionBody: 'heavy', faceAge: 'child' } });
  assert.deepEqual([r.ok, r.field], [false, 'body']); assert.equal(fig.S, S, 'the figure as it was');
  assert.deepEqual(inspect(fig.look, CATALOG).problems, []);
  assert.ok(fig.apply({ parts: { hair: null } }).ok, 'no hair builds, as person() builds it');
  assert.deepEqual(inspect(fig.look, CATALOG).problems.map(p => p.split(':')[0]), ['noHair']);
  assert.deepEqual(inspect(parseLook({ body: { bald: true } }, CATALOG), CATALOG).problems, []);
  assert.deepEqual(inspect(parseLook({ body: { bald: true, motionBody: 'child' } }, CATALOG), CATALOG).problems, ['face|adult|child: untested (no row: not measured)'], 'a body sample naming no face age builds, its face pair a problem');
  fig.dispose();
});

test('a draft hair style is refused by hairShape too, unless draft is set', () => {
  assert.throws(() => hairShape('bob'), /draft/);
  assert.ok(hairShape('bob', { draft: true }).scalp);
});

test('a live param needs the part\'s update, is never a shape param, and a part itself is never live', () => {
  const n = { kind: 'number', label: 'N', min: 0, max: 1, default: 0, cost: 'live' };
  assert.throws(() => definePart({ name: 'p', slot: 'head', label: 'P', params: { n }, build: () => null }), /a live param needs update/);
  assert.throws(() => definePart({ name: 'p', slot: 'head', label: 'P', params: { n: { ...n, shape: true } }, shape: () => ({}), dress: () => null, update() {} }), /never live/);
  assert.throws(() => definePart({ name: 'p', slot: 'head', label: 'P', cost: 'live', params: {}, build: () => null }), /cost is one of dress, figure, stage/);
  assert.ok(definePart({ name: 'p', slot: 'head', label: 'P', params: { n }, build: () => null, update() {} }));
});

test('lookOf reads hair: null as no hair', () => {
  const look = lookOf({ name: 'n', shirt: [0.2, 0.3, 0.4], hair: null }, CATALOG);
  assert.equal(look.opaque, undefined); assert.deepEqual(look.parts, {});
});

test('a catalog refuses an outfit layer whose dresser it does not hold; a Look wearing a costume list in body wears it in its slots, in place of the outfit it named', () => {
  assert.throws(() => defineCatalog({ ...CATALOG, parts: Object.values(CATALOG.parts), dressers: CATALOG.dressers.filter(d => d.name !== 'hoodie') }), /hoodie is put on by hoodie, not one of costume, wardrobe/);
  const look = parseLook({ ...side(), body: { ...BODY, costume: ['cap:police'] } }, CATALOG);
  assert.deepEqual([look.body.costume, look.parts.hat.part, look.layers], [undefined, 'cap', ['hat']]);
  const flat = parseLook({ ...side({ ...BODY, costume: ['cap:police'] }), body: { ...BODY, costume: ['hat:flat'] } }, CATALOG);
  assert.deepEqual([flat.parts.hat.part, flat.layers], ['hat', ['hat']]);
});

test('the perf-swap schedule: every step a real change, warm on the warm cache, cold on a new one', async () => {
  const STYLES = ['a', 'b', 'c'], page = () => { let worn = 'a', cache = 'warm'; const warmHas = new Set(['a']), log = [];
    return { log, go: async (style, { cold }) => {
      if (cold) cache = 'cold';
      const row = { plan: { steps: style === worn ? [] : [{ slot: 'hair' }] }, cache, frameMs: 1, hit: cache === 'warm' && warmHas.has(style) };
      if (cache === 'warm') warmHas.add(style); worn = style; log.push(row); return row; } }; };
  const p = page(), s = await swapSeries(p.go, STYLES, 2);
  assert.deepEqual([s.warm.length, s.cold.length], [6, 6]);
  assert.deepEqual(seriesFaults(s), []);
  assert.ok(s.warm.every(r => r.hit), 'every warm step finds its shape in the warm cache');
  const q = page(), old = { warm: [], cold: [] };   // round 1's loop: a warm step after each cold one, on the style it wears
  for (const st of STYLES) await q.go(st, {});
  for (const st of [...STYLES.slice(1), STYLES[0]]) { old.warm.push(await q.go(st, {})); old.cold.push(await q.go(STYLES[(STYLES.indexOf(st) + 1) % 3], { cold: true })); }
  assert.ok(seriesFaults(old).some(f => /warm \d: (empty plan|on the cold cache)/.test(f)), 'the round 1 schedule is caught');
});

test('lookOf reads a name that is not a string as opaque, with no name', () => {
  const look = lookOf({ name: 42, shirt: [0.2, 0.3, 0.4] }, CATALOG);
  assert.equal(look.opaque, true); assert.equal(look.name, undefined);
});

test('the part cache counts and disposes a geometry once, however deep it sits or often it is named, in a shape with a cycle', () => {
  const g = new THREE.BoxGeometry(), sh = { a: { b: { c: { d: { e: { f: g } } } } }, again: g }; sh.self = sh;
  const P = definePart({ name: 'deep', slot: 'head', label: 'Deep', params: { k: { kind: 'enum', label: 'K', values: ['x'], default: 'x', cost: 'dress', shape: true } }, shape: () => sh, dress: () => new THREE.Group() });
  const cache = new PartCache(), { key } = cache.acquire(P, { k: 'x' }), own = Object.values(g.attributes).reduce((n, a) => n + a.array.byteLength, g.index.array.byteLength);
  assert.equal(cache.bytes(), own);
  const gone = watchDispose([g]); cache.release(key); cache.clear();
  assert.equal(gone.size, 1);
});

test('a figure rebuild takes the new body\'s scale, as a fresh build does', () => {
  const fig = createFigure(side(), CATALOG);
  assert.ok(fig.apply({ body: { scale: 0.62 } }).ok);
  const fresh = createFigure(fig.look, CATALOG);
  assert.equal(fig.S.root.scale.x, 0.62); assert.equal(seen(fig.S), seen(fresh.S));
  fig.dispose(); fresh.dispose();
});

test('a rebuild and dispose() never dispose the face mark plane and texture every figure shares', () => {
  const A = createFigure(side(), CATALOG), B = createFigure(side(), CATALOG), cam = [0, -4, 1.6];
  for (const f of [A, B]) f.S.face({ t: 0, expr: 'sleep', cam });
  const cards = []; B.root.traverse(o => o.userData.sharedMap && cards.push(o));
  assert.ok(cards.length, 'the sleep face shows a zzz card');
  const gone = watchDispose(cards.flatMap(o => [o.geometry, o.material.map]));
  assert.ok(A.apply({ body: { shirt: [0.2, 0.3, 0.4] } }).ok); A.dispose();
  assert.equal(gone.size, 0);
  B.dispose();
});

test('apply refuses a stage-cost change, and inspect lists a refused pair instead of throwing', () => {
  const P = definePart({ name: 'lamp', slot: 'head', label: 'Lamp', params: { on: { kind: 'bool', label: 'On', default: false, cost: 'stage' } }, build: () => new THREE.Group() });
  const cat = defineCatalog({ ...CATALOG, parts: [...Object.values(CATALOG.parts), P] });
  const fig = createFigure({ ...side(), parts: { ...side().parts, head: { part: 'lamp' } } }, cat), r = fig.apply({ parts: { head: { params: { on: true } } } });
  assert.deepEqual([r.ok, r.field], [false, 'parts.head']); assert.equal(fig.look.parts.head.params.on, false);
  fig.dispose();
  const bad = { ...parseLook(side(), CATALOG), body: { motionBody: 'heavy', faceAge: 'child' } };
  assert.match(inspect(bad, CATALOG).problems.join(), /face\|child\|heavy: untested/);
});
