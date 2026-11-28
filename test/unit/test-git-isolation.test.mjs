import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runFiles } from '../tier.mjs';
import { noGitEnv, preflightEnv } from '../../tools/run/git-env.mjs';

const clean = noGitEnv();
const CARELESS = `import test from 'node:test'; import { execFileSync } from 'node:child_process'; import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os'; import { join } from 'node:path';
test('commits in a temp dir without clearing GIT_*', () => {
  const d = mkdtempSync(join(tmpdir(), 'careless-'));
  execFileSync('git', ['init', '-q'], { cwd: d });
  execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'one'], { cwd: d });
});`;

test('the test runner hides the hook\'s GIT_DIR, so a careless test commits only in its temp dir', async () => {
  const box = mkdtempSync(join(tmpdir(), 'git-iso-')), repo = join(box, 'repo'), fixture = join(box, 'careless.test.mjs');
  const git = (...a) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: repo, env: clean, encoding: 'utf8' }).stdout.trim();
  mkdirSync(repo); git('init', '-q'); git('commit', '-q', '--allow-empty', '-m', 'base');
  writeFileSync(fixture, CARELESS);
  const saved = { GIT_DIR: process.env.GIT_DIR, NODE_TEST_CONTEXT: process.env.NODE_TEST_CONTEXT };
  process.env.GIT_DIR = join(repo, '.git');
  delete process.env.NODE_TEST_CONTEXT;   // with it, a nested node --test skips its files
  try {
    const [r] = await runFiles([fixture], { jobs: 1, root: box });
    assert.match(r.out, /pass 1\b/, r.out);
    assert.equal(git('rev-list', '--count', 'HEAD'), '1', 'no commit reached the repository');
    const control = spawnSync(process.execPath, ['--test', fixture], { cwd: box, env: process.env, encoding: 'utf8' });
    assert.match(control.stdout, /pass 1\b/, control.stdout);
    assert.equal(git('rev-list', '--count', 'HEAD'), '2', 'control: the same test with GIT_DIR left set commits into the repository');
  } finally {
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    rmSync(box, { recursive: true, force: true });
  }
});

const CONFIGURED = `import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
test('git in a temp repo has no core.worktree', () => {
  const d = mkdtempSync(join(tmpdir(), 'configured-'));
  execFileSync('git', ['init', '-q'], { cwd: d });
  assert.equal(spawnSync('git', ['config', '--get-all', 'core.worktree'], { cwd: d, encoding: 'utf8' }).stdout, '');
});`;

test('a push\'s git -c core.worktree=... never reaches a test\'s git; control: it does without the runner', async () => {
  const box = mkdtempSync(join(tmpdir(), 'git-cfg-')), fixture = join(box, 'configured.test.mjs');
  writeFileSync(fixture, CONFIGURED);
  const pushed = { GIT_CONFIG_PARAMETERS: "'core.worktree'='/elsewhere'", GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.worktree', GIT_CONFIG_VALUE_0: '/elsewhere2' };
  const saved = Object.fromEntries([...Object.keys(pushed), 'NODE_TEST_CONTEXT'].map(k => [k, process.env[k]]));
  Object.assign(process.env, pushed);
  delete process.env.NODE_TEST_CONTEXT;
  try {
    const [r] = await runFiles([fixture], { jobs: 1, root: box });
    assert.match(r.out, /pass 1\b/, r.out);
    const control = spawnSync(process.execPath, ['--test', fixture], { cwd: box, env: process.env, encoding: 'utf8' });
    assert.match(control.stdout, /fail 1\b/, 'control: the same test with the push\'s config left set sees core.worktree');
  } finally {
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
    rmSync(box, { recursive: true, force: true });
  }
});

test('noGitEnv keeps only how git reaches origin; preflightEnv also keeps the push\'s git -c config', () => {
  const locate = Object.fromEntries(['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY', 'GIT_COMMON_DIR', 'GIT_PREFIX', 'GIT_QUARANTINE_PATH', 'GIT_CONFIG_GLOBAL', 'GIT_EXEC_PATH'].map(k => [k, '/x']));
  const transport = { GIT_SSH: '/s', GIT_SSH_COMMAND: 'ssh -i k', GIT_ASKPASS: '/a', HOME: '/h' };
  const config = { GIT_CONFIG_PARAMETERS: "'core.hooksPath'='/abs'", GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: '/abs' };
  assert.deepEqual(noGitEnv({ ...locate, ...transport, ...config }), transport);
  assert.deepEqual(preflightEnv({ ...locate, ...transport, ...config }), { ...transport, ...config });
});
