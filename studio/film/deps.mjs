import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const STUDIO = join(dirname(fileURLToPath(import.meta.url)), '..');
const STALE_MS = 10 * 60 * 1000;

const npmCi = (studio, dev) => spawnSync('npm', ['ci', ...(dev ? [] : ['--omit=dev']), '--no-audit', '--no-fund', '--loglevel=error'], { cwd: studio, stdio: ['ignore', 'ignore', 'inherit'] }).status;
const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const lockOf = studio => join(tmpdir(), `kaiships-studio-deps-${createHash('sha1').update(studio).digest('hex').slice(0, 10)}.lock`);
const ready = (studio, dev) => ['node_modules/hono/package.json', dev ? 'node_modules/vite/package.json' : 'node_modules/@hyperframes/studio-server/package.json'].every(f => existsSync(join(studio, f)));

export function ensureDeps({ dev = false, studio = STUDIO, install = npmCi } = {}) {
  const lock = lockOf(studio);
  for (;;) {
    if (!existsSync(lock) && ready(studio, dev)) return;
    try { mkdirSync(lock); } catch {
      try { if (Date.now() - statSync(lock).mtimeMs > STALE_MS) rmSync(lock, { recursive: true, force: true }); } catch {}
      pause(200); continue;
    }
    try {
      if (ready(studio, dev)) return;
      const status = install(studio, dev);
      if (status !== 0) process.exit(status ?? 1);
    } finally { rmSync(lock, { recursive: true, force: true }); }
    return;
  }
}
