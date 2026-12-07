#!/usr/bin/env node
// The reports and the step names come from the PR's own code, so they are untrusted text: every one is capped and
// has its @ mentions defused, and green or red comes from the jobs' conclusions in the API, never from a report.
//   node tools/run/cicomment.mjs --repo <owner/name> --run <run id> --sha <head sha> --reports <dir> [--pr <n>]   (no --pr: the open PR whose head is the sha)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const MARKER = '<!-- studio-ci-bot -->';

export const secs = s => s >= 60 ? `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s` : `${(+s).toFixed(s < 10 ? 1 : 0)}s`;
export const clean = (s, max = 200) => String(s).replace(/\s+/g, ' ').slice(0, max).replace(/@/g, '@\u200d');
const code = s => `\`${clean(s).replace(/`/g, "'")}\``;
const cell = s => code(s).replace(/\|/g, '\\|');
const num = n => (Number.isFinite(+n) ? +n : 0);

/**
 * @param {{ tier: string, leg?: string | null, wall: number, failed: { file: string, test: string | null, code: number }[], slowest: { file: string, secs: number }[] }[]} reports
 * @param {{ ok: boolean, sha: string, wall: number, runUrl?: string, noReport?: string[], steps?: { job: string, name: string, secs: number, conclusion: string | null }[] }} meta
 */
export function render(reports, meta) {
  const failedSteps = (meta.steps ?? []).filter(s => s.conclusion === 'failure');
  const out = [MARKER, `## ${meta.ok ? '✅ CI green' : '❌ CI red'} · ${secs(meta.wall)} · ${code(meta.sha.slice(0, 7))}${meta.runUrl ? ` · [run](${meta.runUrl})` : ''}`, ''];
  const failed = reports.flatMap(r => r.failed.map(f => ({ ...f, where: r.leg ? `${r.tier} ${r.leg}` : r.tier })));
  if (failed.length) {
    out.push('### Failed tests', '');
    for (const f of failed) out.push(`- ${code(f.file)} (${code(f.where)})${f.test ? `: ${code(f.test)}` : ''}`, `  rerun: ${code(`node --test ${f.file}`)}`);
    out.push('');
  }
  const others = failedSteps.filter(s => !/unit tests/i.test(s.name));
  if (others.length) { out.push('### Failed steps', '', ...others.map(s => `- ${code(s.name)} (${code(s.job)})`), ''); }
  if (meta.noReport?.length) out.push(...meta.noReport.map(j => `- ${code(j)} failed before it wrote a report${meta.runUrl ? ` ([run](${meta.runUrl}))` : ''}`), '');
  else if (!meta.ok && !failed.length && !others.length) out.push('A job failed before it wrote a report: open the run.', '');
  const slow = reports.flatMap(r => r.slowest.map(s => ({ ...s, tier: r.tier }))).sort((a, b) => b.secs - a.secs).slice(0, 5);
  if (slow.length) out.push('### Slowest files', '', '| File | Seconds | Tier |', '|---|---|---|', ...slow.map(s => `| ${cell(String(s.file).replace(/^test\/unit\//, ''))} | ${num(s.secs)} | ${cell(s.tier)} |`), '');
  if (meta.steps?.length) {
    out.push('<details><summary>Step timings</summary>', '', '| Job | Step | Time |', '|---|---|---|');
    for (const s of meta.steps) out.push(`| ${cell(s.job)} | ${cell(s.name)}${s.conclusion === 'failure' ? ' ❌' : ''} | ${secs(num(s.secs))} |`);
    out.push('', '</details>', '');
  }
  return `${out.join('\n').trimEnd()}\n`;
}

export const okOf = (jobs, skip = /^gate/) => { const real = jobs.filter(j => !skip.test(j.name)); return real.length > 0 && real.every(j => j.conclusion === 'success' || j.conclusion === 'skipped'); };

/** The newest finished checks run of the head that was not cancelled: whichever writer runs, it publishes this one, so a stale writer never leaves an old comment. */
export const newestEligible = runs => runs
  .filter(r => r.status === 'completed' && r.conclusion !== 'cancelled')
  .reduce((best, r) => { const k = x => [Date.parse(x.run_started_at) || 0, +x.id]; const [t, id] = k(r), [bt, bid] = best ? k(best) : [-1, -1]; return t > bt || (t === bt && id > bid) ? r : best; }, null);

export function prFor(repo, sha, gh) {
  const prs = JSON.parse(gh(['api', `repos/${repo}/commits/${sha}/pulls`]) || '[]');
  return prs.find(p => p.state === 'open' && p.head?.sha === sha)?.number ?? null;
}

export function upsert(body, { repo, pr }, gh) {
  const ids = gh(['api', `repos/${repo}/issues/${pr}/comments?per_page=100`, '--paginate', '--jq', `.[] | select(.body | startswith("${MARKER}")) | .id`]).split('\n').filter(Boolean);
  const input = JSON.stringify({ body });
  if (ids.length) { gh(['api', '--method', 'PATCH', `repos/${repo}/issues/comments/${ids[0]}`, '--input', '-'], input); return { action: 'edited', id: ids[0] }; }
  gh(['api', '--method', 'POST', `repos/${repo}/issues/${pr}/comments`, '--input', '-'], input);
  return { action: 'created' };
}

/** From the run's jobs (GitHub's API shape): every step with its seconds, and the wall from the first job start to the last end. */
export function stepsOf(jobs, skip = /^gate/) {
  const real = jobs.filter(j => !skip.test(j.name) && j.started_at && j.completed_at);
  const at = t => Date.parse(t) / 1000;
  const steps = real.flatMap(j => (j.steps ?? []).filter(s => s.started_at && s.completed_at && s.conclusion !== 'skipped')
    .map(s => ({ job: j.name, name: s.name, secs: Math.max(0, at(s.completed_at) - at(s.started_at)), conclusion: s.conclusion })));
  const wall = real.length ? Math.max(...real.map(j => at(j.completed_at))) - Math.min(...real.map(j => at(j.started_at))) : 0;
  return { steps: steps.filter(s => !/^(Set up job|Complete job|Post )/.test(s.name) && s.secs >= 1), wall };
}

/** The reports in a folder: none when it is missing, and a file that does not parse is skipped. */
export function readReports(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const f of readdirSync(dir, { recursive: true }).filter(f => f.endsWith('.json'))) {
    try { const r = JSON.parse(readFileSync(join(dir, f), 'utf8')); if (r && Array.isArray(r.failed) && Array.isArray(r.slowest)) out.push(r); } catch {}
  }
  return out;
}

/** The names of jobs that failed and left no report: `checks` writes the fast one, `heavy (k/N)` the heavy leg k of N. */
export function noReportJobs(jobs, reports, skip = /^gate/) {
  return jobs.filter(j => !skip.test(j.name) && j.conclusion === 'failure').filter(j => {
    const leg = /^heavy \((\d+\/\d+)\)$/.exec(j.name)?.[1];
    return !reports.some(r => leg ? r.tier === 'heavy' && r.leg === leg : r.tier === 'fast');
  }).map(j => j.name);
}

const ghCli = (args, input) => execFileSync('gh', args, { input, encoding: 'utf8', timeout: 30000, maxBuffer: 1 << 26 });

/** Publish the newest eligible run of the sha. `reports(runId)` gives the folder of that run's report files: the triggering run's own, or a download of the newer one. */
export function publish({ repo, sha, pr }, gh, reports) {
  const runs = JSON.parse(gh(['api', `repos/${repo}/actions/workflows/checks.yml/runs?head_sha=${sha}&event=pull_request&per_page=100`])).workflow_runs ?? [];
  const run = newestEligible(runs);
  if (!run) return { action: 'none' };
  const jobs = JSON.parse(gh(['api', `repos/${repo}/actions/runs/${run.id}/jobs?per_page=100`])).jobs;
  const rs = readReports(reports(String(run.id)));
  const { steps, wall } = stepsOf(jobs);
  return { run: String(run.id), ...upsert(render(rs, { ok: okOf(jobs), sha, wall, steps, noReport: noReportJobs(jobs, rs), runUrl: `https://github.com/${repo}/actions/runs/${run.id}` }), { repo, pr }, gh) };
}

function main() {
  const { values: o } = parseArgs({ options: { repo: { type: 'string' }, pr: { type: 'string' }, run: { type: 'string' }, sha: { type: 'string' }, reports: { type: 'string' } } });
  if (!o.repo || (o.pr && !/^\d+$/.test(o.pr)) || !/^\d+$/.test(o.run || '') || !/^[0-9a-f]{7,40}$/.test(o.sha || '') || !o.reports) throw new Error('usage: node tools/run/cicomment.mjs --repo <owner/name> --run <id> --sha <sha> --reports <dir> [--pr <n>]');
  const pr = o.pr || prFor(o.repo, o.sha, ghCli);
  if (!pr) throw new Error(`no open PR has head ${o.sha}`);
  const other = join(o.reports, 'newer');
  const r = publish({ repo: o.repo, sha: o.sha, pr }, ghCli, id => {
    if (id === o.run) return o.reports;
    ghCli(['run', 'download', id, '--repo', o.repo, '--pattern', 'report-*', '--dir', other]);
    return other;
  });
  console.log(r.action === 'none' ? 'cicomment: no finished checks run to publish' : `cicomment: ${r.action} the PR comment (run ${r.run}${r.run === o.run ? '' : `, newer than ${o.run}`})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { main(); } catch (e) { console.warn(`cicomment: no comment written: ${e.message}`); }
}
