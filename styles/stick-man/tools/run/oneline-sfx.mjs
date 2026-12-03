import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { feelingOf, emphasisOrMiddleWord } from './oneline-acting.mjs';

const LIBRARY = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../sound/library.json');

export const FX = {
  dust: { kind: 'smoke', at: { sole: 'you', side: 0.2, fwd: 0.1 }, size: 0.16, count: 6, color: [0.82, 0.74, 0.62], life: 0.7, rise: 0.15, spread: 1.6 },
  sparkle: { kind: 'sparks', at: { head: 'you', up: 0.35, side: 0.45, fwd: 0.25 }, n: 10, speed: 1.0, color: [1.0, 0.86, 0.4], life: 0.6 },
};

export const VERB_CUES = [
  { sounds: ['clunk', 'thud'], fx: 'dust', strength: 0.7, words: ['bang', 'slam', 'knock', 'shut'] },
  { sounds: ['thud', 'clunk'], fx: 'dust', strength: 0.7, words: ['stomp', 'stamp', 'charge', 'land', 'fall', 'fell', 'kick', 'jump', 'crash', 'smash', 'thump', 'hit'] },
  { sounds: ['thud', 'rustle'], fx: null, strength: 0.35, words: ['drop', 'dropped'] },
  { sounds: ['whoosh', 'slide', 'rustle'], fx: null, strength: 0.5, words: ['swing', 'swung', 'wave', 'waving', 'flap', 'swish', 'swipe', 'throw', 'threw', 'toss', 'whip', 'spin', 'dash', 'rush', 'zoom', 'fast'] },
  { sounds: ['rustle', 'slide'], fx: null, strength: 0.4, words: ['grab', 'pull', 'wrap', 'fold', 'climb', 'sniff'] },
  { sounds: ['ting', 'ding'], fx: null, strength: 0.4, words: ['coin', 'cash', 'pay', 'money'] },
];

export const FEEL_CUES = {
  shocked: { sounds: ['whoosh', 'slide'], fx: null, strength: 0.45 },
  excited: { sounds: ['ting', 'ding'], fx: null, strength: 0.4 },
  amused: { sounds: ['ting', 'tick'], fx: null, strength: 0.35 },
  proud: { sounds: ['ding', 'ting'], fx: 'sparkle', strength: 0.45 },
  smug: { sounds: ['ding', 'ting'], fx: 'sparkle', strength: 0.45 },
  curious: { sounds: ['tick', 'ting'], fx: null, strength: 0.35 },
  deadpan: { sounds: ['tick', 'ting'], fx: null, strength: 0.35 },
};

export const WHIP_SOUNDS = ['whoosh', 'slide'];

export const CUE_GAP_S = 0.8, PER_LINE = 3, CUE_SLACK_F = 3, SAME_SOUND_GAP_S = 4;
export const RICK_FX_PER_MIN = { low: 15.6, median: 15.7, high: 23.5 };
export const FLOOR_PER_MIN = RICK_FX_PER_MIN.low;

const norm = s => String(s).toLowerCase().replace(/[^a-z0-9']/g, '');
const ENDS = ['', 's', 'es', 'ed', 'd', 'ing'];
const pick = (sounds, f, placed, fps) => sounds.find(s => placed.every(p => p.sound !== s || Math.abs(p.f - f) >= SAME_SOUND_GAP_S * fps));
const verbOf = word => { const w = norm(word); return VERB_CUES.find(r => r.words.some(s => ENDS.some(e => w === s + e || w === s.replace(/e$/, '') + e))); };

export function lineCues(l, words, fps = 30, placed = []) {
  const ws = words.filter(w => w.line === l.id), found = [], { feeling } = feelingOf(l), bw = emphasisOrMiddleWord(l, words);
  for (const w of ws) { const r = verbOf(w.word); if (r) found.push({ w, r, why: `verb ${norm(w.word)}` }); }
  const feel = FEEL_CUES[feeling];
  if (feel && bw) found.push({ w: bw, r: feel, why: `feeling ${feeling}` });
  const kept = [];
  for (const c of found) if (kept.length < PER_LINE && kept.every(k => Math.abs(k.w.t0 - c.w.t0) >= CUE_GAP_S)) kept.push(c);
  kept.sort((p, q) => p.w.t0 - q.w.t0);
  const rows = [], beats = [], make = {};
  for (const { w, r, why } of kept) {
    const f = Math.round(w.t0 * fps), sound = pick(r.sounds, f, [...placed, ...rows], fps);
    if (!sound) continue;
    const nth = ws.filter(x => norm(x.word) === norm(w.word) && x.t0 < w.t0).length + 1, where = { line: l.id, on: w.word, ...(nth > 1 ? { nth } : {}), offset: 0 };
    const id = r.fx ? `fx_${l.id}_${rows.length + 1}` : null;
    if (id) make[id] = FX[r.fx];
    beats.push(id ? { ...where, who: id, do: 'fire', sound, strength: r.strength } : { ...where, who: 'sfx', do: 'sound', name: sound, strength: r.strength });
    rows.push({ line: l.id, word: w.word, ...(nth > 1 ? { nth } : {}), f, sound, fx: r.fx, why });
  }
  return { rows, beats, make };
}

export function whipCues(frames, placed, fps = 30) {
  const out = [];
  for (const f of frames) { const sound = pick(WHIP_SOUNDS, f, [...placed, ...out], fps); if (sound) out.push({ f, sound }); }
  return new Map(out.map(({ f, sound }) => [f, { f, who: 'sfx', do: 'sound', name: sound, strength: 0.3 }]));
}

export function sfxFaults({ rows, cues, words, frames, fps = 30 }) {
  if (!(frames > 0)) return { perMin: null, rows, faults: [{ fault: `UNMEASURED: ${frames} frames, no rate to count cues over` }], warnings: [] };
  const faults = [], warnings = [], perMin = +(cues.length / (frames / fps / 60)).toFixed(1), LIB = JSON.parse(fs.readFileSync(LIBRARY, 'utf8'));
  if (perMin < FLOOR_PER_MIN) warnings.push(`${perMin} effects a minute, under rick's ${FLOOR_PER_MIN}`);
  const placed = rows.map(r => {
    if (!LIB[r.sound]) faults.push({ line: r.line, word: r.word, fault: `${r.sound} is not in sound/library.json` });
    const w = words.filter(x => x.line === r.line && norm(x.word) === norm(r.word))[(r.nth || 1) - 1];
    if (!w) { faults.push({ line: r.line, word: r.word, fault: 'no such word' }); return { ...r, off: null }; }
    const off = cues.filter(c => c.name === r.sound).map(c => Math.round(c.t * fps) - Math.round(w.t0 * fps)).sort((p, q) => Math.abs(p) - Math.abs(q))[0] ?? null;
    if (off == null) faults.push({ line: r.line, word: r.word, fault: `no ${r.sound} cue in the film` });
    else if (Math.abs(off) > CUE_SLACK_F) faults.push({ line: r.line, word: r.word, fault: `${r.sound} ${off > 0 ? '+' : ''}${off} frames off its word` });
    return { ...r, off };
  });
  return { perMin, rows: placed, faults, warnings };
}
