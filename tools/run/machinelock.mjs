// One heavy run per machine at a time (journeys.mjs, every tools/run/pro.mjs job): a pid file in the OS temp folder.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const lockFile = () => process.env.STUDIO_MACHINE_LOCK || join(tmpdir(), 'studio-reel-journeys.lock');
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const holder = f => { try { const [pid, ...what] = readFileSync(f, 'utf8').split('\n'); return { pid: +pid, what: what.join(' ').trim() }; } catch { return null; } };

/** Takes the machine for this process until it exits, or returns { held: pid, what } of the live run that has it. */
export function takeLock(what) {
  const f = lockFile();
  for (let i = 0; i < 2; i++) {
    try { writeFileSync(f, `${process.pid}\n${what}\n`, { flag: 'wx' }); process.on('exit', () => { if (holder(f)?.pid === process.pid) rmSync(f, { force: true }); }); return { held: null }; }
    catch (e) { if (e.code !== 'EEXIST') throw e; }
    const h = holder(f);
    if (h && h.pid !== process.pid && alive(h.pid)) return { held: h.pid, what: h.what };
    rmSync(f, { force: true });
  }
  return { held: holder(f)?.pid ?? -1, what: 'another run took the lock at the same moment' };
}
