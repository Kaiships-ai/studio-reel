// Where a Quầy stage frame's time goes, on the GPU (the Mac Pro): every pass of engine/look.js render(), the scene draws, the
// sun's shadow map, the pose and the face, on frames taken in turn: plain (the CPU's submit time; the GPU's tail is the frame's
// own sync), alone (each part between two 1 px reads: its CPU and GPU time, serialized), gpu (each part's GPU time, a timer
// query), toCanvas0 (the last pass into a target, not the canvas) and one part left out (noShadow, noAO, ...).
//   node styles/stick-man/tools/run/stageprobe.mjs --out <dir> [--frames 60]   -> stageprobe-<sha>.json
// Runs idle (the stage drawn, nothing changed) and a Puppet walk, in the start's doctor's coat and in the office outfit.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serveFiles, launchGpu, seedRandom } from '../render/pageserver.mjs';

const A = {}; const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) A[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] == null ? true : argv[++i];
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const dir = path.resolve(A.out || '.'), frames = Number(A.frames || 60);
fs.mkdirSync(dir, { recursive: true });
const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();

// (in the page) wraps the stage's passes, scene draws and shadow map, then draws 2n frames, every other one with each part alone
async function probe([mode, n]) {
  const PP = '/node_modules/three/examples/jsm/postprocessing/';
  const mods = await Promise.all(['RenderPass', 'ShaderPass', 'UnrealBloomPass', 'OutputPass', 'SavePass', 'GTAOPass'].map(n => import(`${PP}${n}.js`).then(m => [n, m[n]])));
  const { st } = window.__stage(), stg = st.stage, R = stg.renderer, gl = R.getContext();
  const named = new Map(Object.entries(stg.passes).filter(([, p]) => p).map(([k, p]) => [p, k]));
  let rec = null, depth = 0, nScene = 0, nth = {}; const TQ = gl.getExtension('EXT_disjoint_timer_query_webgl2'), gpuMs = [];
  const SCENE = ['prepass', 'glow', 'mask'], px = new Uint8Array(4);
  // (a 1 px read of the canvas waits for every command before it; gl.finish does not in Chrome)
  const sync = () => { const rt = R.getRenderTarget(); R.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); R.setRenderTarget(rt); };
  const wrap = (obj, key, label) => { const f = obj[key]; obj[key] = function (...a) {
    if (!rec) return f.apply(this, a);
    const top = depth === 0, l = label(this, top);
    if (l && rec.skip.has(l)) return;
    const q = top && l && rec.gpu ? gl.createQuery() : null; if (q) { gl.beginQuery(TQ.TIME_ELAPSED_EXT, q); rec.q.push([l, q]); }
    depth++; if (top && rec.split) sync(); const t0 = performance.now();
    try { return f.apply(this, a); } finally { if (q) gl.endQuery(TQ.TIME_ELAPSED_EXT); if (top && rec.split) sync(); const ms = performance.now() - t0; depth--;
      if (l) rec.seg.push([l, ms, R.info.render.calls, R.info.render.triangles]); } }; };
  for (const [n, C] of mods) wrap(C.prototype, 'render', (p, top) => top && (named.get(p) || `${n}#${nth[n] = (nth[n] || 0) + 1}`));
  if (stg.passes.shafts) wrap(Object.getPrototypeOf(stg.passes.shafts), 'render', (p, top) => top && 'shafts');
  wrap(R, 'render', (_, top) => top && (SCENE[nScene++] || 'scene?'));
  wrap(R.shadowMap, 'render', () => 'shadowMap');
  const fin = gl.finish.bind(gl); gl.finish = () => { if (rec && rec.finishAt == null) rec.finishAt = performance.now(); return fin(); };
  const render0 = stg.render;
  stg.render = o => { nScene = 0; nth = {}; if (rec) rec.r0 = performance.now(); return render0(o); };
  const S = () => window.__stage().S;
  const meshes = () => { let fig = 0, all = 0, figTris = 0; const root = S().root;
    stg.scene.traverseVisible(o => { if (!o.isMesh) return; all++; let p = o; while (p && p !== root) p = p.parent; if (p) { fig++; figTris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } });
    const top = []; stg.scene.traverseVisible(o => { if (!o.isMesh) return; const t = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; const path = []; for (let p = o; p && p !== stg.scene; p = p.parent) path.push(p.name || p.type); top.push([Math.round(t), path.slice(0, 4).join('<'), o.material?.type, o.castShadow ? 'cast' : '']); });
    top.sort((a, b) => b[0] - a[0]);
    const timer = !!gl.getExtension('EXT_disjoint_timer_query_webgl2');
    return { top: top.slice(0, 12), timer, all, figure: fig, figureTris: Math.round(figTris), programs: R.info.programs.length, textures: R.info.memory.textures, geometries: R.info.memory.geometries }; };
  // one frame: fn() under the record, the GPU synced at its end; a variant times each part alone (split) or leaves some out
  // gpu: each part's GPU time (a timer query); toCanvas0: the last pass drawn into a target instead of the canvas
  const VARIANTS = { plain: [], alone: [], gpu: [], toCanvas0: [], noShadow: ['shadowMap'], noAO: ['ao'], noHot: ['hot'], noGlow: ['glow', 'ShaderPass#1', 'UnrealBloomPass#1'], noMask: ['mask'], noPrepass: ['prepass'] };
  if (!TQ) delete VARIANTS.gpu;
  const grade = stg.passes.grade;
  const frame = async (fn, v) => { await new Promise(ok => requestAnimationFrame(ok));
    rec = { v, seg: [], q: [], gpu: v === 'gpu', split: v === 'alone', skip: new Set(VARIANTS[v]) }; const toScreen = grade.renderToScreen; if (v === 'toCanvas0') grade.renderToScreen = false;
    const t0 = performance.now(); fn(); st.sync(); const t1 = performance.now(); grade.renderToScreen = toScreen; rec.finishAt ??= t1;
    const r = { v, seg: rec.seg, total: t1 - t0, cost: { ...st.cost, renderCpuMs: rec.finishAt - rec.r0, renderWaitMs: t1 - rec.finishAt } }; if (rec.q.length) gpuMs.push(rec.q); rec = null; return r; };
  const out = { meshes: meshes(), frames: [] }, V = Object.keys(VARIANTS);
  for (let i = 0; i < V.length * n; i++) out.frames.push(await frame(mode === 'idle' ? () => st.show(S()) : () => window.__puppet.step(), V[i % V.length]));
  for (let i = 0; i < 10; i++) await new Promise(ok => requestAnimationFrame(ok));
  const G = {}; let lost = 0;
  for (const qs of gpuMs) { const by = {}; for (const [l, q] of qs) { if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) || gl.getParameter(TQ.GPU_DISJOINT_EXT)) { lost++; continue; } by[l] = (by[l] || 0) + gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); } for (const [l, ms] of Object.entries(by)) (G[l] ||= []).push(ms); }
  out.gpuMs = G; out.gpuLost = lost;
  return out;
}

async function main() {
  const server = await serveFiles(ROOT), browser = await launchGpu(), report = { sha, root: ROOT, machine: os.hostname(), frames, runs: {} };
  const stat = xs => { const a = [...xs].sort((x, y) => x - y), q = p => Math.round(a[Math.min(a.length - 1, Math.floor(p * a.length))] * 100) / 100; return { n: a.length, median: q(0.5), p95: q(0.95) }; };
  try {
    for (const outfit of ['doctor', 'office']) for (const mode of ['idle', 'puppet']) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 }), p = await ctx.newPage();
      await p.addInitScript(seedRandom, 1); p.on('pageerror', e => console.error('pageerror', e.message));
      await p.goto(`http://127.0.0.1:${server.address().port}/styles/stick-man/quay/index.html?${mode === 'puppet' ? 'tab=puppet&clip=mixamo:walking' : ''}`);
      await p.waitForFunction(() => window.__ready === true || window.__ready === 'error', null, { timeout: 180000 });
      const waitClip = () => p.waitForFunction(() => { const s = window.__puppet.state(); return !s.busy && (s.clip || s.err); }, null, { timeout: 60000 });
      if (mode === 'puppet') await waitClip();
      if (outfit !== 'doctor') { await p.evaluate(o => window.__pick(`outfit:${o}`), outfit); if (mode === 'puppet') await waitClip(); }
      await p.waitForTimeout(800);
      const rows = await p.evaluate(probe, [mode, frames]).catch(e => ({ error: e.message }));
      await ctx.close();
      if (rows.error) { report.runs[`${outfit} ${mode}`] = rows; continue; }
      const sum = {};
      for (const v of [...new Set(rows.frames.map(f => f.v))]) {
        const F = rows.frames.filter(f => f.v === v), segs = {};
        for (const f of F) { const by = {}; for (const [l, ms] of f.seg) by[l] = (by[l] || 0) + ms; for (const [l, ms] of Object.entries(by)) (segs[l] ||= []).push(ms); }
        sum[v] = { total: stat(F.map(f => f.total)), cost: Object.fromEntries(Object.keys(F[0].cost).map(k => [k, stat(F.map(f => f.cost[k]))])),
          segments: Object.fromEntries(Object.entries(segs).map(([l, xs]) => [l, stat(xs)])), perFrame: Object.fromEntries([...new Set(F[0].seg.map(x => x[0]))].map(l => [l, F[0].seg.filter(x => x[0] === l).length])), draws: Object.fromEntries(F[0].seg.map(([l, , c, t]) => [l, { calls: c, tris: t }])) };
      }
      const gpu = Object.fromEntries(Object.entries(rows.gpuMs).map(([l, xs]) => [l, stat(xs)]));
      report.runs[`${outfit} ${mode}`] = { meshes: rows.meshes, gpuMs: gpu, gpuSum: Math.round(Object.values(gpu).reduce((a, x) => a + x.median, 0) * 100) / 100, gpuLost: rows.gpuLost, ...sum };
      console.log(outfit, mode, Object.entries(sum).map(([v, x]) => `${v} ${x.total.median}/${x.total.p95}`).join(' · '));
    }
  } finally { await browser.close(); server.close(); }
  const file = path.join(dir, `stageprobe-${sha}.json`); fs.writeFileSync(file, JSON.stringify(report, null, 1) + '\n'); console.log(file);
}

await main();
