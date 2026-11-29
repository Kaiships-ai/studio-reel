// A Mac Pro pixel sheet (tools/run/sheetbase.mjs) draws, before its stage, exactly the Math.random draws the C1 baseline's
// page drew: the stage's AO denoise noise (three's GTAOPass, a SimplexNoise on Math.random) is drawn from what is left, so one
// draw more or less moves every cell's pixels (PR #228 at be52c210: the catalog's hoodie .glb loaded on the page's Math.random,
// 64 more draws, 90 of 90 wardrobe cells changed). Each page's module script, up to its face style, runs here in a fresh
// process: its imports and its catalog load, as the browser runs them. TRUNK: the draws 0fa277aa's page made here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './look-fingerprint.mjs';

const TRUNK = { 'wardrobe.html': 68, 'tools/run/hairsheet.html': 68 };

// the page's module script up to its first `await useFaceStyle()`, its import map's names as file URLs
const loading = html => {
  const map = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
  const src = html.match(/<script type="module">([\s\S]*?)^await useFaceStyle\(\);/m)[1];
  return src.replace(/(from |import |import\()'([^']+)'/g, (q, w, s) => { const k = Object.keys(map).find(p => s === p || (p.endsWith('/') && s.startsWith(p))); return k ? `${w}'${pathToFileURL(join(ROOT, map[k] + s.slice(k.length))).href}'` : q; });
};

const draws = code => +execFileSync(process.execPath, ['--input-type=module', '-e', `
  import { readFileSync } from 'node:fs';
  const R = ${JSON.stringify(ROOT)};
  globalThis.document = (await import(${JSON.stringify(pathToFileURL(join(ROOT, 'test/unit/look-fingerprint.mjs')).href)})).recordingDocument();
  const R0 = globalThis.Request, local = 'http://local';
  globalThis.Request = class extends R0 { constructor(u, o) { super(typeof u === 'string' && u.startsWith('/') ? local + u : u, o); } };
  globalThis.fetch = async u => new Response(readFileSync(R + String(u?.url ?? u).slice(local.length)));
  globalThis.ProgressEvent ||= class { constructor(type, o) { Object.assign(this, o, { type }); } };
  let n = 0; const r = Math.random; Math.random = () => { n++; return r(); };
  await import('data:text/javascript,' + encodeURIComponent(${JSON.stringify(code)}));
  process.stdout.write('\\n' + n);`], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').pop();

for (const [page, n] of Object.entries(TRUNK)) {
  test(`${page} draws ${n} from its Math.random before the stage, as the C1 baseline's page did`, () => {
    const code = loading(readFileSync(join(ROOT, 'styles/stick-man', page), 'utf8'));
    assert.equal(draws(code), n);
    const onPage = code.replace(/await loadCatalog\((\(\) => import\([^)]*\))\)/, 'await ($1)()');
    assert.notEqual(onPage, code, 'the page loads the catalog through loadCatalog');
    assert.ok(draws(onPage) > n, 'control: the same catalog loaded on the page\'s Math.random draws more (as at be52c210)');
  });
}
