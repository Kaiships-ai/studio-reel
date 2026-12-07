// studio/package.json is its own install (workspaces over the vendored packages), never the root one: buyers' `npm ci` must not download it.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const studio = join(dirname(fileURLToPath(import.meta.url)), '..');

/** `dev`: also the build tools (vite, react, tailwind); the server alone needs only the runtime deps. */
export function ensureDeps({ dev = false } = {}) {
  const have = dev ? 'node_modules/vite/package.json' : 'node_modules/@hyperframes/studio-server/package.json';
  if (existsSync(join(studio, have))) return;
  const r = spawnSync('npm', ['ci', ...(dev ? [] : ['--omit=dev']), '--no-audit', '--no-fund', '--loglevel=error'], { cwd: studio, stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
