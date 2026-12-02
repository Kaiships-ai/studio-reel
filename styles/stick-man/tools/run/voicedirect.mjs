// voice-director's contract (.claude/skills/voice-director): how each script line is read, checked, and turned into the two
// texts the film needs. Pure: no fs, no network; scriptdirector-check.mjs, voicetake.mjs and voiceqa.mjs call it.
//
// A voice-directed line (beside the script-director fields):
//   delivery: '1-3 words'           the tag the narrator reads the line with, words from the format's voice.direction.words
//   emphasis: ['word', ...]         words of the line said harder: at most 1 a sentence, 2 a line, each in the text
//   pause_before: seconds           optional, 0 < x <= 2: a beat of silence before the line (the turn, the last line)
//   who: 'farmer'                   optional: the line has a part the narrator voices as that character
//   parts: [{ text, delivery?, who? }]   optional, when the voice changes inside the line; joined with spaces they are
//                                   exactly `text`; a part's delivery defaults to the line's; a `who` part reads as
//                                   "[as the <who>, <delivery>]"
// `text` stays the clean spoken words: captions and voice QA read it. The tagged text for the TTS is derived here, never
// written by hand, so a caption can never show a tag or a **.

const tagWords = d => String(d || '').split(/[,\s]+/).filter(Boolean);
/** sentences of a VO line: split after . ! ? (a quote may close them) */
const sentences = t => String(t || '').split(/(?<=[.!?]['"’”]?)\s+/).map(s => s.trim()).filter(Boolean);
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** a line's parts, defaulted: [{ text, delivery, who? }] */
export function partsOf(l) {
  const P = Array.isArray(l.parts) && l.parts.length ? l.parts : [{ text: l.text }];
  return P.map(p => ({ text: String(p.text || ''), delivery: p.delivery || l.delivery, ...(p.who ? { who: p.who } : {}) }));
}
export const directed = S => (S?.lines || []).some(l => l.delivery != null || l.parts != null);
export const characterLine = l => partsOf(l).some(p => p.who);

/** where each emphasis word sits: [{ word, part, at, sentence }] (first free whole-word match, case kept), or a fault string */
function emphasisSpots(l) {
  const P = partsOf(l), taken = new Set(), out = [];
  for (const w of [].concat(l.emphasis || [])) {
    let hit = null;
    P.forEach((p, k) => {
      if (hit) return;
      for (const m of p.text.matchAll(new RegExp(`(?<![\\w'])${esc(String(w))}(?![\\w'])`, 'g'))) if (!taken.has(`${k}:${m.index}`)) { hit = { word: w, part: k, at: m.index }; break; }
    });
    if (!hit) return `emphasis "${w}" is not a word of the line`;
    taken.add(`${hit.part}:${hit.at}`);
    const before = P.slice(0, hit.part).map(p => p.text).concat(P[hit.part].text.slice(0, hit.at)).join(' ');
    out.push({ ...hit, sentence: sentences(before + 'x').length - 1 });
  }
  return out;
}

/** the tagged line for the TTS: [PAUSE xs] [delivery] text with **emphasis** (the form Kai approved, bulls-r2 02/12) */
export function tagged(l) {
  const P = partsOf(l), spots = emphasisSpots(l);
  if (typeof spots === 'string') throw new Error(`${l.id}: ${spots}`);
  const texts = P.map((p, k) => spots.filter(s => s.part === k).sort((a, b) => b.at - a.at)
    .reduce((t, s) => t.slice(0, s.at) + `**${s.word}**` + t.slice(s.at + String(s.word).length), p.text));
  const body = P.map((p, k) => `[${p.who ? `as the ${p.who}, ${p.delivery}` : p.delivery}] ${texts[k]}`).join(' ');
  return (l.pause_before ? `[PAUSE ${l.pause_before}s] ` : '') + body;
}
/** the clean line for captions and voice QA: the spoken words only */
export const clean = l => String(l.text || '');
export const taggedScript = S => S.lines.map(tagged).join('\n');
export const cleanScript = S => S.lines.map(clean).join('\n');

/** the tagged script in the form a TTS model takes. eleven_v4 (its prompting guide): [tags] kept, **word** -> WORD
 *  ("capitalization increases emphasis"), no SSML break, so [PAUSE x s] -> "..." after the line's tag */
export function forModel(text, model) {
  if (!/^eleven_v[34]$/.test(model)) throw new Error(`no tag form for model "${model}"`);
  return text.split('\n').map(t => t.replace(/\*\*(.+?)\*\*/g, (_, w) => w.toUpperCase())
    .replace(/\[PAUSE [\d.]+s\]\s*(\[[^\]]+\])\s*/, '$1 ... ')).join('\n');
}

const FLAT = new Set(['plain', 'flat', 'neutral', 'monotone']);
const HIGH = new Set(['laughing', 'laughs', 'excited', 'brisk', 'rising', 'faster', 'cheerful', 'grinning', 'playful', 'amused', 'mocking', 'surprised', 'gleeful', 'shouting']);
const PITCH_DOWN = new Set(['lower', 'low', 'deep', 'deeper', 'grave', 'dark', 'darker']);

/** the contract on a voice-directed script: [] or the faults. A script with no direction at all is left to warnings() */
export function directionFaults(S, F) {
  if (!directed(S)) return [];
  const E = [], D = F.voice?.direction || {}, vocab = new Set(D.words || []), L = S.lines || [];
  L.forEach((l, i) => {
    const at = `line ${i + 1} (${l.id})`, P = partsOf(l);
    for (const [p, k] of P.map((p, k) => [p, k])) {
      const n = tagWords(p.delivery).length, where = P.length > 1 ? `${at} part ${k + 1}` : at;
      if (n < 1 || n > 3) E.push(`${where}: delivery "${p.delivery || ''}" is ${n} words (1-3)`);
      for (const w of tagWords(p.delivery)) if (vocab.size && !vocab.has(w.toLowerCase())) E.push(`${where}: delivery word "${w}" is not in the format's voice.direction.words`);
      if (/[[\]*]/.test(p.text)) E.push(`${where}: a tag or ** in the text (text is the clean words; tags are derived)`);
    }
    if (l.parts && P.map(p => p.text).join(' ') !== l.text) E.push(`${at}: the parts joined are not the line's text`);
    if (/[[\]*]/.test(l.text || '')) E.push(`${at}: a tag or ** in the text (text is the clean words; tags are derived)`);
    if (l.who && !P.some(p => p.who === l.who)) E.push(`${at}: who "${l.who}" voices no part of the line`);
    if (l.pause_before != null && !(l.pause_before > 0 && l.pause_before <= 2)) E.push(`${at}: pause_before ${l.pause_before} s (0-2)`);
    const em = [].concat(l.emphasis || []), spots = emphasisSpots(l);
    if (typeof spots === 'string') E.push(`${at}: ${spots}`);
    else {
      if (em.length > 2) E.push(`${at}: ${em.length} emphasis words (at most 2 a line)`);
      const per = {}; for (const s of spots) per[s.sentence] = (per[s.sentence] || 0) + 1;
      for (const [k, n] of Object.entries(per)) if (n > 1) E.push(`${at}: ${n} emphasis words in sentence ${+k + 1} (at most 1)`);
    }
  });
  const chars = L.filter(characterLine).length, [lo, hi] = D.character_lines || [0, Infinity];
  if (chars < lo || chars > hi) E.push(`character lines: ${chars}; the format wants ${lo}-${hi} lines the narrator voices as a character`);
  return E;
}

/** soft faults: Kai's voice lessons a script can show before any audio */
export function directionWarnings(S) {
  if (!directed(S)) return ['voice: no delivery tags; the voice reads the script flat (voice-director adds them)'];
  const W = [], L = S.lines;
  L.forEach((l, i) => {
    const first = tagWords(partsOf(l)[0].delivery).map(w => w.toLowerCase()), prev = i ? tagWords(partsOf(L[i - 1]).at(-1).delivery).map(w => w.toLowerCase()) : [];
    if (i && first.some(w => FLAT.has(w)) && prev.some(w => HIGH.has(w)))
      W.push(`mood drop: ${l.id} [${partsOf(l)[0].delivery}] right after ${L[i - 1].id} [${partsOf(L[i - 1]).at(-1).delivery}]; keep the energy across the beat (Kai 02/12: L02 -> L03 fell 12 semitones)`);
    if (l.class === 'warning' && partsOf(l).some(p => tagWords(p.delivery).some(w => PITCH_DOWN.has(w.toLowerCase()))))
      W.push(`warning ${l.id}: [${l.delivery}] asks for a lower pitch; the warning line is quieter and slower, never lower (Kai 02/12)`);
  });
  return W;
}

/** ElevenLabs /with-timestamps alignment -> vo/words.json rows ({ line, i, word, t0, t1, est }), the same words align.py
 *  writes (the line's text without <tags> and quotes, split on spaces). Throws when the take's words are not the script's. */
export function wordsFromAlignment(alignment, lines) {
  const { characters: ch, character_start_times_seconds: t0s, character_end_times_seconds: t1s } = alignment || {};
  if (!Array.isArray(ch) || ch.length !== t0s?.length || ch.length !== t1s?.length) throw new Error('alignment: no characters with start and end times');
  const key = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, ''), toks = [];
  let cur = null, depth = 0;
  ch.forEach((c, k) => {
    if (c === '[') { depth++; return; }
    if (c === ']') { depth = Math.max(0, depth - 1); return; }
    if (depth || /\s/.test(c)) { if (cur) toks.push(cur); cur = null; return; }
    if (!cur) cur = { w: '', t0: t0s[k], t1: t1s[k] };
    cur.w += c; cur.t1 = t1s[k];
  });
  if (cur) toks.push(cur);
  const heard = toks.filter(t => key(t.w)), out = [];
  let j = 0;
  for (const l of lines) {
    String(l.text).replace(/<[^>]+>/g, ' ').replace(/"/g, ' ').split(/\s+/).filter(Boolean).forEach((w, i) => {
      if (!key(w)) return;
      const t = heard[j++];
      if (!t || key(t.w) !== key(w)) throw new Error(`alignment: ${l.id} word ${i} "${w}" was read as "${t?.w ?? '(nothing)'}"`);
      out.push({ line: l.id, i, word: w, t0: +t.t0.toFixed(3), t1: +t.t1.toFixed(3), est: false });
    });
  }
  if (j !== heard.length) throw new Error(`alignment: ${heard.length - j} word(s) read that are not in the script`);
  return out;
}

/** the narration spans of each line (character parts left out): [{ id, class, t0, t1 }] from words.json rows */
export function narrationSpans(lines, rows) {
  return lines.flatMap(l => {
    let k = 0; const spans = [];
    for (const p of partsOf(l)) {
      const n = p.text.replace(/<[^>]+>/g, ' ').replace(/"/g, ' ').split(/\s+/).filter(Boolean).length;
      const ws = rows.filter(r => r.line === l.id && r.i >= k && r.i < k + n); k += n;
      if (!p.who && ws.length) spans.push({ t0: ws[0].t0, t1: ws.at(-1).t1 });
    }
    return spans.length ? [{ id: l.id, class: l.class, t0: spans[0].t0, t1: spans.at(-1).t1, spans }] : [];
  });
}

/** measured mood drops between adjacent lines: narration pitch (semitones) or loudness (dB) falling past the format's
 *  limits. A warning line is judged by warningPitch instead: it may get quieter, never lower (Kai 02/12).
 *  rows: [{ id, class, f0, loud }] */
export function moodDrops(rows, lim = { st: 2, db: 2 }) {
  const W = [];
  rows.forEach((r, i) => {
    const p = rows[i - 1];
    if (!p || r.class === 'warning' || r.f0 == null || p.f0 == null) return;
    const dF = +(r.f0 - p.f0).toFixed(2), dL = +(r.loud - p.loud).toFixed(2);
    if (dF < -lim.st) W.push(`mood drop: ${r.id} is ${-dF} semitones under ${p.id} (limit ${lim.st})`);
    else if (dL < -lim.db) W.push(`mood drop: ${r.id} is ${-dL} dB quieter than ${p.id} (limit ${lim.db})`);
  });
  return W;
}

/** a warning line read lower than a neighbour (the line before or after) by more than `st` semitones. Rick's warnings sit
 *  +5 st over his narration, 1 dB quieter, 0.84x the rate (p1q/sd/voice-acting/RESULT.md): quieter and slower, never
 *  lower. The fix is in the tag (voice-director SKILL.md, the warning recipe), never in the words. */
export function warningPitch(rows, st = 2) {
  const W = [];
  rows.forEach((r, i) => {
    if (r.class !== 'warning' || r.f0 == null) return;
    for (const n of [rows[i - 1], rows[i + 1]]) {
      if (!n || n.f0 == null) continue;
      const d = +(n.f0 - r.f0).toFixed(2);
      if (d > st) W.push(`warning pitch: ${r.id} is ${d} semitones under ${n.id} (limit ${st}); a warning is quieter and slower, never lower: re-tag it with the warning recipe (voice-director)`);
    }
  });
  return W;
}

/** the take against the format's target seconds (measured on the real take, never a word count) */
export function lengthWarnings(sec, F) {
  const t = F.target?.seconds;
  return t && (sec < t[0] || sec > t[1]) ? [`length: the take is ${sec.toFixed(1)} s; the format wants ${t[0]}-${t[1]} s (cut a story beat, never speed up)`] : [];
}
