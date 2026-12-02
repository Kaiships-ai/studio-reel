// Copy meter for script-director: how much of a script is lifted from one of the reference's real scripts.
//   node styles/stick-man/tools/run/scriptcopy.mjs <script.json|.txt> [--style ricksclips]   exit 1 over the threshold
// Two measures against each real script: the share of the script's word 4-grams found in it, and the beat sequence
// overlap (longest common run of sentence openers: "but", "so", "then", "you see", ...) as a share of the shorter one.
// Threshold = the highest value any two real scripts reach against each other (the channel copying itself), never by hand;
// the beat measure fails only on a shared run of more marked openers than any two real scripts share (beats_min).
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { refScripts, sentences } from './scriptdirector-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const toks = t => String(t).toLowerCase().replace(/\[[^\]]*\]/g, ' ').replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);
const grams = (t, n = 4) => { const w = toks(t), s = new Set(); for (let i = 0; i + n <= w.length; i++) s.add(w.slice(i, i + n).join(' ')); return s; };
/** share of a's 4-grams that appear in b */
export function ngram(a, b) { const A = grams(a), B = grams(b); return A.size ? [...A].filter(g => B.has(g)).length / A.size : 0; }
const OPEN = ['you see', 'but', 'so', 'then', 'and', 'now', 'meanwhile', 'instead', 'until', 'well', 'wait', 'except', 'imagine', 'if', 'because', 'still', 'yet'];
/** the opener of each sentence (or "x"): the script's beat sequence */
export const beats = t => sentences(t).map(s => { const w = toks(s).join(' '); return OPEN.find(o => w === o || w.startsWith(o + ' ')) || 'x'; });
/** the longest common run of two beat sequences: { m: marked openers in it, share: m over the shorter sequence's marked openers } */
export function beatRun(a, b) {
  const A = beats(a), B = beats(b); let best = 0;
  for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) { let k = 0, m = 0; while (A[i + k] && A[i + k] === B[j + k]) { if (A[i + k] !== 'x') m++; k++; } best = Math.max(best, m); }
  const marks = s => s.filter(x => x !== 'x').length, lo = Math.min(marks(A), marks(B));
  return { m: best, share: lo ? best / lo : 0 };
}
export const beatOverlap = (a, b) => beatRun(a, b).share;
export function refs(style = 'ricksclips') {
  return refScripts(fs.readFileSync(path.join(ROOT, '.claude/skills/script-director/references', `${style}.md`), 'utf8')).map(r => ({ name: r.name.replace(/ \(.*/, ''), text: r.lines.map(l => l.text).join(' ') }));
}
/** the thresholds: the highest pairwise value among the real scripts */
export function thresholds(R) {
  let ng = 0, bt = 0, bm = 0;
  for (const a of R) for (const b of R) if (a !== b) { const r = beatRun(a.text, b.text); ng = Math.max(ng, ngram(a.text, b.text)); bt = Math.max(bt, r.share); bm = Math.max(bm, r.m); }
  return { ngram: +ng.toFixed(3), beats: +bt.toFixed(3), beats_min: bm };
}
/** a text against every real script: { worst, over, rows } */
export function meter(text, R, T = thresholds(R)) {
  const rows = R.map(r => { const b = beatRun(text, r.text); return { name: r.name, ngram: +ngram(text, r.text).toFixed(3), beats: +b.share.toFixed(3), run: b.m }; });
  // a shared beat run counts only when it is longer than any two real scripts share (one "You see" alone is everyone's)
  const over = rows.filter(r => r.ngram > T.ngram || (r.beats > T.beats && r.run > T.beats_min));
  return { thresholds: T, over, worst: rows.reduce((a, r) => (r.ngram > a.ngram ? r : a), rows[0]), rows };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), f = a[0], style = a.includes('--style') ? a[a.indexOf('--style') + 1] : 'ricksclips';
  if (!f) { console.error('usage: scriptcopy.mjs <script.json|.txt> [--style <style>]'); process.exit(2); }
  const raw = fs.readFileSync(f, 'utf8'), text = f.endsWith('.json') ? JSON.parse(raw).lines.map(l => l.text).join(' ') : raw;
  const M = meter(text, refs(style));
  console.log(`thresholds (real vs real max): 4-gram ${M.thresholds.ngram}, beats ${M.thresholds.beats} over a run of ${M.thresholds.beats_min}+ openers; worst: ${M.worst.name} 4-gram ${M.worst.ngram}`);
  for (const r of M.over) console.log(`  OVER ${r.name}: 4-gram ${r.ngram}, beats ${r.beats}`);
  console.log(M.over.length ? 'COPY' : 'PASS');
  process.exit(M.over.length ? 1 : 0);
}
