import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';

const ROUTE = join(ROOT, 'tools/run/route.mjs');
const SHA = 'abc1234';
const sleep = ms => new Promise(r => setTimeout(r, ms));

function world(extra = {}) {
  const home = mkdtempSync(join(tmpdir(), 'pro-route-'));
  const slots = join(home, 'slots');
  for (const s of ['s1', 's2', 's3']) mkdirSync(join(slots, s), { recursive: true });
  const bin = join(home, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'git'), `#!/usr/bin/env node
require('fs').appendFileSync(${JSON.stringify(join(home, 'git.log'))}, process.cwd() + ' ' + process.argv.slice(2).join(' ') + '\\n');
process.exit(process.argv.includes('deadbee') ? 1 : 0);
`);
  chmodSync(join(bin, 'git'), 0o755);
  const rec = join(home, 'notify.mjs');
  writeFileSync(rec, `import { appendFileSync } from 'node:fs'; appendFileSync(${JSON.stringify(join(home, 'notify.log'))}, process.argv[2] + '\\n');`);
  const env = { ...process.env, HOME: home, PRO_ROOT: join(home, 'pro'), PRO_SLOTS: slots, PATH: `${bin}:${process.env.PATH}`,
    PRO_NOTIFY: `node ${rec} {subject}`, PRO_HEARTBEAT_MS: '100', ...extra };
  const procs = [];
  const job = (id, film = 'f') => {
    const f = join(env.PRO_ROOT, 'films', film, 'jobs', id, 'job.json');
    return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
  };
  return {
    home, env, job, procs,
    start(id, kind, ms, more = []) {
      const p = spawn('node', [ROUTE, '--id', id, '--kind', kind, '--sha', SHA, '--film', 'f', ...more, '--',
        'node', '-e', `require('fs').writeFileSync(process.env.JOB_OUT + '/r', 'ok'); setTimeout(() => process.exit(${id.includes('fail') ? 3 : 0}), ${ms})`],
      { env, stdio: 'ignore' });
      procs.push(p);
      return p;
    },
    sync: (...args) => spawnSync('node', [ROUTE, ...args], { env, encoding: 'utf8' }),
    async until(id, state, ms = 8000) {
      for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(50)) if (job(id)?.state === state) return job(id);
      assert.fail(`${id} never reached ${state} (is ${job(id)?.state})`);
    },
    cleanup() { for (const p of procs) try { p.kill('SIGKILL'); } catch {} },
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
  assert.match(readFileSync(join(w.home, 'git.log'), 'utf8'), new RegExp(`slots/${j.slot} checkout --detach -q ${SHA}`));
  const events = readFileSync(join(w.env.PRO_ROOT, 'films/_jobs/board.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l).event);
  assert.deepEqual([events[0], events[1], events.at(-1)], ['queued', 'start', 'done']);
  await sleep(200);
  const notes = readFileSync(join(w.home, 'notify.log'), 'utf8');
  assert.match(notes, /\[job\] s1-ok-0101 · light · s\d · BẮT ĐẦU/);
  assert.match(notes, /\[job\] s1-ok-0101 · light · s\d · XONG \d+s · /);
});

test('a failing command ends failed with its exit code and FAILED; a bad sha fails before the command runs', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('s1-fail-0102', 'cpu', 50);
  const j = await w.until('s1-fail-0102', 'failed');
  assert.equal(j.exit, 3);
  assert.ok(existsSync(join(j.out, '..', 'FAILED')));
  const r = spawnSync('node', [ROUTE, '--id', 'bad-sha', '--kind', 'light', '--sha', 'deadbee', '--film', 'f', '--', 'true'], { env: w.env, encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.equal(w.job('bad-sha').state, 'failed');
  assert.equal(w.job('bad-sha').started, null);
});

test('exclusive holds every other job until it ends', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('ex-a', 'exclusive', 900);
  await w.until('ex-a', 'running');
  w.start('ex-cpu', 'cpu', 100);
  w.start('ex-gpu', 'gpu', 100);
  await sleep(400);
  assert.equal(w.job('ex-cpu').state, 'queued');
  assert.equal(w.job('ex-gpu').state, 'queued');
  await w.until('ex-cpu', 'done');
  await w.until('ex-gpu', 'done');
  assert.ok(Date.parse(w.job('ex-cpu').started) >= Date.parse(w.job('ex-a').ended) - 50);
});

test('GPU_N=1 holds a second gpu job while a cpu job runs beside the first', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('g-a', 'gpu', 900);
  await w.until('g-a', 'running');
  w.start('g-b', 'gpu', 100);
  w.start('g-cpu', 'cpu', 500);
  await w.until('g-cpu', 'running');
  assert.equal(w.job('g-b').state, 'queued');
  assert.equal(w.job('g-a').state, 'running');
  await w.until('g-b', 'running');
});

test('CPU_N caps cpu jobs', async t => {
  const w = world({ CPU_N: '2' }); t.after(w.cleanup);
  w.start('c-a', 'cpu', 900); w.start('c-b', 'cpu', 900);
  await w.until('c-a', 'running'); await w.until('c-b', 'running');
  w.start('c-c', 'cpu', 100);
  await sleep(300);
  assert.equal(w.job('c-c').state, 'queued');
  await w.until('c-c', 'done');
});

test('a crashed job frees its lock and status marks it stalled', async t => {
  const w = world(); t.after(w.cleanup);
  const p = w.start('k-a', 'gpu', 60_000);
  const a = await w.until('k-a', 'running');
  w.start('k-b', 'gpu', 100);
  await sleep(400);
  assert.equal(w.job('k-b').state, 'queued');
  p.kill('SIGKILL');
  process.kill(-a.pid, 'SIGKILL');
  await w.until('k-b', 'done');
  w.sync('status');
  assert.equal(w.job('k-a').state, 'stalled');
});

test('a silent job turns stalled and sends KẸT', async t => {
  const w = world({ PRO_STALL_LOG_MS: '300' }); t.after(w.cleanup);
  w.start('st-a', 'cpu', 900);
  await w.until('st-a', 'stalled');
  await sleep(200);
  assert.match(readFileSync(join(w.home, 'notify.log'), 'utf8'), /\[job\] st-a · cpu · s\d · KẸT \d+m/);
});

test('status lists running, queue, last finished and free slots', async t => {
  const w = world(); t.after(w.cleanup);
  w.start('ss-done', 'light', 50);
  await w.until('ss-done', 'done');
  w.start('ss-run', 'gpu', 1000);
  await w.until('ss-run', 'running');
  w.start('ss-wait', 'gpu', 50);
  await w.until('ss-wait', 'queued');
  const out = w.sync('status').stdout;
  assert.match(out, /RUNNING\n.*\nss-run\tgpu\ts\d\trunning/);
  assert.match(out, /QUEUE\n.*\n1\tss-wait\tgpu\tgpu lock/);
  assert.match(out, /LAST 10\n.*\nss-done\tlight\tdone\t0/);
  assert.match(out, /FREE SLOTS (s\d ?){2}$/m);
});

test('ids are validated and never reused', async t => {
  const w = world(); t.after(w.cleanup);
  for (const id of ['Bad', 'a_b', 'x'.repeat(41), '../up']) {
    const r = w.sync('--id', id, '--kind', 'light', '--sha', SHA, '--film', 'f', '--', 'true');
    assert.equal(r.status, 2, id);
  }
  assert.equal(w.sync('--id', 'ok', '--kind', 'huge', '--sha', SHA, '--film', 'f', '--', 'true').status, 2);
  assert.equal(w.sync('--id', 'once', '--kind', 'light', '--sha', SHA, '--film', 'f', '--', 'true').status, 0);
  const again = w.sync('--id', 'once', '--kind', 'light', '--sha', SHA, '--film', 'g', '--', 'true');
  assert.equal(again.status, 2);
  assert.match(again.stderr, /used already/);
});
});
