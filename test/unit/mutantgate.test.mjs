// tier: heavy (~5 s)
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { noGitEnv } from '../../tools/run/git-env.mjs';
import { changedLines, importers, isCheck, norm, statementLines, verdict } from '../../tools/run/mutantgate.mjs';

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

test('a helper reached only through the file its test imports is covered by that test', () => {
  const root = two({}, { 'tools/run/util.mjs': 'export function big(v) { return v > 3; }\n',
    'tools/run/main.mjs': "import { big } from './util.mjs';\nexport const check = v => big(v) ? 'bad' : 'ok';\n",
    'test/unit/main.test.mjs': "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { check } from '../../tools/run/main.mjs';\ntest('m', () => { assert.equal(check(4), 'bad'); assert.equal(check(3), 'ok'); });\n" });
  try {
    const r = run(root);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /util\.mjs ran: 1 killed/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a token-identical reformat split across lines is not a changed line', () => {
  const OLDF = "export function check(v) {\n  if (v > 3) return 'bad';\n  return 'ok';\n}\n";
  const root = two({ 'tools/run/f.mjs': OLDF }, { 'tools/run/f.mjs': OLDF.replace("if (v > 3) return 'bad';", "if (v > 3)\n    return 'bad';") });
  const real = two({ 'tools/run/f.mjs': OLDF }, { 'tools/run/f.mjs': OLDF.replace("if (v > 3) return 'bad';", "if (v > 3)\n    return 'worse';") });
  try {
    assert.deepEqual(lines(root), {});
    assert.deepEqual(lines(real), { 'tools/run/f.mjs': [2, 3] });
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(real, { recursive: true, force: true }); }
});

test('a line removed in one hunk does not cancel the same line added in another', () => {
  const body = Array.from({ length: 12 }, (_, i) => `export const k${i} = ${i};`);
  const OLDF = ['export const moved = 1;', ...body, 'export const end = 0;'].join('\n') + '\n';
  const NEWF = [...body, 'export const end = 0;', 'export const moved = 1;'].join('\n') + '\n';
  const root = two({ 'tools/run/f.mjs': OLDF }, { 'tools/run/f.mjs': NEWF });
  try {
    assert.deepEqual(lines(root), { 'tools/run/f.mjs': [14] });
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('an arrow expression body on its own line is an executable line', () => {
  assert.deepEqual([...statementLines('export const f = v =>\n  v > 1;\n').keys()].sort(), [1, 2]);
});

test('a timed-out mutant is not a kill, and a timed-out clean test is named', () => {
  const m = (outcome, line) => ({ at: `tools/run/f.mjs:${line}`, op: 'compare', from: '>', to: '>=', tests: ['test/unit/f.test.mjs'], outcome });
  const pass = [{ file: 'test/unit/f.test.mjs', baseline: 'pass' }];
  const timedOut = verdict([{ gate: 'tools/run/f.mjs', state: 'ran', killed: 0, tests: pass, mutants: [m('timeout', 2)] }]);
  assert.match(timedOut.faults.join('\n'), /tools\/run\/f\.mjs {2}its tests \(test\/unit\/f\.test\.mjs\) kill none of its 1 mutants \(1 timed out, not counted as a kill\)/);
  assert.deepEqual(verdict([{ gate: 'tools/run/f.mjs', state: 'ran', killed: 1, tests: pass, mutants: [m('killed', 2), m('timeout', 3)] }]).faults, []);
  const slow = verdict([{ gate: 'tools/run/f.mjs', state: 'no passing tests', killed: 0, tests: [{ file: 'test/unit/f.test.mjs', baseline: 'slow' }], mutants: [] }], { 'tools/run/f.mjs': [2] });
  assert.match(slow.faults.join('\n'), /f\.mjs:2 {2}no test runs this changed line \(its tests did not pass clean: test\/unit\/f\.test\.mjs timed out\)/);
});

test('importers follows relative imports through shared helpers, and skips missing or outside paths', () => {
  const root = two({}, { 'tools/run/util.mjs': 'export const u = 1;\n',
    'tools/run/a.mjs': "import { u } from './util.mjs';\nexport const a = u;\n",
    'tools/run/b.mjs': "import { u } from './util.mjs';\nimport './gone.mjs';\nexport const b = u;\n",
    'test/unit/ab.test.mjs': "import '../../tools/run/a.mjs';\nimport '../../tools/run/b.mjs';\nimport '../../../outside.mjs';\n" });
  try {
    assert.deepEqual(importers(root, 'test/unit'), { 'tools/run/a.mjs': ['test/unit/ab.test.mjs'], 'tools/run/util.mjs': ['test/unit/ab.test.mjs'], 'tools/run/b.mjs': ['test/unit/ab.test.mjs'] });
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('importers is a full closure per test file: a cycle hides nothing', () => {
  const root = two({}, { 'tools/run/a.mjs': "import './b.mjs';\nimport './c.mjs';\n", 'tools/run/b.mjs': "import './a.mjs';\n", 'tools/run/c.mjs': 'export const c = 1;\n',
    'test/unit/t1.test.mjs': "import '../../tools/run/a.mjs';\n", 'test/unit/t2.test.mjs': "import '../../tools/run/b.mjs';\n" });
  try {
    const by = importers(root, 'test/unit');
    for (const f of ['a', 'b', 'c']) assert.deepEqual(by[`tools/run/${f}.mjs`], ['test/unit/t1.test.mjs', 'test/unit/t2.test.mjs'], f);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('the audit runs in a git worktree, so a test that reads git passes as it does in CI, and the worktree is removed', () => {
  const root = two({}, { 'tools/run/g.mjs': "import { execFileSync } from 'node:child_process';\nexport const tracked = () => execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\\n').filter(Boolean);\nexport const big = v => v > 3;\n",
    'test/unit/g.test.mjs': "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { big, tracked } from '../../tools/run/g.mjs';\ntest('g', () => { assert.ok(tracked().includes('tools/run/g.mjs')); assert.equal(big(4), true); assert.equal(big(3), false); });\n" });
  try {
    const r = run(root);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(execFileSync('git', ['worktree', 'list'], { cwd: root, env: noGitEnv(), encoding: 'utf8' }).trim().split('\n').length, 1, 'the worktree is gone');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a line run only by a test file that also has a failing test still counts as run', () => {
  const root = two({}, { 'tools/run/h.mjs': 'export function h(v) {\n  return v + 1;\n}\n',
    'test/unit/h.test.mjs': "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { h } from '../../tools/run/h.mjs';\ntest('runs', () => assert.equal(h(1), 2));\ntest('broken elsewhere', () => assert.fail('unrelated'));\n" });
  try {
    const r = run(root);
    assert.doesNotMatch(r.stdout, /h\.mjs:2 {2}no test runs/, r.stdout);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('uncommitted test changes count: a modified, an untracked and a deleted test file', () => {
  const imp = "import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { big, check, spare } from '../../styles/stick-man/tools/gates/toy.mjs';\n";
  const root = two({}, { 'styles/stick-man/tools/gates/toy.mjs': `${GATE}export const spare = v => v < 1;\n`,
    'test/unit/weak.test.mjs': `${imp}test('w', () => { check(10); spare(0); });\n`,
    'test/unit/good.test.mjs': `${imp}test('g', () => assert.equal(check(10).ok, false));\n` });
  try {
    rmSync(join(root, 'test/unit/weak.test.mjs'));
    writeFileSync(join(root, 'test/unit/good.test.mjs'), `${imp}test('g', () => { assert.equal(check(10).ok, false); assert.equal(check(3).ok, true); assert.equal(check(0).faults.length, 0); });\n`);
    writeFileSync(join(root, 'test/unit/extra.test.mjs'), `${imp}test('e', () => { assert.equal(spare(-5), true); assert.equal(big(100), false); assert.equal(big(101), true); });\n`);
    const r = run(root);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(r.stdout, /toy\.mjs:4 /, 'the modified test kills the boundary mutant');
    assert.match(r.stdout, /toy\.mjs:7 {2}compare: `<` -> `<=` {2}\(test\/unit\/extra\.test\.mjs still pass\)/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
