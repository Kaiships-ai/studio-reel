import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { noGitEnv } from '../../tools/run/git-env.mjs';
import { changedLines, isCheck } from '../../tools/run/mutantgate.mjs';

const TOOL = fileURLToPath(new URL('../../tools/run/mutantgate.mjs', import.meta.url));
const OLD = 'export const big = v => v > 100;\n';
const GATE = `${OLD}export function check(v) {
  const faults = [];
  if (v > 3) faults.push({ kind: 'over', v });
  return { ok: !faults.length, faults };
}
`;
const TEST = extra => `import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../styles/stick-man/tools/gates/toy.mjs';
test('toy', () => {
  assert.equal(check(10).ok, false);
  assert.equal(check(0).ok, true);${extra}
});
`;

function repo(testSrc, extra = '') {
  const root = mkdtempSync(join(tmpdir(), 'mutantgate-'));
  const git = (...a) => execFileSync('git', a, { cwd: root, env: noGitEnv(), stdio: 'pipe' });
  const put = (f, s) => { mkdirSync(join(root, f, '..'), { recursive: true }); writeFileSync(join(root, f), s); };
  git('init', '-q', '-b', 'main');
  put('styles/stick-man/tools/gates/toy.mjs', OLD);
  git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
  put('styles/stick-man/tools/gates/toy.mjs', GATE + extra);
  put('test/unit/toy.test.mjs', testSrc);
  put('kit/other.mjs', 'export const x = v => v > 1;\n');
  git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'change');
  return root;
}
const run = root => spawnSync(process.execPath, [TOOL, '--base', 'main~1', '--root', root, '--jobs', '1'], { encoding: 'utf8', env: noGitEnv(), timeout: 120000 });

test('only check sources count, and only their changed lines', () => {
  assert.deepEqual(['tools/run/x.mjs', 'test/tier.mjs', 'test/unit/a.test.mjs', 'kit/a.mjs', 'release/fixtures/a.mjs', 'tools/lint/a.js'].filter(isCheck), ['tools/run/x.mjs', 'test/tier.mjs']);
  const root = repo(TEST(''));
  try {
    assert.deepEqual(Object.entries(changedLines(root, 'main~1')).map(([f, s]) => [f, [...s]]), [['styles/stick-man/tools/gates/toy.mjs', [2, 3, 4, 5, 6]]]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a survivor on a changed line is a warning naming the control to add, not a failure', () => {
  const root = repo(TEST(''));
  try {
    const r = run(root);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /warning: mutants on changed lines/);
    assert.match(r.stdout, /styles\/stick-man\/tools\/gates\/toy\.mjs:4 {2}compare: `>` -> `>=`/);
    assert.match(r.stdout, /add a control case that fails when `>` becomes `>=`/);
    assert.doesNotMatch(r.stdout, /toy\.mjs:1 /, 'an unchanged line is not mutated');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a changed file whose tests kill none of its mutants fails', () => {
  const root = repo(TEST('').replace(/  assert[^\n]*\n/g, '  check(10); check(0);\n'));
  try {
    const r = run(root);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /gates\/toy\.mjs {2}its tests \(test\/unit\/toy\.test\.mjs\) kill none of its \d+ mutants/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a changed line no test runs fails, naming the line', () => {
  const root = repo(TEST('\n  assert.equal(check(3).ok, true);'), 'export const spare = v => v < 1;\n');
  try {
    const r = run(root);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /gates\/toy\.mjs:7 {2}no test runs this changed line/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('the same check with a control at the boundary passes with no warning', () => {
  const root = repo(TEST('\n  assert.equal(check(3).ok, true);'));
  try {
    const r = run(root);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /1 changed check files, \d+ killed, 0 survived, 0 no-coverage/);
    assert.doesNotMatch(r.stdout, /warning/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
