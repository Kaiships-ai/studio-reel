#!/usr/bin/env node
// Mutation audit of the stick-man gates: does each gate's test suite fail when the gate's behaviour breaks?
// For every gate it finds the test files that import or spawn it and runs them once clean with V8 coverage. Then it
// applies one generic mutant at a time and runs only the clean-passing files that executed the mutated offset. A mutant
// those tests still pass is a survivor: a known-bad gate the suite cannot tell from the real one. Dev-only audit, never
// run by CI.
//   node tools/run/mutants.mjs [--gates a,b] [--jobs 2] [--out DIR] [--max-test-secs 90] [--sample N --seed S] [--list]
//                              [--root DIR] [--gates-dir REL] [--tests-dir REL]
// The repository is never written: each worker mutates its own copy of the working tree in the temp folder, restores
// the gate after every mutant, and removes the copy on exit, SIGINT or SIGTERM.
import { execFileSync, spawn } from 'node:child_process';
import { constants, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'acorn';
import { fullAncestor } from 'acorn-walk';
import { noGitEnv } from './git-env.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const LINKED = ['node_modules', '.pixi'];
const SKIPPED = new Set(['.git', 'films', ...LINKED]);

const FLIP = { '>': '>=', '>=': '>', '<': '<=', '<=': '<' };
const FAULTY = /^(fault|fail|bad|problem|warn|flag)/i;
const FAULT_LIST = /fault|fail|problem|error|issue|bad|miss|over|warn/i;
const UNMEASURED = /unmeasured|unchecked|unknown|partial/i;
const LIMIT = /^[A-Z][A-Z0-9_]*$/;
export const OPS = ['compare', 'fault removed', 'unmeasured++ removed', 'null guard removed', 'limit +50%', 'ok forced true'];

const nameOf = n => n?.type === 'Identifier' ? n.name : n?.type === 'MemberExpression' && !n.computed ? n.property.name : null;
const isNullish = n => (n.type === 'Literal' && n.value === null && n.raw === 'null') || (n.type === 'Identifier' && n.name === 'undefined');
const isNullCheck = n => n.type === 'BinaryExpression' && ['==', '===', '!=', '!=='].includes(n.operator)
  && (isNullish(n.left) || isNullish(n.right) || [n.left, n.right].some(s => s.type === 'UnaryExpression' && s.operator === 'typeof'));
const exits = s => ['ReturnStatement', 'ContinueStatement', 'BreakStatement', 'ThrowStatement'].includes(s.type)
  || (s.type === 'BlockStatement' && s.body.length === 1 && exits(s.body[0]));
const isFaultCall = n => {
  if (n.type !== 'CallExpression') return false;
  if (n.callee.type === 'Identifier') return FAULTY.test(n.callee.name);
  if (nameOf(n.callee) !== 'push') return false;
  if (FAULT_LIST.test(nameOf(n.callee.object) || '')) return true;
  return n.arguments.some(a => (a.type === 'CallExpression' && FAULTY.test(nameOf(a.callee) || ''))
    || (a.type === 'ObjectExpression' && a.properties.some(p => ['kind', 'what'].includes(p.key?.name))));
};
// A call whose value nothing reads: removing it can only drop the fault it records.
const unused = (n, parent, grand) => parent.type === 'ExpressionStatement' || parent.type === 'SequenceExpression'
  || (parent.type === 'ArrowFunctionExpression' && parent.body === n)
  || (parent.type === 'LogicalExpression' && parent.right === n && grand?.type === 'ExpressionStatement');
const numbersIn = n => n.type === 'Literal' && typeof n.value === 'number' ? [n]
  : n.type === 'UnaryExpression' && n.operator === '-' ? numbersIn(n.argument)
  : n.type === 'ObjectExpression' ? n.properties.flatMap(p => p.value ? numbersIn(p.value) : [])
  : n.type === 'ArrayExpression' ? n.elements.flatMap(e => e ? numbersIn(e) : []) : [];

/** Every mutant site in a gate's source: { op, line, start, end, from, to }, sorted by position. */
export function mutantsOf(src) {
  const ast = parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true, locations: true });
  const out = [], seen = new Set();
  const add = (op, start, end, to, line) => {
    const key = `${op}:${start}:${end}`;
    if (!seen.has(key)) { seen.add(key); out.push({ op, line, start, end, from: src.slice(start, end), to }); }
  };
  fullAncestor(ast, (n, _state, anc) => {
    const parent = anc[anc.length - 2], grand = anc[anc.length - 3];
    if (n.type === 'BinaryExpression' && FLIP[n.operator]) {
      const gap = src.slice(n.left.end, n.right.start), at = n.left.end + gap.search(/[<>]=?/);
      add('compare', at, at + n.operator.length, FLIP[n.operator], n.loc.start.line);
    }
    if (isFaultCall(n) && parent && unused(n, parent, grand)) add('fault removed', n.start, n.end, 'void 0', n.loc.start.line);
    if ((n.type === 'UpdateExpression' && n.operator === '++' && UNMEASURED.test(nameOf(n.argument) || ''))
      || (n.type === 'AssignmentExpression' && n.operator === '+=' && UNMEASURED.test(nameOf(n.left) || ''))) {
      add('unmeasured++ removed', n.start, n.end, 'void 0', n.loc.start.line);
    }
    if (n.type === 'LogicalExpression' && ['||', '&&'].includes(n.operator)) {
      if (isNullCheck(n.left)) add('null guard removed', n.start, n.end, `(${src.slice(n.right.start, n.right.end)})`, n.loc.start.line);
      else if (isNullCheck(n.right)) add('null guard removed', n.start, n.end, `(${src.slice(n.left.start, n.left.end)})`, n.loc.start.line);
    }
    if (n.type === 'IfStatement' && !n.alternate && isNullCheck(n.test) && exits(n.consequent)) add('null guard removed', n.start, n.end, ';', n.loc.start.line);
    if (n.type === 'VariableDeclarator' && parent?.kind === 'const' && LIMIT.test(n.id.name || '') && n.init) {
      for (const lit of numbersIn(n.init)) if (lit.value !== 0) add('limit +50%', lit.start, lit.end, String(+(lit.value * 1.5).toPrecision(12)), lit.loc.start.line);
    }
    if (n.type === 'Property' && !n.computed && (n.key.name === 'ok' || n.key.value === 'ok') && !(n.value.type === 'Literal' && n.value.value === true)) {
      if (n.shorthand) add('ok forced true', n.start, n.end, 'ok: true', n.loc.start.line);
      else add('ok forced true', n.value.start, n.value.end, 'true', n.loc.start.line);
    }
  });
  return out.sort((a, b) => a.start - b.start);
}

export const apply = (src, m) => src.slice(0, m.start) + m.to + src.slice(m.end);

// A gate on the gate contract (it imports defineGate from lib/gate.mjs) is also run by the contract's test, which finds
// such gates by a scan and never names them.
const DEFINES_GATE = /^\s*import\s*\{[^}]*\bdefineGate\b[^}]*\}\s*from\s*['"][^'"]*\blib\/gate\.mjs['"]/m;
const CONTRACT_TEST = /tools\/gates\/lib\/gate\.mjs/;

/** Test files (relative to root) that import or spawn the gate at gateRel, or run every gate on the contract. */
export function testsOf(root, testsDir, gateRel, all) {
  const name = basename(gateRel).replace(/\.mjs$/, '').replace(/[-.]/g, c => `\\${c}`);
  const dir = basename(dirname(gateRel));
  // A basename another file shares must name its folder too ('gates/x.mjs', join(GATES, 'x.mjs') is ambiguous then).
  const shared = all.filter(f => basename(f) === basename(gateRel)).length > 1;
  const re = shared ? new RegExp(`${dir}(/|\\\\/)${name}\\.mjs`) : new RegExp(`(^|[/'"\`\\s])${name}\\.mjs`);
  const contract = existsSync(join(root, gateRel)) && DEFINES_GATE.test(readFileSync(join(root, gateRel), 'utf8'));
  return (existsSync(join(root, testsDir)) ? readdirSync(join(root, testsDir)) : []).filter(f => f.endsWith('.test.mjs')).sort()
    .map(f => `${testsDir}/${f}`).filter(f => { const t = readFileSync(join(root, f), 'utf8'); return re.test(t) || (contract && CONTRACT_TEST.test(t)); });
}

const walk = (root, d = '') => readdirSync(join(root, d), { withFileTypes: true }).flatMap(e =>
  SKIPPED.has(e.name) && !d ? [] : e.name === 'node_modules' ? [] : e.isDirectory() ? walk(root, join(d, e.name)) : e.name.endsWith('.mjs') ? [join(d, e.name)] : []);

const children = new Set(), copies = new Set();

// NODE_TEST_CONTEXT would make a child `node --test` report to the test that runs this audit and exit 0 on failure.
const testEnv = () => { const env = noGitEnv(); delete env.NODE_TEST_CONTEXT; return env; };

function runTest(cwd, file, secs, cov = null) {
  return new Promise(done => {
    const t = Date.now(), env = testEnv();
    if (cov) env.NODE_V8_COVERAGE = cov;
    const p = spawn(process.execPath, ['--test', file], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    let out = '';
    p.stdout.on('data', d => out = (out + d).slice(-4000)); p.stderr.on('data', d => out = (out + d).slice(-4000));
    children.add(p);
    const timer = setTimeout(() => { try { process.kill(-p.pid, 'SIGKILL'); } catch {} }, secs * 1000);
    p.on('close', (code, signal) => {
      clearTimeout(timer); children.delete(p);
      done({ code, timedOut: signal === 'SIGKILL', secs: (Date.now() - t) / 1000, out });
    });
  });
}

// V8 block coverage of the gates one test file ran, in every process it started (a spawned gate CLI included):
// { [gate path]: [ranges of one process, ...] }. An offset runs when the innermost range around it counted > 0.
function coverageOf(dir, copy, wanted) {
  const prefix = pathToFileURL(realpathSync(copy)).href + '/', by = {};
  for (const f of existsSync(dir) ? readdirSync(dir) : []) {
    for (const s of JSON.parse(readFileSync(join(dir, f), 'utf8')).result) {
      const rel = s.url.startsWith(prefix) ? decodeURIComponent(s.url.slice(prefix.length)) : null;
      if (!wanted.has(rel)) continue;
      (by[rel] ??= []).push(s.functions.flatMap(fn => fn.ranges));
    }
  }
  return by;
}
export const runs = (procs, off) => (procs || []).some(ranges => {
  let best = null;
  for (const r of ranges) if (r.startOffset <= off && off < r.endOffset && (!best || r.endOffset - r.startOffset <= best.endOffset - best.startOffset)) best = r;
  return best?.count > 0;
});

// A file whose every test skips (no ffmpeg, no browser) passes whatever the gate does: it is not used. The summary
// starts with ℹ (spec reporter) or # (tap, which older node picks when stdout is not a terminal).
const count = (out, k) => +(out.match(new RegExp(`^(?:ℹ|#) ${k} (\\d+)$`, 'm'))?.[1] ?? 0);
function baseline(b) {
  const tests = count(b.out, 'tests'), skipped = count(b.out, 'skipped') + count(b.out, 'todo');
  const state = b.timedOut ? 'slow' : b.code !== 0 ? 'fail' : tests && skipped >= tests ? 'skipped' : 'pass';
  return { state, skipped: skipped ? `${skipped}/${tests}` : undefined, secs: b.secs, cover: b.cover };
}

const git = (cwd, ...args) => execFileSync('git', args, { cwd, env: noGitEnv(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });
const worktrees = new Map();
const topOf = root => { try { return realpathSync(git(root, 'rev-parse', '--show-toplevel').trim()); } catch { return null; } };

function makeCopy(root, log) {
  const dir = mkdtempSync(join(tmpdir(), 'mutants-copy-'));
  copies.add(dir);
  if (topOf(root) === realpathSync(root)) {
    git(root, 'worktree', 'add', '--detach', '--force', dir, 'HEAD');
    worktrees.set(dir, root);
    const z = git(root, 'ls-files', '-z', '-m', '-o', '-d', '--exclude-standard').split('\0').filter(f => f && !SKIPPED.has(f.split('/')[0]));
    for (const f of new Set(z)) {
      if (existsSync(join(root, f))) { mkdirSync(dirname(join(dir, f)), { recursive: true }); cpSync(join(root, f), join(dir, f), { recursive: true }); }
      else rmSync(join(dir, f), { force: true });
    }
  } else cpSync(root, dir, { recursive: true, mode: constants.COPYFILE_FICLONE, filter: src => !SKIPPED.has(relative(root, src)) });
  for (const l of LINKED) if (existsSync(join(root, l))) symlinkSync(realpathSync(join(root, l)), join(dir, l));
  log(`copy ${dir}`);
  return dir;
}

function removeCopy(dir) {
  const root = worktrees.get(dir);
  if (root) { try { git(root, 'worktree', 'remove', '--force', dir); } catch {} try { git(root, 'worktree', 'prune'); } catch {} worktrees.delete(dir); }
  rmSync(dir, { recursive: true, force: true });
  copies.delete(dir);
}

function cleanup() {
  for (const p of children) try { process.kill(-p.pid, 'SIGKILL'); } catch {}
  for (const d of [...copies]) try { removeCopy(d); } catch {}
  copies.clear();
}

// Stratified by gate: each gate gets its share of n by its number of sites (at least one), picked by a seeded shuffle.
export function pick(counts, n, seed = 1) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  let x = seed >>> 0 || 1;
  const rand = () => (x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32;
  return Object.fromEntries(Object.entries(counts).map(([g, c]) => {
    const k = Math.min(c, Math.max(c ? 1 : 0, Math.round(n * c / total))), idx = [...Array(c).keys()];
    for (let i = c - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return [g, new Set(idx.slice(0, k))];
  }));
}

export const OUTCOMES = ['killed', 'survived', 'no-coverage', 'timeout', 'flaky', 'error'];

/**
 * Run the audit. Returns one report per gate, and writes each to out/gates/<gate>.json as it finishes.
 * Each mutant runs only the passing test files whose clean run executed its offset, fastest first, each with 3x its
 * clean time (at least `timeoutFloor` s), and stops at the first confirmed failure. Outcomes: killed (a test failed and
 * failed again on a re-run), survived, no-coverage (no test runs that line), error (the mutant does not parse), timeout
 * (a test ran out of time: load or an endless loop, not proof the mutant is caught, so never scored) and flaky (a test
 * failed once and passed on the re-run: not scored either). A confirmed kill wins over flaky, flaky over timeout, timeout over survived.
 */
export async function audit({ root = REPO, gatesDir = 'styles/stick-man/tools/gates', testsDir = 'test/unit', only = null, files = null, keep = () => true, onCover = null, testsFor = () => [], jobs = 2, out, maxTestSecs = 90, timeoutFloor = 10, timeoutMult = 5, sample = null, seed = 1, log = () => {} }) {
  root = resolve(root);
  const all = walk(root);
  const gates = files ? [...files].sort() : readdirSync(join(root, gatesDir)).filter(f => f.endsWith('.mjs')).sort()
    .map(f => `${gatesDir}/${f}`).filter(g => !only || only.includes(basename(g, '.mjs')));
  const wanted = new Set(gates);
  const src = Object.fromEntries(gates.map(g => [g, readFileSync(join(root, g), 'utf8')]));
  const sites = Object.fromEntries(gates.map(g => { try { return [g, mutantsOf(src[g]).filter(m => keep(g, m))]; } catch (e) { log(`${g}: does not parse (${e.message})`); return [g, null]; } }));
  const chosen = sample ? pick(Object.fromEntries(gates.map(g => [g, sites[g]?.length ?? 0])), sample, seed) : null;
  mkdirSync(join(out, 'gates'), { recursive: true });
  const covDir = mkdtempSync(join(tmpdir(), 'mutants-cov-'));
  copies.add(covDir);
  const baselines = new Map(), queue = [...gates], reports = [];
  const worker = async () => {
    let copy = null;
    while (queue.length) {
      const gate = queue.shift(), t0 = Date.now(), list = sites[gate];
      const tests = [...new Set([...testsOf(root, testsDir, gate, all), ...testsFor(gate)])].sort();
      const mine = (list || []).filter((_, i) => !chosen || chosen[gate].has(i));
      const r = { gate, sites: list?.length ?? 0, sampled: mine.length, na: OPS.filter(op => !list?.some(m => m.op === op)), tests: [], mutants: [], secs: 0 };
      if ((mine.length || files) && tests.length) {
        copy ??= makeCopy(root, log);
        for (const f of tests) {
          if (!baselines.has(f)) {
            const cov = join(covDir, f.replace(/\W/g, '_'));
            baselines.set(f, runTest(copy, f, maxTestSecs, cov).then(b => baseline({ ...b, cover: coverageOf(cov, copy, wanted) })));
          }
          const b = await baselines.get(f);
          r.tests.push({ file: f, baseline: b.state, skipped: b.skipped, secs: +b.secs.toFixed(1), cover: b.cover[gate] });
        }
      }
      const used = r.tests.filter(x => x.baseline === 'pass').sort((a, b) => a.secs - b.secs);
      const file = copy && join(copy, gate);
      for (const m of mine) {
        const t = Date.now(), rec = { at: `${gate}:${m.line}`, op: m.op, from: m.from.slice(0, 80), to: m.to.slice(0, 80), tests: [], outcome: 'no-coverage' };
        const covering = used.filter(x => runs(x.cover, m.start)), text = apply(src[gate], m);
        let parses = true;
        try { parse(text, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true }); } catch { parses = false; }
        if (!parses) rec.outcome = 'error';
        else if (covering.length) {
          rec.outcome = 'survived';
          writeFileSync(file, text);
          try {
            for (const x of covering) {
              rec.tests.push(x.file);
              const secs = Math.max(timeoutFloor, Math.ceil(x.secs * timeoutMult));
              const res = await runTest(copy, x.file, secs);
              if (res.timedOut) { if (rec.outcome === 'survived') rec.outcome = 'timeout'; continue; }
              if (res.code === 0) continue;
              const again = await runTest(copy, x.file, secs);   // a failure counts only if it repeats
              if (!again.timedOut && again.code !== 0) { rec.outcome = 'killed'; break; }
              rec.outcome = 'flaky';
            }
          } finally { writeFileSync(file, src[gate]); }
        }
        rec.secs = +((Date.now() - t) / 1000).toFixed(1);
        r.mutants.push(rec);
      }
      onCover?.(gate, r.tests.filter(x => x.baseline === 'pass' || x.baseline === 'fail').map(x => x.cover));
      for (const x of r.tests) delete x.cover;
      for (const o of OUTCOMES) r[o] = r.mutants.filter(m => m.outcome === o).length;
      r.state = !list ? 'unparsed' : !list.length ? 'no sites' : !tests.length ? 'no tests' : !used.length ? 'no passing tests' : 'ran';
      r.secs = +((Date.now() - t0) / 1000).toFixed(1);
      writeFileSync(join(out, 'gates', `${files ? gate.replace(/\.mjs$/, '').replace(/\W/g, '_') : basename(gate, '.mjs')}.json`), JSON.stringify(r, null, 1));
      reports.push(r);
      log(`${r.state === 'ran' ? '✓' : '·'} ${basename(gate)} ${r.state}: ${OUTCOMES.map(o => `${r[o]} ${o}`).join(', ')} (${r.secs} s)`);
    }
    if (copy) removeCopy(copy);
  };
  try { await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, gates.length)) }, worker)); }
  finally { rmSync(covDir, { recursive: true, force: true }); copies.delete(covDir); }
  return reports.sort((a, b) => a.gate.localeCompare(b.gate));
}

/** killed / (killed + survived); timeouts, flaky mutants, no-coverage and errors are reported beside it and left out; 95 % margin, finite population. */
export function score(reports) {
  const sum = o => reports.reduce((s, r) => s + r[o], 0);
  const killed = sum('killed'), survived = sum('survived'), n = killed + survived;
  const sites = reports.reduce((s, r) => s + r.sites, 0), sampled = reports.reduce((s, r) => s + r.sampled, 0);
  const p = n ? killed / n : 0, N = Math.round(n * sites / (sampled || 1));
  const margin = n ? 1.96 * Math.sqrt(p * (1 - p) / n) * Math.sqrt(N > n ? (N - n) / (N - 1) : 0) : 0;
  return { sites, sampled, killed, survived, noCoverage: sum('no-coverage'), timeouts: sum('timeout'), flaky: sum('flaky'), errors: sum('error'), score: +p.toFixed(3), margin: +margin.toFixed(3), noCoverageShare: +(sum('no-coverage') / (sampled || 1)).toFixed(3) };
}

export function table(reports) {
  const pct = r => r.killed + r.survived ? `${Math.round(100 * r.killed / (r.killed + r.survived))} %` : '';
  const rows = reports.map(r => `| ${basename(r.gate)} | ${r.state} | ${r.sites} | ${r.sampled} | ${r.killed} | ${r.survived} | ${r['no-coverage']} | ${r.timeout} | ${r.flaky} | ${r.error} | ${pct(r)} | ${r.tests.map(t => `${basename(t.file, '.test.mjs')} ${t.baseline}`).join(', ')} | ${r.secs} |`);
  return ['| gate | state | sites | run | killed | survived | no-coverage | timeout | flaky | error | score | tests (baseline) | s |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|', ...rows].join('\n');
}

const arg = (argv, k) => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {   // the usage is the header comment; never start a run
    const lines = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1), end = lines.findIndex(l => !l.startsWith('//'));
    console.log(lines.slice(0, end).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
    process.exit(0);
  }
  const root = resolve(arg(argv, '--root') || REPO), gatesDir = arg(argv, '--gates-dir') || 'styles/stick-man/tools/gates';
  const only = arg(argv, '--gates')?.split(',');
  if (argv.includes('--list')) {
    for (const f of readdirSync(join(root, gatesDir)).filter(f => f.endsWith('.mjs') && (!only || only.includes(basename(f, '.mjs'))))) {
      for (const m of mutantsOf(readFileSync(join(root, gatesDir, f), 'utf8'))) console.log(`${f}:${m.line}\t${m.op}\t${m.from.slice(0, 60)} -> ${m.to.slice(0, 60)}`);
    }
    process.exit(0);
  }
  const out = resolve(arg(argv, '--out') || mkdtempSync(join(tmpdir(), 'mutants-out-')));
  if (!relative(root, out).startsWith('..')) throw new Error(`--out ${out} is inside ${root}: the copies would carry it`);
  const stop = sig => { cleanup(); console.log(`stopped by ${sig}; copies removed`); process.exit(sig === 'SIGINT' ? 130 : 143); };
  process.on('SIGINT', () => stop('SIGINT')); process.on('SIGTERM', () => stop('SIGTERM'));
  process.on('uncaughtException', e => { cleanup(); console.error(e); process.exit(1); });
  console.log(`out ${out}`);
  const t0 = Date.now();
  const reports = await audit({ root, gatesDir, testsDir: arg(argv, '--tests-dir') || 'test/unit', only, jobs: Number(arg(argv, '--jobs')) || 2, out,
    maxTestSecs: Number(arg(argv, '--max-test-secs')) || 90, timeoutFloor: Number(arg(argv, '--timeout-floor')) || 10, timeoutMult: Number(arg(argv, '--timeout-mult')) || 5, sample: Number(arg(argv, '--sample')) || null, seed: Number(arg(argv, '--seed')) || 1, log: s => console.log(s) });
  const totals = { ...score(reports), wall: +((Date.now() - t0) / 1000).toFixed(1) };
  writeFileSync(join(out, 'mutants.json'), JSON.stringify({ totals, reports }, null, 1));
  console.log(`\n${table(reports)}\n\n${JSON.stringify(totals)}\nsurvivors:`);
  for (const r of reports) for (const m of r.mutants) if (m.outcome === 'survived') console.log(`  ${m.at}  ${m.op}: ${m.from} -> ${m.to}`);
  console.log('timeout / flaky (not scored):');
  for (const r of reports) for (const m of r.mutants) if (m.outcome === 'timeout' || m.outcome === 'flaky') console.log(`  ${m.at}  ${m.outcome}  ${m.op}: ${m.from} -> ${m.to}`);
  cleanup();
}
