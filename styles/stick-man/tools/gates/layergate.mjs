// Layer gate (P1q world r2, Kai 01/12: "a complete place in every frame, like rick"): most frames hold three depth layers, as
// the reference does (an object at the lens, the character, a dense back). Measured on the same id pass as the void gate
// (tools/gates/voidpass.html, every frame posed as rendered): the subject is the main figure (most pixels; else the frame's
// middle) at depth d, and each pixel the lens hits falls in a band:
//   near  closer than 0.65 d and off the floor (a prop, a plant, a door frame between the lens and the subject)
//   mid   0.65-1.5 d (the subject and what stands with it)
//   far   past 1.5 d, built (not the ground plane) and not hidden by fog or air (the room's back wall, the city behind)
// A band counts when it covers NEAR_MIN / MID_MIN / FAR_MIN of the frame; a frame has its layers when all three count. A fault:
// more than MISS_MAX of the frames short of LAYERS_MIN. Limits written before the first measure (01/12 12:40).
// Report only (no limit): the main figure's height on screen, and how many shots the camera drifts in.
//   node styles/stick-man/tools/gates/layergate.mjs films/<slug> [--cached 1] [--size 90x160] [--json 1]
//        -> review/layers.json (every frame), review/layers.md; --cached 1 reads review/void.json (voidgate's measure)
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { defineGate, cli } from './lib/gate.mjs';
import { measureFilm } from './voidgate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const CODE = ['tools/gates/layergate.mjs', 'tools/gates/voidpass.html', 'tools/gates/voidid.js'];
const MIN_SHOT = 6;
export const BANDS = { near: 0.03, mid: 0.05, far: 0.20 };   // NEAR_MIN, MID_MIN, FAR_MIN (share of the frame)

/** a measured frame's layer count (0-3) from its band shares */
export const layerCount = L => !L ? null : ['near', 'mid', 'far'].filter(k => L[k] >= BANDS[k]).length;

/** the shots of a film from the camera's pose per frame (eye: [x, y, z, fx, fy, fz]): a jump over 0.5 m or 20 deg is a cut */
export function shotsOf(frames) {
  const S = []; let cur = null;
  for (const m of frames) {
    const e = m.eye; if (!e) continue;
    const p = cur?.last, jump = p && (Math.hypot(e[0] - p[0], e[1] - p[1], e[2] - p[2]) > 0.5 || (e[3] * p[3] + e[4] * p[4] + e[5] * p[5]) < Math.cos(20 * Math.PI / 180));
    if (!cur || jump) { cur = { f0: m.f, f1: m.f, first: e, last: e, path: 0, turn: 0 }; S.push(cur); continue; }
    cur.path += Math.hypot(e[0] - p[0], e[1] - p[1], e[2] - p[2]); cur.turn += Math.acos(Math.min(1, e[3] * p[3] + e[4] * p[4] + e[5] * p[5])) * 180 / Math.PI;
    cur.f1 = m.f; cur.last = e;
  }
  // a run of jumps (a whip, a fast glide) is one transition: a segment under MIN_SHOT frames joins the shot after it
  for (let i = S.length - 2; i >= 0; i--) if (S[i].f1 - S[i].f0 + 1 < MIN_SHOT) { const n = S[i + 1]; n.f0 = S[i].f0; S.splice(i, 1); }
  // drift: the camera moves over the shot (at least 2 cm or 0.3 deg a second on average), never dead still
  return S.map(s => { const sec = (s.f1 - s.f0 + 1) / 30; return { f0: s.f0, f1: s.f1, path: +s.path.toFixed(3), turn: +s.turn.toFixed(2), drift: s.path / sec >= 0.02 || s.turn / sec >= 0.3 }; });
}

async function load(A, film) {
  if (!film) return { error: GATE.usage };
  const vfile = path.join(film, 'review', 'void.json');
  let M;
  if (A.cached) { if (!fs.existsSync(vfile)) return { error: `no ${vfile} (run voidgate.mjs first)` }; M = JSON.parse(fs.readFileSync(vfile, 'utf8')).frames; }
  else {
    M = await measureFilm(film, { size: A.size, log: s => console.error(s) });
    fs.mkdirSync(path.dirname(vfile), { recursive: true });
    fs.writeFileSync(vfile, JSON.stringify({ film: path.relative(ROOT, film), measured: new Date().toISOString(), size: A.size || '90x160', frames: M }) + '\n');
  }
  const shots = shotsOf(M), figH = M.map(m => m.layers?.figH).filter(x => x != null), mid = figH.filter(h => h >= 0.4 && h <= 0.6).length;
  const info = { shots: shots.length, drifting: shots.filter(s => s.drift).length, figFrames: figH.length, figMid4060: figH.length ? +(mid / figH.length).toFixed(3) : null,
    figHMedian: figH.length ? [...figH].sort((a, b) => a - b)[figH.length >> 1] : null };
  fs.mkdirSync(path.join(film, 'review'), { recursive: true });
  fs.writeFileSync(path.join(film, 'review', 'layers.json'), JSON.stringify({ film: path.relative(ROOT, film), bands: BANDS, info, shots, frames: M.map(m => ({ f: m.f, ...m.layers, n: layerCount(m.layers) })) }) + '\n');
  return { rows: M.map(m => ({ f: m.f, layers: [{ n: layerCount(m.layers) }] })), ctx: info };
}

const num = x => typeof x === 'number' && Number.isFinite(x) && x >= 0;
function judge(rows, L, ctx) {
  let checked = 0, unmeasured = 0; const short = [];
  for (const r of [...rows].sort((a, b) => a.f - b.f)) {
    const es = Array.isArray(r.layers) ? r.layers : [];
    if (!es.length || !es.every(e => num(e.n))) { unmeasured++; continue; }
    checked++; if (es.some(e => e.n < L.LAYERS_MIN)) short.push(r.f);
  }
  const share = checked ? short.length / checked : 0, faults = [];
  if (checked && share > L.MISS_MAX) faults.push({ kind: 'layers', frames: short.length, of: checked, share: +share.toFixed(3), want: `<= ${L.MISS_MAX} of the frames under ${L.LAYERS_MIN} layers`, first: short.slice(0, 8) });
  return { faults, checked, unmeasured, info: { ...(ctx || {}), short: short.length, share3: checked ? +(1 - share).toFixed(3) : null } };
}

const row = (f, n) => ({ f, layers: [{ n }] });
export const GATE = defineGate({
  id: 'layergate',
  usage: 'node styles/stick-man/tools/gates/layergate.mjs films/<slug> [--cached 1] [--size 90x160] [--json 1]',
  limits: {
    LAYERS_MIN: { value: 3, resolution: 1, worse: 'lower' },
    MISS_MAX: { value: 0.10, resolution: 0.01, worse: 'higher' },
  },
  measures: { layers: { value: 'n', limit: 'LAYERS_MIN', code: CODE, min: 0, required: true } },
  load, judge,
  summary: v => `layers ${v.state}: ${v.info?.share3 != null ? `${(100 * v.info.share3).toFixed(1)} % of ${v.checked} frames with 3 layers` : `${v.checked} frames`}, ${v.unmeasured} unmeasured` +
    (v.info?.shots ? ` · drift in ${v.info.drifting}/${v.info.shots} shots · main figure 40-60 % tall in ${(100 * (v.info.figMid4060 ?? 0)).toFixed(0)} % of its frames (median ${v.info.figHMedian})` : ''),
  report: v => v.faults.map(x => `LAYERS ${x.frames} of ${x.of} frames (${(100 * x.share).toFixed(1)} %) under 3 layers (wants ${x.want}); first f${x.first.join(', f')}`),
  after(v, film) {
    if (!film || !fs.existsSync(path.join(film, 'review'))) return;
    fs.writeFileSync(path.join(film, 'review', 'layers.md'), ['# layers (tools/gates/layergate.mjs)', '', ...GATE.report(v).map(l => `- ${l}`), '', GATE.summary(v), ''].join('\n'));
  },
  controls: [
    { name: 'rick-like: a prop at the lens, the character, a dense back wall in every frame', rows: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(f => row(f, 3)), must: 'PASS' },
    { name: 'one frame in ten without its near layer (an insert)', rows: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(f => row(f, f === 4 ? 2 : 3)), must: 'PASS' },
    { name: 'A1 0:10: the floating room (the figure on a void, no near, no back)', rows: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(f => row(f, f < 7 ? 3 : 1)), must: 'FAIL' },
    { name: 'an open plaza: the character and far buildings, nothing near', rows: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(f => row(f, 2)), must: 'FAIL' },
  ],
});

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) process.exit(await cli(GATE, process.argv.slice(2)));
export default GATE;
