// The acting layer: what the lead of each line acts at its stressed word. A row of ACTING is a feeling: a kit expression
// (engine/expressions.js: face and head marks) or an approved face, and the motion-lib clip the body plays.
import { EXPRESSIONS, expressionBeats, FACE_READ, MARK_LAG } from '../../engine/expressions.js';
import { EXPR_LEAD } from '../../engine/acting.js';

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
// delivery words with no feeling in them: feelingOf passes over them
export const PACE = ['brisk', 'faster', 'fast', 'rising', 'slow', 'slower', 'lower'];
export const BEAT_LEAD = 8;   // frames before its word the clip starts, so its accent lands on the word
export const TAKEOVER = 6;
// a face row's mark lands as an expression's mark does
const MARK_GAP = FACE_READ.normal + MARK_LAG, MARK_HOLD = 45;

const norm = s => String(s).toLowerCase().replace(/[^a-z0-9']/g, '');
const byDelivery = Object.fromEntries(Object.entries(ACTING).flatMap(([k, r]) => r.delivery.map(w => [w, k])));
const byExpr = Object.fromEntries(Object.entries(ACTING).flatMap(([k, r]) => r.expr.map(w => [w, k])));

/** the line's feeling: { feeling, from } (the delivery word or the expr it was read from) */
export function feelingOf(l) {
  for (const w of String(l.delivery || '').split(',').map(s => s.trim().toLowerCase())) if (byDelivery[w]) return { feeling: byDelivery[w], from: w };
  return { feeling: byExpr[l.expr] ?? 'calm', from: l.expr ?? null };
}

/** the word the feeling lands on: the first emphasis word heard in the line, else its middle word */
export function anchorOf(l, words) {
  const ws = words.filter(w => w.line === l.id);
  for (const e of [].concat(l.emphasis || [])) { const w = ws.find(x => norm(x.word) === norm(e)); if (w) return w; }
  return ws[Math.floor(ws.length / 2)];
}

/** one line's acting for actor `who`: { row (what it acts, for the log), beats (face and marks), clip (the body's key or null) } */
export function lineActing(l, words, who, fps = 30) {
  const { feeling, from } = feelingOf(l), R = ACTING[feeling], w = anchorOf(l, words);
  const nth = words.filter(x => x.line === l.id && norm(x.word) === norm(w.word) && x.t0 < w.t0).length + 1;
  const where = { line: l.id, on: w.word, ...(nth > 1 ? { nth } : {}) };
  const beats = R.expression ? expressionBeats(R.expression, where, who).filter(b => !b.do)
    : [{ ...where, who, expr: R.face }, ...(R.mark ? [{ ...where, offset: MARK_GAP - EXPR_LEAD, who, mark: [R.mark, MARK_HOLD], markFace: MARK_GAP }] : [])];
  const face = R.expression ? EXPRESSIONS[R.expression].face : R.face;
  return { row: { line: l.id, feeling, from, on: w.word, face, clip: R.clip, marks: beats.filter(b => b.mark).map(b => b.mark[0]) },
    beats, clipF: Math.round(w.t0 * fps) - BEAT_LEAD };
}
