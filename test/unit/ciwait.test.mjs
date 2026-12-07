// tools/run/ciwait.mjs stops with the right reason, and every required check can report on every PR and in a
// merge queue (02/12: `changes` lived in a path-filtered workflow, so #260 sat BLOCKED with every check green).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXIT, judge, remoteSha, stale } from '../../tools/run/ciwait.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const REQ = JSON.parse(readFileSync(join(ROOT, '.github/required-checks.json'), 'utf8')).main;
const T = Date.parse('2026-12-02T11:40:00Z'), SHA = '11877bb8aa', MIN = 60000;
const pr = (o = {}) => ({ state: 'OPEN', headRefOid: SHA, baseRefName: 'main', mergeable: 'MERGEABLE', ...o });
const run = (name, conclusion = 'success', at = '2026-12-02T11:35:00Z') => ({ name, check_suite: { id: 1 }, status: conclusion ? 'completed' : 'in_progress', conclusion, started_at: '2026-12-02T11:30:00Z', html_url: `https://x/${encodeURIComponent(name)}` , completed_at: at });
const wf = (name, status = 'completed', at = '2026-12-02T11:35:00Z') => ({ name, workflow_id: 7, check_suite_id: 1, status, created_at: '2026-12-02T11:29:00Z', updated_at: at });
const checksWf = ['checks'];
// A PR whose checks job is green while the one required check never ran, because its workflow filtered the PR out.
const pr260 = { pr: pr(), checkRuns: checksWf.map(n => run(n)), statuses: [], runs: [wf('checks')] };
const at = (now, since = T - 10 * MIN) => ({ now, since, graceMs: 3 * MIN });

test('judge: #260, a required check that never started, stops NEVER_STARTED and names it', () => {
  const v = judge(pr260, REQ, at(T));
  assert.equal(v.stop, 'NEVER_STARTED');
  assert.match(v.why, /required check `gate \(v2\)` never started/);
  assert.equal(judge(pr260, REQ, at(Date.parse('2026-12-02T11:35:30Z'))).stop, null, 'a run that finished seconds ago may still queue a job');
});

test('judge: green, red, pending, conflict, closed, reruns, no runs', () => {
  const all = { ...pr260, checkRuns: [...pr260.checkRuns, run('gate (v2)')], runs: [wf('checks')] };
  assert.equal(judge(all, REQ, at(T)).stop, 'GREEN');
  assert.equal(judge({ ...all, checkRuns: [...all.checkRuns, run('clean-install (pro)', 'skipped')] }, REQ, at(T)).stop, 'GREEN', 'skipped counts as passed');
  const red = judge({ ...all, checkRuns: [run('checks'), run('gate (v2)', 'failure')] }, REQ, at(T));
  assert.equal(red.stop, 'RED'); assert.match(red.why, /`gate \(v2\)` failed https:\/\/x\/gate%20\(v2\)/);
  const rerun = { ...all, checkRuns: [run('gate (v2)', 'failure'), { ...run('gate (v2)'), started_at: '2026-12-02T11:38:00Z' }, run('checks')] };
  assert.equal(judge(rerun, REQ, at(T)).stop, 'GREEN', 'the latest run of a name wins');
  const pend = { ...all, checkRuns: [run('checks'), run('gate (v2)', null)], runs: [wf('checks', 'in_progress', '2026-12-02T11:39:00Z')] };
  assert.equal(judge(pend, REQ, at(T)).stop, null);
  assert.equal(judge({ ...pend, checkRuns: [...pend.checkRuns, run('x', 'failure')] }, REQ, at(T)).stop, null, 'a failed check that is not required does not stop the wait');
  assert.equal(judge({ ...pr260, pr: pr({ mergeable: 'CONFLICTING' }) }, REQ, at(T)).stop, 'CONFLICT');
  assert.equal(judge({ ...pr260, pr: pr({ state: 'MERGED' }) }, REQ, at(T)).stop, 'CLOSED');
  const none = { pr: pr(), checkRuns: [], statuses: [], runs: [] };
  assert.equal(judge(none, REQ, at(T, T - 2 * MIN)).stop, null, 'inside the grace Actions may still start');
  assert.match(judge(none, REQ, at(T, T - 4 * MIN)).why, /no workflow run for 11877bb8 after 4\.0 min/);
  assert.equal(judge({ ...none, pr: pr({ baseRefName: 'KineBeo/sp-accept' }) }, [], at(T, T - 4 * MIN)).stop, 'NEVER_STARTED', 'a stacked PR whose base runs no CI');
  assert.equal(judge({ ...pr260, checkRuns: [run('a'), run('b')] }, [], at(T)).stop, 'GREEN', 'no required list: every check that ran counts');
});

// The control: the real CLI against a stand-in gh serving #260, with a hard timeout far above what it should take.
const cli = (fixture, ...args) => cliIn(mkdtempSync(join(tmpdir(), 'ciwait-')), fixture, ...args);
const cliIn = (dir, fixture, ...args) => {
  const f = join(dir, 'fx.json');
  writeFileSync(f, JSON.stringify(fixture));
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [join(ROOT, 'tools/run/ciwait.mjs'), '260', '--every', '0.2', ...args], { encoding: 'utf8', timeout: 20000,
    env: { ...process.env, CIWAIT_GH: join(ROOT, 'test/fixtures/ciwait/fake-gh.mjs'), CIWAIT_FIXTURE: f, TMPDIR: dir } });
  return { ...r, secs: (Date.now() - t0) / 1000 };
};
const served = (snap, updated) => ({ 'pr view': snap.pr, 'check-runs': { check_runs: snap.checkRuns }, '/status': { statuses: [] },
  'actions/runs': { workflow_runs: snap.runs.map(r => ({ ...r, updated_at: updated })) }, 'rules/branches/main': [] });

test('control: the CLI on #260 stops NEVER_STARTED (exit 2) within its timeout, the required list from the file', () => {
  const r = cli(served(pr260, '2026-12-02T11:35:00Z'), '--timeout', '0.25');
  assert.equal(r.status, EXIT.NEVER_STARTED, r.stdout + r.stderr);
  assert.match(r.stdout, /^STOP NEVER_STARTED: required check `gate \(v2\)` never started/);
  assert.ok(r.secs < 10, `took ${r.secs} s`);
});

test('control: a run that never ends stops TIMEOUT (exit 3) at the hard timeout and says what is pending', () => {
  const snap = { ...pr260, checkRuns: [run('checks', null)], runs: [wf('checks', 'in_progress')] };
  const r = cli(served(snap, new Date().toISOString()), '--timeout', '0.02');
  assert.equal(r.status, EXIT.TIMEOUT, r.stdout + r.stderr);
  assert.match(r.stdout, /^STOP TIMEOUT: 0\.02 min and still waiting on gate \(v2\) \(not started\)/);
  assert.ok(r.secs < 10, `took ${r.secs} s`);
});

test('--slice: a call returns PENDING (exit 7) inside its slice; the next call keeps the first call\'s clock', () => {
  const snap = { ...pr260, checkRuns: [run('checks', null)], runs: [wf('checks', 'in_progress')] };
  const dir = mkdtempSync(join(tmpdir(), 'ciwait-')), fx = served(snap, new Date().toISOString());
  const a = cliIn(dir, fx, '--slice', '0.03', '--timeout', '5');
  assert.equal(a.status, EXIT.PENDING, a.stdout + a.stderr);
  assert.match(a.stdout, /^STOP PENDING: waiting on gate \(v2\) \(not started\); call again/);
  assert.ok(a.secs < 8, `took ${a.secs} s`);
  const b = cliIn(dir, fx, '--slice', '0.03', '--timeout', '0.001');
  assert.equal(b.status, EXIT.TIMEOUT, 'the second call times out on the clock the first call started');
});

test('--slice: a clock left from an hour ago (a rerun of failed jobs) starts afresh, never an instant TIMEOUT', () => {
  const snap = { ...pr260, checkRuns: [run('checks', null)], runs: [wf('checks', 'in_progress')] };
  const dir = mkdtempSync(join(tmpdir(), 'ciwait-')), hour = Date.now() - 60 * MIN;
  writeFileSync(join(dir, `ciwait-Kaiships-ai-studio-reel-260-${SHA}.json`), JSON.stringify({ since: hour, last: hour }));
  const r = cliIn(dir, served(snap, new Date().toISOString()), '--slice', '0.03', '--timeout', '5');
  assert.equal(r.status, EXIT.PENDING, r.stdout + r.stderr);
});

test('a timeout that is not a number is refused (exit 64), never a wait with no end', () => {
  for (const v of ['abc', '0', 'Infinity']) assert.equal(cli({}, '--timeout', v).status, 64, `--timeout ${v}`);
  assert.equal(cli({}, '--slice', 'Infinity').status, 64);
});

test('control: gh failing every poll stops GH_ERROR (exit 6), never hangs', () => {
  const r = cli({}, '--timeout', '1');
  assert.equal(r.status, EXIT.GH_ERROR, r.stdout + r.stderr);
  assert.ok(r.secs < 10, `took ${r.secs} s`);
});

// Every required check must come from a job whose workflow runs on every PR (no paths filter) and in a merge queue.
const WF = join(ROOT, '.github/workflows');
export function unreportable(required, workflows) {
  const bad = [];
  for (const name of required) {
    const homes = Object.entries(workflows).filter(([, y]) => jobNames(y).includes(name));
    if (!homes.length) { bad.push(`${name}: no workflow has this job`); continue; }
    for (const [f, y] of homes) {
      const pr = (y.match(/^  pull_request:\n((?: {4}.*\n)*)/m) || [])[1];
      if (pr === undefined) bad.push(`${name}: ${f} does not run on pull_request`);
      else if (/^ {4}(paths|paths-ignore|branches-ignore):/m.test(pr)) bad.push(`${name}: ${f} filters pull_request by path, so a PR outside it never reports \`${name}\``);
      if (!/^  merge_group:/m.test(y)) bad.push(`${name}: ${f} has no merge_group trigger, so a merge queue would wait on it forever`);
    }
  }
  return bad;
}
// The check names a workflow's jobs report: `name:` (else the job id), each `${{ matrix.<k> }}` expanded from a literal
// `<k>: [..]` list in the job; a name built from any other expression is left out (it cannot be required by name).
const jobNames = y => [...y.slice(y.indexOf('\njobs:')).matchAll(/^  ([\w-]+):\n((?: {4}.*\n|\s*\n)*)/gm)].flatMap(([, id, body]) => {
  let names = [(body.match(/^ {4}name: (.*)$/m) || [])[1] ?? id];
  for (const [, k, list] of body.matchAll(/^ +(\w+): \[([^\]]*)\]$/gm))
    names = names.flatMap(n => n.includes(`\${{ matrix.${k} }}`) ? list.split(',').map(v => n.replaceAll(`\${{ matrix.${k} }}`, v.trim().replace(/^'|'$/g, ''))) : [n]);
  return names.filter(n => !n.includes('${{'));
});

test('every required check runs on every PR and in a merge queue', () => {
  const wfs = Object.fromEntries(readdirSync(WF).filter(f => /\.ya?ml$/.test(f)).map(f => [f, readFileSync(join(WF, f), 'utf8')]));
  assert.deepEqual(unreportable(REQ, wfs), []);
});

test('control: install.yml as it was before #266 (paths filter) is caught for `changes`', () => {
  const old = 'on:\n  pull_request:\n    branches: [main]\n    paths:\n      - \'kit/**\'\n  merge_group:\njobs:\n  changes:\n    runs-on: ubuntu-24.04\n';
  assert.deepEqual(unreportable(['changes'], { 'install.yml': old }), ['changes: install.yml filters pull_request by path, so a PR outside it never reports `changes`']);
  assert.match(unreportable(['changes'], { 'install.yml': old.replace(/    paths:\n.*\n/, '').replace('  merge_group:\n', '') })[0], /no merge_group trigger/);
  assert.match(unreportable(['nope'], { 'install.yml': old })[0], /no workflow has this job/);
  const wfs = Object.fromEntries(readdirSync(WF).filter(f => /\.ya?ml$/.test(f)).map(f => [f, readFileSync(join(WF, f), 'utf8')]));
  for (const typo of ['nonsense', 'heavy (9/4)', 'heavy (1/5)', 'chec']) assert.deepEqual(unreportable([typo], wfs), [`${typo}: no workflow has this job`], `${typo} is no check any workflow reports`);
});

test('CLI: while GitHub still shows the previous head, --sha makes it wait (PENDING) instead of judging the old head', () => {
  const fx = served({ ...pr260, checkRuns: [...pr260.checkRuns, run('gate (v2)')], runs: [wf('checks')] }, '2026-12-02T11:35:00Z');
  const r = cli(fx, '--timeout', '0.02', '--sha', 'cccccccc33');
  assert.equal(r.status, EXIT.TIMEOUT, r.stdout + r.stderr);
  assert.match(r.stdout, /waiting for GitHub to show it/);
  assert.equal(cli(fx, '--timeout', '1', '--sha', SHA).status, EXIT.GREEN, 'the shown head is the pushed one: judged as usual');
});

test('CLI: a stale head with --slice returns PENDING, not a verdict on the old head', () => {
  const fx = served({ ...pr260, checkRuns: [...pr260.checkRuns, run('gate (v2)')], runs: [wf('checks')] }, '2026-12-02T11:35:00Z');
  const r = cli(fx, '--slice', '0.5', '--sha', 'cccccccc33');
  assert.equal(r.status, EXIT.PENDING, r.stdout + r.stderr);
  assert.match(r.stdout, /^STOP PENDING: PR head is 11877bb8, pushed cccccccc/);
});

const NEW = 'b'.repeat(40);
const fakeGit = (dir, out, code = 0) => { const f = join(dir, 'git.mjs'); writeFileSync(f, `process.stdout.write(${JSON.stringify(out)}); process.exit(${code});`); return f; };

test('remoteSha: reads the branch from the remote, wherever it runs; null when it cannot', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ciwait-'));
  assert.equal(remoteSha('o/r', 'feat', fakeGit(dir, `${NEW}\trefs/heads/feat\n`)), NEW);
  assert.equal(remoteSha('o/r', 'feat', fakeGit(dir, '')), null, 'no such branch');
  assert.equal(remoteSha('o/r', 'feat', fakeGit(dir, 'x', 128)), null, 'git failed');
});

test('stale: only a different sha is stale; a short sha matches by prefix', () => {
  assert.equal(stale(SHA, null), false);
  assert.equal(stale(NEW, NEW.slice(0, 7)), false);
  assert.equal(stale(SHA, NEW), true);
});

const green = () => served({ ...pr260, checkRuns: [...pr260.checkRuns, run('gate (v2)')], runs: [wf('checks')] }, '2026-12-02T11:35:00Z');
const withGit = (fx, out, ...args) => { const dir = mkdtempSync(join(tmpdir(), 'ciwait-')), f = join(dir, 'fx.json'); writeFileSync(f, JSON.stringify(fx));
  return spawnSync(process.execPath, [join(ROOT, 'tools/run/ciwait.mjs'), '260', '--every', '0.2', ...args], { encoding: 'utf8', timeout: 20000,
    env: { ...process.env, CIWAIT_GH: join(ROOT, 'test/fixtures/ciwait/fake-gh.mjs'), CIWAIT_FIXTURE: f, CIWAIT_GIT: fakeGit(dir, out), TMPDIR: dir } }); };

test('CLI: the remote has a newer head than the PR shows: waits (off any branch), never judges the old head', () => {
  const r = withGit(green(), `${NEW}\trefs/heads/x\n`, '--slice', '0.5');
  assert.equal(r.status, EXIT.PENDING, r.stdout + r.stderr);
  assert.match(r.stdout, /PR head is 11877bb8, pushed bbbbbbbb/);
});

test('CLI: the remote head equals the PR head (a local ref could be older): judged, GREEN', () => {
  assert.equal(withGit(green(), `${SHA.padEnd(40, '0')}\trefs/heads/x\n`).status, EXIT.GREEN);
});

test('CLI: the remote cannot be read: warns and judges the PR head, no hang', () => {
  const r = withGit(green(), '');
  assert.equal(r.status, EXIT.GREEN, r.stdout + r.stderr);
  assert.match(r.stderr, /warning: cannot read/);
});

test('CLI: a closed or conflicting PR stops CLOSED or CONFLICT even when the head looks stale', () => {
  const closed = { ...green(), 'pr view': pr({ state: 'MERGED' }) }, conflict = { ...green(), 'pr view': pr({ mergeable: 'CONFLICTING' }) };
  assert.equal(withGit(closed, `${NEW}\trefs/heads/x\n`).status, EXIT.CLOSED);
  assert.equal(withGit(conflict, `${NEW}\trefs/heads/x\n`).status, EXIT.CONFLICT);
});

test('--sha: lowercased, at least 7 hex chars, else exit 64', () => {
  for (const bad of ['abc', 'zzzzzzzz']) assert.equal(cli(green(), '--sha', bad).status, 64, bad);
  assert.equal(cli(green(), '--sha', SHA.toUpperCase(), '--timeout', '1').status, EXIT.GREEN);
});

test('judge: an old red gate with a newer queued run for the same sha is PENDING, not RED; once that run ends the verdict stands', () => {
  const oldRed = { ...pr260, checkRuns: [run('checks'), run('gate (v2)', 'failure')], runs: [wf('checks')] };
  assert.equal(judge(oldRed, REQ, at(T)).stop, 'RED', 'with no newer run the red is final');
  const newer = { ...wf('checks', 'queued'), created_at: '2026-12-02T11:39:00Z' };
  const v = judge({ ...oldRed, runs: [wf('checks'), newer] }, REQ, at(T));
  assert.equal(v.stop, null);
  assert.match(v.why, /waiting on gate \(v2\)/);
  assert.equal(judge({ ...oldRed, runs: [wf('checks'), { ...newer, status: 'in_progress' }] }, REQ, at(T)).stop, null);
  assert.equal(judge({ ...oldRed, runs: [wf('checks'), { ...newer, status: 'completed' }] }, REQ, at(T)).stop, 'RED');
});

test('judge: a newer live run of ANOTHER workflow does not hide a red gate; one of the SAME workflow makes it pending', () => {
  const oldRed = { ...pr260, checkRuns: [run('checks'), run('gate (v2)', 'failure')], runs: [wf('checks')] };
  const newer = { ...wf('install', 'in_progress'), created_at: '2026-12-02T11:39:00Z' };
  assert.equal(judge({ ...oldRed, runs: [wf('checks'), { ...newer, workflow_id: 8, check_suite_id: 2 }] }, REQ, at(T)).stop, 'RED', 'a manual install run is another workflow');
  assert.equal(judge({ ...oldRed, runs: [wf('checks'), { ...newer, workflow_id: 7, check_suite_id: 3 }] }, REQ, at(T)).stop, null, 'a rerun of the same workflow replaces it');
});

test('judge: a gate cancelled because a newer run started (started_at stamped after the new run was created) is pending, then follows the new run', () => {
  const old = { ...wf('checks'), created_at: '2026-12-02T11:30:00Z' };
  const newer = { ...wf('checks', 'in_progress'), check_suite_id: 3, created_at: '2026-12-02T11:31:00Z' };
  const cancelled = { ...run('gate (v2)', 'cancelled'), started_at: '2026-12-02T11:32:00Z' };
  const snap = { ...pr260, checkRuns: [run('checks'), cancelled], runs: [old, newer] };
  const v = judge(snap, REQ, at(T));
  assert.equal(v.stop, null, 'the new run is live: pending, not RED');
  assert.match(v.why, /waiting on gate \(v2\)/);
  const gate3 = { ...run('gate (v2)'), check_suite: { id: 3 }, started_at: '2026-12-02T11:31:30Z' };
  const done = { ...snap, runs: [old, { ...newer, status: 'completed' }], checkRuns: [run('checks'), gate3, cancelled] };
  assert.equal(judge(done, REQ, at(T)).stop, 'GREEN', 'ordered by run, not by started_at: the new run green wins over the cancelled check');
  assert.equal(judge({ ...snap, runs: [old] }, REQ, at(T)).stop, 'RED', 'a cancelled gate with no newer run is RED');
});

test('judge: a re-run of failed jobs (same created_at, run_attempt 2 started later) makes the old red gate pending', () => {
  const first = { ...wf('checks'), created_at: '2026-12-02T11:30:00Z', run_started_at: '2026-12-02T11:30:00Z', run_attempt: 1 };
  const red = { ...pr260, checkRuns: [run('checks'), run('gate (v2)', 'failure')], runs: [first] };
  assert.equal(judge(red, REQ, at(T)).stop, 'RED');
  const again = { ...first, status: 'in_progress', run_attempt: 2, run_started_at: '2026-12-02T11:36:00Z' };
  assert.equal(judge({ ...red, runs: [again] }, REQ, at(T)).stop, null, 'attempt 2 is live: pending');
  assert.equal(judge({ ...red, runs: [{ ...again, status: 'completed' }] }, REQ, at(T)).stop, 'RED', 'once it ends the verdict stands');
});

test('judge: a red pull_request gate is not replaced by a newer workflow_dispatch run of checks on the same sha (it skips the PR-only steps)', () => {
  const prRun = { ...wf('checks'), event: 'pull_request', created_at: '2026-12-02T11:30:00Z' };
  const byHand = { ...wf('checks'), event: 'workflow_dispatch', check_suite_id: 3, created_at: '2026-12-02T11:36:00Z' };
  const gate3 = { ...run('gate (v2)'), check_suite: { id: 3 }, started_at: '2026-12-02T11:36:30Z' };
  const snap = { ...pr260, checkRuns: [run('checks'), run('gate (v2)', 'failure'), gate3], runs: [prRun, byHand] };
  assert.equal(judge(snap, REQ, at(T)).stop, 'RED', 'the newer green dispatch gate does not win');
  const live = { ...snap, checkRuns: [run('checks'), run('gate (v2)', 'failure')], runs: [prRun, { ...byHand, status: 'in_progress' }] };
  assert.equal(judge(live, REQ, at(T)).stop, 'RED', 'a live dispatch run does not make the red pull_request gate pending');
  const rerun = { ...prRun, check_suite_id: 4, created_at: '2026-12-02T11:37:00Z', status: 'in_progress' };
  assert.equal(judge({ ...snap, runs: [prRun, byHand, rerun] }, REQ, at(T)).stop, null, 'a newer pull_request run still replaces it');
});
