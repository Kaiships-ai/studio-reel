import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makerEnv, makerArgs, unguardedSpawns, NO_PUSH } from '../../styles/stick-man/tools/run/maker.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NO_LOGIN = /gh auth login|set the GH_TOKEN environment variable/;
const clean = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

test('a maker cannot push: every GitHub push URL is rewritten to one git cannot reach (control: the env makers ran with before)', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'maker-git-')), env = clean();
  execFileSync('git', ['init', '-q', d], { env }); execFileSync('git', ['-C', d, 'remote', 'add', 'origin', 'https://github.com/o/r.git'], { env });
  const pushUrl = e => execFileSync('git', ['-C', d, 'remote', 'get-url', '--push', 'origin'], { env: e, encoding: 'utf8' }).trim();
  assert.equal(pushUrl(env), 'https://github.com/o/r.git', 'control');
  assert.equal(pushUrl(makerEnv(env)), `${NO_PUSH}o/r.git`);
  const p = spawnSync('git', ['-C', d, 'push', 'origin', 'HEAD'], { env: makerEnv(env), encoding: 'utf8', timeout: 20000 });
  assert.notEqual(p.status, 0); assert.match(p.stderr, /no-push|remote helper|not a git command|unable to find/i);
  fs.rmSync(d, { recursive: true, force: true });
});

test('a maker has no GitHub login: gh finds no token for a call (control: a token in the env gh sends)', { skip: spawnSync('gh', ['--version']).status !== 0 && 'no gh here' }, () => {
  const env = { ...clean(), GH_TOKEN: 'ghp_fake' }, call = e => spawnSync('gh', ['api', 'user'], { env: e, encoding: 'utf8', timeout: 20000 });
  assert.doesNotMatch(call(env).stderr, NO_LOGIN, 'control');
  const m = call(makerEnv(env)); assert.notEqual(m.status, 0); assert.match(m.stderr, NO_LOGIN);
});

test('every headless maker spawn goes through makerArgs and makerEnv, never bypassPermissions (control: the spawn PR #288 came from)', () => {
  const run = path.join(ROOT, 'styles/stick-man/tools/run');
  for (const f of fs.readdirSync(run).filter(f => f.endsWith('.mjs'))) assert.deepEqual(unguardedSpawns(fs.readFileSync(path.join(run, f), 'utf8')), [], f);
  const before = "      const cmd = [claude, '-p', '--model', 'opus', '--output-format', 'json', '--permission-mode', 'bypassPermissions', brief];\n      const m = spawnSync(cmd[0], cmd.slice(1), { cwd: ROOT, encoding: 'utf8' });";
  assert.deepEqual(unguardedSpawns(before), [2]);
  const A = makerArgs('/make-prop x'); assert.ok(!A.includes('bypassPermissions')); assert.equal(A[A.indexOf('--permission-mode') + 1], 'acceptEdits');
  assert.ok(A.includes('Bash(gh:*)') && A.includes('Bash(git push:*)')); assert.equal(A.at(-1), '/make-prop x');
});
