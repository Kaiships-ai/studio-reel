import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { noGitEnv } from '../../tools/run/git-env.mjs';
import { checkBody, tables } from '../../tools/run/prbody.mjs';

const CHANGES = '## What changes\n\n| Situation | main | this PR |\n|---|---|---|\n| a push | takes 12 min | takes 3 s |\n\n- `tools/run/x.mjs`: the new thing\n';
const EVIDENCE = '## Live evidence\n\n| | main | this PR |\n|---|---|---|\n| frame 40 | ![a](https://x/a.png) | ![b](https://x/b.png) |\n';
const TESTS = '## Tests\n\n| Check | Result |\n|---|---|\n| node --test test/unit/x.test.mjs | pass 4 |\n';
const NOT = 'Not covered: the Windows path\n';
const good = (...parts) => ['The problem in two lines.\n', CHANGES, NOT, ...parts, TESTS].join('\n');
const DOCS = ['docs/notes.md'], LOOK = ['styles/stick-man/engine/cast.js'];

test('a body with every part passes, for a docs change and for a look change with evidence', () => {
  assert.deepEqual(checkBody(good(), DOCS), { ok: true, missing: [] });
  assert.deepEqual(checkBody(good(EVIDENCE), LOOK), { ok: true, missing: [] });
  assert.equal(checkBody(good('## Live evidence\n\n| | main | this PR |\n|---|---|---|\n'), LOOK).ok, false, 'a table with no row is not evidence');
  assert.equal(checkBody(good('## Live evidence (main vs this PR)\n\n![a](https://x/a.png)\n'), LOOK).ok, true, 'a heading may carry more words, an image alone counts');
});

test('each missing part fails with its own message, naming the section and how to fix it', () => {
  const none = checkBody('just words', DOCS);
  assert.equal(none.ok, false);
  assert.equal(none.missing.length, 3);
  assert.match(none.missing[0], /^missing "## What changes": .*\| Situation \| main \| this PR \|/);
  assert.match(none.missing[1], /^missing "Not covered:"/);
  assert.match(none.missing[2], /^missing "## Tests": .*\| Check \| Result \|/);
  const one = (body, re) => assert.match(checkBody(body, DOCS).missing.join('\n'), re);
  one(good().replace(CHANGES, '## What changes\n\nit changes things\n'), /"## What changes" has no table with a main column and a this PR column/);
  one(good().replace('| Situation | main | this PR |', '| Situation | before | after |'), /"## What changes" has no table/);
  one(good().replace('| a push | takes 12 min | takes 3 s |\n', ''), /"## What changes" has no table.*at least one row/);
  one(good().replace(NOT, ''), /missing "Not covered:"/);
  one(good().replace(TESTS, '## Tests\n\nI ran them\n'), /"## Tests" has no `\| Check \| Result \|` table/);
  one(good().replace('| Check | Result |', '| Name | Output |'), /"## Tests" has no/);
});

test('a look change needs ## Live evidence with an image or a table, and the message names the path and the tool', () => {
  const r = checkBody(good(), LOOK);
  assert.equal(r.ok, false);
  assert.equal(r.missing.length, 1);
  assert.match(r.missing[0], /^missing "## Live evidence": this PR changes styles\/stick-man\/, add a main \| this PR frame grid \(node tools\/run\/prmedia\.mjs/);
  for (const f of ['kit/env.mjs', 'core/job.mjs', 'tools/run/projob-web.mjs']) assert.equal(checkBody(good(), [f]).ok, false, `${f} needs live evidence`);
  for (const f of ['docs/a.md', 'tools/run/x.mjs', 'test/unit/a.test.mjs', 'release/build.mjs']) assert.equal(checkBody(good(), [f]).ok, true, `${f} needs none`);
  assert.equal(checkBody(good('## Live evidence\n\nlooks fine\n'), LOOK).ok, false, 'words alone are not evidence');
});

test('a template left as it is, or with a TODO line, fails and names the line', () => {
  const template = readFileSync(join(ROOT, '.github/PULL_REQUEST_TEMPLATE.md'), 'utf8');
  const r = checkBody(template, DOCS);
  assert.equal(r.ok, false);
  assert.match(r.missing[0], /still has a line from the template: "TODO: the problem in two lines/);
  assert.equal(checkBody(`${good()}\nTODO: later\n`, DOCS).ok, false);
  assert.equal(checkBody(`${good()}\n<!-- TODO: ignored inside a comment -->\n`, DOCS).ok, true, 'comments are not part of the body');
});

test('the template has the parts the check wants, so filling it in is enough', () => {
  const template = readFileSync(join(ROOT, '.github/PULL_REQUEST_TEMPLATE.md'), 'utf8');
  const filled = template.replace(/Root cause: .*\n/, '').replaceAll('TODO', 'done');
  const r = checkBody(filled, LOOK);
  assert.deepEqual(r, { ok: true, missing: [] }, r.missing.join('\n'));
});

test('tables reads a header, a rule and its rows; a line with no rule under it is no table', () => {
  assert.deepEqual(tables('| a | b |\n|---|:-:|\n| 1 | 2 |\n| 3 | 4 |\ntext\n| x |\n'), [{ head: ['a', 'b'], rows: [['1', '2'], ['3', '4']] }]);
  assert.deepEqual(tables('| a | b |\n| 1 | 2 |\n'), []);
});

test('the CLI reads --body-file against the diff of a real repository; exit 1 lists every missing part', () => {
  const dir = mkdtempSync(join(tmpdir(), 'prbody-')), git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, env: noGitEnv(), encoding: 'utf8' });
  try {
    git('init', '-q', '-b', 'main'); writeFileSync(join(dir, 'a.md'), 'a'); git('add', '.'); git('commit', '-qm', 'a'); git('checkout', '-qb', 'pr');
    writeFileSync(join(dir, 'b.md'), 'b'); git('add', '.'); git('commit', '-qm', 'b');
    const run = body => { writeFileSync(join(dir, 'body.txt'), body); return spawnSync(process.execPath, [join(ROOT, 'tools/run/prbody.mjs'), '--base', 'main', '--body-file', join(dir, 'body.txt')], { cwd: dir, encoding: 'utf8', env: noGitEnv() }); };
    const ok = run(good());
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stdout, /^✓ PR description/);
    const bad = run('nothing');
    assert.equal(bad.status, 1);
    assert.equal(bad.stdout.match(/^✗ /gm).length, 3);
    assert.equal(spawnSync(process.execPath, [join(ROOT, 'tools/run/prbody.mjs')], { cwd: dir, encoding: 'utf8' }).status, 64, 'no body and no PR: usage');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the CLI reads the body of a pull request with gh at run time, not from an event payload', () => {
  assert.match(readFileSync(join(ROOT, 'tools/run/prbody.mjs'), 'utf8'), /execFileSync\('gh', \['api', `repos\/\$\{o\.repo\}\/pulls\/\$\{o\.pr\}`, '--jq', '\.body'\]/);
});

test('"## What changed" and a "## Not covered" heading are accepted; the word TODO in prose is not a placeholder', () => {
  const body = good().replace('## What changes', '## What changed').replace(NOT, '## Not covered\n\nthe Windows path\n');
  assert.deepEqual(checkBody(body, DOCS), { ok: true, missing: [] });
  assert.equal(checkBody(`${good()}\nThe old TODO list is gone.\n`, DOCS).ok, true, 'prose may name a TODO');
  assert.equal(checkBody(good().replace('takes 3 s', 'TODO: fill'), DOCS).ok, false, 'a cell that starts with TODO is a placeholder');
});

test('an HTML comment opener inside a code span does not eat the sections up to a later comment closer', () => {
  const body = ['Why.\n', CHANGES, '| Situation | main | this PR |\n|---|---|---|\n| strip | `<!--` ate it | fixed |\n', '## Tests\n\n| Check | Result |\n|---|---|\n| x | pass |\n', 'Not covered: nothing\n', '<!-- greptile_summary -->\nsummary --> text\n<!-- end -->\n'].join('\n');
  assert.deepEqual(checkBody(body, DOCS), { ok: true, missing: [] });
  assert.deepEqual(checkBody('Why.\n\n```\n<!--\n```\n\n' + good() + '\n<!-- x -->\n', DOCS), { ok: true, missing: [] }, 'a fence is left alone too');
  assert.equal(checkBody(good('<!--\n## Tests\n-->\n').replace(TESTS, ''), DOCS).ok, false, 'a comment that runs over a heading is not removed');
  assert.equal(checkBody(good() + '\n<!-- hidden\nTODO\n-->\n', DOCS).ok, true, 'a real comment is still dropped');
});
