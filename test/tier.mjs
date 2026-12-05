#!/usr/bin/env node
// test/tier.mjs: the unit tests in two tiers. A file whose first lines hold `// tier: heavy` is heavy; every other
// test/unit/*.test.mjs is fast.
//   node test/tier.mjs fast [--base REF]            every fast file, timed (the merge queue, nightly); with --base only the
//                                                   fast files whose traced reads (test/fast.json) the change touches (PRs, pre-push)
//   node test/tier.mjs fastguards [file...]         run fast files traced and write what they read to test/fast.json
//   node test/tier.mjs heavy --shard k/n [--base REF | --all]   this leg's share of the heavy files the change needs, traced
//   node test/tier.mjs plan [--base REF | --all]    which heavy files the change needs, and why
//   node test/tier.mjs guards [file...]             run heavy files traced and write what they read to test/heavy.json
// A heavy file runs when the change touches a path in its guards (test/heavy.json, written by `guards` from a traced
// run, never by hand), and every heavy leg checks that what the file read this time is still inside its guards.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { availableParallelism, cpus, tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { noGitEnv } from '../tools/run/git-env.mjs';

export const FAST = { fileSecs: 15, wallSecs: 120 };
export const SPEED = { refMs: 190, min: 1, max: 1.6 };
export const HEAVY = { fileSecs: 480, legSecs: 480, shards: 4 };   // a leg's test wall stays well under the job's 10 min cap (Linux 28/11: 166-310 s)
export const MARK = /^\/\/ tier: heavy$/m;
export const GUARDS = 'test/heavy.json';
export const FIX = file => `Fix: \`node test/tier.mjs guards ${file}\` and commit ${GUARDS}. Before the next push of such a change: \`node test/tier.mjs stale --base origin/main\` (traces the change's heavy files and rewrites ${GUARDS}).`;
// A change to any of these runs every heavy file: the tier machinery itself, or what every test loads.
export const RUN_ALL = ['test/tier.mjs', 'test/trace.mjs', GUARDS, '.github/workflows/checks.yml', 'package.json', 'package-lock.json', 'pixi.lock'];
// A change to any of these runs every fast file: the heavy list, the fast guards, the env every test file gets, CI config.
export const FAST_GUARDS = 'test/fast.json';
export const FAST_RUN_ALL = [...RUN_ALL, FAST_GUARDS, 'tools/run/git-env.mjs', '.github'];
export const FAST_FIX = `Fix: \`node test/tier.mjs fast --base origin/main\` rewrites ${FAST_GUARDS} with what the picked files read; commit it.`;
const UNKNOWN_SECS = 60;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TRACE = join(ROOT, 'test', 'trace.mjs');

export const tierOf = src => MARK.test(src.split('\n').slice(0, 5).join('\n')) ? 'heavy' : 'fast';

export function tiers(root = ROOT) {
  const files = readdirSync(join(root, 'test', 'unit')).filter(f => f.endsWith('.test.mjs')).sort().map(f => `test/unit/${f}`);
  const out = { fast: [], heavy: [] };
  for (const f of files) out[tierOf(readFileSync(join(root, f), 'utf8'))].push(f);
  return out;
}

export function trackedSets(root = ROOT) {
  const files = new Set(spawnSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).stdout.split('\n').filter(Boolean));
  const dirs = new Set(['.']);
  for (const f of files) for (let d = dirname(f); d !== '.'; d = dirname(d)) dirs.add(d);
  const seen = new Map(), ignored = rel => seen.get(rel) ?? seen.set(rel, [rel, rel + '/'].some(p => spawnSync('git', ['check-ignore', '-q', '--no-index', p], { cwd: root }).status === 0)).get(rel);
  return { files, dirs, ignored };
}

// The guard a traced line stands for: a file under test/ or at the root guards itself, any other file its folder, a
// listed folder itself. Paths git does not track (outside the repo, temp output, ignored folders, node_modules and
// .pixi, whose lockfiles are in RUN_ALL) guard nothing. A missing path guards the tracked folder it would be in.
// fine (the fast tier): every file guards itself and a missing path guards itself, unless its top folder is ignored.
export function guardOf(line, root, { files, dirs, ignored = () => false }, { fine = false } = {}) {
  const kind = line[0], abs = line.slice(2);
  if (kind === 'o') return 'always';
  const rel = relative(root, abs).split('\\').join('/');
  if (rel.startsWith('..') || isAbsolute(rel)) return null;
  if (/^(node_modules|\.pixi)(\/|$)/.test(rel)) return null;
  if (files.has(rel)) return fine || !rel.includes('/') || rel.startsWith('test/') ? rel : dirname(rel);
  if (dirs.has(rel || '.')) return kind === 'l' ? rel || '.' : null;
  if (!rel.includes('/')) return ignored(rel) ? null : rel;   // films/ is ignored: no PR can change it, and machines differ
  if (fine) return ignored(rel.split('/')[0]) ? null : rel;
  for (let d = dirname(rel); ; d = dirname(d)) { if (dirs.has(d)) return d === '.' ? null : d; if (d === '.') return null; }
}

export const covers = (g, path) => g === '.' || path === g || path.startsWith(`${g}/`);

// What a spawned program (an `o` line) reads, read off its cwd and argv: the repo paths it names. A program that could
// read more is 'always': a shell string, an interpreter, a repo script, git on the repo, or a program the list below does
// not know run inside the repo. A stand-in program the test wrote into the temp folder reads what its argv names.
const INTERPRETER = /^(python[\d.]*|node|nodejs|bash|sh|zsh|dash|fish|ruby|perl|php|osascript|deno|bun|npx|npm|pnpm|yarn|pixi|uv|env|xargs|make|find)$/;
const ARGS_ONLY = /^(ffmpeg|ffprobe|sleep|ps|true|false|echo|uname|which)$/;
const SCRIPT = /\.(py|sh|mjs|cjs|js|ts|rb|pl)$/;
const TMPS = [...new Set([tmpdir(), realpathSync(tmpdir())])];
const within = (p, dir) => { const r = relative(dir, p); return r === '' || (!r.startsWith('..') && !isAbsolute(r)); };

// git on the repo, by subcommand: the repo paths its answer depends on, or null when it could depend on any path or on
// the history. A PR's diff is base...HEAD, so `<base>:<path>` equals the working tree's copy unless <path> changed.
export function gitPaths(args) {
  const a = [...args];
  while (a.length && a[0].startsWith('-')) a.splice(0, ['-c', '-C'].includes(a[0]) ? 2 : 1);
  const [sub, ...rest] = a, dash = rest.indexOf('--'), after = dash < 0 ? [] : rest.slice(dash + 1).filter(p => !p.startsWith(':'));
  const revPaths = rest.filter(t => /^[^-:][^:]*:[^:]+$/.test(t)).map(t => t.slice(t.indexOf(':') + 1));
  if (sub === 'merge-base') return [];
  if (sub === 'rev-parse' && rest.every(t => ['--show-toplevel', '--absolute-git-dir', '--git-dir'].includes(t))) return [];
  if (['show', 'cat-file'].includes(sub)) return revPaths.length && rest.every(t => t.startsWith('-') || revPaths.some(p => t.endsWith(`:${p}`))) ? revPaths : null;
  if (['ls-tree', 'status'].includes(sub)) return after.length && !after.includes('.') ? after : null;
  if (sub === 'hash-object') return rest.filter(t => !t.startsWith('-'));
  return null;
}

export function programGuards(line, root, tracked, tmps = TMPS) {
  const tab = line.indexOf('\t');
  if (tab < 0) return 'always';
  const { cmd, args, cwd, shell } = JSON.parse(line.slice(tab + 1));
  if (shell) return 'always';
  const name = basename(cmd), own = p => within(p, root) && !/^(node_modules|\.pixi)(\/|$)/.test(relative(root, p));
  const fake = isAbsolute(cmd) && tmps.some(t => within(cmd, t));
  const named = [cmd, ...args].flatMap(a => [
    ...[...a.matchAll(/(?:^|[=:,])(\/[^\s'",;=:]+)/g)].map(m => m[1]),
    ...(a.startsWith('-') || /[=:]/.test(a) || isAbsolute(a) || !/[./]/.test(a) ? [] : [resolve(cwd, a)]),
  ]).filter(own);
  if (!fake && (INTERPRETER.test(name) || (isAbsolute(cmd) && own(cmd)))) return 'always';
  if (!fake && name === 'git') {
    const c = args.indexOf('-C'), dir = c >= 0 ? resolve(cwd, args[c + 1]) : cwd;
    if (!within(dir, root)) return named.length ? 'always' : [];
    const paths = resolve(dir) === resolve(root) ? gitPaths(args) : null;
    return paths ? paths.map(p => guardOf(`l ${resolve(root, p)}`, root, tracked, { fine: true })).filter(Boolean) : 'always';
  }
  if (!fake && !ARGS_ONLY.test(name) && within(cwd, root)) return 'always';
  if (named.some(p => SCRIPT.test(p))) return 'always';
  return named.map(p => guardOf(`l ${p}`, root, tracked, { fine: true })).filter(Boolean);
}

// Minimal set: drop a guard another guard already covers. With fine (the fast tier), guards are files, a spawned program
// guards what programGuards finds and a copy or symlink source guards itself; the heavy guards keep folders, 'always'
// for any program, and skip copies.
export function guardsOf(lines, root, tracked, { fine = false } = {}) {
  const all = new Set();
  for (const l of lines) {
    const g = l[0] === 'c' ? (fine ? guardOf(`l ${l.slice(2)}`, root, tracked, { fine }) : null)
      : l[0] === 'o' && fine ? programGuards(l, root, tracked) : guardOf(l, root, tracked, { fine });
    for (const x of Array.isArray(g) ? g : [g]) if (x) all.add(x);
  }
  return all.has('always') ? 'always' : minimal(all);
}

const minimal = gs => { const all = [...new Set(gs)]; return all.filter(g => !all.some(h => h !== g && covers(h, g))).sort(); };

/** @returns {{ file: string, why: string }[]} the heavy files a change needs; changed null means every file */
export function select({ heavy, guards, changed, runAll = RUN_ALL }) {
  if (!changed) return heavy.map(file => ({ file, why: 'every file (no base, nightly, merge queue, by hand or the heavy-all label)' }));
  const all = changed.find(c => runAll.some(a => covers(a, c)));
  return heavy.flatMap(file => {
    const g = guards[file]?.guards;
    const why = all ? `${all} changed`
      : !g ? 'no guards entry yet'
      : g === 'always' ? 'reads through a program the tracer cannot follow'
      : (c => c && `${c} changed`)(changed.find(c => g.some(x => covers(x, c))));
    return why ? [{ file, why }] : [];
  });
}

/** Longest first onto the lightest of n legs; the same input gives the same legs on every machine. */
export function pack(files, secs, n) {
  const legs = Array.from({ length: n }, () => ({ s: 0, files: [] }));
  for (const f of [...files].sort((a, b) => (secs[b] ?? UNKNOWN_SECS) - (secs[a] ?? UNKNOWN_SECS) || a.localeCompare(b))) {
    const leg = legs.reduce((m, l) => l.s < m.s ? l : m);
    leg.s += secs[f] ?? UNKNOWN_SECS; leg.files.push(f);
  }
  return legs.map(l => l.files);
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

/** @returns {string[]} the failure lines; empty when the run is inside its budget */
export function budget(results, { fileSecs, wallSecs }, wall, tier) {
  const fix = tier === 'fast'
    ? 'Make it faster, or put `// tier: heavy` in its first lines and run `node test/tier.mjs guards <file>`: then it runs in the heavy legs when a path it reads changes.'
    : 'Split it like the hair writer: a stamped table plus small tripwire tests (the hair rows of .claude/CLAUDE.md).';
  const over = results.filter(r => r.secs > fileSecs).map(r => `${r.file} took ${r.secs.toFixed(1)} s, over the ${tier} tier's ${fileSecs} s a file. ${fix}`);
  if (wallSecs && wall > wallSecs) over.push(tier === 'fast' ? `the fast tier took ${wall.toFixed(0)} s of wall time, over its ${wallSecs} s. Make the slowest files below faster or move them to the heavy tier.` : `this heavy leg took ${wall.toFixed(0)} s of wall time, over its ${wallSecs} s (the job is cancelled at 10 min). Split the slowest files below, or raise HEAVY.shards and the matrix in checks.yml together.`);
  return over;
}

/** Each file in its own `node --test` child, `jobs` at a time. */
export function runFiles(files, { jobs, root = ROOT, trace = null, extraEnv = {}, onDone = () => {} }) {
  const results = [], queue = [...files]; let n = 0;
  const one = f => new Promise(done => {
    const t = Date.now(), env = { ...noGitEnv(), ...extraEnv };
    if (trace) Object.assign(env, { TIER_TRACE: join(trace, `${n++}-${f.replace(/\W/g, '_')}.trace`), NODE_OPTIONS: `${env.NODE_OPTIONS || ''} --import=${TRACE}`.trim() });
    const p = spawn(process.execPath, ['--test', f], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
    p.on('close', code => { const r = { file: f, code, secs: (Date.now() - t) / 1000, out, trace: env.TIER_TRACE }; results.push(r); onDone(r); done(); });
  });
  const worker = async () => { while (queue.length) await one(queue.shift()); };
  return Promise.all(Array.from({ length: Math.min(jobs, files.length) }, worker)).then(() => results);
}

/** Derived guards a traced run read outside the committed ones. */
export function uncovered(derived, committed) {
  if (committed === 'always') return [];
  if (derived === 'always') return ['always'];
  return derived.filter(g => !(committed || []).some(c => covers(c, g)));
}

const readGuards = (root, file = GUARDS) => existsSync(join(root, file)) ? JSON.parse(readFileSync(join(root, file), 'utf8')) : {};
const arg = (argv, k) => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };
export const jobsFor = (env = process.env) => env.CI ? Math.max(1, availableParallelism() - 1) : Math.min(4, availableParallelism());
const slowest = rs => [...rs].sort((a, b) => b.secs - a.secs).slice(0, 5).map(r => `${r.secs.toFixed(1)} ${r.file.replace(/^test\/unit\//, '')}`).join(' · ');
const summary = text => process.env.GITHUB_STEP_SUMMARY && appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);

// --no-renames: a file moved out of a guarded folder must count at its old path too
export function changedSince(base, root = ROOT) {
  const d = spawnSync('git', ['diff', '--name-only', '--no-renames', `${base}...HEAD`], { cwd: root, encoding: 'utf8' });
  return d.status === 0 ? d.stdout.split('\n').filter(Boolean) : null;
}

function changedFiles(argv, root) {
  if (argv.includes('--all')) return null;
  const base = arg(argv, '--base');
  if (!base) return null;
  const changed = changedSince(base, root);
  if (!changed) console.log(`no usable base "${base}": every heavy file runs`);
  return changed;
}

function report(results, failed) {
  for (const r of failed) console.log(`\n✗ ${r.file} (exit ${r.code}, ${r.secs.toFixed(1)} s)\n${r.out}`);
}

/** Paths edited but not committed: the tests run on the working tree, so they count as changed too. */
export function uncommitted(root = ROOT) {
  const git = (...a) => spawnSync('git', a, { cwd: root, encoding: 'utf8' });
  const d = git('diff', '--name-only', '--no-renames', 'HEAD'), o = git('ls-files', '--others', '--exclude-standard');
  return d.status === 0 && o.status === 0 ? [...d.stdout.split('\n'), ...o.stdout.split('\n')].filter(Boolean) : null;
}

/** The fast files a change needs, read from test/fast.json; changed null means every file. */
export function pickFast({ fast, guards, changed }) {
  return select({ heavy: fast, guards, changed, runAll: FAST_RUN_ALL });
}

/** @returns {{ file: string, guards: string[] | 'always' }[]} picked files that read outside their committed guards */
export function drifted(results, lines, guards, root, tracked) {
  return results.filter(r => !r.code).flatMap(r => {
    const now = guardsOf(lines[r.file], root, tracked, { fine: true }), old = guards[r.file]?.guards;
    if (!uncovered(now, old).length && old) return [];
    return [{ file: r.file, guards: now === 'always' || old === 'always' ? 'always' : minimal([...(old || []), ...now]) }];
  });
}

// One line per test file, so a guards change is a one-line diff.
const writeJson = (root, file, all) => writeFileSync(join(root, file), `{\n${Object.keys(all).sort().map(k => `${JSON.stringify(k)}: ${JSON.stringify(all[k])}`).join(',\n')}\n}\n`);

async function fast(argv, root) {
  const ms = calibrate(), factor = speedFactor(ms), limit = fastLimit(ms);
  const machine = `machine: ${availableParallelism()} cores, ${cpus()[0]?.model.trim() || 'unknown cpu'}, calibration ${ms.toFixed(0)} ms (ref ${SPEED.refMs} ms), speed factor ${factor.toFixed(2)}`;
  const { fast: every } = tiers(root), guards = readGuards(root, FAST_GUARDS);
  let changed = changedFiles(argv, root);
  if (changed) { const local = uncommitted(root); changed = local ? [...new Set([...changed, ...local])] : null; }
  const picks = pickFast({ fast: every, guards, changed }), files = picks.map(p => p.file);
  const why = changed ? `picked by ${FAST_GUARDS} for ${changed.length} changed path(s): ${[...new Set(picks.map(p => p.why))].slice(0, 6).join('; ') || 'no fast file reads them'}` : 'every fast file';
  console.log(`fast: ${files.length} of ${every.length} files (${why})`);
  if (!files.length) { summary(`fast: 0 of ${every.length} files: no fast file read a path this change touches (${FAST_GUARDS})`); return 0; }
  const dir = changed && mkdtempSync(join(tmpdir(), 'tier-')), t = Date.now();
  const results = await runFiles(files, { jobs: jobsFor(), root, trace: dir || null });
  const wall = (Date.now() - t) / 1000, failed = results.filter(r => r.code !== 0);
  report(results, failed);
  const over = budget(results, limit, wall, 'fast');
  const head = `${machine}\nfast: ${files.length} files, ${wall.toFixed(1)} s wall (budget ${limit.wallSecs} s, ${limit.fileSecs} s a file)\nslowest: ${slowest(results)}`;
  console.log(head); summary(head);
  for (const o of over) console.log(`${process.env.CI ? '✗' : 'warning:'} ${o}`);
  if (failed.length) console.log(`✗ ${failed.length} fast file(s) failed: ${failed.map(r => r.file).join(', ')}`);
  let drift = [];
  if (dir) {
    drift = drifted(results, Object.fromEntries(results.map(r => [r.file, readTrace(r.trace)])), guards, root, trackedSets(root));
    rmSync(dir, { recursive: true, force: true });
    for (const d of drift) console.log(`✗ ${d.file} read outside its guards in ${FAST_GUARDS}, so a later change to that path would not pick it.`);
    if (drift.length) {
      writeJson(root, FAST_GUARDS, { ...guards, ...Object.fromEntries(drift.map(d => [d.file, { guards: d.guards }])) });
      console.log(`${FAST_GUARDS} is rewritten with what they read: commit it (git add ${FAST_GUARDS} && git commit) and push again. ${FAST_FIX}`);
    }
  }
  return failed.length || drift.length || (process.env.CI && over.length) ? 1 : 0;
}

async function heavy(argv, root) {
  const [k, n] = (arg(argv, '--shard') || '1/1').split('/').map(Number), guards = readGuards(root);
  const picks = select({ heavy: tiers(root).heavy, guards, changed: changedFiles(argv, root) });
  const secs = Object.fromEntries(Object.entries(guards).map(([f, g]) => [f, g.secs]));
  const mine = pack(picks.map(p => p.file), secs, n)[k - 1];
  console.log(`heavy leg ${k}/${n}: ${mine.length} of ${picks.length} picked heavy files`);
  for (const p of picks.filter(p => mine.includes(p.file))) console.log(`  run ${p.file}  (${p.why})`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `run=${mine.length > 0}\n`);
  if (argv.includes('--dry-run') || !mine.length) return 0;
  const dir = mkdtempSync(join(tmpdir(), 'tier-')), tracked = trackedSets(root), t = Date.now();
  const results = await runFiles(mine, { jobs: jobsFor(), root, trace: dir, onDone: r => console.log(`${r.code ? '✗' : '✓'} ${r.secs.toFixed(1)} s ${r.file}`) });
  const failed = results.filter(r => r.code !== 0);
  report(results, failed);
  const stale = results.filter(r => !r.code).flatMap(r => {
    const add = uncovered(guardsOf(readTrace(r.trace), root, tracked), guards[r.file]?.guards);
    return add.length ? [`${r.file} read outside its guards in ${GUARDS}: ${add.join(', ')}. ${FIX(r.file)}`] : [];
  });
  rmSync(dir, { recursive: true, force: true });
  const over = budget(results, { fileSecs: HEAVY.fileSecs, wallSecs: HEAVY.legSecs }, (Date.now() - t) / 1000, 'heavy');
  const head = `heavy leg ${k}/${n}: ${results.length} files, ${((Date.now() - t) / 1000).toFixed(1)} s wall\nslowest: ${slowest(results)}`;
  console.log(head); summary(head);
  for (const o of [...stale, ...over]) console.log(`✗ ${o}`);
  return failed.length || stale.length || over.length ? 1 : 0;
}

export const traceable = (picks, guards) => picks.map(p => p.file).filter(f => guards[f] && guards[f].guards !== 'always');

export function notTraced(results, lines) {
  const failed = results.filter(r => r.code).map(r => `${r.file} (exit ${r.code})`);
  const opaque = results.filter(r => !r.code && lines[r.file].some(l => l[0] === 'o')).map(r => `${r.file} (runs another program)`);
  const all = [...failed, ...opaque];
  return all.length ? `${all.length} file(s) not traced locally: ${all.join(', ')}; CI still checks them` : '';
}

async function stale(argv, root) {
  const base = arg(argv, '--base'), guards = readGuards(root);
  const changed = base && changedSince(base, root);
  if (!changed) { console.log(`no usable base "${base}": guards check skipped (the heavy legs run it)`); return 0; }
  const files = traceable(select({ heavy: tiers(root).heavy, guards, changed: changed.filter(c => !RUN_ALL.includes(c)) }), guards);
  if (!files.length) return 0;
  const dir = mkdtempSync(join(tmpdir(), 'tier-')), tracked = trackedSets(root);
  const results = await runFiles(files, { jobs: 2, root, trace: dir, extraEnv: { PLAYWRIGHT_BROWSERS_PATH: join(dir, 'no-browser') } });
  const next = {}, lines = Object.fromEntries(results.map(r => [r.file, readTrace(r.trace)]));
  const gaps = notTraced(results, lines);
  if (gaps) console.log(gaps);
  for (const r of results.filter(r => !r.code)) {
    const add = uncovered(guardsOf(lines[r.file].filter(l => l[0] !== 'o'), root, tracked), guards[r.file].guards);
    if (add.length) next[r.file] = { secs: Math.round(r.secs * 10) / 10, guards: [...guards[r.file].guards, ...add].sort() };
  }
  rmSync(dir, { recursive: true, force: true });
  if (!Object.keys(next).length) return 0;
  const all = { ...guards, ...next };
  writeFileSync(join(root, GUARDS), `${JSON.stringify(Object.fromEntries(Object.keys(all).sort().map(k => [k, all[k]])), null, 1)}\n`);
  for (const [f, g] of Object.entries(next)) console.log(`✗ ${f} read outside its guards in ${GUARDS}: ${g.guards.filter(x => !guards[f].guards.includes(x)).join(', ')}.`);
  console.log(`${GUARDS} is rewritten with what they read: commit it (git add ${GUARDS} && git commit) and push again.`);
  return 1;
}

const readTrace = f => existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean) : [];

async function writeGuards(argv, root) {
  const { heavy: marked } = tiers(root), named = argv.filter(a => a.endsWith('.test.mjs')).map(a => relative(root, resolve(a)));
  const files = named.length ? named : marked;
  for (const f of files) if (!marked.includes(f)) throw new Error(`${f} has no \`// tier: heavy\` line`);
  const dir = mkdtempSync(join(tmpdir(), 'tier-')), tracked = trackedSets(root);
  const results = await runFiles(files, { jobs: Number(arg(argv, '--jobs')) || 2, root, trace: dir, onDone: r => console.log(`${r.code ? '✗' : '✓'} ${r.secs.toFixed(1)} s ${r.file}`) });
  const failed = results.filter(r => r.code !== 0);
  report(results, failed);
  const old = readGuards(root), next = Object.fromEntries(Object.entries(old).filter(([f]) => marked.includes(f)));
  for (const r of results.filter(r => !r.code)) next[r.file] = { secs: Math.round(r.secs * 10) / 10, guards: guardsOf(readTrace(r.trace), root, tracked) };
  rmSync(dir, { recursive: true, force: true });
  writeFileSync(join(root, GUARDS), `${JSON.stringify(Object.fromEntries(Object.keys(next).sort().map(k => [k, next[k]])), null, 1)}\n`);
  console.log(`${GUARDS}: ${Object.keys(next).length} heavy files${failed.length ? `; ${failed.length} failed and kept their old entry` : ''}`);
  return failed.length ? 1 : 0;
}

async function writeFastGuards(argv, root) {
  const { fast: every } = tiers(root), named = argv.filter(a => a.endsWith('.test.mjs')).map(a => relative(root, resolve(a)));
  for (const f of named) if (!every.includes(f)) throw new Error(`${f} is not a fast test file`);
  const files = named.length ? named : every, dir = mkdtempSync(join(tmpdir(), 'tier-')), tracked = trackedSets(root);
  const results = await runFiles(files, { jobs: jobsFor(), root, trace: dir });
  const failed = results.filter(r => r.code !== 0);
  report(results, failed);
  const next = Object.fromEntries(Object.entries(readGuards(root, FAST_GUARDS)).filter(([f]) => every.includes(f)));
  // a failed file with no entry gets what it read so far; its next passing run adds the rest (the drift check in fast())
  for (const r of results.filter(r => !r.code || !next[r.file])) next[r.file] = { guards: guardsOf(readTrace(r.trace), root, tracked, { fine: true }) };
  rmSync(dir, { recursive: true, force: true });
  writeJson(root, FAST_GUARDS, next);
  console.log(`${FAST_GUARDS}: ${Object.keys(next).length} fast files${failed.length ? `; ${failed.length} failed (an old entry is kept): ${failed.map(r => r.file).join(', ')}` : ''}`);
  return failed.length ? 1 : 0;
}

export async function main(argv = process.argv.slice(2), root = ROOT) {
  const cmd = argv[0];
  root = realpathSync(root);   // traced paths are real paths (process.cwd() resolves symlinks); a symlinked root would match none
  if (cmd === 'fast') return fast(argv.slice(1), root);
  if (cmd === 'fastguards') return writeFastGuards(argv.slice(1), root);
  if (cmd === 'heavy') return heavy(argv, root);
  if (cmd === 'plan') return heavy(['--shard', '1/1', '--dry-run', ...argv], root);
  if (cmd === 'stale') return stale(argv.slice(1), root);
  if (cmd === 'guards') return writeGuards(argv.slice(1), root);
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 9).join('\n').replace(/^\/\/ ?/gm, ''));
  return cmd ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main();
