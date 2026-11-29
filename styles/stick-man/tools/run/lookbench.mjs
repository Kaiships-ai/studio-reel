// The look bench, headless: the golden fingerprint of every look at this checkout shown as tiles (tools/run/lookbench.html),
// and the hair-swap journey on the GPU. Every scenario writes a JSON report and its screenshots into --out.
//   node styles/stick-man/tools/run/lookbench.mjs serve [--port 8765]      a server on the repo; prints the bench URL, then "lookbench ready"
//   node styles/stick-man/tools/run/lookbench.mjs doctor [--base <dir>]    read-only: the checkout's SHA, the machine, the browser, the GPU (ANGLE Metal), the port; with --base, that the dir is test/golden/sheets.json's baseline
//   node styles/stick-man/tools/run/lookbench.mjs golden --out <dir> [--mutate coral]   fingerprint + judge + the in-place hair swaps -> golden.json, bench.png; exit 1 on a lệch tile
//   node styles/stick-man/tools/run/lookbench.mjs hair-swap --out <dir>    the 110 in-place hair swaps against fresh builds (headless) -> swaps.json, hair-swap-110.png; exit 1 on a lệch pair
//   node styles/stick-man/tools/run/lookbench.mjs hairswap --out <dir> [--styles side,afro] [--loops 50]   one figure on the GPU, its toon hair swapped in place to each style in turn -> hair-<style>.png, hairswap.json (with --loops: the live geometry count after each loop)
//   node styles/stick-man/tools/run/lookbench.mjs lanes --out <dir>      GPU: an in-place change beside a fresh build, pixel by pixel -> hat-afro.png, child-hair.png, elder-hair.png, girth-bent.png, and swap-50.png (live geometries over 50 loops), lanes.json; exit 1 on a lệch lane
//   node styles/stick-man/tools/run/lookbench.mjs perf-build [--root <checkout>] [--reps 3]   headless: build ms (createFigure, a cache of its own each time: no build is a cache hit) for each toon hair (median, p95), and an in-place swap's when the checkout has S.bakeHair; JSON on the last line
//   node styles/stick-man/tools/run/lookbench.mjs figure-lanes --out <dir>   GPU: the figure view (createFigure, fig.apply) lanes ->
//     hair-tiles.png, idempotent.png, bad-patch.png, roundtrip.png, two-figures.png, hair-null.png, head-parts.png, opaque.png, figure-lanes.json; exit 1 on a failed lane
//   node styles/stick-man/tools/run/lookbench.mjs perf-swap --out <dir> [--reps 3]   GPU: fig.apply of each toon hair plus the next frame, the part cache warm and
//     cold (median, p95 ms; swapseries.mjs) -> perf-swap.json with every step's plan; exit 1 when the warm p95 is 100 ms or more, or a step is a no-op or on the wrong cache
//   node styles/stick-man/tools/run/lookbench.mjs perf-rebuild --out <dir> [--root <checkout>] [--reps 3]   GPU: the swap view's full rebuild with each toon hair
//     plus the frame read back, on any checkout's page (trunk has no in-place apply: this is its end-to-end swap) -> perf-rebuild-<sha>.json
//   node styles/stick-man/tools/run/lookbench.mjs order-cases --out <dir> --base <trunk checkout>   GPU, 540x960: the golden cases a fixed dressing
//     order moves (ORDER_CASES), each drawn by the trunk's import order (before) and by this checkout's catalog (after) -> before-<case>.png,
//     after-<case>.png, pair-<case>.png, order-cases.json (what each side wore, and whether it drew the hoodie);
//     --views front,34,side draws each case from those sides too (<case>-<view>.png), --only scarf keeps the cases whose wear names it
//   node styles/stick-man/tools/run/lookbench.mjs perf-outfit --out <dir> [--root <checkout>] [--reps 3] [--retire now] [--base <perf-rebuild-outfit json>]   GPU:
//     fig.apply of each of the 15 outfits (kit/cast/sheetcells.js LOOKS) on any checkout's page, warm -> perf-outfit-<sha>.json: per look `frame` (the
//     swap plus the next frame drawn, the budget's metric), `ms` (that plus a grab, what perf-rebuild-outfit times), `apply` (fig.apply alone),
//     `programs` (GL programs the frame compiled) and `settles` (drape settle cache hits); exit 1 when a look's frame p95 is at or over
//     kit/look-budgets.json swapP95Ms, or with --base when its ms median is over 1.1 x the rebuild's (a --root run on another checkout lists `over` and exits 0). --retire now: the page disposes the replaced
//     figure in the commit (as a film does) instead of after the next frame; it reports, never fails
//   node styles/stick-man/tools/run/lookbench.mjs drape-lanes --out <dir>   GPU: C5's live lanes 2-10 -> doctor.png, nurse.png, chef.png, dress.png,
//     sweater-skirt.png (a warm swap beside a fresh uncached build), dress-heavy.png (the dress on the heavy body after the thin), dress-walk.png (the
//     wardrobe sheet's dress walk cell drawn cold, then warm), memory.png (live geometries, textures, programs and the settle cache over 20 loops of
//     the 15 outfits), cold-dress-busy.png (a cold swap held on its "đang dựng" line), cold-dress.png (it finished), drape-lanes.json; exit 1 on a failed lane
//   node styles/stick-man/tools/run/lookbench.mjs drape-video --out <dir>   GPU: C5-review.mp4, the figure view clicked through the five draped
//     looks cold, then each warm from office, with the timing table (about 55 s; ffmpeg from kit/env.mjs)
//   node styles/stick-man/tools/run/lookbench.mjs perf-rebuild-outfit --out <dir> [--root <checkout>] [--reps 3]   GPU: the swap view's full rebuild in each
//     of the 15 outfits plus the frame read back, on any checkout's page -> perf-rebuild-outfit-<sha>.json
//   node styles/stick-man/tools/run/lookbench.mjs perf-slider --out <dir> [--base <trunk checkout>] [--hair afro] [--rounds 3] [--frames 300]   GPU: a frame
//     while the Màu tóc, Màu da and Cỡ đầu sliders are dragged (fig.apply, pose, render, the frame read back), and the idle frame at this
//     checkout and, with --base, at trunk, the runs interleaved -> perf-slider.json (frame, and apply: fig.apply alone), perf-slider.png; exit 1 when a slider's p95 frame is over 16 ms
//   node styles/stick-man/tools/run/lookbench.mjs perf-idle --out <dir> [--root <checkout>] [--hair afro] [--frames 300]   GPU: the idle frame alone, on any checkout -> perf-idle-<sha>.json
//   node styles/stick-man/tools/run/lookbench.mjs quay-lanes --out <dir>   GPU: the Quầy's Tủ (styles/stick-man/quay/index.html), Q1's live lanes 1-9 ->
//     closet-open.png, bodies.png, closet-hair.png, closet-outfits.png, counts.png, cold.png, error.png, shelf.png, narrow.png, quay-lanes.json; exit 1 on a failed lane
//   node styles/stick-man/tools/run/lookbench.mjs perf-quay-closet --out <dir> [--root <checkout>] [--reps 3] [--trace]   GPU: a real click on every Tóc and Quần áo tile of the Tủ to
//     the frame ready (GPU synced), warm (every tile clicked once, the thumbnails done), on any checkout's page -> perf-quay-closet.json; exit 1 when this
//     checkout's click p95 is 100 ms or more (a --root run on another checkout, the trunk of an A/B, reports it and exits 0)
//   node styles/stick-man/tools/run/lookbench.mjs quay-video --out <dir>   GPU: Q1-review.mp4, Kai's flow through the Tủ (about 50 s)
//   node styles/stick-man/tools/run/lookbench.mjs design-lanes --out <dir>   GPU: the Quầy's Thiết kế, Q2's live lanes 1-9 -> tk-open.png, tk-live.png,
//     tk-girth.png, tk-presets.png, tk-save.png, tk-opaque.png, tk-range.png, tk-fast.png, tk-tab.png, design-lanes.json; exit 1 on a failed lane
//   node styles/stick-man/tools/run/lookbench.mjs perf-quay-design --out <dir> [--rounds 3] [--frames 300]   GPU: each live control of Thiết kế dragged
//     (a range input's events, one value a frame): the frame's work (the live apply, the stage drawn, the GPU synced) on the dressed start and
//     on a bare figure -> perf-quay-design.json; exit 1 when a control's p95 is over 16 ms or a frame applied nothing
//   node styles/stick-man/tools/run/lookbench.mjs design-video --out <dir>   GPU: Q2-review.mp4, Kai designing one character from a preset (about 45 s)
//   node styles/stick-man/tools/run/lookbench.mjs puppet-lanes | perf-quay-puppet | puppet-video --out <dir>   GPU: the Quầy's Puppet (tools/run/puppetlanes.mjs says what each writes)
// --console prints the page's console. GPU scenarios (hairswap) belong on the Mac Pro; golden draws only HTML tiles.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import net from 'node:net';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serveFiles, launchGpu, seedRandom } from '../render/pageserver.mjs';
import { APPROVALS, GOLDEN, fingerprintAll, judge, readJSON, stickBuilder } from '../../../../test/unit/look-fingerprint.mjs';
import { SCORES } from './codescore.mjs';
import { swapAll } from '../../../../test/unit/hair-swap.mjs';
import { PERF_SLIDERS } from './sliders.js';
import { puppetRuns } from './puppetlanes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const PAGE = 'styles/stick-man/tools/run/lookbench.html';
import { PRO_HOST } from '../../../../tools/run/preflight.mjs';
import { run } from '../../../../kit/env.mjs';
export { PRO_HOST };
const [cmd, ...rest] = process.argv.slice(2), A = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) A[rest[i].slice(2)] = rest[i + 1]?.startsWith('--') || rest[i + 1] == null ? true : rest[++i];
const sha = () => execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const out = () => { if (!A.out || A.out === true) { console.error('give --out <dir>'); process.exit(2); } const d = path.resolve(A.out); fs.mkdirSync(d, { recursive: true }); return d; };

// every page seeded the same: a lane may compare two loads (figure-lanes roundtrip), and the stage's ao noise is random
async function withPage(dir, query, size, fn, { root = ROOT, page = PAGE, video, ready = true } = {}) {
  const server = await serveFiles(root, { mounts: { '/__bench/': dir } }), browser = await launchGpu();
  let ctx;   // (closed before the browser: a recorded video is written when its context closes)
  try {
    ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, ...(video && { recordVideo: { dir: video, size } }) });
    const p = await ctx.newPage(), errors = [];
    await p.addInitScript(seedRandom, 1);
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (A.console || m.type() === 'error') console.error(`console ${m.type()}: ${m.text()}`); if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(`http://127.0.0.1:${server.address().port}/${page}?${query}`);
    if (ready) {   // (ready: false hands over a page still booting: the cold-open lane holds it there)
      await p.waitForFunction(() => window.__ready === true || window.__ready === 'error', null, { timeout: 180000 });
      if (errors.length || (await p.evaluate(() => window.__ready)) !== true) throw new Error(`the bench page failed: ${errors.join(' | ')}`);
    }
    return await fn(p);
  } finally { await ctx?.close(); await browser.close(); server.close(); }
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
    const t0 = performance.now(), S = stick({ ...base.spec, hair: [toonHair(st)] }, { fresh: true }); build.push(performance.now() - t0);
    if (S.bakeHair) { const next = HAIR_STYLES[(HAIR_STYLES.indexOf(st) + 1) % HAIR_STYLES.length], t1 = performance.now(); S.bakeHair([toonHair(next)]); swap.push(performance.now() - t1); }
  }
  console.log(JSON.stringify({ root, sha: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), n: build.length, build: { median: q(build, 0.5), p95: q(build, 0.95) }, ...(swap.length ? { swap: { median: q(swap, 0.5), p95: q(swap, 0.95) } } : {}) }));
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
  const views = typeof A.views === 'string' ? A.views.split(',') : [null], only = typeof A.only === 'string' ? A.only : null;
  try {
    for (const [name, order, wear] of ORDER_CASES) for (const view of views) {
      if (only && !wear.some(w => w.startsWith(only))) continue;
      const row = { case: `${name}@${order}${view ? ' ' + view : ''}`, wear, view }, tag = view ? `${order}-${view}` : order;
      for (const [side, root] of Object.entries(sides)) {
        const server = await serveFiles(root, { mounts: { '/__page/': path.dirname(fileURLToPath(import.meta.url)) } });
        try {
          const p = await (await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 })).newPage();
          await p.goto(`http://127.0.0.1:${server.address().port}/__page/ordercases.html?order=${order}&wear=${encodeURIComponent(wear.join(','))}${view ? `&view=${view}` : ''}`);
          await p.waitForFunction(() => window.__ready === true || window.__ready === 'error', null, { timeout: 180000 });
          if ((await p.evaluate(() => window.__ready)) !== true) throw new Error(`${side} ${row.case}: ${await p.evaluate(() => document.body.textContent)}`);
          row[side] = { sha: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), ...(await p.evaluate(() => window.__worn)), png: `${side}-${slug(name, tag)}.png` };
          await p.screenshot({ path: path.join(dir, row[side].png) });
        } finally { server.close(); }
      }
      const page = await (await browser.newContext({ viewport: { width: 1080, height: 1000 }, deviceScaleFactor: 1 })).newPage(), img = f => `data:image/png;base64,${fs.readFileSync(path.join(dir, f)).toString('base64')}`;
      await page.setContent(`<body style="margin:0;background:#1c1d20;color:#eee;font:16px ui-monospace,Menlo,monospace"><div style="display:flex">${['before', 'after'].map(s => `<figure style="margin:0"><img src="${img(row[s].png)}" width="540"><figcaption style="padding:8px">${s} ${row[s].sha} · ${row[s].via} · hoodie ${row[s].hoodie ? 'drawn' : 'NOT drawn'}</figcaption></figure>`).join('')}</div><div style="padding:0 8px">${row.case}: ${wear.join(', ')}</div></body>`);
      row.pair = `pair-${slug(name, tag)}.png`; await page.screenshot({ path: path.join(dir, row.pair) });
      rows.push(row); console.log(`${row.case}: before ${row.before.via} hoodie ${row.before.hoodie} · after ${row.after.via} hoodie ${row.after.hoodie}`);
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(dir, 'order-cases.json'), JSON.stringify({ machine: os.hostname(), rows }, null, 1) + '\n');
  if (!rows.length) { console.error(`order-cases: no case wears ${A.only}`); process.exit(1); }
}

async function perfOutfit() {
  const dir = out(), root = path.resolve(typeof A.root === 'string' ? A.root : ROOT), reps = Number(A.reps || 3), { LOOKS } = await import('#kit/cast/sheetcells.js'), rows = {};
  const budget = JSON.parse(fs.readFileSync(path.join(ROOT, 'styles/stick-man/kit/look-budgets.json'), 'utf8')).swapP95Ms, retire = A.retire === 'now' ? 'now' : 'next frame';
  let mode;   // what the page timed did (the trunk's page has no retire hook)
  await withPage(dir, `view=figure&hair=side${retire === 'now' ? '&retire=now' : ''}`, { width: 1200, height: 1000 }, async p => {
    mode = await p.evaluate(() => window.__retireMode ?? 'now (the page has no retire hook: it disposes in the commit)');
    // warm: every look on once (the part cache and the drape settles filled, as after a first pass on the dashboard; a first-ever
    // draped look settles and shows "đang dựng"), ending on the last, so the first timed step is a real change
    for (const [, list] of LOOKS) await p.evaluate(async L => window.__apply(await window.__outfit(L), { compare: false }), list);
    for (let r = 0; r < reps; r++) for (const [name, list] of LOOKS) (rows[name] ||= []).push(await p.evaluate(async L => {
      const patch = await window.__outfit(L), t0 = performance.now(), row = await window.__apply(patch, { compare: false }); window.__grab();
      if (!row.ok || row.plan.cost !== 'figure') throw new Error(`${row.patch}: ${row.error || row.plan.cost}`);
      return { ms: performance.now() - t0, frame: row.frameMs, apply: row.ms, programs: row.programs ?? null, settles: row.settles?.hits ?? null };
    }, list));
  }, { root });
  const of = (xs, k) => (xs[0][k] == null ? null : stats(xs.map(x => x[k])));
  const looks = Object.fromEntries(Object.entries(rows).map(([n, xs]) => [n, { ms: stats(xs.map(x => x.ms)), frame: stats(xs.map(x => x.frame)), apply: stats(xs.map(x => x.apply)), programs: of(xs, 'programs'), settles: of(xs, 'settles') }]));
  const base = typeof A.base === 'string' ? JSON.parse(fs.readFileSync(A.base, 'utf8')) : null;
  // the base is a perf-rebuild-outfit run (looks[n].median) or another perf-outfit run (looks[n].ms.median); a look it lacks stops the run
  const was = n => { const b = base.looks[n]?.ms?.median ?? base.looks[n]?.median; if (typeof b !== 'number') throw new Error(`--base ${A.base} has no ms for ${n}`); return b; };
  const slower = base ? Object.entries(looks).filter(([n, s]) => s.ms.median > 1.1 * was(n)).map(([n, s]) => `${n} ${s.ms.median} ms > 1.1 x ${was(n)}`) : [];
  const over = Object.entries(looks).filter(([, s]) => s.frame.p95 >= budget).map(([n, s]) => `${n} frame p95 ${s.frame.p95} ms >= ${budget}`);
  const rsha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const report = { root, sha: rsha, bench: sha(), machine: os.hostname(), reps, retire: mode, budget, looks, over, ...(base && { base: base.sha, slower }), rule: `every look's frame p95 under ${budget} ms (kit/look-budgets.json swapP95Ms)${base ? '; no look\'s ms median over 1.1 x the trunk rebuild (perf-rebuild-outfit)' : ''}` };
  fs.writeFileSync(path.join(dir, `perf-outfit-${rsha}${retire === 'now' ? '-retire-now' : ''}.json`), JSON.stringify(report, null, 1) + '\n');
  console.log(Object.entries(looks).map(([n, s]) => `${n.padEnd(16)} frame ${s.frame.median}/${s.frame.p95}  apply ${s.apply.median}  ms ${s.ms.median}  programs ${s.programs?.median ?? '-'}  settles ${s.settles?.median ?? '-'}`).join('\n'));
  console.log(JSON.stringify({ ...report, looks: undefined }));
  // (another checkout, the trunk, is timed for the A/B, and --retire now times the film's disposal: both report, never fail. The
  // rule judges the page as it ships)
  process.exitCode = fs.realpathSync(root) === fs.realpathSync(ROOT) && retire !== 'now' && (slower.length || over.length) ? 1 : 0;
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
const idleFrames = (root, dir, frames) => withPage(dir, `view=figure&hair=${HAIR()}`, FRAME, p => p.evaluate(async n => { const ms = []; for (let i = 0; i < n; i++) ms.push((await window.__apply({}, { compare: false })).frameMs); return ms; }, frames), { root });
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

// C5's live lanes 2-10 (plan "Cache the cloth drapes"): warm swaps to the draped looks against fresh uncached builds, a body change
// under the dress, the sheet's dress walk cold and warm, the memory over 20 loops, and a cold swap's loading state
async function drapeLanes() {
  const dir = out(), rows = [], { LOOKS, CELLS } = await import('#kit/cast/sheetcells.js'), wear = n => LOOKS.find(l => l[0] === n)[1];
  const lane = (name, ok, more = {}) => { rows.push({ lane: name, ok, ...more }); console.log(`${name}: ${ok ? 'pass' : 'FAIL'} ${JSON.stringify(more)}`); };
  const page = (query, fn) => withPage(dir, `view=figure&${query}`, { width: 1200, height: 1000 }, fn);
  const shot = (p, name) => p.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
  const apply = (p, patch, o = {}) => p.evaluate(([x, y]) => window.__apply(x, y), [patch, o]), outfit = (p, n) => p.evaluate(L => window.__outfit(L), wear(n));
  for (const [n, slug] of [['doctor', 'doctor'], ['nurse', 'nurse'], ['chef', 'chef'], ['dress', 'dress'], ['sweater + skirt', 'sweater-skirt']]) await page('hair=side', async p => {
    await apply(p, await outfit(p, n), { compare: false }); await apply(p, await outfit(p, 'office'), { compare: false });
    const r = await apply(p, await outfit(p, n)); await shot(p, slug);
    lane(slug, r.ok && r.diff === 0, { diff: r.diff, frameMs: r.frameMs, settles: r.settles, programs: r.programs });
  });
  await page('hair=side', async p => {
    const dress = await outfit(p, 'dress'); await apply(p, { ...dress, body: { girth: 0.6 } });
    const r = await apply(p, { body: { girth: 1.9 } }); await shot(p, 'dress-heavy');
    lane('dress-heavy', r.ok && r.plan.cost === 'figure' && r.diff === 0, { diff: r.diff, settles: r.settles });
  });
  const cell = CELLS.findIndex(c => c.body === 'adult' && c.label === 'dress' && c.pose === 'walk');
  await withPage(dir, '', { width: 540, height: 960 }, async p => {
    const hits = () => p.evaluate(async () => (await import('/styles/stick-man/kit/cast/drape.js')).SETTLES.hits);   // (the page's own module: one URL)
    const grab = () => p.evaluate(i => { window.__frame(i); return document.querySelector('canvas').toDataURL('image/png'); }, cell), cold = await grab(), h0 = await hits(), warm = await grab(), hit = (await hits()) > h0;
    const { diff, png } = await p.evaluate(([a, b]) => new Promise(ok => { const im = [new Image(), new Image()]; let n = 0; im.forEach((x, k) => { x.onload = () => { if (++n < 2) return; const w = x.width, h = x.height, cv = document.createElement('canvas'); cv.width = 2 * w; cv.height = h + 40; const c = cv.getContext('2d'); c.drawImage(im[0], 0, 40); c.drawImage(im[1], w, 40);
      const A = c.getImageData(0, 40, w, h).data, B = c.getImageData(w, 40, w, h).data; let d = 0; for (let i = 0; i < A.length; i += 4) if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) d++;
      c.fillStyle = '#fff'; c.fillRect(0, 0, 2 * w, 40); c.fillStyle = '#111'; c.font = '18px system-ui'; c.fillText('váy đi bộ: lần đầu (tính vải)', 10, 26); c.fillText('lần hai (vải từ kho)', w + 10, 26); c.fillStyle = d ? '#b3261e' : '#1d7a46'; c.fillText(d ? `${d} px lệch` : 'khớp', 2 * w - 110, 26); ok({ diff: d, png: cv.toDataURL('image/png') }); }; x.src = k ? b : a; }); }), [cold, warm]);
    savePng(path.join(dir, 'dress-walk.png'), png); lane('dress-walk', diff === 0 && hit, { cell, diff, hit });
  }, { page: 'styles/stick-man/wardrobe.html' });
  await page('hair=side', async p => {
    const pats = []; for (const [n] of LOOKS) pats.push(await outfit(p, n));
    const ys = []; for (let k = 0; k < 20; k++) { for (const x of pats) await apply(p, x, { compare: false }); ys.push({ ...(await p.evaluate(() => window.__memory())), settle: await p.evaluate(() => window.__settles()) }); }
    const g = ys.map(y => y.geometries), t = ys.map(y => y.textures), last = ys.at(-1), flat = g.at(-1) === g[1] && t.at(-1) === t[1];
    savePng(path.join(dir, 'memory.png'), await p.evaluate(([y, ti]) => window.__chart(y, ti), [g, `live geometries over 20 loops of 15 outfits: ${g[0]} -> ${g.at(-1)} · textures ${t[0]} -> ${t.at(-1)} · programs ${last.programs} · vải kho ${(last.settle.bytes / 1e6).toFixed(2)} / ${last.settle.budget / 1e6} MB`]));
    lane('memory', flat && last.settle.bytes <= last.settle.budget, { geometries: g, textures: t, programs: ys.map(y => y.programs), settleBytes: last.settle.bytes, budget: last.settle.budget });
  });
  await page('hair=side', async p => {
    // (held on its busy line: unheld, the line is up for two frames and a poll from here queues behind the cold build, so it
    // read the page only after the line was gone)
    const dress = await outfit(p, 'dress'), going = p.evaluate(x => window.__apply(x, { cold: true, show: true, hold: true }), dress);
    const seen = await p.waitForFunction(() => !!window.__release && !!document.querySelector('#busy'), null, { timeout: 60000 }).then(() => true, () => false);
    if (seen) await shot(p, 'cold-dress-busy');
    await p.evaluate(() => window.__release?.()); const r = await going; await shot(p, 'cold-dress');
    lane('cold-dress', seen && r.shown && r.ok && r.cache === 'cold' && r.diff === 0, { seen, shown: r.shown, frameMs: r.frameMs, settles: r.settles, diff: r.diff });
  });
  fs.writeFileSync(path.join(dir, 'drape-lanes.json'), JSON.stringify({ sha: sha(), machine: os.hostname(), rows }, null, 1) + '\n');
  process.exitCode = rows.every(r => r.ok) ? 0 : 1;
}

// C5's review video: the bench's figure view clicked through the five draped looks, first cold (each settles once and shows
// "đang dựng"), then each warm from the office look, the timing table beside the figure -> C5-review.mp4 (about 55 s)
async function drapeVideo() {
  const dir = out(), raw = path.join(dir, 'video-raw'), DRAPED = ['doctor', 'nurse', 'chef', 'dress', 'sweater + skirt'];
  let video;
  await withPage(dir, 'view=figure&hair=side', { width: 1280, height: 1080 }, async p => {
    const click = async n => {
      await p.locator('#outfit').getByRole('button', { name: n, exact: true }).click();
      await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('#log tr:last-child')?.scrollIntoView({ block: 'end' })); await p.waitForTimeout(3100);
    };
    await p.waitForTimeout(1500);
    for (const n of DRAPED) await click(n);
    for (const n of DRAPED) { await click('office'); await click(n); }
    video = p.video();
  }, { video: raw });
  const webm = await video.path(), mp4 = path.join(dir, 'C5-review.mp4');
  const r = run('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-movflags', '+faststart', mp4]);
  if (r.status !== 0) { console.error(`ffmpeg failed (${r.status}) on ${webm}`); process.exitCode = 1; return; }
  console.log(`drape-video: ${mp4}`);
}

// ---------------------------------------------------------------- the Quầy's Tủ (Q1)
const QUAY = 'styles/stick-man/quay/index.html', DESK = { width: 1440, height: 1000 }, PHONE = { width: 390, height: 844 };
const quayPage = (dir, query, size, fn, o = {}) => withPage(dir, query, size, fn, { page: QUAY, ...o });
// a grid of labelled pictures (one stage shot a tile) as one png
async function collage(file, title, items) {
  const browser = await launchGpu();
  try {
    const p = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 })).newPage();
    await p.setContent(`<body style="margin:0;padding:12px;background:#f4f3ef;font:14px system-ui"><h3 style="margin:0 0 8px">${title}</h3><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${items.map(it => `<figure style="margin:0;background:#fff;border:2px solid ${it.ok ? '#1d7a46' : '#b3261e'};border-radius:8px;overflow:hidden"><img src="data:image/png;base64,${it.png.toString('base64')}" style="width:100%;display:block"><figcaption style="padding:4px 8px">${it.label}</figcaption></figure>`).join('')}</div></body>`);
    await p.screenshot({ path: file, fullPage: true });
  } finally { await browser.close(); }
}
async function quayLanes() {
  const dir = out(), rows = [], shot = (p, name, o = {}) => p.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true, ...o });
  const lane = (name, ok, more = {}) => { rows.push({ lane: name, ok, ...more }); console.log(`${name}: ${ok ? 'pass' : 'FAIL'} ${JSON.stringify(more)}`); };
  const pick = (p, id) => p.evaluate(x => window.__pick(x), id), state = p => p.evaluate(() => window.__state());
  const stageShot = p => p.locator('#stage').screenshot();
  // each tile clicked, then the live figure against a fresh build of its Look
  const sweep = async (p, ids) => { const got = []; for (const id of ids) { const r = await pick(p, id), d = r?.ok ? await p.evaluate(() => window.__fresh()) : null; got.push({ id, ok: !!r?.ok && d === 0, diff: d, error: r?.error, frameMs: r?.frameMs, png: await stageShot(p), label: `${id} · ${r?.ok ? (d === 0 ? 'khớp dựng mới' : `lệch ${d} px`) : 'bị từ chối'}` }); } return got; };
  await quayPage(dir, '', DESK, async p => {
    await p.evaluate(() => window.__thumbsIdle());
    const s = await state(p), sh = await p.evaluate(() => window.__shelves());
    await shot(p, 'closet-open');
    lane('1 closet-open', !!s.look && !s.err && !s.busy && (await p.locator('#gl').isVisible()), { trunk: 'trunk has no Tủ (styles/stick-man/quay/ is new)', hair: s.look?.parts.hair?.params?.style, outfit: s.look?.layers });
    // the catalog's counts, counted in the page from the parts, against the tabs it shows
    const want = await p.evaluate(async () => { const { CATALOG } = await import('#kit/cast/catalog.js'), { HAIR_DRAFTS } = await import('#kit/cast/hair.js'), { LOOKS } = await import('#kit/cast/sheetcells.js');
      return { body: 5, hair: CATALOG.parts.toonHair.params.style.values.length + HAIR_DRAFTS.length + Object.values(CATALOG.parts).filter(P => !P.wear && P.name !== 'toonHair').length, outfit: LOOKS.length }; });
    await p.locator('.phd').screenshot({ path: path.join(dir, 'counts.png') });
    lane('5 counts', Object.entries(want).every(([k, n]) => s.counts[k] === n && sh.find(x => x.id === k).count === n), { shown: s.counts, catalog: want });
    const hairIds = sh.find(x => x.id === 'hair').tiles.filter(id => !id.startsWith('draft:'));
    const hair = await sweep(p, hairIds); await collage(path.join(dir, 'closet-hair.png'), `Kệ Tóc: ${hairIds.length} ô bấm trên nhân vật thật, mỗi ô so với dựng mới`, hair);
    lane('3 closet-hair', hair.every(h => h.ok), { tiles: hair.map(h => `${h.id} ${h.ok ? 'khớp' : h.diff ?? h.error}`), worstMs: Math.max(...hair.map(h => h.frameMs ?? 0)) });
    await p.locator('[data-shelf="outfit"]').click();
    const outfits = await sweep(p, sh.find(x => x.id === 'outfit').tiles); await collage(path.join(dir, 'closet-outfits.png'), 'Kệ Quần áo: 15 bộ trên nhân vật thật, mỗi bộ so với dựng mới', outfits);
    lane('4 closet-outfits', outfits.every(h => h.ok), { tiles: outfits.map(h => `${h.id} ${h.ok ? 'khớp' : h.diff ?? h.error}`), worstMs: Math.max(...outfits.map(h => h.frameMs ?? 0)) });
    // the bodies on an outfit every body can wear (the golden body cases wear none; thin in the doctor's coat is refused: lane 7)
    await pick(p, 'outfit:office');
    const bodies = await sweep(p, sh.find(x => x.id === 'body').tiles), fields = await p.evaluate(async () => { const { bodySpec } = await import('#motion-lib/bodies.js'); return Object.fromEntries(['adult', 'heavy', 'thin', 'child', 'elder'].map(b => [b, bodySpec({}, b)])); });
    await pick(p, 'body:heavy'); const heavy = (await state(p)).look.body;
    await collage(path.join(dir, 'bodies.png'), '5 dáng: bấm trên thanh dáng, mỗi dáng so với dựng mới', bodies);
    lane('2 bodies', bodies.every(b => b.ok) && Object.entries(fields.heavy).every(([k, v]) => heavy[k] === v), { tiles: bodies.map(b => `${b.id} ${b.ok ? 'khớp' : b.diff ?? b.error}`), heavyBody: heavy });
  });
  await quayPage(dir, 'hold=1', DESK, async p => {
    await p.waitForFunction(() => !!window.__release && !document.querySelector('#busybar').hidden, null, { timeout: 60000 });
    const busy = await p.locator('#stage').screenshot(), line = await p.locator('#bub').textContent();
    await p.evaluate(() => window.__release()); await p.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
    const after = await p.locator('#stage').screenshot(), s = await state(p);
    await collage(path.join(dir, 'cold.png'), 'Mở Tủ khi kho trống: trạng thái đang dựng, rồi nhân vật', [{ png: busy, ok: true, label: `trước: "${line}"` }, { png: after, ok: !!s.look, label: 'sau: nhân vật' }]);
    lane('6 cold', /Đang dựng/.test(line) && !!s.look && !s.busy, { line });
  }, { ready: false });
  await quayPage(dir, '', DESK, async p => {
    const before = await p.evaluate(() => window.__grab()), r = await pick(p, 'draft:mullet'), after = await p.evaluate(() => window.__grab());
    const d = await p.evaluate(([a, b]) => window.__diff(a, b), [before, after]), s = await state(p), shown = await p.locator('.detail.err').isVisible() && await p.locator('.tl.refused').count() === 1;
    await p.locator('.tl.refused').scrollIntoViewIfNeeded(); await shot(p, 'error', { fullPage: false });
    const thin = await pick(p, 'body:thin'), d2 = await p.evaluate(a => window.__diff(a, window.__grab()), after);
    lane('7 error', !r.ok && d === 0 && shown && s.err?.tile === 'draft:mullet' && !thin.ok && d2 === 0, { error: r.error, field: r.field, diff: d, thinInDoctor: thin.error, thinDiff: d2 });
  });
  await quayPage(dir, '', DESK, async p => {
    await p.evaluate(() => window.__thumbsIdle());
    const res = {};
    for (const id of ['hair', 'outfit', 'body']) {
      await p.locator(`[data-shelf="${id}"]`).click(); await p.locator('[data-sheet]').click();
      await p.waitForFunction(() => [...document.querySelectorAll('#ov .sheet img')].every(i => i.complete));
      res[id] = await p.evaluate(() => ({ tiles: document.querySelectorAll('#ov .sheet button').length, thumbs: [...document.querySelectorAll('#ov .sheet img')].filter(i => i.naturalWidth > 0).length, missing: [...document.querySelectorAll('#ov .sheet button')].filter(b => !b.querySelector('img')).map(b => b.dataset.pick) }));
      if (id === 'hair') await shot(p, 'shelf', { fullPage: false });
      await p.locator('[data-close]').click();
    }
    lane('8 shelf', Object.values(res).every(r => r.tiles && r.thumbs === r.tiles), res);
  });
  await quayPage(dir, '', PHONE, async p => {
    await p.evaluate(() => window.__thumbsIdle()); await shot(p, 'narrow');
    const m = await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { scrollW: document.scrollingElement.scrollWidth, w: innerWidth, stage: r('#stage').top, pan: r('.pan').top, sw: r('#sw').top, top: getComputedStyle(document.querySelector('#top')).display }; });
    lane('9 narrow', m.scrollW <= m.w && m.sw < m.stage && m.stage < m.pan && m.top !== 'none', m);
  });
  fs.writeFileSync(path.join(dir, 'quay-lanes.json'), JSON.stringify({ sha: sha(), machine: os.hostname(), rows }, null, 1) + '\n');
  process.exitCode = rows.every(r => r.ok) ? 0 : 1;
}
// a real click on a tile, timed by the page (closet.js pick) from the click event to the frame being ready: fig.apply, the
// stage drawn, the GPU synced, the page marked (lookbench.html's frameMs, with the click's own wait). The wait after that
// for the browser's next frame is reported apart (toFrame): in the headless shell it is its frame clock, the trace of
// 29/11 shows every process idle through it, and a real screen adds at most one refresh (16.7 ms at 60 Hz). Warm: every
// tile clicked once before, the thumbnails done before each click (they draw between clicks, as on Kai's screen)
async function perfQuayCloset() {
  const dir = out(), root = path.resolve(typeof A.root === 'string' ? A.root : ROOT), reps = Number(A.reps || 3), rows = [];
  await quayPage(dir, '', DESK, async p => {
    const sh = await p.evaluate(() => window.__shelves()), ids = s => sh.find(x => x.id === s).tiles.filter(id => !id.startsWith('draft:'));
    const click = async (shelf, id) => {
      await p.evaluate(() => window.__thumbsIdle()); const n = await p.evaluate(() => window.__clicks.length);
      await p.locator(`#pb [data-pick="${id}"]`).click(); await p.waitForFunction(k => window.__clicks.length > k, n);
      return p.evaluate(() => window.__clicks.at(-1));
    };
    // --trace: the first timed rep under a Chrome trace (trace.json: what the main thread did between a click and its frame)
    const tracer = A.trace && p.context().browser();
    for (let r = -1; r < reps; r++) {
      if (tracer && r === 0) await tracer.startTracing(p, { path: path.join(dir, 'trace.json'), categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'blink', 'gpu', 'cc', 'viz'] });
      for (const shelf of ['hair', 'outfit']) {
        await p.locator(`[data-shelf="${shelf}"]`).click();
        for (const id of ids(shelf)) { const c = await click(shelf, id); if (r >= 0) rows.push({ shelf, ...c }); }
      }
      if (tracer && r === 0) await tracer.stopTracing();
    }
  }, { root });
  for (const r of rows) r.readyMs = Math.round((r.parts.wait + r.parts.apply + r.parts.draw + r.parts.page) * 10) / 10;
  const bad = rows.filter(r => !r.ok), all = stats(rows.map(r => r.readyMs)), by = k => stats(rows.filter(r => r.shelf === k).map(r => r.readyMs));
  const own = fs.realpathSync(root) === fs.realpathSync(ROOT);
  const report = { root, sha: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), bench: sha(), machine: os.hostname(), reps, metric: 'click event to the frame ready (closet.js pick: fig.apply, the stage drawn, the GPU synced, the page marked)', click: all, hair: by('hair'), outfit: by('outfit'),
    headlessFrameWait: stats(rows.map(r => r.parts.toFrame)), withFrameWait: stats(rows.map(r => r.frameMs)),
    parts: Object.fromEntries(['wait', 'apply', 'draw', 'page', 'toFrame'].map(k => [k, stats(rows.map(r => r.parts[k]))])),
    worst: [...rows].sort((a, b) => b.readyMs - a.readyMs).slice(0, 8).map(r => `${r.id} ${r.readyMs} ms ${JSON.stringify(r.parts)}`), refused: bad.map(r => `${r.id}: ${r.error}`), rule: 'click p95 under 100 ms' };
  fs.writeFileSync(path.join(dir, 'perf-quay-closet.json'), JSON.stringify({ ...report, rows }, null, 1) + '\n'); console.log(JSON.stringify(report));
  process.exitCode = (all.p95 < 100 || !own) && !bad.length ? 0 : 1;   // another checkout (the trunk, for an A/B) reports its p95, never fails on it
}
// Q1's review video: Kai's flow in the Tủ, the clicks real, about 50 s
async function quayVideo() {
  const dir = out(), raw = path.join(dir, 'video-raw'), size = { width: 1280, height: 800 };
  let video;
  await quayPage(dir, '', size, async p => {
    const hold = ms => p.waitForTimeout(ms), tap = async (sel, ms = 2200) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await p.locator(sel).first().click(); await hold(ms); };
    await p.evaluate(() => window.__thumbsIdle()); await hold(2500);
    for (const id of ['style:curly', 'style:afro', 'style:pompadour', 'part:flatCap', 'part:flatCap', 'draft:mullet']) await tap(`#pb [data-pick="${id}"]`);
    await tap('[data-shelf="outfit"]', 1500);
    for (const id of ['outfit:dress', 'outfit:chef', 'outfit:police']) await tap(`#pb [data-pick="${id}"]`);
    for (const id of ['body:heavy', 'body:child', 'body:elder', 'body:adult']) await tap(`#sw [data-pick="${id}"]`);
    await tap('[data-sheet]', 3000); await tap('#ov [data-pick="outfit:florist"]', 2600);
    video = p.video();
  }, { video: raw });
  const webm = await video.path(), mp4 = path.join(dir, 'Q1-review.mp4');
  const r = run('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-movflags', '+faststart', mp4]);
  if (r.status !== 0) { console.error(`ffmpeg failed (${r.status}) on ${webm}`); process.exitCode = 1; return; }
  console.log(`quay-video: ${mp4}`);
}

// ---------------------------------------------------------------- the Quầy's Thiết kế (Q2)
const BARE = encodeURIComponent(JSON.stringify({ name: 'Spoony', body: { shirt: [0.62, 0.62, 0.66] }, parts: { hair: { part: 'toonHair', params: { style: 'side' } } } }));
const canon = x => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(j => [j, v[j]])) : v));
const design = (p, fn, ...a) => p.evaluate(([f, args]) => window.__design[f](...args), [fn, a]);
// a real mouse drag on a range input, from where its thumb stands to frac of its track
async function dragSlider(p, id, frac, { steps = 40, release = true } = {}) {
  const el = p.locator(`[data-sl="${id}"]`); await el.scrollIntoViewIfNeeded();
  const b = await el.boundingBox(), at = await el.evaluate(e => (e.value - e.min) / (e.max - e.min)), x = f => b.x + 8 + f * (b.width - 16), y = b.y + b.height / 2;
  await p.mouse.move(x(at), y); await p.mouse.down();
  for (let i = 1; i <= steps; i++) { await p.mouse.move(x(at + (frac - at) * i / steps), y); await p.waitForTimeout(16); }
  if (release) await p.mouse.up();
}
async function designLanes() {
  const dir = out(), rows = [], shot = (p, name, o = {}) => p.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true, ...o });
  const lane = (name, ok, more = {}) => { rows.push({ lane: name, ok, ...more }); console.log(`${name}: ${ok ? 'pass' : 'FAIL'} ${JSON.stringify(more)}`); };
  const state = p => p.evaluate(() => window.__state()), fresh = p => p.evaluate(() => window.__fresh()), stageShot = p => p.locator('#stage').screenshot();
  const ctl = async (p, id) => (await design(p, 'controls')).find(c => c.id === id);
  await quayPage(dir, 'tab=design', DESK, async p => {
    const C = await design(p, 'controls'), shown = await p.evaluate(() => [...document.querySelectorAll('#pb .sl')].map(l => ({ id: l.dataset.ctl, on: !l.querySelector('input').disabled, tag: l.querySelector('.cost')?.textContent })));
    const pres = await p.locator('#pb [data-pre]').count();
    await shot(p, 'tk-open');
    lane('1 tk-open', C.map(c => c.label).join() === 'Cao,Rộng vai,Cỡ đầu,Màu tóc,Màu da' && shown.length === 5 && shown.every(s => s.on) && pres === (await design(p, 'presets')).length,
      { trunk: 'trunk has no Thiết kế (the button is off at 3747a7e1)', controls: shown, presets: pres });
    // lane 3: girth on the doctor (draped): nothing moves while it is dragged, the body and the clothes on release
    const g0 = await p.evaluate(() => window.__grab()), before = await stageShot(p);
    await dragSlider(p, 'body.girth', 0.6, { release: false });
    const mid = await stageShot(p), gMid = await p.evaluate(() => window.__grab()), line = await p.locator('#bub').textContent(), still = await p.evaluate(([a, b]) => window.__diff(a, b), [g0, gMid]);
    await p.mouse.up(); await p.waitForFunction(() => !window.__state().busy && window.__state().look.body.girth, null, { timeout: 120000 });
    const after = await stageShot(p), moved = await p.evaluate(a => window.__diff(a, window.__grab()), g0), s3 = await state(p), d3 = await fresh(p);
    await collage(path.join(dir, 'tk-girth.png'), 'Rộng vai trên doctor (vải rủ): kéo thì nhân vật đứng yên, thả chuột thì thân và đồ mặc lại', [{ png: before, ok: true, label: 'trước' }, { png: mid, ok: still === 0, label: `đang kéo: "${line}" · lệch ${still} px` }, { png: after, ok: d3 === 0, label: `thả: girth ${s3.look.body.girth} · ${d3 === 0 ? 'khớp dựng mới' : `lệch ${d3} px`}` }]);
    lane('3 tk-girth', still === 0 && /áp khi thả/.test(line) && moved > 0 && s3.look.body.girth > 1 && d3 === 0,
      { rule: 'Kai 29/11: a size on a dressed figure applies on release (the plan\'s "body moves during the drag" is replaced)', midDragDiff: still, line, releasedGirth: s3.look.body.girth, done: await p.locator('#bub').textContent(), fresh: d3 });
    // lane 7: a typed value out of range
    const num = p.locator('[data-num="body.headScale"]'); await num.scrollIntoViewIfNeeded(); await num.fill('250'); await num.press('Enter');
    await p.waitForFunction(() => window.__state().look.body.headScale === 1.5 && !window.__state().busy, null, { timeout: 60000 });
    const note = await p.locator('.clampnote').textContent(), box = await num.inputValue(), d7 = await fresh(p), top7 = await design(p, 'headTop'); await shot(p, 'tk-range', { fullPage: false });
    await num.fill('abc'); await num.press('Enter'); await p.waitForTimeout(300); const s7 = await state(p), note2 = await p.locator('.clampnote').textContent();
    // (the 0ff0 video: after a preset Cỡ đầu read 100 under the line "nên lấy 150"; a preset sets every control, so no line stays)
    await p.locator('#pb [data-pre="start"]').click(); await p.waitForFunction(() => !window.__state().busy && window.__state().look.body.headScale == null, null, { timeout: 120000 });
    const stale = await p.locator('.clampnote').count();
    lane('7 tk-range', box === '150' && /Đã kẹp: gõ 250, Cỡ đầu chỉ nhận 70 đến 150, nên lấy 150/.test(note) && d7 === 0 && s7.look.body.headScale === 1.5 && !s7.err && /không phải số/.test(note2) && stale === 0 && top7 >= 8, { box, note, fresh: d7, notANumber: note2, lineAfterPreset: stale, headTopPx: top7 });   // (the 86c5 lane shot: Cỡ đầu 150 cut the head by the frame's top)
  });
  // lane 2: every live control dragged, on the dressed start (the colours) and on a bare figure (sizes are live there too)
  const live = [];
  for (const q of ['tab=design', `tab=design&look=${BARE}`]) await quayPage(dir, q, DESK, async p => {
    for (const c of (await design(p, 'controls')).filter(x => x.live)) {
      const rows2 = await design(p, 'drag', c.id, 40), end = rows2.at(-1).ui; await design(p, 'release', c.id, end);
      const v = (await ctl(p, c.id)).value, f = await p.evaluate(() => window.__fresh(true)), d = f.n, who = q.includes('look') ? 'bare' : 'doctor';
      if (d) for (const [k, u] of [['live', f.a], ['fresh', f.b]]) fs.writeFileSync(path.join(dir, `tk-live-${who}-${c.id}-${k}.png`), Buffer.from(u.split(',')[1], 'base64'));
      await design(p, 'release', c.id, c.value); const back = await fresh(p);   // (each control measured alone: set back before the next)
      live.push({ id: `${who} ${c.id}`, ok: v === end && d === 0 && back === 0 && rows2.every(r => r.applied), diff: d, back, png: await stageShot(p), label: `${who === 'bare' ? 'trần' : 'doctor'} · ${c.label} → ${end} · ${d === 0 ? 'khớp dựng mới' : `lệch ${d} px`}` });
    }
  });
  await collage(path.join(dir, 'tk-live.png'), 'Mọi thanh «đổi ngay»: kéo 40 khung, thả, so với dựng mới', live);
  lane('2 tk-live', live.length >= 6 && live.every(x => x.ok), { controls: live.map(x => `${x.id} ${x.ok ? 'khớp' : `${x.diff} (back ${x.back})`}`) });
  // lane 4: each preset clicked, the figure its catalog Look
  await quayPage(dir, 'tab=design', DESK, async p => {
    const P = await design(p, 'presets'), got = [];
    for (const q of [...P.slice(1), P[0]]) {
      await p.locator(`#pb [data-pre="${q.id}"]`).click(); await p.waitForFunction(() => !window.__state().busy, null, { timeout: 120000 }); await p.waitForTimeout(50);
      const s = await state(p), d = await fresh(p), same = canon(s.look) === canon(q.look);
      got.push({ id: q.id, ok: same && d === 0 && !s.err, png: await stageShot(p), label: `${q.id} · ${same ? 'đúng Look' : 'KHÁC Look'} · ${d === 0 ? 'khớp dựng mới' : `lệch ${d} px`}`, diff: d, same, err: s.err?.why });
    }
    await collage(path.join(dir, 'tk-presets.png'), `${P.length} mẫu có sẵn: bấm từng mẫu, nhân vật thành đúng Look trong danh mục`, got);
    lane('4 tk-presets', got.length === P.length && got.every(g => g.ok), { presets: got.map(g => `${g.id} ${g.ok ? 'khớp' : `${g.same ? '' : 'look '}${g.diff ?? ''} ${g.err ?? ''}`}`) });
    // lane 5: a designed Look saved (the button's download), opened in a new tab: the same Look, the same pixels
    await p.locator('#pb [data-pre="BRAM"]').click(); await p.waitForFunction(() => !window.__state().busy);
    await design(p, 'drag', 'hair.col', 30); await design(p, 'release', 'hair.col', (await ctl(p, 'hair.col')).value);
    const dl = p.waitForEvent('download'); await p.locator('[data-save]').click(); const file = await dl, saved = fs.readFileSync(await file.path(), 'utf8');
    const json = await design(p, 'json'), a = await p.evaluate(() => window.__grab());
    const p2 = await p.context().newPage(); await p2.addInitScript(seedRandom, 1); await p2.goto(`${new URL(p.url()).origin}/${QUAY}?tab=design&look=${encodeURIComponent(saved)}`);
    await p2.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
    const json2 = await design(p2, 'json'), b = await p2.evaluate(() => window.__grab()), d5 = await p.evaluate(([x, y]) => window.__diff(x, y), [a, b]);
    await p2.screenshot({ path: path.join(dir, 'tk-save.png'), fullPage: true }); await p2.close();
    lane('5 tk-save', saved === json && json2 === json && d5 === 0, { file: file.suggestedFilename(), bytes: saved.length, sameLook: json2 === json, pixelDiff: d5 });
  });
  await quayPage(dir, 'tab=design&opaque=1', DESK, async p => {
    const st6 = await p.evaluate(() => ({ inputs: [...document.querySelectorAll('#pb input')].map(i => i.disabled), pres: [...document.querySelectorAll('#pb [data-pre]')].every(b => b.disabled), lock: !!document.querySelector('#pb .why') }));
    const r = await design(p, 'release', 'body.girth', 150), s = await state(p); await shot(p, 'tk-opaque');
    lane('6 tk-opaque', st6.inputs.length > 0 && st6.inputs.every(Boolean) && st6.pres && st6.lock && r == null && !s.look.body.girth, st6);
  });
  // lane 8: Màu tóc dragged for 10 s (600 frames): no frame stalls (the gap between frames)
  await quayPage(dir, 'tab=design', DESK, async p => {
    const idle = await design(p, 'idle', 120), f = await design(p, 'drag', 'hair.col', 600), gaps = f.slice(1).map(r => r.gapMs), work = f.map(r => r.workMs);
    const ig = stats(idle.slice(1).map(r => r.gapMs)), stallAt = ig.p95 + 17;   // (a stall: a drag frame later than an idle frame's p95 interval plus one 60 Hz frame; headless frames come on its own clock)
    await shot(p, 'tk-fast', { fullPage: false });
    lane('8 tk-fast', f.every(r => r.applied) && Math.max(...gaps) < stallAt && stats(work).p95 <= 16, { frames: f.length, stallAtMs: stallAt, idleGap: ig, idleWork: stats(idle.map(r => r.workMs)), gap: stats(gaps), work: stats(work), apply: stats(f.map(r => r.applyMs)), draw: stats(f.map(r => r.drawMs)), sync: stats(f.map(r => r.syncMs)), worstGap: Math.max(...gaps) });
  });
  // lane 9: a tab switch mid-drag (Màu tóc live, Rộng vai not released): the figure keeps the last value it took
  await quayPage(dir, 'tab=design', DESK, async p => {
    const f = await design(p, 'drag', 'hair.col', 25), last = f.at(-1).ui;
    await dragSlider(p, 'body.girth', 0.8, { release: false });
    const p2 = await p.context().newPage(); await p2.goto('about:blank'); await p2.bringToFront(); await p.waitForTimeout(300);
    let hidden = await p.evaluate(() => document.hidden);
    if (!hidden) await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });   // (headless keeps a page visible behind another)
    await p.mouse.up(); await p2.close(); await p.bringToFront();
    await p.evaluate(() => { delete document.hidden; }); await p.waitForTimeout(300);
    const s = await state(p), c = await ctl(p, 'hair.col'), g = await ctl(p, 'body.girth'), d = await fresh(p); await shot(p, 'tk-tab', { fullPage: false });
    lane('9 tk-tab', c.value === last && d === 0 && !s.busy && (s.look.body.girth ?? 1) === 1 && g.value === 100, { realHidden: hidden, hairAt: c.value, lastDragged: last, girth: s.look.body.girth ?? 1, girthShown: g.value, fresh: d });
  });
  fs.writeFileSync(path.join(dir, 'design-lanes.json'), JSON.stringify({ sha: sha(), machine: os.hostname(), rows }, null, 1) + '\n');
  process.exitCode = rows.every(r => r.ok) ? 0 : 1;
}
async function perfQuayDesign() {
  const dir = out(), rounds = Number(A.rounds || 3), frames = Number(A.frames || 300), work = {}, gaps = {}, parts = {}, miss = [];
  for (let r = 0; r < rounds; r++) for (const [name, q] of [['doctor', 'tab=design'], ['bare', `tab=design&look=${BARE}`]]) await quayPage(dir, q, DESK, async p => {
    (work[`${name} idle (no change)`] ||= []).push(...(await design(p, 'idle', frames)).map(x => x.workMs));
    for (const c of (await design(p, 'controls')).filter(x => x.live)) {
      const f = await design(p, 'drag', c.id, frames), k = `${name} ${c.id}`;
      (work[k] ||= []).push(...f.map(x => x.workMs)); for (const j of ['applyMs', 'drawMs', 'syncMs']) ((parts[k] ||= {})[j] ||= []).push(...f.map(x => x[j])); (gaps[k] ||= []).push(...f.slice(1).map(x => x.gapMs)); miss.push(...f.filter(x => !x.applied).map(x => `${k} at ${x.ui}`));
    }
  });
  const report = { sha: sha(), machine: os.hostname(), rounds, frames, metric: 'a drag frame\'s work: the live fig.apply, the stage drawn, the GPU synced (design.js drag)',
    work: Object.fromEntries(Object.entries(work).map(([k, xs]) => [k, stats(xs)])), parts: Object.fromEntries(Object.entries(parts).map(([k, o]) => [k, Object.fromEntries(Object.entries(o).map(([j, xs]) => [j, stats(xs).p95]))])), gap: Object.fromEntries(Object.entries(gaps).map(([k, xs]) => [k, stats(xs)])), missed: miss.slice(0, 20), rule: 'every live control p95 <= 16 ms, every frame applied' };
  fs.writeFileSync(path.join(dir, 'perf-quay-design.json'), JSON.stringify(report, null, 1) + '\n'); console.log(JSON.stringify(report));
  process.exitCode = Object.entries(report.work).every(([k, s]) => k.includes('idle') || s.p95 <= 16) && !miss.length ? 0 : 1;
}
// Q2's review video: Kai designs one character from a preset, the drags real mouse drags, about 45 s
async function designVideo() {
  const dir = out(), raw = path.join(dir, 'video-raw'), size = { width: 1280, height: 800 };
  let video;
  await quayPage(dir, '', size, async p => {
    const hold = ms => p.waitForTimeout(ms), idle = () => p.waitForFunction(() => !window.__state().busy, null, { timeout: 120000 });
    await p.evaluate(() => window.__thumbsIdle()); await hold(1200);
    await p.locator('[data-design]').first().click(); await hold(2200);
    await p.locator('#pb [data-pre="BRAM"]').click(); await idle(); await hold(2500);
    await dragSlider(p, 'hair.col', 0.7, { steps: 60 }); await hold(1800);
    await dragSlider(p, 'body.skin', 0.35, { steps: 60 }); await hold(1800);
    await dragSlider(p, 'body.scale', 0.75, { steps: 40 }); await idle(); await hold(2200);
    await dragSlider(p, 'body.girth', 0.25, { steps: 40 }); await idle(); await hold(2200);
    const num = p.locator('[data-num="body.headScale"]'); await num.scrollIntoViewIfNeeded(); await num.click(); await hold(400);
    await num.fill(''); for (const ch of '250') { await num.type(ch); await hold(250); } await num.press('Enter'); await idle(); await hold(3000);
    await p.locator('#pb [data-pre="BOSS"]').click(); await idle(); await hold(1600);
    await p.locator('#pb [data-pre="start"]').click(); await idle(); await hold(1500);
    await dragSlider(p, 'hair.col', 0.4, { steps: 50 }); await hold(1500);
    const dl = p.waitForEvent('download'); await p.locator('[data-save]').click(); await dl; await hold(1800);
    await p.locator('[data-design]').last().click(); await hold(1500);
    video = p.video();
  }, { video: raw });
  const webm = await video.path(), mp4 = path.join(dir, 'Q2-review.mp4');
  const r = run('ffmpeg', ['-y', '-loglevel', 'error', '-i', webm, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-movflags', '+faststart', mp4]);
  if (r.status !== 0) { console.error(`ffmpeg failed (${r.status}) on ${webm}`); process.exitCode = 1; return; }
  console.log(`design-video: ${mp4}`);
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
  console.log(`pid ${process.pid}\nbench ${base}?view=bench&report=/__bench/golden.json (run golden --out ${dir} first)\nswap  ${base}?view=swap\nquay  http://127.0.0.1:${server.address().port}/${QUAY}\nlookbench ready`);
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => server.close(() => process.exit(0)));
}

const RUN = { serve, doctor, golden, hairswap, 'hair-swap': hairSwap110, 'perf-build': perfBuild, lanes, 'figure-lanes': figureLanes, 'perf-swap': perfSwap, 'perf-rebuild': perfRebuild, 'order-cases': orderCases, 'perf-outfit': perfOutfit, 'perf-rebuild-outfit': perfRebuildOutfit, 'drape-lanes': drapeLanes, 'drape-video': drapeVideo, 'perf-idle': perfIdle, 'perf-slider': perfSlider, 'quay-lanes': quayLanes, 'perf-quay-closet': perfQuayCloset, 'quay-video': quayVideo, 'design-lanes': designLanes, 'perf-quay-design': perfQuayDesign, 'design-video': designVideo, ...puppetRuns({ withPage, out, A, sha, ROOT, stats, run }) };
if (RUN[cmd]) await RUN[cmd]();
else { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split(/\n(?!\/\/)/)[0].replace(/^\/\/ ?/gm, '')); process.exitCode = cmd ? 2 : 0; }
