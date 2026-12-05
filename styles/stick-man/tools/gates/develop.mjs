// Development checks (◇1, DEVELOP.md): the treatment has what a treatment must have, and every decision it sets is in
// DECISIONS.json with who approved it, so later stages can be checked against it (prepro.mjs D1). A decision is approved
// by an independent reviewer (agent:<id>, person:<name>) at a process step, or by Kai at a touchpoint (GATES.json).
//   node styles/stick-man/tools/gates/develop.mjs films/<slug> [--json 1]   -> review/develop.md, exit 1 on a FAIL
// On the gate contract (lib/gate.mjs): load reads TREATMENT.md and DECISIONS.json into one row whose `checks` hold one
// entry per check run (T0, or T1-T5; D0) with `fails`, the count of what is missing; the judge fails any entry over
// FAILS (0). A WARN never fails. A check whose count is not a whole number >= 0 measured nothing: never a pass.
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineGate, runGate, cli } from './lib/gate.mjs';
import { checkWaiver, readDecisions } from './lib/waiver.mjs';

export const FAILS = 0;
const CODE = ['tools/gates/develop.mjs'];

// a section = a heading that matches, and the text up to the next heading of the same or higher level
function sectionOf(T, re) {
  if (!T) return null;
  const lines = T.split('\n'), i = lines.findIndex(l => /^#+ /.test(l) && re.test(l));
  if (i < 0) {                                   // also a bold lead-in paragraph: **Logline.** text …
    const b = lines.findIndex(l => /^\*\*/.test(l) && re.test(l.split('**')[1] || ''));
    if (b < 0) return null;
    const e = lines.findIndex((l, k) => k > b && !l.trim());
    return lines.slice(b, e < 0 ? undefined : e).join('\n').replace(/^\*\*[^*]*\*\*\s*/, '').trim();
  }
  const lvl = lines[i].match(/^#+/)[0].length, j = lines.findIndex((l, k) => k > i && /^#+ /.test(l) && l.match(/^#+/)[0].length <= lvl);
  return lines.slice(i + 1, j < 0 ? undefined : j).join('\n').trim();
}

// the film folder -> { rows: [{ f: 0, checks: [{ id, fails, warns, found: [{ lvl, id, msg, seq }] }] }] }
export function measure(DIR) {
  const F = p => path.join(DIR, p), checks = new Map(); let seq = 0;
  const open = id => { if (!checks.has(id)) checks.set(id, { id, found: [] }); };
  const add = (lvl, id, msg) => { open(id); checks.get(id).found.push({ lvl, id, msg, seq: seq++ }); };
  const T = fs.existsSync(F('TREATMENT.md')) ? fs.readFileSync(F('TREATMENT.md'), 'utf8') : null;
  const section = re => sectionOf(T, re);
  if (!T) add('FAIL', 'T0', 'TREATMENT.md is missing');
  else {
    for (const id of ['T1', 'T2', 'T3', 'T4', 'T5']) open(id);
    const log = section(/logline/i);
    if (log == null) add('FAIL', 'T1', 'no "Logline" section');
    else {
      const first = log.split(/\n\n/)[0].replace(/[*_]/g, ''), n = first.split(/\s+/).length;
      if (n > 40) add('FAIL', 'T1', `the logline is ${n} words: one sentence, ≤ 40 words`);
      if (!/(must|has to|to |before|or )/i.test(first)) add('WARN', 'T1', 'the logline should name the goal and what is at stake (who must do what, before what, or else)');
    }
    const st = section(/(three|3) structures/i);
    if (st == null) add('FAIL', 'T2', 'no "Three structures" section');
    else {
      const rows = st.split('\n').filter(l => /^\|\s*S?\d|^\s*\d+\.|^- /.test(l));
      if (rows.length < 3) add('FAIL', 'T2', `${rows.length} structures compared (need 3)`);
      if (!/choice|chosen|em đề xuất|picked/i.test(T)) add('FAIL', 'T2', 'no structure is marked as the choice');
    }
    const bm = section(/benchmark/i);
    if (bm == null) add('FAIL', 'T3', 'no "Benchmark" section: 1-2 reference works, what to learn, what not to take (DIRECTOR.md §2)');
    else if (!/learn|học/i.test(bm) || !/(not|don't|không)/i.test(bm)) add('FAIL', 'T3', 'the benchmark must say what to learn and what not to take');
    const hk = section(/hook/i);
    if (hk == null) add('FAIL', 'T4', 'no "Hook" section with options');
    else if ((hk.match(/^\|\s*H\d|^\s*H\d|^- H\d/gm) || []).length < 2) add('WARN', 'T4', 'fewer than 2 hook options (H1, H2 …)');
    if (section(/(intensity|curve)/i) == null) add('FAIL', 'T5', 'no intended intensity curve (beats with a 1-10 story intensity and the climax)');
  }
  open('D0');
  const R = fs.existsSync(F('DECISIONS.json')) ? readDecisions(F('DECISIONS.json')) : null, D = R?.ok ? R.value : null;
  if (!R) add('FAIL', 'D0', 'DECISIONS.json is missing: list the decisions the treatment sets (DEVELOP.md section 5)');
  else if (!D) add('FAIL', 'D0', `DECISIONS.json cannot be read: ${R.why}`);
  else if (D.decisions != null && !Array.isArray(D.decisions)) add('FAIL', 'D0', 'DECISIONS.json decisions is not a list');
  else for (const [i, d] of (D.decisions || []).entries()) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) { add('FAIL', 'D0', `decision ${i} is not an object`); continue; }
    if (!d.id || !d.decision) add('FAIL', 'D0', `a decision without id or text: ${JSON.stringify(d).slice(0, 80)}`);
    if (!['approved', 'proposed', 'dropped'].includes(d.status)) add('FAIL', 'D0', `${d.id}: status must be approved, proposed or dropped`);
    if (d.status === 'approved' && d.by !== 'kai' && !/^(agent|person):/i.test(d.by || '')) add('FAIL', 'D0', `${d.id}: approved by "${d.by || '?'}": an independent reviewer (agent:<id>) or Kai at a touchpoint approves`);
    if (d.waives && d.status === 'approved') { const bad = checkWaiver(d, DIR); if (bad) add('FAIL', 'D0', `${d.id}: waiver of ${d.waives} has no proof: ${bad}`); }
  }
  const C = [...checks.values()].map(c => ({ ...c, fails: c.found.filter(x => x.lvl === 'FAIL').length, warns: c.found.filter(x => x.lvl === 'WARN').length }));
  return { rows: [{ f: 0, checks: C }] };
}

// rows -> { faults, checked, unmeasured, info: { findings, warns } }: an entry whose fails is over FAILS is a fault (its
// FAIL findings); a row with no checks list or an entry whose fails is not a count is unmeasured
const count = n => Number.isInteger(n) && n >= 0;
function judge(rows, { FAILS }) {
  const faults = [], findings = []; let checked = 0, unmeasured = 0;
  for (const r of rows) {
    if (!Array.isArray(r.checks)) { unmeasured++; continue; }
    for (const c of r.checks) {
      if (!count(c.fails)) { unmeasured++; continue; }
      checked++; const found = Array.isArray(c.found) ? c.found : [];
      findings.push(...found.filter(x => x.lvl !== 'FAIL'));
      if (c.fails > FAILS) { const bad = found.filter(x => x.lvl === 'FAIL'); faults.push(...(bad.length ? bad : [{ lvl: 'FAIL', id: c.id, msg: `${c.fails} missing`, seq: -1 }])); }
    }
  }
  const all = [...faults, ...findings].sort((a, b) => a.seq - b.seq);
  return { faults, checked, unmeasured, info: { findings: all, warns: findings.filter(x => x.lvl === 'WARN').length } };
}

const entry = (id, fails, o = {}) => ({ id, fails, warns: 0, found: Array.from({ length: fails }, (_, i) => ({ lvl: 'FAIL', id, msg: 'x', seq: i })), ...o });
export const gate = defineGate({
  id: 'develop',
  usage: 'usage: develop.mjs films/<slug> [--json 1]',
  limits: { FAILS: { value: FAILS, resolution: 1, worse: 'higher' } },
  measures: { checks: { code: CODE, value: 'fails', limit: 'FAILS', required: true, min: 0 } },
  load: (A, film) => film ? measure(film) : { error: gate.usage },
  judge,
  after: (v, film) => {
    if (!film) return;
    const L = v.info?.findings || [], nF = v.faults.length;
    fs.mkdirSync(path.join(film, 'review'), { recursive: true });
    fs.writeFileSync(path.join(film, 'review/develop.md'), [`# Development check · ${path.basename(film)}`, '', `**${v.state}**: ${nF} FAIL, ${L.length - nF} WARN`, '',
      '| Level | Check | What |', '| --- | --- | --- |', ...L.map(o => `| ${o.lvl} | ${o.id} | ${o.msg} |`), '', 'Fixes: DEVELOP.md section 6.'].join('\n') + '\n');
  },
  report: v => v.unmeasured ? [`${v.unmeasured} check(s) measured nothing (a count that is not a whole number)`] : [],
  summary: v => `review/develop.md: ${v.state} · ${v.faults.length} FAIL, ${v.info?.warns ?? 0} WARN`,
  controls: [
    { name: 'a full treatment and placed decisions', rows: [{ f: 0, checks: ['T1', 'T2', 'T3', 'T4', 'T5', 'D0'].map(id => entry(id, 0)) }], must: 'PASS' },
    { name: 'a warning only (fewer than 2 hooks)', rows: [{ f: 0, checks: [entry('T4', 0, { warns: 1, found: [{ lvl: 'WARN', id: 'T4', msg: 'x', seq: 0 }] })] }], must: 'PASS' },
    { name: 'TREATMENT.md missing', rows: [{ f: 0, checks: [entry('T0', 1), entry('D0', 0)] }], must: 'FAIL' },
    { name: 'a self-approved decision', rows: [{ f: 0, checks: [entry('D0', 1)] }], must: 'FAIL' },
    { name: 'a row with no checks list', rows: [{ f: 0 }], must: 'UNMEASURED' },
  ],
});
export default gate;

// the film folder -> the Verdict (lib/gate.mjs)
export const develop = DIR => runGate(gate, measure(DIR).rows);

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));

