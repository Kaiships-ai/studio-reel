// tier: heavy (~139 s)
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

// the calls apply makes, by name; armed: the index of the one that throws; double: after it, the next dispose, cache
// release or scene graph move (add, remove, updateMatrixWorld) throws too; double 'object': only the next scene graph move
// (what a restore after a throw in the swap would call)
// (the clean-up after a failure, or the retire after a swap, meets a second fault)
const R = { on: false, calls: [], armed: -1, double: false };
const THROWN = [k => new TypeError(`boom ${k}`), k => `boom ${k}`, () => undefined, () => Object.create(null)];
const THROWN_NAMES = ['TypeError', 'string', 'undefined', 'object, no toString'];
function tick(name) {
  if (!R.on) return;
  const k = R.calls.length; R.calls.push(name);
  if (k === R.armed) { R.on = R.double; R.hit = name; throw THROWN[k % THROWN.length](k); }
  if (R.hit && R.double && (name.startsWith('object.') || (R.double !== 'object' && (name.endsWith('.dispose') || name === 'cache.release')))) { R.on = false; R.hit2 = name; throw THROWN[(k + 1) % THROWN.length](k); }
}
const seam = (name, f) => function (...a) { tick(name); return f.apply(this, a); };
const wrapFns = (o, prefix) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'function' ? seam(`${prefix}.${k}`, v) : v]));

const parts = Object.values(CATALOG.parts).map(P => definePart(wrapFns(P, P.name)));
const CAT = defineCatalog({ ...CATALOG, parts, dressers: CATALOG.dressers.map(d => wrapFns(d, `dresser ${d.name}`)), check: seam('catalog.check', CATALOG.check), expand: seam('catalog.expand', CATALOG.expand) });
const cache = new PartCache();
// release takes its count off first and its trim never throws (cache.js): its seam throws after the count is off, as a
// throw from inside it would; acquire's throws before (its shape build)
cache.acquire = seam('cache.acquire', PartCache.prototype.acquire.bind(cache));
cache.release = k => { PartCache.prototype.release.call(cache, k); tick('cache.release'); };
const retire = seam('retire', d => d());
const S_METHODS = ['stageHair', 'swapHair', 'wearHair', 'dropHair', 'setBody'];
const disposed = new Set();
// the scene graph's own moves (the hair swap, the new figure put in the old one's place, its props carried over)
for (const k of ['add', 'remove', 'updateMatrixWorld']) { const f = THREE.Object3D.prototype[k]; THREE.Object3D.prototype[k] = seam(`object.${k}`, f); }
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
// a prop the figure holds (play.js puts held props in S.props): a figure rebuild carries it over to the new fig.S
const hold = S => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), new THREE.MeshBasicMaterial()); o.name = 'tin'; S.root.add(o); S.props.tin = o; return o; };
const counts = () => Object.fromEntries([...cache.entries].filter(([, e]) => e.refs).map(([k, e]) => [k, e.refs]).sort(([a], [b]) => (a < b ? -1 : 1)));
const resources = top => { const out = new Set(); top.traverse(o => { if (o.geometry) out.add(o.geometry); for (const m of [o.material].flat()) if (m) { out.add(m); for (const v of Object.values(m)) if (v?.isTexture) out.add(v); } }); return out; };

// the cache as every run starts it: only the shape the figure is built with kept, so the shape a patch asks for is built in
// each run (the same calls, in the same order, every time)
const KEEP = new Set();
function canon() { for (const [k, e] of [...cache.entries]) if (!e.refs && !KEEP.has(k)) cache.entries.delete(k); }

// one figure from `create`, the patch applied with call `armed` throwing (-1: none); what it ended as. A sibling (sib),
// built from the same Look on the same cache, wears the same shapes: a count let go twice takes its count down
function run(create, patch, armed, want, double = false, sib = want?.sib) {
  canon();
  const fig = create(LOOK, CAT, { cache, retire }), S = fig.S, look0 = fig.look, prop = hold(S), kids = [...fig.root.children], hair = [...S.parts.hair.children];
  const refs = counts(), live = resources(fig.root), own = {};
  for (const k of S_METHODS) if (S[k]) { own[k] = S[k]; S[k] = seam(`S.${k}`, S[k]); }
  disposed.clear(); R.calls = []; R.armed = armed; R.double = double; R.hit = R.hit2 = null; R.on = true;
  let r, threw;
  try { r = fig.apply(patch); } catch (e) { threw = e; }
  R.on = false; R.armed = -1; R.double = false;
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
    if (prop.parent !== S.root || S.props.tin !== prop) bad.push('held prop moved');
    if (JSON.stringify(counts()) !== JSON.stringify(refs)) bad.push(`cache counts ${JSON.stringify(counts())} != ${JSON.stringify(refs)}`);
    if ([...live].some(x => disposed.has(x))) bad.push('live resource disposed');
    if (!bad.length && seen(fig.S) !== want?.fp0) bad.push('fingerprint moved');
  } else if (want) {
    if (JSON.stringify(counts()) !== want.counts) bad.push(`cache counts ${JSON.stringify(counts())} != clean ${want.counts}`);
    if ([...resources(fig.root)].some(x => disposed.has(x))) bad.push('new figure has a disposed resource');
    if (prop.parent !== fig.S.root || fig.S.props.tin !== prop) bad.push('held prop not carried');
    if (seen(fig.S) !== want.fp) bad.push('fingerprint is not a fresh build of the new Look');
  }
  if (sib) {
    for (const k of sib.keys) if (cache.refs(k) < 1) bad.push(`the sibling's ${k} count is ${cache.refs(k)}`);
    if ([...sib.live].some(x => disposed.has(x))) bad.push('a resource of the sibling disposed');
  }
  if (armed >= 0 && R.hit !== want?.calls[armed]) bad.push(`call ${armed} was ${R.hit}, not ${want?.calls[armed]}: the runs differ`);
  const end = { st, r, calls, bad, threw, second: R.hit2 };
  try { fig.dispose(); } catch (e) { bad.push(`dispose threw ${e.message}`); }
  return end;
}

// the calls a sweep throws at: the first and the last of each kind (a tree's many disposes: its first and its last), so
// each throws before and after the swap where it is made on both sides; LOOK_SWAP_ALL=1 throws at every call
// (the scene graph's moves, thousands in a figure build, only at their first and last in either case)
const steps = calls => calls.map((c, k) => k).filter(k => (process.env.LOOK_SWAP_ALL && !calls[k].startsWith('object.')) || calls.indexOf(calls[k]) === k || calls.lastIndexOf(calls[k]) === k);

// the clean apply (the call list and what 'after' must equal), then one run per call, alone and with a second throw at the
// next dispose, release or scene graph move after it; a sibling figure on the same shapes lives through the whole sweep
function sweep(create, plans = Object.keys(PATCHES)) {
  const rows = [];
  canon();
  const sibling = createFigure(LOOK, CAT, { cache }), sib = { keys: Object.keys(counts()), live: resources(sibling.root) };
  for (const [what, patch] of Object.entries(PATCHES).filter(([w]) => plans.includes(w))) {
    const base = counts();
    const clean = run(create, patch, -1, null, false, sib);
    assert.equal(clean.st, 'after', `${what}: the clean apply works (${clean.r?.error}; ${clean.bad.join('; ')})`);
    canon();
    const fig = createFigure(LOOK, CAT, { cache, retire }); hold(fig.S); fig.apply(patch);
    const want = { calls: clean.calls, counts: JSON.stringify(counts()), fp0: FP0, sib };
    fig.dispose();
    const fresh = createFigure(clean.r.look, CAT, { cache }); hold(fresh.S); want.fp = seen(fresh.S); fresh.dispose();
    for (const k of steps(clean.calls)) for (const double of [false, true, ...(clean.calls[k].startsWith('object.') ? ['object'] : [])]) {
      const e = run(create, patch, k, want, double);
      if (double && !e.second) continue;   // no dispose after the first throw: the same run as the single one
      if (JSON.stringify(counts()) !== JSON.stringify(base)) e.bad.push('cache counts not back after dispose');
      rows.push({ what, k, call: clean.calls[k] + (double ? ` + ${e.second}` : ''), thrown: THROWN_NAMES[k % THROWN.length], st: e.st, error: e.r?.error ?? e.r?.retired, bad: e.bad });
    }
  }
  sibling.dispose();
  return rows;
}

const table = rows => ['| plan | # | call that throws | thrown | ends | apply says | faults |', '|---|---|---|---|---|---|---|',
  ...rows.map(r => `| ${r.what} | ${r.k} | ${r.call} | ${r.thrown} | ${r.st} | ${String(r.error ?? '').replace(/\|/g, '/').slice(0, 60)} | ${r.bad.join('; ') || 'none'} |`)].join('\n');

let FP0;   // the fingerprint of a fresh build of LOOK: every run's figure before its apply
test.before(() => { const f = createFigure(LOOK, CAT, { cache }); hold(f.S); for (const [k, e] of cache.entries) if (e.refs) KEEP.add(k); FP0 = seen(f.S); f.dispose(); });
test.after(() => cache.clear());

test('a throw at every call a look change makes leaves the figure as it was, or wholly changed; never half, never thrown', t => {
  const rows = sweep(createFigure);
  const failed = rows.filter(r => r.bad.length);
  t.diagnostic(`${rows.length} calls: ${rows.filter(r => r.st === 'before').length} before, ${rows.filter(r => r.st === 'after').length} after, ${failed.length} faults`);
  if (process.env.LOOK_SWAP_PROOF) writeFileSync(process.env.LOOK_SWAP_PROOF, table(rows) + '\n');
  const reach = ['cache.acquire', 'curls.shape', 'curls.dress', 'S.stageHair', 'S.swapHair', 'retire', 'dresser wardrobe.put', 'S.setBody', 'toonHair.update', 'object.add', 'object.remove', 'object.updateMatrixWorld'];
  assert.deepEqual(reach.filter(c => !rows.some(r => r.call === c)), [], 'the sweep reaches the build, the swap and the retire of each plan');
  assert.ok(rows.some(r => r.call.includes(' + ') && r.st === 'before') && rows.some(r => r.call.includes(' + ') && r.st === 'after'), 'second throws in a clean-up and in a retire');
  assert.deepEqual(failed.map(r => `${r.what} #${r.k} ${r.call}: ${r.bad.join('; ')}`), []);
});

// a figure.js from source, its imports pointed at the live engine, loaded from a temp folder
async function figureFrom(src) {
  const dir = mkdtempSync(join(tmpdir(), 'look-swap-')), engine = pathToFileURL(join(ROOT, 'styles/stick-man/engine/')).href;
  writeFileSync(join(dir, 'figure.mjs'), src.replace(/from '\.\/([^']+)'/g, (_, p) => `from '${engine}${p}'`).replace("from 'three'", `from '${import.meta.resolve('three')}'`));
  return (await import(pathToFileURL(join(dir, 'figure.mjs')).href)).createFigure;
}
const FIGURE_JS = readFileSync(join(ROOT, 'styles/stick-man/engine/figure.js'), 'utf8');
// review 1 of PR #249: each mutant of figure.js must fail the sweep (M7: retire lets the old counts go twice; M4: the
// clean-up and the retire without their own try, so a second throw escapes)
const MUTANTS = {
  'M7 old counts let go twice': [/\.\.\.keys\.map\(k => \(\) => cache\.release\(k\)\)/, '...keys.map(k => () => cache.release(k)), ...keys.map(k => () => cache.release(k))'],
  'M4 no quietly': [/const quietly = f => \{[^\n]*\};/, 'const quietly = f => f();'],
};
for (const [name, [re, to]] of Object.entries(MUTANTS)) test(`mutant ${name} fails the sweep`, async t => {
  assert.match(FIGURE_JS, re, 'the mutant applies');
  const rows = sweep(await figureFrom(FIGURE_JS.replace(re, to)), ['hair part (dress)']);
  for (const e of cache.entries.values()) e.refs = 0;
  const failed = rows.filter(r => r.bad.length);
  if (process.env.LOOK_SWAP_PROOF) writeFileSync(process.env.LOOK_SWAP_PROOF.replace(/(\.\w+)?$/, `-${name.split(' ')[0]}$1`), table(rows) + '\n');
  t.diagnostic(`${failed.length} of ${rows.length} rows fail, e.g. ${failed.slice(0, 2).map(r => `#${r.k} ${r.call}: ${r.bad[0]}`).join(' | ')}`);
  assert.ok(failed.length > 0);
});

test('control: the same sweep (a hair swap; LOOK_SWAP_ALL=1 every plan) on figure.js as it was, hair worn in place at commit, fails', async t => {
  const old = await figureFrom(readFileSync(join(ROOT, 'test/fixtures/look-swap/figure-inplace.js.txt'), 'utf8'));
  const rows = sweep(old, process.env.LOOK_SWAP_ALL ? undefined : ['hair part (dress)']);
  for (const e of cache.entries.values()) e.refs = 0;   // the counts the old path leaked, given back for the tests after it
  const failed = rows.filter(r => r.bad.length);
  if (process.env.LOOK_SWAP_PROOF) writeFileSync(process.env.LOOK_SWAP_PROOF.replace(/(\.\w+)?$/, '-control$1'), table(rows) + '\n');
  t.diagnostic(`old path: ${failed.length} of ${rows.length} calls end half changed or thrown, e.g. ${failed.slice(0, 3).map(r => `${r.what} #${r.k} ${r.call}: ${r.bad[0]}`).join(' | ')}`);
  assert.ok(failed.length > 0, 'the old in-place path must fail the sweep');
});

test('review 2 probe: root.add throws on its first and second call during a figure rebuild; the old figure stays, prop held', () => {
  const fig = createFigure(LOOK, CAT, { cache }), S = fig.S, prop = hold(S), kids = [...fig.root.children], fp = seen(S);
  const add = fig.root.add; let n = 0;
  fig.root.add = function (...os) { if (++n <= 2) throw new Error(`root.add ${n}`); return add.apply(this, os); };
  const r = fig.apply(PATCHES['shirt (figure)']);
  delete fig.root.add;
  assert.equal(r.ok, false); assert.ok(n >= 1, 'root.add threw');
  const state = { oldRootInScene: S.root.parent === fig.root, sameS: fig.S === S, children: fig.root.children.length, inPlace: kids.every((o, i) => fig.root.children[i] === o), propHeld: prop.parent === S.root && S.props.tin === prop };
  assert.deepEqual(state, { oldRootInScene: true, sameS: true, children: kids.length, inPlace: true, propHeld: true });
  assert.equal(seen(S), fp);
  fig.dispose();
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
