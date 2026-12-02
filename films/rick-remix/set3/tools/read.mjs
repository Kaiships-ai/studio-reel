// Set3 character readability per shot, on the kit's own readgate measure (tools/gates/readgate.mjs frameStat: the head box's
// inner mean grey over a ring one box wide round it, at 360x640) and a body silhouette contrast (the dress below the head
// against the ring beside it, |dress - ring| / ring). The head box is the biggest in-frame head of the dbg rows (the emperor
// in SH110 is not the act's lead, so readgate's own lead pick would skip him).
//   node films/rick-remix/set3/tools/read.mjs <mp4> <dbg.jsonl> [--w 720 --h 1280]  -> JSON per shot on stdout
import fs from 'node:fs';
import { pixelPass, PW, PH } from '../../../../styles/stick-man/tools/gates/readgate.mjs';
import { median } from '../../../../styles/stick-man/tools/gates/stats.mjs';

const [mp4, dbg] = process.argv.slice(2), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const W = arg('--w', 720), H = arg('--h', 1280), sx = PW / W, sy = PH / H;
const SHOTS = { SH020: [25, 67], SH110: [722, 806], SH180: [1309, 1381] };
const rows = fs.readFileSync(dbg, 'utf8').trim().split('\n').map(l => JSON.parse(l));
const boxes = new Map();
for (const r of rows) {
  const a = Object.values(r.actors || {}).filter(x => x.inFrame && x.head).sort((p, q) => (q.head[3] - q.head[1]) - (p.head[3] - p.head[1]))[0];
  if (!a) continue; const [x0, y0, x1, y1] = a.head;
  const cx = Math.max(0, Math.min(x1, W) - Math.max(x0, 0)), cy = Math.max(0, Math.min(y1, H) - Math.max(y0, 0));
  if (cx * cy < 0.5 * (x1 - x0) * (y1 - y0)) continue;
  boxes.set(r.f, [x0 * sx, y0 * sy, x1 * sx, y1 * sy]);
}
// the body: a column under the head as wide as half the head, 1.5 heads tall; its ring: the same column either side
const stats = await pixelPass(mp4, boxes);
const Ys = []; // second pass for the body needs the pixels: read them again, keep only the frames with a box
const { start } = await import('../../../../kit/env.mjs');
await new Promise((ok, no) => {
  const ff = start('ffmpeg', ['-v', 'error', '-i', mp4, '-an', '-vf', `scale=${PW}:${PH}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const N = PW * PH; let buf = Buffer.alloc(0), i = 0;
  ff.stdout.on('data', d => { buf = buf.length ? Buffer.concat([buf, d]) : d; while (buf.length >= N) { const b = boxes.get(i); if (b) Ys[i] = body(buf.subarray(0, N), b); buf = buf.subarray(N); i++; } });
  ff.on('close', c => c ? no(new Error('ffmpeg')) : ok());
});
function body(Y, [x0, y0, x1, y1]) {
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, mean = (a0, b0, a1, b1) => { let s = 0, n = 0; for (let y = Math.max(0, Math.floor(b0)); y < Math.min(PH, b1); y++) for (let x = Math.max(0, Math.floor(a0)); x < Math.min(PW, a1); x++) { s += Y[y * PW + x]; n++; } return n ? s / n : null; };
  const dress = mean(cx - 0.25 * w, y1 + 0.3 * h, cx + 0.25 * w, y1 + 1.5 * h), ring = [mean(cx - 1.1 * w, y1 + 0.3 * h, cx - 0.6 * w, y1 + 1.5 * h), mean(cx + 0.6 * w, y1 + 0.3 * h, cx + 1.1 * w, y1 + 1.5 * h)].filter(v => v != null);
  if (dress == null || !ring.length) return null; const r = ring.reduce((a, b) => a + b) / ring.length; return Math.abs(dress - r) / Math.max(r, 1);
}
const out = {};
for (const [s, [f0, f1]] of Object.entries(SHOTS)) {
  const L = stats.slice(f0, f1).filter(x => x.lead), sil = Ys.slice(f0, f1).filter(v => v != null);
  out[s] = { frames: f1 - f0, withHead: L.length, heroOverRing: L.length ? +median(L.map(x => x.lead.hero / x.lead.ring)).toFixed(3) : null,
    headContrast: L.length ? +median(L.map(x => Math.abs(x.lead.hero - x.lead.ring) / x.lead.ring)).toFixed(3) : null,
    bodySilhouette: sil.length ? +median(sil).toFixed(3) : null, headPx640: L.length ? +median(L.map(x => x.lead.px)).toFixed(1) : null,
    glareMax: +Math.max(...stats.slice(f0, f1).map(x => x.glare)).toFixed(4) };
}
console.log(JSON.stringify(out, null, 1));
