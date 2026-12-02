#!/usr/bin/env node
// framecheck: fails a render on a black block or a one/two-frame pop (02/12: a NaN in the smoke puff shader on the Mac Pro's
// GPU made black blocks at f1423 and f1789 that no gate saw). Every frame is scaled to 90x160 grey and cut in a GX x GY grid of
// tiles; every frame is judged, the first and the last included.
//   black: a tile that drops to under BLACK x its level in the frame before (and by DROP luma or more), stays there for at
//     most RUN frames, then comes back over its level / BLACK again; a run of black frames is one fault per frame. The first
//     frame counts as dropped when the frame after it is that much brighter; the last as come back when it dropped. A cut to a
//     dark shot that stays dark (more than RUN frames) is not black; a fade is never a drop.
//   pop: TILES or more tiles going dark (under DARK luma: the GPU's NaN blocks are black; a prop falling fast through the
//     frame is not) where frame i differs from i-1 and from i+k (k = 1, 2) by more than POP_K x (the i-1 -> i+k
//     difference) + POP_ADD, so a cut or a whip (which does not come back) is never a pop.
// Inside a transition (the frames either side of the fault differ by over CUT luma on average: a cut, a whip) a fast dark
// thing crossing a few tiles is motion: there only a black over BIG tiles (24 of 64, ~3/8 of the frame) counts, and no pop. Out of
// one, a black needs BLACK_TILES tiles (a fast dark prop crossing one to three tiles is not one; a smaller block shows as a pop).
// Blind spots (.claude/CLAUDE.md row): a block under ~5 % (a ~2 % square), a ~5 % block only as a pop, a stripe under 10 %,
// a block under BIG tiles inside a cut or whip, a block over a scene darker than ~DROP luma.
// A gate on the contract (lib/gate.mjs), at ◇5 (GATES.json) on the film's final render (renders/, as postcheck):
//   node styles/stick-man/tools/gates/framecheck.mjs films/<slug>    -> review/framecheck.md; exit 0 PASS / NOTHING, 1 FAIL, 2 UNMEASURED
//   node styles/stick-man/tools/gates/framecheck.mjs <file.mp4>      the same check on one file
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { finalRender } from '#tools/render/renders.mjs';
import { defineGate, cli } from './lib/gate.mjs';

export const W = 90, H = 160, GX = 8, GY = 8, BLACK = 0.4, DROP = 15, RUN = 4, POP_K = 3, POP_ADD = 8, TILES = 2, DARK = 40, BLACK_TILES = 4, BIG = 24, CUT = 30;
const TW = W / GX, TH = H / GY, NT = GX * GY;   // tiles of 11 x 20 px
// per tile: the mean luma (m) and the frame's pixels kept for the difference
function tiles(a) {
  const m = new Float64Array(NT);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[Math.floor(y / TH) * GX + Math.floor(x / TW)] += a[y * W + x];
  const n = (W * H) / NT; for (let t = 0; t < m.length; t++) m[t] /= n; return m;
}
function tileDiff(a, b) {
  const d = new Float64Array(NT);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[Math.floor(y / TH) * GX + Math.floor(x / TW)] += Math.abs(a[y * W + x] - b[y * W + x]);
  const n = (W * H) / NT; for (let t = 0; t < d.length; t++) d[t] /= n; return d;
}

// frames: [Uint8Array W*H grey]; returns [{ f, kind, value, tiles }]
export function frameFaults(frames) {
  const N = frames.length, M = frames.map(tiles), out = [], black = Array.from({ length: N }, () => new Set());
  const low = (v, ref) => v < BLACK * ref && ref - v >= DROP;
  for (let t = 0; t < NT; t++) {
    for (let s = 0; s < N; s++) {
      // a run starts at s: dropped from s-1 (or, at the first frame, the frame after the run is brighter)
      const ref = s > 0 ? M[s - 1][t] : null;
      let e = s; const level = ref ?? Math.max(...M.slice(s + 1, s + RUN + 2).map(m => m[t]), 0);
      if (!low(M[s][t], level)) continue;
      while (e + 1 < N && e - s + 1 < RUN && low(M[e + 1][t], level)) e++;
      const back = e + 1 >= N ? s > 0 : M[e + 1][t] * BLACK > M[e][t] && M[e + 1][t] - M[e][t] >= DROP && !low(M[e + 1][t], level);
      if (back) for (let f = s; f <= e; f++) black[f].add(t);
      s = e;
    }
  }
  const whole = (a, b) => { let d = 0; for (let p = 0; p < a.length; p++) d += Math.abs(a[p] - b[p]); return d / a.length; };
  const moving = (f, k = 1) => { let a = f - 1, b = f + k; while (a >= 0 && black[a].size) a--; while (b < N && black[b].size) b++; return a >= 0 && b < N && whole(frames[a], frames[b]) > CUT; };
  for (let f = 0; f < N; f++) if (black[f].size >= BIG || (black[f].size >= BLACK_TILES && !moving(f))) out.push({ f, kind: 'black', tiles: black[f].size, value: +Math.min(...[...black[f]].map(t => M[f][t])).toFixed(1) });
  for (let i = 1; i < N - 1; i++) for (const k of [1, 2]) {
    if (i + k >= N) continue;
    const base = tileDiff(frames[i - 1], frames[i + k]), a = tileDiff(frames[i - 1], frames[i]), b = tileDiff(frames[i], frames[i + k]);
    let n = 0, dark = 0, worst = 0; for (let t = 0; t < NT; t++) { const lim = POP_K * base[t] + POP_ADD; if (a[t] > lim && b[t] > lim) { n++; worst = Math.max(worst, a[t]); if (M[i][t] < DARK && M[i][t] + DROP <= Math.min(M[i - 1][t], M[i + k][t])) dark++; } }
    if (dark >= TILES && !moving(i, k)) out.push({ f: i, kind: `pop${k}`, tiles: n, value: +worst.toFixed(1) });
  }
  return out.sort((p, q) => p.f - q.f);
}

export function readFrames(mp4) {
  const r = run('ffmpeg', ['-v', 'error', '-nostdin', '-i', mp4, '-vf', `scale=${W}:${H}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { capture: true, encoding: 'buffer', maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg failed on ${mp4}: ${r.stderr}`);
  const b = r.stdout, n = Math.floor(b.length / (W * H));
  return Array.from({ length: n }, (_, i) => b.subarray(i * W * H, (i + 1) * W * H));
}


// FAULTS: black blocks and pops allowed in a final render
export const FAULTS = 0;
function load(A, src) {
  if (!src) return { error: gate.usage };
  const file = src.endsWith('.mp4') ? src : (f => f && path.join(src, 'renders', f))(finalRender(path.join(src, 'renders')));
  if (!file) return { rows: [] };
  const fr = readFrames(file), list = frameFaults(fr);
  return { rows: [{ f: 0, film: path.basename(src.endsWith('.mp4') ? path.dirname(src) : src), file: path.basename(file), check: [{ frames: fr.length, faults: list.length, list }] }] };
}
function judge(rows, L) {
  const faults = []; let checked = 0, unmeasured = 0;
  for (const r of rows) for (const c of Array.isArray(r.check) ? r.check : [null]) {
    if (!c) { unmeasured++; continue; }
    if (!Number.isInteger(c.faults) || c.faults < 0 || !(c.frames >= 3)) { unmeasured++; continue; }
    checked++; if (c.faults > L.FAULTS) faults.push({ kind: 'frames', file: r.file, n: c.faults, list: (c.list || []).slice(0, 20) });
  }
  return { faults, checked, unmeasured };
}
const row = o => [{ f: 0, film: 'toy', file: 'toy_v1.mp4', check: [{ frames: 300, faults: 0, list: [], ...o }] }];
export const gate = defineGate({
  id: 'framecheck',
  usage: 'usage: framecheck.mjs films/<slug> | <file.mp4>',
  limits: { FAULTS: { value: FAULTS, resolution: 1, worse: 'higher' } },
  measures: { faults: { in: 'check', value: 'faults', limit: 'FAULTS', required: true, min: 0, code: ['tools/gates/framecheck.mjs'] } },
  load, judge,
  after: (v, src) => {
    if (!src || src.endsWith('.mp4')) return;
    fs.mkdirSync(path.join(src, 'review'), { recursive: true });
    fs.writeFileSync(path.join(src, 'review/framecheck.md'), [`# Frame check · ${path.basename(src)}`, '', `**${v.state}**`, '',
      ...v.faults.flatMap(f => [`${f.file}: ${f.n} fault(s)`, ...f.list.map(b => `- f${b.f} ${b.kind}: ${b.tiles} tile(s), ${b.value}`)])].join('\n') + '\n');
  },
  summary: v => `framecheck: ${v.state} · ${v.faults.reduce((n, f) => n + f.n, 0)} black or pop frame(s)`,
  controls: [
    { name: 'a clean render', rows: row(), must: 'PASS' },
    { name: 'one black block', rows: row({ faults: 1, list: [{ f: 1423, kind: 'black', tiles: 56, value: 19 }] }), must: 'FAIL' },
    { name: 'a render too short to judge', rows: row({ frames: 2 }), must: 'UNMEASURED' },
  ],
});
export default gate;

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));
