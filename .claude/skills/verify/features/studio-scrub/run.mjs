// studio-scrub: drag the playhead back and forth over the whole film for 10 s, then jump to 8 frames and compare each with golden/ at 0 px.
//   node .claude/skills/verify/features/studio-scrub/run.mjs [--port N] [--out <dir>] [--secs 10] [--record-current] [--make-golden]
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { args, server, launch, cachedProfile, ready, pausePlay, trackBox, evidenceDir, judge, report, traceStart, tasksOver, pct, makeGolden, jumpTo, goldenPng, filmSecs, GOLDEN_FRAMES } from '../../studio-lib.mjs';
const A = args(), here = path.dirname(fileURLToPath(import.meta.url)), budgetFile = path.join(here, 'budget.json');
const out = evidenceDir('studio-scrub', A.out), srv = await server(A.port); let rc = 1;
try {
  const dir = cachedProfile(), ctx = await launch(dir), p = await ready(ctx, srv.port, { settled: true, cached: true }); await pausePlay(p); await p.waitForTimeout(3000);
  if (A.has('--make-golden')) { await makeGolden(p, 'studio-scrub', GOLDEN_FRAMES); console.log('golden written'); await ctx.close();  srv.stop(); process.exit(0); }
  const proxyReady = await p.waitForFunction(() => window.__studio.proxyMs != null, null, { timeout: 120000 }).then(() => 1, () => 0), cacheComplete = await p.evaluate(() => window.__studio.cachedMs != null), secs = A.secs || 10, box = await trackBox(p), stop = await traceStart(ctx, p, path.join(out, 'drag.trace.json'));
  await p.evaluate(() => { window.__probe.mark = performance.now(); performance.mark('drag-start'); });
  await p.mouse.move(box.x + box.w * 0.1, box.y); await p.mouse.down();
  const t0 = Date.now(); let sent = 0;
  while (Date.now() - t0 < secs * 1000) { const u = (Date.now() - t0) / 1000, ph = (u % 4) / 4, x = ph < 0.5 ? ph * 2 : 2 - ph * 2; await p.mouse.move(box.x + box.w * (0.02 + 0.96 * x), box.y); sent++; await p.waitForTimeout(8); }
  await p.mouse.move(box.x + box.w * 0.41, box.y); await p.mouse.up();
  await p.evaluate(() => performance.mark('drag-end')); await p.waitForTimeout(600);
  await p.screenshot({ path: path.join(out, 'after-release.png') });
  const D = await p.evaluate(() => { const P = window.__probe, m0 = P.mark, mv = P.mv.filter(t => t > m0), draws = P.draws.filter(d => d.s > m0), lat = [];
    for (const t of mv) { const d = draws.find(x => x.s >= t); if (d && d.e - t < 2000) lat.push(d.e - t); }
    const up = P.up.at(-1), S = window.__studio; return { moves: mv.length, draws: draws.length, drawMs: draws.map(d => d.e - d.s), lat, lastF: draws.at(-1)?.f, exactAfterRelease: S.shownExact, shownF: S.shownF, afterUp: up ? draws.filter(d => d.s >= up).map(d => ({ f: d.f, fast: d.fast })) : [] }; });
  const T = tasksOver(await stop(), 'drag-start', 'drag-end', 16);
  // jump to each golden frame like a user and compare the picture the studio shows with golden/ at 0 px
  const dur = await filmSecs(p), px = {}, detail = {}; for (const f of GOLDEN_FRAMES) { const at = await jumpTo(p, f, dur); const r = await p.evaluate(async png => window.__diffPx(png), goldenPng('studio-scrub', f)); px[f] = at === f ? r.px : `shown f${at}`; detail[f] = { of: r.of, maxDelta: r.maxDelta, meanDelta: r.meanDelta }; }
  await p.screenshot({ path: path.join(out, 'last-jump.png') }); await ctx.close(); 
  const diffTotal = Object.values(px).reduce((a, v) => a + (typeof v === 'number' ? (v < 0 ? 1e9 : v) : 1e9), 0);
  const measured = { move_to_frame_p95_ms: pct(D.lat, 95), tasks_over_16ms: T.tasks.length, release_frame_exact: D.exactAfterRelease ? 1 : 0, golden_px_diff_total: diffTotal, cache_complete: cacheComplete ? 1 : 0, proxy_ready: proxyReady, golden_max_delta: Math.max(0, ...Object.values(detail).map(d => d.maxDelta ?? 0)), move_to_frame_p50_ms: pct(D.lat, 50), longest_task_ms: Math.max(0, ...T.tasks), moves: D.moves, draw_p95_ms: pct(D.drawMs, 95) };
  fs.writeFileSync(path.join(out, 'runs.json'), JSON.stringify({ measured, golden_px: px, golden_detail: detail, cache_complete: cacheComplete, tasksOver16: T, afterRelease: D.afterUp }, null, 1));
  rc = report(judge(budgetFile, measured), out, { runs: 'runs.json', trace: 'drag.trace.json', stills: ['after-release.png', 'last-jump.png'], golden: 'features/studio-scrub/golden' }, { budgetFile, recordCurrent: A.has('--record-current') }) ? 0 : 1;
} finally { srv.stop(); }
process.exit(rc);
