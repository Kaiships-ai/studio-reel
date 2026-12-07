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

test('comments: a quote inside a regex literal does not hide the comment after it', () => {
  const d = repo();
  commit(d, { 'tools/p/a.mjs': [
    "const re = /'/; // fixed in PR 123 after Kai asked",
    'const r2 = /"/g; // used to be a loop',
    "const t = x.replace(/[`]/g, ''); // Kai wants",
    'const s = a / 2; // PR 77',
    'export { re, r2, t, s };',
  ].join('\n') + '\n' });
  const r = lint(d);
  assert.equal(r.code, 1, r.out);
  for (const n of [1, 2, 3, 4]) assert.match(r.out, new RegExp(`tools/p/a\\.mjs:${n}: .*narrates history`), `line ${n}`);
});

test('comments: html, css, yml, jsx, tsx and packs/ or .github/ files are read, case and lookalikes folded', () => {
  const d = repo();
  commit(d, {
    'styles/stick-man/x.html': '<p>x</p>\n<!-- PR 278 -->\n<script>\nconst q = /"/; // KAI\n</script>\n<style>\na { content: "/*"; } /* round two */\n</style>\n',
    'kit/s.css': 'a { color: red; } /* changed 3 Dec */\n',
    '.github/workflows/x.yml': 'on:\n  push: "#1" # P​R 278\n',
    'packs/x/z.mjs': 'export const z = 1; // Kаi\n',
    'kit/v.jsx': "export const v = <p>it's // text</p>; // kai asked\n",
    'kit/w.tsx': 'export const w = <T,>(a: T): T => a; // round 2 found this\n',
  });
  const r = lint(d);
  assert.equal(r.code, 1, r.out);
  for (const at of ['styles/stick-man/x.html:2', 'styles/stick-man/x.html:4', 'styles/stick-man/x.html:7', 'kit/s.css:1',
    '.github/workflows/x.yml:2', 'packs/x/z.mjs:1', 'kit/v.jsx:1', 'kit/w.tsx:1']) assert.match(r.out, new RegExp(`${at.replace(/\./g, '\\.')}: .*narrates history`), at);
  assert.doesNotMatch(r.out, /text/, 'jsx text is not a comment');
});

test('comments: ratios, dated urls, "round 2 of", "no longer than" and "C1 cache" are not narration', () => {
  const d = repo();
  commit(d, { 'kit/b.mjs': ['// ratio 16/9 and 1/2 of 2/3', '// https://x.dev/2026-12-03/a', '// round 2 of the loop',
    '// no longer than 5 px', '// see C1 cache', 'export const b = 2;'].join('\n') + '\n' });
  const r = lint(d);
  assert.equal(r.code, 1, r.out);
  assert.doesNotMatch(r.out, /narrates|a date/);
  assert.match(r.out, /missing: 5 new comment line/);
  assert.match(r.out, /or delete those lines/);
});

test('comments: a js file oxc cannot parse fails as "cannot parse", it is not read by the old scanner', () => {
  const d = repo();
  commit(d, { 'tools/p/b.mjs': "const a = 1 +;\nconst re = /'/; // PR 9 Kai\n", 'styles/stick-man/p.html': '<script>\nconst a = 1 +;\n</script>\n' });
  const r = lint(d);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /cannot parse tools\/p\/b\.mjs: /);
  assert.match(r.out, /cannot parse styles\/stick-man\/p\.html: /);
});

test('comments: fractions after by/after/before/from-to, lowercase may, kai paths, `kai` and Greek and are not narration; real narration still fails', () => {
  const d = repo();
  commit(d, { 'kit/b.mjs': ['// by 3/4 of it', '// after 1/2 s', '// from 2/3 to 3/4 turn', '// before 12/12', '// on 1 may be set',
    '// the kai/engine path', '// the `kai` style', '// see kai.json', '// ΚΑΙ και', 'export const b = 2;'].join('\n') + '\n' });
  let r = lint(d);
  assert.doesNotMatch(r.out, /narrates|a date/, r.out);
  assert.match(r.out, /missing: 9 new comment line/);
  const e = repo();
  commit(e, { 'kit/b.mjs': ['// fixed on 3/12', '// since 3/12', '// from 3/12', '// on 3 May', '// Kai said so', '// Kai. then', '// round 2 found it', 'export const b = 2;'].join('\n') + '\n' });
  r = lint(e);
  for (const n of [1, 2, 3, 4, 5, 6, 7]) assert.match(r.out, new RegExp(`kit/b\\.mjs:${n}: .*narrates history`), `line ${n}`);
});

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

test('comments: a report judged for other lines no longer blocks; the line nobody judged fails with its file and text', () => {
  const d = repo();
  commit(d, { 'kit/b.mjs': WHY });
  commit(d, report(d));
  commit(d, { 'kit/b.mjs': `${WHY}// and a second line nobody judged\n` });
  const r = lint(d);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /missing: 1 new comment line/);
  assert.match(r.out, /kit\/b\.mjs:3: "and a second line nobody judged"/);
  assert.doesNotMatch(r.out, /one global scope/, 'the judged line is not named');
});

test('comments: a branch whose added lines are a subset of an existing report passes, as main moves on', () => {
  const d = repo();
  commit(d, { 'kit/b.mjs': `${WHY}// a second line\n`, 'kit/c.mjs': 'export const c = 1;\n// third line\n' });
  commit(d, report(d));
  assert.equal(lint(d).code, 0);
  git(d, 'branch', '-f', 'main', 'work');
  git(d, 'checkout', '-q', 'main');
  commit(d, { 'kit/m.mjs': 'export const m = 1;\n' });
  git(d, 'checkout', '-q', 'work');
  git(d, 'merge', '-q', '--no-edit', 'main');
  commit(d, { 'kit/d.mjs': 'export const dd = 1;\n' });
  const r = lint(d);
  assert.equal(r.code, 0, r.out);
  assert.equal(pending(d).keep.length, 0);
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
    'tools/h.mjs': '#!/usr/bin/env node\nexport const h = 1;\n',
    'test/fixtures/x.mjs': '// PR #1 a fixture\n',
    'docs/n.md': '// PR #1 in a doc\n',
    'test/unit/timed.test.mjs': '// tier: heavy (~30 s)\nexport const t = 1;\n',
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

test('comments: a merge_group run reads its base from the event, not the stale origin/main', () => {
  const d = repo();
  git(d, 'branch', 'origin/main', 'main');
  git(d, 'checkout', '-q', 'main');
  commit(d, { 'kit/queued.mjs': 'export const q = 1; // PR #40 did this\n' });
  const queued = git(d, 'rev-parse', 'HEAD').trim();
  git(d, 'checkout', '-q', 'work');
  git(d, 'merge', '-q', '--no-edit', 'main');
  const event = path.join(d, '.git', 'event.json');
  fs.writeFileSync(event, JSON.stringify({ merge_group: { base_sha: queued } }));
  const go = env => {
    const r = spawnSync(process.execPath, [path.join(LINT, 'comments.mjs')], { cwd: d, encoding: 'utf8', env: { ...noGitEnv(), GITHUB_BASE_REF: '', GITHUB_EVENT_NAME: '', GITHUB_EVENT_PATH: '', ...env } });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  const old = go({});
  assert.equal(old.code, 1, `control: without the event the stale origin/main blames this branch: ${old.out}`);
  assert.match(old.out, /kit\/queued\.mjs:1/);
  const fixed = go({ GITHUB_EVENT_NAME: 'merge_group', GITHUB_EVENT_PATH: event });
  assert.equal(fixed.code, 0, fixed.out);
  const pr = go({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_EVENT_PATH: event });
  assert.equal(pr.code, 1, 'a pull_request run keeps origin/main');
});

test('comments: two reports keep the same line and the earlier one is broken: the sound later one covers it', () => {
  const d = repo();
  commit(d, { 'kit/b.mjs': WHY });
  const [[f, body]] = Object.entries(report(d));
  const sound = JSON.parse(body);
  const broken = { ...sound, comments: '0000000000000000', findings: ['something is a workaround'], session: '' };
  commit(d, { [f]: body, '.reviews/comments/0000000000000000.json': JSON.stringify(broken) });
  const r = lint(d);
  assert.equal(r.code, 0, r.out);
  commit(d, { [f]: JSON.stringify({ ...sound, findings: ['open'] }) });
  const bad = lint(d);
  assert.equal(bad.code, 1, 'with every report broken the line still fails');
  assert.match(bad.out, /finding|needs by/);
});

test('comments: a report whose keep row has a dead check is not sound, so a later valid report wins; alone it still fails', () => {
  const d = repo();
  commit(d, { 'kit/b.mjs': WHY });
  const [[f, body]] = Object.entries(report(d));
  const good = JSON.parse(body), dead = { ...good, comments: '0000000000000000', keep: good.keep.map(k => ({ ...k, check: 'kit/a.mjs#gone' })) };
  commit(d, { [f]: body, '.reviews/comments/0000000000000000.json': JSON.stringify(dead) });
  assert.equal(lint(d).code, 0, 'the valid report covers the line');
  commit(d, { [f]: JSON.stringify({ ...good, keep: dead.keep }) });
  const r = lint(d);
  assert.equal(r.code, 1, 'no valid report covers it');
  assert.match(r.out, /check /);
});

test('comments: a report whose check points at a folder is not sound and does not stop a later valid report', () => {
  const d = repo();
  commit(d, { 'kit/b.mjs': WHY });
  const [[f, body]] = Object.entries(report(d));
  const good = JSON.parse(body), dir = { ...good, comments: '0000000000000000', keep: good.keep.map(k => ({ ...k, check: 'kit#missing' })) };
  commit(d, { [f]: body, '.reviews/comments/0000000000000000.json': JSON.stringify(dir) });
  assert.equal(lint(d).code, 0, 'the valid report covers the line');
  commit(d, { [f]: JSON.stringify({ ...good, keep: dir.keep }) });
  const r = lint(d);
  assert.equal(r.code, 1, 'no valid report covers it');
  assert.match(r.out, /check /);
});
