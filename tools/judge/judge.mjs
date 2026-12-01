// One draft against rick: a 5-axis card (rick's first 900 frames = 100 on every axis) and a pairwise win rate.
//   node tools/judge/judge.mjs <draft.mp4> [--from <s>] [--pairs 3] [--design kai-sonnet] [--name <label>] [--json <cards.json>]
//   node tools/judge/judge.mjs --write-ref [--ref <rick.mp4>]   (re-reads rick 0-30 s into rick-ref.json: measures + window reads)
// Windows: rick 0-30 s as six 5 s windows; the draft from --from (default 0) as up to six 5 s windows.
// Each axis is made of parts named as on the board's glossary (Từ điển nghề); a part is 100 when it equals rick's
// (100 x min(x/rick, rick/x); parts marked + are higher-is-better up to 120, parts marked - lower-is-better up to 120).
//   measured ($0, measure.mjs, the mp4 alone)  ·  read (windowRead: one Sonnet read per draft window, counts + place breaks)
//   rubric (rubric-sonnet on --pairs draft|rick window pairs at the same beat, both orders: draft score / rick score)
// An axis's score is the mean of its measured mean and its AI mean (read + rubric). The win rate is --design's mean
// P(draft better) over the same pairs, both orders (0.5 = tie; kai-sonnet by default, chosen on Kai's blind picks, kai-fit.mjs).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { measureWindow, MEASURES } from './measure.mjs';
import { DESIGNS, AXES, windowRead } from './designs.mjs';
import { pool } from './ai.mjs';
import { run } from '../../kit/env.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REF_FILE = path.join(HERE, 'rick-ref.json');
const RICK = path.join(process.env.HOME, '.claude/orchestrate/dream-studio/p1q/refs/ref-VS1Z_Q-Klt8.mp4');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const W = 5, t0 = Date.now();
const avg = (rows, keys) => Object.fromEntries(keys.map((k) => [k, rows.reduce((s, r) => s + (+r[k] || 0), 0) / (rows.length || 1)]));
const READS = ['objects', 'people', 'roles', 'layers', 'insert', 'wide', 'whole'];
const readRow = (r) => ({ objects: +r.objects || 0, people: +r.people || 0, roles: +r.roles || 0, layers: +r.layers || 0, insert: r.insert ? 1 : 0, wide: r.wide ? 1 : 0, whole: r.break ? 0 : 1 });

if (args.includes('--write-ref')) {
  const ref = opt('ref', RICK), wins = Array.from({ length: 6 }, (_, i) => ({ file: ref, start: i * W }));
  const reads = await pool(wins.map((w) => () => windowRead(w)), 4);
  if (reads.some((r) => r.error)) { console.error('a rick read failed', reads.filter((r) => r.error)); process.exit(1); }
  const out = { ref: path.basename(ref), windows: wins.map((w) => w.start), made: new Date().toISOString(),
    measures: avg(wins.map((w) => measureWindow(w.file, w.start, W)), MEASURES), reads: avg(reads.map(readRow), READS), raw: reads.map(({ cost_usd, ms, ...r }) => r) };
  fs.writeFileSync(REF_FILE, JSON.stringify(out, null, 1));
  console.log(`wrote ${REF_FILE}`, out.reads); process.exit(0);
}

const draft = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!draft || !fs.existsSync(draft)) { console.error('usage: judge.mjs <draft.mp4> [--from s] [--pairs 3] [--design kai-sonnet] [--name n] [--json f]  |  judge.mjs --write-ref'); process.exit(2); }
const REF = JSON.parse(fs.readFileSync(REF_FILE, 'utf8'));
const ref = opt('ref', RICK), from = +opt('from', 0), nPairs = +opt('pairs', 3), design = opt('design', 'kai-sonnet');

const duration = (f) => +run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { capture: true }).stdout.trim();
const len = Math.min(6, Math.floor((duration(draft) - from) / W));
if (len < 1) { console.error(`draft shorter than one ${W} s window after --from ${from}`); process.exit(2); }
const rickW = REF.windows.map((s) => ({ file: ref, start: s }));
const draftW = Array.from({ length: len }, (_, i) => ({ file: draft, start: from + i * W }));
const mD = avg(draftW.map((w) => measureWindow(w.file, w.start, W)), MEASURES), mR = REF.measures;

// AI: one read per draft window, and --pairs draft|rick pairs in both orders (rubric for the axes, --design for the win rate)
const idx = [...new Set(Array.from({ length: Math.min(nPairs, len) }, (_, i) => Math.round((i * (len - 1)) / Math.max(1, Math.min(nPairs, len) - 1))))];
const jobs = draftW.map((w) => async () => ({ kind: 'read', start: w.start, r: await windowRead(w) }));
for (const i of idx) for (const order of ['DR', 'RD']) jobs.push(async () => {
  const [a, b] = order === 'DR' ? [draftW[i], rickW[i]] : [rickW[i], draftW[i]];
  const [w, r] = await Promise.all([DESIGNS[design](a, b), design === 'rubric-sonnet' ? null : DESIGNS['rubric-sonnet'](a, b).catch(() => null)]);
  const s = r || w;
  return { kind: 'pair', window: i, order, pDraft: order === 'DR' ? w.p_a : 1 - w.p_a, draft: order === 'DR' ? s.a : s.b, rick: order === 'DR' ? s.b : s.a, why: w.why, cost_usd: (w.cost_usd || 0) + (r?.cost_usd || 0) };
});
const got = await pool(jobs, 4);
const reads = got.filter((g) => g?.kind === 'read' && !g.r.error && typeof g.r.break === 'boolean');
const pairs = got.filter((g) => g?.kind === 'pair' && Number.isFinite(g.pDraft));
const cost = reads.reduce((s, g) => s + (g.r.cost_usd || 0), 0) + pairs.reduce((s, p) => s + (p.cost_usd || 0), 0);
const win = pairs.length ? pairs.reduce((s, p) => s + p.pDraft, 0) / pairs.length : null;
const rD = reads.length ? avg(reads.map((g) => readRow(g.r)), READS) : null, rR = REF.reads;
const rub = (a) => { const d = pairs.map((p) => +p.draft?.[a]).filter(Number.isFinite), r = pairs.map((p) => +p.rick?.[a]).filter(Number.isFinite); return d.length && r.length ? (100 * d.reduce((x, y) => x + y, 0)) / Math.max(0.5, r.reduce((x, y) => x + y, 0)) : null; };

const EPS = { luma: 1, contrast: 1, colour: 1, hues: 0.1, detail: 0.1, bare: 0.02, focus: 0.05, cuts: 0.5, drift: 0.05, motion: 0.2, objects: 0.5, people: 0.2, roles: 0.2, layers: 0.2, insert: 0.1, wide: 0.1, whole: 0.05 };
const score = (x, r, k, way) => { const a = x + EPS[k], b = r + EPS[k]; return way === '+' ? Math.min(120, (100 * a) / b) : way === '-' ? Math.min(120, (100 * b) / a) : 100 * Math.min(a / b, b / a); };
const M = (name, k, way) => ({ name, src: 'measured', key: k, v: score(mD[k], mR[k], k, way) });
const R = (name, k, way) => (rD ? { name, src: 'read', key: k, v: score(rD[k], rR[k], k, way) } : null);
const B = (name, a) => { const v = rub(a); return v === null ? null : { name, src: 'rubric', key: a, v }; };
const PARTS = {
  story: [R('Insert shot (hero prop close)', 'insert', '+'), R('Establishing shot', 'wide', '+'), B('Beat reads at a glance', 'story')],
  place: [M('Set dressing: detail', 'detail', '+'), M('Void check: bare share', 'bare', '-'), M('DOF / depth: focus spread', 'focus'),
    R('Set dressing: objects in view', 'objects', '+'), R('Void check: windows with no place break', 'whole', '+'), R('Depth layering: layers', 'layers', '+'), B('Closed set + Backdrop', 'place')],
  characters: [R('Casting / Wardrobe: roles that read', 'roles', '+'), R('Blocking: people in frame', 'people'), B('Characters read', 'characters')],
  camera: [M('Shot rhythm: cuts per 10 s', 'cuts'), M('Camera drift', 'drift', '+'), M('Motion', 'motion'), B('Camera flies, no chop', 'camera')],
  look: [M('Exposure: luma', 'luma'), M('Contrast', 'contrast'), M('Color script: colourfulness', 'colour'), M('Color script: hue spread', 'hues'), B('Motivated lighting + palette', 'look')],
};
const mean = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const card = {};
for (const a of AXES) {
  const parts = PARTS[a].filter(Boolean), m = mean(parts.filter((p) => p.src === 'measured').map((p) => p.v)), x = mean(parts.filter((p) => p.src !== 'measured').map((p) => p.v));
  const s = m !== null && x !== null ? (m + x) / 2 : (m ?? x);
  card[a] = { score: s === null ? null : Math.round(s), measured: m === null ? null : Math.round(m), ai: x === null ? null : Math.round(x), parts: parts.map((p) => ({ ...p, v: Math.round(p.v) })) };
}
const res = {
  name: opt('name', path.basename(draft)), draft, from, ref: path.basename(ref), windows: len, design, card,
  winVsRick: win === null ? null : +win.toFixed(3), pairsJudged: pairs.length, readsDone: `${reads.length}/${len}`, costUsd: +cost.toFixed(4), seconds: +((Date.now() - t0) / 1000).toFixed(1),
  placeBreaks: reads.map((g) => ({ start: g.start, break: g.r.break, frames: g.r.frames, what: g.r.what })),
  counts: { draft: rD, rick: rR }, measures: { draft: mD, rick: mR },
  pairs: pairs.map((p) => ({ window: p.window, draftStart: draftW[p.window].start, rickStart: rickW[p.window].start, order: p.order, pDraft: +p.pDraft.toFixed(3), draft: p.draft, rick: p.rick, why: p.why })),
};
const label = { story: 'story', place: 'place', characters: 'characters', camera: 'motion/camera', look: 'look/light' };
console.log(`${res.name}  vs rick (first 900 frames = 100)   ${res.seconds} s  $${res.costUsd}`);
for (const a of AXES) { const c = card[a]; console.log(`  ${label[a].padEnd(14)} ${String(c.score ?? '-').padStart(4)}   (measured ${c.measured ?? '-'}, AI ${c.ai ?? '-'})  ${c.parts.map((p) => `${p.name} ${p.v}`).join(' · ')}`); }
if (win !== null) console.log(`  win vs rick    ${(100 * win).toFixed(0)} %  (${pairs.length} judged orders, 50 % = tie)`);
for (const b of res.placeBreaks.filter((x) => x.break)) console.log(`  place break @${b.start}s: ${b.what}`);
const jf = opt('json');
if (jf) { const all = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf, 'utf8')) : {}; all[res.name] = res; fs.writeFileSync(jf, JSON.stringify(all, null, 1)); }
