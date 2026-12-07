// studio-make: the "Make the video" button and its 720p render on the Mac Pro.
//   node .claude/skills/verify/features/studio-make/run.mjs [--port N] [--out <dir>] [--record-current]   smoke: no render is started
//   node .../studio-make/run.mjs --real                                                                    POST /api/make and wait (uses the Mac Pro, 720p only; run it in the background)
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import { args, server, launch, tmpProfile, ready, pausePlay, unlockMake, evidenceDir, judge, report, ROOT, FILM } from '../../studio-lib.mjs';
const A = args(), here = path.dirname(fileURLToPath(import.meta.url)), budgetFile = path.join(here, 'budget.json');
const out = evidenceDir('studio-make', A.out), srv = await server(A.port), real = A.has('--real'); let rc = 1;
// the newest finished studiomake job (state.json) in this checkout or a sibling worktree
function lastJob() {
  const roots = [ROOT, ...fs.readdirSync(path.dirname(ROOT)).map(d => path.join(path.dirname(ROOT), d))], jobs = [];
  for (const r of roots) { const d = path.join(r, 'films/_make'); if (!fs.existsSync(d)) continue; for (const id of fs.readdirSync(d)) { try { const s = JSON.parse(fs.readFileSync(path.join(d, id, 'state.json'), 'utf8')); if (s.state === 'done' && s.ended && s.started) jobs.push({ id, root: r, wall_s: Math.round((s.ended - s.started) / 1000), ended: s.ended, line: s.line }); } catch { } } }
  return jobs.sort((a, b) => b.ended - a.ended)[0] || null;
}
try {
  const dir = tmpProfile(), ctx = await launch(dir), p = await ready(ctx, srv.port); await pausePlay(p); await unlockMake(p);   // the Make button is locked until Check ran green
  const btn = await p.evaluate(() => { const b = document.querySelector('[data-a="make"]'); return b ? { text: b.textContent.trim(), disabled: b.disabled } : null; });
  await p.click('[data-a="make"]'); await p.waitForSelector('.modal .dlg', { timeout: 5000 }); await p.screenshot({ path: path.join(out, '1-make-dialog.png') });
  const dlg = await p.evaluate(() => ({ title: document.querySelector('.modal .dlg h3')?.textContent, go: !!document.querySelector('.modal [data-a="go"]'), close: !!document.querySelector('.modal [data-a="closedlg"]'), text: document.querySelector('.modal .dlg')?.innerText.replace(/\s+/g, ' ').slice(0, 300) }));
  let job = null, wall = null, note = '';
  if (real) {
    await p.click('.modal [data-a="go"]'); const t0 = Date.now();
    await p.waitForFunction(() => ['done', 'failed'].includes(window.__studio.job?.state), null, { timeout: 40 * 60 * 1000, polling: 2000 });
    job = await p.evaluate(() => window.__studio.job); wall = Math.round((Date.now() - t0) / 1000); note = `real render ${job.state}: ${job.mp4 || job.error}`;
    await p.screenshot({ path: path.join(out, '2-after-render.png') });
  } else { await p.click('.modal [data-a="closedlg"]'); await p.waitForTimeout(300); const closed = await p.evaluate(() => !document.querySelector('.modal .dlg')); dlg.closes = closed; await p.screenshot({ path: path.join(out, '2-dialog-closed.png') });
    job = lastJob(); wall = job?.wall_s ?? null; note = job ? `read job ${job.id} (${job.root}), wall ${job.wall_s} s` : 'no finished job found'; }
  await ctx.close(); fs.rmSync(dir, { recursive: true, force: true });
  // a real render passes only as 'done' with its mp4 on this Mac (a failed one ends fast, inside the wall budget); the smoke reads only finished jobs
  const rendered = real ? job?.state === 'done' && !!job.mp4 && fs.existsSync(job.mp4) : !!job;
  const measured = { dialog_ok: btn && dlg.title && dlg.go && dlg.close && (real || dlg.closes) ? 1 : 0, render_done: rendered ? 1 : 0, render_720p_wall_s: rendered ? wall : null, mode: real ? 'real' : 'smoke (last job)' };
  fs.writeFileSync(path.join(out, 'runs.json'), JSON.stringify({ measured, button: btn, dialog: dlg, job, note }, null, 1));
  rc = report(judge(budgetFile, measured), out, { runs: 'runs.json', stills: ['1-make-dialog.png'], note }, { budgetFile, recordCurrent: A.has('--record-current') }) ? 0 : 1; console.log(`note: ${note}`);
} finally { srv.stop(); }
process.exit(rc);
