// studio-play: press play at 0:00 and let the film run (default the whole 67 s); count film frames never drawn and the picture/audio drift;
// the frames drawn during play at the golden positions are compared with golden/ at 0 px.
//   node .claude/skills/verify/features/studio-play/run.mjs [--port N] [--out <dir>] [--secs 67] [--record-current] [--make-golden]
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { args, server, launch, cachedProfile, ready, pausePlay, trackBox, evidenceDir, judge, report, traceStart, pct, makeGolden, goldenPng, filmSecs, FPS } from '../../studio-lib.mjs';
const PLAY_GOLDEN = [300, 900, 1430, 1900];   // 4 of the 8 perf-round frames: keeps golden/ small
const A = args(), here = path.dirname(fileURLToPath(import.meta.url)), budgetFile = path.join(here, 'budget.json');
const out = evidenceDir('studio-play', A.out), srv = await server(A.port); let rc = 1;
try {
  const dir = cachedProfile(), ctx = await launch(dir), p = await ready(ctx, srv.port, { settled: true, cached: true }); await pausePlay(p); await p.waitForTimeout(3000);
  if (A.has('--make-golden')) { await makeGolden(p, 'studio-play', PLAY_GOLDEN); console.log('golden written'); await ctx.close();  srv.stop(); process.exit(0); }
  const dur = await filmSecs(p), secs = A.secs || dur, box = await trackBox(p);
  await p.mouse.click(box.x + 1, box.y); await p.waitForTimeout(500);   // back to 0
  const stop = await traceStart(ctx, p, path.join(out, 'play.trace.json'));
  await p.evaluate(w => { const P = window.__probe; P.want = w; P.mark = performance.now(); P.drift = []; performance.mark('play-start');
    window.__studio.tickHook = () => { const c = window.__studio.clock(); if (c.heard != null && c.shownF != null) P.drift.push({ t: performance.now(), heard: c.heard, shownF: c.shownF }); }; }, PLAY_GOLDEN);   // sampled in the studio's own tick, after its draw: the frame on screen against the audio clock it was chosen from
  await p.keyboard.press('Space'); await p.waitForTimeout(secs * 1000);
  const R = await p.evaluate(() => { window.__studio.tickHook = null; performance.mark('play-end'); const P = window.__probe, m0 = P.mark, draws = P.draws.filter(d => d.s > m0), fs_ = draws.map(d => d.f), f0 = fs_[0], f1 = fs_.at(-1), uniq = new Set(fs_).size;
    return { f0, f1, uniq, expected: f1 - f0 + 1, drawMs: draws.map(d => d.e - d.s), fastShare: draws.filter(d => d.fast).length / Math.max(1, draws.length), drift: P.drift, cacheComplete: window.__studio.cachedMs != null, ended: !document.querySelector('[data-a="play"] path')?.getAttribute('d')?.startsWith('M7 4h3') }; });
  await p.keyboard.press('Space').catch(() => { });
  const T = await stop(); await p.screenshot({ path: path.join(out, 'end.png') });
  // the golden frames the studio drew during play, each compared with its golden PNG
  const px = {}, detail = {}; for (const f of PLAY_GOLDEN) { const r = await p.evaluate(async ([png, f]) => { const c = window.__probe.captured[f]; return c ? { fast: c.fast, ...(await window.__diffPx(png, c.px)) } : null; }, [goldenPng('studio-play', f), f]); px[f] = r ? `${r.px} px${r.fast ? ' (fast frame)' : ''}` : 'not drawn'; if (r) px[f] = r.px, px[`f${f}_fast`] = r.fast, detail[f] = { of: r.of, maxDelta: r.maxDelta, meanDelta: r.meanDelta }; }
  await ctx.close(); 
  // drift in frames: the frame the audio clock is in (floor(heard*30)) minus the frame on screen; 0 = the picture shows the frame the audio is at
  const drift = R.drift.map(d => Math.floor(d.heard * FPS) - d.shownF), dropped = R.expected - R.uniq;
  const golden = Object.entries(px).filter(([k]) => !k.endsWith('_fast')).map(([, v]) => v), goldenFail = golden.reduce((a, v) => a + (typeof v === 'number' ? v : 1e9), 0);
  const measured = { dropped_frames: dropped, max_av_drift_frames: Math.max(0, ...drift.map(Math.abs)), golden_px_diff_total: goldenFail, cache_complete: R.cacheComplete ? 1 : 0, golden_max_delta: Math.max(0, ...Object.values(detail).map(d => d.maxDelta)), dropped_pct: +(dropped / R.expected * 100).toFixed(2), draw_p95_ms: pct(R.drawMs, 95), frames: R.expected, secs };
  fs.writeFileSync(path.join(out, 'runs.json'), JSON.stringify({ measured, golden_px: px, golden_detail: detail, cache_complete: R.cacheComplete, drift: drift.slice(-40), fastShare: R.fastShare, endedByItself: R.ended, tasksOver50: T.traceEvents?.length && undefined }, null, 1));
  rc = report(judge(budgetFile, measured), out, { runs: 'runs.json', trace: 'play.trace.json', stills: ['end.png'], golden: 'features/studio-play/golden' }, { budgetFile, recordCurrent: A.has('--record-current') }) ? 0 : 1;
} finally { srv.stop(); }
process.exit(rc);
