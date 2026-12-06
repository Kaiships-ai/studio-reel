// Wait on a PR's CI and stop with one exact reason, so no agent waits past a finished CI (02/12: 4 waits on a
// required check that never started, 3 poll loops that could not end, 1 turn that ended waiting for a notice).
//   node tools/run/ciwait.mjs <pr> [--slice <min>] [--timeout <min> (25)] [--grace <min> (3)] [--every <s> (20)] [--repo <owner/name>] [--json]
// An agent runs it in the foreground with --slice 2.5 and calls it again on PENDING: no call outlives the 3-minute
// foreground rule and nothing hangs on a background notice. The timeout and the grace count from the first call for
// that head sha (kept in the OS temp folder), across calls.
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

// One check per name, the latest run wins (a rerun replaces a failure).
export function checksOf({ checkRuns = [], statuses = [] }) {
  const out = new Map();
  for (const r of [...checkRuns].sort((a, b) => String(a.started_at).localeCompare(String(b.started_at))))
    out.set(r.name, { id: r.id, state: r.status !== 'completed' ? 'pending' : PASS.has(r.conclusion) ? 'pass' : FAIL.has(r.conclusion) ? 'fail' : 'pending', url: r.html_url });
  for (const s of statuses) if (!out.has(s.context)) out.set(s.context, { state: s.state === 'success' ? 'pass' : s.state === 'pending' ? 'pending' : 'fail', url: s.target_url });
  return out;
}

// The decision for one poll. `snap` is what GitHub said; `since` is when this head sha was first seen.
export function forHead(snap) {
  const head = snap.pr.headRefOid, ok = r => !r.head_sha || r.head_sha === head;
  return { ...snap, checkRuns: (snap.checkRuns || []).filter(ok), runs: (snap.runs || []).filter(ok), statuses: (snap.statuses || []).filter(s => !s.sha || s.sha === head) };
}

export function judge(snap, required, { now, since, graceMs }) {
  snap = forHead(snap);
  const { pr, runs = [] } = snap, sha = pr.headRefOid.slice(0, 8);
  if (pr.state !== 'OPEN') return { stop: 'CLOSED', why: `PR is ${pr.state.toLowerCase()}` };
  if (pr.mergeable === 'CONFLICTING') return { stop: 'CONFLICT', why: `PR conflicts with ${pr.baseRefName}: GitHub runs no pull_request CI on it; merge ${pr.baseRefName} in and push` };
  const checks = checksOf(snap);
  if (!required.length) required = [...checks.keys()];
  const req = required.map(name => ({ name, ...(checks.get(name) || { state: 'missing' }) }));
  const failed = req.filter(c => c.state === 'fail');
  if (failed.length) return { stop: 'RED', why: failed.map(c => `required check \`${c.name}\` failed ${c.url || ''}`.trim()).join('; ') };
  const others = [...checks].filter(([n, c]) => !required.includes(n) && c.state === 'fail').map(([n]) => n);
  const note = others.length ? ` (not required, failed: ${others.join(', ')})` : '';
  if (req.length && req.every(c => c.state === 'pass')) return { stop: 'GREEN', why: `${req.length}/${req.length} required checks passed on ${sha}${note}` };
  const missing = req.filter(c => c.state === 'missing').map(c => `\`${c.name}\``);
  const live = runs.filter(r => r.status !== 'completed'), last = Math.max(0, ...runs.map(r => Date.parse(r.updated_at) || 0));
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

export function guardFixes(log) {
  return [...new Set([...log.replace(/\r/g, '').matchAll(/✗ (test\/unit\/\S+) read outside its guards in test\/heavy\.json: [^\n]*?(Fix: [^\n]*)/g)].map(m => `${m[1]}: ${m[2]}`))];
}

function logOf(repo, id, bin = process.env.CIWAIT_GH) {
  const [cmd, pre] = bin ? [process.execPath, [bin]] : ['gh', []];
  const r = spawnSync(cmd, [...pre, 'api', `repos/${repo}/actions/jobs/${id}/logs`], { encoding: 'utf8', timeout: CALL_MS, maxBuffer: 1 << 26 });
  return r.status === 0 ? r.stdout : '';
}

export function pushedSha(branch, git = (...a) => spawnSync('git', a, { encoding: 'utf8', timeout: 5000 })) {
  const cur = git('rev-parse', '--abbrev-ref', 'HEAD');
  if (cur.status !== 0 || cur.stdout.trim() !== branch) return null;
  const r = git('rev-parse', `refs/remotes/origin/${branch}`);
  return r.status === 0 ? r.stdout.trim() : null;
}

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
  if (!/^\d+$/.test(n || '') || bad.length) { console.error('usage: node tools/run/ciwait.mjs <pr> [--slice min] [--timeout min] [--grace min] [--every s] [--repo owner/name] [--sha <pushed head>] [--json]'); process.exit(64); }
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
  let errors = 0, sha = null, since = t0, said = '', required = null;
  for (;;) {
    try {
      const snap = snapshot(o.repo, n);
      required ??= requiredFor(o.repo, snap.pr.baseRefName);
      const want = o.sha || (snap.pr.state === 'OPEN' && snap.pr.headRefName ? pushedSha(snap.pr.headRefName) : null);
      if (want && !want.startsWith(snap.pr.headRefOid) && !snap.pr.headRefOid.startsWith(want)) {
        const why = `PR head is ${snap.pr.headRefOid.slice(0, 8)}, pushed ${want.slice(0, 8)}: waiting for GitHub to show it`;
        errors = 0;
        if (why !== said) console.error(`${new Date().toISOString().slice(11, 19)} ${why}`), said = why;
        if (Date.now() >= deadline) stop('TIMEOUT', `${o.timeout} min and still ${why}`);
        if (sliceEnd - Date.now() < CALLS * CALL_MS) stop('PENDING', `${why}; call again`);
        await new Promise(r => setTimeout(r, Math.max(0, Math.min(+o.every * 1000, deadline - Date.now(), sliceEnd - Date.now()))));
        continue;
      }
      if (snap.pr.headRefOid !== sha) {
        if (sha) console.error(`new head ${snap.pr.headRefOid.slice(0, 8)}: waiting again`);
        sha = snap.pr.headRefOid; since = firstSeen(sha); deadline = since + +o.timeout * 60000;
      }
      errors = 0; touch();
      const v = judge(snap, required.required, { now: Date.now(), since, graceMs });
      if (v.stop === 'RED') {
        const fixes = [...checksOf(snap)].filter(([name, c]) => c.state === 'fail' && /^heavy/.test(name) && c.id).flatMap(([, c]) => guardFixes(logOf(o.repo, c.id)));
        if (fixes.length) v.why += `\n${fixes.join('\n')}`;
      }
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
