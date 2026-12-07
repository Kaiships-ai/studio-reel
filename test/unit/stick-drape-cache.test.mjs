// tier: heavy (~28 s)
// The drape settle cache (kit/cast/drape.js SETTLES, plan C5): a figure dressed again in the same pose draws exactly what an
// uncached build draws, the cache's entries never change once kept, a girth 0.01 apart is its own entry, and the frozen
// budgets of kit/look-budgets.json hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { hashFigure, recordingDocument } from './look-fingerprint.mjs';

globalThis.document = recordingDocument();
const { play, look } = await import('./wardrobe-measure.mjs');
const { SETTLES, SettleCache } = await import('../../styles/stick-man/kit/cast/drape.js');
const { createFigure } = await import('../../styles/stick-man/engine/figure.js');
const { CATALOG } = await import('../../styles/stick-man/kit/cast/catalog.js');
const BUDGETS = JSON.parse(readFileSync(new URL('../../styles/stick-man/kit/look-budgets.json', import.meta.url), 'utf8'));

const DRAPED = ['doctor', 'chef', 'florist', 'dress', 'sweater + skirt'];
// f with the cache off throughout, awaited when it is async (play() is)
const uncached = f => { SETTLES.on = false; let r; try { r = f(); } catch (e) { SETTLES.on = true; throw e; } if (r?.then) return r.finally(() => { SETTLES.on = true; }); SETTLES.on = true; return r; };
const entriesHash = () => { const h = createHash('sha256'); for (const [k, e] of SETTLES.entries) { h.update(k); for (const a of [e.input, e.x, e.p]) h.update(bytes(a)); } return h.digest('hex'); };
// the figure's golden hash and, exactly, every number of its cloth: the particles, their last positions (the velocity a next
// frame steps on from) and the points drawn (the golden rounds to 1e-5, too coarse for a settle's last velocities)
const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const clothOf = S => { const h = createHash('sha256'); for (const d of S.wardrobe?.drapes ?? []) { h.update(bytes(d.cloth.x)).update(bytes(d.cloth.p)); for (const q of d.ST.drawn ?? []) h.update(bytes(Float64Array.of(q.x, q.y, q.z))); } return h.digest('hex'); };
const hashOf = S => `${hashFigure(S).hash}.${clothOf(S)}`;

test('the budgets are the ones frozen before the first measurement', () => {
  assert.equal(BUDGETS.sliderP95Ms, 16);
  assert.equal(BUDGETS.swapP95Ms, 100);
  assert.equal(BUDGETS.settleCacheBytes, 8e6);
  assert.equal(SETTLES.budget, BUDGETS.settleCacheBytes);
});

test('a draped look built again in the same pose takes its settled cloth from the cache and draws what an uncached build draws (the florist\'s apron is the chef\'s: its first build already hits)', async () => {
  for (const [n, body] of [...DRAPED.map(n => [n, 'adult']), ['dress', 'thin']]) {
    const want = hashOf(await uncached(() => play(look(n), body, 'stand', { to: 4 })));
    const first = hashOf(await play(look(n), body, 'stand', { to: 4 }));
    const h1 = SETTLES.hits, again = hashOf(await play(look(n), body, 'stand', { to: 4 }));
    assert.equal(first, want, `${n} on ${body}: the build that fills the cache`);
    assert.equal(again, want, `${n} on ${body}: the build that reads it`);
    assert.ok(SETTLES.hits > h1, `${n} on ${body}: the second build hit the cache`);
  }
});

test('a walk in the dress after a cached settle steps on exactly as an uncached one (the settled velocities are kept too)', async () => {
  await play(look('dress'), 'adult', 'walk', { to: 0 });
  const want = hashOf(await uncached(() => play(look('dress'), 'adult', 'walk', { to: 12 }))), h0 = SETTLES.hits;
  assert.equal(hashOf(await play(look('dress'), 'adult', 'walk', { to: 12 })), want);
  assert.ok(SETTLES.hits > h0, 'the walk\'s first frame came from the cache');
});

test('a seeded swap walk leaves every kept settle unchanged and each swap equals a fresh uncached build', () => {
  const POSE = { neck: { nod: 6, turn: 12 }, spine: { bend: 8, twist: 6 }, armR: { raise: 30 } }, slots = [...new Set(Object.values(CATALOG.parts).filter(P => P.wear).map(P => P.slot))];
  const patchOf = list => { const L = CATALOG.lookOf({ costume: list }); return { parts: { ...Object.fromEntries(slots.map(s => [s, null])), ...L.parts }, layers: L.layers ?? [] }; };
  const show = f => { f.S.pose2(POSE); f.S.face({ t: 0, expr: 'neutral', cam: [3, -0.6, 1.2] }); return hashOf(f.S); };
  const base = { name: 'walk', body: {}, parts: { hair: { part: 'toonHair', params: { style: 'side' } } } }, fig = createFigure(base, CATALOG);
  const before = entriesHash(), kept = new Map(SETTLES.entries);
  let seed = 7; const next = k => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed % k; };
  for (let i = 0; i < 6; i++) {
    const n = [...DRAPED, 'office', 'nurse'][next(7)], girth = [1, 1.3, 1.31][next(3)], r = fig.apply({ ...patchOf(look(n)), body: { girth } });
    assert.ok(r.ok, r.error);
    const got = show(fig), fresh = uncached(() => createFigure(fig.look, CATALOG)), want = uncached(() => show(fresh)); fresh.dispose();
    assert.equal(got, want, `swap ${i}: ${n} at girth ${girth}`);
  }
  fig.dispose();
  const after = createHash('sha256'); for (const [k, e] of kept) { after.update(k); for (const a of [e.input, e.x, e.p]) after.update(bytes(a)); }
  assert.equal(after.digest('hex'), before, 'the settles kept before the walk are byte for byte as they were');
});

// a change of only a seat or only an arm (the guide is pushed off both, so its points move too): a miss, then the cloth an
// uncached settle lays
test('a seat moved 1 cm misses and lays the cloth an uncached settle lays', async () => {
  const S = await play(look('dress'), 'adult', 'seated', { to: 0 }), d = S.wardrobe.drapes[0], move = k => { for (const b of new Set([...S.obstacles, ...S.rest])) for (const v of [b.lo, b.hi]) v[0] += k; };   // (rest holds the same boxes: each moved once)
  const settle = t => { d.update(); d.step(t); return clothOf(S); };
  const here = settle(1000), m0 = SETTLES.misses; move(0.01);
  const moved = settle(2000), fresh = uncached(() => settle(3000));
  assert.notEqual(fresh, here, 'the seat moved 1 cm moves the cloth (else this case shows nothing)');
  assert.equal(SETTLES.misses, m0 + 1, 'the moved seat missed');
  assert.equal(moved, fresh, 'and laid the cloth an uncached settle lays');
});

test('an arm pressed into the skirt misses and lays the cloth an uncached settle lays', () => {
  const fig = createFigure({ name: 'arms', body: {}, parts: { hair: { part: 'toonHair', params: { style: 'side' } }, dress: { part: 'dress' } }, layers: ['dress'] }, CATALOG), d = fig.S.wardrobe.drapes[0];
  const settle = (raise, t) => { fig.S.pose2({ armL: { raise: 4 }, armR: { raise } }); d.step(t); return clothOf(fig.S); };
  const down = settle(0, 1000), m0 = SETTLES.misses, out = settle(-8, 2000), fresh = uncached(() => settle(-8, 3000));
  assert.notEqual(fresh, down, 'the arm moves the cloth (else this case shows nothing)');
  assert.equal(SETTLES.misses, m0 + 1, 'the other arm missed');
  assert.equal(out, fresh, 'and laid the cloth an uncached settle lays');
  fig.dispose();
});

test('a girth 0.01 apart is its own entry, never the neighbour\'s settle', async () => {
  SETTLES.clear(); const m0 = SETTLES.misses;   // (the earlier tests' entries could fill the budget, and a put would then evict)
  await play(look('dress'), 'adult', 'stand', { to: 0, spec: { girth: 1.21 } });
  const m1 = SETTLES.misses; await play(look('dress'), 'adult', 'stand', { to: 0, spec: { girth: 1.22 } });
  assert.ok(m1 > m0 && SETTLES.misses > m1, 'each girth missed');
  assert.equal(SETTLES.entries.size, 2, 'both girths kept, each its own entry');
});

test('the cache holds no more than its budget, oldest out first, and refuses an input that only shares a hash', () => {
  const C = new SettleCache(3 * 24 * 3), a = k => Float64Array.from([k, 1, 2]);
  for (let k = 0; k < 5; k++) C.put(a(k), a(k), a(k));
  assert.ok(C.bytes <= C.budget); assert.deepEqual([...C.entries.values()].map(e => e.input[0]), [2, 3, 4]);
  assert.ok(C.get(a(4))); assert.equal(C.get(a(0)), null);
  const big = Float64Array.from({ length: 20 }, () => 7); C.put(big, big, big);
  assert.equal(C.get(big), null, 'an entry over the whole budget is never kept'); assert.equal(C.entries.size, 3); assert.ok(C.bytes <= C.budget);
  const [key, e] = [...C.entries][0]; C.entries.set(key, { ...e, input: Float64Array.from([9, 9, 9]) });
  assert.equal(C.get(a(2)), null, 'an entry under the same key with other inputs is a miss');
});

test('a host retire hook holds the replaced figure until it says so; by default it is disposed in the commit', () => {
  const base = { name: 'r', body: {}, parts: { hair: { part: 'toonHair', params: { style: 'side' } } } }, gone = new Set();
  const watch = S => { const ms = []; S.root.traverse(o => { for (const m of [o.material].flat()) if (m?.isMaterial) { ms.push(m); m.addEventListener('dispose', () => gone.add(m)); } }); return ms; };
  const held = [], fig = createFigure(base, CATALOG, { retire: d => held.push(d) }), old = watch(fig.S);
  assert.ok(fig.apply({ parts: { dress: { part: 'dress' } }, layers: ['dress'] }).ok);
  assert.equal(old.filter(m => gone.has(m)).length, 0, 'nothing of the old figure disposed before the host retires it');
  assert.equal(held.length, 1); held.pop()();
  assert.ok(old.some(m => gone.has(m)), 'the host\'s retire disposed it');
  const now = createFigure(base, CATALOG), old2 = watch(now.S);
  assert.ok(now.apply({ parts: { dress: { part: 'dress' } }, layers: ['dress'] }).ok);
  assert.ok(old2.some(m => gone.has(m)), 'with no hook the commit disposed it');
  fig.dispose(); now.dispose();
});
