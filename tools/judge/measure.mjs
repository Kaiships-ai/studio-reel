// Picture measures of one window of a 9:16 film, read from the mp4 alone (no page, no rows), so rick and our drafts are
// measured the same way. Frames are decoded at 108x192, 30 fps. Every measure is a proxy and says what it sees:
//   luma, contrast (p90-p10), colour (Hasler-Suesstrunk colourfulness), hues (entropy of the saturated hue histogram, bits),
//   detail (mean Sobel gradient: set dressing and texture), bare (share of 6x6 blocks with almost no texture: empty walls,
//   sky, void), focus (p90/p50 of block Laplacian energy: how much sharper the sharpest part is than the rest, a DOF / depth
//   layering proxy), cuts (per 10 s, frame-to-frame jumps over CUT), drift (share of 1-s steps whose outer ring of the frame
//   changes: the camera moves; centre-only motion is a character), motion (mean centre change a frame).
import { run } from '../../kit/env.mjs';

export const W = 108, H = 192;
// a cut: a mean abs luma jump (0-255, 27x48 thumbnail) over CUT and over 4x the median jump of the 10 frames round it,
// so a fast flight (every frame jumps) is not read as cuts; a dissolve is not counted
const CUT = 20;

export function frames(file, start, dur, fps = 30) {
  const r = run('ffmpeg', ['-v', 'error', '-ss', String(start), '-t', String(dur), '-i', file, '-vf', `fps=${fps},scale=${W}:${H}:flags=area`,
    '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { capture: true, encoding: 'buffer' });
  if (r.status) throw new Error(`ffmpeg failed on ${file}: ${String(r.stderr).slice(0, 300)}`);
  const n = Math.floor(r.stdout.length / (W * H * 3)), out = [];
  for (let i = 0; i < n; i++) out.push(r.stdout.subarray(i * W * H * 3, (i + 1) * W * H * 3));
  return out;
}

const lumaOf = (f) => { const L = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L[i] = 0.2126 * f[3 * i] + 0.7152 * f[3 * i + 1] + 0.0722 * f[3 * i + 2]; return L; };
const thumb = (L, s = 4) => { const w = W / s, h = H / s, T = new Float32Array(w * h); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) T[((y / s) | 0) * w + ((x / s) | 0)] += L[y * W + x] / (s * s); return T; };
const pct = (a, p) => { const s = Float32Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);

function still(f) {
  const L = lumaOf(f);
  let rg = 0, yb = 0, rg2 = 0, yb2 = 0; const hue = new Float64Array(12); let hueW = 0;
  for (let i = 0; i < W * H; i++) {
    const r = f[3 * i], g = f[3 * i + 1], b = f[3 * i + 2], a = r - g, c = 0.5 * (r + g) - b;
    rg += a; yb += c; rg2 += a * a; yb2 += c * c;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0;
    if (s > 0.2 && mx > 40) {
      let h = mx === mn ? 0 : mx === r ? (g - b) / (mx - mn) : mx === g ? 2 + (b - r) / (mx - mn) : 4 + (r - g) / (mx - mn);
      h = ((h * 60) + 360) % 360; hue[Math.floor(h / 30) % 12] += s; hueW += s;
    }
  }
  const n = W * H, srg = Math.sqrt(rg2 / n - (rg / n) ** 2), syb = Math.sqrt(yb2 / n - (yb / n) ** 2);
  const colour = Math.sqrt(srg ** 2 + syb ** 2) + 0.3 * Math.sqrt((rg / n) ** 2 + (yb / n) ** 2);
  let hues = 0; if (hueW) for (const v of hue) if (v) { const p = v / hueW; hues -= p * Math.log2(p); }
  let grad = 0; const lap = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const gx = L[i - W + 1] + 2 * L[i + 1] + L[i + W + 1] - L[i - W - 1] - 2 * L[i - 1] - L[i + W - 1];
    const gy = L[i + W - 1] + 2 * L[i + W] + L[i + W + 1] - L[i - W - 1] - 2 * L[i - W] - L[i - W + 1];
    grad += Math.hypot(gx, gy) / 8;
  }
  let bare = 0, blocks = 0;
  for (let by = 0; by + 6 <= H; by += 6) for (let bx = 0; bx + 6 <= W; bx += 6) {
    let s = 0, s2 = 0, e = 0;
    for (let y = by; y < by + 6; y++) for (let x = bx; x < bx + 6; x++) {
      const v = L[y * W + x]; s += v; s2 += v * v;
      if (y > 0 && x > 0 && y < H - 1 && x < W - 1) { const l = 4 * v - L[(y - 1) * W + x] - L[(y + 1) * W + x] - L[y * W + x - 1] - L[y * W + x + 1]; e += l * l; }
    }
    blocks++; if (Math.sqrt(s2 / 36 - (s / 36) ** 2) < 2.5) bare++;
    lap.push(e / 36);
  }
  const p50 = pct(lap, 0.5), p90 = pct(lap, 0.9);
  return { L, luma: mean(L), contrast: pct(L, 0.9) - pct(L, 0.1), colour, hues, detail: grad / ((W - 2) * (H - 2)), bare: bare / blocks, focus: Math.log10((p90 + 1) / (p50 + 1)) };
}

/** Measures of one window: means of the per-frame stills (every 3rd frame) plus cuts, drift and motion over all frames. */
export function measureWindow(file, start, dur) {
  const F = frames(file, start, dur);
  if (F.length < 10) throw new Error(`only ${F.length} frames from ${file} @${start}`);
  const st = F.filter((_, i) => i % 3 === 0).map(still);
  const T = F.map((f) => thumb(lumaOf(f)));
  const tw = W / 4, th = H / 4, ring = (x, y) => x < tw * 0.18 || x >= tw * 0.82 || y < th * 0.12 || y >= th * 0.88;
  const jump = [0], rd = [0], cd = [0];
  for (let i = 1; i < T.length; i++) {
    let d = 0, dr = 0, nr = 0, dc = 0, nc = 0;
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const v = Math.abs(T[i][y * tw + x] - T[i - 1][y * tw + x]); d += v; if (ring(x, y)) { dr += v; nr++; } else { dc += v; nc++; } }
    jump.push(d / (tw * th)); rd.push(dr / nr); cd.push(dc / nc);
  }
  let cuts = 0; const ringD = [], centreD = [];
  for (let i = 1; i < T.length; i++) {
    const near = jump.slice(Math.max(1, i - 5), i).concat(jump.slice(i + 1, i + 6));
    if (jump[i] > CUT && jump[i] > 4 * (near.length ? pct(near, 0.5) : 0)) { cuts++; ringD.push(null); centreD.push(null); continue; }
    ringD.push(rd[i]); centreD.push(cd[i]);
  }
  // drift: a 1-s step (30 frames apart, no cut between) whose ring changed by more than 3 levels on average
  let steps = 0, moving = 0;
  for (let i = 30; i < T.length; i += 15) {
    if (ringD.slice(i - 30, i).includes(null)) continue;
    let d = 0, n = 0; for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) if (ring(x, y)) { d += Math.abs(T[i][y * tw + x] - T[i - 30][y * tw + x]); n++; }
    steps++; if (d / n > 3) moving++;
  }
  const pick = (k) => mean(st.map((s) => s[k]));
  return {
    luma: pick('luma'), contrast: pick('contrast'), colour: pick('colour'), hues: pick('hues'), detail: pick('detail'), bare: pick('bare'), focus: pick('focus'),
    cuts: (10 * cuts) / (F.length / 30), drift: steps ? moving / steps : 0, motion: mean(centreD.filter((v) => v !== null)),
  };
}

export const MEASURES = ['luma', 'contrast', 'colour', 'hues', 'detail', 'bare', 'focus', 'cuts', 'drift', 'motion'];
