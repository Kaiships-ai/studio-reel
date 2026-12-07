// studio-lib.mjs: what every features/studio-*/run.mjs shares: its own studio server (ports 5194-5196 only, never 5180),
// real Google Chrome (headed, GPU) with the probe from the perf round, the golden-frame compare, and the one-row report.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import net from 'node:net';
import { start } from '../../../kit/env.mjs'; import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const FILM = 'films/bulls-allout';
export const GOLDEN_FRAMES = [120, 300, 520, 900, 1100, 1430, 1580, 1900];   // invariant 1 of the perf round: jump frame = straight-play frame = 0 px
export const FPS = 30;

export function args(argv = process.argv.slice(2)) {
  const opt = (n, d = null) => { const i = argv.indexOf(n); return i < 0 ? d : argv[i + 1]; }, has = f => argv.includes(f);
  return { opt, has, port: opt('--port') ? Number(opt('--port')) : null, out: opt('--out'), secs: opt('--secs') ? Number(opt('--secs')) : null };
}
export const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
export function evidenceDir(name, out) { const d = path.resolve(ROOT, out || `films/verify-evidence/${name}/${stamp()}`); fs.mkdirSync(d, { recursive: true }); return d; }

export async function playwright() {
  const p = path.join(ROOT, 'node_modules/playwright-core/index.mjs');
  if (fs.existsSync(p)) return import(pathToFileURL(p).href);
  throw new Error('playwright-core not found in this checkout\'s node_modules (npm ci)');
}
export async function seedRandomFn() { return (await import(pathToFileURL(path.join(ROOT, 'styles/stick-man/tools/render/pageserver.mjs')).href)).seedRandom; }

const busy = port => new Promise(ok => { const s = net.connect(port, '127.0.0.1'); s.on('connect', () => { s.destroy(); ok(true); }); s.on('error', () => ok(false)); });
export async function server(port, film = FILM, root = ROOT) {
  if (port) { if (!(await busy(port))) throw new Error(`nothing listens on port ${port}`); return { port, stop() { } }; }
  for (const p of [5194, 5195, 5196]) {
    if (await busy(p)) continue;
    const child = start('node', [path.join(root, 'styles/stick-man/tools/run/studio.mjs'), film, '--port', String(p), '--no-open'], { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((ok, no) => { child.stdout.on('data', d => /studio:/.test(String(d)) && ok()); child.on('exit', c => no(new Error(`studio server exited ${c}`))); setTimeout(() => no(new Error('studio server did not start in 20 s')), 20000); });
    return { port: p, stop() { child.kill('SIGTERM'); } };
  }
  throw new Error('ports 5194-5196 are all busy');
}
export const url = (port, film = FILM) => `http://127.0.0.1:${port}/styles/stick-man/studio.html?film=${film}`;

export async function launch(dir, { video } = {}) {
  const { chromium } = await playwright();
  return chromium.launchPersistentContext(dir, { channel: 'chrome', headless: false, viewport: { width: 1440, height: 900 },
    args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
    ...(video ? { recordVideo: { dir: video, size: { width: 1440, height: 900 } } } : {}) });
}
export const tmpProfile = () => fs.mkdtempSync(path.join(os.tmpdir(), 'studio-verify-'));
// the browser profile that keeps the studio's frame cache (Cache Storage, engine/framecache.js) between runs: scrub and play measure
// a studio whose frames are kept; the first run after a change to the studio's code builds them again (minutes), later runs reuse them
export const cachedProfile = () => { const d = path.join(ROOT, 'films/verify-evidence/.studio-profile'); fs.mkdirSync(d, { recursive: true }); return d; };

// in every page: rAF batches, long tasks, pointer moves, reel.frame calls (copied from measure.mjs probe, fps box dropped)
export function probe() {
  const P = window.__probe = { raf: [], lt: [], mv: [], up: [], draws: [], audio: [], captured: {} };
  const R0 = window.requestAnimationFrame.bind(window); let batch = null;
  window.requestAnimationFrame = cb => R0(ts => { const t = performance.now();
    if (!batch || batch.ts !== ts) { batch = { ts, s: t, e: t }; P.raf.push(batch); if (P.raf.length > 20000) P.raf.splice(0, 10000); }
    try { cb(ts); } finally { batch.e = performance.now(); } });
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) P.lt.push({ s: e.startTime, d: e.duration }); }).observe({ type: 'longtask', buffered: true }); } catch { }
  addEventListener('pointermove', () => P.mv.push(performance.now()), { capture: true });
  addEventListener('pointerup', () => P.up.push(performance.now()), { capture: true });
  const hook = () => { const r = window.__reel; if (!r || r.__hooked) return; r.__hooked = true; const f0 = r.frame;
    r.frame = (f, o) => { const s = performance.now(); try { return f0(f, o); } finally { P.draws.push({ f, s, e: performance.now(), fast: !!o?.fast });
      if (P.draws.length > 40000) P.draws.splice(0, 20000);
      if (P.want && P.want.includes(f) && !P.captured[f]) P.captured[f] = { fast: !!o?.fast, px: window.__composite().data }; } }; };
  setInterval(hook, 50);
  // the cached path (FC.show / FC.wish in studio.html) draws no reel.frame: it pushes a kept draw once the picture is on screen, so capture the displayed composite there
  const push0 = P.draws.push.bind(P.draws);
  P.draws.push = (...ds) => { for (const d of ds) if (d.kept && P.want && P.want.includes(d.f) && !P.captured[d.f]) P.captured[d.f] = { fast: false, cached: true, px: window.__composite().data }; return push0(...ds); };
  const st0 = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (w, off, ...r) { P.audio.push({ perf: performance.now(), ctx: this.context.currentTime, off: off || 0 }); P.actx = this.context; return st0.call(this, w, off, ...r); };
  // the picture the studio shows: the WebGL canvas plus the same-size caption canvases, composited (stills.mjs grab)
  window.__composite = () => { const gl = window.__reel.stage.renderer.domElement, cs = [...document.querySelectorAll('canvas')].filter(c => c !== gl && c.style.display !== 'none' && c.width === gl.width && c.height === gl.height);   // the visible caption canvas, not the hidden work canvases
    const c = document.createElement('canvas'); c.width = gl.width; c.height = gl.height; const x = c.getContext('2d'); x.drawImage(gl, 0, 0); for (const k of cs) x.drawImage(k, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
  // golden: decode a PNG (data url) and count the pixels that differ from the composite or from raw RGBA captured earlier
  window.__diffPx = async (png, raw) => { const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = png; });
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const g = x.getImageData(0, 0, c.width, c.height).data, a = raw ? new Uint8ClampedArray(raw) : window.__composite().data; if (a.length !== g.length) return { size: [c.width, c.height], px: -1 };
    let n = 0; for (let i = 0; i < g.length; i += 4) if (g[i] !== a[i] || g[i + 1] !== a[i + 1] || g[i + 2] !== a[i + 2] || g[i + 3] !== a[i + 3]) n++; return { size: [c.width, c.height], px: n }; };
}
export async function page(ctx) {
  const p = await ctx.newPage(); await p.addInitScript(probe); await p.addInitScript(await seedRandomFn(), 7);
  p.on('pageerror', e => console.log('PAGEERROR', e.message)); return p;
}
export const pct = (a, q) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(q / 100 * s.length))].toFixed(2); };

// open a studio tab and wait until the engine canvas is composited (OPENWAIT of measure.mjs); returns the times
export const OPENWAIT = () => new Promise(ok => { const t = () => { const c = document.querySelector('#canvases canvas'); if (c && window.__studio?.bootMs != null) requestAnimationFrame(() => requestAnimationFrame(() => ok({ first: performance.now(), boot: window.__studio.bootMs, poster: window.__poster?.ms ?? null }))); else setTimeout(t, 5); }; t(); });
export async function ready(ctx, port, { settled = false, film = FILM, cached = false } = {}) {
  const p = await page(ctx); await p.goto(url(port, film));
  await p.waitForFunction(() => window.__studio?.playingMs != null && window.__reel, null, { timeout: 120000 });
  if (settled) { await pausePlay(p); await p.waitForFunction(() => window.__studio.filledMs != null || !window.__reel.fill, null, { timeout: 400000 }); }   // the idle fill runs once the studio is paused
  return p;
}
export const isPlaying = p => p.evaluate(() => document.querySelector('[data-a="play"] path')?.getAttribute('d')?.startsWith('M7 4h3'));
export async function pausePlay(p) { if (await isPlaying(p)) await p.keyboard.press('Space'); }
export const trackBox = p => p.evaluate(() => { const r = document.querySelector('#trk').getBoundingClientRect(); return { x: r.left, w: r.width, y: r.top + 24 + 30 + 42 + 24 + 15 }; });   // the voice lane

export async function traceStart(ctx, p, file) {
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Tracing.start', { transferMode: 'ReturnAsStream', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'toplevel'] } });
  return async () => { const done = new Promise(r => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); const { stream } = await done; const chunks = [];
    for (;;) { const { data, eof, base64Encoded } = await cdp.send('IO.read', { handle: stream, size: 1 << 20 }); chunks.push(base64Encoded ? Buffer.from(data, 'base64').toString() : data); if (eof) break; }
    await cdp.send('IO.close', { handle: stream }); fs.writeFileSync(file, chunks.join('')); return JSON.parse(chunks.join('')); };
}
export function tasksOver(trace, from, to, minMs) {
  const ev = trace.traceEvents || trace, mains = new Set(ev.filter(e => e.ph === 'M' && e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map(e => `${e.pid}:${e.tid}`));
  const a = ev.find(e => e.name === from), b = ev.findLast(e => e.name === to); if (!a || !b) return { tasks: [], windowMs: null };
  const t = ev.filter(e => e.ph === 'X' && e.name === 'RunTask' && mains.has(`${e.pid}:${e.tid}`) && e.ts >= a.ts && e.ts <= b.ts);
  return { windowMs: Math.round((b.ts - a.ts) / 1000), count: t.length, tasks: t.filter(e => e.dur / 1000 > minMs).map(e => +(e.dur / 1000).toFixed(1)) };
}

export const goldenDir = name => path.join(ROOT, '.claude/skills/verify/features', name, 'golden');
export const goldenPng = (name, f) => 'data:image/png;base64,' + fs.readFileSync(path.join(goldenDir(name), `f${f}.png`)).toString('base64');
// the golden: straight play (reel.frame 1..f in order, no seeks, the idle fill done) of the studio's own engine, composited, saved as PNG
export async function makeGolden(p, name, frames) {
  fs.mkdirSync(goldenDir(name), { recursive: true }); await pausePlay(p);
  await p.evaluate(() => new Promise(r => { const w = () => document.querySelector('.mc .skel') ? setTimeout(w, 200) : r(); w(); }));
  let prev = 1;
  for (const f of frames) {
    const url = await p.evaluate(([a, b]) => { for (let g = a; g <= b; g++) window.__reel.frame(g); const im = window.__composite(), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); let h = 0; for (let i = 0; i < im.data.length; i += 97) h = (h * 31 + im.data[i]) | 0; window.__lastHash = h; return c.toDataURL('image/png'); }, [prev, f]);
    console.log('golden f' + f, await p.evaluate(() => window.__lastHash));
    prev = f + 1; fs.writeFileSync(path.join(goldenDir(name), `f${f}.png`), Buffer.from(url.split(',')[1], 'base64'));
  }
}
// jump the playhead to exactly frame f the way a user does: click the track near it, then step with the arrow keys; waits for the exact picture
export async function jumpTo(p, f, dur) {
  const box = await trackBox(p); await p.mouse.click(box.x + box.w * (f / (dur * FPS)), box.y);
  for (let i = 0; i < 400; i++) { const s = await p.evaluate(() => window.__studio.shownF); if (s === f) break; await p.keyboard.press(s < f ? 'ArrowRight' : 'ArrowLeft'); await p.waitForTimeout(25); }
  await p.waitForFunction(f => window.__studio.shownF === f && window.__studio.shownExact, f, { timeout: 60000 }); await p.waitForTimeout(150);
  return p.evaluate(() => window.__studio.shownF);
}

// metrics: [{ name, unit, measured, max?|min?|eq?, note? }]; the budget comes from budget.json next to run.mjs
export function judge(budgetFile, measured) {
  const B = JSON.parse(fs.readFileSync(budgetFile, 'utf8')), rows = Object.entries(B.budget).map(([name, b]) => {
    const m = measured[name]; if (b.info) return { name, unit: b.unit || '', budget: 'info', measured: m ?? 'n/a', pass: true };
    const ok = m != null && (b.max == null || m <= b.max) && (b.min == null || m >= b.min) && (b.eq == null || m === b.eq);
    return { name, unit: b.unit || '', budget: b.max != null ? `<= ${b.max}` : b.min != null ? `>= ${b.min}` : `= ${b.eq}`, measured: m ?? 'n/a', pass: ok }; });
  return { feature: B.feature, rows, B };
}
export function report({ feature, rows, B }, out, evidence, { budgetFile, recordCurrent } = {}) {
  const pass = rows.every(r => r.pass), fmt = r => `${r.name} ${r.measured}${r.unit}`;
  const result = { feature, pass, when: new Date().toISOString(), rows, evidence, branch: gitBranch() };
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 1) + '\n');
  console.log(`${feature} | ${rows.filter(r => r.budget !== 'info').map(r => `${r.name} ${r.budget}${r.unit}`).join('; ')} | ${rows.map(fmt).join('; ')} | ${pass ? 'pass' : 'FAIL'}`);
  for (const r of rows) console.log(`ROW ${feature} ${r.name} ${r.budget === 'info' ? 'info' : r.budget.replace(' ', '') + r.unit.trim()} ${r.measured}${r.unit.trim()} ${r.pass ? 'pass' : 'FAIL'}`);
  console.log(`evidence: ${out}`);
  if (recordCurrent) { B.current = { ...(B.current || {}), measured_on_branch: { when: result.when, branch: result.branch, ...Object.fromEntries(rows.map(r => [r.name, r.measured])) } }; fs.writeFileSync(budgetFile, JSON.stringify(B, null, 1) + '\n'); }
  return pass;
}
function gitBranch() { try { return fs.readFileSync(path.join(ROOT, '.git'), 'utf8').startsWith('gitdir') ? fs.readFileSync(path.join(fs.readFileSync(path.join(ROOT, '.git'), 'utf8').replace('gitdir:', '').trim(), 'HEAD'), 'utf8').trim().replace('ref: refs/heads/', '') : 'main'; } catch { return null; } }
// the film length in seconds, from the "0:00 / 1:07" time label
export const filmSecs = p => p.evaluate(() => { const m = /\/\s*(\d+):(\d+)/.exec(document.querySelector('#time')?.textContent || ''); return m ? +m[1] * 60 + +m[2] : 67; });
// the Make button starts disabled until Check has run green on this film.json: run Check from the top bar (the user's way) and wait for the button to unlock;
// throws, naming the cause, when Check is red, so a journey never times out on a locked button
export async function unlockMake(p, timeout = 10 * 60 * 1000) {
  if (!await p.evaluate(() => document.querySelector('[data-a="make"]')?.disabled)) return;
  await p.click('[data-a="check"]'); await p.click('[data-a="runcheck"]');
  await p.waitForFunction(() => document.querySelector('[data-a="runcheck"]') && !document.querySelector('[data-a="runcheck"]').disabled, null, { timeout });
  await p.keyboard.press('Escape');
  if (await p.evaluate(() => document.querySelector('[data-a="make"]')?.disabled)) throw new Error('Check is not green on this film, so the Make button stays locked: use a film whose Check passes');
}
