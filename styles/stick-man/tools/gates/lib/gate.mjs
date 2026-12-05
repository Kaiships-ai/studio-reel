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
// A measure is either a dbg row field the page writes (lib/measures.mjs MEASURES, stamped by shot.mjs) or one the gate
// measures itself when it runs (a declared `code`: the files that compute it, hashed the same way). Its entries sit in
// the row field `in` (the measure's name by default): a list, or an object of entries (actors). A gate that reads more
// than the dbg rows (a film's script, its reel, the kit's face designs, a render) declares `load`, which turns the
// command line into rows; the judge still sees only rows.
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MEASURES, measureVersion, codeVersion } from './measures.mjs';
import { readLines } from './readrecord.mjs';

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
 *        limits.NAME.edge: 'pass' (default: a value at the limit passes, one resolution worse fails) | 'fail' (at the limit
 *          fails, one resolution better passes: a gate whose fault is `>=` / `<=`)
 *        measures: { <measure>: { value: <entry field>, limit: NAME, in?: <row field holding the entries, default the
 *          measure's name>, code?: [<files under styles/stick-man that measure it>] (a measure the gate takes itself; else
 *          a dbg row field in lib/measures.mjs), required?: true, min?: <lowest valid value> } },
 *        load?(args, film) -> { rows, ctx? } | { error }   (ctx: what the judge needs besides the rows, its third argument)   (args: the --flags as { name: value }, film: the positional path
 *          resolved against the repo root, or null); without it a gate reads the film's review/shot-rows.jsonl or --rows
 *        controlCtx?: the ctx the controls and the generated cases are judged with
 *        after?(verdict, film, args)   writes the gate's report file (review/<gate>.md) once the verdict is made
 *        judge(rows, limitValues, ctx) -> { faults: [], checked, unmeasured, nothing?, info? }   (pure: no fs, argv, exit,
 *          console; info: what the report shows besides the faults, passed through as verdict.info)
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
    if (L.edge != null && !['pass', 'fail'].includes(L.edge)) refuse(id, `limit ${k}: edge must be 'pass' or 'fail'`);
  }
  for (const k of ['load', 'after', 'report']) if (def[k] != null && typeof def[k] !== 'function') refuse(id, `${k} must be a function`);
  if (!measures || !Object.keys(measures).length) refuse(id, 'a gate reads at least one measure');
  for (const [k, m] of Object.entries(measures)) {
    if (m?.code != null && !(Array.isArray(m.code) && m.code.length && m.code.every(f => typeof f === 'string'))) refuse(id, `measure ${k}: code must list the files that measure it`);
    if (!m?.code && !MEASURES[k]) refuse(id, `reads "${k}": no such measure in lib/measures.mjs (${Object.keys(MEASURES).join(', ')}), and no code of its own`);
    if (typeof m?.value !== 'string') refuse(id, `measure ${k} names no value field`);
    if (m.in != null && typeof m.in !== 'string') refuse(id, `measure ${k}: in must name a row field`);
    if (!limits[m.limit]) refuse(id, `measure ${k} is judged against "${m.limit}": no such limit`);
  }
  if (!Array.isArray(controls)) refuse(id, 'controls must be a list');
  for (const c of controls) if (!STATES.includes(c.must) || !Array.isArray(c.rows) || !c.name) refuse(id, `control "${c?.name}" needs name, rows and must (${STATES.join('|')})`);
  if (!controls.some(c => c.must === 'FAIL')) refuse(id, 'a gate with no known-bad control (must: FAIL) cannot register');
  if (!controls.some(c => c.must === 'PASS')) refuse(id, 'a gate with no known-good control (must: PASS) cannot register');
  return Object.freeze({ ...def, [GATE]: true });
}

const limitValues = def => Object.fromEntries(Object.entries(def.limits).map(([k, L]) => [k, L.value]));
const versionOf = (k, m) => m.code ? codeVersion(m.code) : measureVersion(k);
const versionsOf = def => Object.fromEntries(Object.entries(def.measures).map(([k, m]) => [k, versionOf(k, m)]));
const count = (id, k, n) => { if (!Number.isInteger(n) || n < 0) throw new Error(`${id} judge: ${k} must be a count, got ${n}`); return n; };

/** rows -> Verdict { gate, state, ok, nothing, faults, checked, unmeasured, gaps, limits, versions } */
export function runGate(def, rows, { frames, ctx } = {}) {
  if (!isGate(def)) throw new Error('runGate takes a gate made by defineGate');
  const versions = versionsOf(def);
  const inRange = [...rows].filter(r => !frames || (r.f >= frames[0] && r.f <= frames[1])).sort((a, b) => a.f - b.f);
  const gaps = [], fresh = [];
  for (const r of inRange) {
    const stale = r.mv == null ? [] : Object.keys(versions).filter(k => r.mv[k] !== versions[k]);
    if (stale.length) gaps.push({ f: r.f, why: stale.map(k => `${k} made by ${r.mv[k] ?? 'no version'}, current ${versions[k]}`).join('; ') });
    else fresh.push(r);
  }
  const J = def.judge(fresh, limitValues(def), ctx || {});
  if (!Array.isArray(J?.faults)) throw new Error(`${def.id} judge: faults must be a list`);
  const checked = count(def.id, 'checked', J.checked), unmeasured = count(def.id, 'unmeasured', J.unmeasured) + gaps.length + (inRange.length ? 0 : 1);
  const state = J.faults.length ? 'FAIL' : unmeasured ? 'UNMEASURED' : checked ? 'PASS' : 'NOTHING';
  return { gate: def.id, state, ok: passes(state), nothing: !!fresh.length && !!J.nothing, faults: J.faults, checked, unmeasured, gaps, limits: limitValues(def), versions, ...(J.info ? { info: J.info } : {}) };
}

/** the dbg rows a gate reads: --rows <file>, else <film>/review/shot-rows.jsonl -> { rows } | { error } */
export function readRows(A, film, usage) {
  const rowsFile = A.rows || (film && path.join(film, 'review', 'shot-rows.jsonl'));
  if (!rowsFile || !fs.existsSync(rowsFile)) return { error: rowsFile ? `no rows at ${path.relative(ROOT, rowsFile)} (make them with shot.mjs --dbg)\n${usage}` : usage };
  const got = readLines(rowsFile);
  return got.ok ? { rows: got.value } : { error: `UNMEASURED: ${got.why}` };
}

/** argv (CLI or a GATES.json run's args) -> { verdict } or { usage } / { error } (exit 2). A film folder reads review/shot-rows.jsonl,
 *  or what the gate's load makes of it. Async: a gate's load may import the film's reel. */
export async function evaluate(def, argv) {
  argv = [...argv];
  if (argv.includes('--help') || argv.includes('-h')) return { usage: def.usage };
  const A = {}; let film = null;
  if (argv[0] && !argv[0].startsWith('--')) film = path.resolve(ROOT, argv.shift());
  for (let i = 0; i < argv.length; i += 2) A[argv[i].replace(/^--/, '')] = argv[i + 1];
  let rows, ctx;
  if (def.load) {
    const L = await def.load(A, film);
    if (L?.error || L?.usage) return { error: L.error || L.usage };
    if (!Array.isArray(L?.rows)) throw new Error(`${def.id} load: must return { rows } or { error }`);
    ({ rows, ctx } = L);
  } else {
    const L = readRows(A, film, def.usage);
    if (L.error) return L;
    rows = L.rows;
  }
  let frames;
  if (A.frames != null) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(A.frames);
    if (!m || (m[2] != null && +m[2] < +m[1])) return { error: `bad --frames ${A.frames}: give a frame (120) or a range a-b with a <= b (120-300)` };
    frames = [+m[1], +(m[2] ?? m[1])];
  }
  const verdict = runGate(def, rows, { frames, ctx });
  if (def.after) await def.after(verdict, film, A);
  return { verdict, json: !!A.json };
}

/** the CLI of a gate on the contract: prints its report and summary (or the verdict as JSON), returns the exit code */
export async function cli(def, argv) {
  const r = await evaluate(def, argv);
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
const list = x => Array.isArray(x) ? x : x && typeof x === 'object' ? Object.values(x) : [];
const entries = (rows, k) => rows.flatMap(r => list(r[k]));
const setValue = (rows, k, field, v) => { const R = clone(rows); for (const e of entries(R, k)) e[field] = v; return R; };

/** [{ name, run: () => Verdict, ok: state => boolean, want }] for a gate; the contract test asserts each */
export function knownBad(def) {
  const out = [], add = (name, rows, ok, want, opts) => out.push({ name: `${def.id}: ${name}`, run: () => runGate(def, rows, { ctx: def.controlCtx, ...opts }), ok, want });
  const is = s => [x => x === s, s], notPass = [x => !passes(x), 'never PASS or NOTHING'];
  for (const c of def.controls) add(`control "${c.name}"`, c.rows, ...is(c.must));
  const good = def.controls.filter(c => c.must === 'PASS');
  add('no rows', [], ...is('UNMEASURED'));
  add('no rows in --frames', good[0].rows, ...is('UNMEASURED'), { frames: [1e9, 1e9] });
  const versions = versionsOf(def);
  add('rows stamped with the current measure versions judge as unstamped', good[0].rows.map(r => ({ ...clone(r), mv: versions })), ...is(runGate(def, good[0].rows, { ctx: def.controlCtx }).state));
  for (const [k, m] of Object.entries(def.measures)) {
    const L = def.limits[m.limit], at = m.in || k, users = good.filter(c => entries(c.rows, at).some(e => e[m.value] != null));
    if (!users.length) { out.push({ name: `${def.id}: a PASS control measures ${k}.${m.value}`, run: () => ({ state: 'none' }), ok: () => false, want: `a control with must: PASS and a ${at} entry carrying ${m.value}` }); continue; }
    const c = users[0], set = v => setValue(c.rows, at, m.value, v);
    add(`${k}.${m.value} stripped (null) in "${c.name}"`, set(null), ...notPass);
    add(`${k}.${m.value} removed in "${c.name}"`, (() => { const R = clone(c.rows); for (const e of entries(R, at)) delete e[m.value]; return R; })(), ...notPass);
    if (m.required) add(`${at} removed in "${c.name}"`, c.rows.map(r => { const x = clone(r); delete x[at]; return x; }), ...notPass);
    // a measure that is not a number (or under its declared min) measured nothing: never a pass
    for (const bad of ['abc', NaN, Infinity, ...(m.min != null ? [m.min - 5] : [])]) add(`${k}.${m.value} garbage (${String(bad)}) in "${c.name}"`, set(bad), ...notPass);
    add(`${k} stale measure version in "${c.name}"`, c.rows.map(r => ({ ...clone(r), mv: { ...versions, [k]: 'stale' } })), ...is('UNMEASURED'));
    // the limit's edge: at the limit passes and one resolution worse fails (edge 'fail': at the limit fails, one better passes)
    const step = (L.worse === 'higher' ? 1 : -1) * L.resolution, near = d => +(L.value + d).toFixed(10);
    if (L.edge === 'fail') {
      add(`${k}.${m.value} one resolution better (${near(-step)}) passes`, set(near(-step)), ...is('PASS'));
      add(`${k}.${m.value} at the limit ${m.limit} ${L.value} fails`, set(L.value), ...is('FAIL'));
    } else {
      add(`${k}.${m.value} at the limit ${m.limit} ${L.value} passes`, set(L.value), ...is('PASS'));
      add(`${k}.${m.value} one resolution worse (${near(step)}) fails`, set(near(step)), ...is('FAIL'));
    }
  }
  return out;
}
