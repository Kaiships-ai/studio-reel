// tier: heavy (~21 s)
// The order the part modules load in changes nothing: in 5 shuffled import orders, each in a fresh process, the catalog
// lists the same parts in the same order and every cast Look and every part's default builds the same fingerprint.
//   node test/unit/stick-catalog-order.test.mjs --order <module,module,...>   one worker (what the test spawns)
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MARK, ROOT, hashFigure, recordingDocument } from './look-fingerprint.mjs';

const MODULES = ['kit/cast/parts/hair.js', 'kit/cast/parts/head.js', 'kit/cast/parts/costume.js', 'kit/cast/parts/wear.js', 'kit/cast/parts/outer.js', 'kit/cast/legacy.js', 'kit/cast/hair.js', 'kit/cast/extras.js', 'kit/cast/rail.js', 'kit/cast/catalog.js', 'engine/figure.js'];

async function worker(order) {
  globalThis.document = recordingDocument();
  (await import(pathToFileURL(join(ROOT, 'styles/stick-man/tools/gates/cordjump.mjs')).href)).serveRoot();   // the hoodie's .glb
  for (const m of order) await import(pathToFileURL(join(ROOT, 'styles/stick-man', m)).href);
  const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
  const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js');
  const cases = {};
  for (const [k, look] of Object.entries(CATALOG.cast)) cases[`cast:${k}`] = hashFigure(createFigure(look, CATALOG).S).hash;
  for (const P of Object.values(CATALOG.parts)) cases[`part:${P.name}`] = hashFigure(createFigure({ parts: { [P.slot]: { part: P.name } } }, CATALOG).S).hash;
  return { parts: Object.keys(CATALOG.parts), cast: Object.keys(CATALOG.cast), cases };
}

function shuffled(seed) {
  const a = [...MODULES], r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const run = order => new Promise((ok, fail) => {
  const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--order', order.join(',')], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '', err = '';
  p.stdout.on('data', d => (out += d)); p.stderr.on('data', d => (err += d));
  p.on('close', code => (code === 0 ? ok(JSON.parse(out.slice(out.lastIndexOf(MARK) + MARK.length))) : fail(new Error(`order ${order.join(',')} exit ${code}\n${err.slice(-2000)}`))));
});

const at = process.argv.indexOf('--order');
if (at > 0) process.stdout.write(MARK + JSON.stringify(await worker(process.argv[at + 1].split(','))));
else test('5 shuffled import orders of the part modules give the same catalog and the same fingerprints', async () => {
  const orders = [1, 2, 3, 4, 5].map(k => shuffled(k * 7919));
  assert.equal(new Set(orders.map(o => o.join())).size, 5, 'five different orders');
  const [first, ...rest] = await Promise.all(orders.map(run));
  assert.equal(first.cast.length, 17);
  assert.equal(Object.keys(first.cases).length, 17 + first.parts.length);
  assert.deepEqual(first.parts, [...first.parts].sort(), 'parts sorted by name');
  for (const [i, r] of rest.entries()) assert.deepEqual(r, first, `order ${orders[i + 1].join(', ')}`);
});
