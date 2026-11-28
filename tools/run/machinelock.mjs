// One heavy run per machine at a time (journeys.mjs, every tools/run/pro.mjs job): a pid file in the OS temp folder.
import { linkSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const lockFile = () => process.env.STUDIO_MACHINE_LOCK || join(tmpdir(), 'studio-reel-journeys.lock');
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const holder = f => { try { const [pid, ...what] = readFileSync(f, 'utf8').split('\n'); return { pid: +pid, what: what.join(' ').trim() }; } catch { return null; } };

/** Takes the machine for this process until it exits or is stopped by a signal, or returns { held: pid, what } of the live
 *  run that has it. The file appears whole (written aside, then hard-linked into place), so an empty or half-written lock
 *  is a crashed writer's and is taken over. */
export function takeLock(what) {
  const f = lockFile(), aside = `${f}.${process.pid}`;
  writeFileSync(aside, `${process.pid}\n${what}\n`);
  try {
    for (let i = 0; i < 2; i++) {
      try { linkSync(aside, f); return hold(f); }
      catch (e) { if (e.code !== 'EEXIST') throw e; }
      const h = holder(f);
      if (h && h.pid > 0 && h.pid !== process.pid && alive(h.pid)) return { held: h.pid, what: h.what };
      rmSync(f, { force: true });
    }
    return { held: holder(f)?.pid || -1, what: 'another run took the lock at the same moment' };
  } finally { rmSync(aside, { force: true }); }
}

function hold(f) {
  const release = () => { if (holder(f)?.pid === process.pid) rmSync(f, { force: true }); };
  process.on('exit', release);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(sig, () => { release(); process.kill(process.pid, sig); });
  return { held: null };
}
