#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { audit } from './mutants.mjs';

const REPO = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const CHECK_DIRS = ['styles/stick-man/tools/gates/', 'styles/stick-man/stations/', 'tools/lint/', 'tools/run/', 'release/', 'test/tier.mjs'];
export const FAILING = ['survived', 'no-coverage'];

export const isCheck = f => f.endsWith('.mjs') && !f.endsWith('.test.mjs') && !f.includes('/fixtures/')
  && CHECK_DIRS.some(d => d.endsWith('/') ? f.startsWith(d) : f === d);

export function changedLines(root, base) {
  const diff = execFileSync('git', ['diff', '-U0', '--no-color', '--diff-filter=AM', `${base}...HEAD`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const out = {};
  let file = null;
  for (const l of diff.split('\n')) {
    const f = l.match(/^\+\+\+ b\/(.+)$/);
    if (f) { file = isCheck(f[1]) ? f[1] : null; continue; }
    const h = file && l.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/);
    if (!h) continue;
    const set = out[file] ??= new Set();
    for (let i = +h[1], n = h[2] === undefined ? 1 : +h[2]; i < +h[1] + n; i++) set.add(i);
  }
  return Object.fromEntries(Object.entries(out).filter(([, s]) => s.size));
}

export function verdict(reports) {
  return reports.flatMap(r => r.mutants.filter(m => FAILING.includes(m.outcome)).map(m =>
    `${m.at}  ${m.op}: \`${m.from}\` -> \`${m.to}\`  ${m.outcome === 'survived' ? `(${m.tests.join(', ')} still pass)` : '(no test runs this line)'}\n`
    + `    add a control case that fails when \`${m.from}\` becomes \`${m.to}\``));
}

export async function gate({ root = REPO, base, jobs = 4, out, log = () => {} }) {
  const lines = changedLines(root, base), files = Object.keys(lines);
  if (!files.length) return { files, reports: [], faults: [] };
  const reports = await audit({ root, files, keep: (f, m) => lines[f].has(m.line), testsDir: 'test/unit', jobs, out, log });
  return { files, reports, faults: verdict(reports) };
}

const arg = (k, d) => { const i = process.argv.indexOf(k); return i === -1 ? d : process.argv[i + 1]; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = arg('--base'), t0 = Date.now();
  if (!base) { console.error('usage: node tools/run/mutantgate.mjs --base <ref> [--root DIR] [--jobs N]'); process.exit(2); }
  const own = !arg('--out'), out = resolve(arg('--out', mkdtempSync(join(tmpdir(), 'mutantgate-'))));
  try {
    const { files, reports, faults } = await gate({ root: resolve(arg('--root', REPO)), base, jobs: Number(arg('--jobs', 4)), out, log: s => console.log(s) });
    const n = o => reports.reduce((s, r) => s + r[o], 0), secs = ((Date.now() - t0) / 1000).toFixed(1);
    console.log(`mutantgate: ${files.length} changed check files, ${n('killed')} killed, ${n('survived')} survived, ${n('no-coverage')} no-coverage, ${n('timeout')} timeout, ${n('flaky')} flaky (${secs} s)`);
    if (faults.length) { console.log(`\nA changed check has a mutant no test fails on:\n${faults.join('\n')}`); process.exitCode = 1; }
  } finally { if (own) rmSync(out, { recursive: true, force: true }); }
}
