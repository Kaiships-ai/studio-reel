// studio-camera: click a camera chip (Cỡ cảnh) on a COPY of the film like a user, undo it, then write the copy's film.json from outside.
//   node .claude/skills/verify/features/studio-camera/run.mjs [--out <dir>] [--record-current]
// Always starts its own server (the copy lives in this checkout's films/); the real films/bulls-allout/film.json is never opened for writing.
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process';
import { args, server, launch, tmpProfile, ready, pausePlay, evidenceDir, judge, report, ROOT, FILM, stamp } from '../../studio-lib.mjs';
const A = args(), here = path.dirname(fileURLToPath(import.meta.url)), budgetFile = path.join(here, 'budget.json');
const out = evidenceDir('studio-camera', A.out), name = `verify-camera-${stamp()}`, copy = `films/${name}`, copyAbs = path.join(ROOT, copy), fj = path.join(copyAbs, 'film.json');
execFileSync('rsync', ['-a', '--exclude', 'renders', '--exclude', 'review', path.join(ROOT, FILM) + '/', copyAbs + '/']);   // a copy without renders
const orig = JSON.parse(fs.readFileSync(fj, 'utf8')), srv = await server(null, copy); let rc = 1;
const mtime = () => fs.statSync(fj, { bigint: true }).mtimeNs;
async function untilWritten(m0, t0, ms = 5000) { while (Date.now() - t0 < ms) { if (mtime() !== m0) return Date.now() - t0; await new Promise(r => setTimeout(r, 2)); } return null; }
try {
  const dir = tmpProfile(), ctx = await launch(dir), p = await ready(ctx, srv.port, { film: copy }); await pausePlay(p); await p.waitForTimeout(2500);
  const posts = []; p.on('request', r => { if (r.url().endsWith('/api/edit')) posts.push(JSON.parse(r.postData())); });
  await p.evaluate(() => { window.__clickAt = []; addEventListener('click', () => window.__clickAt.push(performance.now()), { capture: true }); });
  await p.click('[data-tab="Camera"]').catch(() => { }); await p.click('[data-a="mode-camera"]').catch(() => { });
  await p.click('[data-a="key"]'); await p.waitForTimeout(800);   // a camera key selected: its edits go to this shot
  await p.screenshot({ path: path.join(out, '1-key-selected.png') });
  const chipClick = async () => { const m0 = mtime(), t0 = Date.now(); await p.click('[data-a="size"]:not(.on)'); const wrote = await untilWritten(m0, t0); await p.waitForTimeout(400); return wrote; };
  const w1 = await chipClick(); await p.screenshot({ path: path.join(out, '2-size-chip-clicked.png') });
  const w2 = await chipClick();
  const E = await p.evaluate(() => { const S = window.__studio, P = window.__probe, c = window.__clickAt; return { edits: S.edits.map(e => ({ ms: e.ms, saveMs: e.saveMs, label: e.label })), clickToFrame: c.map(t => { const d = P.draws.find(x => x.s >= t); return d ? +(d.e - t).toFixed(1) : null; }) }; });
  // undo both clicks, then the file is back to the copy's film.json
  const m0 = mtime(); await p.click('[data-a="undo"]'); await p.waitForTimeout(500); await p.click('[data-a="undo"]'); await p.waitForTimeout(1200);
  await p.screenshot({ path: path.join(out, '3-undone.png') });
  const back = JSON.stringify(JSON.parse(fs.readFileSync(fj, 'utf8'))) === JSON.stringify(orig);
  // an external write (what an agent does): film.json gets the first chip's edit; time until the picture changes with no page reload
  const target = posts[0] ? { act: posts[0].act, why: posts[0].why, edit: posts[0].edit } : null; let pick = null, pickNote = 'no /api/edit post seen';
  if (target) {
    await p.evaluate(() => { const hash = () => { const d = window.__composite().data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0; return h; }; window.__h0 = hash(); window.__seen = null;
      const watch = () => { if (window.__seen == null && hash() !== window.__h0) window.__seen = Date.now(); else if (window.__seen == null) setTimeout(watch, 4); }; watch(); });
    const F = JSON.parse(fs.readFileSync(fj, 'utf8')), A_ = F.acts[target.act].camera; A_.edit = { ...(A_.edit || {}), [target.why]: target.edit };
    fs.writeFileSync(fj + '.tmp', JSON.stringify(F) + '\n'); const tw = Date.now(); fs.renameSync(fj + '.tmp', fj);
    const seen = await p.waitForFunction(() => window.__seen, null, { timeout: 3000, polling: 4 }).then(h => h.jsonValue()).catch(() => null);
    pick = seen ? seen - tw : null; pickNote = seen ? 'picture changed without a reload' : 'the picture did not change within 3000 ms of the external write (no live-reload)';
    await p.screenshot({ path: path.join(out, '4-after-external-write.png') });
  }
  await ctx.close(); fs.rmSync(dir, { recursive: true, force: true });
  const ms = E.edits.map(e => e.ms), measured = { edit_to_picture_ms: Math.max(...ms), film_json_written: w1 != null && w2 != null && E.edits.every(e => e.saveMs != null) ? 1 : 0, undo_restores_film_json: back ? 1 : 0, external_write_pickup_ms: pick, film_json_write_ms: w1, click_to_next_frame_ms: Math.max(...E.clickToFrame.filter(x => x != null)) };
  fs.writeFileSync(path.join(out, 'runs.json'), JSON.stringify({ measured, edits: E.edits, clickToFrame: E.clickToFrame, posts, pickNote, copy }, null, 1));
  rc = report(judge(budgetFile, measured), out, { runs: 'runs.json', stills: ['1-key-selected.png', '2-size-chip-clicked.png', '3-undone.png', '4-after-external-write.png'], note: pickNote }, { budgetFile, recordCurrent: A.has('--record-current') }) ? 0 : 1;
  if (pick == null) console.log(`note: external_write_pickup_ms n/a: ${pickNote}`);
} finally { srv.stop(); fs.rmSync(copyAbs, { recursive: true, force: true }); }
process.exit(rc);
