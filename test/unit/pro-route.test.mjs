import { after, describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { constants, tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';

const ROUTE = join(ROOT, 'tools/run/route.mjs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' } }).trim();
// Async, so one test's route calls never block another test's polling.
const call = (args, env) => new Promise(resolve => {
  const p = spawn('node', [ROUTE, ...args], { env });
  let stdout = '', stderr = '';
  p.stdout.on('data', b => { stdout += b; });
  p.stderr.on('data', b => { stderr += b; });
  p.on('close', status => resolve({ status, stdout, stderr }));
});
const eventually = async (what, fn, ms = 8000) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(50)) { const v = fn(); if (v) return v; }
  assert.fail(`never: ${what}`);
};
const read = f => existsSync(f) ? readFileSync(f, 'utf8') : '';
const gone = pid => { try { process.kill(pid, 0); return false; } catch { return true; } };

// A fake Pro: slots s1..s3 are clones of one repo (with the real repo's films/node_modules/.pixi links), so
// reset, clean and checkout run for real; PRO_NOTIFY records each subject. Built once, copied per test, so no test's
// setup blocks another's polling.
const TEMPLATE = mkdtempSync(join(tmpdir(), 'pro-route-tpl-'));
after(() => rmSync(TEMPLATE, { recursive: true, force: true }));
{
  const origin = join(TEMPLATE, 'origin');
  mkdirSync(origin);
  writeFileSync(join(origin, 'a.txt'), 'one\n');
  writeFileSync(join(origin, '.gitignore'), 'node_modules\n/films\n.pixi\n');
  git(origin, 'init', '-q'); git(origin, 'add', '.');
  git(origin, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'one');
  for (const s of ['s1', 's2', 's3']) {
    git(TEMPLATE, 'clone', '-q', origin, join('slots', s));
    for (const l of ['films', 'node_modules', '.pixi']) symlinkSync(TEMPLATE, join(TEMPLATE, 'slots', s, l));
  }
}
const SHA = git(join(TEMPLATE, 'origin'), 'rev-parse', 'HEAD');

function world(extra = {}) {
  const home = mkdtempSync(join(tmpdir(), 'pro-route-'));
  const slots = join(home, 'slots');
  cpSync(join(TEMPLATE, 'slots'), slots, { recursive: true, verbatimSymlinks: true });
  const sha = SHA;
  const rec = join(home, 'notify.mjs');
  writeFileSync(rec, `import { appendFileSync } from 'node:fs'; appendFileSync(${JSON.stringify(join(home, 'notify.log'))}, process.argv[2] + '\\n');`);
  const env = { ...process.env, HOME: home, PRO_ROOT: join(home, 'pro'), PRO_SLOTS: slots, GIT_CONFIG_GLOBAL: '/dev/null',
    PRO_NOTIFY: JSON.stringify(['node', rec, '{subject}']), PRO_HEARTBEAT_MS: '100', GPU_N: '1', ...extra };
  const procs = [];
  const job = (id, film = 'f') => {
    const f = join(env.PRO_ROOT, 'films', film, 'jobs', id, 'job.json');
    return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
  };
  const spawnJob = (id, kind, cmd, more = []) => {
    const p = spawn('node', [ROUTE, '--id', id, '--kind', kind, '--sha', sha, '--film', 'f', ...more, '--', ...cmd], { env, stdio: 'ignore' });
    procs.push(p);
    return p;
  };
  return {
    home, env, job, procs, sha, slots, spawnJob,
    // ms 'held' runs the job until release(id), so a test that needs it running never races its length.
    start: (id, kind, ms, more = []) => spawnJob(id, kind, ['node', '-e',
      `const fs = require('fs'); const o = process.env.JOB_OUT, code = ${id.includes('fail') ? 3 : 0}; fs.writeFileSync(o + '/r', 'ok'); fs.writeFileSync(o + '/pid', String(process.pid));` +
      (ms === 'held' ? `setInterval(() => fs.existsSync(o + '/go') && process.exit(code), 20)` : `setTimeout(() => process.exit(code), ${ms})`)], more),
    release: id => writeFileSync(join(job(id).out, 'go'), ''),
    sync: (...args) => call(args, env),
    async until(id, state, ms = 8000) {
      for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(50)) if (job(id)?.state === state) return job(id);
      assert.fail(`${id} never reached ${state} (is ${job(id)?.state})`);
    },
    // Holders are detached from route, so each is stopped by its job.json pid before the home goes.
    async cleanup() {
      for (const p of procs) try { p.kill('SIGKILL'); } catch {}
      const films = join(env.PRO_ROOT, 'films');
      const holders = [];
      if (existsSync(films)) for (const f of readdirSync(films)) for (const id of existsSync(join(films, f, 'jobs')) ? readdirSync(join(films, f, 'jobs')) : []) {
        try { holders.push(JSON.parse(readFileSync(join(films, f, 'jobs', id, 'job.json'), 'utf8')).pid); } catch {}
      }
      for (const pid of holders) try { process.kill(pid, 'SIGTERM'); } catch {}
      for (const t0 = Date.now(); Date.now() - t0 < 12_000 && !holders.every(gone); ) await sleep(50);
      rmSync(home, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

describe('route.mjs', { concurrency: true }, () => {
test('a job runs in a slot at its sha, writes $JOB_OUT, and ends done with DONE, board lines and notices', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('s1-ok-0101', 'light', 300);
  const j = await w.until('s1-ok-0101', 'done');
  assert.equal(j.exit, 0);
  assert.match(j.slot, /^s[123]$/);
  assert.equal(readFileSync(join(j.out, 'r'), 'utf8'), 'ok');
  assert.ok(existsSync(join(j.out, '..', 'DONE')));
  assert.equal(git(join(w.slots, j.slot), 'rev-parse', 'HEAD'), w.sha);
  const events = readFileSync(join(w.env.PRO_ROOT, 'films/_jobs/board.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l).event);
  assert.deepEqual([events[0], events[1], events.at(-1)], ['queued', 'start', 'done']);
  const notes = await eventually('XONG notice', () => /XONG/.test(read(join(w.home, 'notify.log'))) && read(join(w.home, 'notify.log')));
  assert.match(notes, /\[job\] s1-ok-0101 · light · s\d · BẮT ĐẦU/);
  assert.match(notes, /\[job\] s1-ok-0101 · light · s\d · XONG \d+s · /);
});

test('a failing command ends failed with its exit code and FAILED; a bad sha fails before the command runs', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('s1-fail-0102', 'cpu', 50);
  const j = await w.until('s1-fail-0102', 'failed');
  assert.equal(j.exit, 3);
  assert.ok(existsSync(join(j.out, '..', 'FAILED')));
  const r = await call(['--id', 'bad-sha', '--kind', 'light', '--sha', 'deadbee', '--film', 'f', '--', 'true'], w.env);
  assert.notEqual(r.status, 0);
  assert.equal(w.job('bad-sha').state, 'failed');
  assert.equal(w.job('bad-sha').started, null);
});

test('exclusive holds every other job until it ends', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('ex-a', 'exclusive', 'held');
  await w.until('ex-a', 'running');
  w.start('ex-cpu', 'cpu', 100);
  w.start('ex-gpu', 'gpu', 100);
  await w.until('ex-cpu', 'queued'); await w.until('ex-gpu', 'queued');
  await sleep(300);
  assert.equal(w.job('ex-cpu').state, 'queued');
  assert.equal(w.job('ex-gpu').state, 'queued');
  w.release('ex-a');
  await w.until('ex-cpu', 'done');
  await w.until('ex-gpu', 'done');
  assert.ok(Date.parse(w.job('ex-cpu').started) >= Date.parse(w.job('ex-a').ended) - 50);
});

test('GPU_N=1 holds a second gpu job while a cpu job runs beside the first', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('g-a', 'gpu', 'held');
  await w.until('g-a', 'running');
  w.start('g-b', 'gpu', 100);
  w.start('g-cpu', 'cpu', 'held');
  await w.until('g-cpu', 'running');
  await sleep(300);
  assert.equal(w.job('g-b').state, 'queued');
  assert.equal(w.job('g-a').state, 'running');
  w.release('g-a'); w.release('g-cpu');
  await w.until('g-b', 'done');
});

test('CPU_N caps cpu jobs', async t => {
  const w = world({ CPU_N: '2' }); t.after(w.cleanup);
  w.start('c-a', 'cpu', 'held'); w.start('c-b', 'cpu', 'held');
  await w.until('c-a', 'running'); await w.until('c-b', 'running');
  w.start('c-c', 'cpu', 100);
  await w.until('c-c', 'queued');
  await sleep(300);
  assert.equal(w.job('c-c').state, 'queued');
  assert.equal(w.job('c-c').waits, 'kind');
  w.release('c-a');
  await w.until('c-c', 'done');
});

test('a killed holder frees its lock; status shows it lost without writing job.json', async t => {
  const w = world(); t.after(w.cleanup);
  const p = w.start('k-a', 'gpu', 60_000);
  const a = await w.until('k-a', 'running');
  w.start('k-b', 'gpu', 100);
  await w.until('k-b', 'queued');
  await sleep(300);
  assert.equal(w.job('k-b').state, 'queued');
  p.kill('SIGKILL');
  process.kill(a.pid, 'SIGKILL');
  await w.until('k-b', 'done');
  const f = join(w.env.PRO_ROOT, 'films/f/jobs/k-a/job.json');
  const before = readFileSync(f, 'utf8');
  const out = (await w.sync('status')).stdout;
  assert.equal(readFileSync(f, 'utf8'), before);
  assert.match(out, /LAST 10\n.*\n(.*\n)*k-a\tgpu\tlost/);
  assert.doesNotMatch(out.split('QUEUE')[0], /k-a/);
});

test('a leftover child of a finished job does not keep its lock, and dies with the job', async t => {
  const w = world(); t.after(w.cleanup);
  w.spawnJob('lo-a', 'gpu', ['sh', '-c', 'sleep 30 & echo $! > "$JOB_OUT/bg"']);
  const a = await w.until('lo-a', 'done');
  const bg = Number(readFileSync(join(a.out, 'bg'), 'utf8'));
  w.start('lo-b', 'gpu', 50);
  await w.until('lo-b', 'done', 4000);
  await eventually('the background sleep to die with its job', () => gone(bg), 2000);
});

test('SIGTERM to route kills the job and records failed', async t => {
  const w = world(); t.after(w.cleanup);
  const p = w.start('tm-a', 'cpu', 60_000);
  const a = await w.until('tm-a', 'running');
  const pid = Number(await eventually('pid file', () => read(join(a.out, 'pid'))));
  p.kill('SIGTERM');
  const j = await w.until('tm-a', 'failed');
  assert.equal(j.exit, 143);
  await eventually('the job to die with route', () => gone(pid) && gone(a.pid), 3000);
});

test('a waiting exclusive job is not starved by a stream of gpu jobs, and status puts it first', async t => {
  const w = world({ GPU_N: '3' }); t.after(w.cleanup);
  const ids = Array.from({ length: 10 }, (_, i) => `sv-g${i}`);
  let ex = false;
  for (const [i, id] of ids.entries()) {
    w.start(id, 'gpu', i === 0 ? 'held' : 700);
    if (i === 2) { await w.until('sv-g0', 'running'); w.start('sv-ex', 'exclusive', 100); ex = true; }
    if (i === 4) {
      await w.until('sv-ex', 'queued');
      for (let k = 0; k < 40 && w.job('sv-ex').waits !== 'machine'; k++) await sleep(50);
      assert.match((await w.sync('status')).stdout, /QUEUE\n.*\n1\tsv-ex\texclusive\tmachine/);
    }
    await sleep(200);
  }
  assert.ok(ex);
  w.release('sv-g0');
  const e = await w.until('sv-ex', 'done', 15000);
  const last = await w.until(ids.at(-1), 'done', 15000);
  assert.ok(Date.parse(e.started) < Date.parse(last.started), 'exclusive waited for the whole stream');
});

test('a light job waits for a running exclusive job', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('lx-ex', 'exclusive', 'held');
  await w.until('lx-ex', 'running');
  w.start('lx-l', 'light', 50);
  await w.until('lx-l', 'queued');
  await sleep(300);
  assert.equal(w.job('lx-l').state, 'queued');
  w.release('lx-ex');
  const l = await w.until('lx-l', 'done');
  assert.ok(Date.parse(l.started) >= Date.parse(w.job('lx-ex').ended) - 50);
});

test('a dirty slot is reset before checkout, keeping its links; one that stays dirty fails the job', async t => {
  const w = world(); t.after(w.cleanup);
  for (const s of ['s1', 's2', 's3']) {
    writeFileSync(join(w.slots, s, 'a.txt'), 'changed\n');
    writeFileSync(join(w.slots, s, 'junk.txt'), 'x');
  }
  w.start('dy-a', 'light', 50);
  const j = await w.until('dy-a', 'done');
  const slot = join(w.slots, j.slot);
  assert.equal(readFileSync(join(slot, 'a.txt'), 'utf8'), 'one\n');
  assert.ok(!existsSync(join(slot, 'junk.txt')));
  for (const l of ['films', 'node_modules', '.pixi']) assert.ok(existsSync(join(slot, l)), l);
  for (const s of ['s1', 's2', 's3']) git(join(w.slots, s), 'init', '-q', 'nested');
  w.start('dy-b', 'light', 50);
  const b = await w.until('dy-b', 'failed');
  assert.equal(b.started, null);
  assert.match(readFileSync(join(b.out, '..', 'run.log'), 'utf8'), /still dirty after reset/);
});

test('GPU_N, CPU_N, PRO_NOTIFY, --timeout and config.json are validated before any job starts', async t => {
  const w = world(); t.after(w.cleanup);
  const v = (env, more = []) => call(['--id', 'v-a', '--kind', 'light', '--sha', w.sha, '--film', 'f', ...more, '--', 'true'], { ...w.env, ...env });
  for (const bad of [{ GPU_N: '0' }, { CPU_N: '1.5' }, { GPU_N: 'x' }, { PRO_NOTIFY: 'node x {subject}' }, { PRO_NOTIFY: '[]' }]) {
    const r = await v(bad);
    assert.equal(r.status, 2, JSON.stringify(bad));
  }
  assert.equal(w.job('v-a'), null, 'no job was queued for a bad PRO_NOTIFY');
  for (const m of ['10001', '0', 'x']) assert.equal((await v({}, ['--timeout', m])).status, 2, `--timeout ${m}`);
  const cfg = join(w.env.PRO_ROOT, 'films/_jobs/config.json');
  mkdirSync(join(cfg, '..'), { recursive: true });
  for (const body of ['{ broken', 'null']) {
    writeFileSync(cfg, body);
    const r = await v({});
    assert.equal(r.status, 2, body);
    assert.match(r.stderr, /^route: bad .*config\.json: /m);
    assert.doesNotMatch(r.stderr, /at .*route\.mjs/, 'no stack trace');
  }
  rmSync(cfg);
  assert.equal(w.job('v-a'), null);
  assert.equal((await v({})).status, 0, 'the id was not used up by the bad calls');
  assert.equal((await w.sync('--id', 'v-b', '--kind', 'toString', '--sha', w.sha, '--film', 'f', '--', 'true')).status, 2);
});

test('a silent job turns stalled and sends KẸT', async t => {
  const w = world({ PRO_STALL_LOG_MS: '300' }); t.after(w.cleanup);
  w.start('st-a', 'cpu', 'held');
  await w.until('st-a', 'stalled');
  await eventually('KẸT notice', () => /\[job\] st-a · cpu · s\d · KẸT \d+m/.test(read(join(w.home, 'notify.log'))));
  w.release('st-a');
});

test('status lists running, queue, last finished and free slots', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('ss-done', 'light', 50);
  await w.until('ss-done', 'done');
  w.start('ss-run', 'gpu', 'held');
  await w.until('ss-run', 'running');
  w.start('ss-wait', 'gpu', 50);
  await w.until('ss-wait', 'queued');
  const out = (await w.sync('status')).stdout;
  assert.match(out, /RUNNING\n.*\nss-run\tgpu\ts\d\trunning/);
  assert.match(out, /QUEUE\n.*\n1\tss-wait\tgpu\tkind/);
  assert.match(out, /LAST 10\n.*\nss-done\tlight\tdone\t0/);
  assert.match(out, /FREE SLOTS (s\d ?){2}$/m);
  w.release('ss-run');
});

test('ids are validated and never reused', async t => {
  const w = world(); t.after(w.cleanup);
  for (const id of ['Bad', 'a_b', 'x'.repeat(41), '../up']) {
    const r = await w.sync('--id', id, '--kind', 'light', '--sha', w.sha, '--film', 'f', '--', 'true');
    assert.equal(r.status, 2, id);
  }
  assert.equal((await w.sync('--id', 'ok', '--kind', 'huge', '--sha', w.sha, '--film', 'f', '--', 'true')).status, 2);
  assert.equal((await w.sync('--id', 'once', '--kind', 'light', '--sha', w.sha, '--film', 'f', '--', 'true')).status, 0);
  const again = await w.sync('--id', 'once', '--kind', 'light', '--sha', w.sha, '--film', 'g', '--', 'true');
  assert.equal(again.status, 2);
  assert.match(again.stderr, /used already/);
  const race = await Promise.all(['r1', 'r2', 'r3', 'r4'].map(f => w.sync('--id', 'twin', '--kind', 'light', '--sha', w.sha, '--film', f, '--', 'true')));
  assert.deepEqual(race.map(r => r.status).sort(), [0, 2, 2, 2], 'one of four racing calls gets the id');
});

test('{out} in the command becomes the job\'s out folder, so no shell has to expand it', async t => {
  const w = world(); t.after(w.cleanup);
  w.spawnJob('o-a', 'light', ['node', '-e', 'require("fs").writeFileSync(process.argv[1] + "/x", "hi")', '{out}']);
  const j = await w.until('o-a', 'done');
  assert.equal(readFileSync(join(j.out, 'x'), 'utf8'), 'hi');
  assert.deepEqual(j.cmd.at(-1), j.out);
});

test('an instant job always records its slot and start before it ends', async t => {
  const w = world({ GPU_N: '3' }); t.after(w.cleanup);
  const ids = Array.from({ length: 6 }, (_, i) => `in-${i}`);
  ids.forEach(id => w.spawnJob(id, 'light', ['true']));
  for (const id of ids) {
    const j = await w.until(id, 'done');
    assert.match(j.slot ?? '', /^s\d$/, id);
    assert.ok(j.started, id);
  }
});

test('a stale index.lock in the slot is removed before the reset', async t => {
  const w = world(); t.after(w.cleanup);
  for (const s of ['s1', 's2', 's3']) writeFileSync(join(w.slots, s, '.git', 'index.lock'), '');
  w.start('il-a', 'light', 50);
  await w.until('il-a', 'done');
});

test('a stop during the slot reset waits for git, so no index.lock is left', async t => {
  const w = world(); t.after(w.cleanup);
  const bin = join(w.home, 'bin');
  mkdirSync(bin);
  const realGit = execFileSync('/usr/bin/which', ['git'], { encoding: 'utf8' }).trim();
  const mark = join(w.home, 'reset');
  writeFileSync(join(bin, 'git'), `#!/bin/sh\nif [ "$1" = reset ]; then : > ${mark}.start; sleep 1; fi\n${realGit} "$@"; s=$?\nif [ "$1" = reset ]; then : > ${mark}.end; fi\nexit $s\n`);
  chmodSync(join(bin, 'git'), 0o755);
  const env = { ...w.env, PATH: `${bin}:${process.env.PATH}` };
  const p = spawn('node', [ROUTE, '--id', 'rs-a', '--kind', 'light', '--sha', w.sha, '--film', 'f', '--', 'true'], { env, stdio: 'ignore' });
  w.procs.push(p);
  await eventually('the reset to start', () => existsSync(`${mark}.start`));
  const ended = new Promise(r => p.on('close', r));
  p.kill('SIGTERM');
  await ended;
  assert.ok(existsSync(`${mark}.end`), 'git reset had finished when route ended');
  assert.equal(w.job('rs-a').state, 'failed');
  assert.equal(w.job('rs-a').exit, 143);
});

test('a descendant in its own session dies with the job', async t => {
  const w = world(); t.after(w.cleanup);
  w.spawnJob('ss-a', 'gpu', ['sh', '-c', `perl -e 'use POSIX; POSIX::setsid(); sleep 30' & echo $! > "$JOB_OUT/bg"; sleep 1.5`]);
  const a = await w.until('ss-a', 'done');
  const bg = Number(readFileSync(join(a.out, 'bg'), 'utf8'));
  await eventually('the setsid child to die with its job', () => gone(bg), 3000);
});

test('a holder killed by a signal records 128 + that signal\'s number', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('sg-a', 'cpu', 60_000);
  const a = await w.until('sg-a', 'running');
  const pid = Number(await eventually('pid file', () => read(join(a.out, 'pid'))));
  t.after(() => { try { process.kill(pid, 'SIGKILL'); } catch {} });
  process.kill(a.pid, 'SIGUSR1');
  const j = await w.until('sg-a', 'failed');
  assert.equal(j.exit, 128 + constants.signals.SIGUSR1);
});

test('board lines route did not write (promax fan events, junk) are kept and break neither run nor status', async t => {
  const w = world(); t.after(w.cleanup);
  const board = join(w.env.PRO_ROOT, 'films/_jobs/board.jsonl');
  mkdirSync(join(board, '..'), { recursive: true });
  const foreign = [
    JSON.stringify({ ts: '2026-11-29T10:00:00Z', who: 'promax', event: 'fan_on', job: 'pm-a', reason: 'hot' }),
    JSON.stringify({ ts: '2026-11-29T10:01:00Z', who: 'promax', event: 'fan_off', job: 'pm-a', reason: 'cool' }),
    JSON.stringify({ event: 'something_new' }), '{ not json',
  ];
  writeFileSync(board, foreign.join('\n') + '\n');
  w.start('bd-a', 'light', 50);
  await w.until('bd-a', 'done');
  const r = await w.sync('status');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /bd-a\tlight\tdone/);
  const lines = readFileSync(board, 'utf8').trim().split('\n');
  assert.deepEqual(lines.slice(0, 4), foreign);
  assert.deepEqual(lines.slice(4).map(l => JSON.parse(l).event).at(-1), 'done');
});

test('status skips a broken job.json and names it', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('bj-ok', 'light', 50);
  await w.until('bj-ok', 'done');
  const bad = join(w.env.PRO_ROOT, 'films/f/jobs/bj-bad');
  mkdirSync(bad, { recursive: true });
  writeFileSync(join(bad, 'job.json'), '{ half');
  const r = await w.sync('status');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /bj-ok\tlight\tdone/);
  assert.match(r.stdout, /BAD JOB FILES\n.*bj-bad\/job\.json: /);
});
});
