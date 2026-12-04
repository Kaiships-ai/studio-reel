// test/clean-install.mjs: what a buyer does, start to finish, in a folder that came out of a zip.
//   node test/clean-install.mjs <unzipped folder>
// The folder must not be a git checkout (the bug this test exists for: an installer that only trusted git).
// Needs `pixi` on PATH, nothing else. Runs: studio install → studio doctor → studio install again (it must change nothing).
// Exit 0 only if every step passes.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] || '');
const fail = m => { console.error(`✗ ${m}`); process.exit(1); };
if (!existsSync(join(dir, 'pixi.toml'))) fail(`no pixi.toml in ${dir}: pass the unzipped folder`);
if (existsSync(join(dir, '.git'))) fail(`${dir} is a git checkout; unzip the release into a clean folder`);
const step = (label, args, { timeout = 30 * 60e3, env = {} } = {}) => {
  const t = Date.now();
  console.log(`\n=== ${label}: pixi ${args.join(' ')}`);
  const r = spawnSync('pixi', args, { cwd: dir, stdio: 'inherit', timeout, env: { ...process.env, PIXI_NO_TELEMETRY: '1', ...env } });
  const s = ((Date.now() - t) / 1000).toFixed(0);
  if (r.error) fail(`${label}: ${r.error.message}`);
  if (r.status !== 0) fail(`${label} failed after ${s} s (exit ${r.status})`);
  console.log(`✓ ${label} (${s} s)`);
  return +s;
};

step('install', ['run', 'studio', 'install']);
step('doctor', ['run', 'studio', 'doctor']);
const again = step('install again (must be a no-op)', ['run', 'studio', 'install']);
if (again > 60) fail(`the second install took ${again} s: it should skip everything`);
console.log(`\n✓ clean install passed in ${dir}`);
