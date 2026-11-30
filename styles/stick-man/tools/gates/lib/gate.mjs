// The gate contract: one result shape for every gate on it, and the known-bad cases every such gate must pass.
// A gate is a declaration (defineGate): the limits it judges against, the row measures it reads, a pure judge, its
// words, and controls (rows that must PASS and rows that must FAIL). runGate wraps the judge and derives the verdict:
//   state  FAIL        a fault (exit 1)
//          UNMEASURED  no fault, but something was not measured: no rows in range, a row the judge could not read, or a
//                      row whose measure version (lib/measures.mjs) is not the current code's (exit 2)
//          PASS        measured, no fault (exit 0)
//          NOTHING     nothing on screen to judge (exit 0); a gate cannot say PASS having checked nothing
// The judge never writes the state: it returns { faults, checked, unmeasured, nothing }. knownBad(def) generates the
// cases test/unit/gate-contract.test.mjs runs for every gate on the contract: its own controls; no rows and no rows in
// range are UNMEASURED; each measure's value stripped, garbage ('abc', NaN, Infinity, under its min) or a required
// measure's array removed is never a pass; a stale
// measure version is UNMEASURED; the limit's edge splits pass and fail (at the limit passes, one resolution worse fails).
// stagegate.mjs runs a gate on the contract in process (evaluate) and reads the verdict, never the printed text.
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MEASURES, measureVersion } from './measures.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');
export const STATES = Object.freeze(['PASS', 'NOTHING', 'FAIL', 'UNMEASURED']);
const PASSING = new Set(['PASS', 'NOTHING']);
export const passes = state => PASSING.has(state);
export const exitCode = v => v.state === 'FAIL' ? 1 : v.state === 'UNMEASURED' ? 2 : 0;
const GATE = Symbol('gate');
// a gate's source on the contract imports defineGate from lib/gate.mjs (stagegate and the contract test find gates by it)
export const DEFINES_GATE = /^\s*import\s*\{[^}]*\bdefineGate\b[^}]*\}\s*from\s*['"][^'"]*\blib\/gate\.mjs['"]/m;
export const isGate = d => !!d && d[GATE] === true;

function refuse(id, why) { throw new Error(`defineGate ${id || '(no id)'}: ${why}`); }

/**
 * def: { id, usage, limits: { NAME: { value, resolution, worse: 'higher'|'lower' } },
 *        measures: { <row field in lib/measures.mjs>: { value: <entry field>, limit: NAME, required?: true, min?: <lowest valid value> } },
 *        judge(rows, limitValues) -> { faults: [], checked, unmeasured, nothing? }   (pure: no fs, argv, exit, console)
 *        summary(verdict) -> the one result line, report?(verdict) -> lines before it,
 *        controls: [{ name, rows, must: STATE }]   at least one PASS and one FAIL }
 */
export function defineGate(def) {
  const { id, limits, measures, controls } = def || {};
  if (!/^[a-z][a-z0-9-]*$/.test(id || '')) refuse(id, 'id must be a lowercase name');
  for (const k of ['judge', 'summary']) if (typeof def[k] !== 'function') refuse(id, `${k} must be a function`);
  if (!limits || !Object.keys(limits).length) refuse(id, 'a gate judges against at least one limit');
  for (const [k, L] of Object.entries(limits)) {
    if (!Number.isFinite(L?.value)) refuse(id, `limit ${k} has no numeric value`);
    if (!(L.resolution > 0)) refuse(id, `limit ${k} needs a resolution > 0 (the smallest step the rows can show)`);
    if (!['higher', 'lower'].includes(L.worse)) refuse(id, `limit ${k}: worse must be 'higher' or 'lower'`);
  }
  if (!measures || !Object.keys(measures).length) refuse(id, 'a gate reads at least one measure');
  for (const [k, m] of Object.entries(measures)) {
    if (!MEASURES[k]) refuse(id, `reads "${k}": no such measure in lib/measures.mjs (${Object.keys(MEASURES).join(', ')})`);
    if (typeof m?.value !== 'string') refuse(id, `measure ${k} names no value field`);
    if (!limits[m.limit]) refuse(id, `measure ${k} is judged against "${m.limit}": no such limit`);
  }
  if (!Array.isArray(controls)) refuse(id, 'controls must be a list');
  for (const c of controls) if (!STATES.includes(c.must) || !Array.isArray(c.rows) || !c.name) refuse(id, `control "${c?.name}" needs name, rows and must (${STATES.join('|')})`);
  if (!controls.some(c => c.must === 'FAIL')) refuse(id, 'a gate with no known-bad control (must: FAIL) cannot register');
  if (!controls.some(c => c.must === 'PASS')) refuse(id, 'a gate with no known-good control (must: PASS) cannot register');
  return Object.freeze({ ...def, [GATE]: true });
}

const limitValues = def => Object.fromEntries(Object.entries(def.limits).map(([k, L]) => [k, L.value]));
const count = (id, k, n) => { if (!Number.isInteger(n) || n < 0) throw new Error(`${id} judge: ${k} must be a count, got ${n}`); return n; };

/** rows -> Verdict { gate, state, ok, nothing, faults, checked, unmeasured, gaps, limits, versions } */
export function runGate(def, rows, { frames } = {}) {
  if (!isGate(def)) throw new Error('runGate takes a gate made by defineGate');
  const versions = Object.fromEntries(Object.keys(def.measures).map(k => [k, measureVersion(k)]));
  const inRange = [...rows].filter(r => !frames || (r.f >= frames[0] && r.f <= frames[1])).sort((a, b) => a.f - b.f);
  const gaps = [], fresh = [];
  for (const r of inRange) {
    const stale = r.mv == null ? [] : Object.keys(versions).filter(k => r.mv[k] !== versions[k]);
    if (stale.length) gaps.push({ f: r.f, why: stale.map(k => `${k} made by ${r.mv[k] ?? 'no version'}, current ${versions[k]}`).join('; ') });
    else fresh.push(r);
  }
  const J = def.judge(fresh, limitValues(def));
  if (!Array.isArray(J?.faults)) throw new Error(`${def.id} judge: faults must be a list`);
  const checked = count(def.id, 'checked', J.checked), unmeasured = count(def.id, 'unmeasured', J.unmeasured) + gaps.length + (inRange.length ? 0 : 1);
  const state = J.faults.length ? 'FAIL' : unmeasured ? 'UNMEASURED' : checked ? 'PASS' : 'NOTHING';
  return { gate: def.id, state, ok: passes(state), nothing: !!fresh.length && !!J.nothing, faults: J.faults, checked, unmeasured, gaps, limits: limitValues(def), versions };
}

/** argv (CLI or a GATES.json run's args) -> { verdict } or { usage } / { error } (exit 2). A film folder reads review/shot-rows.jsonl. */
export function evaluate(def, argv) {
  argv = [...argv];
  if (argv.includes('--help') || argv.includes('-h')) return { usage: def.usage };
  const A = {}; let rowsFile;
  if (argv[0] && !argv[0].startsWith('--')) { rowsFile = path.join(path.resolve(ROOT, argv[0]), 'review', 'shot-rows.jsonl'); argv.shift(); }
  for (let i = 0; i < argv.length; i += 2) A[argv[i].replace(/^--/, '')] = argv[i + 1];
  rowsFile = A.rows || rowsFile;
  if (!rowsFile || !fs.existsSync(rowsFile)) return { error: rowsFile ? `no rows at ${path.relative(ROOT, rowsFile)} (make them with shot.mjs --dbg)\n${def.usage}` : def.usage };
  const rows = fs.readFileSync(rowsFile, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  let frames;
  if (A.frames != null) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(A.frames);
    if (!m || (m[2] != null && +m[2] < +m[1])) return { error: `bad --frames ${A.frames}: give a frame (120) or a range a-b with a <= b (120-300)` };
    frames = [+m[1], +(m[2] ?? m[1])];
  }
  return { verdict: runGate(def, rows, { frames }), json: !!A.json };
}

/** the CLI of a gate on the contract: prints its report and summary (or the verdict as JSON), returns the exit code */
export function cli(def, argv) {
  const r = evaluate(def, argv);
  if (r.usage) { console.log(r.usage); return 0; }
  if (r.error) { console.error(r.error); return 2; }
  const v = r.verdict;
  if (r.json) console.log(JSON.stringify(v, null, 1));
  else {
    for (const l of def.report?.(v) || []) console.log(l);
    for (const g of v.gaps.slice(0, 3)) console.log(`f${g.f} stale: ${g.why}; make the rows again with shot.mjs --dbg`);
    if (v.gaps.length > 3) console.log(`... ${v.gaps.length - 3} more stale frames`);
    console.log(def.summary(v));
  }
  return exitCode(v);
}

// ---- known-bad cases, generated from the declaration ----
const clone = x => structuredClone(x);
const entries = (rows, k) => rows.flatMap(r => Array.isArray(r[k]) ? r[k] : []);
const setValue = (rows, k, field, v) => { const R = clone(rows); for (const e of entries(R, k)) e[field] = v; return R; };

/** [{ name, run: () => Verdict, ok: state => boolean, want }] for a gate; the contract test asserts each */
export function knownBad(def) {
  const out = [], add = (name, rows, ok, want, opts) => out.push({ name: `${def.id}: ${name}`, run: () => runGate(def, rows, opts), ok, want });
  const is = s => [x => x === s, s], notPass = [x => !passes(x), 'never PASS or NOTHING'];
  for (const c of def.controls) add(`control "${c.name}"`, c.rows, ...is(c.must));
  const good = def.controls.filter(c => c.must === 'PASS');
  add('no rows', [], ...is('UNMEASURED'));
  add('no rows in --frames', good[0].rows, ...is('UNMEASURED'), { frames: [1e9, 1e9] });
  const versions = Object.fromEntries(Object.keys(def.measures).map(k => [k, measureVersion(k)]));
  add('rows stamped with the current measure versions judge as unstamped', good[0].rows.map(r => ({ ...clone(r), mv: versions })), ...is(runGate(def, good[0].rows).state));
  for (const [k, m] of Object.entries(def.measures)) {
    const L = def.limits[m.limit], users = good.filter(c => entries(c.rows, k).some(e => e[m.value] != null));
    if (!users.length) { out.push({ name: `${def.id}: a PASS control measures ${k}.${m.value}`, run: () => ({ state: 'none' }), ok: () => false, want: `a control with must: PASS and a ${k} entry carrying ${m.value}` }); continue; }
    const c = users[0];
    add(`${k}.${m.value} stripped (null) in "${c.name}"`, setValue(c.rows, k, m.value, null), ...notPass);
    add(`${k}.${m.value} removed in "${c.name}"`, (() => { const R = clone(c.rows); for (const e of entries(R, k)) delete e[m.value]; return R; })(), ...notPass);
    if (m.required) add(`${k} array removed in "${c.name}"`, c.rows.map(r => { const x = clone(r); delete x[k]; return x; }), ...notPass);
    // a measure that is not a number (or under its declared min) measured nothing: never a pass
    for (const bad of ['abc', NaN, Infinity, ...(m.min != null ? [m.min - 5] : [])]) add(`${k}.${m.value} garbage (${String(bad)}) in "${c.name}"`, setValue(c.rows, k, m.value, bad), ...notPass);
    add(`${k} stale measure version in "${c.name}"`, c.rows.map(r => ({ ...clone(r), mv: { ...versions, [k]: 'stale' } })), ...is('UNMEASURED'));
    const worse = L.worse === 'higher' ? +(L.value + L.resolution).toFixed(10) : +(L.value - L.resolution).toFixed(10);
    add(`${k}.${m.value} at the limit ${m.limit} ${L.value} passes`, setValue(c.rows, k, m.value, L.value), ...is('PASS'));
    add(`${k}.${m.value} one resolution worse (${worse}) fails`, setValue(c.rows, k, m.value, worse), ...is('FAIL'));
  }
  return out;
}
