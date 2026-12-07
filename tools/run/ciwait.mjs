// Wait on a PR's CI and stop with one exact reason, so no agent waits past a finished CI (02/12: 4 waits on a
// required check that never started, 3 poll loops that could not end, 1 turn that ended waiting for a notice).
//   node tools/run/ciwait.mjs <pr> [--slice <min>] [--timeout <min> (25)] [--grace <min> (3)] [--every <s> (20)] [--repo <owner/name>] [--json]
// It prints one `STOP <REASON>: ...` line and exits:
//   0 GREEN          every required check passed (or was skipped)
//   1 RED            a required check failed (first failure, with its link; it does not wait for the rest)
//   2 NEVER_STARTED  a required check has no run and nothing that could still make it is running
//   3 TIMEOUT        the hard timeout, with what is still pending
//   4 CONFLICT       the PR conflicts with its base: GitHub runs no pull_request CI on it
//   5 CLOSED         the PR is merged or closed
//   6 GH_ERROR       gh failed three polls in a row
//   7 PENDING        --slice ran out first: nothing decided yet, call again
// Polls the REST API (four calls a poll, ~300 in 25 min, far under the 5000/h limit); GitHub has no push channel to a CLI.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const EXIT = { GREEN: 0, RED: 1, NEVER_STARTED: 2, TIMEOUT: 3, CONFLICT: 4, CLOSED: 5, GH_ERROR: 6, PENDING: 7 };
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const SETTLE_MS = 60_000, CALL_MS = 15_000, CALLS = 4, RESUME_MS = 5 * 60_000; // a poll is CALLS gh calls of at most CALL_MS; a slice resumed within RESUME_MS keeps the clock // a finished run can still queue a dependent job for a few seconds
const PASS = new Set(['success', 'skipped', 'neutral']), FAIL = new Set(['failure', 'cancelled', 'timed_out', 'action_required', 'startup_failure', 'stale']);
const min = ms => `${(ms / 60000).toFixed(1)} min`;

// A re-run of failed jobs is another attempt of the same run: created_at stays, run_started_at moves.
const attemptAt = w => (w && (Date.parse(w.run_started_at) || Date.parse(w.created_at))) || 0;

// One check per name, the check of the newest workflow RUN wins (a rerun replaces a failure). A check is ordered by its run's
// created_at, not its own started_at: GitHub stamps a cancelled check's started_at at cancel time, after the newer run was created.
export function checksOf({ checkRuns = [], statuses = [], runs = [] }) {
  const out = new Map();
  const runOf = r => runs.find(w => r.check_suite?.id != null && w.check_suite_id === r.check_suite.id);
  const born = r => attemptAt(runOf(r)) || Date.parse(r.started_at) || 0;
  // A pull_request check outranks the same name from another event: a by-hand run of the workflow skips the PR-only steps, so its green says less.
  const prNames = new Set(checkRuns.filter(r => runOf(r)?.event === 'pull_request').map(r => r.name));
  for (const r of [...checkRuns].filter(r => !prNames.has(r.name) || runOf(r)?.event === 'pull_request').sort((a, b) => born(a) - born(b) || String(a.started_at).localeCompare(String(b.started_at))))
    out.set(r.name, { id: r.id, event: runOf(r)?.event, startedAt: born(r), ownAt: Date.parse(r.started_at) || 0, suite: r.check_suite?.id, state: r.status !== 'completed' ? 'pending' : PASS.has(r.conclusion) ? 'pass' : FAIL.has(r.conclusion) ? 'fail' : 'pending', url: r.html_url });
  for (const s of statuses) if (!out.has(s.context)) out.set(s.context, { state: s.state === 'success' ? 'pass' : s.state === 'pending' ? 'pending' : 'fail', url: s.target_url });
  return out;
}

// The decision for one poll. `snap` is what GitHub said; `since` is when this head sha was first seen.
export function judge(snap, required, { now, since, graceMs }) {
  const { pr, runs = [] } = snap, sha = pr.headRefOid.slice(0, 8);
  if (pr.state !== 'OPEN') return { stop: 'CLOSED', why: `PR is ${pr.state.toLowerCase()}` };
  if (pr.mergeable === 'CONFLICTING') return { stop: 'CONFLICT', why: `PR conflicts with ${pr.baseRefName}: GitHub runs no pull_request CI on it; merge ${pr.baseRefName} in and push` };
  const checks = checksOf(snap);
  if (!required.length) required = [...checks.keys()];
  // A newer workflow run for this sha that is still queued or running will replace an older check of the same name (a body edit
  // or a rerun starts a new run while the old red gate stays on the sha): that check is pending, not decided.
  const live = runs.filter(r => r.status !== 'completed');
  const replaced = c => {
    const wfId = runs.find(r => c.suite != null && r.check_suite_id === c.suite)?.workflow_id;
    return c.state !== 'missing' && wfId != null && live.some(r => r.workflow_id === wfId && r.event === c.event && attemptAt(r) > (r.check_suite_id === c.suite ? c.ownAt : c.startedAt));
  };
  const req = required.map(name => { const c = { name, ...(checks.get(name) || { state: 'missing' }) }; return replaced(c) ? { ...c, state: 'pending' } : c; });
  const failed = req.filter(c => c.state === 'fail');
  if (failed.length) return { stop: 'RED', why: failed.map(c => `required check \`${c.name}\` failed ${c.url || ''}`.trim()).join('; ') };
  const others = [...checks].filter(([n, c]) => !required.includes(n) && c.state === 'fail').map(([n]) => n);
  const note = others.length ? ` (not required, failed: ${others.join(', ')})` : '';
  if (req.length && req.every(c => c.state === 'pass')) return { stop: 'GREEN', why: `${req.length}/${req.length} required checks passed on ${sha}${note}` };
  const missing = req.filter(c => c.state === 'missing').map(c => `\`${c.name}\``);
  const last = Math.max(0, ...runs.map(r => Date.parse(r.updated_at) || 0));
  if (missing.length && runs.length && !live.length && now - last > SETTLE_MS)
    return { stop: 'NEVER_STARTED', why: `required check ${missing.join(', ')} never started: every workflow run for ${sha} finished (${[...new Set(runs.map(r => r.name))].join(', ')}) and none made it; a paths: filter or a workflow that does not run on this event?` };
  if (!runs.length && now - since > graceMs)
    return { stop: 'NEVER_STARTED', why: `no workflow run for ${sha} after ${min(now - since)}: Actions never started (no workflow runs on PRs into ${pr.baseRefName}, a workflow syntax error, or billing)${req.length ? `; required ${req.map(c => `\`${c.name}\``).join(', ')} cannot report` : ''}` };
  const queued = live.filter(r => r.status === 'queued' && now - Date.parse(r.created_at) > graceMs).map(r => r.name);
  const pending = req.filter(c => c.state !== 'pass').map(c => `${c.name}${c.state === 'missing' ? ' (not started)' : ''}`);
  return { stop: null, why: `waiting on ${pending.join(', ')}${queued.length ? `; queued over ${min(graceMs)}: ${queued.join(', ')}` : ''}${note}` };
}

const gh = (args, bin = process.env.CIWAIT_GH) => {
  const [cmd, pre] = bin ? [process.execPath, [bin]] : ['gh', []];
  const r = spawnSync(cmd, [...pre, ...args], { encoding: 'utf8', timeout: CALL_MS, maxBuffer: 1 << 26 });
  if (r.error || r.status !== 0) throw new Error(`gh ${args.join(' ')}: ${(r.stderr || r.error?.message || `exit ${r.status}`).trim()}`);
  return JSON.parse(r.stdout || 'null');
};

// The required checks of a base branch: branch protection (needs admin to read) plus rulesets (anyone), else the file.
export function requiredFor(repo, base, call = gh) {
  const live = new Set();
  let seen = false;
  try { for (const c of call(['api', `repos/${repo}/branches/${base}/protection/required_status_checks`]).contexts || []) live.add(c); seen = true; } catch {}
  try { for (const r of call(['api', `repos/${repo}/rules/branches/${base}`]) || []) if (r.type === 'required_status_checks') { seen = true; for (const c of r.parameters.required_status_checks) live.add(c.context); } } catch {}
  if (seen && live.size) return { required: [...live], from: 'live' };
  const file = JSON.parse(readFileSync(join(ROOT, '.github/required-checks.json'), 'utf8'));
  if (file[base]) return { required: file[base], from: '.github/required-checks.json' };
  return { required: [], from: `none (${base} requires nothing: every check that runs counts)` };
}

export function remoteSha(repo, branch, bin = process.env.CIWAIT_GIT) {
  const [cmd, pre] = bin ? [process.execPath, [bin]] : ['git', []];
  const r = spawnSync(cmd, [...pre, 'ls-remote', `https://github.com/${repo}.git`, `refs/heads/${branch}`], { encoding: 'utf8', timeout: CALL_MS });
  return r.status === 0 && /^[0-9a-f]{40}\t/.test(r.stdout) ? r.stdout.slice(0, 40) : null;
}

export const stale = (shown, want) => !!want && !want.startsWith(shown) && !shown.startsWith(want);

export function snapshot(repo, n, call = gh) {
  const pr = call(['pr', 'view', String(n), '--repo', repo, '--json', 'state,headRefOid,headRefName,baseRefName,mergeable']);
  const sha = pr.headRefOid;
  return {
    pr,
    checkRuns: call(['api', `repos/${repo}/commits/${sha}/check-runs?per_page=100`]).check_runs,
    statuses: call(['api', `repos/${repo}/commits/${sha}/status`]).statuses,
    runs: call(['api', `repos/${repo}/actions/runs?head_sha=${sha}&per_page=50`]).workflow_runs,
  };
}

async function main() {
  const { values: o, positionals: [n] } = parseArgs({ allowPositionals: true, options: {
    timeout: { type: 'string', default: '25' }, slice: { type: 'string' }, grace: { type: 'string', default: '3' }, every: { type: 'string', default: '20' },
    repo: { type: 'string', default: process.env.CIWAIT_REPO || 'Kaiships-ai/studio-reel' }, json: { type: 'boolean', default: false }, sha: { type: 'string' } } });
  const bad = ['timeout', 'grace', 'every', 'slice'].filter(k => o[k] !== undefined && !(Number.isFinite(+o[k]) && +o[k] > 0));
  if (!/^\d+$/.test(n || '') || bad.length || (o.sha !== undefined && !/^[0-9a-f]{7,40}$/.test(o.sha = o.sha.toLowerCase()))) { console.error('usage: node tools/run/ciwait.mjs <pr> [--slice min] [--timeout min] [--grace min] [--every s] [--repo owner/name] [--sha <pushed head>] [--json]'); process.exit(64); }
  const t0 = Date.now(), graceMs = +o.grace * 60000, sliceEnd = o.slice ? t0 + +o.slice * 60000 : Infinity;
  let deadline = t0 + +o.timeout * 60000;
  // The first call for a head sha starts the clock; a call resumed within RESUME_MS of the last poll (--slice) keeps
  // it; a later call (a rerun of failed jobs, a new wait hours on) starts a fresh one.
  let clock = null;
  const firstSeen = sha => {
    clock = join(tmpdir(), `ciwait-${o.repo.replace(/\W/g, '-')}-${n}-${sha.slice(0, 12)}.json`);
    let at = t0;
    try { const c = JSON.parse(readFileSync(clock, 'utf8')); if (t0 - c.last <= RESUME_MS) at = Math.min(c.since, t0); } catch {}
    writeFileSync(clock, JSON.stringify({ since: at, last: t0 }));
    return at;
  };
  const touch = () => { try { writeFileSync(clock, JSON.stringify({ since, last: Date.now() })); } catch {} };
  const stop = (reason, why, extra = {}) => {
    const out = { stop: reason, pr: +n, why, waited_min: +((Date.now() - t0) / 60000).toFixed(2), ...extra };
    console.log(o.json ? JSON.stringify(out) : `STOP ${reason}: ${why} (PR #${n}, waited ${min(Date.now() - t0)})`);
    process.exit(EXIT[reason]);
  };
  let errors = 0, warned = false, sha = null, since = t0, said = '', required = null;
  for (;;) {
    try {
      const snap = snapshot(o.repo, n);
      required ??= requiredFor(o.repo, snap.pr.baseRefName);
      const over = snap.pr.state !== 'OPEN' || snap.pr.mergeable === 'CONFLICTING';
      const want = over ? null : o.sha || remoteSha(o.repo, snap.pr.headRefName);
      if (!over && !want && !warned) { warned = true; console.error(`warning: cannot read ${snap.pr.headRefName} on GitHub: judging the PR head ${snap.pr.headRefOid.slice(0, 8)} as shown`); }
      if (snap.pr.headRefOid !== sha) {
        if (sha) console.error(`new head ${snap.pr.headRefOid.slice(0, 8)}: waiting again`);
        sha = snap.pr.headRefOid; since = firstSeen(sha); deadline = since + +o.timeout * 60000;
      }
      errors = 0; touch();
      const v = stale(snap.pr.headRefOid, want) ? { stop: null, why: `PR head is ${snap.pr.headRefOid.slice(0, 8)}, pushed ${want.slice(0, 8)}: waiting for GitHub to show it` }
        : judge(snap, required.required, { now: Date.now(), since, graceMs });
      if (v.stop) stop(v.stop, v.why, { sha, required_from: required.from });
      if (v.why !== said) console.error(`${new Date().toISOString().slice(11, 19)} ${v.why}`), said = v.why;
      if (Date.now() >= deadline) stop('TIMEOUT', `${o.timeout} min and still ${v.why}`, { sha, required_from: required.from });
      if (sliceEnd - Date.now() < CALLS * CALL_MS) stop('PENDING', `${v.why}; call again (clock started ${min(Date.now() - since)} ago, timeout ${o.timeout} min)`, { sha });
    } catch (e) {
      if (++errors >= 3) stop('GH_ERROR', e.message);
      if (Date.now() >= deadline) stop('TIMEOUT', `${o.timeout} min; last gh error: ${e.message}`);
    }
    await new Promise(r => setTimeout(r, Math.max(0, Math.min(+o.every * 1000, deadline - Date.now(), sliceEnd - Date.now()))));
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
