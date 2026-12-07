#!/usr/bin/env node
// The one sticky PR comment the `gate (v2)` job writes when CI finishes: green or red, how long, what failed with the command that
// reruns it, the slowest files and the step timings. Every test step of checks.yml writes a JSON report (test/tier.mjs --report)
// and uploads it; the gate downloads them all and calls this.
//   node tools/run/cicomment.mjs --repo <owner/name> --pr <n> --run <run id> --sha <head sha> --reports <dir>   (env CHECKS, HEAVY: the jobs' results)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const MARKER = '<!-- studio-ci-bot -->';

export const secs = s => s >= 60 ? `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s` : `${(+s).toFixed(s < 10 ? 1 : 0)}s`;
const code = s => `\`${String(s).replace(/`/g, "'").replace(/\s+/g, ' ').slice(0, 200)}\``;
const cell = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');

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
    for (const f of failed) out.push(`- ${code(f.file)} (${f.where})${f.test ? `: ${code(f.test)}` : ''}`, `  rerun: ${code(`node --test ${f.file}`)}`);
    out.push('');
  }
  const others = failedSteps.filter(s => !/unit tests/i.test(s.name));
  if (others.length) { out.push('### Failed steps', '', ...others.map(s => `- ${code(s.name)} (${s.job})`), ''); }
  if (meta.noReport?.length) out.push(...meta.noReport.map(j => `- ${code(j)} failed before it wrote a report${meta.runUrl ? ` ([run](${meta.runUrl}))` : ''}`), '');
  else if (!meta.ok && !failed.length && !others.length) out.push('A job failed before it wrote a report: open the run.', '');
  const slow = reports.flatMap(r => r.slowest.map(s => ({ ...s, tier: r.tier }))).sort((a, b) => b.secs - a.secs).slice(0, 5);
  if (slow.length) out.push('### Slowest files', '', '| File | Seconds | Tier |', '|---|---|---|', ...slow.map(s => `| ${code(s.file.replace(/^test\/unit\//, ''))} | ${s.secs} | ${s.tier} |`), '');
  if (meta.steps?.length) {
    out.push('<details><summary>Step timings</summary>', '', '| Job | Step | Time |', '|---|---|---|');
    for (const s of meta.steps) out.push(`| ${cell(s.job)} | ${cell(s.name)}${s.conclusion === 'failure' ? ' ❌' : ''} | ${secs(s.secs)} |`);
    out.push('', '</details>', '');
  }
  return `${out.join('\n').trimEnd()}\n`;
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
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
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

function main() {
  const { values: o } = parseArgs({ options: { repo: { type: 'string' }, pr: { type: 'string' }, run: { type: 'string' }, sha: { type: 'string' }, reports: { type: 'string' } } });
  if (!o.repo || !/^\d+$/.test(o.pr || '') || !/^\d+$/.test(o.run || '') || !o.sha || !o.reports) throw new Error('usage: node tools/run/cicomment.mjs --repo <owner/name> --pr <n> --run <id> --sha <sha> --reports <dir>');
  const reports = readReports(o.reports);
  const jobs = JSON.parse(ghCli(['api', `repos/${o.repo}/actions/runs/${o.run}/jobs?per_page=100`])).jobs;
  const { steps, wall } = stepsOf(jobs), pass = r => r === 'success' || r === 'skipped';
  const ok = pass(process.env.CHECKS) && pass(process.env.HEAVY) && !reports.some(r => r.failed.length);
  const r = upsert(render(reports, { ok, sha: o.sha, wall, steps, noReport: noReportJobs(jobs, reports), runUrl: `https://github.com/${o.repo}/actions/runs/${o.run}` }), { repo: o.repo, pr: o.pr }, ghCli);
  console.log(`cicomment: ${r.action} the PR comment`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { main(); } catch (e) { console.warn(`cicomment: no comment written: ${e.message}`); }
}
