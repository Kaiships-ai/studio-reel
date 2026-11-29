// The look bench, headless: the golden fingerprint of every look at this checkout shown as tiles (tools/run/lookbench.html),
// and the hair-swap journey on the GPU. Every scenario writes a JSON report and its screenshots into --out.
//   node styles/stick-man/tools/run/lookbench.mjs serve [--port 8765]      a server on the repo; prints the bench URL, then "lookbench ready"
//   node styles/stick-man/tools/run/lookbench.mjs doctor [--base <dir>]    read-only: the checkout's SHA, the machine, the browser, the GPU (ANGLE Metal), the port; with --base, that the dir is test/golden/sheets.json's baseline
//   node styles/stick-man/tools/run/lookbench.mjs golden --out <dir> [--mutate coral]   fingerprint + judge + the in-place hair swaps -> golden.json, bench.png; exit 1 on a lệch tile
//   node styles/stick-man/tools/run/lookbench.mjs hair-swap --out <dir>    the 110 in-place hair swaps against fresh builds (headless) -> swaps.json, hair-swap-110.png; exit 1 on a lệch pair
//   node styles/stick-man/tools/run/lookbench.mjs hairswap --out <dir> [--styles side,afro] [--loops 50]   one figure on the GPU, its toon hair swapped in place to each style in turn -> hair-<style>.png, hairswap.json (with --loops: the live geometry count after each loop)
//   node styles/stick-man/tools/run/lookbench.mjs lanes --out <dir>      GPU: an in-place change beside a fresh build, pixel by pixel -> hat-afro.png, child-hair.png, elder-hair.png, girth-bent.png, and swap-50.png (live geometries over 50 loops), lanes.json; exit 1 on a lệch lane
//   node styles/stick-man/tools/run/lookbench.mjs perf-build [--root <checkout>] [--reps 3]   headless: makeStick ms for each toon hair (median, p95), and an in-place swap's when the checkout has S.bakeHair; JSON on the last line
//   node styles/stick-man/tools/run/lookbench.mjs figure-lanes --out <dir>   GPU: the figure view (createFigure, fig.apply) lanes ->
//     hair-tiles.png, idempotent.png, bad-patch.png, roundtrip.png, two-figures.png, hair-null.png, head-parts.png, opaque.png, figure-lanes.json; exit 1 on a failed lane
//   node styles/stick-man/tools/run/lookbench.mjs perf-swap --out <dir> [--reps 3]   GPU: fig.apply of each toon hair plus the next frame, the part cache warm and
//     cold (median, p95 ms; swapseries.mjs) -> perf-swap.json with every step's plan; exit 1 when the warm p95 is 100 ms or more, or a step is a no-op or on the wrong cache
//   node styles/stick-man/tools/run/lookbench.mjs perf-rebuild --out <dir> [--root <checkout>] [--reps 3]   GPU: the swap view's full rebuild with each toon hair
//     plus the frame read back, on any checkout's page (trunk has no in-place apply: this is its end-to-end swap) -> perf-rebuild-<sha>.json
//   node styles/stick-man/tools/run/lookbench.mjs order-cases --out <dir> --base <trunk checkout>   GPU, 540x960: the golden cases a fixed dressing
//     order moves (ORDER_CASES), each drawn by the trunk's import order (before) and by this checkout's catalog (after) -> before-<case>.png,
//     after-<case>.png, pair-<case>.png, order-cases.json (what each side wore, and whether it drew the hoodie)
//   node styles/stick-man/tools/run/lookbench.mjs perf-outfit --out <dir> [--reps 3] [--base <perf-rebuild-outfit json>]   GPU: fig.apply of each of the 15
//     outfits (kit/cast/sheetcells.js LOOKS) plus the frame read back, warm -> perf-outfit.json; with --base, exit 1 when a look is over 10 % slower than it
//   node styles/stick-man/tools/run/lookbench.mjs perf-rebuild-outfit --out <dir> [--root <checkout>] [--reps 3]   GPU: the swap view's full rebuild in each
//     of the 15 outfits plus the frame read back, on any checkout's page -> perf-rebuild-outfit-<sha>.json
//   node styles/stick-man/tools/run/lookbench.mjs perf-slider --out <dir> [--base <trunk checkout>] [--hair afro] [--rounds 3] [--frames 300]   GPU: a frame
//     while the Màu tóc, Màu da and Cỡ đầu sliders are dragged (fig.apply, pose, render, the frame read back), and the idle frame at this
//     checkout and, with --base, at trunk, the runs interleaved -> perf-slider.json (frame, and apply: fig.apply alone), perf-slider.png; exit 1 when a slider's p95 frame is over 16 ms
//   node styles/stick-man/tools/run/lookbench.mjs perf-idle --out <dir> [--root <checkout>] [--hair afro] [--frames 300]   GPU: the idle frame alone, on any checkout -> perf-idle-<sha>.json
// --console prints the page's console. GPU scenarios (hairswap) belong on the Mac Pro; golden draws only HTML tiles.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import net from 'node:net';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serveFiles, launchGpu, seedRandom } from '../render/pageserver.mjs';
import { APPROVALS, GOLDEN, fingerprintAll, judge, readJSON, stickBuilder } from '../../../../test/unit/look-fingerprint.mjs';
import { SCORES } from './codescore.mjs';
import { swapAll } from '../../../../test/unit/hair-swap.mjs';
import { PERF_SLIDERS } from './sliders.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const PAGE = 'styles/stick-man/tools/run/lookbench.html';
import { PRO_HOST } from '../../../../tools/run/preflight.mjs';
export { PRO_HOST };
const [cmd, ...rest] = process.argv.slice(2), A = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) A[rest[i].slice(2)] = rest[i + 1]?.startsWith('--') || rest[i + 1] == null ? true : rest[++i];
const sha = () => execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const out = () => { if (!A.out || A.out === true) { console.error('give --out <dir>'); process.exit(2); } const d = path.resolve(A.out); fs.mkdirSync(d, { recursive: true }); return d; };

// every page seeded the same: a lane may compare two loads (figure-lanes roundtrip), and the stage's ao noise is random
async function withPage(dir, query, size, fn, root = ROOT) {
  const server = await serveFiles(root, { mounts: { '/__bench/': dir } }), browser = await launchGpu();
  try {
    const p = await (await browser.newContext({ viewport: size, deviceScaleFactor: 1 })).newPage(), errors = [];
    await p.addInitScript(seedRandom, 1);
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (A.console || m.type() === 'error') console.error(`console ${m.type()}: ${m.text()}`); if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(`http://127.0.0.1:${server.address().port}/${PAGE}?${query}`);
    await p.waitForFunction(() => window.__ready === true || window.__ready === 'error', null, { timeout: 180000 });
    if (errors.length || (await p.evaluate(() => window.__ready)) !== true) throw new Error(`the bench page failed: ${errors.join(' | ')}`);
    return await fn(p);
  } finally { await browser.close(); server.close(); }
}

async function golden() {
  const dir = out(), t0 = performance.now(), mutate = typeof A.mutate === 'string' ? A.mutate : null;
  const [{ cases }, { pairs }] = await Promise.all([fingerprintAll({ mutate }), swapAll()]), G = readJSON(GOLDEN), fails = judge(G, readJSON(APPROVALS), cases);
  const report = { sha: sha(), mutate, ms: Math.round(performance.now() - t0), golden: G.cases, cases, fails, scores: SCORES, swaps: pairs };
  fs.writeFileSync(path.join(dir, 'golden.json'), JSON.stringify(report, null, 1) + '\n');
  await withPage(dir, 'view=bench&report=/__bench/golden.json', { width: 1200, height: 900 }, p => p.screenshot({ path: path.join(dir, 'bench.png'), fullPage: true }));
  const bad = [...fails.map(f => f.case), ...pairs.filter(p => !p.ok).map(p => `${p.from}>${p.to}`)];
  console.log(`${Object.keys(cases).length} cases + ${pairs.length} hair swaps, ${bad.length} lệch${bad.length ? ': ' + bad.join(', ') : ''} · ${path.join(dir, 'bench.png')}`);
  process.exitCode = bad.length ? 1 : 0;
}

async function hairSwap110() {
  const dir = out(), t0 = performance.now(), { pairs } = await swapAll();
  fs.writeFileSync(path.join(dir, 'swaps.json'), JSON.stringify({ sha: sha(), ms: Math.round(performance.now() - t0), pairs }, null, 1) + '\n');
  await withPage(dir, 'view=swaps&report=/__bench/swaps.json', { width: 1200, height: 900 }, p => p.screenshot({ path: path.join(dir, 'hair-swap-110.png'), fullPage: true }));
  const bad = pairs.filter(p => !p.ok);
  console.log(`${pairs.length} hair swaps, ${pairs.length - bad.length} khớp, ${bad.length} lệch${bad.length ? ': ' + bad.map(p => `${p.from}>${p.to}`).join(', ') : ''} · ${path.join(dir, 'hair-swap-110.png')}`);
  process.exitCode = bad.length ? 1 : 0;
}

async function hairswap() {
  const dir = out(), { HAIR_STYLES } = await import('#kit/cast/hair.js');
  const styles = typeof A.styles === 'string' ? A.styles.split(',') : HAIR_STYLES, rows = [], loops = Number(A.loops || 0), geometries = [];
  await withPage(dir, 'view=swap', { width: 720, height: 1280 }, async p => {
    for (const style of styles) {
      const swapMs = await p.evaluate(s => window.__swap(s), style), file = path.join(dir, `hair-${style}.png`);
      await p.screenshot({ path: file }); rows.push({ style, swapMs, png: file });
      console.log(`${style}: swapped in place in ${swapMs} ms`);
    }
    for (let k = 0; k < loops; k++) { for (const style of styles) await p.evaluate(s => window.__swap(s), style); geometries.push(await p.evaluate(() => window.__geometries())); }
    if (loops) console.log(`geometries after each of ${loops} loops: ${geometries.join(' ')}`);
  });
  fs.writeFileSync(path.join(dir, 'hairswap.json'), JSON.stringify({ sha: sha(), machine: os.hostname(), rows, geometries }, null, 1) + '\n');
}

async function perfBuild() {
  const root = path.resolve(typeof A.root === 'string' ? A.root : ROOT), reps = Number(A.reps || 3), { pathToFileURL } = await import('node:url');
  const stick = await stickBuilder(root);
  const S_ = p => import(pathToFileURL(path.join(root, 'styles/stick-man', p)).href);
  const { S: base } = await (await S_('tools/gates/motionlib.mjs')).rigStick('adult'), { toonHair, HAIR_STYLES } = await S_('kit/cast/hair.js');
  const q = (xs, p) => { const a = [...xs].sort((x, y) => x - y); return Math.round(a[Math.min(a.length - 1, Math.floor(p * a.length))] * 10) / 10; };
  const build = [], swap = [];
  for (let r = 0; r < reps; r++) for (const st of HAIR_STYLES) {
    const t0 = performance.now(), S = stick({ ...base.spec, hair: [toonHair(st)] }); build.push(performance.now() - t0);
    if (S.bakeHair) { const next = HAIR_STYLES[(HAIR_STYLES.indexOf(st) + 1) % HAIR_STYLES.length], t1 = performance.now(); S.bakeHair([toonHair(next)]); swap.push(performance.now() - t1); }
  }
  console.log(JSON.stringify({ root, sha: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), n: build.length, makeStick: { median: q(build, 0.5), p95: q(build, 0.95) }, ...(swap.length ? { swap: { median: q(swap, 0.5), p95: q(swap, 0.95) } } : {}) }));
}

const savePng = (file, url) => fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
async function lanes() {
  const dir = out(), rows = [];
  const pair = async (name, query, change, fresh, labels) => withPage(dir, `view=swap&${query}`, { width: 540, height: 960 }, async p => {
    await p.evaluate(change); const a = await p.evaluate(() => window.__grab());
    await p.evaluate(fresh); const b = await p.evaluate(() => window.__grab());
    const { diff, png } = await p.evaluate(([x, y, la, lb]) => window.__pair(x, y, la, lb), [a, b, ...labels]);
    savePng(path.join(dir, `${name}.png`), png); rows.push({ lane: name, diff, ok: diff === 0 }); console.log(`${name}: ${diff} px differ`);
  });
  await pair('hat-afro', 'wear=cap:police&hair=pompadour', () => window.__swap('afro'), () => window.__fresh('afro'), ['police cap: pompadour -> afro tại chỗ', 'dựng mới: afro']);
  for (const body of ['child', 'elder']) await pair(`${body}-hair`, `body=${body}&wear=&hair=side`, () => window.__swap('afro'), () => window.__fresh('afro'), [`${body}: side -> afro tại chỗ`, 'dựng mới: afro']);
  await pair('girth-bent', 'frame=body&wear=', () => window.__girth(1.3), () => window.__fresh(null, 1.3), ['girth 1 -> 1.3 tại chỗ', 'dựng mới: girth 1.3']);
  const { HAIR_STYLES } = await import('#kit/cast/hair.js');
  await withPage(dir, `view=swap&hair=${HAIR_STYLES[0]}`, { width: 540, height: 960 }, async p => {
    const ys = [await p.evaluate(() => window.__geometries())];
    for (let k = 0; k < 50; k++) { for (const st of [...HAIR_STYLES.slice(1), HAIR_STYLES[0]]) await p.evaluate(s => window.__swap(s), st); ys.push(await p.evaluate(() => window.__geometries())); }
    savePng(path.join(dir, 'swap-50.png'), await p.evaluate(([y, t]) => window.__chart(y, t), [ys, `live geometries: start ${ys[0]}, after 50 loops of 11 swaps ${ys.at(-1)} (max ${Math.max(...ys)})`]));
    rows.push({ lane: 'swap-50', start: ys[0], end: ys.at(-1), max: Math.max(...ys), ok: ys.at(-1) === ys[0] }); console.log(`swap-50: ${ys[0]} -> ${ys.at(-1)} (max ${Math.max(...ys)})`);
  });
  fs.writeFileSync(path.join(dir, 'lanes.json'), JSON.stringify({ sha: sha(), machine: os.hostname(), rows }, null, 1) + '\n');
  process.exitCode = rows.every(r => r.ok) ? 0 : 1;
}

async function figureLanes() {
  const dir = out(), rows = [], { HAIR_STYLES } = await import('#kit/cast/hair.js');
  const lane = (name, ok, more = {}) => { rows.push({ lane: name, ok, ...more }); console.log(`${name}: ${ok ? 'pass' : 'FAIL'} ${JSON.stringify(more)}`); };
  const page = (query, fn) => withPage(dir, `view=figure&${query}`, { width: 1200, height: 1000 }, fn);
  const shot = (p, name) => p.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
  await page('hair=side', async p => {
    const got = []; for (const st of [...HAIR_STYLES.slice(1), HAIR_STYLES[0]]) got.push(await p.evaluate(s => window.__apply({ parts: { hair: { params: { style: s } } } }), st));
    await shot(p, 'hair-tiles'); lane('hair-tiles', got.length === HAIR_STYLES.length && got.every(r => r.ok && r.diff === 0), { swaps: got.map(r => `${JSON.parse(r.patch).parts.hair.params.style} ${r.diff === 0 ? 'khớp' : 'lệch ' + r.diff}`) });
  });
  await page('hair=side', async p => {
    const patch = { parts: { hair: { params: { style: 'afro' } } } }, a = await p.evaluate(x => window.__apply(x), patch), b = await p.evaluate(x => window.__apply(x), patch);
    await shot(p, 'idempotent'); lane('idempotent', a.ok && a.plan.steps.length > 0 && b.ok && b.plan.steps.length === 0, { first: a.plan.cost, second: b.plan.cost });
  });
  await page('hair=side', async p => {
    const before = await p.evaluate(() => window.__grab()), r = await p.evaluate(() => window.__apply({ parts: { hair: { params: { style: 'mohawk' } } } }));
    const diff = await p.evaluate(([a, b]) => window.__diff(a, b), [before, await p.evaluate(() => window.__grab())]);
    await shot(p, 'bad-patch'); lane('bad-patch', !r.ok && diff === 0 && r.field === 'parts.hair.params.style' && r.allowed?.includes('afro'), { error: r.error, diff });
  });
  let look, grabbed;
  await page('hair=pompadour', async p => { await p.evaluate(() => window.__apply({ parts: { head: { part: 'bowler' } } })); look = await p.evaluate(() => window.__look()); grabbed = await p.evaluate(() => window.__grab()); });
  await page(`look=${encodeURIComponent(look)}`, async p => {
    const diff = await p.evaluate(([a, b]) => window.__diff(a, b), [grabbed, await p.evaluate(() => window.__grab())]), same = (await p.evaluate(() => window.__look())) === look;
    await shot(p, 'roundtrip'); lane('roundtrip', diff === 0 && same, { diff, sameLook: same });
  });
  await page('hair=pompadour&two=1', async p => {
    const a = await p.evaluate(() => window.__other()); await p.evaluate(() => window.__apply({ parts: { hair: { params: { style: 'afro' } } } }));
    const diff = await p.evaluate(([x, y]) => window.__diff(x, y), [a, await p.evaluate(() => window.__other())]);
    await shot(p, 'two-figures'); lane('two-figures', diff === 0, { otherDiff: diff });
  });
  await page('hair=pompadour', async p => {
    const off = await p.evaluate(() => window.__apply({ parts: { hair: null } })), on = await p.evaluate(() => window.__apply({ parts: { hair: { part: 'toonHair', params: { style: 'pompadour' } } } }));
    await shot(p, 'hair-null'); lane('hair-null', off.ok && off.diff === 0 && on.ok && on.diff === 0, { off: off.diff, on: on.diff });
  });
  await page('hair=side', async p => {
    const parts = await p.evaluate(async () => { const { CATALOG } = await import('#kit/cast/catalog.js'); return Object.values(CATALOG.parts).filter(P => P.name !== 'toonHair' && !P.wear).map(P => [P.slot, P.name]); });
    const got = []; for (const [slot, part] of parts) got.push(await p.evaluate(x => window.__apply(x), { parts: { [slot]: { part } } }));
    await shot(p, 'head-parts'); lane('head-parts', got.every(r => r.ok && r.diff === 0), { parts: got.map(r => `${r.patch} ${r.diff === 0 ? 'khớp' : 'lệch ' + r.diff}`) });
  });
  await page('opaque=1', async p => {
    const ro = await p.evaluate(() => !!document.querySelector('.ro') && [...document.querySelectorAll('.tiles button')].every(b => b.disabled));
    await shot(p, 'opaque'); lane('opaque', ro, { readOnly: ro });
  });
  fs.writeFileSync(path.join(dir, 'figure-lanes.json'), JSON.stringify({ sha: sha(), machine: os.hostname(), rows }, null, 1) + '\n');
  process.exitCode = rows.every(r => r.ok) ? 0 : 1;
}

const stats = xs => { const a = [...xs].sort((x, y) => x - y), q = p => Math.round(a[Math.min(a.length - 1, Math.floor(p * a.length))] * 10) / 10; return { n: a.length, median: q(0.5), p95: q(0.95), max: q(1) }; };
async function perfSwap() {
  const dir = out(), reps = Number(A.reps || 3), { HAIR_STYLES } = await import('#kit/cast/hair.js'), { swapSeries, seriesFaults } = await import('./swapseries.mjs');
  let series;
  await withPage(dir, `view=figure&hair=${HAIR_STYLES[0]}`, { width: 1200, height: 1000 }, async p => {
    series = await swapSeries((st, o) => p.evaluate(([s, x]) => window.__apply({ parts: { hair: { params: { style: s } } } }, x), [st, o]), HAIR_STYLES, reps);
  });
  const faults = seriesFaults(series), steps = rows => rows.map(r => ({ to: JSON.parse(r.patch).parts.hair.params.style, plan: r.plan.steps.map(s => `${s.slot} ${s.keys.join(',')}`).join(' · '), cache: r.cache, frameMs: r.frameMs }));
  const report = { sha: sha(), machine: os.hostname(), warm: stats(series.warm.map(r => r.frameMs)), cold: stats(series.cold.map(r => r.frameMs)), faults, rule: 'warm p95 < 100 ms; every step a real change, warm on the warm cache, cold on a new one',
    steps: { warm: steps(series.warm), cold: steps(series.cold) } };
  fs.writeFileSync(path.join(dir, 'perf-swap.json'), JSON.stringify(report, null, 1) + '\n'); console.log(JSON.stringify({ ...report, steps: undefined }));
  process.exitCode = report.warm.p95 < 100 && !faults.length ? 0 : 1;
}

async function perfRebuild() {
  const dir = out(), root = path.resolve(typeof A.root === 'string' ? A.root : ROOT), reps = Number(A.reps || 3), ms = [];
  let styles = [];
  const server = await serveFiles(root, { mounts: { '/__bench/': dir } }), browser = await launchGpu();
  try {
    const p = await (await browser.newContext({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 })).newPage();
    await p.goto(`http://127.0.0.1:${server.address().port}/${PAGE}?view=swap&wear=`);
    await p.waitForFunction(() => window.__ready === true || window.__ready === 'error', null, { timeout: 180000 });
    // the styles of the checkout the page is served from, not this one's (trunk may list fewer)
    styles = await p.evaluate(async () => (await import('#kit/cast/hair.js')).HAIR_STYLES);
    for (let r = 0; r < reps; r++) for (const st of styles) ms.push(await p.evaluate(s => { const t0 = performance.now(); window.__fresh(s); window.__grab(); return performance.now() - t0; }, st));
  } finally { await browser.close(); server.close(); }
  const report = { root, sha: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), machine: os.hostname(), styles, rebuild: stats(ms) };
  fs.writeFileSync(path.join(dir, `perf-rebuild-${report.sha}.json`), JSON.stringify(report, null, 1) + '\n'); console.log(JSON.stringify(report));
}

// the golden cases the fixed dressing order moves (C4): @hw put the hoodie on before the scarf, @h-w never drew the hoodie
export const ORDER_CASES = [['hoodie + scarf', 'hw', ['hoodie:grey', 'scarf:mustard']], ['hoodie', 'h-w', ['hoodie:grey']], ['hoodie down', 'h-w', ['hoodie:grey:down']], ['hoodie + scarf', 'h-w', ['hoodie:grey', 'scarf:mustard']]];
async function orderCases() {
  const dir = out(); if (typeof A.base !== 'string') { console.error('give --base <trunk checkout>'); process.exit(2); }
  const sides = { before: path.resolve(A.base), after: ROOT }, rows = [], browser = await launchGpu(), slug = (n, o) => `${n}@${o}`.replace(/[^a-z0-9@-]+/gi, '-');
  try {
    for (const [name, order, wear] of ORDER_CASES) {
      const row = { case: `${name}@${order}`, wear };
      for (const [side, root] of Object.entries(sides)) {
        const server = await serveFiles(root, { mounts: { '/__page/': path.dirname(fileURLToPath(import.meta.url)) } });
        try {
          const p = await (await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 })).newPage();
          await p.goto(`http://127.0.0.1:${server.address().port}/__page/ordercases.html?order=${order}&wear=${encodeURIComponent(wear.join(','))}`);
          await p.waitForFunction(() => window.__ready === true || window.__ready === 'error', null, { timeout: 180000 });
          if ((await p.evaluate(() => window.__ready)) !== true) throw new Error(`${side} ${row.case}: ${await p.evaluate(() => document.body.textContent)}`);
          row[side] = { sha: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), ...(await p.evaluate(() => window.__worn)), png: `${side}-${slug(name, order)}.png` };
          await p.screenshot({ path: path.join(dir, row[side].png) });
        } finally { server.close(); }
      }
      const page = await (await browser.newContext({ viewport: { width: 1080, height: 1000 }, deviceScaleFactor: 1 })).newPage(), img = f => `data:image/png;base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}`;
      await page.setContent(`<body style="margin:0;background:#1c1d20;color:#eee;font:16px ui-monospace,Menlo,monospace"><div style="display:flex">${['before', 'after'].map(s => `<figure style="margin:0"><img src="${img(row[s].png)}" width="540"><figcaption style="padding:8px">${s} ${row[s].sha} · ${row[s].via} · hoodie ${row[s].hoodie ? 'drawn' : 'NOT drawn'}</figcaption></figure>`).join('')}</div><div style="padding:0 8px">${row.case}: ${wear.join(', ')}</div></body>`);
      row.pair = `pair-${slug(name, order)}.png`; await page.screenshot({ path: path.join(dir, row.pair) });
      rows.push(row); console.log(`${row.case}: before ${row.before.via} hoodie ${row.before.hoodie} · after ${row.after.via} hoodie ${row.after.hoodie}`);
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(dir, 'order-cases.json'), JSON.stringify({ machine: os.hostname(), rows }, null, 1) + '\n');
}

async function perfOutfit() {
  const dir = out(), reps = Number(A.reps || 3), { LOOKS } = await import('#kit/cast/sheetcells.js'), ms = {};
  await withPage(dir, 'view=figure&hair=side', { width: 1200, height: 1000 }, async p => {
    await p.evaluate(async L => window.__apply(await window.__outfit(L), { compare: false }), LOOKS[LOOKS.length - 1][1]);   // warm: the last look on, so the first step is a real change
    for (let r = 0; r < reps; r++) for (const [name, list] of LOOKS) (ms[name] ||= []).push(await p.evaluate(async L => {
      const patch = await window.__outfit(L), t0 = performance.now(), row = await window.__apply(patch, { compare: false }); window.__grab();
      if (!row.ok || row.plan.cost !== 'figure') throw new Error(`${row.patch}: ${row.error || row.plan.cost}`);
      return performance.now() - t0;
    }, list));
  });
  const base = typeof A.base === 'string' ? JSON.parse(fs.readFileSync(A.base, 'utf8')) : null, looks = Object.fromEntries(Object.entries(ms).map(([n, xs]) => [n, stats(xs)]));
  const slower = base ? Object.entries(looks).filter(([n, s]) => s.median > 1.1 * base.looks[n].median).map(([n, s]) => `${n} ${s.median} ms > 1.1 x ${base.looks[n].median}`) : [];
  const report = { sha: sha(), machine: os.hostname(), reps, looks, ...(base && { base: base.sha, slower }), rule: 'no look over 10 % slower than the trunk rebuild (perf-rebuild-outfit)' };
  fs.writeFileSync(path.join(dir, 'perf-outfit.json'), JSON.stringify(report, null, 1) + '\n'); console.log(JSON.stringify(report));
  process.exitCode = slower.length ? 1 : 0;
}
async function perfRebuildOutfit() {
  const dir = out(), root = path.resolve(typeof A.root === 'string' ? A.root : ROOT), reps = Number(A.reps || 3), { LOOKS } = await import('#kit/cast/sheetcells.js'), ms = {};
  const server = await serveFiles(root, { mounts: { '/__bench/': dir } }), browser = await launchGpu();
  try {
    const p = await (await browser.newContext({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 })).newPage();
    for (const [name, list] of LOOKS) {
      await p.goto(`http://127.0.0.1:${server.address().port}/${PAGE}?view=swap&frame=body&wear=${encodeURIComponent(list.join(','))}`);
      await p.waitForFunction(() => window.__ready === true || window.__ready === 'error', null, { timeout: 180000 });
      await p.evaluate(() => window.__fresh('side'));   // warm: the modules and shaders this outfit needs
      for (let r = 0; r < reps; r++) (ms[name] ||= []).push(await p.evaluate(() => { const t0 = performance.now(); window.__fresh('side'); window.__grab(); return performance.now() - t0; }));
    }
  } finally { await browser.close(); server.close(); }
  const report = { root, sha: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), machine: os.hostname(), reps, looks: Object.fromEntries(Object.entries(ms).map(([n, xs]) => [n, stats(xs)])) };
  fs.writeFileSync(path.join(dir, `perf-rebuild-outfit-${report.sha}.json`), JSON.stringify(report, null, 1) + '\n'); console.log(JSON.stringify(report));
}

// a frame while a slider is dragged (sliders.js drag, played by the page's __drag: apply, pose, render, the frame read back) and the idle frame (an empty patch: no work),
// in a toon hair (--hair: afro; girl paints the most map pixels, 1.6 M in three maps). The idle frame takes any checkout's figure view (--root, --base: trunk's)
const FRAME = { width: 720, height: 1280 };
const HAIR = () => (typeof A.hair === 'string' ? A.hair : 'afro');
const idleFrames = (root, dir, frames) => withPage(dir, `view=figure&hair=${HAIR()}`, FRAME, p => p.evaluate(async n => { const ms = []; for (let i = 0; i < n; i++) ms.push((await window.__apply({}, { compare: false })).frameMs); return ms; }, frames), root);
async function perfIdle() {
  const dir = out(), root = path.resolve(typeof A.root === 'string' ? A.root : ROOT), ms = await idleFrames(root, dir, Number(A.frames || 300));
  const report = { root, sha: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), machine: os.hostname(), idle: stats(ms) };
  fs.writeFileSync(path.join(dir, `perf-idle-${report.sha}.json`), JSON.stringify(report, null, 1) + '\n'); console.log(JSON.stringify(report));
}
async function perfSlider() {
  const dir = out(), frames = Number(A.frames || 300), rounds = Number(A.rounds || 3), base = typeof A.base === 'string' ? path.resolve(A.base) : null, ms = { idle: [], ...(base && { trunkIdle: [] }) }, apply = {};
  for (let r = 0; r < rounds; r++) {
    if (base) ms.trunkIdle.push(...await idleFrames(base, dir, frames));
    ms.idle.push(...await idleFrames(ROOT, dir, frames));
    await withPage(dir, `view=figure&hair=${HAIR()}`, FRAME, async p => {
      for (const k of PERF_SLIDERS) for (const row of await p.evaluate(([key, n]) => window.__drag(key, n), [k, frames])) {
        if (!row.ok || row.cost !== 'live') throw new Error(`${k} at ${row.v}: ${row.error || row.cost}`);
        (ms[k] ||= []).push(row.frameMs); (apply[k] ||= []).push(row.applyMs);
      }
      if (r === rounds - 1) await p.screenshot({ path: path.join(dir, 'perf-slider.png'), fullPage: true });
    });
  }
  const report = { sha: sha(), machine: os.hostname(), hair: HAIR(), frames, rounds, ...(base && { base: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: base, encoding: 'utf8' }).trim() }),
    frame: Object.fromEntries(Object.entries(ms).map(([k, xs]) => [k, stats(xs)])), apply: Object.fromEntries(Object.entries(apply).map(([k, xs]) => [k, stats(xs)])), rule: 'every slider p95 frame <= 16 ms (apply, pose, render, the frame read back)' };
  fs.writeFileSync(path.join(dir, 'perf-slider.json'), JSON.stringify(report, null, 1) + '\n'); console.log(JSON.stringify(report));
  process.exitCode = PERF_SLIDERS.every(k => report.frame[k].p95 <= 16) ? 0 : 1;
}

const portFree = port => new Promise(ok => { const s = net.createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true))).listen(port, '127.0.0.1'); });
async function doctor() {
  if (A.base === true) { console.error('doctor --base needs the baseline dir: --base <dir>'); process.exit(2); }
  const port = Number(A.port || 8765), lines = [], fail = [];
  lines.push(`checkout ${sha()} (${execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()})`);
  const pro = os.hostname().startsWith(PRO_HOST); lines.push(`machine ${os.hostname()}: ${pro ? 'the Mac Pro, sheets may run' : 'not the Mac Pro: no pixel sheets here'}`);
  const free = await portFree(port), ours = !free && (await fetch(`http://127.0.0.1:${port}/${PAGE}`).catch(() => null))?.ok;
  lines.push(`port ${port} ${free ? 'free' : ours ? 'serving the bench (lookbench serve)' : 'in use by something else (serve --port <other>)'}`); if (!free && !ours) fail.push('port');
  const browser = await launchGpu().catch(e => { lines.push(`browser missing (${e.message.split('\n')[0]}): node node_modules/playwright-core/cli.js install chromium-headless-shell`); fail.push('browser'); });
  let built = null; if (browser) try {
    built = `chromium ${browser.version()}`; lines.push(`browser ${built}`);
    const gl = await (await browser.newPage()).evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const e = c?.getExtension('WEBGL_debug_renderer_info'); return c ? c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER) : null; });
    const metal = /ANGLE.*Metal/i.test(gl || ''); lines.push(`gpu ${gl || 'no WebGL2'}${metal ? '' : ' (not ANGLE Metal)'}`); if (!metal) fail.push('gpu');
  } finally { await browser.close(); }
  if (A.base) { const { baselineFaults, GOLDEN_SHEETS } = await import('./sheetbase.mjs'), bad = baselineFaults(path.resolve(A.base));
    lines.push(bad.length ? `baseline ${A.base} is not test/golden/sheets.json's: ${bad.slice(0, 3).join('; ')}${bad.length > 3 ? ` (+${bad.length - 3})` : ''}` : `baseline ${A.base} matches test/golden/sheets.json`); if (bad.length) fail.push('baseline');
    const want = JSON.parse(fs.readFileSync(GOLDEN_SHEETS, 'utf8')).browser; if (built && built !== want) { lines.push(`browser ${built} is not the baseline's ${want}: a capture here cannot be compared`); fail.push('browser build'); } }
  console.log(lines.join('\n')); console.log(fail.length ? `doctor: ${fail.join(', ')} not ready` : `doctor: ready${pro ? '' : ' (bench and golden only)'}`);
  process.exitCode = fail.length ? 1 : 0;
}

async function serve() {
  const dir = path.resolve(typeof A.out === 'string' ? A.out : fs.mkdtempSync(path.join(os.tmpdir(), 'lookbench-')));
  const server = await serveFiles(ROOT, { port: Number(A.port || 8765), mounts: { '/__bench/': dir } }), base = `http://127.0.0.1:${server.address().port}/${PAGE}`;
  console.log(`pid ${process.pid}\nbench ${base}?view=bench&report=/__bench/golden.json (run golden --out ${dir} first)\nswap  ${base}?view=swap\nlookbench ready`);
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => server.close(() => process.exit(0)));
}

const RUN = { serve, doctor, golden, hairswap, 'hair-swap': hairSwap110, 'perf-build': perfBuild, lanes, 'figure-lanes': figureLanes, 'perf-swap': perfSwap, 'perf-rebuild': perfRebuild, 'order-cases': orderCases, 'perf-outfit': perfOutfit, 'perf-rebuild-outfit': perfRebuildOutfit, 'perf-idle': perfIdle, 'perf-slider': perfSlider };
if (RUN[cmd]) await RUN[cmd]();
else { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split(/\n(?!\/\/)/)[0].replace(/^\/\/ ?/gm, '')); process.exitCode = cmd ? 2 : 0; }
