#!/usr/bin/env node
// framecheck: fails a render on a black frame or a one/two-frame pop (02/12: a NaN in the smoke puff shader on the Mac Pro's
// GPU made black blocks at f1423 and f1789 that no gate saw). Every frame is scaled to 90x160 grey; a frame is black when its
// mean luma is under 0.4 x both neighbours; a pop when frame i differs from i-1 and from i+k (k = 1, 2) by more than
// 3 x (the i-1 -> i+k difference) + 8, so a cut or a whip (which does not come back) is never a pop.
//   node styles/stick-man/tools/gates/framecheck.mjs <film.mp4>     exit 0 clean, 1 faults, 2 nothing read
import { run } from '../../../../kit/env.mjs';

export const W = 90, H = 160, BLACK = 0.4, POP_K = 3, POP_ADD = 8;
const mean = a => { let s = 0; for (const v of a) s += v; return s / a.length; };
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };

// frames: [Uint8Array W*H grey]; returns [{ f, kind, value, base? }]
export function frameFaults(frames) {
  const L = frames.map(mean), out = [];
  for (let i = 1; i < frames.length - 2; i++) {
    if (L[i] < BLACK * Math.min(L[i - 1], L[i + 1])) out.push({ f: i, kind: 'black', value: +L[i].toFixed(1) });
    for (const k of [1, 2]) {
      const base = diff(frames[i - 1], frames[i + k]), lim = POP_K * base + POP_ADD;
      if (diff(frames[i - 1], frames[i]) > lim && diff(frames[i], frames[i + k]) > lim) out.push({ f: i, kind: `pop${k}`, value: +diff(frames[i - 1], frames[i]).toFixed(1), base: +base.toFixed(1) });
    }
  }
  return out;
}

export function readFrames(mp4) {
  const r = run('ffmpeg', ['-v', 'error', '-nostdin', '-i', mp4, '-vf', `scale=${W}:${H}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { capture: true, encoding: 'buffer', maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg failed on ${mp4}: ${r.stderr}`);
  const b = r.stdout, n = Math.floor(b.length / (W * H));
  return Array.from({ length: n }, (_, i) => b.subarray(i * W * H, (i + 1) * W * H));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const src = process.argv[2];
  if (!src) { console.error('usage: framecheck.mjs <film.mp4>'); process.exit(2); }
  const fr = readFrames(src), bad = frameFaults(fr);
  console.log(`${fr.length} frames, faults: ${bad.length}`);
  for (const b of bad) console.log(b.f, b.kind, b.value, b.base ?? '');
  process.exit(fr.length < 4 ? 2 : bad.length ? 1 : 0);
}
