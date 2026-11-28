// tier: heavy
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../../kit/env.mjs';
import { noGitEnv } from '../../tools/run/git-env.mjs';

const SELF = join(ROOT, 'tools/run/projob.mjs');
const bin = (process.env.PATH || '').split(delimiter).map(d => join(d, 'pueued')).find(existsSync);
const STAMP = `const fs = require('fs'), out = process.argv[1], t0 = Date.now(), junk = fs.existsSync('junk.txt');
fs.writeFileSync(out + '/ppid', String(process.ppid));
fs.writeFileSync('junk.txt', 'left by the last job');
setTimeout(() => { fs.writeFileSync(out + '/t.json', JSON.stringify({ t0, t1: Date.now(), junk, cwd: process.cwd() })); process.exit(Number(process.argv[2] || 0)); }, Number(process.argv[3] || 600));`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const STRAY = `(trap '' TERM; exec sleep 60) & echo $! > "$JOB_OUT/stray"`;
const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };

function mutant(dir, from, to) {
  const src = readFileSync(SELF, 'utf8');
  assert.ok(src.includes(from), `the control's line is gone from projob.mjs: ${from}`);
  mkdirSync(dir);
  writeFileSync(join(dir, 'projob.mjs'), src.replace(from, to).replace(/from '\.\/([a-z-]+\.mjs)'/g, (_, f) => `from '${pathToFileURL(join(ROOT, 'tools/run', f)).href}'`));
  return join(dir, 'projob.mjs');
}

async function scenario(self) {
  const box = mkdtempSync(join(tmpdir(), 'projob-')), repo = join(box, 'repo'), slots = join(box, 'slots');
  const env = { ...noGitEnv(), PATH: `${dirname(bin)}${delimiter}${process.env.PATH}`, PUEUE_CONFIG_PATH: join(box, 'pueue.yml'), PRO_CHECKOUT: repo, PRO_WORKTREES: slots };
  mkdirSync(repo); mkdirSync(join(box, 'run'));
  const git = (...a) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: repo, env, encoding: 'utf8' }).stdout.trim();
  git('init', '-q'); writeFileSync(join(repo, 'README'), 'x'); git('add', '.'); git('commit', '-qm', 'x');
  const sha = git('rev-parse', 'HEAD');
  writeFileSync(env.PUEUE_CONFIG_PATH, `shared:\n  pueue_directory: ${box}/state\n  runtime_directory: ${box}/run\n  unix_socket_path: ${box}/run/pueue.sock\ndaemon:\n  callback: "'${process.execPath}' '${self}' done {{ id }}"\n`);
  const daemon = spawn(bin, [], { env, stdio: 'ignore' });
  const cli = (...a) => spawnSync(process.execPath, [self, ...a], { env, encoding: 'utf8' });
  try {
    for (let i = 0; i < 50 && !existsSync(join(box, 'run/pueue.sock')); i++) await sleep(100);
    const set = cli('setup');
    assert.equal(set.status, 0, set.stderr);
    assert.doesNotMatch(set.stdout, /WARNING/, 'the callback is configured');
    assert.deepEqual(['gpu-0', 'gpu-1', 'cpu-0', 'cpu-1', 'cpu-2', 'light-0', 'light-1'].filter(s => !existsSync(join(slots, s, 'README'))), [], 'setup made every slot');
    assert.deepEqual(readdirSync(slots).sort(), ['cpu-0', 'cpu-1', 'cpu-2', 'gpu-0', 'gpu-1', 'light-0', 'light-1'], 'and no more than seven');
    const add = (id, kind, args, ...more) => { const r = cli('add', '--id', id, '--kind', kind, '--sha', sha, '--film', '_kit', ...more, '--', process.execPath, '-e', STAMP, '{out}', ...args); assert.equal(r.status, 0, r.stderr); };
    add('g1', 'gpu', ['0', '1500']);
    add('g2', 'gpu', ['0', '1500']);
    add('g3', 'gpu', ['0', '300']);
    add('f1', 'cpu', ['3', '100']);
    add('t1', 'light', ['0', '60000'], '--timeout', '0.02');
    add('k1', 'light', ['0', '60000']);
    for (const [id, more, script] of [['s1', [], STRAY], ['s2', ['--timeout', '0.02'], `${STRAY}; wait`], ['e1', ['--timeout', '0.02'], "trap 'exit 0' TERM; sleep 60 & wait"]]) {
      const r = cli('add', '--id', id, '--kind', 'cpu', '--sha', sha, '--film', '_kit', ...more, '--', 'sh', '-c', script);
      assert.equal(r.status, 0, r.stderr);
    }
    assert.match(cli('add', '--id', 'g1', '--kind', 'gpu', '--sha', sha, '--film', '_kit', '--', 'true').stderr, /id g1 is taken/);
    const dir = id => join(repo, 'films/_kit/jobs', id), ids = ['g1', 'g2', 'g3', 'f1', 't1', 'k1', 's1', 's2', 'e1'];
    for (let i = 0; i < 100 && !existsSync(join(dir('k1'), 'out/ppid')); i++) await sleep(100);
    const signalled = Date.now();
    process.kill(Number(readFileSync(join(dir('k1'), 'out/ppid'), 'utf8')), 'SIGTERM');
    for (let i = 0; i < 450 && !ids.every(id => ['DONE', 'FAILED'].some(f => existsSync(join(dir(id), f)))); i++) await sleep(100);
    const end = id => ['DONE', 'FAILED'].filter(f => existsSync(join(dir(id), f))).map(f => `${f} ${readFileSync(join(dir(id), f), 'utf8').split(' · ')[0]}`)[0];
    assert.deepEqual(ids.map(end), ['DONE exit 0', 'DONE exit 0', 'DONE exit 0', 'FAILED exit 3', 'FAILED exit 143', 'FAILED exit 143', 'DONE exit 0', 'FAILED exit 143', 'FAILED exit 143'], 'a job its timeout stopped fails, even when it exits 0 on the SIGTERM');
    for (const id of ['s1', 's2']) {
      assert.ok(!alive(Number(readFileSync(join(dir(id), 'out/stray'), 'utf8'))), `${id}: the job ended with its SIGTERM-proof child still running`);
      assert.match(readFileSync(join(dir(id), 'run.log'), 'utf8'), /SIGKILL to 1 processes/);
    }
    assert.match(readFileSync(join(dir('t1'), 'run.log'), 'utf8'), /timeout after 0\.02 min: SIGTERM/);
    assert.ok(statSync(join(dir('k1'), 'FAILED')).mtimeMs - signalled < 10000, 'a SIGTERM to the runner reaches its job at once, not with the SIGKILL 15 s later');
    const t = Object.fromEntries(['g1', 'g2', 'g3'].map(id => [id, JSON.parse(readFileSync(join(dir(id), 'out/t.json'), 'utf8'))]));
    assert.ok(t.g1.t0 < t.g2.t1 && t.g2.t0 < t.g1.t1, 'two gpu jobs run at once');
    assert.ok(t.g3.t0 >= Math.min(t.g1.t1, t.g2.t1), 'a third gpu job waits for a free gpu slot');
    assert.deepEqual([t.g1.cwd, t.g2.cwd].sort(), ['gpu-0', 'gpu-1'].map(s => realpathSync(join(slots, s))), 'two gpu jobs, two slots');
    assert.ok([t.g1.cwd, t.g2.cwd].includes(t.g3.cwd), 'the third reuses one');
    assert.equal(t.g3.junk, false, 'the slot was reset between jobs');
    assert.equal(readlinkSync(join(t.g3.cwd, 'films')), join(repo, 'films'), 'the reset slot has its films link back');
    const board = cli('status');
    assert.equal(board.status, 0, board.stderr);
    assert.match(board.stdout, /^groups {2}gpu 0\/2 · cpu 0\/3 · light 0\/2$/m);
    assert.match(board.stdout, /RUNNING 0/);
    assert.match(board.stdout, /f1 {2}cpu {2}FAILED exit 3/);
  } finally {
    const gone = new Promise(r => daemon.exitCode !== null ? r() : daemon.once('exit', r));
    spawnSync('pueue', ['shutdown'], { env });
    daemon.kill();
    await gone;
    rmSync(box, { recursive: true, force: true, maxRetries: 5 });
  }
}

test('jobs run through pueued: a group runs its limit at once, every job ends DONE or FAILED, {out} and slots hold; the control fails', { skip: !bin && 'pueued is not on PATH (brew install pueue): this runs on the Mac Pro', timeout: 120000 }, async () => {
  const box = mkdtempSync(join(tmpdir(), 'projob-mutants-'));
  try {
    const noClean = mutant(join(box, 'b'), "['clean', '-ffdxq'], ", '');
    const [real, b] = await Promise.allSettled([scenario(SELF), scenario(noClean)]);
    assert.equal(real.status, 'fulfilled', real.reason?.stack);
    assert.match(String(b.reason?.message), /the slot was reset between jobs/, 'control: a reset without git clean must fail');
  } finally { rmSync(box, { recursive: true, force: true }); }
});
