#!/usr/bin/env node
// test/tier.mjs: the unit tests in two tiers. A file whose first lines hold `// tier: heavy` is heavy (`// tier: heavy (~390 s)`
// when it also says its seconds); every other test/unit/*.test.mjs is fast. Every run runs every file of its tier.
//   node test/tier.mjs fast [--report FILE]                       every fast file, timed (every PR, the merge queue)
//   node test/tier.mjs heavy --shard k/n [--report FILE] [--dry-run]   this leg's share of every heavy file (the merge queue)
//   gh run view <id> --log | node test/tier.mjs times             write each heavy file's seconds from that run's legs into its marker
// --report writes {tier, leg, failed: [{file, test, code}], slowest, wall} as JSON, which the gate job turns into one PR comment.
// Heavy legs are packed by the seconds in each marker (30 s when it has none). The budget lines never fail a run.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, realpathSync, writeFileSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { availableParallelism, cpus } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { noGitEnv } from '../tools/run/git-env.mjs';

export const FAST = { fileSecs: 15, wallSecs: 120 };
export const SPEED = { refMs: 190, min: 1, max: 1.6 };
export const HEAVY = { fileSecs: 480, legSecs: 480, shards: 4, choices: [4, 8, 10] };   // shards: the merge queue's legs and the default of the `legs` input of checks.yml
export const MARK = /^\/\/ tier: heavy(?: \(~(\d+(?:\.\d+)?) s\))?$/m;
export const UNKNOWN_SECS = 30;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const top = src => src.split('\n').slice(0, 5).join('\n');

export const tierOf = src => MARK.test(top(src)) ? 'heavy' : 'fast';
export const secsOf = src => +(top(src).match(MARK)?.[1] ?? UNKNOWN_SECS);

export function tiers(root = ROOT) {
  const files = readdirSync(join(root, 'test', 'unit')).filter(f => f.endsWith('.test.mjs')).sort().map(f => `test/unit/${f}`);
  const out = { fast: [], heavy: [], secs: {} };
  for (const f of files) {
    const src = readFileSync(join(root, f), 'utf8'), tier = tierOf(src);
    out[tier].push(f);
    if (tier === 'heavy') out.secs[f] = secsOf(src);
  }
  return out;
}

/** The source with its heavy marker carrying `secs`; a file with no marker is returned as it is. */
export function withSecs(src, secs) {
  const head = src.split('\n').slice(0, 5), i = head.findIndex(l => MARK.test(l));
  if (i < 0) return src;
  const lines = src.split('\n');
  lines[i] = `// tier: heavy (~${Math.max(1, Math.round(secs))} s)`;
  return lines.join('\n');
}

/** Longest first onto the lightest of n legs; the same input gives the same legs on every machine. */
export function pack(files, secs, n, jobs = 1) {
  const runners = Array.from({ length: n }, () => Array(jobs).fill(0)), legs = Array.from({ length: n }, () => []);
  const sum = r => r.reduce((a, b) => a + b, 0), freesFirst = (a, b) => Math.min(...a) - Math.min(...b) || sum(a) - sum(b);
  for (const f of [...files].sort((a, b) => (secs[b] ?? UNKNOWN_SECS) - (secs[a] ?? UNKNOWN_SECS) || a.localeCompare(b))) {
    let k = 0;
    for (let i = 1; i < n; i++) if (freesFirst(runners[i], runners[k]) < 0) k = i;
    const r = runners[k], j = r.indexOf(Math.min(...r));
    r[j] += secs[f] ?? UNKNOWN_SECS; legs[k].push(f);
  }
  return legs;
}

export function legTimes(text) {
  const out = {};
  for (const m of text.matchAll(/[✓✗] (\d+(?:\.\d+)?) s (test\/unit\/\S+\.test\.mjs)$/gm)) out[m[2]] = Math.max(out[m[2]] ?? 0, +m[1]);
  return out;
}

export function calibrate(rounds = 3) {
  const buf = Buffer.alloc(4096, 7);
  let best = Infinity;
  for (let k = 0; k < rounds; k++) {
    const t = process.hrtime.bigint();
    let h = buf;
    for (let i = 0; i < 60000; i++) h = createHash('sha256').update(h).update(buf).digest();
    best = Math.min(best, Number(process.hrtime.bigint() - t) / 1e6);
  }
  return best;
}

export const speedFactor = (ms, { refMs, min, max } = SPEED) => Math.min(max, Math.max(min, ms / refMs));

export const scaled = ({ fileSecs, wallSecs }, factor) => ({ fileSecs: +(fileSecs * factor).toFixed(1), wallSecs: +(wallSecs * factor).toFixed(1) });

export const fastLimit = ms => scaled(FAST, speedFactor(ms));

/** @returns {string[]} the over-budget lines (a warning, never a failure); empty when the run is inside its budget */
export function budget(results, { fileSecs, wallSecs }, wall, tier) {
  const fix = tier === 'fast'
    ? 'Make it faster, or put `// tier: heavy` in its first lines: then it runs in the merge queue instead of on every PR.'
    : 'Split it like the hair writer: a stamped table plus small tripwire tests (the hair rows of .claude/CLAUDE.md).';
  const over = results.filter(r => r.secs > fileSecs).map(r => `${r.file} took ${r.secs.toFixed(1)} s, over the ${tier} tier's ${fileSecs} s a file. ${fix}`);
  if (wallSecs && wall > wallSecs) over.push(tier === 'fast' ? `the fast tier took ${wall.toFixed(0)} s of wall time, over its ${wallSecs} s. Make the slowest files below faster or move them to the heavy tier.` : `this heavy leg took ${wall.toFixed(0)} s of wall time, over its ${wallSecs} s (the job is cancelled at 10 min). Split the slowest files below, or run it by hand with more legs (checks.yml, the legs input), or raise HEAVY.shards and the fallback in checks.yml together.`);
  return over;
}

/** Each file in its own `node --test` child, `jobs` at a time. */
export function runFiles(files, { jobs, root = ROOT, extraEnv = {}, onDone = () => {} }) {
  const results = [], queue = [...files];
  const one = f => new Promise(done => {
    const t = Date.now(), env = { ...noGitEnv(), ...extraEnv };
    const p = spawn(process.execPath, ['--test', f], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    p.on('close', code => { const r = { file: f, code, secs: (Date.now() - t) / 1000, out }; results.push(r); onDone(r); done(); });
  });
  const worker = async () => { while (queue.length) await one(queue.shift()); };
  return Promise.all(Array.from({ length: Math.min(jobs, files.length) }, worker)).then(() => results);
}

export const skipped = out => Math.max(0, ...[...out.matchAll(/^(?:ℹ|#) skipped (\d+)$/gm)].map(m => +m[1]));

/** The name of the first test that failed in a `node --test` output (spec or tap), or null. */
export function firstFailing(out) {
  const names = [...out.matchAll(/^\s*(?:✖|not ok \d+ -) (.+?)(?: \([\d.]+ms\))?(?: # .*)?$/gm)].map(m => m[1]).filter(n => n !== 'failing tests:');
  return names.find(n => !/\.test\.mjs$/.test(n)) ?? names[0] ?? null;
}

const arg = (argv, k) => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };
export const jobsFor = (env = process.env) => env.CI ? Math.max(1, availableParallelism() - 1) : Math.min(4, availableParallelism());
export const slowestOf = (rs, n = 5) => [...rs].sort((a, b) => b.secs - a.secs).slice(0, n).map(r => ({ file: r.file, secs: +r.secs.toFixed(1) }));
const slowest = rs => slowestOf(rs).map(r => `${r.secs.toFixed(1)} ${r.file.replace(/^test\/unit\//, '')}`).join(' · ');
const summary = text => process.env.GITHUB_STEP_SUMMARY && appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);

export const reportOf = (tier, results, wall, leg = null) => ({
  tier, leg, files: results.length, wall: +wall.toFixed(1),
  failed: results.filter(r => r.code !== 0).map(r => ({ file: r.file, test: firstFailing(r.out), code: r.code })),
  slowest: slowestOf(results),
});

function report(failed) {
  for (const r of failed) console.log(`\n✗ ${r.file} (exit ${r.code}, ${r.secs.toFixed(1)} s)\n${r.out}`);
}

const machineLine = (ms = calibrate()) => `machine: ${availableParallelism()} cores, ${cpus()[0]?.model.trim() || 'unknown cpu'}, calibration ${ms.toFixed(0)} ms (ref ${SPEED.refMs} ms), speed factor ${speedFactor(ms).toFixed(2)}`;

async function fast(argv, root) {
  const ms = calibrate(), limit = fastLimit(ms), machine = machineLine(ms), files = tiers(root).fast;
  console.log(`fast: ${files.length} files`);
  const t = Date.now();
  const results = await runFiles(files, { jobs: jobsFor(), root });
  const wall = (Date.now() - t) / 1000, failed = results.filter(r => r.code !== 0);
  report(failed);
  const head = `${machine}\nfast: ${files.length} files, ${wall.toFixed(1)} s wall (budget ${limit.wallSecs} s, ${limit.fileSecs} s a file)\nslowest five: ${slowest(results)}`;
  console.log(head); summary(head);
  for (const o of budget(results, limit, wall, 'fast')) console.log(`warning: ${o}`);
  if (failed.length) console.log(`✗ ${failed.length} fast file(s) failed: ${failed.map(r => r.file).join(', ')}`);
  const out = arg(argv, '--report');
  if (out) writeFileSync(out, JSON.stringify(reportOf('fast', results, wall)));
  return failed.length ? 1 : 0;
}

async function heavy(argv, root) {
  const [k, n] = (arg(argv, '--shard') || '1/1').split('/').map(Number), { heavy: every, secs } = tiers(root);
  const mine = pack(every, secs, n, jobsFor())[k - 1];
  console.log(`heavy leg ${k}/${n}: ${mine.length} of ${every.length} heavy files`);
  for (const f of mine) console.log(`  run ${f}  (~${secs[f]} s)`);
  if (argv.includes('--dry-run') || !mine.length) return 0;
  console.log(machineLine());
  const t = Date.now();
  const results = await runFiles(mine, { jobs: jobsFor(), root, onDone: r => console.log(`${r.code ? '✗' : '✓'} ${r.secs.toFixed(1)} s ${r.file}`) });
  const wall = (Date.now() - t) / 1000, failed = results.filter(r => r.code !== 0);
  report(failed);
  const head = `heavy leg ${k}/${n}: ${results.length} files, ${wall.toFixed(1)} s wall\nslowest five: ${slowest(results)}`;
  console.log(head); summary(head);
  for (const o of budget(results, { fileSecs: HEAVY.fileSecs, wallSecs: HEAVY.legSecs }, wall, 'heavy')) console.log(`warning: ${o}`);
  const out = arg(argv, '--report');
  if (out) writeFileSync(out, JSON.stringify(reportOf('heavy', results, wall, `${k}/${n}`)));
  return failed.length ? 1 : 0;
}

async function writeTimes(root) {
  const chunks = []; for await (const c of process.stdin) chunks.push(c);
  const times = legTimes(Buffer.concat(chunks).toString('utf8')), heavyFiles = tiers(root).heavy, hit = Object.keys(times).filter(f => heavyFiles.includes(f));
  for (const f of hit) writeFileSync(join(root, f), withSecs(readFileSync(join(root, f), 'utf8'), times[f]));
  console.log(`heavy markers: CI seconds written for ${hit.length} of ${heavyFiles.length} heavy files`);
  return hit.length ? 0 : 1;
}

export async function main(argv = process.argv.slice(2), root = ROOT) {
  const cmd = argv[0];
  root = realpathSync(root);
  if (cmd === 'fast') return fast(argv.slice(1), root);
  if (cmd === 'heavy') return heavy(argv, root);
  if (cmd === 'times') return writeTimes(root);
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 9).join('\n').replace(/^\/\/ ?/gm, ''));
  return cmd ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main();
