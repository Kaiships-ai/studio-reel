// The machine check of a script-director script (.claude/skills/script-director) and its approval gate.
//   node styles/stick-man/tools/run/scriptdirector-check.mjs check <script.json>     exit 1 on a fault, one line each
//   node styles/stick-man/tools/run/scriptdirector-check.mjs approve <script.json>   Kai's quick check passed: writes script-approved.json
//   node styles/stick-man/tools/run/scriptdirector-check.mjs measure <style>   the style's limits from its reference scripts, into its format file
//   node styles/stick-man/tools/run/scriptdirector-check.mjs taken <topic>...        exit 1 when a topic repeats a film or another topic
// A script is a oneline plan (oneline-plan.mjs) plus { style, topic, facts: [{ claim, url }] }; its style names the format file.
// oneline.mjs --script <script.json> runs loadScript: the same checks, then the approval (or --auto).
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readFormat, validate } from './oneline-plan.mjs';

const words = s => String(s || '').split(/\s+/).filter(Boolean).length;
/** sentences of a VO line: split after . ! ? (a quote may close them) */
export const sentences = t => String(t || '').split(/(?<=[.!?]['"’”]?)\s+/).map(s => s.trim()).filter(Boolean);

/** the style's own bar, the faults a top-10 reference script must not have: length, sentence length, a visual per line, the hook */
export function styleCheck(S, F) {
  const E = [], L = Array.isArray(S?.lines) ? S.lines : [];
  const total = L.reduce((n, l) => n + words(l.text), 0), [lo, hi] = F.length.words;
  if (total < lo || total > hi) E.push(`length: ${total} words; the style wants ${lo}-${hi}`);
  const max = F.sentence_words_max;
  if (!(max > 0)) E.push(`format ${F.format}: no sentence_words_max`);
  L.forEach((l, i) => {
    const at = `line ${i + 1} (${l.id})`;
    for (const s of sentences(l.text)) if (words(s) > max) E.push(`${at}: sentence of ${words(s)} words over ${max}: "${s}"`);
    if (!String(l.see || '').trim()) E.push(`${at}: no visual cue (see)`);
  });
  if (L[0]?.beat !== F.beats[0].id) E.push(`hook: line 1 is beat "${L[0]?.beat}", not "${F.beats[0].id}"`);
  else if (F.hook_words_max > 0 && words(L[0].text) > F.hook_words_max) E.push(`hook: ${words(L[0].text)} words over ${F.hook_words_max}`);
  return E;
}

/** the script against its format: [] or the faults, one line each */
export function check(S, F) {
  const E = validate(S, F).map(f => `contract: ${f}`);   // the same validator oneline runs on its own model's plan
  E.push(...styleCheck(S, F));
  (Array.isArray(S?.lines) ? S.lines : []).forEach((l, i) => { if (l.fact != null && !S.facts?.[l.fact]) E.push(`line ${i + 1} (${l.id}): fact ${l.fact} is not in facts[]`); });
  const facts = Array.isArray(S?.facts) ? S.facts : [];
  if (!facts.length) E.push('facts: no verified fact');
  facts.forEach((f, i) => {
    if (!String(f?.claim || '').trim()) E.push(`fact ${i}: no claim`);
    if (!/^https?:\/\/[^\s/]+\.[^\s]+$/.test(String(f?.url || ''))) E.push(`fact ${i}: no source URL`);
  });
  return E;
}

/** a reference style file's verbatim scripts ("### TOP n" sections, one table row a timestamp block: time | visual | VO | ...)
 *  as scripts, and the limits measured from them. A verified reference swapped in is re-measured with `measure <style>`. */
export function refScripts(md) {
  return String(md).split(/^### TOP /m).slice(1).map(p => ({ name: p.split('\n')[0].trim(), lines: p.split('\n').filter(l => /^\|\s*\**\s*\d+:\d+/.test(l)).map((r, i) => {
    const c = r.split('|'), t = c[1].replace(/\*/g, '').match(/(\d+):(\d+)\s*-\s*(\d+):(\d+)/);
    return { id: `L${String(i + 1).padStart(2, '0')}`, beat: i ? 'x' : 'hook', see: c[2].trim(), text: c[3].replace(/\*\*/g, '').trim(), end: t ? +t[3] * 60 + +t[4] : null };
  }) })).filter(r => r.lines.length);
}
export function measure(md) {
  const R = refScripts(md), tot = r => r.lines.reduce((n, l) => n + words(l.text), 0), lo = a => Math.min(...a), hi = a => Math.max(...a);
  const W = R.map(tot), S = R.map(r => Math.max(...r.lines.flatMap(l => sentences(l.text).map(words)))), H = R.map(r => words(r.lines[0].text)), T = R.map(r => r.lines.at(-1).end).filter(x => x != null);
  return { scripts: R.length, words: [lo(W), hi(W)], seconds: T.length ? [lo(T), hi(T)] : null, sentence_words_max: hi(S), hook_words_max: hi(H) };
}
/** the format file's limits set from its reference (styles/stick-man/formats/<style>.json, .claude/skills/script-director/references/<style>.md) */
export function remeasure(ROOT, style) {
  const ref = path.join(ROOT, '.claude/skills/script-director/references', `${style}.md`), fmt = path.join(ROOT, 'styles/stick-man/formats', `${style}.json`);
  const M = measure(fs.readFileSync(ref, 'utf8')), F = JSON.parse(fs.readFileSync(fmt, 'utf8'));
  F.length.words = M.words; if (M.seconds) F.length.seconds = M.seconds;
  F.sentence_words_max = M.sentence_words_max; F.hook_words_max = M.hook_words_max;
  F.measured = `written by scriptdirector-check.mjs measure ${style} from ${M.scripts} scripts in references/${style}.md; never by hand`;
  fs.writeFileSync(fmt, JSON.stringify(F, null, 1) + '\n');
  return M;
}

const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
export const approvalOf = file => path.join(path.dirname(file), 'script-approved.json');

/** Kai passed the quick check: the approval names the script's hash, so an edit after it needs a new approval */
export function approve(file, by = 'Kai') {
  const out = { script: path.basename(file), sha256: sha(file), by, at: new Date().toISOString() };
  fs.writeFileSync(approvalOf(file), JSON.stringify(out, null, 1) + '\n');
  return out;
}

/** a script for oneline: { plan } or { error }. Checked like a model plan; refused unless approved for this exact file or auto */
export function loadScript(file, { auto = false } = {}) {
  if (!fs.existsSync(file)) return { error: `no script ${file}` };
  let S; try { S = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { error: `${file}: not JSON (${e.message})` }; }
  const { format: F, error } = readFormat(String(S.style || ''));
  if (error) return { error: `${file}: style: ${error}` };
  const faults = check(S, F);
  if (faults.length) return { error: `${file}: ${faults.length} fault(s):\n  ${faults.join('\n  ')}` };
  if (!auto) {
    const a = approvalOf(file);
    if (!fs.existsSync(a)) return { error: `${file} is not approved: Kai checks it first (scriptdirector-check.mjs approve), or pass --auto` };
    if (JSON.parse(fs.readFileSync(a, 'utf8')).sha256 !== sha(file)) return { error: `${file} changed after its approval: approve it again, or pass --auto` };
  }
  return { plan: S, format: F };
}

const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const STOP = new Set(['why', 'the', 'a', 'an', 'of', 'to', 'and', 'in', 'on', 'what', 'how', 'that', 'this', 'is', 'your', 'you', 'dont', 'actually', 'really', 'if']);
const keys = s => new Set(slug(s).split('-').filter(w => w.length > 2 && !STOP.has(w)));
/** N-topic mode: each topic that shares half its key words with a made film or an earlier topic in the list */
export function taken(topics, films = []) {
  const seen = films.map(f => [f, keys(f)]), E = [];
  for (const t of topics) {
    const k = keys(t), hit = seen.find(([, s]) => { const n = [...k].filter(w => s.has(w)).length; return n && n >= Math.ceil(Math.min(k.size, s.size) / 2); });
    if (hit) E.push(`"${t}" repeats "${hit[0]}"`);
    seen.push([t, k]);
  }
  return E;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
  if (cmd === 'check' || cmd === 'approve') {
    const r = loadScript(path.resolve(rest[0] || ''), { auto: true });
    if (r.error) { console.error(r.error); process.exit(1); }
    if (cmd === 'approve') console.log(`approved ${JSON.stringify(approve(path.resolve(rest[0])))}`);
    else console.log(`${rest[0]}: PASS (${r.plan.lines.length} lines, ${r.plan.facts.length} facts)`);
  } else if (cmd === 'measure') {
    console.log(JSON.stringify(remeasure(ROOT, rest[0] || 'ricksclips')));
  } else if (cmd === 'taken') {
    const dir = path.join(ROOT, 'films'), films = fs.existsSync(dir) ? fs.readdirSync(dir) : [], E = taken(rest, films);
    for (const e of E) console.error(e);
    process.exit(E.length ? 1 : 0);
  } else { console.error('usage: scriptdirector-check.mjs check|approve <script.json> | taken <topic>...'); process.exit(2); }
}
