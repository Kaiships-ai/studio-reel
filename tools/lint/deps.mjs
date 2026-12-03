import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = f => JSON.parse(readFileSync(f, 'utf8'));

export function ensureDeps() {
  const stale = Object.entries(read(join(here, 'package.json')).devDependencies).some(([name, v]) => {
    const p = join(here, 'node_modules', name, 'package.json');
    return !existsSync(p) || read(p).version !== v;
  });
  if (!stale) return;
  const r = spawnSync('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: here, stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
