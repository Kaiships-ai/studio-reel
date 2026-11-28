// tools/run/pro.mjs: a Pro job goes out by one non-interactive ssh, owns its folder, takes the machine lock, runs preflight,
// and its watch names a stopped or quiet job (C1/C2 faults F3 ffmpeg in state TN for 26 min, F4 two agents on one Pro terminal).
// ssh is replaced by a local stand-in that runs the remote command line through sh, as sshd would.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verdict } from '../../tools/run/pro.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), PRO = join(ROOT, 'tools/run/pro.mjs');
const box = mkdtempSync(join(tmpdir(), 'pro-runner-')), browsers = join(box, 'browsers');
const rev = JSON.parse(readFileSync(join(ROOT, 'node_modules/playwright-core/browsers.json'), 'utf8')).browsers.find(b => b.name === 'chromium-headless-shell').revision;
mkdirSync(join(browsers, `chromium_headless_shell-${rev}`), { recursive: true });
const fakeShell = join(box, 'shell'), fakeSsh = join(box, 'ssh');
writeFileSync(fakeShell, '#!/bin/sh\nexec /bin/sh -c "$2"\n'); chmodSync(fakeShell, 0o755);
writeFileSync(fakeSsh, '#!/bin/sh\nfor a; do last="$a"; done\nexec /bin/sh -c "$last"\n'); chmodSync(fakeSsh, 0o755);
const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const env = (over = {}) => ({ ...clean, PATH: `${dirname(process.execPath)}:${process.env.PATH}`, SHELL: fakeShell, PRO_SSH: fakeSsh, PRO_JOBS: join(box, 'jobs'), PRO_BEAT_S: '1',
  STUDIO_MACHINE_LOCK: join(box, 'machine.lock'), PLAYWRIGHT_BROWSERS_PATH: browsers, STUDIO_MAIN_CHECKOUT: join(box, 'no-main-checkout'),
  GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: '.githooks', ...over });
const script = (name, body) => { const f = join(box, `${name}.mjs`); writeFileSync(f, body); return f; };
const pro = (args, over) => spawnSync(process.execPath, [PRO, ...args], { cwd: ROOT, env: env(over), encoding: 'utf8', timeout: 20000 });
const runLog = id => { const f = join(box, 'jobs', id, 'run.log'); return existsSync(f) ? readFileSync(f, 'utf8') : ''; };
const until = async (ok, ms = 10000) => { for (const t = Date.now(); Date.now() - t < ms; await new Promise(r => setTimeout(r, 100))) if (ok()) return true; return false; };
test.after(() => rmSync(box, { recursive: true, force: true }));

test('start returns at once and the job runs detached in its own folder, ending in exit 0', async () => {
  const s = script('hello', 'console.log("hello from the pro"); await new Promise(r => setTimeout(r, 1500));');
  const t0 = Date.now(), r = pro(['start', '--id', 'hello', '--cwd', ROOT, '--host', 'pro', '--', s]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(Date.now() - t0 < 1400 || !/ exit /.test(runLog('hello')), 'start did not wait for the job');
  assert.ok(await until(() => / exit 0$/m.test(runLog('hello'))), runLog('hello'));
  assert.match(readFileSync(join(box, 'jobs/hello/out.log'), 'utf8'), /hello from the pro/);
  const w = pro(['watch', '--id', 'hello']);
  assert.equal(w.status, 0); assert.match(w.stdout, /hello done/);
});

test('control: a second job while another run holds the machine is refused (exit 4), the script never runs', () => {
  writeFileSync(join(box, 'machine.lock'), `${process.pid}\nsheetbase capture by another agent\n`);
  try {
    const s = script('second', 'require("fs").writeFileSync(process.argv[2], "ran")'), mark = join(box, 'second-ran');
    const r = pro(['job', '--id', 'second', '--', s, mark]);
    assert.equal(r.status, 4);
    assert.match(runLog('second'), /exit 4 locked: pid \d+ \(sheetbase capture by another agent\)/);
    assert.equal(existsSync(mark), false);
  } finally { rmSync(join(box, 'machine.lock'), { force: true }); }
});

test('control: without the pinned Chromium build the job stops at preflight (exit 3)', () => {
  const r = pro(['job', '--id', 'nobrowser', '--', script('noop', '')], { PLAYWRIGHT_BROWSERS_PATH: join(box, 'empty') });
  assert.equal(r.status, 3);
  assert.match(runLog('nobrowser'), /preflight ✗ browser: the Chromium build \d+ is not in/);
});

test('control: a job whose process is stopped (state T, as ffmpeg reading the tty) is flagged by watch', async () => {
  const s = script('stops', 'console.log("before the stop"); process.kill(process.pid, "SIGSTOP");');
  const j = spawn(process.execPath, [PRO, 'job', '--id', 'stops', '--', s], { cwd: ROOT, env: env(), stdio: 'ignore' });
  try {
    assert.ok(await until(() => existsSync(join(box, 'jobs/stops/pid')) && /^T/m.test(spawnSync('ps', ['-o', 'stat=', '-p', readFileSync(join(box, 'jobs/stops/pid'), 'utf8')], { encoding: 'utf8' }).stdout)));
    const w = pro(['watch', '--id', 'stops']);
    assert.equal(w.status, 1); assert.match(w.stdout, /stops stopped: .*state T/);
  } finally { const pid = +readFileSync(join(box, 'jobs/stops/pid'), 'utf8'); try { process.kill(pid, 'SIGKILL'); } catch {} j.kill('SIGKILL'); }
});

test('control: a job quiet past --idle is flagged; within it, it reads as running', async () => {
  const s = script('quiet', 'console.log("one line"); await new Promise(r => setTimeout(r, 8000));');
  const j = spawn(process.execPath, [PRO, 'job', '--id', 'quiet', '--', s], { cwd: ROOT, env: env(), stdio: 'ignore' });
  try {
    assert.ok(await until(() => /one line/.test(existsSync(join(box, 'jobs/quiet/out.log')) ? readFileSync(join(box, 'jobs/quiet/out.log'), 'utf8') : '')));
    assert.equal(pro(['watch', '--id', 'quiet', '--idle', '60']).status, 0);
    await new Promise(r => setTimeout(r, 2200));
    const w = pro(['watch', '--id', 'quiet', '--idle', '1']);
    assert.equal(w.status, 1); assert.match(w.stdout, /quiet idle: no output for \d+ s \(limit 1\)/);
  } finally { j.kill('SIGKILL'); const f = join(box, 'jobs/quiet/pid'); if (existsSync(f)) try { process.kill(+readFileSync(f, 'utf8'), 'SIGKILL'); } catch {} }
});

test('a runner that died without its exit line reads as lost', () => {
  const v = verdict({ runLog: `${new Date(Date.now() - 600e3).toISOString()} heartbeat script 1 node:S output quiet 3 s\n`, quietS: 3, procs: [], beatS: 30 });
  assert.equal(v.state, 'lost'); assert.equal(v.bad, true);
});

test('the remote line is one detached login-shell command with no stdin, in the job\'s own folder', async () => {
  const { remoteCommand } = await import('../../tools/run/pro.mjs');
  const line = remoteCommand({ id: 'c3-sheets', cwd: '/Users/x/stick-sync/verify-1', args: ['styles/stick-man/tools/run/sheetbase.mjs', 'capture', '--out', "/tmp/it's"] });
  assert.match(line, /nohup node tools\/run\/pro\.mjs job --id/); assert.match(line, /<\/dev\/null/); assert.match(line, /pro-jobs\/c3-sheets/);
  assert.throws(() => remoteCommand({ id: '../x', cwd: '/', args: [] }), /a job id/);
});
