#!/usr/bin/env node
// test/look-check.mjs: the golden look check of test/unit/stick-look-golden.test.mjs, run before a push (.githooks/pre-push)
// so a look that moved with no approval by Kai fails on this machine in seconds, not in CI's heavy leg minutes later.
// Every way the golden test builds the cases (look-fingerprint.mjs VIAS, each import order), in parallel processes, judged
// against test/golden/looks.json and approvals.json.
//   node test/look-check.mjs [--changed -] [--mutate coral]
// --changed -: the changed paths on stdin, one a line; the check runs only when one is in the golden test's guards in
// test/heavy.json (or in tier.mjs RUN_ALL); --mutate coral: the control, one palette step on coral
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GUARDS, select } from './tier.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TEST = 'test/unit/stick-look-golden.test.mjs';

export async function needed(changed) {
  const guards = JSON.parse(readFileSync(join(ROOT, GUARDS), 'utf8'));
  return select({ heavy: [TEST], guards, changed })[0]?.why ?? null;
}

// cast builds only the spec cases, so it is judged against those alone, as the golden test judges it
export async function check({ mutate = null } = {}) {
  const fp = await import('./unit/look-fingerprint.mjs');
  const golden = fp.readJSON(fp.GOLDEN), approvals = fp.readJSON(fp.APPROVALS);
  const runs = await Promise.all(fp.VIAS.map(via => fp.fingerprintAll(via === 'cast' ? { via, mutate, orders: ['wh'], processes: 1 } : { via, mutate })));
  return fp.VIAS.flatMap((via, i) => {
    const want = via === 'cast' ? { ...golden, cases: Object.fromEntries(Object.entries(golden.cases).filter(([k]) => k.startsWith('spec:'))) } : golden;
    return fp.judge(want, approvals, runs[i].cases).map(f => ({ ...f, via }));
  });
}

export function report(fails) {
  const byCase = Map.groupBy(fails, f => f.case);
  const lines = [...byCase].map(([name, fs]) => {
    const f = fs[0], hashes = [f.want && `golden ${f.want}`, f.got && `now ${f.got}`].filter(Boolean).join(', ');
    return `  ${name}: ${f.why}${hashes ? ` (${hashes})` : ''}; built via ${fs.map(x => x.via).join(', ')}`;
  });
  return [
    `look golden: ${byCase.size} case(s) differ from test/golden/looks.json`,
    ...lines,
    'A move you did not mean is a bug: find the change that moved the case.',
    'A move you meant needs Kai: publish a before|after of each case as a claude.ai artifact and show it to him. Once he approves,',
    'add { case, from: <golden>, to: <now>, page: <that artifact>, by: \'Kai\' } to test/golden/approvals.json; he checks the rows in the PR diff.',
    'A case not in the golden yet: node test/unit/look-fingerprint.mjs --write.',
  ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), arg = k => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };
  const t0 = performance.now(), secs = () => ((performance.now() - t0) / 1000).toFixed(1);
  const why = arg('--changed') === '-' ? await needed(readFileSync(0, 'utf8').split('\n').filter(Boolean)) : 'no changed list given';
  if (!why) { console.log(`look golden: skipped, the change touches no path ${TEST} reads (${secs()} s)`); process.exit(0); }
  const fails = await check({ mutate: arg('--mutate') });
  if (fails.length) { console.error(`${report(fails)}\n(${secs()} s, run because ${why})`); process.exit(1); }
  console.log(`look golden: every case matches or carries an approval by Kai (${secs()} s, run because ${why})`);
}
