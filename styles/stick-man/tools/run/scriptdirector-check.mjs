// The machine check of a script-director script (.claude/skills/script-director) and its approval gate.
//   node styles/stick-man/tools/run/scriptdirector-check.mjs check <script.json>     exit 1 on a fault, one line each
//   node styles/stick-man/tools/run/scriptdirector-check.mjs approve <script.json>   Kai's quick check passed: writes script-approved.json
//   node styles/stick-man/tools/run/scriptdirector-check.mjs measure <style>   the style's limits from its reference scripts, into its format file
//   node styles/stick-man/tools/run/scriptdirector-check.mjs takes <dir>       the 3 takes <dir>/take-{1,2,3}/script.json: each passes, angles and hooks differ
//   node styles/stick-man/tools/run/scriptdirector-check.mjs taken <topic>...        exit 1 when a topic repeats a film or another topic (N-reel mode only)
//   node styles/stick-man/tools/run/scriptdirector-check.mjs catalog <style>   the kit names a script for the style picks from (its recipe's layers)
// A script is a oneline plan (oneline-plan.mjs) plus { style, topic, angle, facts: [{ claim, quote, url }] }; its style names the
// format file. A line's `fact` is one index or a list of them; every line has an `sfx`.
// oneline.mjs --script <script.json> runs loadScript: the same checks, then the approval (or --auto).
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readFormat, validate, catalog } from './oneline-plan.mjs';
import { directionFaults, directionWarnings } from './voicedirect.mjs';
import { resolveLook } from './recipe.mjs';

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
  else if (F.hook_words_max > 0 && words(sentences(L[0].text)[0]) > F.hook_words_max) E.push(`hook: first sentence of ${words(sentences(L[0].text)[0])} words over ${F.hook_words_max}`);
  const last = sentences(L.at(-1)?.text).at(-1) || '';
  if (F.last_words_max > 0 && words(last) > F.last_words_max) E.push(`ending: last sentence of ${words(last)} words over ${F.last_words_max} (cut, never a lecture)`);
  if (F.callback && L.length && !callback(L.flatMap(l => sentences(l.text)))) E.push(`ending: the last sentence calls back no word from earlier: "${last}"`);
  if (F.pivot && !new RegExp(`\\b${F.pivot}\\b`, 'i').test(L.map(l => l.text).join(' '))) E.push(`pivot: no "${F.pivot}" before the reveal`);
  return E;
}

const STOPW = new Set('that this with what when they them their there then from have just like your into about would were been than over only every right even because while where which these those still back just'.split(' '));
const content = s => new Set(String(s).toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(w => w.length >= 4 && !STOPW.has(w)));
/** the last sentence shares a content word (4+ letters, not a filler) with an earlier one: ship, cash, stump, minutes */
export function callback(sents) {
  const last = content(sents.at(-1)), before = content(sents.slice(0, -1).join(' '));
  return [...last].some(w => before.has(w));
}

/** the script against its format: [] or the faults, one line each */
export function check(S, F, WO = pictureLayers(F)) {
  const E = validate(structuredClone(S), F, WO).map(f => `contract: ${f}`);
  if ((WO.worlds || WO.hero) && !Array.isArray(S?.places)) E.push('contract: places: the style\'s recipe builds each line in its place ({ id, what, era, palette }); each line\'s world is a place id');
  E.push(...styleCheck(S, F));
  const L = Array.isArray(S?.lines) ? S.lines : [], ids = F.beats.map(b => b.id);
  L.forEach((l, i) => {
    const at = `line ${i + 1} (${l.id})`;
    for (const k of l.fact == null ? [] : [].concat(l.fact)) if (!S.facts?.[k]) E.push(`${at}: fact ${k} is not in facts[]`);
    if (!String(l.sfx || '').trim()) E.push(`${at}: no sfx`);
    if (!ids.includes(l.beat)) E.push(`${at}: beat "${l.beat}" is not one of ${ids.join(', ')}`);
    else if (i && ids.indexOf(l.beat) < ids.indexOf(L[i - 1].beat)) E.push(`${at}: beat "${l.beat}" after "${L[i - 1].beat}" (beats go in the format's order)`);
  });
  for (const b of ids) if (L.length && !L.some(l => l.beat === b)) E.push(`beats: no "${b}" line`);
  E.push(...directionFaults(S, F).map(f => `voice: ${f}`));   // voice-director's contract (voicedirect.mjs)
  const facts = Array.isArray(S?.facts) ? S.facts : [];
  if (!facts.length) E.push('facts: no verified fact');
  facts.forEach((f, i) => {
    if (!String(f?.claim || '').trim()) E.push(`fact ${i}: no claim`);
    if (!String(f?.quote || '').trim()) E.push(`fact ${i}: no quote (the source's own words the claim stays within)`);
    if (!/^https?:\/\/[^\s/]+\.[^\s]+$/.test(String(f?.url || ''))) E.push(`fact ${i}: no source URL`);
  });
  return E;
}

/** when the n-th spoken word ends: a transcript row gives only its start, so each word gets an even share of the time to the next
 *  row's start (null when the word is in the last row, which has no next start) */
function hookEnd(timed, n) {
  for (let i = 0, k = n; i < timed.length; i++) {
    const w = words(timed[i].vo);
    if (k <= w) return i + 1 < timed.length ? +(timed[i].t + k / w * (timed[i + 1].t - timed[i].t)).toFixed(2) : null;
    k -= w;
  }
  return null;
}
/** a reference style file's real scripts ("### TOP n: <title> (<views>, <m:ss>, <url>)" + a table: start time | ... | a column
 *  named VO | ...) as scripts of one line a sentence, and the limits measured from them. Rerun `measure <style>` after a swap. */
export function refScripts(md) {
  return String(md).split(/^### TOP /m).slice(1).map(p => {
    const rows = p.split('\n').filter(l => l.startsWith('|')), head = rows[0]?.split('|') || [], col = head.findIndex(c => /\bVO\b/.test(c));
    const dur = p.split('\n')[0].match(/,\s*(\d+):(\d\d)\s*,/);
    const timed = rows.filter(l => /^\|\s*\**\s*\d+:\d+/.test(l)).map(l => { const c = l.split('|'), [m, s] = c[1].replace(/\*/g, '').trim().split(':');
      return { t: +m * 60 + +s, vo: (c[col] || '').replace(/\*\*/g, '').replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim() }; });
    const vo = timed.map(r => r.vo).join(' ').replace(/\s+/g, ' ').trim();
    const lines = sentences(vo).map((t, i) => ({ id: `L${String(i + 1).padStart(2, '0')}`, beat: i ? 'x' : 'hook', see: 'reference: voice-over only', text: t }));
    return { name: p.split('\n')[0].trim(), seconds: dur ? +dur[1] * 60 + +dur[2] : null, hook_s: lines.length ? hookEnd(timed, words(lines[0].text)) : null, lines };
  }).filter(r => r.lines.length);
}
export function measure(md) {
  const R = refScripts(md), tot = r => r.lines.reduce((n, l) => n + words(l.text), 0), lo = a => Math.min(...a), hi = a => Math.max(...a);
  const W = R.map(tot), S = R.map(r => hi(r.lines.map(l => words(l.text)))), H = R.map(r => words(r.lines[0].text)), T = R.map(r => r.seconds).filter(x => x != null);
  const HS = R.map(r => r.hook_s).filter(x => x != null);
  return { scripts: R.length, words: [lo(W), hi(W)], seconds: T.length ? [lo(T), hi(T)] : null, sentence_words_max: hi(S), hook_words_max: hi(H), hook_seconds_max: HS.length ? hi(HS) : null,
    last_words_max: hi(R.map(r => words(r.lines.at(-1).text))), callback_in_all: R.every(r => callback(r.lines.map(l => l.text))),
    pivot_in_all: R.every(r => /\byou see\b/i.test(r.lines.map(l => l.text).join(' '))) };
}
/** the format file's limits set from its reference (styles/stick-man/formats/<style>.json, .claude/skills/script-director/references/<style>.md) */
export function remeasure(ROOT, style) {
  const ref = path.join(ROOT, '.claude/skills/script-director/references', `${style}.md`), fmt = path.join(ROOT, 'styles/stick-man/formats', `${style}.json`);
  const M = measure(fs.readFileSync(ref, 'utf8')), F = JSON.parse(fs.readFileSync(fmt, 'utf8'));
  F.length.words = M.words; if (M.seconds && !F.voice?.rate_wps) F.length.seconds = M.seconds; else delete F.length.seconds;
  F.sentence_words_max = M.sentence_words_max; F.hook_words_max = M.hook_words_max; if (M.hook_seconds_max != null) F.hook_seconds_max = M.hook_seconds_max; if (M.pivot_in_all) F.pivot = 'You see'; else delete F.pivot;
  F.last_words_max = M.last_words_max; F.callback = M.callback_in_all;
  F.measured = `written by scriptdirector-check.mjs measure ${style} from ${M.scripts} scripts in references/${style}.md; never by hand`;
  fs.writeFileSync(fmt, JSON.stringify(F, null, 1) + '\n');
  return M;
}

/** soft faults: printed, never failing. The length estimate at the format voice's measured rate (the real take is measured
 *  in seconds by voiceqa.mjs), and voice-director's lessons (voicedirect.mjs directionWarnings) */
export function warnings(S, F) {
  const W = [], n = (S?.lines || []).reduce((k, l) => k + words(l.text), 0), t = F.target, rate = F.voice?.rate_wps;
  if (t?.seconds && rate) {
    const sec = n / rate;
    if (sec < t.seconds[0] || sec > t.seconds[1]) W.push(`target: ${n} words, about ${sec.toFixed(1)} s at ${rate} words/s (an estimate); the default is ${t.seconds.join('-')} s on the real take (${t.words.join('-')} words): grow or cut by story beats, not by the explanation`);
  }
  const hook = words(sentences(S?.lines?.[0]?.text)[0]);
  if (rate && F.hook_seconds_max && hook / rate > F.hook_seconds_max) W.push(`hook: ${hook} words, about ${(hook / rate).toFixed(1)} s at ${rate} words/s (an estimate); the take must end line 1 by ${F.hook_seconds_max} s`);
  W.push(...directionWarnings(S));
  return W;
}

const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
export const approvalOf = file => path.join(path.dirname(file), 'script-approved.json');

/** Kai passed the quick check: the approval names the script's hash, so an edit after it needs a new approval */
export function approve(file, by = 'Kai') {
  const out = { script: path.basename(file), sha256: sha(file), by, at: new Date().toISOString() };
  fs.writeFileSync(approvalOf(file), JSON.stringify(out, null, 1) + '\n');
  return out;
}

/** the picture layers the style's recipe builds by default: { worlds, hero } */
export function pictureLayers(F) { const L = resolveLook({}, F.format).layers; return { worlds: L.includes('world'), hero: L.includes('hero') }; }

/** a script for oneline: { plan } or { error }. Checked like a model plan (a script with no places: its picture half by
 *  oneline, against the run's own layers); refused unless approved for this exact file or auto */
export function loadScript(file, { auto = false } = {}) {
  if (!fs.existsSync(file)) return { error: `no script ${file}` };
  let S; try { S = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { error: `${file}: not JSON (${e.message})` }; }
  const { format: F, error } = readFormat(String(S.style || ''));
  if (error) return { error: `${file}: style: ${error}` };
  const faults = check(S, F, Array.isArray(S.places) ? pictureLayers(F) : { worlds: false, hero: false });
  if (faults.length) return { error: `${file}: ${faults.length} fault(s):\n  ${faults.join('\n  ')}` };
  if (!auto) {
    const a = approvalOf(file);
    if (!fs.existsSync(a)) return { error: `${file} is not approved: Kai checks it first (scriptdirector-check.mjs approve), or pass --auto` };
    if (JSON.parse(fs.readFileSync(a, 'utf8')).sha256 !== sha(file)) return { error: `${file} changed after its approval: approve it again, or pass --auto` };
  }
  return { plan: S, format: F };
}

/** the takes of one idea: <dir>/take-N/script.json, at least 3, each passing, with different angles and different hooks */
export function checkTakes(dir, n = 3) {
  const E = [], T = [];
  for (let k = 1; k <= n; k++) {
    const f = path.join(dir, `take-${k}`, 'script.json'), r = loadScript(f, { auto: true });
    if (r.error) { E.push(`take ${k}: ${r.error}`); continue; }
    T.push([k, r.plan]);
  }
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
  for (const [i, [a, A]] of T.entries()) for (const [b, B] of T.slice(i + 1)) {
    if (!norm(A.angle) || norm(A.angle) === norm(B.angle)) E.push(`takes ${a} and ${b}: the same angle "${A.angle}" (each take has its own lead and angle)`);
    if (norm(sentences(A.lines[0].text)[0]) === norm(sentences(B.lines[0].text)[0])) E.push(`takes ${a} and ${b}: the same hook`);
  }
  return E;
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
    else { for (const w of warnings(r.plan, r.format)) console.log(`WARN ${w}`); console.log(`${rest[0]}: PASS (${r.plan.lines.length} lines, ${r.plan.facts.length} facts)`); }
  } else if (cmd === 'takes') {
    const E = checkTakes(path.resolve(rest[0] || ''));
    for (const e of E) console.error(e);
    if (!E.length) console.log(`${rest[0]}: 3 takes PASS`);
    process.exit(E.length ? 1 : 0);
  } else if (cmd === 'catalog') {
    const W = pictureLayers(readFormat(rest[0] || 'ricksclips').format), C = catalog(W);
    if (W.hero) delete C.worlds;
    console.log(JSON.stringify(C, null, 1));
  } else if (cmd === 'measure') {
    console.log(JSON.stringify(remeasure(ROOT, rest[0] || 'ricksclips')));
  } else if (cmd === 'taken') {
    const dir = path.join(ROOT, 'films'), films = fs.existsSync(dir) ? fs.readdirSync(dir) : [], E = taken(rest, films);
    for (const e of E) console.error(e);
    process.exit(E.length ? 1 : 0);
  } else { console.error('usage: scriptdirector-check.mjs check|approve <script.json> | takes <dir> | measure <style> | taken <topic>... | catalog <style>'); process.exit(2); }
}
