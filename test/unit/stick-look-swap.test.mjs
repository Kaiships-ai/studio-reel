// tier: heavy
// A look change never leaves a figure half changed (PR #221 closed on it: a throw after the hair was swapped in place
// corrupted the part cache's counts). The sweep runs fig.apply once to list every call it makes into what it does not own
// (the part cache, each part and dresser of the catalog, the figure's hair and body methods, retire, every geometry,
// material and texture dispose), then once per call with that call throwing (an Error, a string, undefined, an object with
// no toString, in turn; without LOOK_SWAP_ALL=1 only the first and last call of each kind). Each run must end in one of two states and apply must return, never throw:
//   before: ok false; the same fig.S, objects, hair, Look and fingerprint, the cache counts as they were, nothing live disposed
//   after:  ok true; the fingerprint of a fresh build of the new Look, the cache counts of a clean apply, nothing of it disposed
// and the cache counts back to where they started once the figure is disposed. The control runs the same sweep on figure.js
// as it was before the swap (test/fixtures/look-swap/figure-inplace.js.txt): it must fail. LOOK_SWAP_PROOF=<file> writes the table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';
import { POSE } from './hair-swap.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { PartCache } = await S_('engine/figure/cache.js');
const { definePart, defineCatalog } = await S_('engine/figure/part.js');

// the calls apply makes, by name; armed: the index of the one that throws
const R = { on: false, calls: [], armed: -1 };
const THROWN = [k => new TypeError(`boom ${k}`), k => `boom ${k}`, () => undefined, () => Object.create(null)];
const THROWN_NAMES = ['TypeError', 'string', 'undefined', 'object, no toString'];
function tick(name) {
  if (!R.on) return;
  const k = R.calls.length; R.calls.push(name);
  if (k === R.armed) { R.on = false; R.hit = name; throw THROWN[k % THROWN.length](k); }
}
const seam = (name, f) => function (...a) { tick(name); return f.apply(this, a); };
const wrapFns = (o, prefix) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'function' ? seam(`${prefix}.${k}`, v) : v]));

const parts = Object.values(CATALOG.parts).map(P => definePart(wrapFns(P, P.name)));
const CAT = defineCatalog({ ...CATALOG, parts, dressers: CATALOG.dressers.map(d => wrapFns(d, `dresser ${d.name}`)), check: seam('catalog.check', CATALOG.check), expand: seam('catalog.expand', CATALOG.expand) });
const cache = new PartCache();
// release is a count taken off and a trim that never throws (cache.js): the disposes in that trim are its seams, as acquire's
// shape build is acquire's
cache.acquire = seam('cache.acquire', PartCache.prototype.acquire.bind(cache));
const retire = seam('retire', d => d());
const S_METHODS = ['stageHair', 'swapHair', 'wearHair', 'dropHair', 'setBody'];
const disposed = new Set();
for (const [name, proto] of [['geometry', THREE.BufferGeometry.prototype], ['material', THREE.Material.prototype], ['texture', THREE.Texture.prototype]]) {
  const d = proto.dispose;
  proto.dispose = function () { tick(`${name}.dispose`); if (R.on || R.armed >= 0) disposed.add(this); return d.call(this); };
}

const outfit = list => CATALOG.lookOf({ costume: list }).parts;
const LOOK = { name: 'swap', body: CATALOG.cast.GUARD.body, parts: { hair: { part: 'toonHair', params: { style: 'side' } }, ...outfit(['cap:police']) } };
const PATCHES = {
  'hair part (dress)': { parts: { hair: { part: 'curls', params: { tilt: 10 } } } },   // curls: its shape builds in 45 ms, a toon hair's in 150
  'shirt (figure)': { body: { shirt: [0.2, 0.3, 0.4] } },
  'hair colour (live)': { parts: { hair: { params: { col: [0.62, 0.44, 0.26] } } } },
  'skin and hair colour (live)': { body: { skin: [0.2542, 0.1022, 0.0437] }, parts: { hair: { params: { col: [0.62, 0.44, 0.26] } } } },
};

const seen = S => (S.pose2(POSE), hashFigure(S).hash);
const counts = () => Object.fromEntries([...cache.entries].filter(([, e]) => e.refs).map(([k, e]) => [k, e.refs]).sort(([a], [b]) => (a < b ? -1 : 1)));
const resources = top => { const out = new Set(); top.traverse(o => { if (o.geometry) out.add(o.geometry); for (const m of [o.material].flat()) if (m) { out.add(m); for (const v of Object.values(m)) if (v?.isTexture) out.add(v); } }); return out; };

// the cache as every run starts it: only the shape the figure is built with kept, so the shape a patch asks for is built in
// each run (the same calls, in the same order, every time)
const KEEP = new Set();
function canon() { for (const [k, e] of [...cache.entries]) if (!e.refs && !KEEP.has(k)) cache.entries.delete(k); }

// one figure from `create`, the patch applied with call `armed` throwing (-1: none); what it ended as
function run(create, patch, armed, want) {
  canon();
  const fig = create(LOOK, CAT, { cache, retire }), S = fig.S, look0 = fig.look, kids = [...fig.root.children], hair = [...S.parts.hair.children];
  const refs = counts(), live = resources(fig.root), own = {};
  for (const k of S_METHODS) if (S[k]) { own[k] = S[k]; S[k] = seam(`S.${k}`, S[k]); }
  disposed.clear(); R.calls = []; R.armed = armed; R.hit = null; R.on = true;
  let r, threw;
  try { r = fig.apply(patch); } catch (e) { threw = e; }
  R.on = false; R.armed = -1;
  const calls = R.calls;
  Object.assign(S, own);
  const bad = [];
  const st = threw !== undefined || !r ? 'threw' : r.ok ? 'after' : 'before';
  if (st === 'threw') bad.push(`apply threw ${String(threw?.message ?? 'a value')}`);
  else if (st === 'before') {
    if (fig.S !== S) bad.push('fig.S replaced');
    if (fig.look !== look0) bad.push('Look moved');
    if (fig.root.children.length !== kids.length || fig.root.children.some((o, i) => o !== kids[i])) bad.push('root children changed');
    if (S.parts.hair.children.length !== hair.length || S.parts.hair.children.some((o, i) => o !== hair[i])) bad.push('hair objects changed');
    if (JSON.stringify(counts()) !== JSON.stringify(refs)) bad.push(`cache counts ${JSON.stringify(counts())} != ${JSON.stringify(refs)}`);
    if ([...live].some(x => disposed.has(x))) bad.push('live resource disposed');
    if (!bad.length && seen(fig.S) !== want?.fp0) bad.push('fingerprint moved');
  } else if (want) {
    if (JSON.stringify(counts()) !== want.counts) bad.push(`cache counts ${JSON.stringify(counts())} != clean ${want.counts}`);
    if ([...resources(fig.root)].some(x => disposed.has(x))) bad.push('new figure has a disposed resource');
    if (seen(fig.S) !== want.fp) bad.push('fingerprint is not a fresh build of the new Look');
  }
  if (armed >= 0 && R.hit !== want?.calls[armed]) bad.push(`call ${armed} was ${R.hit}, not ${want?.calls[armed]}: the runs differ`);
  const end = { st, r, calls, bad, threw };
  try { fig.dispose(); } catch (e) { bad.push(`dispose threw ${e.message}`); }
  return end;
}

// the calls a sweep throws at: the first and the last of each kind (a tree's many disposes: its first and its last), so
// each throws before and after the swap where it is made on both sides; LOOK_SWAP_ALL=1 throws at every call
const steps = calls => calls.map((c, k) => k).filter(k => process.env.LOOK_SWAP_ALL || calls.indexOf(calls[k]) === k || calls.lastIndexOf(calls[k]) === k);

// the clean apply (the call list and what 'after' must equal), then one run per call
function sweep(create, plans = Object.keys(PATCHES)) {
  const rows = [];
  for (const [what, patch] of Object.entries(PATCHES).filter(([w]) => plans.includes(w))) {
    const base = counts();
    const clean = run(create, patch, -1);
    assert.equal(clean.st, 'after', `${what}: the clean apply works (${clean.r?.error})`);
    canon();
    const fig = createFigure(LOOK, CAT, { cache, retire }); fig.apply(patch);
    const want = { calls: clean.calls, counts: JSON.stringify(counts()), fp0: FP0 };
    fig.dispose();
    const fresh = createFigure(clean.r.look, CAT, { cache }); want.fp = seen(fresh.S); fresh.dispose();
    for (const k of steps(clean.calls)) {
      const e = run(create, patch, k, want);
      if (JSON.stringify(counts()) !== JSON.stringify(base)) e.bad.push('cache counts not back after dispose');
      rows.push({ what, k, call: clean.calls[k], thrown: THROWN_NAMES[k % THROWN.length], st: e.st, error: e.r?.error ?? e.r?.retired, bad: e.bad });
    }
  }
  return rows;
}

const table = rows => ['| plan | # | call that throws | thrown | ends | apply says | faults |', '|---|---|---|---|---|---|---|',
  ...rows.map(r => `| ${r.what} | ${r.k} | ${r.call} | ${r.thrown} | ${r.st} | ${String(r.error ?? '').replace(/\|/g, '/').slice(0, 60)} | ${r.bad.join('; ') || 'none'} |`)].join('\n');

let FP0;   // the fingerprint of a fresh build of LOOK: every run's figure before its apply
test.before(() => { const f = createFigure(LOOK, CAT, { cache }); for (const [k, e] of cache.entries) if (e.refs) KEEP.add(k); FP0 = seen(f.S); f.dispose(); });
test.after(() => cache.clear());

test('a throw at every call a look change makes leaves the figure as it was, or wholly changed; never half, never thrown', t => {
  const rows = sweep(createFigure);
  const failed = rows.filter(r => r.bad.length);
  t.diagnostic(`${rows.length} calls: ${rows.filter(r => r.st === 'before').length} before, ${rows.filter(r => r.st === 'after').length} after, ${failed.length} faults`);
  if (process.env.LOOK_SWAP_PROOF) writeFileSync(process.env.LOOK_SWAP_PROOF, table(rows) + '\n');
  assert.ok(['cache.acquire', 'curls.shape', 'curls.dress', 'S.stageHair', 'S.swapHair', 'retire', 'dresser wardrobe.put', 'S.setBody', 'toonHair.update'].every(c => rows.some(r => r.call === c)), 'the sweep reaches the build, the swap and the retire of each plan');
  assert.deepEqual(failed.map(r => `${r.what} #${r.k} ${r.call}: ${r.bad.join('; ')}`), []);
});

test('control: the same sweep (a hair swap; LOOK_SWAP_ALL=1 every plan) on figure.js as it was, hair worn in place at commit, fails', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'look-swap-'));
  const engine = pathToFileURL(join(ROOT, 'styles/stick-man/engine/')).href;
  const src = readFileSync(join(ROOT, 'test/fixtures/look-swap/figure-inplace.js.txt'), 'utf8')
    .replace(/from '\.\/([^']+)'/g, (_, p) => `from '${engine}${p}'`).replace("from 'three'", `from '${import.meta.resolve('three')}'`);
  writeFileSync(join(dir, 'figure.mjs'), src);
  const old = await import(pathToFileURL(join(dir, 'figure.mjs')).href);
  const rows = sweep(old.createFigure, process.env.LOOK_SWAP_ALL ? undefined : ['hair part (dress)']);
  for (const e of cache.entries.values()) e.refs = 0;   // the counts the old path leaked, given back for the tests after it
  const failed = rows.filter(r => r.bad.length);
  if (process.env.LOOK_SWAP_PROOF) writeFileSync(process.env.LOOK_SWAP_PROOF.replace(/(\.\w+)?$/, '-control$1'), table(rows) + '\n');
  t.diagnostic(`old path: ${failed.length} of ${rows.length} calls end half changed or thrown, e.g. ${failed.slice(0, 3).map(r => `${r.what} #${r.k} ${r.call}: ${r.bad[0]}`).join(' | ')}`);
  assert.ok(failed.length > 0, 'the old in-place path must fail the sweep');
});

test('a cached hair shape two figures share is unchanged when one of them changes its look (a hat tucks, a style swaps)', () => {
  const bare = { ...LOOK, parts: { hair: LOOK.parts.hair } };
  const a = createFigure(bare, CAT, { cache }), b = createFigure(bare, CAT, { cache });
  const shared = []; b.S.parts.hair.traverse(o => { if (o.geometry?.userData.cached) shared.push(o.geometry); });
  assert.ok(shared.length > 0, 'b wears a cached geometry');
  assert.ok(a.S.parts.hair.getObjectsByProperty('isMesh', true).some(o => shared.includes(o.geometry)), 'a wears the same one');
  const hash = () => shared.map(g => [...g.attributes.position.array].join()).join('|');
  const before = hash(), fb = seen(b.S);
  for (const patch of [{ parts: outfit(['cap:police']) }, { parts: { hair: { params: { style: 'crop' } } } }, { parts: { hair: { params: { style: 'side' } } } }]) {
    const r = a.apply(patch); assert.ok(r.ok, r.error);
    seen(a.S);
  }
  assert.equal(hash(), before, 'the shared positions as built');
  assert.equal(seen(b.S), fb, 'the other figure as it was');
  // control: a write into the shared positions is seen by both checks
  const P = shared[0].attributes.position, x = P.getX(0); P.setX(0, x + 0.01);
  assert.notEqual(hash(), before); P.setX(0, x);
  a.dispose(); b.dispose();
});
