// Words-have-pictures gate (dream studio P0, 30/11: "every window goes black" over lit windows, "one window turns on" with
// no window seen; a blind review's two posting blockers). Every promise a line makes (storyboard.json lines[].must_show,
// written by tools/run/oneline.mjs) is measured on what the viewer gets, the rendered mp4 and the dbg rows' camera:
//   figure  the lead's box covers >= FIG_MIN of the frame height in every view of the line (the median over the view's
//           frames, its lowest view); a view is a glide and the hold it lands on (a cut is a one-frame glide), VIEW_F frames or more
//   dark    lit pixels (lib/pictures.mjs: bright and warm; figures and captions left out) fall by >= DARK_FALL % of the frame
//           from just before the word to after it (P1 draft 2: an absolute limit read a moonlit cream wall as a lit window;
//           what the words promise is the change, and P0's windows never changed)
//   light   bright pixels rise by >= LIGHT_MIN % of the frame from just before the word to the brightest frame after it
//           (a light promised again once it is on: the bright share over the line >= LIGHT_MIN, it still reads as on)
//   dark and light with `src: [[x, y, z], ...]` (and `srcR`, m, default 0.6): only lit pixels inside the sources' projected
//           discs count, still as % of the whole frame (round 1: a bright cream wall read lights going out as a rise)
//   prop    the prop (its spot and height in the promise) covers >= PROP_MIN of the frame height in some frame of the line;
//           a promised prop with no spot (never placed) covers 0
// A promise whose measure could not be taken (no rows, no frames) is unmeasured, never a pass.
//   node styles/stick-man/tools/gates/pictures.mjs films/<slug> [--mp4 renders/x.mp4] [--rows review/shot-rows.jsonl]
//        [--promises <json>] [--json 1]     -> review/pictures.md; exit 1 on a missing picture, 2 unmeasured
// --promises: a list [{ line, kind, word?, f?, name?, at?, h?, frames: [a, b] }] in place of the storyboard's (a film made
// before this gate, such as the P0 draft: test/fixtures/pictures/p0-promises.json).
// On the gate contract (lib/gate.mjs): one row per promise, the measure in the field of its kind.
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { defineGate, cli } from './lib/gate.mjs';
import { figureBox, boxShare, litShare, srcDiscs, propSize, textBoxes } from './lib/pictures.mjs';

const CODE = ['tools/gates/pictures.mjs', 'tools/gates/lib/pictures.mjs'];
const W = 135, H = 240, LEAD = 'you', SAMPLES = 6;
export const VIEW_F = 15;
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
const spread = (a, b, n) => { if (b <= a) return [a]; const k = Math.min(n, b - a + 1); return [...new Set(Array.from({ length: k }, (_, i) => Math.round(a + (b - a) * i / Math.max(1, k - 1))))]; };

/** frames of an mp4 as rgb24 W x H buffers, { f: Buffer } (frame index n of the mp4 = film frame f) */
function grab(mp4, frames) {
  const fs_ = [...new Set(frames)].sort((a, b) => a - b), out = {};
  for (let i = 0; i < fs_.length; i += 40) {
    const part = fs_.slice(i, i + 40), sel = part.map(f => `eq(n\\,${f})`).join('+');
    const r = run('ffmpeg', ['-v', 'error', '-i', mp4, '-vf', `select=${sel},scale=${W}:${H}`, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { capture: true, encoding: 'buffer', timeout: 120000 });
    const buf = r.stdout || Buffer.alloc(0), n = Math.floor(buf.length / (W * H * 3));
    part.slice(0, n).forEach((f, k) => { out[f] = buf.subarray(k * W * H * 3, (k + 1) * W * H * 3); });
  }
  return out;
}

/** frames a..b-1 split into camera views, a new one where the aim starts to move after holding still: [[f0, f1], ...] */
export function views(rowAt, a, b) {
  const out = [];
  let prev = null, moving = false;
  for (let f = a; f < b; f++) {
    const c = rowAt[f]?.camera; if (!c) continue;
    const turn = !!prev && Math.hypot(...c.target.map((v, i) => v - prev.target[i])) > 1e-3;
    if (!prev || (turn && !moving)) out.push([f, f]); else out.at(-1)[1] = f;
    moving = turn; prev = c;
  }
  return out;
}

export const KNOCK_VIEW = 0.8;
const insideKnock = (p, f0, f1) => (p.skip || []).some(([x, y]) => Math.max(0, Math.min(f1, y) - Math.max(f0, x) + 1) >= KNOCK_VIEW * (f1 - f0 + 1));
/** the measure of one promise from the rows (by frame) and the frames: a number, or null when nothing could be read */
export function measure(p, rowAt, pix) {
  const [a, b] = p.frames, masks = f => [...Object.keys(rowAt[f]?.actors || {}).map(k => figureBox(rowAt[f], k)), ...textBoxes(rowAt[f] || {})];
  const lit = f => {
    if (!rowAt[f] || !pix[f]) return null;
    if (!p.src) return litShare(pix[f], W, H, masks(f));
    const d = srcDiscs(rowAt[f], p.src, p.srcR ?? 0.6, W, H);
    return d ? litShare(pix[f], W, H, masks(f), d) : null;
  };
  const ok = xs => xs.filter(x => x != null);
  if (p.kind === 'figure') { const all = views(rowAt, a, b).filter(([f0, f1]) => f1 - f0 + 1 >= VIEW_F), out = all.filter(([f0, f1]) => !insideKnock(p, f0, f1)); const v = (out.length ? out : all).map(([f0, f1]) => median(ok(Array.from({ length: f1 - f0 + 1 }, (_, i) => rowAt[f0 + i] ? boxShare(figureBox(rowAt[f0 + i], p.who || LEAD)) : null))));
    return v.length ? Math.min(...v) : null; }
  if (p.kind === 'prop') { const v = ok(spread(a, b - 1, SAMPLES).map(f => rowAt[f] ? (p.at ? propSize(rowAt[f], p.at, p.h || 0.9) : 0) : null)); return v.length ? Math.max(...v) : null; }
  const w = p.f ?? a;
  if (p.kind === 'dark') { const before = lit(Math.max(a, w - 3)), v = ok(spread(Math.min(w + 8, b - 1), b - 1, SAMPLES).map(lit)); return before != null && v.length ? +(before - median(v)).toFixed(3) : null; }
  if (p.kind === 'light' && p.held) { const v = ok(spread(a, b - 1, SAMPLES).map(lit)); return v.length ? median(v) : null; }
  if (p.kind === 'light') {
    const before = lit(Math.max(a, w - 3)), after = ok(spread(Math.min(w + 8, b - 1), b - 1, SAMPLES).map(lit));
    return before != null && after.length ? +(Math.max(...after) - before).toFixed(3) : null;
  }
  return null;
}
export const FRAMES_OF = p => {   // the frames a promise reads
  const [a, b] = p.frames, w = p.f ?? a;
  if (p.kind === 'figure' || p.kind === 'prop' || p.held) return spread(a, b - 1, SAMPLES);
  return [Math.max(a, w - 3), ...spread(Math.min(w + 8, b - 1), b - 1, SAMPLES)];
};
const FIELD = { figure: ['figures', 'size'], dark: ['dark', 'fall'], light: ['lights', 'rise'], lit: ['lit', 'on'], prop: ['props', 'size'] };

async function load(A, film) {
  if (!film) return { error: GATE.usage };
  const rel = p => path.resolve(film, p);
  let promises = A.promises ? JSON.parse(fs.readFileSync(path.resolve(A.promises), 'utf8')) : null;
  if (!promises) {
    const sb = rel('storyboard.json'); if (!fs.existsSync(sb)) return { error: `no ${sb}` };
    promises = JSON.parse(fs.readFileSync(sb, 'utf8')).lines.flatMap(l => l.must_show || []);
  }
  const rowsFile = A.rows ? path.resolve(A.rows) : rel('review/shot-rows.jsonl');
  const mp4 = A.mp4 ? path.resolve(A.mp4) : (fs.existsSync(rel('renders')) ? fs.readdirSync(rel('renders')).filter(x => x.endsWith('.mp4')).map(x => rel(`renders/${x}`)).sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs)[0] : null);
  const rowAt = {};
  if (fs.existsSync(rowsFile)) for (const l of fs.readFileSync(rowsFile, 'utf8').split('\n')) if (l) { const r = JSON.parse(l); rowAt[r.f] = r; }
  const pix = mp4 && fs.existsSync(mp4) ? grab(mp4, promises.filter(p => p.kind === 'dark' || p.kind === 'light').flatMap(FRAMES_OF)) : {};
  const rows = promises.map(p => { const [k, v] = FIELD[p.held ? 'lit' : p.kind] || ['unknown', 'value'];
    return { f: p.frames[0], [k]: [{ line: p.line, kind: p.kind, ...(p.word ? { word: p.word } : {}), ...(p.name ? { name: p.name } : {}), [v]: measure(p, rowAt, pix) }] }; });
  return { rows, ctx: { mp4: mp4 && path.relative(film, mp4), rows: path.relative(film, rowsFile) } };
}

const num = (x, min) => typeof x === 'number' && Number.isFinite(x) && (min == null || x >= min);
function judge(rows, L) {
  const faults = []; let checked = 0, unmeasured = 0;
  const each = (k, v, min, bad, want) => { for (const r of rows) for (const e of Array.isArray(r[k]) ? r[k] : []) {
    if (!num(e[v], min)) { unmeasured++; continue; }
    checked++; if (bad(e[v])) faults.push({ f: r.f, line: e.line, kind: e.kind || k, what: e.name || e.word || '', value: e[v], want });
  } };
  each('figures', 'size', 0, v => v < L.FIG_MIN, `>= ${L.FIG_MIN} of the frame height`);
  each('dark', 'fall', null, v => v < L.DARK_FALL, `a fall >= ${L.DARK_FALL} % lit`);
  each('lights', 'rise', null, v => v < L.LIGHT_MIN, `>= +${L.LIGHT_MIN} % bright`);
  each('lit', 'on', 0, v => v < L.LIGHT_MIN, `>= ${L.LIGHT_MIN} % bright (still on)`);
  each('props', 'size', 0, v => v < L.PROP_MIN, `>= ${L.PROP_MIN} of the frame height`);
  return { faults, checked, unmeasured };
}

const good = [{ f: 0, figures: [{ line: 'L01', size: 0.3 }] }, { f: 400, dark: [{ line: 'L05', word: 'black', fall: 2.1 }] },
  { f: 800, lights: [{ line: 'L09', word: 'turns', rise: 1.2 }] }, { f: 900, lit: [{ line: 'L10', kind: 'light', on: 1.1 }] }, { f: 600, props: [{ line: 'L07', name: 'chair', size: 0.2 }] }];
export const GATE = defineGate({
  id: 'pictures',
  usage: 'node styles/stick-man/tools/gates/pictures.mjs films/<slug> [--mp4 <mp4>] [--rows <rows.jsonl>] [--promises <json>] [--json 1]',
  limits: {
    FIG_MIN: { value: 0.06, resolution: 0.001, worse: 'lower' },
    DARK_FALL: { value: 0.5, resolution: 0.01, worse: 'lower' },
    LIGHT_MIN: { value: 0.5, resolution: 0.01, worse: 'lower' },
    PROP_MIN: { value: 0.05, resolution: 0.001, worse: 'lower' },
  },
  measures: {
    figures: { value: 'size', limit: 'FIG_MIN', code: CODE, min: 0 },
    dark: { value: 'fall', limit: 'DARK_FALL', code: CODE },
    lights: { value: 'rise', limit: 'LIGHT_MIN', code: CODE },
    lit: { value: 'on', limit: 'LIGHT_MIN', code: CODE, min: 0 },
    props: { value: 'size', limit: 'PROP_MIN', code: CODE, min: 0 },
  },
  load, judge,
  summary: v => `words-have-pictures ${v.state}: ${v.checked} promises measured, ${v.faults.length} missing, ${v.unmeasured} unmeasured`,
  report: v => v.faults.map(x => `MISSING ${x.line} ${x.kind}${x.what ? ` "${x.what}"` : ''}: ${x.value} (wants ${x.want})`),
  after(v, film) {
    if (!film || !fs.existsSync(path.join(film, 'review'))) return;
    fs.writeFileSync(path.join(film, 'review', 'pictures.md'), ['# words have pictures (tools/gates/pictures.mjs)', '',
      ...GATE.report(v).map(l => `- ${l}`), '', GATE.summary(v), ''].join('\n'));
  },
  controls: [
    { name: 'every promise on screen', rows: good, must: 'PASS' },
    { name: 'P0: windows lit after "every window goes black"', rows: [good[0], { f: 400, dark: [{ line: 'L05', word: 'black', fall: -0.1 }] }], must: 'FAIL' },
    { name: 'P0: "one window turns on" with no window seen', rows: [{ f: 800, lights: [{ line: 'L09', word: 'turns', rise: 0.02 }] }], must: 'FAIL' },
    { name: 'a chair named, never placed', rows: [{ f: 600, props: [{ line: 'L07', name: 'chair', size: 0 }] }], must: 'FAIL' },
    { name: 'the window gone dark again on "that light"', rows: [{ f: 900, lit: [{ line: 'L10', kind: 'light', on: 0.1 }] }], must: 'FAIL' },
    { name: 'the lead off screen', rows: [{ f: 0, figures: [{ line: 'L01', size: 0 }] }], must: 'FAIL' },
  ],
});

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) process.exit(await cli(GATE, process.argv.slice(2)));
export default GATE;
