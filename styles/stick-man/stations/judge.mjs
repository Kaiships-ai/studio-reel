// Station 5's two questions about a built asset (STANDARD.md §5), split because only one of them is known to match Kai:
//  1. RIGHT OBJECT (may block): is it the thing the sheet ordered? Code measures what code can (real size from the file,
//     main colour from the dailies against a box on the reference); AI judges answer a fixed yes/no checklist (object,
//     colour, pattern, size beside a person, era), each answer after the evidence it saw. Style is never asked: the
//     reference is hand-painted, our frame is 3D toon, and that difference is expected.
//  2. FITS THE LOOK (advisory): pairwise against our own anchors (an item Kai passed, one he rated worse), never rick's
//     painted frames; each pair is asked in both orders so a judge's lean to image 1 or 2 cancels.
// Reads are data: verdicts are derived from them here, so the same reads always give the same verdict.
import fs from 'node:fs'; import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { sha256 } from './lib.mjs';

export const QUESTIONS = ['object', 'colour', 'pattern', 'size', 'era'];
// the questions that may block: those that agreed with Kai on every item he labelled (PR #265, 02/12: object and pattern
// said "no" to the hall pendulum Kai passed, so they are recorded as advisory until a labelled set shows they agree)
export const BLOCKING = ['colour', 'size', 'era'];
export const OBJECT_JUDGES = 3, LOOK_JUDGES = 3;
export const HUE_TOL = 35, HUE_SHARE = 0.5;   // degrees; the share of saturated pixels the top hue must hold to be the asset's

const img = f => ({ type: 'image', source: { type: 'base64', media_type: /\.png$/i.test(f) ? 'image/png' : 'image/jpeg', data: fs.readFileSync(f).toString('base64') } });

// ---- code measures
// real size: the file's height (or, for a flat piece, its width) against the sheet's range, at the scale it is used
export function sizeCheck(spec, gltf, scale = 1) {
  const A = spec.acceptance || {}, out = [];
  if (!gltf) return [{ name: 'size', state: 'UNMEASURED', value: null, want: A.height?.pass || null }];
  const dims = gltf.size.map(x => x * scale * 100);
  if (A.height) out.push({ name: 'height', state: dims[1] >= A.height.pass[0] && dims[1] <= A.height.pass[1] ? 'PASS' : 'FAIL', value: +dims[1].toFixed(1), want: A.height.pass });
  if (A.width) { const w = Math.min(dims[0], dims[2]); out.push({ name: 'width', state: w >= A.width.pass[0] && w <= A.width.pass[1] ? 'PASS' : 'FAIL', value: +w.toFixed(1), want: A.width.pass }); }
  return out.length ? out : [{ name: 'size', state: 'N/A', value: null, want: spec.size?.why || 'no real size on the sheet' }];
}

const hsv = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx / 255]; };
// the top hue (15 degree bins) of the saturated pixels of an image or a box of it, and the share of them it holds
export function topHue(file, box) {
  const vf = (box ? `crop=${box[2]}:${box[3]}:${box[0]}:${box[1]},` : '') + 'scale=160:-2';
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 26 });
  const p = r.stdout, bins = new Array(24).fill(0); let n = 0;
  if (r.status || !p?.length) return null;
  for (let i = 0; i + 2 < p.length; i += 3) { const [h, s, v] = hsv(p[i], p[i + 1], p[i + 2]); if (s > 0.35 && v > 0.15) { bins[Math.floor(h / 15) % 24]++; n++; } }
  if (!n) return null;
  const k = bins.indexOf(Math.max(...bins)); return { hue: k * 15 + 7.5, share: +(bins[k] / n).toFixed(2) };
}
const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
// main colour: the dailies' top hue against the hue in the sheet's box on the reference. When the asset does not hold
// the frame's colour (a small prop beside figures in blue and green clothes) the check is UNMEASURED, never a pass
export function colourCheck(refFile, box, stills) {
  if (!box || !refFile) return { name: 'colour', state: 'N/A', value: null, want: 'a colour box on the reference (acceptance.object.colourBox)' };
  const want = topHue(refFile, box), got = topHue(stills);
  if (!want || !got) return { name: 'colour', state: 'UNMEASURED', value: { want, got }, want: `top hue within ${HUE_TOL} degrees` };
  if (got.share < HUE_SHARE) return { name: 'colour', state: 'UNMEASURED', value: { want: want.hue, got }, want: `the asset holds >= ${HUE_SHARE} of the saturated pixels` };
  return { name: 'colour', state: hueGap(want.hue, got.hue) <= HUE_TOL ? 'PASS' : 'FAIL', value: { want: want.hue, got: got.hue, gap: hueGap(want.hue, got.hue) }, want: `top hue within ${HUE_TOL} degrees of the reference box` };
}

// ---- question 1: the checklist
export const OBJECT_SYSTEM = 'You check whether a 3D asset is the RIGHT OBJECT for an order sheet. You never judge drawing style, rendering, ' +
  'lighting, line weight, polish, camera or background: image R is hand-painted, image X is our 3D toon render on a grey test stage, and that ' +
  'difference is expected and never a reason for "no". Answer with one JSON object only.';
// the checklist (v2 in PR #265: a simpler 3D cartoon than the reference is expected; only a mistake a viewer would call
// wrong is "no". v1 asked for every motif R has and blocked two items Kai passed on detail alone)
// close: image X is the dailies close-up (the asset alone, framed to its size) and image W the wide dailies beside the
// figures; the object, colour, pattern and era are read on X, the size on W (sp-experiment 02/12: a 9 cm watch is ~10 px
// on the wide frame, and 7 of 15 checklists came back unsure or failed on it)
export function objectPrompt(spec, { close = false } = {}) {
  const palette = spec.acceptance?.object?.colour?.from === 'palette' ? spec.acceptance.object.colour.colours : null;
  const detail = (spec.detail || []).join('; ') || 'none listed', size = spec.size?.cm ? `${spec.size.cm[0]}-${spec.size.cm[1]} cm (${spec.size.source || spec.size.kind})` : 'no number: judge against the figures and R';
  const R = palette ? `Image R is a photo of a real ${spec.name}, one of many: its colours are not the order. ` : `Image R is a frame from the film that holds the ${spec.name}. `;
  const views = close
    ? `${R}Image X shows our built ${spec.name} alone, close up, framed to fill the picture (X does not show its size). ` +
      `Image W shows the same ${spec.name} in a wide shot beside stick figures about 1.75 m tall (it may be small there). Answer object, colour, pattern and era from X; answer size from W.\n`
    : `${R}Image X shows our built ${spec.name} (three views side by side, or a film frame); stick figures in X are about 1.75 m tall.\n`;
  return `Order sheet: name "${spec.name}" (${spec.cat}), era "${spec.era}", detail: ${detail}, real size: ${size}.\n` + views +
    'Our film is a simpler 3D cartoon than R: fewer, larger motifs, flatter shading, cleaner shapes and a different camera are EXPECTED and are "yes". ' +
    'Answer "no" only for a real mistake a viewer would call wrong: a different kind of thing, a different main colour, a main motif that is absent, a size clearly off, something out of its time.\n' +
    'For each question first write in "evidence" what you SEE, then answer "yes", "no" or "unsure".\n' +
    `object: would a viewer call the main asset in X a ${spec.name} (the same kind of thing as in R)?\n` +
    (palette ? `colour: the order's palette for it is ${palette.join(' ')} (hex). Are its main colours (the big surfaces: walls, floor, large furniture) in the colour families of that palette? R's colours are not the order.\n`
      : `colour: is its main colour the same colour family as the ${spec.name} in R?\n`) +
    `pattern: are the ${spec.name}'s MAIN features present (the 2-3 things that make it that ${spec.name} in R${spec.detail?.length ? `, and: ${detail}` : ''}), even if simpler or fewer?\n` +
    `size: ${close ? 'in W, n' : 'n'}ext to the figures (or the set around it), is it about the size of the ${spec.name} in R and of a real one?\n` +
    `era: does it fit "${spec.era}" (nothing out of its time)?\n` +
    'Reply exactly: {"object":{"evidence":"...","answer":"yes|no|unsure"},"colour":{...},"pattern":{...},"size":{...},"era":{...}}';
}
const ANS = new Set(['yes', 'no', 'unsure']);
// evidence is words the judge wrote: a string of at least 8 characters with a word in it, never a number, list or object
export const isEvidence = e => typeof e === 'string' && e.trim().length >= 8 && /[a-z]{3}/i.test(e);
export function objectRead(r) {   // a reply -> { answers: {q: yes|no|unsure}, evidence } or null when any answer is missing
  const answers = {}, evidence = {};
  for (const q of QUESTIONS) { const a = String(r?.[q]?.answer ?? '').trim().toLowerCase(), e = String(r?.[q]?.evidence ?? '').trim();
    if (!ANS.has(a) || !isEvidence(r?.[q]?.evidence)) return null; answers[q] = a; evidence[q] = e; }
  return { answers, evidence };
}
// the verdict from reads: each question by majority of distinct judges; a blocking question fails on a "no" majority and
// is UNMEASURED with no majority either way; the others are recorded (advisory), never the verdict; fewer reads than
// judges is UNMEASURED
export function objectVerdict(reads, judges = OBJECT_JUDGES, block = BLOCKING) {
  const seen = new Set(), ok = (reads || []).filter(r => r && QUESTIONS.every(q => ANS.has(r.answers?.[q])) && typeof r.judge === 'string' && r.judge.trim() && !seen.has(r.judge) && seen.add(r.judge));
  if (ok.length < judges) return { state: 'UNMEASURED', n: ok.length, questions: {} };
  const half = ok.length / 2, questions = {};
  for (const q of QUESTIONS) { const no = ok.filter(r => r.answers[q] === 'no').length, yes = ok.filter(r => r.answers[q] === 'yes').length;
    questions[q] = no > half ? 'FAIL' : yes > half ? 'PASS' : 'UNMEASURED'; }
  const s = block.map(q => questions[q]), advisory = QUESTIONS.filter(q => !block.includes(q) && questions[q] !== 'PASS');
  return { state: s.includes('FAIL') ? 'FAIL' : s.includes('UNMEASURED') ? 'UNMEASURED' : 'PASS', n: ok.length, questions, advisory };
}
// stills: the wide dailies (or a style frame); close: the dailies close-up, when there is one. A read names the picture
// its object questions were read on (frameSha256: the close-up when given) and, with a close-up, the wide one (wideSha256)
export async function askObject(spec, refFile, stills, n = OBJECT_JUDGES, ask, close = null) {
  ask ||= (await import('../tools/review/claude_headless.mjs')).claudeJson;
  const reads = [], refSha256 = sha256(refFile), frameSha256 = sha256(close || stills), wide = close ? { wideSha256: sha256(stills) } : {}, text = objectPrompt(spec, { close: !!close });
  const shown = [{ type: 'text', text: 'Image R:' }, img(refFile), { type: 'text', text: 'Image X:' }, img(close || stills), ...(close ? [{ type: 'text', text: 'Image W:' }, img(stills)] : [])];
  await Promise.all(Array.from({ length: n }, async () => {   // each read is a fresh headless session
    const t = Date.now(), r = await ask([...shown, { type: 'text', text }], OBJECT_SYSTEM).then(x => x || { error: 'no reply' }, e => ({ error: String(e.message).slice(0, 200) }));
    const R = objectRead(r);
    reads.push({ judge: `sonnet:${randomUUID()}`, ...(R || { answers: null, error: r.error || 'no full checklist' }), refSha256, frameSha256, ...wide, cost_usd: r.cost_usd, tokens: r.tokens, s: (Date.now() - t) / 1000 });
  }));
  return reads;
}

// ---- question 2: pairwise against our own anchors, both orders
export const LOOK_SYSTEM = 'You compare two objects built for the same 3D cartoon film. Answer with one JSON object only.';
export const LOOK_TEXT = 'Each image shows one object (a prop or a set piece) from our film. Which OBJECT is better made for a cartoon film in this look: ' +
  'a clear readable silhouette, shapes and parts that are worked out, painted detail and texture that read, colours that sit well together? ' +
  'Judge only the object, never the background, stage, camera, figures or what kind of thing it is. ' +
  'Reply exactly: {"why":"<one sentence on each object>","better":1|2|"same"}';
// one pair in one order -> 'candidate' | 'anchor' | 'same' | null
export function lookRead(r, candidateFirst) {
  const b = r?.better; if (b === 'same') return 'same';
  if (+b === 1) return candidateFirst ? 'candidate' : 'anchor'; if (+b === 2) return candidateFirst ? 'anchor' : 'candidate'; return null;
}
// votes over both orders: the candidate beats the anchor when it wins more reads than it loses
export function pairOutcome(reads) { const w = reads.filter(r => r === 'candidate').length, l = reads.filter(r => r === 'anchor').length; return w > l ? 'win' : l > w ? 'lose' : 'tie'; }
// fits the look: not beaten by the anchor Kai passed, and beats the anchor Kai rated worse
export function lookVerdict(vsPass, vsFail) {
  if (!vsPass?.length || !vsFail?.length) return 'UNMEASURED';
  return pairOutcome(vsPass) !== 'lose' && pairOutcome(vsFail) === 'win' ? 'PASS' : 'FAIL';
}
export async function askPair(candidate, anchor, n = LOOK_JUDGES, ask) {
  ask ||= (await import('../tools/review/claude_headless.mjs')).claudeJson;
  const jobs = [];
  for (const first of [true, false]) for (let i = 0; i < n; i++) jobs.push((async () => {
    const [a, b] = first ? [candidate, anchor] : [anchor, candidate], t = Date.now();
    const r = await ask([{ type: 'text', text: 'Image 1:' }, img(a), { type: 'text', text: 'Image 2:' }, img(b), { type: 'text', text: LOOK_TEXT }], LOOK_SYSTEM).then(x => x || { error: 'no reply' }, e => ({ error: String(e.message).slice(0, 200) }));
    return { judge: `sonnet:${randomUUID()}`, candidateFirst: first, vote: lookRead(r, first), why: r.why ?? r.error, cost_usd: r.cost_usd, tokens: r.tokens, s: (Date.now() - t) / 1000 };
  })());
  return Promise.all(jobs);
}
