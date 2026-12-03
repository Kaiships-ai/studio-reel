import { EXPRESSIONS, expressionBeats, FACE_READ, MARK_LAG } from '#engine/expressions.js';
import { EXPR_LEAD, visemeTrack } from '#engine/acting.js';
import { saidIn } from '#engine/verbs.js';

export const ACTING = {
  excited: { expression: 'excited', clip: 'Gest_Clap_Loop', delivery: ['excited', 'gleeful', 'building', 'dramatic'], expr: ['excited', 'laugh'] },
  shocked: { expression: 'shocked', clip: 'React_Surprise_Once', delivery: ['surprised', 'shocked', 'awed', 'impressed'], expr: ['shock', 'panic', 'scream'] },
  scared: { expression: 'scared', clip: 'React_Startle_Once', delivery: ['tense', 'urgent', 'menacing', 'nervous'], expr: ['fear', 'nervous', 'pain', 'dizzy'] },
  angry: { expression: 'angry', clip: 'Gest_ShakeNo_Once', delivery: [], expr: ['angry', 'furious', 'disgust'] },
  sad: { expression: 'sad', clip: 'Gest_ShakeNo_Once', delivery: ['sad'], expr: ['sad', 'cry'] },
  proud: { expression: 'proud', clip: 'Gest_NodYes_Once', delivery: ['proud', 'confident'], expr: ['proud'] },
  smug: { expression: 'smug', clip: 'Gest_NodYes_Once', delivery: ['smug', 'knowing', 'teasing', 'sarcastic', 'mocking'], expr: ['smug', 'sly'] },
  curious: { expression: 'confused', clip: 'Idle_LookAround_Loop', delivery: ['curious'], expr: ['confused', 'suspicious', 'skeptic'] },
  hushed: { face: 'worried', mark: 'sweat', clip: 'Idle_LookAround_Loop', delivery: ['hushed', 'whispering', 'quiet', 'quieter', 'softly'], expr: ['worried'] },
  amused: { face: 'grin', clip: 'Gest_NodYes_Once', delivery: ['amused', 'grinning', 'laughing', 'cheerful', 'playful', 'warm'], expr: ['happy', 'grin'] },
  deadpan: { face: 'deadpan', mark: 'ellipsis', clip: 'Gest_ShakeNo_Once', delivery: ['deadpan', 'dry', 'flat'], expr: ['deadpan', 'bored'] },
  serious: { face: 'stern', clip: 'Gest_Point_Once', delivery: ['serious'], expr: ['stern'] },
  calm: { face: 'calm', clip: 'Gest_Talk_Loop', delivery: ['calm', 'matter-of-fact', 'plain', 'neutral', 'casual'], expr: ['neutral', 'calm'] },
};
export const PACE = ['brisk', 'faster', 'fast', 'rising', 'slow', 'slower', 'lower'];
export const BEAT_LEAD = 8;
export const TAKEOVER = 6;
const MARK_GAP = FACE_READ.normal + MARK_LAG, MARK_HOLD = 45;

const norm = s => String(s).toLowerCase().replace(/[^a-z0-9']/g, '');
const byDelivery = Object.fromEntries(Object.entries(ACTING).flatMap(([k, r]) => r.delivery.map(w => [w, k])));
const byExpr = Object.fromEntries(Object.entries(ACTING).flatMap(([k, r]) => r.expr.map(w => [w, k])));

export function feelingOf(l) {
  for (const w of String(l.delivery || '').split(',').map(s => s.trim().toLowerCase())) if (byDelivery[w]) return { feeling: byDelivery[w], from: w };
  return { feeling: byExpr[l.expr] ?? 'calm', from: l.expr ?? null };
}

export function emphasisOrMiddleWord(l, words) {
  const ws = words.filter(w => w.line === l.id);
  for (const e of [].concat(l.emphasis || [])) { const w = ws.find(x => norm(x.word) === norm(e)); if (w) return w; }
  return ws[Math.floor(ws.length / 2)];
}

export function lineActing(l, words, who, fps = 30) {
  const { feeling, from } = feelingOf(l), R = ACTING[feeling], w = emphasisOrMiddleWord(l, words);
  if (!w) return { row: { line: l.id, skipped: 'no aligned words' }, beats: [], clipStart: null };
  const nth = words.filter(x => x.line === l.id && norm(x.word) === norm(w.word) && x.t0 < w.t0).length + 1;
  const where = { line: l.id, on: w.word, ...(nth > 1 ? { nth } : {}) };
  const beats = R.expression ? expressionBeats(R.expression, where, who).filter(b => !b.do)
    : [{ ...where, who, expr: R.face }, ...(R.mark ? [{ ...where, offset: MARK_GAP - EXPR_LEAD, who, mark: [R.mark, MARK_HOLD], markFace: MARK_GAP }] : [])];
  const face = R.expression ? EXPRESSIONS[R.expression].face : R.face;
  return { row: { line: l.id, feeling, from, on: w.word, face, clip: R.clip, marks: beats.filter(b => b.mark).map(b => b.mark[0]) },
    beats, clipStart: Math.round(w.t0 * fps) - BEAT_LEAD };
}

const tokens = t => String(t).replace(/<[^>]+>/g, ' ').replace(/"/g, ' ').split(/\s+/).filter(Boolean);

export function partSpans(l, people) {
  const parts = l.parts?.length ? l.parts : [{ text: l.text }], sizes = parts.map(p => tokens(p.text).length), n = tokens(l.text).length;
  if (sizes.reduce((x, y) => x + y, 0) !== n) return [{ who: 'you', from: 0, to: n - 1, voice: 'nar' }];
  const out = []; let i = 0;
  parts.forEach((p, k) => {
    const who = !p.who ? 'you' : people.includes(p.who) ? p.who : people[0] ?? 'you', last = out.at(-1);
    if (last?.who === who && last.voice === (p.who || 'nar')) last.to = i + sizes[k] - 1; else out.push({ who, from: i, to: i + sizes[k] - 1, voice: p.who || 'nar' });
    i += sizes[k];
  });
  return out;
}

export function talkBeats(l, words, people) {
  const ws = words.filter(w => w.line === l.id), spans = partSpans(l, people), whole = spans.length === 1;
  return spans.flatMap(s => {
    const own = ws.filter(w => w.i >= s.from && w.i <= s.to); if (!own.length) return [];
    const nth = ws.filter(w => norm(w.word) === norm(own[0].word) && w.t0 < own[0].t0).length + 1;
    return [{ line: l.id, on: own[0].word, ...(nth > 1 ? { nth } : {}), who: s.who, do: 'talk', ...(whole ? {} : { words: [s.from, s.to] }) }];
  });
}

export const OPEN_MIN = 0.05, SLACK = 3;
export function talkFaults(lines, words, beats, fps = 30, track = visemeTrack) {
  const faults = [], says = {}, mouths = new Map();
  for (const b of beats.filter(q => q.do === 'talk')) (says[b.who] ||= []).push(b.words ? { line: b.line, from: b.words[0], to: b.words[1] } : b.line);
  for (const [who, ss] of Object.entries(says)) for (const w of words.filter(saidIn(ss))) mouths.set(w, [...(mouths.get(w) || []), who]);
  for (const l of lines) {
    const ws = words.filter(w => w.line === l.id); if (!ws.length) continue;
    if (!beats.some(b => b.do === 'talk' && b.line === l.id)) { faults.push({ line: l.id, fault: 'voiced line, no talk beat' }); continue; }
    const narr = new Set(partSpans(l, []).filter(s => s.voice === 'nar').flatMap(s => ws.filter(w => w.i >= s.from && w.i <= s.to)));
    for (const w of ws) {
      const m = mouths.get(w) || [];
      if (m.length !== 1) faults.push({ line: l.id, word: w.word, fault: `${m.length} mouths say it` });
      else if (narr.has(w) && m[0] !== 'you') faults.push({ line: l.id, word: w.word, fault: `the narrator's word in ${m[0]}'s mouth` });
    }
  }
  for (const [who, ss] of Object.entries(says)) {
    const own = words.filter(saidIn(ss)), v = track(words, fps, ss), loud = f => own.some(w => f >= w.t0 * fps - SLACK && f <= w.t1 * fps + SLACK);
    const f0 = Math.floor(Math.min(...own.map(w => w.t0)) * fps) - 30, f1 = Math.ceil(Math.max(...own.map(w => w.t1)) * fps) + 30;
    for (let f = f0; f <= f1; f++) if ((v(f)?.open ?? 0) > OPEN_MIN && !loud(f)) { faults.push({ who, f, fault: 'mouth open in silence' }); break; }
  }
  return faults;
}
