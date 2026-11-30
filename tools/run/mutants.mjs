#!/usr/bin/env node
// Mutation audit of the stick-man gates: does each gate's test suite fail when the gate's behaviour breaks?
// For every gate it finds the test files that import or spawn it, runs them once clean (baseline), then applies one
// generic mutant at a time and runs those tests again. A mutant the tests still pass is a survivor: a known-bad gate
// the suite cannot tell from the real one. Dev-only audit, never run by CI.
//   node tools/run/mutants.mjs [--gates a,b] [--jobs 2] [--out DIR] [--max-test-secs 90] [--list]
//                              [--root DIR] [--gates-dir REL] [--tests-dir REL]
// The repository is never written: each worker mutates its own copy of the working tree in the temp folder, restores
// the gate after every mutant, and removes the copy on exit, SIGINT or SIGTERM.
import { spawn } from 'node:child_process';
import { constants, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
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

/** Test files (relative to root) that import or spawn the gate at gateRel. */
export function testsOf(root, testsDir, gateRel, all) {
  const name = basename(gateRel).replace(/\.mjs$/, '').replace(/[-.]/g, c => `\\${c}`);
  const dir = basename(dirname(gateRel));
  // A basename another file shares must name its folder too ('gates/x.mjs', join(GATES, 'x.mjs') is ambiguous then).
  const shared = all.filter(f => basename(f) === basename(gateRel)).length > 1;
  const re = shared ? new RegExp(`${dir}(/|\\\\/)${name}\\.mjs`) : new RegExp(`(^|[/'"\`\\s])${name}\\.mjs`);
  return readdirSync(join(root, testsDir)).filter(f => f.endsWith('.test.mjs')).sort()
    .map(f => `${testsDir}/${f}`).filter(f => re.test(readFileSync(join(root, f), 'utf8')));
}

const walk = (root, d = '') => readdirSync(join(root, d), { withFileTypes: true }).flatMap(e =>
  SKIPPED.has(e.name) && !d ? [] : e.name === 'node_modules' ? [] : e.isDirectory() ? walk(root, join(d, e.name)) : e.name.endsWith('.mjs') ? [join(d, e.name)] : []);

const children = new Set(), copies = new Set();

// NODE_TEST_CONTEXT would make a child `node --test` report to the test that runs this audit and exit 0 on failure.
const testEnv = () => { const env = noGitEnv(); delete env.NODE_TEST_CONTEXT; return env; };

function runTest(cwd, file, secs) {
  return new Promise(done => {
    const t = Date.now();
    const p = spawn(process.execPath, ['--test', file], { cwd, env: testEnv(), stdio: ['ignore', 'pipe', 'pipe'], detached: true });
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

// A file whose every test skips (no ffmpeg, no browser) passes whatever the gate does: it is not used. The summary
// starts with ℹ (spec reporter) or # (tap, which older node picks when stdout is not a terminal).
const count = (out, k) => +(out.match(new RegExp(`^(?:ℹ|#) ${k} (\\d+)$`, 'm'))?.[1] ?? 0);
function baseline(b) {
  const tests = count(b.out, 'tests'), skipped = count(b.out, 'skipped') + count(b.out, 'todo');
  const state = b.timedOut ? 'slow' : b.code !== 0 ? 'fail' : tests && skipped >= tests ? 'skipped' : 'pass';
  return { state, skipped: skipped ? `${skipped}/${tests}` : undefined, secs: b.secs };
}

function makeCopy(root, log) {
  const dir = mkdtempSync(join(tmpdir(), 'mutants-copy-'));
  copies.add(dir);
  cpSync(root, dir, { recursive: true, mode: constants.COPYFILE_FICLONE, filter: src => !SKIPPED.has(relative(root, src)) });
  for (const l of LINKED) if (existsSync(join(root, l))) symlinkSync(realpathSync(join(root, l)), join(dir, l));
  log(`copy ${dir}`);
  return dir;
}

function cleanup() {
  for (const p of children) try { process.kill(-p.pid, 'SIGKILL'); } catch {}
  for (const d of copies) try { rmSync(d, { recursive: true, force: true }); } catch {}
  copies.clear();
}

/** Run the audit. Returns one report per gate, and writes each to out/gates/<gate>.json as it finishes. */
export async function audit({ root = REPO, gatesDir = 'styles/stick-man/tools/gates', testsDir = 'test/unit', only = null, jobs = 2, out, maxTestSecs = 90, log = () => {} }) {
  root = resolve(root);
  const all = walk(root);
  const gates = readdirSync(join(root, gatesDir)).filter(f => f.endsWith('.mjs')).sort()
    .map(f => `${gatesDir}/${f}`).filter(g => !only || only.includes(basename(g, '.mjs')));
  mkdirSync(join(out, 'gates'), { recursive: true });
  const baselines = new Map(), queue = [...gates], reports = [];
  const worker = async () => {
    let copy = null;
    while (queue.length) {
      const gate = queue.shift(), t0 = Date.now(), src = readFileSync(join(root, gate), 'utf8');
      let sites;
      try { sites = mutantsOf(src); } catch (e) { sites = null; log(`${gate}: does not parse (${e.message})`); }
      const tests = testsOf(root, testsDir, gate, all);
      const r = { gate, sites: sites?.length ?? 0, applied: 0, killed: 0, timeouts: 0, survived: [], na: OPS.filter(op => !sites?.some(m => m.op === op)), tests: [], used: [], secs: 0 };
      if (sites?.length && tests.length) {
        copy ??= makeCopy(root, log);
        for (const f of tests) {
          if (!baselines.has(f)) baselines.set(f, runTest(copy, f, maxTestSecs).then(baseline));
          const b = await baselines.get(f);
          r.tests.push({ file: f, baseline: b.state, skipped: b.skipped, secs: +b.secs.toFixed(1) });
        }
        const used = r.tests.filter(x => x.baseline === 'pass').sort((a, b) => a.secs - b.secs);
        r.used = used.map(x => x.file);
        const file = join(copy, gate);
        if (used.length) for (const m of sites) {
          writeFileSync(file, apply(src, m));
          let verdict = 'survived';
          try {
            for (const x of used) {
              const res = await runTest(copy, x.file, Math.ceil(x.secs * 3 + 20));
              if (res.timedOut) { verdict = 'timeout'; break; }
              if (res.code !== 0) { verdict = 'killed'; break; }
            }
          } finally { writeFileSync(file, src); }
          r.applied++;
          if (verdict === 'survived') r.survived.push({ at: `${gate}:${m.line}`, op: m.op, from: m.from.slice(0, 80), to: m.to.slice(0, 80) });
          else { r.killed++; if (verdict === 'timeout') r.timeouts++; }
        }
      }
      r.state = !sites ? 'unparsed' : !sites.length ? 'no sites' : !tests.length ? 'no tests' : !r.used.length ? 'no passing tests' : 'ran';
      r.secs = +((Date.now() - t0) / 1000).toFixed(1);
      writeFileSync(join(out, 'gates', `${basename(gate, '.mjs')}.json`), JSON.stringify(r, null, 1));
      reports.push(r);
      log(`${r.state === 'ran' ? '✓' : '·'} ${basename(gate)} ${r.state}: ${r.applied} applied, ${r.killed} killed, ${r.survived.length} survived (${r.secs} s)`);
    }
    if (copy) { rmSync(copy, { recursive: true, force: true }); copies.delete(copy); }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, gates.length)) }, worker));
  return reports.sort((a, b) => a.gate.localeCompare(b.gate));
}

export function table(reports) {
  const pct = r => r.applied ? `${Math.round(100 * r.survived.length / r.applied)} %` : '';
  const rows = reports.map(r => `| ${basename(r.gate)} | ${r.state} | ${r.sites} | ${r.applied} | ${r.killed} | ${r.survived.length} | ${pct(r)} | ${r.tests.map(t => `${basename(t.file)} (${t.baseline} ${t.secs} s)`).join(', ')} | ${r.na.join(', ')} | ${r.secs} |`);
  return ['| gate | state | sites | applied | killed | survived | survived % | tests (baseline) | ops with no site | s |', '|---|---|---|---|---|---|---|---|---|---|', ...rows].join('\n');
}

const arg = (argv, k) => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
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
    maxTestSecs: Number(arg(argv, '--max-test-secs')) || 90, log: s => console.log(s) });
  const wall = +((Date.now() - t0) / 1000).toFixed(1);
  const sum = k => reports.reduce((s, r) => s + (typeof r[k] === 'number' ? r[k] : r[k].length), 0);
  const totals = { gates: reports.length, ran: reports.filter(r => r.state === 'ran').length, applied: sum('applied'), killed: sum('killed'), survived: sum('survived'), wall };
  writeFileSync(join(out, 'mutants.json'), JSON.stringify({ totals, reports }, null, 1));
  console.log(`\n${table(reports)}\n\n${JSON.stringify(totals)}\nsurvivors:`);
  for (const r of reports) for (const s of r.survived) console.log(`  ${s.at}  ${s.op}: ${s.from} -> ${s.to}`);
  cleanup();
}
