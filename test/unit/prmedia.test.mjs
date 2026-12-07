// tools/run/prmedia.mjs: pictures reach the pr-media orphan branch of a remote without touching the current checkout, and the
// printed table points at them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { noGitEnv } from '../../tools/run/git-env.mjs';
import { plan, table } from '../../tools/run/prmedia.mjs';

const CLI = join(ROOT, 'tools/run/prmedia.mjs');

function rig() {
  const box = mkdtempSync(join(tmpdir(), 'prmedia-')), bare = join(box, 'remote.git'), work = join(box, 'work');
  const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, env: noGitEnv(), encoding: 'utf8' }).trim();
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bare], { env: noGitEnv() });
  execFileSync('git', ['init', '-q', '-b', 'main', work], { env: noGitEnv() });
  git(work, 'remote', 'add', 'origin', bare);
  writeFileSync(join(work, 'a.txt'), 'a'); git(work, 'add', '.'); git(work, 'commit', '-qm', 'a');
  writeFileSync(join(work, 'staged.txt'), 's'); git(work, 'add', 'staged.txt');
  const pic = (name, body) => { const f = join(box, name); writeFileSync(f, body); return f; };
  const run = (...args) => spawnSync(process.execPath, [CLI, '--repo', 'o/r', ...args], { cwd: work, encoding: 'utf8', env: noGitEnv() });
  return { box, bare, work, git, pic, run };
}

test('a dry run prints the table and pushes nothing; the checkout, index and branches stay as they were', () => {
  const { box, bare, work, git, pic, run } = rig();
  try {
    const before = { head: git(work, 'rev-parse', 'HEAD'), status: git(work, 'status', '--porcelain'), branches: git(work, 'branch', '--list') };
    const r = run('--dry-run', pic('shot-main.png', 'main frame'), pic('shot.png', 'pr frame'));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /^\| \| main \| this PR \|\n\|---\|---\|---\|\n\| shot \| !\[main\]\(https:\/\/raw\.githubusercontent\.com\/o\/r\/pr-media\/[0-9a-f]{12}\/main-1\.png\) \| !\[this PR\]\(https:\/\/raw\.githubusercontent\.com\/o\/r\/pr-media\/[0-9a-f]{12}\/pr-1\.png\) \|\n$/);
    assert.equal(git(bare, 'for-each-ref', 'refs/heads/pr-media'), '', 'nothing was pushed');
    assert.deepEqual({ head: git(work, 'rev-parse', 'HEAD'), status: git(work, 'status', '--porcelain'), branches: git(work, 'branch', '--list') }, before);
    assert.match(before.status, /A {2}staged\.txt/, 'the staged file is still staged');
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('the first push makes an orphan branch holding the pictures; a second set stacks on it; the same set again adds nothing', () => {
  const { box, bare, work, git, pic, run } = rig();
  try {
    const m1 = pic('m1.png', 'main one'), p1 = pic('p1.png', 'pr one'), first = run(m1, p1);
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stderr, /pushed [0-9a-f]{8}/);
    const dir = /pr-media\/([0-9a-f]{12})\/main-1\.png/.exec(first.stdout)[1], tip1 = git(bare, 'rev-parse', 'refs/heads/pr-media');
    assert.equal(git(bare, 'rev-list', '--parents', '-n', '1', tip1).split(' ').length, 1, 'an orphan: the commit has no parent');
    assert.equal(git(bare, 'show', `pr-media:${dir}/main-1.png`), 'main one');
    assert.equal(git(bare, 'show', `pr-media:${dir}/pr-1.png`), 'pr one');
    const again = run(m1, p1);
    assert.equal(again.status, 0, again.stderr);
    assert.match(again.stderr, /already there, nothing to push/);
    assert.equal(git(bare, 'rev-parse', 'refs/heads/pr-media'), tip1);
    const second = run(pic('m2.png', 'main two'), pic('p2.jpg', 'pr two'), m1, p1);
    assert.equal(second.status, 0, second.stderr);
    const tip2 = git(bare, 'rev-parse', 'refs/heads/pr-media');
    assert.equal(git(bare, 'rev-parse', `${tip2}^`), tip1, 'the second set stacks on the first');
    assert.equal(git(bare, 'ls-tree', '-r', '--name-only', tip2).split('\n').filter(f => f.startsWith(dir)).length, 2, 'the first set is still there');
    assert.match(second.stdout, /pr-media\/[0-9a-f]{12}\/pr-1\.jpg/);
    assert.equal(git(work, 'branch', '--list'), '* main', 'no pr-media branch in the checkout');
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('bad input is refused before any git runs: an odd count, a missing file, a file that is no picture', () => {
  const { box, bare, pic, run } = rig();
  try {
    const png = pic('a.png', 'x');
    for (const [args, re] of [[[png], /give pairs/], [[png, join(box, 'nope.png')], /no such file/], [[png, pic('b.txt', 'x')], /not a picture/], [[], /give pairs/]]) {
      const r = run('--dry-run', ...args);
      assert.equal(r.status, 1, args.join(' '));
      assert.match(r.stderr, re);
    }
    assert.equal(execFileSync('git', ['for-each-ref'], { cwd: bare, encoding: 'utf8', env: noGitEnv() }), '');
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('plan and table: the same pictures give the same folder, a pair is a row, the URL names the repository and the branch', () => {
  const box = mkdtempSync(join(tmpdir(), 'prmedia-plan-'));
  try {
    const f = (n, b) => { writeFileSync(join(box, n), b); return join(box, n); }, a = f('a.png', '1'), b = f('b.png', '2');
    assert.equal(plan([a, b]).dir, plan([a, b]).dir);
    assert.notEqual(plan([a, b]).dir, plan([b, a]).dir);
    const p = plan([a, b]);
    assert.deepEqual(p.entries.map(e => e.path), [`${p.dir}/main-1.png`, `${p.dir}/pr-1.png`]);
    assert.match(table(p.rows, 'Kaiships-ai/studio-reel'), /https:\/\/raw\.githubusercontent\.com\/Kaiships-ai\/studio-reel\/pr-media\//);
  } finally { rmSync(box, { recursive: true, force: true }); }
});
