// Frame capture for the stick-man pages: headless Chromium (Metal ANGLE), one worker, JPEG q92 or PNG by extension.
//   node styles/stick-man/tools/render/shot.mjs --page styles/stick-man/faces.html --frames 12 --out faces.jpg   (a proof page)
// Reel page (styles/stick-man/reel.html) when --film is given:
//   --film films/<slug> --frames 0-344 --out f_%d.jpg        stills
//   --film ... --frames 0-344 --mp4 renders/p1.mp4 [--w 540 --h 960]    mp4 with the voice from the right offset
//   --film ... --frames 0-344 --dbg dbg.jsonl                          __dbg + motion per frame, no render
//   --film ... --frames 0-344 --report review/p1-stats.txt --in renders/p1.mp4
//   --film ... --frames all ...                                      every frame of the film (reel.js to reel2.js)
//   --film ... --vis faults.json                                       tag [{F, actor, pts}] in / occluded / off from the film camera (in place)
//   --film ... --serve 1                                               keep a server up and print the URL
//   --film ... --cues audio/cues.json                                  sound cues from the picture: [{t, name, strength}]
//   --mp4 ... --audio films/x/audio/mix.wav                           mux this track instead of vo/vo.wav
//   --mp4 ... --pad-audio 1                                           keep every frame when the audio ends first (silence
//                                                                     after it); without it the mp4 ends with the audio, as
//                                                                     always, and a warning says how many frames it lacks
//   --no-bible-check '<reason>'  render although bible/check.mjs blocks (prints a warning, logged in films/<slug>/bible-bypass.tsv)
//   --mp4 ... --workers 3                                             render the frames in 3 pages at once (same pixels: a page seeks to its first frame the way the studio does)
//   --fast 1 (report without the frame-difference pass), --w/--h (default 1080x1920), --query k=v (page flags); --help
//   STICK_SEED=<n> in the environment: the page's Math.random is a seeded generator, so two captures give the same pixels
//   (three's GTAOPass draws its denoise noise from Math.random; sheetbase.mjs sets it, films do not)
// Render by purpose (tools/render/tiers.mjs): --tier dbg|still|proof|review|final sets the size and the look
//   dbg (T0) data only; still (T1) 1080x1920 stills, --scenes 1 = the middle frame of each storyboard shot in --frames;
//   proof (T2) 480x854 cheap look; review (T3) 720x1280, what pixel gates read; final (T4) 1080x1920 only on Kai's own request, normally for Post: --kai-ok "<his words>"
//   A tier with pixels holds the machine's render lock (tools/render/lock.mjs; --lock-wait <s>, default 3600) and needs
//   --min-free-gb (default 5) free; a tier mp4 is reused when its inputs match (tools/render/cache.mjs; --no-cache 1 re-renders)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { start, run } from '../../../../kit/env.mjs';
import { serveFiles, launchGpu } from './pageserver.mjs';
import { microanim } from '#tools/review/microanim.mjs';
import { acting, joints, compress, holdLines, faultList, hiddenOf, faceLines, cordLines, camStats } from '#tools/gates/faults.mjs';
import { bibleGate } from '../../bible/gate.mjs';
import { resolveTier, sceneFrames } from './tiers.mjs';
import * as cache from './cache.mjs';
import { muxArgs, framesLost } from './mux.mjs';
import { acquire, freeGB } from './lock.mjs';
import { measureVersions } from '#tools/gates/lib/measures.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');                     // repo root: serves the page and node_modules/three
if (process.argv.length < 3 || process.argv.includes('--help')) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
  process.exit(process.argv.includes('--help') ? 0 : 2);
}
const A = {}; for (let i = 2; i < process.argv.length; i += 2) A[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const T = resolveTier(A);
if (T?.error) { console.error(T.error); process.exit(2); }
// a syntax error in the reel data shows in the page only as "pageerror" with no line: check the files first
if (A.film) for (const f of ['reel.js', 'reel2.js']) {
  const fp = path.join(ROOT, A.film, f); if (!fs.existsSync(fp)) continue;
  const c = run('node', ['--check', fp], { capture: true });
  if (c.status) { console.error(`${A.film}/${f} does not parse:\n${(c.stderr || '').trim()}`); process.exit(1); }
}
// a film render (stills or mp4) uses only its bible's parts: bible/check.mjs must pass first (no bible for the film: no check)
if (A.film && !A.serve && !A.cues && !A.dbg && !A.report) {
  const g = bibleGate({ film: A.film, bypass: 'no-bible-check' in A ? (A['no-bible-check'] || 'no reason given') : null, frames: A.frames || '0' });
  if (!g.ok) { console.error(g.text); process.exit(1); }
  if (g.warn) console.warn(g.warn);
}
const W = Number(A.w || T?.w || 1080), H = Number(A.h || T?.h || 1920), QUERY = [T?.query, A.query].filter(Boolean).join('&');
const REEL = !!A.film, page = A.page || (REEL ? 'styles/stick-man/reel.html' : null);
if (!page) { console.error('give --film films/<slug> or --page <proof page>'); process.exit(2); }
let frames = A.frames === 'all' ? [] : (A.frames || '0').split(',').flatMap(s => { const [a, b] = s.split('-').map(Number); return b == null ? [a] : Array.from({ length: b - a + 1 }, (_, i) => a + i); });
if (A.scenes) {
  const picks = sceneFrames(path.join(ROOT, A.film), A.frames && A.frames !== 'all' ? [Math.min(...frames), Math.max(...frames)] : null);
  if (!picks.length) { console.error(`--scenes: no storyboard shot has its middle frame in ${A.frames}`); process.exit(1); }
  console.log(`scenes: ${picks.map(s => `${s.id} ${s.f}`).join(', ')}`); frames = picks.map(s => s.f);
}
// a tier mp4: the inputs that make it (tools/render/cache.mjs); the files the page loads are added as it renders
const CACHE = T?.pixels && A.mp4 && !A['no-cache'] && REEL;
const inputs = CACHE && { tier: T.tier, w: W, h: H, query: QUERY, frames: A.frames || '0', film: A.film, kit: cache.kitStamp(ROOT),
  bible: cache.bibleStamp(ROOT, path.join(ROOT, A.film)), words: cache.fileHash(path.join(ROOT, A.film, 'vo', 'words.json')),
  audio: cache.fileHash(A.audio ? path.resolve(A.audio) : path.join(ROOT, A.film, 'vo', 'vo.wav')), ...(A['pad-audio'] === '1' ? { pad: 1 } : {}) };
if (CACHE) {
  const c = cache.check(ROOT, path.resolve(A.mp4), inputs);
  if (c.hit) { console.log(`${A.mp4}  cache hit: ${c.why}`); process.exit(0); }
  console.log(`cache miss: ${c.why}`);
}
if (T?.pixels) {
  const outDir = path.dirname(path.resolve(A.mp4 || A.out || 'shot.jpg')), need = Number(A['min-free-gb'] ?? 5);
  fs.mkdirSync(outDir, { recursive: true });
  const free = freeGB(outDir);
  if (free < need) { console.error(`only ${free.toFixed(1)} GB free under ${outDir}, a ${T.tier} render needs ${need} GB (--min-free-gb)`); process.exit(1); }
  await acquire({ what: `${A.film || page} ${T.tier} ${A.mp4 || A.out || ''}`.trim(), waitMs: 1000 * Number(A['lock-wait'] ?? 3600) });
}

const step = k => console.log(`STEP ${k} ${Date.now()}`);
const server = await serveFiles(ROOT, { port: Number(A.port || 0) });
const base = `http://127.0.0.1:${server.address().port}/${page}`;
if (A.serve) { console.log(`${base}?film=${A.film}`); await new Promise(() => {}); }
const url = REEL ? `${base}?film=${A.film}&capture=1${QUERY ? '&' + QUERY : ''}` : `${base}?view=${A.view || 'a'}${QUERY ? '&' + QUERY : ''}`;
const browser = await launchGpu();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
step('browser');
const deps = new Set();
async function openPage(first) {
  const q = await ctx.newPage();
  q.on('pageerror', e => { console.error('pageerror:', e.message, '\n', e.stack || ''); process.exit(1); });
  q.on('console', m => { if (m.type() === 'error' || (m.type() === 'warning' && m.text().startsWith('[kit]'))) console.error('console', m.text()); });   // [kit] warnings: kit/look/*
  if (CACHE && first) q.on('request', r => { const u = new URL(r.url()); if (u.host === `127.0.0.1:${server.address().port}`) deps.add(decodeURIComponent(u.pathname).replace(/^\//, '')); });
  if (process.env.STICK_SEED) await q.addInitScript(seed => {
    let s = seed >>> 0;
    Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }, Number(process.env.STICK_SEED));
  await q.goto(url); await q.waitForFunction(() => window.__ready === true, null, { timeout: 180000 });
  return q;
}
const early = A.mp4 && REEL ? Math.max(1, Math.min(Number(A.workers || 1), frames.length || 1)) : 1;
const extra = Array.from({ length: early - 1 }, () => openPage(false));
const p = await openPage(true), extraPages = await Promise.all(extra);
step('build');
if (A.frames === 'all') { const [a, b] = await p.evaluate(() => window.__F); frames = Array.from({ length: b - a + 1 }, (_, i) => a + i); }
const shot = file => p.screenshot(/\.png$/i.test(file) ? { path: file } : { path: file, type: 'jpeg', quality: 92 });
const render = f => p.evaluate(f => window.__frame(f), f);

async function speed(list) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stick-shot-'));
  for (const f of list.slice(0, 5)) await render(f);                                       // warm-up
  const pageMs = [];
  for (const f of list) pageMs.push(await render(f));
  const t0 = Date.now();
  for (const f of list) { await render(f); await shot(path.join(tmp, `${f}.jpg`)); }
  fs.rmSync(tmp, { recursive: true, force: true });
  return { page: pageMs.reduce((a, b) => a + b, 0) / list.length, jpeg: (Date.now() - t0) / list.length };
}
// __dbg plus the page's motion numbers (camera px/frame at 720 wide, foot slide px/frame under the same camera)
// (__motion(f) poses f - 1 then f, so it runs first: after __dbg(f) it would step the physics back a frame, and a costume's
// cloth (kit/cast/hoodie.js) restarts from rest on a frame that does not follow the last one, so every row read a fresh cloth)
const dbgAll = () => p.evaluate(fr => fr.map(f => { const motion = window.__motion(f), d = JSON.parse(window.__dbg(f)); return { ...d, motion }; }), frames);

if (A.speed && !REEL) {
  const n = Number(A.speed), r = await speed(Array.from({ length: n }, (_, i) => i));
  const txt = `view ${A.view || 'a'}, ${W}x${H}, ${n} frames, 1 worker: page-side render ${r.page.toFixed(1)} ms/frame (mean), render + JPEG q92 capture ${r.jpeg.toFixed(1)} ms/frame\n`;
  if (A.stats) fs.appendFileSync(A.stats, txt);
  process.stdout.write(txt);
} else if (A.probe) {                                           // --probe 1: print the page's measurements, no file
  await render(frames[0]);
  console.log(await p.evaluate(f => window.__probe ? JSON.stringify(window.__probe()) : window.__dbg(f), frames[0]));
} else if (A.cues) {
  const c = await p.evaluate(() => window.__cues());
  fs.mkdirSync(path.dirname(path.resolve(A.cues)), { recursive: true });
  fs.writeFileSync(A.cues, '[\n' + c.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
  console.log(`${A.cues}  ${c.length} cues`);
} else if (A.vis) {
  const items = JSON.parse(fs.readFileSync(A.vis, 'utf8'));
  const tags = await p.evaluate(g => g.map(x => window.__vis(x.F, [{ actor: x.actor, pts: x.pts }])[0]), items);
  fs.writeFileSync(A.vis, JSON.stringify(tags)); console.log(`${A.vis}  ${tags.length} faults tagged`);
} else if (A.dbg) {
  // each row carries the version of the code that measured it (lib/measures.mjs): a gate on the contract reads a row
  // from older measuring code as unmeasured
  const mv = measureVersions(), rows = (await dbgAll()).map(r => ({ ...r, mv }));
  fs.mkdirSync(path.dirname(A.dbg), { recursive: true });
  fs.writeFileSync(A.dbg, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  console.log(`${A.dbg}  ${rows.length} frames`);
} else if (A.mp4) {
  const fps = 30, f0 = frames[0], n = frames.length, wav = A.audio ? path.resolve(A.audio) : path.join(ROOT, A.film, 'vo', 'vo.wav');
  fs.mkdirSync(path.dirname(path.resolve(A.mp4)), { recursive: true });
  // a tier mp4 renders to a temp file and its sidecar is written last, so a killed render is never a cache hit
  const OUT = T?.pixels ? cache.begin(path.resolve(A.mp4)) : path.resolve(A.mp4);
  if (!T?.pixels) fs.rmSync(path.resolve(A.mp4) + '.json', { force: true });
  const pad = A['pad-audio'] === '1';
  if (!pad) {
    const pr = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav], { capture: true }), sec = Number(pr.stdout);
    const lost = pr.status === 0 && pr.stdout.trim() && sec > 0 ? framesLost(sec, { fps, f0, n }) : 0;
    if (lost) console.warn(`[shot] the audio ends at ${sec.toFixed(2)} s, before the last frame: the mp4 lacks its last ${lost} frame(s); --pad-audio 1 keeps them`);
  }
  const ff = start('ffmpeg', muxArgs({ fps, f0, n, wav, out: OUT, pad }), { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => ff.on('close', c => (c ? rej(new Error('ffmpeg ' + c)) : res())));
  const t0 = Date.now(); let ms = 0, rendered = 0;
  const N = Math.max(1, Math.min(Number(A.workers || 1), frames.length)), per = Math.ceil(frames.length / N);
  const jobs = Array.from({ length: N }, (_, i) => frames.slice(i * per, (i + 1) * per)).filter(c => c.length);
  const bufs = jobs.map(() => []), fin = jobs.map(() => false);
  let wc = 0, busy = false;
  const drain = async () => {
    if (busy) return; busy = true;
    try {
      while (wc < jobs.length) {
        const q = bufs[wc];
        while (q.length) if (!ff.stdin.write(q.shift())) await new Promise(r => ff.stdin.once('drain', r));
        if (!fin[wc]) break;
        wc++;
      }
    } finally { busy = false; }
  };
  const pages = [p, ...extraPages, ...await Promise.all(jobs.slice(1 + extraPages.length).map(() => openPage(false)))];
  const pageMs = jobs.map(() => 0), shotMs = jobs.map(() => 0), seekMs = jobs.map(() => 0);
  await Promise.all(jobs.map(async (list, i) => {
    const pg = pages[i];
    for (const f of list) {
      const t1 = Date.now(), r = await pg.evaluate(f => window.__frame(f), f), t2 = Date.now();
      ms += r; pageMs[i] += t2 - t1; if (f === list[0]) seekMs[i] = t2 - t1;
      bufs[i].push(await pg.screenshot({ type: 'jpeg', quality: 92 })); shotMs[i] += Date.now() - t2;
      if (++rendered % 60 === 0) process.stdout.write(`frame ${frames[0] + rendered - 1}\n`);
      await drain();
    }
    fin[i] = true; await drain();
  }));
  await drain(); step('render');
  ff.stdin.end(); await done; step('encode');
  console.log(`STATS workers ${jobs.length} frames ${jobs.map(l => l.length).join('/')} page_ms ${pageMs.join('/')} shot_ms ${shotMs.join('/')} first_frame_ms ${seekMs.join('/')}`);
  if (T?.pixels) cache.finish(ROOT, path.resolve(A.mp4), OUT, inputs || { tier: T.tier, w: W, h: H, frames: A.frames || '0', nocache: true }, deps);
  console.log(`${A.mp4}  ${n} frames ${W}x${H}  page ${(ms / n).toFixed(1)} ms/frame, with JPEG ${((Date.now() - t0) / n).toFixed(1)} ms/frame`);
} else if (A.report) {
  const L = [], pct = (a, b) => (100 * a / b).toFixed(1) + ' %';
  // (a) clear / small / still frames, measured on the mp4 exactly as specified (skipped without --in)
  if (A.in) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stick-diff-')), dtxt = path.join(tmp, 'd.txt');
  run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', path.resolve(A.in), '-vf',
    `crop=iw:ih*0.6:0:0,scale=270:288,tblend=all_mode=difference,signalstats,metadata=print:file=${dtxt.replace(/\\/g, '/').replace(/:/g, '\\:')}`, '-f', 'null', '-']);
  const yavg = fs.readFileSync(dtxt, 'utf8').split('\n').filter(l => l.includes('YAVG=')).map(l => Number(l.split('=')[1]));
  fs.rmSync(tmp, { recursive: true, force: true });
  const still = yavg.filter(y => y < 0.2).length, small = yavg.filter(y => y >= 0.2 && y < 1.0).length, clear = yavg.length - still - small;
  L.push(`(a) frame-to-frame difference on ${path.basename(A.in)} (${yavg.length} diffs, top 60 %, 270x288, YAVG):`,
    `    clear (>= 1.0) ${clear}  ${pct(clear, yavg.length)}   small (0.2-1.0) ${small}  ${pct(small, yavg.length)}   still (< 0.2) ${still}  ${pct(still, yavg.length)}`,
    `    YAVG median ${[...yavg].sort((a, b) => a - b)[yavg.length >> 1].toFixed(2)}, min ${Math.min(...yavg).toFixed(2)}`);
  const weak = yavg.map((y, i) => [i + 1 + frames[0], y]).filter(([, y]) => y < 1.0).map(([f]) => f);
  L.push(`    frames not clear: ${compress(weak) || 'none'}`);
  }
  // (b) from __dbg
  const rows = await dbgAll();
  // every hold and joint fault, tagged by what this render's camera sees of it (faults.mjs, engine/visible.js)
  const faults = faultList(rows), byF = new Map();
  faults.forEach((x, i) => (byF.get(x.f) || byF.set(x.f, []).get(x.f)).push(i));
  const vis = [], tags = await p.evaluate(g => g.map(([f, items]) => window.__vis(f, items)), [...byF].map(([f, ix]) => [f, ix.map(i => ({ actor: faults[i].actor, pts: faults[i].pts }))]));
  [...byF.values()].forEach((ix, k) => ix.forEach((i, j) => { vis[i] = tags[k][j]; }));
  const hidden = hiddenOf(faults, vis);
  const { best, bestAt, peak, peakAt, median, fast, cuts } = camStats(rows);
  L.push(`(b) from __dbg over frames ${frames[0]}-${frames[frames.length - 1]}:`,
    `    longest run with no camera motion: ${best} frames${best ? ' (ends ' + bestAt + ')' : ''}; ${peak == null ? 'camera speed at 720p: none (every frame is a cut)' : `camera speed at 720p: peak ${peak.toFixed(1)} px/frame (frame ${peakAt}), median ${median.toFixed(2)}`}`,
    `    (dissolve and flash-cut frames left out of the camera numbers: ${compress(cuts) || 'none'}; frames over 25 px/frame: ${compress(fast) || 'none'})`);
  for (const n of Object.keys(rows[0].actors)) {
    const starts = rows.filter((r, i) => i > 0 && r.actors[n].blink > 0 && !(rows[i - 1].actors[n].blink > 0)).map(r => r.f);
    const gaps = starts.slice(1).map((s, i) => s - starts[i]);
    let slide = 0, slideAt = null;
    rows.forEach(r => { for (const s of ['L', 'R']) { const m = r.motion.feet[n]?.[s]; if (m && m.planted && m.px > slide) { slide = m.px; slideAt = r.f; } } });
    const out = rows.filter(r => { const a = r.actors[n]; return a.inFrame && (a.head[0] < 0.08 * W || a.head[2] > 0.92 * W); }).map(r => r.f);
    const band = rows.filter(r => { const a = r.actors[n]; return a.inFrame && a.head[3] > 0.66 * H && a.head[1] < 0.78 * H; }).map(r => r.f);
    L.push(`    ${n}: blinks ${starts.length}, gaps ${gaps.length ? Math.min(...gaps) + '-' + Math.max(...gaps) : '-'} frames (${gaps.join(' ')}); in frame ${rows.filter(r => r.actors[n].inFrame).length}/${rows.length}`,
      `      largest stance-foot slide ${slide.toFixed(2)} px/frame at 720p${slideAt != null ? ' (frame ' + slideAt + ')' : ''}`,
      `      head box in caption band 66-78 %: ${compress(band) || 'never'}; head box outside x 8-92 %: ${compress(out) || 'never'}`);
    const ac = acting(rows, n), jt = joints(rows, n, hidden);
    L.push(`      acting: longest frozen run ${ac.frozen} frames${ac.frozen ? ' (ends ' + ac.frozenAt + ')' : ''}; largest arm length ratio ${ac.ratio.toFixed(3)}${ac.ratioAt != null ? ' (frame ' + ac.ratioAt + ')' : ''}; largest one-frame joint change ${jt.jump.toFixed(1)} deg${jt.jumpAt ? ' (' + jt.jumpAt + ')' : ''}`,
      `      joint change top 5: ${jt.top.map(x => `${x.d.toFixed(1)} (frame ${x.f}, ${x.k})`).join('; ') || '-'}; frames over 25 deg: ${compress(jt.over) || 'none'}`,
      ...(jt.hidden ? [`      joint change ${jt.hidden}`] : []),
      `      head cut by the top edge: ${compress(rows.filter(r => { const a = r.actors[n]; return a.inFrame && a.head[1] < 0; }).map(r => r.f)) || 'never'}`);
    // body acting: the share of this lead's in-frame frames with a body verb running (GATES.md "Acting gates")
    const lf = rows.filter(r => r.actors[n].inFrame && r.actors[n].lead), idleF = lf.filter(r => !r.actors[n].body).map(r => r.f);
    // micro-animation (tools/review/microanim.mjs; principles, the mouth range is a gate): head moves and holds, mouth range
    const mi = microanim(rows)[n];
    if (mi) L.push(`      micro: head moves ${mi.headMoves}, median ${mi.moveLenMedian ?? '-'} f; holds ${mi.holds}, median ${mi.holdMedian ?? '-'} f, longest ${mi.holdMax} f; mouth CV ${mi.mouthCV_talk == null ? '-' : mi.mouthCV_talk.toFixed(2)} over ${mi.talkFrames} talking frames`);
    // the face (faults.mjs faceFaults): pops, rise and hold of each change, how often it changes, takes, blinks, eye lead
    L.push(...faceLines(rows, n));
    // the hoodie's cords (faults.mjs cordShake): the largest back-and-forth of a cord's tip, frames over the limit
    L.push(...cordLines(rows, n));
    L.push(`      body acting: ${lf.length ? (100 * (lf.length - idleF.length) / lf.length).toFixed(1) : '-'} % of ${lf.length} lead frames in frame; frames without: ${compress(idleF) || 'none'}`);
  }
  // (g) faces: distinct expressions on screen (>= 3 frames, open-mouth twins count as their base) and how early each change
  // lands before its word (in-frame changes of a beat with a word)
  const base = e => String(e || '').replace(/_[oO]$/, ''), seenE = {}, leads = [];
  for (const r of rows) for (const [n, a] of Object.entries(r.actors)) {
    if (!a.inFrame || !a.expr) continue; seenE[base(a.expr)] = (seenE[base(a.expr)] || 0) + 1;
    if (a.exprFrom === r.f && a.exprWord != null) leads.push({ n, f: r.f, lead: a.exprWord - r.f });
  }
  const distinct = Object.entries(seenE).filter(([, c]) => c >= 3).map(([k]) => k), wl = leads.reduce((w, x) => (!w || x.lead < w.lead ? x : w), null);
  L.push(`(g) faces: ${distinct.length} distinct expressions on screen over ${(rows.length / 30).toFixed(1)} s (${distinct.join(' ')}); expression lead before its word: worst ${wl ? wl.lead + ' f (' + wl.n + ', frame ' + wl.f + ')' : '-'} over ${leads.length} changes`);
  // the largest figure in frame under 30 % of the frame height (sole to head top), longest run over --small (default all)
  const [s0, s1] = (A.small || `${frames[0]}-${frames[frames.length - 1]}`).split('-').map(Number);
  let sr = 0, sBest = 0, sAt = null; const smallF = [];
  for (const r of rows) {
    if (r.f < s0 || r.f > s1) continue;
    const seen = Object.values(r.actors).filter(a => a.inFrame && a.figH != null);
    if (!seen.length) { sr = 0; continue; }   // a prop-only cutaway has no figure to be small
    const big = Math.max(...seen.map(a => a.figH));
    if (big < 0.30) { sr++; smallF.push(r.f); if (sr > sBest) { sBest = sr; sAt = r.f; } } else sr = 0;
  }
  L.push(`    largest figure under 30 % of frame height in ${s0}-${s1}: longest run ${sBest} frames${sAt != null ? ' (ends ' + sAt + ')' : ''}; frames: ${compress(smallF) || 'none'}`);
  // (d) contact: the hand's drawn edge to the held prop's (engine/grip.js), px at this frame size (on screen only), per actor; no gapPx is unmeasured
  const k1080 = 1080 / W, gaps = {};
  for (const r of rows) for (const h of r.held || []) {
    if (!h.onScreen || r.motion.cut) continue;
    const g = (gaps[h.actor] ||= { max: 0, at: null, props: new Set(), n: 0, un: 0 }); g.n++; g.props.add(h.prop);
    if (h.gapPx == null) { g.un++; continue; }
    if (h.gapPx * k1080 > g.max) { g.max = h.gapPx * k1080; g.at = `${r.f} ${h.prop}`; }
  }
  L.push(`(d) hand to held prop (drawn edges), max gap px at 1080p (target <= 2):`);
  for (const [n, g] of Object.entries(gaps)) L.push(`    ${n}: ${g.max.toFixed(2)} px${g.at ? ' (frame ' + g.at + ')' : ''} over ${g.n} held frames${g.un ? `, ${g.un} UNMEASURED (no gapPx)` : ''}, props ${[...g.props].join(', ')}`);
  if (!Object.keys(gaps).length) L.push('    no held props on screen');
  L.push(...holdLines(rows, hidden));
  // (e) bodies inside set geometry (and torso in torso)
  const hits = rows.filter(r => r.collide?.length);
  const kinds = {}; for (const r of hits) for (const c of r.collide) (kinds[c] ||= []).push(r.f);
  L.push(`(e) actor body inside set collision boxes (target none): ${hits.length ? hits.length + ' frames' : 'none'}`);
  for (const [c, fs] of Object.entries(kinds)) L.push(`    ${c}: ${compress(fs)}`);
  // (f) close-ups: head centre x of the shot's subject (settled frames, glide done), % of the width (target 45-55)
  const cus = {};
  for (const r of rows) {
    const m = /^cu\(([^)]*)\)/.exec(r.camera.shot || ''); if (!m || r.camera.glide != null || r.motion.cut) continue;
    const a = r.actors[m[1].split(',')[0]]; if (!a?.inFrame) continue;
    (cus[r.shotI + ' ' + r.act + ' ' + m[1]] ||= []).push([r.f, 100 * (a.head[0] + a.head[2]) / 2 / W]);
  }
  L.push(`(f) close-ups, subject head centre x (% of width, settled frames):`);
  for (const [k, xs] of Object.entries(cus)) { const v = xs.map(x => x[1]).sort((a, b) => a - b);
    L.push(`    shot ${k}, frames ${xs[0][0]}-${xs[xs.length - 1][0]}: min ${v[0].toFixed(1)}, median ${v[v.length >> 1].toFixed(1)}, max ${v[v.length - 1].toFixed(1)}`); }
  if (A.fast) { fs.mkdirSync(path.dirname(A.report), { recursive: true }); fs.writeFileSync(A.report, L.join('\n') + '\n'); console.log(L.join('\n')); await browser.close(); server.close(); process.exit(0); }
  // (c) speed
  const sp = await speed(frames.filter((_, i) => i % Math.max(1, Math.floor(frames.length / 60)) === 0).slice(0, 60));
  L.push(`(c) speed, ${W}x${H}, 1 worker: page-side render ${sp.page.toFixed(1)} ms/frame, render + JPEG q92 capture ${sp.jpeg.toFixed(1)} ms/frame`);
  fs.mkdirSync(path.dirname(A.report), { recursive: true });
  fs.writeFileSync(A.report, L.join('\n') + '\n'); console.log(L.join('\n'));
} else {
  const out = A.out || 'shot.jpg'; fs.mkdirSync(path.dirname(out), { recursive: true });
  for (const f of frames) {
    const ms = await render(f);
    const file = out.replace('%d', String(f)); await shot(file);
    console.log(`${file}  frame ${f}  ${ms.toFixed(1)} ms`);
  }
}
await browser.close(); server.close();
