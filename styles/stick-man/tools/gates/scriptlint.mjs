// Script checker (SCRIPT.md, gate ◇S): what a tool can see in a script before anyone draws it.
//   node styles/stick-man/tools/gates/scriptlint.mjs films/<slug> [--script vo/script.json] [--beats vo/beats.json]
//        [--facts vo/facts.json] [--wps 3.1] [--ref <reference transcript.txt> ...] [--out review/scriptlint.md]
// Reads the script, the beat outline (vo/beats.json), the fact sheet (vo/facts.json), DECISIONS.json (maxSec) and,
// when a line has no `class`, storyboard.json `lines`. Writes a report; exit 1 on a FAIL. Fixes: SCRIPT.md section 6.
// On the gate contract (lib/gate.mjs): load reads the film into one row and measures it: `sentences` (words per sentence),
// `lines` (each line's words, time, class and how many new numbers it says, `fresh`), `hook` (the first line's words), the
// beats, facts and decisions as written and the 6-word runs copied from a reference. The judge holds them to the limits
// below and to the structure checks S3-S11; a FAIL Kai overrode (DECISIONS.json) is KAI, not a fault. FAIL a fault;
// UNMEASURED a word or number count that is not a count; NOTHING a script with no line.
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineGate, cli } from './lib/gate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
// S1 words in a sentence (one idea); S2 new numbers in one line (the ear keeps one: 3 fails, 2 warns); S3 a run with no
// action by "you"; S5 the hook line's words
export const WPS_PLAN = 3.1;   // planned words a second (rule speech-rate)
export const SENTENCE_WORDS = 15, NEW_NUMBERS = 3, RUN_LINES = 2, RUN_SEC = 8, HOOK_MIN = 6, HOOK_MAX = 15;
const PAUSE = 0.35;
const USAGE = 'usage: scriptlint.mjs films/<slug> [--script p] [--beats p] [--facts p] [--wps n] [--ref p ...] [--out p]';
const REF_SEP = '\n';   // the CLI joins repeated --ref flags with it (lib/gate.mjs keeps the last of a repeated flag)

const words = t => (t.match(/[A-Za-z0-9$][A-Za-z0-9'’,.$%-]*/g) || []).map(w => w.replace(/[.,]+$/, ''));
const ACTION = new Set(['action', 'reaction', 'twist']);

// numbers: groups of number words or digits; labels (Problem one, Rule one, Day two, episode two) are not numbers
const NUM = /^(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|half|dozen|[$]?\d[\d,.]*%?|(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-(one|two|three|four|five|six|seven|eight|nine))$/i;
const LABEL = /^(problem|rule|day|episode|part|step|bag|unit|room|door|level)$/i;
function numbers(text) {
  const w = text.replace(/[^A-Za-z0-9$%,.' -]/g, ' ').split(/\s+/).filter(Boolean).map(x => x.replace(/[.,]+$/, ''));
  const groups = []; let cur = null;
  for (let i = 0; i < w.length; i++) {
    const x = w[i], isNum = NUM.test(x), glue = cur && /^(and|a)$/i.test(x) && NUM.test(w[i + 1] || '');
    const aBig = /^a$/i.test(x) && /^(hundred|thousand|million|billion|dozen)$/i.test(w[i + 1] || '');
    if (isNum || glue || aBig) { (cur ||= []).push(x); continue; }
    if (cur) groups.push(cur), cur = null;
  }
  if (cur) groups.push(cur);
  return groups.filter(g => {
    const i0 = w.indexOf(g[0]), prev = w[i0 - 1] || '';
    if (LABEL.test(prev) && g.length === 1) return false;                 // Problem one, Day two
    if (g.length === 1 && /^one$/i.test(g[0])) return false;             // "one at a time", "spend one"
    return true;
  }).map(g => g.join(' ').toLowerCase());
}

// the film -> { rows: [row], ctx: { out } }
function load(A, DIR) {
  if (!DIR) return { error: USAGE };
  const F = p => path.resolve(DIR, p), J = p => fs.existsSync(F(p)) ? JSON.parse(fs.readFileSync(F(p), 'utf8')) : null;
  const scriptPath = A.script || 'vo/script.json', S = J(scriptPath);
  if (!S) return { error: `no ${scriptPath}` };
  const B = J(A.beats || 'vo/beats.json'), FA = J(A.facts || 'vo/facts.json'), D = J('DECISIONS.json'), SB = J('storyboard.json');
  const WPS = +(A.wps ?? (S.wps || WPS_PLAN));
  const sbClass = Object.fromEntries((SB?.lines || []).map(l => [l.id, l.class]));
  const lines = (S.lines || []).filter(l => (l.text || '').trim()).map((l, i) => ({ id: l.id, text: l.text, math: !!l.math, i, cls: l.class || sbClass[l.id] || null }));
  // time per line (estimate at the plan pace)
  let t = 0;
  for (const l of lines) { l.w = words(l.text).length; l.t0 = t; l.dur = l.w / WPS + PAUSE; t += l.dur; }
  // the measured pace of a recorded take, when review/script_timed.txt ("  12.3s L05 text") covers these lines
  let measured = null;
  if (fs.existsSync(F('review/script_timed.txt'))) {
    const rows = fs.readFileSync(F('review/script_timed.txt'), 'utf8').split('\n').map(r => r.match(/^\s*([\d.]+)s\s+(L\d+)\s+(.*)$/)).filter(Boolean);
    const same = rows.length === lines.length && rows.every((r, i) => r[2] === lines[i].id && r[3].trim() === lines[i].text.trim());
    if (same) { const last = +rows[rows.length - 1][1] + lines[lines.length - 1].w / 3.4; measured = { sec: last, wps: lines.reduce((a, l) => a + l.w, 0) / last }; }
  }
  const said = new Set();
  for (const l of lines) { const all = numbers(l.text); l.nums = all.filter(n => !said.has(n)); all.forEach(n => said.add(n)); l.fresh = l.nums.length; }
  const sentences = lines.flatMap(l => l.text.split(/(?<=[.?!])\s+/).map(s => ({ line: l.id, words: words(s).length, text: s })));
  // S11 no copied sentences (n-gram against the reference transcripts)
  const refs = [...(A.ref ? String(A.ref).split(REF_SEP) : []), ...(S.refs || [])], copies = [], refsMissing = [];
  for (const r of refs) {
    const rp = path.resolve(ROOT, r); if (!fs.existsSync(rp)) { refsMissing.push(r); continue; }
    const rw = fs.readFileSync(rp, 'utf8').toLowerCase().match(/[a-z0-9']+/g) || [], grams = new Set();
    for (let i = 0; i + 6 <= rw.length; i++) grams.add(rw.slice(i, i + 6).join(' '));
    for (const l of lines) { const w = l.text.toLowerCase().match(/[a-z0-9']+/g) || [];
      for (let i = 0; i + 6 <= w.length; i++) if (grams.has(w.slice(i, i + 6).join(' '))) { copies.push({ line: l.id, ref: path.basename(r), gram: w.slice(i, i + 6).join(' ') }); break; } }
  }
  const out = F(A.out || 'review/scriptlint.md');
  return { rows: [{ f: 0, film: path.basename(DIR), scriptPath, WPS, lines, sentences, hook: lines[0] ? [{ id: lines[0].id, words: lines[0].w, text: lines[0].text }] : [],
    beats: B, facts: FA, decisions: D?.decisions || [], measured, refs: refs.length, refsMissing, copies }], ctx: { out, outRel: path.relative(ROOT, out) } };
}

const count = x => Number.isInteger(x) && x >= 0;
// rows -> { faults, checked, unmeasured, info: { out, lines, nWords, total, ... } } (out: every FAIL, WARN, INFO and KAI in order)
function judge(rows, L, ctx = {}) {
  if (!rows.length) return { faults: [], checked: 0, unmeasured: 0 };   // no row (or a stale one): runGate counts it unmeasured
  const out = [], add = (lvl, id, where, msg) => out.push({ lvl, id, where, msg }); let checked = 0, unmeasured = 0;
  const r = rows[0] || {}, lines = Array.isArray(r.lines) ? r.lines : [], WPS = r.WPS;
  if (!Array.isArray(r.lines)) unmeasured++;
  const byId = Object.fromEntries(lines.map(l => [l.id, l]));
  // ---- S1 sentences and words
  if (!Array.isArray(r.sentences)) unmeasured++;
  for (const s of r.sentences || []) {
    if (!count(s.words)) { unmeasured++; continue; }
    checked++; if (s.words > L.SENTENCE_WORDS) add('FAIL', 'S1', s.line, `a sentence of ${s.words} words (≤ 15, one idea): "${s.text.slice(0, 60)}…"`);
  }
  // ---- S2 numbers for the ear
  for (const l of lines) {
    if (!count(l.fresh)) { unmeasured++; continue; }
    checked++;
    if (l.math) continue;
    if (l.fresh >= L.NEW_NUMBERS) add('FAIL', 'S2', l.id, `${l.fresh} new numbers in one line (${(l.nums || []).join(' · ')}): the ear keeps one; show the sum, say the result`);
    else if (l.fresh === L.NEW_NUMBERS - 1 && l.i > 0) add('WARN', 'S2', l.id, `2 new numbers (${(l.nums || []).join(' · ')}): keep one, or mark the line \`math: true\` if it is the one sum the picture carries`);
  }
  // ---- S3 the clock keeps running: no long run without an action by "you"
  const noCls = lines.filter(l => !l.cls);
  if (noCls.length) add('WARN', 'S3', noCls.map(l => l.id).slice(0, 8).join(' '), 'lines without a `class` (action, reaction, twist, fact, number, compare, rule, recap, CTA): the run check guesses');
  let run = [];
  const flush = () => {
    if (!run.length) return;
    const sec = run.reduce((a, l) => a + l.dur, 0), last = run[run.length - 1];
    if ((run.length > L.RUN_LINES || sec > L.RUN_SEC) && last.cls !== 'CTA' && !run.every(l => /recap|CTA|compare/.test(l.cls || '')))
      add('FAIL', 'S3', `${run[0].id}–${last.id}`, `${run.length} lines, ${sec.toFixed(1)} s with no action by "you" (≤ 2 lines, ≤ 8 s): the clock stops; let a fact land while you act`);
    run = [];
  };
  for (const l of lines) { const act = l.cls ? ACTION.has(l.cls) : /\byou(?:'re)?\b.*\b(run|grab|drag|lift|carry|drive|squeeze|load|wear|split|open|push|press)/i.test(l.text); act ? flush() : run.push(l); }
  flush();
  // ---- S4 length against the approved maximum
  const total = lines.reduce((a, l) => a + l.dur, 0), nWords = lines.reduce((a, l) => a + l.w, 0), measured = r.measured;
  const maxSec = (r.decisions || []).filter(d => d.status === 'approved').flatMap(d => d.check || []).find(c => c.type === 'maxSec')?.sec;
  const at = w => nWords / w + PAUSE * lines.length;
  if (maxSec && total > maxSec) add('FAIL', 'S4', 'whole script', `${nWords} words ≈ ${total.toFixed(1)} s at ${WPS} words/s (max ${maxSec} s): cut ${Math.ceil((total - maxSec) * WPS)} words${measured ? `; the recorded take fits only by reading at ${measured.wps.toFixed(2)} words/s with pauses (≈ ${measured.sec.toFixed(1)} s)` : ''}`);
  else if (maxSec && at(2.9) > maxSec) add('WARN', 'S4', 'whole script', `${nWords} words fit ${maxSec} s at ${WPS} w/s but not at a calm 2.9 (${at(2.9).toFixed(1)} s)`);
  // ---- S5 hook
  for (const h of r.hook || []) {
    if (!count(h.words)) unmeasured++;
    else { checked++; if (h.words < L.HOOK_MIN || h.words > L.HOOK_MAX) add('FAIL', 'S5', h.id, `the hook line is ${h.words} words (6-15, said in ≤ 4 s)`); }
    if (/\b(someone|somebody|they|them|it|he|she)\b/i.test(h.text)) add('FAIL', 'S5', h.id, 'a vague pronoun in the hook (someone / they / it before the viewer has seen who)');
    if (/\bwake(s)? up\b/i.test(h.text)) add('FAIL', 'S5', h.id, 'opens with waking up');
  }
  // ---- S6 natural voice
  const FORMULA = /\b(your move\??|here'?s the thing|let that sink in|but wait|you won'?t believe|in the nick of time|getaway car|at a snail'?s pace)\b/i;
  for (const l of lines) {
    if (/[—–]/.test(l.text)) add('FAIL', 'S6', l.id, 'a dash in the voiceover: say it as two sentences');
    if (FORMULA.test(l.text)) add('FAIL', 'S6', l.id, `formula line or idiom: "${l.text.match(FORMULA)[0]}"`);
    const caps = (l.text.match(/\b[A-Z]{2,}\b/g) || []).filter(w => !/^(I|OK|TV|ID|ATM|FBI|CIA|USA|US|AM|PM)$/.test(w));
    if (caps.length) add('WARN', 'S6', l.id, `ALL CAPS in the voiceover (${caps.join(' ')}): put it on screen, not in the voice`);
    if (/\bNo \w+\. No \w+\./.test(l.text)) add('FAIL', 'S6', l.id, 'a fragment list ("No X. No Y.")');
  }
  // ---- S7 beats: cause and effect between beats
  const LINK = /^(but|so|therefore|except)$/i, B = r.beats;
  if (!B) add('FAIL', 'S7', 'vo/beats.json', 'no beat outline: write the beats with want / obstacle / outcome and the link to the beat before (SCRIPT.md [1.1a])');
  else {
    const seen = new Map();
    (B.beats || []).forEach((b, k) => {
      for (const id of b.lines || []) { if (!byId[id]) add('FAIL', 'S7', b.id, `line ${id} is not in the script`); seen.set(id, (seen.get(id) || 0) + 1); }
      if (k === 0) return;
      if (!LINK.test(b.link || '')) add('FAIL', 'S7', b.id, `joined to the beat before by "${b.link || 'nothing'}": a beat follows by "but" or "so", never "and then" (${b.name || ''})`);
      else if (!(b.because || '').trim() || /^\?/.test(b.because)) add('FAIL', 'S7', b.id, `"${b.link}" with no cause: what in the beat before makes this happen? (${b.name || ''})`);
      for (const k2 of ['want', 'obstacle', 'outcome']) if (!(b[k2] || '').trim() && !/vote|cta/i.test(b.kind || '')) add('WARN', 'S7', b.id, `no ${k2}`);
    });
    for (const l of lines) { const n = seen.get(l.id) || 0; if (n !== 1) add('FAIL', 'S7', l.id, n ? `in ${n} beats` : 'in no beat'); }
    // ---- S8 plants and payoffs
    for (const p of B.plants || []) {
      if (!byId[p.set]) add('FAIL', 'S8', p.id, `set in ${p.set}, which is not a script line`);
      if (!p.paid) add('FAIL', 'S8', p.id, `"${p.what}" is set up (${p.set}) and never paid off: use it or cut it`);
      else if (/^ep/i.test(p.paid)) add('INFO', 'S8', p.id, `"${p.what}" pays off in ${p.paid} (series plant)`);
      else if (!byId[p.paid]) add('FAIL', 'S8', p.id, `paid in ${p.paid}, which is not a script line`);
      else if (byId[p.paid].i <= byId[p.set]?.i) add('FAIL', 'S8', p.id, `paid (${p.paid}) before it is set (${p.set})`);
    }
    const V = B.vote;
    if (V) {
      const vl = (V.lines || []).map(id => byId[id]?.text || '').join(' ').toLowerCase();
      for (const o of V.options || []) {
        if (!vl.includes(o.word.toLowerCase())) add('FAIL', 'S8', 'vote', `the option "${o.word}" is not said in the vote lines`);
        const c = (B.plants || []).find(p => p.id === o.cost);
        if (!c) add('FAIL', 'S8', 'vote', `"${o.word}" has no planted cost (R8: both choices cost something, both set up)`);
      }
    }
    // ---- S9 recap: one human detail
    const rc = (B.beats || []).find(b => /recap/i.test(b.kind || b.name || ''));
    if (rc) {
      if (!(rc.human || '').trim()) add('WARN', 'S9', rc.id, 'the recap has numbers but no human detail (K2)');
      else { const txt = (rc.lines || []).map(id => byId[id]?.text || '').join(' ').toLowerCase(); const key = rc.human.toLowerCase().split(/\s+/).filter(w => w.length > 3);
        if (!key.some(w => txt.includes(w))) add('FAIL', 'S9', rc.id, `the human detail "${rc.human}" is not in the recap lines`); }
    }
  }
  // ---- S10 facts
  const FA = r.facts;
  if (!FA) add('FAIL', 'S10', 'vo/facts.json', 'no fact sheet (SCRIPT.md [1.1b])');
  else {
    const fs_ = FA.facts || [];
    if (fs_.length < 4 || fs_.length > 6) add('WARN', 'S10', 'facts', `${fs_.length} real facts (K1: 4-6 per episode)`);
    for (const f of fs_) {
      if (!(f.lines || []).length || f.lines.some(id => !byId[id])) add('FAIL', 'S10', f.id, `lines ${JSON.stringify(f.lines)} are not all script lines`);
      if (!/^https?:/.test(f.source?.url || '')) add('FAIL', 'S10', f.id, 'no source URL');
      if (!(f.check || '').trim()) add('WARN', 'S10', f.id, 'no recomputation / check note');
      if (!(f.move || '').trim()) add('WARN', 'S10', f.id, 'not tied to a move by "you" (K1: a fact on its own is a lecture)');
    }
    const starts = fs_.map(f => byId[f.lines?.[0]]).filter(Boolean).sort((a, b) => a.i - b.i);
    for (let k = 1; k < starts.length; k++) { const gap = starts[k].t0 - starts[k - 1].t0;
      if (gap > 25) add('WARN', 'S10', `${starts[k - 1].id}→${starts[k].id}`, `${gap.toFixed(0)} s between facts (K1: one every 10-15 s)`); }
  }
  // ---- S11 no copied sentences
  if (!r.refs) add('WARN', 'S11', 'refs', 'no reference transcript given (--ref): the copy check did not run');
  for (const m of r.refsMissing || []) add('WARN', 'S11', m, 'reference transcript not found');
  for (const c of r.copies || []) add('FAIL', 'S11', c.line, `6 words in a row match ${c.ref}: "${c.gram}"`);

  // a FAIL that Kai overrode with an approved decision is reported as KAI, not FAIL: DECISIONS.json
  // { conflict: { rule: "scriptlint S3 … S4 …", winner: <that decision's id>, by: "kai" } } names the checks it overrides
  for (const d of r.decisions || []) {
    const c = d.conflict;
    if (d.status !== 'approved' || !c || c.by !== 'kai' || c.winner !== d.id || !/scriptlint/i.test(c.rule || '')) continue;
    const checks = c.rule.match(/\bS\d+\b/g) || [];
    for (const o of out) if (o.lvl === 'FAIL' && checks.includes(o.id)) { o.lvl = 'KAI'; o.msg += ` (Kai chose ${d.id} on ${c.at || d.at}: ${c.how || d.decision})`; }
  }
  return { faults: out.filter(o => o.lvl === 'FAIL'), checked, unmeasured,
    info: { out, lines, nWords, total, WPS, maxSec, film: r.film, scriptPath: r.scriptPath, outRel: ctx.outRel } };
}

const nOf = (v, lvl) => (v.info?.out || []).filter(o => o.lvl === lvl).length;
function md(v) {
  const I = v.info || {}, nF = v.faults.length, nW = nOf(v, 'WARN'), nK = nOf(v, 'KAI');
  return [`# Script check · ${I.film} · ${I.scriptPath}`, '',
    `**${v.state}**: ${nF} FAIL, ${nW} WARN${nK ? `, ${nK} overridden by Kai` : ''}${v.unmeasured ? `, ${v.unmeasured} unmeasured` : ''} · ${I.lines.length} lines, ${I.nWords} words, ≈ ${I.total.toFixed(1)} s at ${I.WPS} words/s${I.maxSec ? ` (max ${I.maxSec} s)` : ''}`, '',
    '| Level | Check | Where | What |', '| --- | --- | --- | --- |', ...I.out.map(o => `| ${o.lvl} | ${o.id} | ${o.where} | ${o.msg.replace(/\|/g, '/')} |`), '',
    '## Lines', '', '| Line | t (s) | Words | Class | New numbers | Text |', '| --- | --- | --- | --- | --- | --- |',
    ...I.lines.map(l => `| ${l.id} | ${l.t0.toFixed(1)} | ${l.w} | ${l.cls || '?'} | ${(l.nums || []).join(' · ')} | ${l.text.replace(/\|/g, '/')} |`), '',
    'Fixes: SCRIPT.md section 6.'].join('\n') + '\n';
}

const HOOK = 'You grab the bag and run to the car.';
const script = (o = {}) => [{ f: 0, film: 'toy', scriptPath: 'vo/script.json', WPS: 3.1,
  lines: [{ id: 'L01', text: HOOK, math: false, i: 0, cls: 'action', w: 9, t0: 0, dur: 9 / 3.1 + PAUSE, nums: [], fresh: 0 }],
  sentences: [{ line: 'L01', words: 9, text: HOOK }], hook: [{ id: 'L01', words: 9, text: HOOK }],
  beats: { beats: [{ id: 'B1', lines: ['L01'], want: 'the bag', obstacle: 'the guard', outcome: 'the car' }] }, facts: { facts: [] }, decisions: [], measured: null, refs: 0, refsMissing: [], copies: [], ...o }];
export const gate = defineGate({
  id: 'scriptlint',
  usage: USAGE,
  limits: {
    SENTENCE_WORDS: { value: SENTENCE_WORDS, resolution: 1, worse: 'higher' }, NEW_NUMBERS: { value: NEW_NUMBERS, resolution: 1, worse: 'higher', edge: 'fail' },
    HOOK_MIN: { value: HOOK_MIN, resolution: 1, worse: 'lower' }, HOOK_MAX: { value: HOOK_MAX, resolution: 1, worse: 'higher' },
    RUN_LINES: { value: RUN_LINES, resolution: 1, worse: 'higher' }, RUN_SEC: { value: RUN_SEC, resolution: 0.1, worse: 'higher' },
  },
  measures: {
    sentenceWords: { in: 'sentences', value: 'words', limit: 'SENTENCE_WORDS', required: true, min: 0, code: ['tools/gates/scriptlint.mjs'] },
    newNumbers: { in: 'lines', value: 'fresh', limit: 'NEW_NUMBERS', required: true, min: 0, code: ['tools/gates/scriptlint.mjs'] },
    hookShort: { in: 'hook', value: 'words', limit: 'HOOK_MIN', min: 0, code: ['tools/gates/scriptlint.mjs'] },
    hookLong: { in: 'hook', value: 'words', limit: 'HOOK_MAX', min: 0, code: ['tools/gates/scriptlint.mjs'] },
  },
  load,
  judge,
  after: (v, DIR, A) => { if (!DIR) return; const p = path.resolve(DIR, A.out || 'review/scriptlint.md'); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, md(v)); },
  summary: v => `${v.state} ${v.faults.length} FAIL ${nOf(v, 'WARN')} WARN · ${v.info?.nWords} words ≈ ${(v.info?.total ?? 0).toFixed(1)} s → ${v.info?.outRel}`,
  controls: [
    { name: 'a one-line action script in a beat, 9-word hook', rows: script(), must: 'PASS' },
    { name: 'a 20-word sentence', rows: script({ sentences: [{ line: 'L01', words: 20, text: 'x' }] }), must: 'FAIL' },
    { name: 'three new numbers in one line', rows: script({ lines: [{ ...script()[0].lines[0], fresh: 3, nums: ['one hundred', 'ten', 'five'] }] }), must: 'FAIL' },
    { name: 'three new numbers in a line marked math', rows: script({ lines: [{ ...script()[0].lines[0], fresh: 3, math: true }] }), must: 'PASS' },
    { name: 'a 4-word hook', rows: script({ hook: [{ id: 'L01', words: 4, text: 'You grab the bag.' }] }), must: 'FAIL' },
    { name: 'no beat outline', rows: script({ beats: null }), must: 'FAIL' },
    { name: 'a sentence copied from a reference', rows: script({ refs: 1, copies: [{ line: 'L01', ref: 'ref.txt', gram: 'you grab the bag and run' }] }), must: 'FAIL' },
    { name: 'a S7 FAIL Kai overrode is KAI, not a fault', rows: script({ beats: null, decisions: [{ id: 'D1', status: 'approved', conflict: { rule: 'scriptlint S7', winner: 'D1', by: 'kai' } }] }), must: 'PASS' },
    { name: 'an empty script', rows: script({ lines: [], sentences: [], hook: [], beats: { beats: [] } }), must: 'NOTHING' },
    { name: 'a sentence whose words were not counted', rows: script({ sentences: [{ line: 'L01', words: undefined, text: HOOK }] }), must: 'UNMEASURED' },
  ],
});
export default gate;

// repeated --ref flags -> one --ref (lib/gate.mjs keeps only the last of a repeated flag)
export function joinRefs(argv) {
  const refs = argv.flatMap((a, i) => a === '--ref' ? [argv[i + 1]] : []), rest = argv.filter((a, i) => a !== '--ref' && argv[i - 1] !== '--ref');
  return refs.length ? [...rest, '--ref', refs.join(REF_SEP)] : rest;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, joinRefs(process.argv.slice(2))));
