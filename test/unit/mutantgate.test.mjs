// tier: heavy
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { noGitEnv } from '../../tools/run/git-env.mjs';
import { changedLines, isCheck, norm } from '../../tools/run/mutantgate.mjs';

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
function two(baseFiles, headFiles, drop = []) {
  const root = mkdtempSync(join(tmpdir(), 'mutantgate-'));
  const git = (...a) => execFileSync('git', a, { cwd: root, env: noGitEnv(), stdio: 'pipe' });
  const put = files => { for (const [f, s] of Object.entries(files)) { mkdirSync(join(root, f, '..'), { recursive: true }); writeFileSync(join(root, f), s); } };
  git('init', '-q', '-b', 'main');
  put({ 'README.md': 'x\n', ...baseFiles });
  git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
  for (const f of drop) rmSync(join(root, f));
  put(headFiles);
  git('add', '-A'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'change');
  return root;
}
const lines = root => Object.fromEntries(Object.entries(changedLines(root, 'main~1')).map(([f, s]) => [f, [...s]]));
const run = (root, env = {}) => spawnSync(process.execPath, [TOOL, '--base', 'main~1', '--root', root, '--jobs', '1'], { encoding: 'utf8', env: { ...noGitEnv(), ...env }, timeout: 120000 });

test('only check sources count, and only their changed lines', () => {
  assert.deepEqual(['tools/run/x.mjs', 'test/tier.mjs', 'test/unit/a.test.mjs', 'kit/a.mjs', 'release/fixtures/a.mjs', 'tools/lint/a.js'].filter(isCheck), ['tools/run/x.mjs', 'test/tier.mjs']);
  const root = repo(TEST(''));
  try {
    assert.deepEqual(Object.entries(changedLines(root, 'main~1')).map(([f, s]) => [f, [...s]]), [['styles/stick-man/tools/gates/toy.mjs', [2, 3, 4, 5, 6]]]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a survivor on a changed line is a warning naming the control to add, not a failure', () => {
  const root = repo(TEST('')), summary = join(root, 'summary.md');
  try {
    const r = run(root, { GITHUB_STEP_SUMMARY: summary });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /warning: mutants on changed lines/);
    assert.match(readFileSync(summary, 'utf8'), /### Mutant gate warnings[\s\S]*toy\.mjs:4 {2}compare/);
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

test('a new check with no mutable site and no test fails on its unrun line', () => {
  const root = two({}, { 'styles/stick-man/tools/gates/rows.mjs': 'export function check(rows){ return rows.map(r=>r.name).filter(Boolean).length; }\nexport function spare(rows){ return rows.length; }\n' });
  try {
    const r = run(root);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /gates\/rows\.mjs:1 {2}no test runs this changed line \(no test file imports or spawns/);
    assert.match(r.stdout, /gates\/rows\.mjs:2 {2}no test runs/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('the same check with a test that calls it passes', () => {
  const root = two({}, { 'styles/stick-man/tools/gates/rows.mjs': 'export function check(rows){ return rows.map(r=>r.name).filter(Boolean).length; }\n',
    'test/unit/rows.test.mjs': "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { check } from '../../styles/stick-man/tools/gates/rows.mjs';\ntest('rows', () => assert.equal(check([{ name: 'a' }, {}]), 1));\n" });
  try {
    const r = run(root);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a renamed and edited check is checked under its new name', () => {
  const root = two({ 'styles/stick-man/tools/gates/toy.mjs': GATE }, { 'styles/stick-man/tools/gates/toy2.mjs': GATE.replace('v > 3', 'v > 4') }, ['styles/stick-man/tools/gates/toy.mjs']);
  try {
    assert.ok(lines(root)['styles/stick-man/tools/gates/toy2.mjs']?.includes(4), JSON.stringify(lines(root)));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a comment-only or whitespace-only edit is not a changed line; a real edit next to it is', () => {
  const head = GATE.replace("if (v > 3) faults.push({ kind: 'over', v });", "if (v > 3)  faults.push({ kind: 'over', v }); // over the limit")
    .replace('  const faults = [];', '  const faults = [];\n  // a new comment').replace('return { ok', 'return  { ok');
  const root = two({ 'styles/stick-man/tools/gates/toy.mjs': GATE }, { 'styles/stick-man/tools/gates/toy.mjs': head });
  const real = two({ 'styles/stick-man/tools/gates/toy.mjs': GATE }, { 'styles/stick-man/tools/gates/toy.mjs': head.replace('v > 3', 'v >= 3') });
  try {
    assert.deepEqual(lines(root), {});
    assert.deepEqual(lines(real), { 'styles/stick-man/tools/gates/toy.mjs': [5] });
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(real, { recursive: true, force: true }); }
});

test('a check whose only test fails clean is unrun, and says why', () => {
  const root = repo(TEST('\n  assert.equal(check(3).ok, false);'));
  try {
    const r = run(root);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /toy\.mjs:\d+ {2}no test runs this changed line \(its tests did not pass clean: test\/unit\/toy\.test\.mjs fail\)/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a changed check that does not parse fails', () => {
  const root = two({}, { 'tools/run/bad.mjs': 'export const x = ;\n' });
  try {
    const r = run(root);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /tools\/run\/bad\.mjs {2}does not parse/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('no changed check passes at once; no --base is a usage error', () => {
  const root = two({}, { 'kit/other.mjs': 'export const x = v => v > 1;\n' });
  try {
    const r = run(root);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /mutantgate: 0 changed check files/);
    assert.equal(spawnSync(process.execPath, [TOOL], { encoding: 'utf8', timeout: 20000 }).status, 2);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('norm drops comments and spaces, and falls back to text on a line that does not tokenize', () => {
  assert.equal(norm('if (a)  b(); // c'), norm('if (a) b();'));
  assert.notEqual(norm('if (a) b();'), norm('if (a) c();'));
  assert.equal(norm('const s = `a  /* x */ b'), 'consts=`ab');
});
