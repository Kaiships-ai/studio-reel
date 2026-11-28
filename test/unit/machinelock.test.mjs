// tools/run/machinelock.mjs (C1 fault F4: two heavy runs on one Pro): an empty or half-written lock is a crashed writer's and is
// taken over, never read as free without taking it; a holder stopped by a signal gives the machine back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOCK = join(dirname(fileURLToPath(import.meta.url)), '../../tools/run/machinelock.mjs');
const box = mkdtempSync(join(tmpdir(), 'machinelock-')), file = join(box, 'machine.lock');
test.after(() => rmSync(box, { recursive: true, force: true }));
const take = (code = 'console.log(JSON.stringify(takeLock("t")))') => spawnSync(process.execPath, ['--input-type=module', '-e', `import { takeLock } from ${JSON.stringify(LOCK)}; ${code}`], { env: { ...process.env, STUDIO_MACHINE_LOCK: file }, encoding: 'utf8' });

test('control: an empty lock file (a writer that crashed before writing) is taken over and holds the new pid', () => {
  writeFileSync(file, '');
  const r = take('const l = takeLock("t"); console.log(JSON.stringify(l), readFileSync(process.env.STUDIO_MACHINE_LOCK, "utf8").split("\\n")[0] === String(process.pid)); import { readFileSync } from "node:fs";');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), '{"held":null} true');
});

test('a live holder refuses a second taker', () => {
  writeFileSync(file, `${process.pid}\nanother run\n`);
  try { assert.equal(take().stdout.trim(), JSON.stringify({ held: process.pid, what: 'another run' })); }
  finally { rmSync(file, { force: true }); }
});

test('control: a holder stopped by SIGTERM removes its lock', async () => {
  rmSync(file, { force: true });
  const c = spawn(process.execPath, ['--input-type=module', '-e', `import { takeLock } from ${JSON.stringify(LOCK)}; takeLock("held"); console.log("held"); setInterval(() => {}, 1000);`], { env: { ...process.env, STUDIO_MACHINE_LOCK: file }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => c.stdout.once('data', r));
  assert.equal(readFileSync(file, 'utf8').split('\n')[0], String(c.pid));
  const gone = new Promise(r => c.once('exit', (code, sig) => r(sig)));
  c.kill('SIGTERM');
  assert.equal(await gone, 'SIGTERM', 'it still dies by the signal');
  assert.equal(existsSync(file), false);
});

test('control: two takers of one stale lock at the same moment: exactly one holds', async () => {
  const dead = spawnSync(process.execPath, ['-e', '']).pid;
  writeFileSync(file, `${dead}\ncrashed run\n`);
  const one = () => new Promise(r => { const c = spawn(process.execPath, ['--input-type=module', '-e', `import { takeLock } from ${JSON.stringify(LOCK)}; console.log(JSON.stringify(takeLock("t"))); setTimeout(() => {}, 1500);`],
    { env: { ...process.env, STUDIO_MACHINE_LOCK: file, STUDIO_MACHINE_LOCK_PAUSE_MS: '400' }, stdio: ['ignore', 'pipe', 'inherit'] }); let out = ''; c.stdout.on('data', d => { out += d; }); c.once('exit', () => r({ pid: c.pid, got: JSON.parse(out) })); });
  const first = one(); await new Promise(r => setTimeout(r, 200));   // the second reads the stale lock while the first waits, then takes over after it
  const rs = await Promise.all([first, one()]);
  assert.equal(rs.filter(x => x.got.held === null).length, 1, JSON.stringify(rs));
  const winner = rs.find(x => x.got.held === null), loser = rs.find(x => x.got.held !== null);
  assert.equal(loser.got.held, winner.pid);
  rmSync(file, { force: true });
});
