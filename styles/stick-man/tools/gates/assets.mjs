// Asset checks (stage 2, ◇3): the breakdown the shot list asks for, what the kit already has, the story states shot by
// shot, and the set measured against the distances the story promises.
//   node styles/stick-man/tools/gates/assets.mjs films/<slug> [--json 1]   -> review/assets.md, exit 1 on a FAIL
// Shot fields read: set, cast [], props [], state { key: value }, reset [] (REEL_DATA.md, Shot list). Storyboard `measures`.
// They are BREAKDOWN in fresh.mjs (kept out of the ◇2 review hash; a unit test fails when this file reads another field):
//   [{ "name": "door 9 to trunk", "story": "34 steps", "meters": 25.5, "tol": 0.1, "module": "set/motel.js",
//      "path": ["door9", [-0.9, -2.7], "breezeway", "trunk"] }]   (names = PLACES / MARKS / DOOR keys of the set module)
// On the gate contract (lib/gate.mjs): load reads the film into one row: `checks`, one entry per check (A1-A4) with
// `fails`, the count of FAIL findings, judged against FAILS (0); and `sets`, one entry per storyboard measure with `err`,
// the set's length against the story's (len / meters - 1), judged against TOL (0.1, or the measure's own `tol`) unless
// the measure records an approved `cheat`. A count or an error that is not a number measured nothing: never a pass.
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadFilm } from '#tools/run/shotlist.mjs';
import { BREAKDOWN } from './fresh.mjs';
import { defineGate, runGate, cli } from './lib/gate.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
export const TOL = 0.1, FAILS = 0;
const CODE = ['tools/gates/assets.mjs', 'tools/run/shotlist.mjs'];

function setConsts(file) {
  const src = fs.readFileSync(file, 'utf8'), scope = {};
  for (const m of src.matchAll(/^export const ([A-Z_]+) = ([[{](?:(?!\nexport )[\s\S])*?[\]}]);[ \t]*(?:\/\/.*)?$/gm)) {
    try { scope[m[1]] = Function(...Object.keys(scope), `return (${m[2]});`)(...Object.values(scope)); } catch { /* not a plain literal */ }
  }
  return scope;
}

// the film folder -> { rows: [{ f: 0, checks, sets }], ctx: { doc } } | { error }
export function measure(DIR) {
  let L; try { L = loadFilm(DIR); } catch (e) { return { error: e.message }; }
  // only the breakdown (plus id, size, film): a field read here that is not in BREAKDOWN is undefined, never a silent read
  const only = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]));
  const SB = { film: L.SB.film, ...only(L.SB, BREAKDOWN.storyboard) }, shots = L.shots.map(s => ({ id: s.id, size: s.size, ...only(s, BREAKDOWN.shot) }));
  const checks = new Map(['A1', 'A2', 'A3', 'A4'].map(id => [id, { id, found: [] }])), sets = []; let seq = 0;
  const add = (lvl, id, where, msg) => checks.get(id).found.push({ lvl, id, where, msg, seq: seq++ });

  // ---- breakdown
  const need = {};
  for (const s of shots) {
    if (s.size === 'CARD') continue;
    if (!s.set && !s.cast && !s.props) add('FAIL', 'A1', s.id, 'no breakdown fields (set, cast, props): the asset list is built from them');
    for (const [kind, list] of [['set', s.set ? [s.set] : []], ['cast', s.cast || []], ['prop', s.props || []]])
      for (const n of list) (need[`${kind}:${n}`] ||= { kind, name: n, shots: [] }).shots.push(s.id);
  }
  // ---- where each asset lives: the kit (shared), this film (film-local), or nowhere yet
  const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(m?js|json)$/.test(e.name) ? [path.join(d, e.name)] : []) : [];
  const KIT = ['styles/stick-man/kit', 'styles/stick-man/engine'].flatMap(d => walk(path.join(ROOT, d))).map(f => fs.readFileSync(f, 'utf8')).join('\n');
  const filmRoot = (() => { let d = DIR; while (d !== ROOT && !fs.existsSync(path.join(d, 'reel.js'))) d = path.dirname(d); return d === ROOT ? DIR : d; })();
  const LOCAL = walk(filmRoot).filter(f => !f.includes(`${path.sep}review${path.sep}`)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
  // an asset "exists" where its name is a key, an id string or a builder: 'flashlight', flashlight:, BUILD.flashlight, SPECS.COP
  const has = (src, n) => { const k = n.replace(/[^a-z0-9]+/gi, '[ _-]?');
    return new RegExp(`(['"\`])${k}\\1|\\b${k}\\s*[:=(]|\\.${k}\\b`, 'i').test(src); };
  for (const a of Object.values(need)) a.where = has(KIT, a.name) ? 'kit' : has(LOCAL, a.name) ? 'film-local' : 'to build';
  const local = Object.values(need).filter(a => a.where === 'film-local' && a.shots.length >= 3);
  for (const a of local) add('WARN', 'A2', a.name, `film-local but used in ${a.shots.length} shots: if the series reuses it, move it to the kit with its rule`);
  // ---- states: numeric states never go backwards unless a shot says so (reset), and a jump of more than one needs a reason
  const states = {};
  for (const s of shots) for (const [k, v] of Object.entries(s.state || {})) (states[k] ||= []).push({ id: s.id, v, reset: (s.reset || []).includes(k) });
  for (const [k, seq2] of Object.entries(states)) for (let i = 1; i < seq2.length; i++) {
    const a = Number(seq2[i - 1].v), b = Number(seq2[i].v);
    if (Number.isFinite(a) && Number.isFinite(b) && b < a && !seq2[i].reset) add('FAIL', 'A3', `${seq2[i - 1].id}→${seq2[i].id}`, `${k} goes back from ${a} to ${b} with no reset: a continuity slip`);
  }
  // ---- measures: the set's distances against the story's numbers (judged in judge)
  for (const m of SB.measures || []) {
    const file = path.resolve(DIR, m.module);
    if (!fs.existsSync(file)) { add('FAIL', 'A4', m.name, `set module ${m.module} not found`); continue; }
    const C = setConsts(file), pt = p => Array.isArray(p) ? p : C.PLACES?.[p] || C.MARKS?.[p] || null;
    const pts = m.path.map(pt);
    if (pts.some(p => !p)) { add('FAIL', 'A4', m.name, `unknown place in ${JSON.stringify(m.path)}`); continue; }
    const len = pts.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
    sets.push({ name: m.name, story: m.story, meters: m.meters, len, err: len / m.meters - 1, ...(m.tol != null && { tol: m.tol }), ...(m.cheat && { cheat: m.cheat }), seq: seq++ });
  }
  const doc = [
    '## Breakdown', '', '| Asset | Kind | Shots | Lives in |', '| --- | --- | --- | --- |',
    ...Object.values(need).sort((a, b) => b.shots.length - a.shots.length).map(a => `| ${a.name} | ${a.kind} | ${a.shots.length}: ${a.shots.slice(0, 8).join(' ')}${a.shots.length > 8 ? ' …' : ''} | ${a.where} |`), '',
    '## States by shot', '', ...Object.entries(states).map(([k, q]) => `- **${k}**: ${q.map(x => `${x.id}=${x.v}`).join(' → ')}`), '',
    '## Measures', '', '| What | Story | Set | Error |', '| --- | --- | --- | --- |', ...sets.map(m => `| ${m.name} | ${m.story} (${m.meters} m) | ${m.len.toFixed(1)} m | ${Math.round(m.err * 100)} % |`)];
  const C = [...checks.values()].map(c => ({ ...c, fails: c.found.filter(x => x.lvl === 'FAIL').length }));
  return { rows: [{ f: 0, checks: C, sets }], ctx: { doc: { film: SB.film || path.basename(DIR), lines: doc, assets: Object.keys(need).length, measures: sets.length } } };
}

// rows -> { faults, checked, unmeasured, info: { findings (seq order), warns, doc } }
const count = n => Number.isInteger(n) && n >= 0, num = x => typeof x === 'number' && Number.isFinite(x);
function judge(rows, { TOL, FAILS }, { doc } = {}) {
  const faults = [], findings = []; let checked = 0, unmeasured = 0;
  for (const r of rows) {
    if (!Array.isArray(r.checks)) { unmeasured++; continue; }
    for (const c of r.checks) {
      if (!count(c.fails)) { unmeasured++; continue; }
      checked++; const found = Array.isArray(c.found) ? c.found : [];
      findings.push(...found.filter(x => x.lvl !== 'FAIL'));
      if (c.fails > FAILS) { const bad = found.filter(x => x.lvl === 'FAIL'); faults.push(...(bad.length ? bad : [{ lvl: 'FAIL', id: c.id, where: '-', msg: `${c.fails} failing`, seq: -1 }])); }
    }
    for (const m of Array.isArray(r.sets) ? r.sets : []) {
      const tol = m.tol ?? TOL;
      if (!num(m.err) || !num(tol) || tol < 0) { unmeasured++; continue; }
      checked++;
      if (Math.abs(m.err) > tol && !m.cheat) faults.push({ lvl: 'FAIL', id: 'A4', where: m.name, seq: m.seq ?? -1,
        msg: `the set measures ${num(m.len) ? m.len.toFixed(1) : '?'} m, the story promises ${m.story} ≈ ${m.meters} m (${m.err > 0 ? '+' : ''}${Math.round(m.err * 100)} %): rebuild to scale, or record an approved cheat` });
    }
  }
  const all = [...faults, ...findings].sort((a, b) => a.seq - b.seq);
  return { faults, checked, unmeasured, info: { findings: all, warns: findings.filter(x => x.lvl === 'WARN').length, ...(doc && { doc }) } };
}

const entry = (id, fails) => ({ id, fails, found: Array.from({ length: fails }, (_, i) => ({ lvl: 'FAIL', id, where: 'SH010', msg: 'x', seq: i })) });
const clean = ['A1', 'A2', 'A3', 'A4'].map(id => entry(id, 0));
const door = (err, o = {}) => ({ name: 'door to car', story: '20 steps', meters: 15, len: 15 * (1 + err), err, seq: 9, ...o });
export const gate = defineGate({
  id: 'assets',
  usage: 'usage: assets.mjs films/<slug> [--json 1]',
  limits: { TOL: { value: TOL, resolution: 0.001, worse: 'higher' }, FAILS: { value: FAILS, resolution: 1, worse: 'higher' } },
  measures: { checks: { code: CODE, value: 'fails', limit: 'FAILS', required: true, min: 0 }, sets: { code: CODE, value: 'err', limit: 'TOL' } },
  load: (A, film) => film ? measure(film) : { error: gate.usage },
  judge,
  after: (v, film) => {
    if (!film || !v.info?.doc) return;
    const { findings, doc } = v.info, nF = v.faults.length;
    const md = [`# Asset check · ${doc.film}`, '', `**${v.state}**: ${nF} FAIL, ${findings.length - nF} WARN`, '',
      '## Findings', '', '| Level | Check | Where | What |', '| --- | --- | --- | --- |', ...findings.map(o => `| ${o.lvl} | ${o.id} | ${o.where} | ${o.msg} |`), '', ...doc.lines];
    fs.mkdirSync(path.join(film, 'review'), { recursive: true });
    fs.writeFileSync(path.join(film, 'review/assets.md'), md.join('\n') + '\n');
  },
  report: v => v.unmeasured ? [`${v.unmeasured} check(s) or measure(s) measured nothing (a count or an error that is not a number)`] : [],
  summary: v => `review/assets.md: ${v.state} · ${v.faults.length} FAIL, ${v.info?.warns ?? 0} WARN · ${v.info?.doc?.assets ?? 0} assets, ${v.info?.doc?.measures ?? 0} measures`,
  controls: [
    { name: 'a full breakdown and a set 4 % long', rows: [{ f: 0, checks: clean, sets: [door(0.04)] }], must: 'PASS' },
    { name: 'a set 30 % long with an approved cheat', rows: [{ f: 0, checks: clean, sets: [door(0.3, { cheat: 'Kai approved a short run' })] }], must: 'PASS' },
    { name: 'a set 30 % short', rows: [{ f: 0, checks: clean, sets: [door(-0.3)] }], must: 'FAIL' },
    { name: 'a set 15 % long against its own tol 0.2', rows: [{ f: 0, checks: clean, sets: [door(0.15, { tol: 0.2 })] }], must: 'PASS' },
    { name: 'a shot with no breakdown fields', rows: [{ f: 0, checks: [entry('A1', 1), ...clean.slice(1)], sets: [] }], must: 'FAIL' },
    { name: 'a measure whose length is garbage', rows: [{ f: 0, checks: clean, sets: [door(0, { err: 'x' })] }], must: 'UNMEASURED' },
  ],
});
export default gate;

// the film folder -> the Verdict (lib/gate.mjs) | { error }
export const assets = DIR => { const M = measure(DIR); return M.error ? M : runGate(gate, M.rows, { ctx: M.ctx }); };

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));
