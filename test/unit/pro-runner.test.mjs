// tools/run/pro.mjs: a Pro job goes out by one non-interactive ssh, owns its folder, takes the machine lock, runs preflight,
// and its watch names a stopped or quiet job (C1/C2 faults F3 ffmpeg in state TN for 26 min, F4 two agents on one Pro terminal).
// ssh is replaced by a local stand-in that runs the remote command line through sh, as sshd would.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, realpathSync, symlinkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as proMod from '../../tools/run/pro.mjs';
const { verdict } = proMod;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), PRO = join(ROOT, 'tools/run/pro.mjs');
const box = realpathSync(mkdtempSync(join(tmpdir(), 'pro-runner-'))), browsers = join(box, 'browsers');
const rev = JSON.parse(readFileSync(join(ROOT, 'node_modules/playwright-core/browsers.json'), 'utf8')).browsers.find(b => b.name === 'chromium-headless-shell').revision;
mkdirSync(join(browsers, `chromium_headless_shell-${rev}`), { recursive: true });
const fakeShell = join(box, 'shell'), fakeSsh = join(box, 'ssh');
writeFileSync(fakeShell, '#!/bin/sh\nexec /bin/sh -c "$2"\n'); chmodSync(fakeShell, 0o755);
writeFileSync(fakeSsh, '#!/bin/sh\nfor a; do last="$a"; done\nexec /bin/sh -c "$last"\n'); chmodSync(fakeSsh, 0o755);
const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const env = (over = {}) => ({ ...clean, PATH: `${dirname(process.execPath)}:${process.env.PATH}`, SHELL: fakeShell, PRO_SSH: fakeSsh, PRO_JOBS: join(box, 'jobs'), PRO_BEAT_S: '1',
  PRO_CHECKOUT: ROOT, PRO_WORKTREES: dirname(ROOT),
  STUDIO_MACHINE_LOCK: join(box, 'machine.lock'), PLAYWRIGHT_BROWSERS_PATH: browsers, STUDIO_MAIN_CHECKOUT: join(box, 'no-main-checkout'),
  GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: '.githooks', ...over });
const script = (name, body) => { const f = join(box, `${name}.mjs`); writeFileSync(f, body); return f; };
const pro = (args, over) => spawnSync(process.execPath, [PRO, ...args], { cwd: ROOT, env: env(over), encoding: 'utf8', timeout: 20000 });
const git = (cwd, ...a) => spawnSync('git', a, { cwd, env: clean, encoding: 'utf8' });
// The Pro's stable checkout, in small: the runner's own files, committed, with node_modules shared from this checkout.
const stable = join(box, 'home/studio-reel-pro');
for (const f of ['tools/run/pro.mjs', 'tools/run/machinelock.mjs', 'tools/run/preflight.mjs', 'kit/env.mjs']) { mkdirSync(dirname(join(stable, f)), { recursive: true }); writeFileSync(join(stable, f), readFileSync(join(ROOT, f))); }
writeFileSync(join(stable, 'package-lock.json'), '{"packages":{}}'); writeFileSync(join(stable, '.gitignore'), 'node_modules\n');
symlinkSync(join(ROOT, 'node_modules'), join(stable, 'node_modules'));
for (const a of [['init', '-q'], ['add', '.'], ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'stable'], ['remote', 'add', 'origin', stable]]) git(stable, ...a);
const HEAD = git(stable, 'rev-parse', 'HEAD').stdout.trim();
// As over ssh: only HOME says where the Pro's folders are.
const onPro = { HOME: join(box, 'home'), PRO_CHECKOUT: '', PRO_WORKTREES: '' };
const runLog = id => { const f = join(box, 'jobs', id, 'run.log'); return existsSync(f) ? readFileSync(f, 'utf8') : ''; };
const until = async (ok, ms = 10000) => { for (const t = Date.now(); Date.now() - t < ms; await new Promise(r => setTimeout(r, 100))) if (ok()) return true; return false; };
test.after(() => rmSync(box, { recursive: true, force: true }));

test('start makes a worktree of the commit from the stable checkout under $HOME and runs the job there, ending in exit 0', async () => {
  const s = script('hello', 'console.log("hello from", process.cwd()); await new Promise(r => setTimeout(r, 1500));');
  const r = pro(['start', '--id', 'hello', '--sha', HEAD, '--host', 'pro', '--', s], onPro);
  assert.equal(r.status, 0, r.stderr);
  assert.match(runLog('hello'), /queued [0-9a-f]+ in .*home\/studio-reel-pro-jobs\/hello\n/, 'queued before start returns: watch never says no job');
  assert.equal(pro(['watch', '--id', 'hello']).status, 0);
  assert.ok(await until(() => / exit 0$/m.test(runLog('hello'))), runLog('hello'));
  const wt = join(box, 'home/studio-reel-pro-jobs/hello');
  assert.match(readFileSync(join(box, 'jobs/hello/out.log'), 'utf8'), new RegExp(`hello from ${wt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.match(git(stable, 'worktree', 'list').stdout, /studio-reel-pro-jobs\/hello/);
  const w = pro(['watch', '--id', 'hello']);
  assert.equal(w.status, 0); assert.match(w.stdout, /hello done/);
});

test('control: clean keeps a finished job reading as done, runs twice without an error, and refuses a running job', async () => {
  const wt = join(box, 'home/studio-reel-pro-jobs/hello');
  const c = pro(['clean', '--id', 'hello', '--host', 'pro'], onPro);
  assert.equal(c.status, 0, c.stderr); assert.equal(existsSync(wt), false);
  const w = pro(['watch', '--id', 'hello', '--host', 'pro'], onPro);
  assert.equal(w.status, 0, w.stderr); assert.match(w.stdout, /hello done/);
  const again = pro(['clean', '--id', 'hello', '--host', 'pro'], onPro);
  assert.equal(again.status, 0, again.stderr); assert.match(again.stdout, /already clean/);
  const s = script('long', 'await new Promise(r => setTimeout(r, 6000));');   // 6 s: longer than start may take
  const t0 = Date.now(), st = pro(['start', '--id', 'long', '--sha', HEAD, '--host', 'pro', '--', s], onPro);
  assert.equal(st.status, 0, st.stderr); assert.ok(Date.now() - t0 < 3000, 'start returns while the job runs: nothing holds ssh open');
  try {
    const r = pro(['clean', '--id', 'long', '--host', 'pro'], onPro);
    assert.equal(r.status, 1); assert.match(r.stderr, /long still runs/); assert.ok(existsSync(join(box, 'home/studio-reel-pro-jobs/long')));
  } finally { const f = join(box, 'jobs/long/pid'); if (existsSync(f)) try { process.kill(+readFileSync(f, 'utf8'), 'SIGKILL'); } catch {} }
});

test('control: a start whose commit is missing frees its id, so the retry with a good commit runs', () => {
  const s = script('retry', '');
  const bad = pro(['start', '--id', 'retry', '--sha', 'deadbee', '--host', 'pro', '--', s], onPro);
  assert.equal(bad.status, 1); assert.match(bad.stderr, /job id retry is free again/); assert.equal(existsSync(join(box, 'jobs/retry')), false);
  const good = pro(['start', '--id', 'retry', '--sha', HEAD, '--host', 'pro', '--', s], onPro);
  assert.equal(good.status, 0, good.stderr);
});

test('control: a start that loses the machine lock fails (exit 4) and leaves no worktree behind', () => {
  writeFileSync(join(box, 'machine.lock'), `${process.pid}\nanother heavy run\n`);
  try {
    const r = pro(['start', '--id', 'loser', '--sha', HEAD, '--host', 'pro', '--', script('loser', '')], onPro);
    assert.equal(r.status, 4, r.stderr); assert.match(r.stderr, /exit 4 locked/);
    assert.equal(existsSync(join(box, 'home/studio-reel-pro-jobs/loser')), false);
    assert.doesNotMatch(git(stable, 'worktree', 'list').stdout, /loser/);
  } finally { rmSync(join(box, 'machine.lock'), { force: true }); }
});

test('control: a job id that was used is refused, and its logs are left as they were', async () => {
  const before = runLog('hello');
  const r = pro(['start', '--id', 'hello', '--sha', HEAD, '--host', 'pro', '--', script('again', '')], onPro);
  assert.equal(r.status, 5); assert.match(r.stderr, /job id hello is taken/);
  const j = pro(['job', '--id', 'hello', '--', script('again2', '')]);
  assert.equal(j.status, 5); assert.equal(runLog('hello'), before);
});

test('control: a job outside the stable checkout\'s worktrees stops at preflight (exit 3)', () => {
  const r = pro(['job', '--id', 'elsewhere', '--', script('noop0', '')], { PRO_WORKTREES: join(box, 'home/studio-reel-pro-jobs') });
  assert.equal(r.status, 3); assert.match(runLog('elsewhere'), /preflight ✗ worktree: .* is not a job worktree under/);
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

test('control: a job still queued (a slow fetch or worktree add) is not lost after 3 beats, only past its own limit', async () => {
  const { QUEUED_S } = await import('../../tools/run/pro.mjs');
  const at = s => `${new Date(Date.now() - s * 1e3).toISOString()} queued abc1234 in /h/studio-reel-pro-jobs/q\n`;
  assert.deepEqual([verdict({ runLog: at(200), quietS: null, procs: [], beatS: 30 }).state, verdict({ runLog: at(200), quietS: null, procs: [], beatS: 30 }).bad], ['queued', false]);
  assert.equal(verdict({ runLog: at(QUEUED_S + 60), quietS: null, procs: [], beatS: 30 }).state, 'lost');
});

test('a runner that died without its exit line reads as lost', () => {
  const v = verdict({ runLog: `${new Date(Date.now() - 600e3).toISOString()} heartbeat script 1 node:S output quiet 3 s\n`, quietS: 3, procs: [], beatS: 30 });
  assert.equal(v.state, 'lost'); assert.equal(v.bad, true);
});

test('the remote line is one detached login-shell command with no stdin, in the job\'s own folder', async () => {
  const { remoteCommand } = await import('../../tools/run/pro.mjs');
  const line = remoteCommand({ id: 'c3-sheets', sha: 'abc1234', args: ['styles/stick-man/tools/run/sheetbase.mjs', 'capture', '--out', "/tmp/it's"] });
  assert.match(line, /nohup node tools\/run\/pro\.mjs job --id c3-sheets --/); assert.match(line, /<\/dev\/null/); assert.match(line, /\$HOME\/studio-reel-pro-jobs}\/c3-sheets/);
  assert.doesNotMatch(line, /~|Desktop|stick-sync|git clone/);
  assert.match(remoteCommand({ id: 'x', sha: 'abc1234', args: ['a.mjs'], ffmpeg: true }), /job --id x --ffmpeg --/);
  assert.throws(() => remoteCommand({ id: '../x', sha: 'abc1234', args: [] }), /a job id/);
  assert.throws(() => remoteCommand({ id: 'x', sha: 'HEAD; rm -rf ~', args: [] }), /--sha is a commit id/);
});

test('control: a worktree left from an earlier job (a reboot cleared the job folders) is refused (exit 5) and left untouched', () => {
  const wt = join(box, 'home/studio-reel-pro-jobs/leftover'); mkdirSync(wt, { recursive: true }); writeFileSync(join(wt, 'RESULT.txt'), 'keep');
  const r = pro(['start', '--id', 'leftover', '--sha', HEAD, '--host', 'pro', '--', script('leftover', '')], onPro);
  assert.equal(r.status, 5, r.stderr); assert.match(r.stderr, /already exists/);
  assert.equal(readFileSync(join(wt, 'RESULT.txt'), 'utf8'), 'keep'); assert.equal(existsSync(join(box, 'jobs/leftover')), false);
});

test('control: a start stopped at preflight keeps its log and says to retry with a new id; the retry on that id says the same', () => {
  const over = { ...onPro, PLAYWRIGHT_BROWSERS_PATH: join(box, 'no-browsers') };
  const r = pro(['start', '--id', 'atpreflight', '--sha', HEAD, '--host', 'pro', '--', script('nb', '')], over);
  assert.equal(r.status, 3, r.stderr); assert.match(r.stderr, /new id/); assert.match(runLog('atpreflight'), /exit 3 preflight/);
  const again = pro(['start', '--id', 'atpreflight', '--sha', HEAD, '--host', 'pro', '--', script('nb', '')], over);
  assert.equal(again.status, 5); assert.match(again.stderr, /pick a new id/);
});

test('ssh waits clearly longer than start\'s wait on the Pro, so it never cuts that wait off', () => {
  assert.ok(proMod.WAIT_S > 0 && proMod.SSH_TIMEOUT_MS >= proMod.WAIT_S * 1000 + 30000, `${proMod.SSH_TIMEOUT_MS} vs ${proMod.WAIT_S} s`);
});

test('control: a script arg that says " exit " does not end start\'s wait: the job runs and ends exit 0', async () => {
  const s = script('exitarg', 'await new Promise(r => setTimeout(r, 500));');
  // The runner writes its pid file 1 s late, so start's wait sees the start line (with the args) before the pid.
  const slow = script('slowpid', "import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module'; const w = fs.writeFileSync; fs.writeFileSync = (f, ...a) => { if (String(f).endsWith('/pid')) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000); return w(f, ...a); }; syncBuiltinESMExports();");
  const r = pro(['start', '--id', 'exitarg', '--sha', HEAD, '--host', 'pro', '--', s, 'a exit 7 b'], { ...onPro, STUDIO_MACHINE_LOCK: join(box, 'exitarg.lock'), NODE_OPTIONS: `--import=${slow}` });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(await until(() => /^\S+ exit 0$/m.test(runLog('exitarg'))), runLog('exitarg'));
});

test('control: clean refuses a live job whose start args say " exit ", and keeps its worktree', () => {
  const id = 'liveexit', wt = join(box, 'home/studio-reel-pro-jobs', id), dir = join(box, 'jobs', id);
  mkdirSync(wt, { recursive: true }); writeFileSync(join(wt, 'RESULT.txt'), 'keep'); mkdirSync(dir, { recursive: true });
  const live = spawn('sleep', ['30'], { stdio: 'ignore' });
  try {
    writeFileSync(join(dir, 'pid'), String(live.pid));
    writeFileSync(join(dir, 'run.log'), `${new Date().toISOString()} start node a.mjs a exit 7 b in ${wt} runner ${live.pid}\n`);
    const c = pro(['clean', '--id', id, '--host', 'pro'], onPro);
    assert.equal(c.status, 1, c.stdout + c.stderr); assert.match(c.stderr, /still runs/);
    assert.equal(readFileSync(join(wt, 'RESULT.txt'), 'utf8'), 'keep');
  } finally { live.kill(); }
});

test('a failed job\'s verdict names its exit and preflight lines, never the start line with its args', () => {
  const t = new Date().toISOString();
  const v = verdict({ runLog: `${t} start node a.mjs say exit 9 in /w runner 1\n${t} preflight ✗ x: y (fix: z)\n${t} exit 3 preflight\n`, quietS: 0, procs: [] });
  assert.equal(v.state, 'failed'); assert.doesNotMatch(v.line, /start node/); assert.match(v.line, /preflight ✗ x/); assert.match(v.line, /exit 3 preflight/);
});

test('start whose ssh ends without a status (a timeout) says the state is unknown and how to watch it, not "did not start"', () => {
  const dead = join(box, 'ssh-dies'); writeFileSync(dead, '#!/bin/sh\nkill -9 $$\n'); chmodSync(dead, 0o755);
  const r = pro(['start', '--id', 'sshdies', '--sha', HEAD, '--host', 'pro', '--', 'a.mjs'], { ...onPro, PRO_SSH: dead });
  assert.notEqual(r.status, 0); assert.doesNotMatch(r.stderr, /did not start/);
  assert.match(r.stderr, /state unknown/); assert.match(r.stderr, /pro\.mjs watch --id sshdies --host pro/);
});
