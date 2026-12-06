// studio-open: open the studio on a film. Cold = a fresh Chrome profile; warm = close the tab and open it again in the same profile.
//   node .claude/skills/verify/features/studio-open/run.mjs [--port N] [--out <dir>] [--record-current]
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { args, server, launch, tmpProfile, page, url, OPENWAIT, evidenceDir, judge, report, traceStart } from '../../studio-lib.mjs';
const A = args(), here = path.dirname(fileURLToPath(import.meta.url)), budgetFile = path.join(here, 'budget.json');
const out = evidenceDir('studio-open', A.out), srv = await server(A.port);
async function openOnce(ctx, tag, trace) {
  const p = await page(ctx), stop = trace ? await traceStart(ctx, p, path.join(out, `${tag}.trace.json`)) : null;
  await p.goto(url(srv.port)); const r = await p.evaluate(OPENWAIT);
  await p.screenshot({ path: path.join(out, `${tag}-first.png`) });
  await p.waitForFunction(() => window.__studio?.playingMs != null, null, { timeout: 120000 }); const playing = await p.evaluate(() => window.__studio.playingMs);
  const nav = await p.evaluate(() => { const rs = performance.getEntriesByType('resource'); return { requests: rs.length, bytes: rs.reduce((a, x) => a + x.transferSize, 0), revalidated: rs.filter(x => x.transferSize > 0 && x.transferSize < 400 && x.decodedBodySize > 400).length }; });
  await p.waitForTimeout(500); await p.screenshot({ path: path.join(out, `${tag}-playable.png`) });
  if (stop) await stop(); await p.close();
  return { posterMs: r.poster, liveFrameMs: Math.round(r.first), bootMs: r.boot, playableMs: playing, ...nav };
}
let rc = 1;
try {
  const dir = tmpProfile(), ctx = await launch(dir);
  const cold = await openOnce(ctx, 'cold', true), warm = await openOnce(ctx, 'warm', false), warm2 = await openOnce(ctx, 'warm2', false);
  await ctx.close(); fs.rmSync(dir, { recursive: true, force: true });
  // the first frame on screen: the poster (a picture of the first frame, shown from the browser's cache) when there is one, else the live canvas
  const first = x => x.posterMs ?? x.liveFrameMs;
  const measured = { reopen_first_frame_ms: Math.min(first(warm), first(warm2)), cold_first_frame_ms: first(cold), cold_time_to_playable_ms: cold.playableMs, reopen_time_to_playable_ms: Math.min(warm.playableMs, warm2.playableMs), reopen_live_canvas_ms: Math.min(warm.liveFrameMs, warm2.liveFrameMs) };
  fs.writeFileSync(path.join(out, 'runs.json'), JSON.stringify({ cold, warm, warm2 }, null, 1));
  const j = judge(budgetFile, measured); rc = report(j, out, { runs: 'runs.json', stills: ['cold-first.png', 'warm-first.png'], trace: 'cold.trace.json' }, { budgetFile, recordCurrent: A.has('--record-current') }) ? 0 : 1;
} finally { srv.stop(); }
process.exit(rc);
