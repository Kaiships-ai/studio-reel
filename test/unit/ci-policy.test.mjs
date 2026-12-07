// The CI policy, pinned: a PR runs `checks` and `gate (v2)` and nothing else; the merge queue adds the heavy files on four Linux
// legs; the install tests run for a v* tag and by hand; `gate (v2)` is the only check main requires. Actions minutes are a monthly
// budget on a private repo (macOS x10, Windows x2). These checks fail when a workflow change would spend them on every PR again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';

const WF = join(ROOT, '.github', 'workflows');
const read = f => readFileSync(join(WF, f), 'utf8');
const files = () => readdirSync(WF).filter(f => /\.ya?ml$/.test(f));
const section = (y, key) => (y.match(new RegExp(`^  ${key}:\\n((?:    .*\\n|\\s*\\n)*)`, 'm')) || [])[1] || '';
const job = (y, id) => (y.match(new RegExp(`^  ${id}:\\n((?: {4}.*\\n|\\s*\\n)*)`, 'm')) || [])[1] || '';
const on = y => y.slice(y.indexOf('\non:'), y.indexOf('\njobs:'));

test('a PR runs checks.yml only: its `checks` job and `gate (v2)`, on Linux; heavy never runs on a PR', () => {
  for (const f of files().filter(f => /^\s*pull_request:/m.test(read(f)))) assert.equal(f, 'checks.yml', `${f} runs on pull_request: move its job into checks.yml or give it another trigger`);
  const y = read('checks.yml'), pr = section(on(y).replace(/^\non:\n/, ''), 'pull_request');
  assert.match(pr, /branches: \[main, 'lane\/\*\*'\]/, 'PRs into main and lane/**');
  assert.doesNotMatch(pr, /paths(-ignore)?:/, 'no paths filter: the required check would never report on a PR outside it');
  assert.match(pr, /types: \[opened, synchronize, reopened, edited\]/, 'editing the body re-checks it');
  assert.doesNotMatch(y, /windows|macos/, 'checks.yml stays on Linux');
  assert.match(job(y, 'heavy'), /if: github\.event_name != 'pull_request'/, 'heavy is for the merge queue and by hand');
  assert.doesNotMatch(job(y, 'checks'), /\n {4}if:/, '`checks` runs on every event');
  assert.doesNotMatch(on(y), /schedule:/, 'checks.yml has no schedule: the nightly is gone, the merge queue runs the heavy files');
  assert.match(on(y), /merge_group:/);
  assert.match(on(y), /workflow_dispatch:/);
  assert.match(y, /cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}/, 'a newer push cancels the older PR run');
});

test('a bot edit or an edit that leaves the body alone runs in its own concurrency group, so it never cancels the push run, and is never skipped', () => {
  const y = read('checks.yml'), group = y.match(/\n {2}group: (.*)\n/)[1];
  assert.ok(group.includes("github.event.action == 'edited' && (github.event.sender.type == 'Bot' || !github.event.changes.body)) && '-edit'"), 'the edit group');
  assert.ok(!group.includes('edited') || group.indexOf("'-edit'") > group.indexOf('github.ref'), 'it extends the push group');
  assert.doesNotMatch(y, /github\.event\.action != 'edited'/, 'no job is skipped for an edit: a skipped gate (v2) would pass over a red one');
  assert.doesNotMatch(job(y, 'gate'), /\n {4}if:.*edited/);
});

test('`checks` runs every fast file and the whole check list, once each, with no pick by diff', () => {
  const checks = job(read('checks.yml'), 'checks');
  assert.equal(checks.match(/node test\/tier\.mjs fast/g).length, 1, 'one fast-tier step');
  assert.match(checks, /run: node test\/tier\.mjs fast --report "\$RUNNER_TEMP\/report-fast\.json"\n/);
  assert.doesNotMatch(read('checks.yml'), /--base "origin\/\$BASE"|tier\.mjs plan|reviewtier|slicecheck|heavy-all|test-all-os/, 'the selection machinery is gone');
  for (const cmd of ['node release/build.mjs --dry-run', 'node tools/typecheck/run.mjs', 'node tools/lint/run.mjs', 'node release/pack-guard.mjs', 'node .claude/skills/verify/check-coverage.mjs', 'node tools/run/prbody.mjs'])
    assert.ok(checks.includes(cmd), `checks runs ${cmd}`);
  for (const f of files()) assert.doesNotMatch(read(f), /node --test[^\n]*test\/unit/, `${f} runs test/unit with a raw glob, which puts heavy files back in the fast job`);
});

test('the merge queue runs every heavy file on eight Linux legs (by hand: 4, 8 or 10), one shallow checkout and no pick step', async () => {
  const { FAST, HEAVY, SPEED } = await import('../tier.mjs');
  assert.deepEqual(FAST, { fileSecs: 15, wallSecs: 120 }, 'the fast budget is pinned: loosening it is a reviewed change to this test');
  assert.deepEqual(SPEED, { refMs: 190, min: 1, max: 1.6 }, 'the speed scaling is pinned: a lower refMs or a higher max loosens the budget');
  assert.deepEqual(HEAVY, { fileSecs: 480, legSecs: 480, shards: 8, choices: [4, 8, 10] });
  const heavy = job(read('checks.yml'), 'heavy');
  assert.match(heavy, /runs-on: ubuntu-/);
  assert.doesNotMatch(heavy, /windows|macos/);
  const legs = n => '[' + Array.from({ length: n }, (_, i) => i + 1).join(',') + ']';
  const matrix = HEAVY.choices.filter(n => n !== HEAVY.shards).reverse().map(n => `inputs.legs == '${n}' && '${legs(n)}'`).concat(`'${legs(HEAVY.shards)}'`).join(' || ');
  assert.ok(heavy.includes(`leg: ${'$'}{{ fromJSON(${matrix}) }}`), 'the matrix has one leg per choice of the legs input, HEAVY.shards (the merge queue, which has no input) when none');
  assert.ok(heavy.includes("--shard ${{ matrix.leg }}/${{ inputs.legs || '" + HEAVY.shards + "' }} --report"), 'tier.mjs packs for the same N as the matrix');
  assert.ok(heavy.includes("name: heavy (${{ matrix.leg }}/${{ inputs.legs || '" + HEAVY.shards + "' }})"), 'the job name carries k/N, which cicomment reads');
  const input = on(read('checks.yml')).match(/workflow_dispatch:\n {4}inputs:\n {6}legs:\n((?: {8}.*\n)+)/)?.[1] ?? '';
  assert.match(input, /type: choice\n/);
  assert.ok(input.includes(`options: [${HEAVY.choices.map(n => `'${n}'`).join(', ')}]`), 'the choices are 4, 8, 10');
  assert.ok(input.includes(`default: '${HEAVY.shards}'`), 'the default is HEAVY.shards');
  assert.match(heavy, /fetch-depth: 1\n/, 'a heavy leg checks out one commit');
  assert.doesNotMatch(heavy, /--dry-run|steps\.pick|--base|--all|fetch-depth: 0/, 'a leg picks nothing: every heavy file runs');
});

test('`gate (v2)` needs checks and heavy, runs always, fails on anything but success or skipped, and is the one required check', () => {
  const y = read('checks.yml'), gate = job(y, 'gate');
  assert.match(gate, /name: gate \(v2\)\n/);
  assert.match(gate, /needs: \[checks, heavy\]\n/);
  assert.match(gate, /\n {4}if: \$\{\{ !cancelled\(\) \}\}\n/, 'a cancelled run (a new push, a body edit) neither goes red nor comments; always() would');
  assert.match(gate, /permissions:\n {6}contents: read\n {4}steps:/, 'the gate reads contents and nothing else');
  assert.match(gate, /ok\(\) \{ \[ "\$1" = success \] \|\| \[ "\$1" = skipped \]; \}/);
  assert.match(gate, /\[ "\$EVENT" != pull_request \] && \[ "\$HEAVY" != success \]/, 'in the queue and by hand a skipped heavy is not a pass');
  assert.deepEqual(JSON.parse(readFileSync(join(ROOT, '.github/required-checks.json'), 'utf8')).main, ['gate (v2)']);
  assert.equal(y.match(/^ {4}name: gate \(v2\)$/gm).length, 1, 'one job reports that name');
});

test('no job of checks.yml holds a write token: a PR controls that file, so a write permission there is a PR with write access', () => {
  const y = read('checks.yml');
  assert.doesNotMatch(y, /: write\b/, 'no permission is write');
  assert.doesNotMatch(y, /cicomment|pull-requests/, 'the comment writer is not in checks.yml');
  assert.doesNotMatch(job(y, 'gate'), /actions\/checkout|setup-node/, 'the gate runs no script, so it checks out nothing');
});

test('the one sticky comment is ci-comment.yml: on workflow_run only, from the default branch, for a finished pull_request run of this repository', () => {
  const y = read('ci-comment.yml');
  assert.match(on(y), /workflow_run:\n {4}workflows: \[checks\]\n {4}types: \[completed\]\n/);
  assert.doesNotMatch(on(y), /pull_request|push:|workflow_dispatch|merge_group|schedule:/, 'workflow_run is the only trigger');
  const j = job(y, 'comment');
  assert.match(j, /if: \$\{\{ github\.event\.workflow_run\.event == 'pull_request' && github\.event\.workflow_run\.conclusion != 'cancelled' && github\.event\.workflow_run\.head_repository\.full_name == github\.repository \}\}/);
  assert.match(j, /concurrency:\n {6}group: ci-comment-\$\{\{ github\.event\.workflow_run\.pull_requests\[0\]\.number \|\| github\.event\.workflow_run\.head_sha \}\}\n {6}cancel-in-progress: false\n/, 'one comment writer per PR at a time');
  assert.match(j, /permissions:\n {6}contents: read\n {6}pull-requests: write\n {6}actions: read\n/);
  assert.match(j, /actions\/checkout@v4\n {8}with:\n {10}ref: \$\{\{ github\.event\.repository\.default_branch \}\}\n/, 'the script is the default branch\'s');
  assert.match(j, /mkdir -p "\$\{\{ runner\.temp \}\}\/reports"[\s\S]*download-artifact@v4/, 'the reports folder exists before the download');
  assert.match(j, /download-artifact@v4[\s\S]*pattern: report-\*[\s\S]*run-id: \$\{\{ github\.event\.workflow_run\.id \}\}/, 'the reports of that run');
  assert.match(j, /node tools\/run\/cicomment\.mjs .*--run \$\{\{ github\.event\.workflow_run\.id \}\} --sha "\$\{\{ github\.event\.workflow_run\.head_sha \}\}"/);
  assert.doesNotMatch(j, /github\.event\.workflow_run\.head_branch/, 'the PR comes from the sha through the API, not from text the PR names');
  for (const name of ['report-checks', 'report-heavy-${{ matrix.leg }}']) assert.ok(read('checks.yml').includes(`name: ${name}`), `${name} is uploaded for the comment`);
});

test('install.yml runs for a v* tag and by hand, never on a PR, on all five machines', () => {
  const y = read('install.yml'), trigger = on(y);
  assert.match(trigger, /push:\n {4}tags: \['v\*'\]\n/);
  assert.match(trigger, /workflow_dispatch:/);
  assert.doesNotMatch(trigger, /pull_request|merge_group|schedule:|branches:/, 'no PR, no queue, no schedule, no branch push');
  assert.doesNotMatch(y, /^  changes:/m, 'the `changes` job and release/install-needed.mjs are gone');
  for (const m of ['ubuntu-24.04', 'windows-2025', 'macos-15', 'macos-15-intel']) assert.match(y, new RegExp(`os: ${m}\\b`), `${m} is in the matrix`);
  assert.equal(y.match(/- \{ os: /g).length, 5);
  assert.match(y, /cancel-in-progress: true/);
});

test('the weekly mutant run is advisory, on a schedule of its own, and no part of the gate', () => {
  const y = read('mutants-weekly.yml');
  assert.match(on(y), /schedule:\n\s+- cron: '0 3 \* \* 1'/, 'Monday 03:00 UTC');
  assert.doesNotMatch(on(y), /pull_request|merge_group|push:/);
  assert.match(y, /continue-on-error: true/);
  assert.match(y, /mutantgate\.mjs --base "\$base"/);
  assert.match(y, /7 days ago/);
  assert.match(y, /GITHUB_STEP_SUMMARY/);
  assert.doesNotMatch(read('checks.yml'), /mutantgate/, 'checks.yml and the gate do not run the mutant gate');
});

test('every job pins Node 22 and stays under the 10 minute cap that checks.yml keeps', () => {
  for (const f of files()) assert.equal((read(f).match(/uses: actions\/setup-node@v4/g) || []).length, (read(f).match(/uses: actions\/setup-node@v4\n\s+with:\n\s+node-version: 22\n/g) || []).length, `${f}: every setup-node pins node-version: 22`);
  for (const m of read('checks.yml').matchAll(/timeout-minutes: (\d+)/g)) assert.ok(+m[1] <= 10, `timeout-minutes ${m[1]} is over 10`);
});

test('no workflow line is a plain YAML value holding ": " (GitHub then drops the whole workflow and no check runs, 28/11)', () => {
  for (const f of files()) {
    let block = -1;
    for (const [i, line] of read(f).split('\n').entries()) {
      const indent = line.search(/\S/);
      if (block >= 0 && (indent > block || indent < 0)) continue;
      block = -1;
      const m = line.match(/^(\s*)(?:- )?[\w-]+: (.+)$/);
      if (!m) continue;
      if (/^[|>]/.test(m[2])) { block = m[1].length; continue; }
      assert.ok(/^['"{[]/.test(m[2]) || !m[2].includes(': '), `${f}:${i + 1} needs quotes: ${line.trim()}`);
    }
  }
});

test('every report upload overwrites: a rerun of failed jobs re-uploads the same artifact name in the same run', () => {
  const ups = read('checks.yml').split(/\n {6}- /).filter(s => /upload-artifact@v4/.test(s) && /name: report-/.test(s));
  assert.equal(ups.length, 2, 'report-checks and report-heavy-N');
  for (const u of ups) assert.match(u, /\n {10}overwrite: true\n/, u.split('\n')[0]);
});
