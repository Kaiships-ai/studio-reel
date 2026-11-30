// One film's kit can no longer shift another's state (agent-friendly PR6, film world part 1):
//   #200: glbKit did `collide.length = 0` on the film's COLLIDE and every prop placed before it stopped being solid. The film's
//         COLLIDE, as a kit holds it, is add-only (kit/sets/addonly.js): emptying it throws, naming the boxes it would drop.
//   #227: the catalog loaded on the page's Math.random drew three's uuids and moved every later draw (the AO noise: hm-ep01's
//         render moved). It loads on the film's own stream, filmRng(film).fork('catalog') (engine/rng.js), so loading it first
//         or last leaves the page's draws the same; engine/ and kit/ never call Math.random (they draw from a stream).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)), STICK = path.join(ROOT, 'styles/stick-man');
const { addOnly } = await import('../../styles/stick-man/kit/sets/addonly.js');
const { rng, filmRng, withRandom } = await import('../../styles/stick-man/engine/rng.js');

test('#200 replay: the line that emptied a film\'s COLLIDE now throws, naming the boxes, and the boxes stay', () => {
  const C = [{ name: 'street/bench-1', lo: [0, 0, 0], hi: [1, 1, 1] }, { name: 'street/dumpster-1', lo: [2, 0, 0], hi: [3, 1, 1] }];
  const collide = addOnly(C);                                         // what glbKit / propKit hold of the film's COLLIDE
  assert.throws(() => { collide.length = 0; }, e => e instanceof TypeError && /COLLIDE is add-only: length = 0 would drop street\/bench-1, street\/dumpster-1/.test(e.message));
  for (const [how, f] of [['splice', () => collide.splice(0, 1)], ['pop', () => collide.pop()], ['shift', () => collide.shift()],
    ['overwrite', () => { collide[0] = { name: 'x' }; }], ['delete', () => { delete collide[1]; }]]) assert.throws(f, TypeError, how);
  assert.deepEqual(C.map(b => b.name), ['street/bench-1', 'street/dumpster-1'], 'nothing was dropped');
  collide.push({ name: 'street/taxi-1', lo: [5, 0, 0], hi: [6, 1, 1] });
  Object.defineProperty(collide, 'unchecked', { value: [], enumerable: false }); collide.unchecked.push({ name: 'a', why: 'b' });
  assert.equal(C.length, 3, 'a kit still adds'); assert.equal(C.unchecked.length, 1, 'and keeps its own notes on the array');
  assert.equal(addOnly(C), collide, 'one guard per array');
  assert.ok(Array.isArray(collide));
});

test('#200 replay: glbKit and propKit hand back the film\'s COLLIDE add-only', () => {
  const src = f => fs.readFileSync(path.join(STICK, f), 'utf8');
  assert.match(src('kit/sets/glb.js'), /collide = addOnly\(list\)/);
  assert.match(src('kit/props/catalog.js'), /collide = addOnly\(list\)/);
  assert.doesNotMatch(src('kit/sets/glb.js'), /collide\.length = 0/);
});

test('a forked stream is the same whatever its parent drew, and differs by label and by film', () => {
  const a = rng(7), b = rng(7); for (let i = 0; i < 100; i++) b();
  const take = (r, n = 5) => Array.from({ length: n }, () => r());
  assert.deepEqual(take(a.fork('catalog')), take(b.fork('catalog')));
  assert.notDeepEqual(take(a.fork('catalog')), take(a.fork('crowd')));
  assert.notDeepEqual(take(filmRng('films/hm-ep01').fork('catalog')), take(filmRng('films/hm-ep02').fork('catalog')));
  let s = 1; const old = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  assert.deepEqual(take(rng(1), 20), take(old, 20), 'rng(1) is the generator loadCatalog always used');
});

// a page as reel.html runs it: the film's modules draw, the catalog loads (its .glb draws three's uuids), the stage draws AO noise
async function page(order, load) {
  let s = 99; const seeded = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const page0 = Math.random; Math.random = seeded;
  try {
    const film = () => Array.from({ length: 8 }, () => Math.random());
    const catalog = async () => { for (let i = 0; i < 6; i++) THREE.MathUtils.generateUUID(); return { uuids: 6 }; };
    const steps = { film, catalog: () => load(catalog) }, out = {};
    for (const k of order) out[k] = await steps[k]();
    out.ao = Array.from({ length: 16 }, () => Math.random());
    return { film: out.film, ao: out.ao };
  } finally { Math.random = page0; }
}

test('#227 replay: on its own stream the catalog loaded first, last or not at all leaves every page draw the same; on the page\'s it moves them', async () => {
  const forked = c => withRandom(filmRng('films/hm-ep01').fork('catalog'), c), plain = c => c();
  const none = await page(['film'], forked);
  assert.deepEqual(await page(['catalog', 'film'], forked), none, 'catalog first');
  assert.deepEqual(await page(['film', 'catalog'], forked), none, 'catalog last');
  const first = await page(['catalog', 'film'], plain), last = await page(['film', 'catalog'], plain);
  assert.notDeepEqual(last.ao, none.ao, 'control: on the page\'s Math.random the catalog moves the AO noise (#227, hm-ep01)');
  assert.notDeepEqual(first.film, none.film, 'control: loaded first, it moves the film\'s own draws too');
});

test('withRandom gives the page its Math.random back, also when the load throws', async () => {
  const page0 = Math.random;
  await assert.rejects(withRandom(rng(3), () => { throw new Error('bad glb'); }), /bad glb/);
  assert.equal(Math.random, page0);
});

// engine/ and kit/ never call Math.random: they draw from a stream (engine/rng.js, the one place that may hand Math.random a
// stream for third-party code). Comments may name it.
const ALLOW = new Set(['engine/rng.js']);
export function randomCalls(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = path.join(rel, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') out.push(...randomCalls(dir, r)); continue; }
    if (!/\.(m?js|html)$/.test(e.name) || ALLOW.has(r)) continue;
    const code = fs.readFileSync(path.join(dir, r), 'utf8').replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
    code.split('\n').forEach((line, i) => { const at = line.search(/Math\s*\.\s*random|Math\s*\[\s*['"]random/), c = line.search(/(^|[^:])\/\//);
      if (at >= 0 && (c < 0 || at < c)) out.push(`${r}:${i + 1}`); });
  }
  return out;
}

test('engine/ and kit/ never call Math.random (engine/rng.js streams instead)', () => {
  const found = ['engine', 'kit'].flatMap(d => randomCalls(STICK, d));
  assert.deepEqual(found, [], `Math.random in the stick-man engine or kit, draw from a stream (engine/rng.js): ${found.join(', ')}`);
});

test('control: a Math.random planted in an engine file is found, with its file and line; a comment naming it is not', () => {
  const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'rand-'));
  try {
    fs.mkdirSync(path.join(tmp, 'engine'));
    fs.writeFileSync(path.join(tmp, 'engine/a.js'), '// no Math.random here\n/* nor Math.random */\nexport const jitter = () => Math.random() * 0.1;\n');
    assert.deepEqual(randomCalls(tmp, 'engine'), [path.join('engine', 'a.js') + ':3']);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
