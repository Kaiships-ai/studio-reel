import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { noGitEnv } from '../../tools/run/git-env.mjs';

const LINT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tools/lint');
const git = (cwd, ...a) => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', env: noGitEnv() });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};
const write = (d, files) => { for (const [f, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), s); } };
const commit = (d, files) => { write(d, files); git(d, 'add', '-A'); git(d, 'commit', '-qm', 'x'); };

function repo(base = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'comments-lint-'));
  git(d, 'init', '-q', '-b', 'main');
  commit(d, { 'kit/a.mjs': 'export const a = 1;\n', 'test/unit/glob.test.mjs': "test('classic scripts share globals', () => {});\n", ...base });
  git(d, 'checkout', '-qb', 'work');
  return d;
}
const run = (d, script, ...a) => {
  const r = spawnSync(process.execPath, [path.join(LINT, script), ...a], { cwd: d, encoding: 'utf8', env: noGitEnv() });
  return { code: r.status, out: r.stdout + r.stderr };
};
const lint = d => run(d, 'comments.mjs', '--base', 'main');
const pending = d => JSON.parse(run(d, 'comments.mjs', '--base', 'main', '--pending').out);
const report = (d, extra = {}) => {
  const { id, keep } = pending(d);
  return { [`.reviews/comments/${id}.json`]: JSON.stringify({ comments: id, by: 'pstack:comment-sicko', session: 's1', findings: [],
    keep: keep.map(c => ({ file: c.file, text: c.text, why: 'kit/check-reel/src files load as classic scripts', check: 'test/unit/glob.test.mjs#classic scripts share globals' })), ...extra }) };
};
const WHY = 'export const b = 2;\n' + '// one global scope across these files\n';

for (const [name, line, reason] of [
  ['added narration', '// PR #12 moved the hip here', /narrates history/],
  ['a person', '// Kai wanted this brighter', /narrates history/],
  ['a dd/mm date', '// fixed on 03/12', /narrates history/],
  ['an ISO date', '// fixed on 2026-12-03', /a date/],
  ['a round', '// round 2 found this', /narrates history/],
  ['commented-out code', '// const old = 1;', /commented-out code/],
]) {
  test(`comments: ${name} fails outright`, () => {
    const d = repo();
    commit(d, { 'kit/b.mjs': `export const b = 2;\n${line}\n` });
    const r = lint(d);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, reason);
  });
}

test('comments: a new plain comment with no comment-sicko report fails as missing', () => {
  const d = repo();
  commit(d, { 'kit/b.mjs': WHY });
  const r = lint(d);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /missing: 1 new comment line/);
});

test('comments: a lint or type suppression needs a keep row like any comment', () => {
  for (const line of ['// oxlint-disable-next-line no-unused-vars', '// @ts-ignore', '// eslint-disable-line']) {
    const d = repo();
    commit(d, { 'kit/b.mjs': `${line}\nexport const b = 2;\n` });
    assert.match(lint(d).out, /missing: 1 new comment line/, line);
  }
});

test('comments: a kept why naming a real check passes', () => {
  const d = repo();
  commit(d, { 'kit/b.mjs': WHY });
  commit(d, report(d));
  const r = lint(d);
  assert.equal(r.code, 0, r.out);
});

test('comments: a keep row with a dead check pointer fails', () => {
  for (const check of ['test/unit/glob.test.mjs#nothing by this title', 'kit/a.mjs#gone', 'test/unit/none.test.mjs', 'kit/a.mjs:1', '~/x.mjs#a']) {
    const d = repo();
    commit(d, { 'kit/b.mjs': WHY });
    const r0 = report(d), [f] = Object.keys(r0), rep = JSON.parse(r0[f]);
    rep.keep[0].check = check;
    commit(d, { [f]: JSON.stringify(rep) });
    const r = lint(d);
    assert.equal(r.code, 1, `${check}: ${r.out}`);
    assert.match(r.out, /check /, check);
  }
});

test('comments: a stale report, judged for other comment lines, fails', () => {
  const d = repo();
  commit(d, { 'kit/b.mjs': WHY });
  commit(d, report(d));
  commit(d, { 'kit/b.mjs': `${WHY}// and a second line nobody judged\n` });
  const r = lint(d);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /stale: \.reviews\/comments\/\w+\.json judged other comment lines/);
});

test('comments: an open sicko finding, a missing why, a restated why or an uncommitted report fails', () => {
  const cases = [
    [{ findings: [{ kind: 'workaround', file: 'kit/b.mjs' }] }, /finding: .*workaround/],
    [{ session: '' }, /by: "pstack:comment-sicko" and the session/],
    [{ keep: [{ file: 'kit/b.mjs', text: 'one global scope across these files', why: '' }] }, /needs a why/],
    [{ keep: [{ file: 'kit/b.mjs', text: 'one global scope across these files', why: 'one global scope across these files' }] }, /restates/],
  ];
  for (const [extra, want] of cases) {
    const d = repo();
    commit(d, { 'kit/b.mjs': WHY });
    commit(d, report(d, extra));
    const r = lint(d);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, want);
  }
  const d = repo();
  commit(d, { 'kit/b.mjs': WHY });
  write(d, report(d));
  assert.match(lint(d).out, /missing/, 'only the committed report counts');
});

test('comments: directives, strings, untouched lines and files out of scope need no report', () => {
  const d = repo({ 'kit/old.mjs': '// an old comment stays until its line changes\nexport const o = 1;\n' });
  commit(d, {
    'kit/b.mjs': "// @ts-check\n/** @type {number} */\nexport const u = 'https://x.y/z' + \"//\" + `/* no */`;\nconst re = /\\/\\//;\nexport { re };\n",
    'kit/old.mjs': '// an old comment stays until its line changes\nexport const o = 2;\n',
    'test/fixtures/x.mjs': '// PR #1 a fixture\n',
    'docs/n.md': '// PR #1 in a doc\n',
  });
  const r = lint(d);
  assert.equal(r.code, 0, r.out);
});

test('comments: # comments in python and trailing // comments are read too', () => {
  const d = repo();
  commit(d, { 'tools/x.py': 'x = "#1"  # PR #40 did this\n', 'kit/c.mjs': 'export const c = 1;   // Kai asked\n' });
  const r = lint(d);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /tools\/x\.py:1/);
  assert.match(r.out, /kit\/c\.mjs:1/);
});

const MAX = 'tools/lint/slopscore.max.json', max = n => JSON.stringify({ total: n });
const slop = n => Array.from({ length: n }, (_, i) => `// PR #${10 + i} line\n`).join('') + 'export const s = 1;\nexport { s as t };\n';
test('slopscore: the total is a ratchet, it may only go down', () => {
  const ratchet = d => run(d, 'slopscore.mjs', '--ratchet');
  const d = repo({ [MAX]: max(2), 'styles/stick-man/s.mjs': slop(2), 'kit/use.mjs': "import { s } from '../styles/stick-man/s.mjs';\n" });
  git(d, 'branch', '-f', 'origin/main', 'main');
  assert.equal(ratchet(d).code, 0, ratchet(d).out);
  commit(d, { 'styles/stick-man/s.mjs': slop(3) });
  assert.match(ratchet(d).out, /slop score 3 is over 2/);
  commit(d, { [MAX]: max(3) });
  assert.match(ratchet(d).out, /raised from 2 to 3: the slop score may only go down/);
  commit(d, { [MAX]: max(2), 'styles/stick-man/s.mjs': slop(1) });
  assert.match(ratchet(d).out, /went down to 1: set total to 1/);
  commit(d, { [MAX]: max(1) });
  assert.equal(ratchet(d).code, 0, ratchet(d).out);
});
