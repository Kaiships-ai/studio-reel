#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { parse, tokenizer } from 'acorn';
import { full } from 'acorn-walk';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { audit, runs } from './mutants.mjs';

const REPO = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const CHECK_DIRS = ['styles/stick-man/tools/gates/', 'styles/stick-man/stations/', 'tools/lint/', 'tools/run/', 'release/', 'test/tier.mjs'];

export const isCheck = f => f.endsWith('.mjs') && !f.endsWith('.test.mjs') && !f.includes('/fixtures/')
  && CHECK_DIRS.some(d => d.endsWith('/') ? f.startsWith(d) : f === d);

export const norm = text => {
  try { return [...tokenizer(text, { ecmaVersion: 'latest', allowHashBang: true })].map(t => `${t.type.label}:${t.value ?? ''}`).join(' '); }
  catch { return text.replace(/\/\*.*?\*\//g, '').replace(/\/\/.*$/, '').replace(/\s+/g, ''); }
};

export function changedLines(root, base) {
  const diff = execFileSync('git', ['diff', '-U0', '--no-color', '--no-renames', '--diff-filter=AM', `${base}...HEAD`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const out = {};
  let file = null, at = 0, old = new Set();
  for (const l of diff.split('\n')) {
    const f = l.match(/^\+\+\+ (?:b\/(.+)|\/dev\/null)$/);
    if (f) { file = f[1] && isCheck(f[1]) ? f[1] : null; continue; }
    if (!file || l.startsWith('--- ')) continue;
    const h = l.match(/^@@ -\S+ \+(\d+)(?:,\d+)? @@/);
    if (h) { at = +h[1]; old = new Set(); continue; }
    if (l.startsWith('-')) { old.add(norm(l.slice(1))); continue; }
    if (!l.startsWith('+')) continue;
    const t = norm(l.slice(1));
    if (t && !old.has(t)) (out[file] ??= new Set()).add(at);
    at++;
  }
  return out;
}

export function statementLines(src) {
  const by = new Map(), add = (line, off) => (by.get(line) ?? by.set(line, []).get(line)).push(off);
  full(parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true, locations: true }), n => {
    if (/(Statement|Declaration)$/.test(n.type) && n.type !== 'BlockStatement') add(n.loc.start.line, n.start);
    if (n.type === 'ArrowFunctionExpression' && n.expression) add(n.body.loc.start.line, n.body.start);
  });
  return by;
}

export function unrunLines(src, lines, covers) {
  let starts;
  try { starts = statementLines(src); } catch { return []; }
  return [...lines].sort((a, b) => a - b).filter(l => (starts.get(l) || []).some(off => !covers.some(procs => runs(procs, off))));
}

const control = m => `add a control case that fails when \`${m.from}\` becomes \`${m.to}\``;

export function verdict(reports, unrun = {}) {
  const faults = [], warnings = [];
  for (const r of reports) {
    if (r.state === 'unparsed') { faults.push(`${r.gate}  does not parse, so no mutant or line of it can be checked`); continue; }
    const why = !r.tests.length ? `no test file imports or spawns ${r.gate}`
      : !r.tests.some(t => t.baseline === 'pass') ? `its tests did not pass clean: ${r.tests.map(t => `${t.file} ${t.baseline === 'slow' ? 'timed out' : t.baseline}`).join(', ')}`
      : 'no test runs it';
    const lines = new Set([...(unrun[r.gate] || []), ...r.mutants.filter(m => m.outcome === 'no-coverage').map(m => +m.at.split(':').pop())]);
    for (const l of [...lines].sort((a, b) => a - b)) faults.push(`${r.gate}:${l}  no test runs this changed line (${why})\n    add a test that runs ${r.gate}:${l} and fails when it breaks`);
    const survived = r.mutants.filter(m => m.outcome === 'survived'), timedOut = r.mutants.filter(m => m.outcome === 'timeout');
    if ((survived.length || timedOut.length) && !r.killed) {
      const first = survived[0] || timedOut[0];
      faults.push(`${r.gate}  its tests (${r.tests.map(t => t.file).join(', ')}) kill none of its ${survived.length + timedOut.length} mutants${timedOut.length ? ` (${timedOut.length} timed out, not counted as a kill)` : ''}\n    ${control(first)} (${first.at})`);
    }
    for (const m of survived) warnings.push(`${m.at}  ${m.op}: \`${m.from}\` -> \`${m.to}\`  (${m.tests.join(', ')} still pass)\n    ${control(m)}`);
  }
  return { faults, warnings };
}

export async function gate({ root = REPO, base, jobs = 4, out, log = () => {} }) {
  const lines = changedLines(root, base), files = Object.keys(lines);
  if (!files.length) return { files, reports: [], faults: [], warnings: [] };
  const unrun = {};
  const onCover = (f, covers) => { unrun[f] = unrunLines(readFileSync(join(root, f), 'utf8'), lines[f], covers); };
  const reports = await audit({ root, files, keep: (f, m) => lines[f].has(m.line), onCover, testsDir: 'test/unit', jobs, out, log });
  return { files, reports, ...verdict(reports, unrun) };
}

const arg = (k, d) => { const i = process.argv.indexOf(k); return i === -1 ? d : process.argv[i + 1]; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = arg('--base'), t0 = Date.now();
  if (!base) { console.error('usage: node tools/run/mutantgate.mjs --base <ref> [--root DIR] [--jobs N]'); process.exit(2); }
  const own = !arg('--out'), out = resolve(arg('--out', mkdtempSync(join(tmpdir(), 'mutantgate-'))));
  try {
    const { files, reports, faults, warnings } = await gate({ root: resolve(arg('--root', REPO)), base, jobs: Number(arg('--jobs', 4)), out, log: s => console.log(s) });
    const n = o => reports.reduce((s, r) => s + r[o], 0), secs = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(`mutantgate: ${files.length} changed check files, ${n('killed')} killed, ${n('survived')} survived, ${n('no-coverage')} no-coverage, ${n('timeout')} timeout, ${n('flaky')} flaky (${secs} s)`);
    if (warnings.length) {
      console.log(`\nwarning: mutants on changed lines no test fails on:\n${warnings.join('\n')}`);
      if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Mutant gate warnings\n\n\`\`\`\n${warnings.join('\n')}\n\`\`\`\n`);
    }
    if (faults.length) { console.log(`\nA changed check has no test that fails when it breaks:\n${faults.join('\n')}`); process.exitCode = 1; }
  } finally { if (own) rmSync(out, { recursive: true, force: true }); }
}
