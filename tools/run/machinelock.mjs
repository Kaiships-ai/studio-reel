// One heavy run per machine at a time (journeys.mjs): a pid file in the OS temp folder.
import { linkSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const lockFile = () => process.env.STUDIO_MACHINE_LOCK || join(tmpdir(), 'studio-reel-journeys.lock');
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const holder = f => { try { const [pid, ...what] = readFileSync(f, 'utf8').split('\n'); return { pid: +pid, what: what.join(' ').trim() }; } catch { return null; } };

/** Takes the machine for this process until it exits or is stopped by a signal, or returns { held: pid, what } of the live
 *  run that has it. The file appears whole (written aside, then hard-linked into place), so an empty or half-written lock
 *  is a crashed writer's and is taken over. A takeover renames the lock to a name only this process uses and reads that
 *  copy again: a live holder that linked in after the first read is put back, so two takers of one stale lock never both hold. */
export function takeLock(what) {
  const f = lockFile(), aside = `${f}.${process.pid}`, moved = `${f}.stale.${process.pid}`;
  const live = h => !!h && h.pid > 0 && h.pid !== process.pid && alive(h.pid);
  writeFileSync(aside, `${process.pid}\n${what}\n`);
  try {
    for (let i = 0; i < 3; i++) {
      try { linkSync(aside, f); return hold(f); }
      catch (e) { if (e.code !== 'EEXIST') throw e; }
      const h = holder(f);
      if (live(h)) return { held: h.pid, what: h.what };
      const pause = +process.env.STUDIO_MACHINE_LOCK_PAUSE_MS;   // tests only: widens the read-then-take window
      if (pause > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, pause);
      try { renameSync(f, moved); } catch (e) { if (e.code === 'ENOENT') continue; throw e; }
      const g = holder(moved);
      if (live(g)) { try { linkSync(moved, f); } catch {} return { held: g.pid, what: g.what }; }
      rmSync(moved, { force: true });
    }
    return { held: holder(f)?.pid || -1, what: 'another run took the lock at the same moment' };
  } finally { rmSync(aside, { force: true }); rmSync(moved, { force: true }); }
}

function hold(f) {
  const release = () => { if (holder(f)?.pid === process.pid) rmSync(f, { force: true }); };
  process.on('exit', release);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(sig, () => { release(); process.kill(process.pid, sig); });
  return { held: null };
}
