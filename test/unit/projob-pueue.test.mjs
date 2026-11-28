import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { cleanEnv } from '../../tools/run/projob.mjs';

const SELF = join(ROOT, 'tools/run/projob.mjs');
const bin = (process.env.PATH || '').split(delimiter).map(d => join(d, 'pueued')).find(existsSync);
const STAMP = `const fs = require('fs'), out = process.argv[1], t0 = Date.now(), junk = fs.existsSync('junk.txt');
fs.writeFileSync('junk.txt', 'left by the last job');
setTimeout(() => { fs.writeFileSync(out + '/t.json', JSON.stringify({ t0, t1: Date.now(), junk, cwd: process.cwd() })); process.exit(Number(process.argv[2] || 0)); }, Number(process.argv[3] || 600));`;

test('jobs run through pueued: an exclusive job runs alone, every job ends DONE or FAILED, {out} and slots hold', { skip: !bin && 'pueued is not on PATH (brew install pueue): this runs on the Mac Pro', timeout: 60000 }, async () => {
  const box = mkdtempSync(join(tmpdir(), 'projob-')), repo = join(box, 'repo'), slots = join(box, 'slots');
  const env = { ...cleanEnv(), PATH: `${dirname(bin)}${delimiter}${process.env.PATH}`, PUEUE_CONFIG_PATH: join(box, 'pueue.yml'), PRO_CHECKOUT: repo, PRO_WORKTREES: slots };
  mkdirSync(repo); mkdirSync(join(box, 'run'));
  const git = (...a) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: repo, env, encoding: 'utf8' }).stdout.trim();
  git('init', '-q'); writeFileSync(join(repo, 'README'), 'x'); git('add', '.'); git('commit', '-qm', 'x');
  const sha = git('rev-parse', 'HEAD');
  writeFileSync(env.PUEUE_CONFIG_PATH, `shared:\n  pueue_directory: ${box}/state\n  runtime_directory: ${box}/run\n  unix_socket_path: ${box}/run/pueue.sock\ndaemon:\n  callback: "'${process.execPath}' '${SELF}' done {{ id }}"\n`);
  const daemon = spawn(bin, [], { env, stdio: 'ignore' });
  const cli = (...a) => spawnSync(process.execPath, [SELF, ...a], { env, encoding: 'utf8' });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  try {
    for (let i = 0; i < 50 && !existsSync(join(box, 'run/pueue.sock')); i++) await sleep(100);
    const set = cli('setup');
    assert.equal(set.status, 0, set.stderr);
    assert.doesNotMatch(set.stdout, /WARNING/, 'the callback is configured');
    assert.ok(['gpu-0', 'gpu-1', 'cpu-2', 'light-7', 'exclusive-0'].every(s => existsSync(join(slots, s, 'README'))), 'setup made every slot');
    const add = (id, kind, args, ...more) => { const r = cli('add', '--id', id, '--kind', kind, '--sha', sha, '--film', '_kit', ...more, '--', process.execPath, '-e', STAMP, '{out}', ...args); assert.equal(r.status, 0, r.stderr); };
    add('g1', 'gpu', ['0', '1500']);
    await sleep(300);
    add('x1', 'exclusive', ['0', '300']);
    add('g2', 'gpu', ['0', '100']);
    add('f1', 'cpu', ['3', '100']);
    add('t1', 'light', ['0', '60000'], '--timeout', '0.02');
    assert.match(cli('add', '--id', 'g1', '--kind', 'gpu', '--sha', sha, '--film', '_kit', '--', 'true').stderr, /id g1 is taken/);
    const dir = id => join(repo, 'films/_kit/jobs', id), ids = ['g1', 'x1', 'g2', 'f1', 't1'];
    for (let i = 0; i < 200 && !ids.every(id => ['DONE', 'FAILED'].some(f => existsSync(join(dir(id), f)))); i++) await sleep(100);
    const end = id => ['DONE', 'FAILED'].filter(f => existsSync(join(dir(id), f))).map(f => `${f} ${readFileSync(join(dir(id), f), 'utf8').split(' · ')[0]}`)[0];
    assert.deepEqual(ids.map(end), ['DONE exit 0', 'DONE exit 0', 'DONE exit 0', 'FAILED exit 3', 'FAILED exit 143']);
    assert.match(readFileSync(join(dir('t1'), 'run.log'), 'utf8'), /timeout after 0\.02 min[\s\S]*SIGTERM/);
    const t = Object.fromEntries(['g1', 'x1', 'g2', 'f1'].map(id => [id, JSON.parse(readFileSync(join(dir(id), 'out/t.json'), 'utf8'))]));
    for (const id of ['g1', 'g2', 'f1']) assert.ok(t[id].t1 <= t.x1.t0 || t[id].t0 >= t.x1.t1, `${id} ran beside the exclusive job`);
    assert.ok(t.g2.t0 >= t.x1.t1, 'a gpu job added after the exclusive one waits for it');
    assert.equal(t.g2.cwd, t.g1.cwd, 'g2 borrowed the slot g1 had');
    assert.equal(t.g2.junk, false, 'the slot was reset between jobs');
    const board = cli('status');
    assert.equal(board.status, 0, board.stderr);
    assert.match(board.stdout, /exclusive 0\/1 paused/);
    assert.match(board.stdout, /RUNNING 0/);
    assert.match(board.stdout, /f1 {2}cpu {2}FAILED exit 3/);
    assert.doesNotMatch(board.stdout, /settle/, 'ctl tasks stay off the board');
  } finally {
    spawnSync('pueue', ['shutdown'], { env });
    daemon.kill();
    rmSync(box, { recursive: true, force: true });
  }
});
