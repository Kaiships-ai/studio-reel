// Painted canvases for the hall props (p1q all-out lane A2): the bible's look (WORLD.md "One palette": indoors wine red +
// gold + warm grey, never pure black; ink lines dark brown/plum; gold always with a pale highlight). Each painter is
// seeded (engine/rng.js) and cached by key: one canvas per page. A relief painter also returns a normal map (lib.js
// normalFrom) so a lamp catches the mortar, the folds and the carving.
import { rng } from '#engine/rng.js';
import { canvas, texOf, css, normalFrom, once, clamp01, INK } from './lib.js';

const ink = (a = 0.85) => css(INK, a);
const vary = (c, r, k = 0.08) => { const l = 1 - k + 2 * k * r(), w = (r() - 0.5) * k * 0.5; return c.map((v, i) => v * l * (1 + (i === 0 ? w : i === 2 ? -w : 0))); };   // lighter or darker, a touch warmer or cooler
// soft mottling and short brush strokes over a flat tone (the painted look, never a photo)
function brushwork(c, w, h, r, { blobs = 24, strokes = 90, a = 0.08, len = 30 } = {}) {
  for (let i = 0; i < blobs; i++) { c.fillStyle = r() > 0.5 ? `rgba(255,244,222,${a * r()})` : `rgba(48,30,26,${a * r()})`; c.beginPath(); c.ellipse(r() * w, r() * h, 20 + 60 * r(), 10 + 30 * r(), r() * 3, 0, 7); c.fill(); }
  for (let i = 0; i < strokes; i++) { const x = r() * w, y = r() * h, l = len * (0.5 + r()), an = (r() - 0.5) * 0.7; c.strokeStyle = r() > 0.5 ? `rgba(255,246,228,${a * 1.4 * r()})` : `rgba(45,26,22,${a * 1.4 * r()})`;
    c.lineWidth = 1.5 + r() * 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y + (r() - 0.5) * 6, x + l * Math.cos(an), y + l * Math.sin(an)); c.stroke(); }
}

// cut stone blocks in courses: each block its own warm grey, lit along its top and left, shaded at its foot, a dark
// mortar line, chips and a few cracks. rows x cols blocks on the map (the caller sets the repeat to the wall's metres)
export function stoneBlocks({ base = [0.62, 0.58, 0.55], rows = 4, cols = 2, seed = 11, N = 512, mortar = [0.3, 0.24, 0.22], chips = true } = {}) {
  return once(`stone:${base}:${rows}:${cols}:${seed}`, () => {
    const r = rng(seed), bh = N / rows, layout = [];
    for (let j = 0; j < rows; j++) { const off = (j % 2) * 0.5, bw = N / cols; for (let i = -1; i <= cols; i++) layout.push({ x: (i + off) * bw, y: j * bh, w: bw, h: bh, c: vary(base, r, 0.07), k: r() }); }
    const col = canvas(N, N, (c) => {
      c.fillStyle = css(mortar); c.fillRect(0, 0, N, N);
      for (const b of layout) {
        const g = c.createLinearGradient(b.x, b.y, b.x + b.w * 0.3, b.y + b.h); g.addColorStop(0, css(b.c.map(v => v * 1.12))); g.addColorStop(0.6, css(b.c)); g.addColorStop(1, css(b.c.map(v => v * 0.82)));
        c.fillStyle = g; c.beginPath(); c.roundRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6, 6); c.fill();
        c.strokeStyle = `rgba(255,246,225,0.35)`; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x + 6, b.y + b.h - 8); c.lineTo(b.x + 6, b.y + 6); c.lineTo(b.x + b.w - 8, b.y + 6); c.stroke();
        c.strokeStyle = ink(0.7); c.lineWidth = 2.5; c.beginPath(); c.roundRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6, 6); c.stroke();
        if (chips && b.k < 0.25) { c.strokeStyle = ink(0.5); c.lineWidth = 1.6; c.beginPath(); let x = b.x + b.w * (0.2 + 0.6 * r()), y = b.y + 4; c.moveTo(x, y); for (let s = 0; s < 4; s++) { x += (r() - 0.5) * 18; y += b.h * 0.18; c.lineTo(x, y); } c.stroke(); }
        if (chips && b.k > 0.8) { c.fillStyle = css(b.c.map(v => v * 0.75)); c.beginPath(); c.arc(b.x + b.w - 14, b.y + b.h - 14, 7, 0, 7); c.fill(); }
      }
      brushwork(c, N, N, r, { blobs: 30, strokes: 120, a: 0.07 });
    });
    const hgt = canvas(N, N, (c) => { c.fillStyle = '#1a1a1a'; c.fillRect(0, 0, N, N); for (const b of layout) { const g = c.createLinearGradient(b.x, b.y, b.x, b.y + b.h); g.addColorStop(0, '#e8e8e8'); g.addColorStop(0.15, '#c8c8c8'); g.addColorStop(1, '#a0a0a0'); c.fillStyle = g; c.beginPath(); c.roundRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8, 8); c.fill(); } });
    return { map: texOf(col), normal: normalFrom(hgt, 3) };
  });
}

// rick's seismoscope jar: one wrap round the jar (u) by its height (v, 0 foot .. 1 lid top). Raised friezes in relief (a
// cloud scroll round the belly, a key fret under the heads, waves on the shoulder, petals on the lid) give the normal map;
// the colour is rick's smooth pale grey (sampled from his SH010 and SH020 frames), lighter on the raised work, a cooler grey
// left in soft blotches.
// bands: [[v0, v1], ..] where the profile's raised rings sit (kept plain and bright)
export function jarCast({ bands = [], friezes = {}, seed = 23, W = 2048, H = 1024 } = {}) {
  return once(`jarCast:${seed}`, () => {
    const r = rng(seed), hgt = canvas(W, H, c => {
      c.fillStyle = '#6a6a6a'; c.fillRect(0, 0, W, H); c.lineCap = 'round'; c.lineJoin = 'round';
      const Y = v => (1 - v) * H, rowOf = ([v0, v1]) => [Y(v1), Y(v0)];
      for (const b of bands) { const [y0, y1] = rowOf(b); c.fillStyle = '#d8d8d8'; c.fillRect(0, y0, W, y1 - y0); c.fillStyle = '#ffffff'; c.fillRect(0, y0 + (y1 - y0) * 0.3, W, (y1 - y0) * 0.25); }
      const raised = w => { c.strokeStyle = '#e6e6e6'; c.lineWidth = w; };
      if (friezes.scroll) { const [y0, y1] = rowOf(friezes.scroll), m = (y0 + y1) / 2, a = (y1 - y0) * 0.34, n = 12;   // the cloud scroll: running spirals
        for (let k = 0; k < n; k++) { const x = (k + 0.5) * W / n, s = k % 2 ? 1 : -1; raised(9);
          c.beginPath(); for (let t = 0; t <= 1.001; t += 0.02) { const ang = t * Math.PI * 3.2, rad = a * (1 - t * 0.82); c.lineTo(x + Math.cos(ang) * rad * 1.1, m + s * Math.sin(ang) * rad); } c.stroke();
          c.beginPath(); c.moveTo(x + a * 1.1, m); c.bezierCurveTo(x + W / n * 0.5, m - s * a * 1.2, x + W / n * 0.6, m + s * a * 1.2, x + W / n, m); c.stroke(); }
        c.fillStyle = '#e6e6e6'; for (let k = 0; k < n * 3; k++) { c.beginPath(); c.arc(r() * W, y0 + 10 + r() * (y1 - y0 - 20), 4, 0, 7); c.fill(); } }
      if (friezes.fret) { const [y0, y1] = rowOf(friezes.fret), h = y1 - y0, n = 28, cw = W / n; raised(7);   // the key fret
        for (let k = 0; k < n; k++) { const x = k * cw; c.beginPath(); c.moveTo(x + cw * 0.1, y1 - h * 0.15); c.lineTo(x + cw * 0.1, y0 + h * 0.15); c.lineTo(x + cw * 0.85, y0 + h * 0.15); c.lineTo(x + cw * 0.85, y1 - h * 0.4); c.lineTo(x + cw * 0.4, y1 - h * 0.4); c.lineTo(x + cw * 0.4, y0 + h * 0.45); c.stroke(); } }
      if (friezes.wave) { const [y0, y1] = rowOf(friezes.wave), h = y1 - y0, n = 24; raised(7);   // waves on the shoulder
        for (let k = 0; k < n; k++) { const x = k * W / n; c.beginPath(); c.moveTo(x, y1 - h * 0.2); c.bezierCurveTo(x + W / n * 0.3, y0, x + W / n * 0.8, y0 + h * 0.2, x + W / n * 0.6, y0 + h * 0.55); c.arc(x + W / n * 0.48, y0 + h * 0.5, h * 0.13, 0, Math.PI * 1.6); c.stroke(); } }
      if (friezes.petal) { const [y0, y1] = rowOf(friezes.petal), n = 16; raised(8);   // lotus petals round the lid
        for (let k = 0; k < n; k++) { const x = (k + 0.5) * W / n, hw = W / n * 0.42; c.beginPath(); c.moveTo(x - hw, y1); c.quadraticCurveTo(x - hw, y0 + (y1 - y0) * 0.3, x, y0); c.quadraticCurveTo(x + hw, y0 + (y1 - y0) * 0.3, x + hw, y1); c.stroke(); c.beginPath(); c.moveTo(x, y0 + 14); c.lineTo(x, y1 - 10); c.stroke(); } }
    });
    const col = canvas(W, H, c => {   // the colour from the relief: pale grey, lighter on the raised lines
      const d = hgt.getContext('2d').getImageData?.(0, 0, W, H)?.data, img = c.createImageData?.(W, H), o = img?.data; if (!d || !o) return;   // a test's stub canvas: no bake
      const pat = [0.52, 0.53, 0.58], mid = [0.62, 0.62, 0.65], hi = [0.76, 0.76, 0.78];
      for (let i = 0; i < W * H; i++) { const t = d[i * 4] / 255, x = i % W, y = Math.floor(i / W), k = Math.min(1, Math.max(0, (t - 0.42) / 0.45));
        const b = Math.sin(x * 0.011 + Math.sin(y * 0.017) * 2.1) * Math.sin(y * 0.013 + Math.sin(x * 0.007) * 1.7), p = Math.max(0, b - 0.25) * 0.8 * (1 - k);   // soft cooler blotches, off the raised work
        const grime = 0.96 + 0.04 * Math.sin(x * 0.003 + y * 0.002);
        for (let q = 0; q < 3; q++) { const base = mid[q] + (hi[q] - mid[q]) * k; o[i * 4 + q] = Math.round(255 * Math.min(1, (base + (pat[q] - base) * Math.min(0.8, p)) * grime)); } o[i * 4 + 3] = 255; }
      c.putImageData(img, 0, 0);
      brushwork(c, W, H, r, { blobs: 40, strokes: 160, a: 0.07, len: 60 });
    });
    return { map: texOf(col), normal: normalFrom(hgt, 3.2) };
  });
}

// red velvet hanging in folds: vertical ridges lit at their crest, deep valleys, a gold fringe band at the foot
export function velvet({ base = [0.62, 0.08, 0.09], folds = 7, seed = 31, fringe = true } = {}) {
  return once(`velvet:${base}:${folds}:${fringe}`, () => {
    const N = 512, r = rng(seed), draw = (c, relief) => {
      for (let x = 0; x < N; x++) { const t = (x / N) * folds * Math.PI * 2, s = Math.sin(t) * 0.5 + 0.5, k = relief ? s : 0.55 + 0.6 * Math.pow(s, 1.4);
        c.fillStyle = relief ? `rgb(${Math.round(255 * s)},${Math.round(255 * s)},${Math.round(255 * s)})` : css(base.map(v => v * k)); c.fillRect(x, 0, 1, N); }
      if (!relief) { brushwork(c, N, N, r, { blobs: 10, strokes: 60, a: 0.06, len: 50 });
        for (let k = 0; k < folds; k++) { const x = ((k + 0.75) / folds) * N; c.strokeStyle = ink(0.35); c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 2, N); c.stroke(); }
        if (fringe) { c.fillStyle = css([0.86, 0.64, 0.24]); c.fillRect(0, N - 34, N, 34); c.fillStyle = css([1, 0.9, 0.55], 0.8); c.fillRect(0, N - 34, N, 5);
          for (let x = 4; x < N; x += 9) { c.strokeStyle = css([0.6, 0.4, 0.12]); c.lineWidth = 2; c.beginPath(); c.moveTo(x, N - 28); c.lineTo(x, N); c.stroke(); } c.strokeStyle = ink(0.8); c.lineWidth = 2; c.strokeRect(-2, N - 34, N + 4, 36); } }
    };
    const col = canvas(N, N, c => draw(c, false)), hgt = canvas(N, N, c => draw(c, true));
    return { map: texOf(col), normal: normalFrom(hgt, 1.6) };
  });
}

// a fleur-de-lis glyph (centre x, y; height s)
function fleur(c, x, y, s, fill) {
  c.save(); c.translate(x, y); c.scale(s / 100, s / 100); c.fillStyle = fill; c.strokeStyle = ink(0.9); c.lineWidth = 5;
  c.beginPath(); c.moveTo(0, -50); c.bezierCurveTo(16, -30, 14, -8, 0, 8); c.bezierCurveTo(-14, -8, -16, -30, 0, -50); c.fill(); c.stroke();
  for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 4, 4); c.bezierCurveTo(sx * 20, -24, sx * 52, -16, sx * 40, 12); c.bezierCurveTo(sx * 34, 2, sx * 22, 2, sx * 14, 16); c.closePath(); c.fill(); c.stroke(); }
  c.fillRect(-24, 12, 48, 10); c.strokeRect(-24, 12, 48, 10); c.beginPath(); c.moveTo(-6, 22); c.lineTo(6, 22); c.lineTo(0, 46); c.closePath(); c.fill(); c.stroke(); c.restore();
}
// the throne wall hanging: wine red, a gold diamond lattice with a fleur-de-lis in each diamond, a gold border with a red
// bead chain, a soft fold shade; w x h canvas for a hanging w:h
export function hanging({ base = [0.52, 0.06, 0.08], n = 4, seed = 41, W = 512, H = 768 } = {}) {
  return once(`hanging:${base}:${n}`, () => texOf(canvas(W, H, (c, w, h) => {
    const r = rng(seed), b = 34; c.fillStyle = css(base); c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2) { const s = 0.5 + 0.5 * Math.sin(x / w * Math.PI * 8); c.fillStyle = `rgba(20,0,0,${0.16 * (1 - s)})`; c.fillRect(x, 0, 2, h); }
    const d = (w - 2 * b) / n; c.save(); c.beginPath(); c.rect(b, b, w - 2 * b, h - 2 * b); c.clip();
    c.strokeStyle = css([0.84, 0.62, 0.26], 0.8); c.lineWidth = 3; for (let k = -2 * n; k <= 3 * n; k++) { c.beginPath(); c.moveTo(b + k * d, b); c.lineTo(b + k * d + h, b + h); c.stroke(); c.beginPath(); c.moveTo(b + k * d, b); c.lineTo(b + k * d - h, b + h); c.stroke(); }
    for (let j = 0; j * d < h; j++) for (let i = 0; i <= n; i++) fleur(c, b + i * d + (j % 2 ? 0 : d / 2), b + j * d / 2 + d / 4, d * 0.42, css([0.9, 0.68, 0.28]));
    c.restore();
    c.fillStyle = css([0.84, 0.62, 0.26]); for (const [x, y, ww, hh] of [[0, 0, w, b], [0, h - b, w, b], [0, 0, b, h], [w - b, 0, b, h]]) c.fillRect(x, y, ww, hh);
    c.fillStyle = css([1, 0.9, 0.56], 0.7); c.fillRect(0, 0, w, 5); c.fillRect(0, 0, 5, h);
    for (let x = b / 2; x < w; x += 26) for (const y of [b / 2, h - b / 2]) { c.fillStyle = css([0.62, 0.08, 0.08]); c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.strokeStyle = ink(0.7); c.lineWidth = 1.5; c.stroke(); }
    for (let y = b / 2; y < h; y += 26) for (const x of [b / 2, w - b / 2]) { c.fillStyle = css([0.62, 0.08, 0.08]); c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); c.strokeStyle = ink(0.7); c.lineWidth = 1.5; c.stroke(); }
    c.strokeStyle = ink(0.9); c.lineWidth = 4; c.strokeRect(b, b, w - 2 * b, h - 2 * b); c.strokeRect(2, 2, w - 4, h - 4);
    brushwork(c, w, h, r, { blobs: 12, strokes: 60, a: 0.05 });
  })));
}

// the hall carpet runner: a blue field with a faint diamond trellis, a red border with a gold diamond chain, a red
// medallion of petals with a gold heart (rick's SH110 rug), gold edge lines. One medallion per map length.
export function carpet({ field = [0.14, 0.22, 0.48], border = [0.5, 0.08, 0.1], seed = 51, W = 512, H = 1024, medallion = true } = {}) {
  return once(`carpet:${field}:${border}:${medallion}`, () => texOf(canvas(W, H, (c, w, h) => {
    const r = rng(seed), b = 64; c.fillStyle = css(border); c.fillRect(0, 0, w, h); c.fillStyle = css(field); c.fillRect(b, 0, w - 2 * b, h);
    c.strokeStyle = css(field.map(v => v * 1.7), 0.5); c.lineWidth = 3;
    for (let y = 0; y < h; y += 96) for (let x = b + 48; x < w - b; x += 96) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40, y + 48); c.lineTo(x, y + 96); c.lineTo(x - 40, y + 48); c.closePath(); c.stroke(); c.fillStyle = css([0.78, 0.6, 0.28], 0.6); c.beginPath(); c.arc(x, y + 48, 4, 0, 7); c.fill(); }
    for (const x of [b - 8, w - b + 8]) { c.strokeStyle = css([0.86, 0.66, 0.3]); c.lineWidth = 5; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (const x of [10, w - 10]) { c.strokeStyle = css([0.86, 0.66, 0.3]); c.lineWidth = 4; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 24; y < h; y += 48) for (const x of [b / 2, w - b / 2]) { c.fillStyle = css([0.9, 0.7, 0.32]); c.strokeStyle = ink(0.7); c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 18); c.lineTo(x + 14, y); c.lineTo(x, y + 18); c.lineTo(x - 14, y); c.closePath(); c.fill(); c.stroke(); c.fillStyle = css(border); c.fillRect(x - 3, y - 3, 6, 6); }
    if (medallion) { const cx = w / 2, cy = h / 2, R = (w - 2 * b) * 0.34;
      c.fillStyle = css([0.56, 0.1, 0.12]); c.strokeStyle = css([0.86, 0.66, 0.3]); c.lineWidth = 6; c.beginPath(); c.moveTo(cx, cy - R * 1.5); c.lineTo(cx + R * 1.2, cy); c.lineTo(cx, cy + R * 1.5); c.lineTo(cx - R * 1.2, cy); c.closePath(); c.fill(); c.stroke();
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; c.fillStyle = css([0.78, 0.2, 0.18]); c.beginPath(); c.ellipse(cx + Math.cos(a) * R * 0.45, cy + Math.sin(a) * R * 0.45, R * 0.36, R * 0.18, a, 0, 7); c.fill(); c.strokeStyle = ink(0.8); c.lineWidth = 2.5; c.stroke(); }
      c.fillStyle = css([0.92, 0.74, 0.34]); c.beginPath(); c.arc(cx, cy, R * 0.2, 0, 7); c.fill(); c.strokeStyle = ink(0.8); c.stroke(); }
    brushwork(c, w, h, r, { blobs: 30, strokes: 120, a: 0.06 });
  })));
}

// a red banner with a gold border, a gold rampant dragon (rick's SH100 banners), a soft fold shade
export function bannerTex({ base = [0.6, 0.07, 0.09], emblem = [0.92, 0.72, 0.3], seed = 61 } = {}) {
  return once(`banner:${base}:${emblem}`, () => texOf(canvas(256, 640, (c, w, h) => {
    const r = rng(seed); c.fillStyle = css(base); c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 2) { const s = 0.5 + 0.5 * Math.sin(x / w * Math.PI * 4); c.fillStyle = `rgba(30,0,0,${0.18 * (1 - s)})`; c.fillRect(x, 0, 2, h); }
    c.strokeStyle = css(emblem); c.lineWidth = 9; c.strokeRect(14, 14, w - 28, h - 70); c.strokeStyle = ink(0.8); c.lineWidth = 2; c.strokeRect(9, 9, w - 18, h - 60); c.strokeRect(19, 19, w - 38, h - 80);
    // the dragon: body, wing, tail, head with a horn, raised claws
    const P = (pts, fill = emblem) => { c.beginPath(); c.moveTo(pts[0][0] * w, pts[0][1] * h); for (const [x, y] of pts.slice(1)) c.lineTo(x * w, y * h); c.closePath(); c.fillStyle = css(fill); c.fill(); c.strokeStyle = ink(0.9); c.lineWidth = 3; c.stroke(); };
    P([[0.55, 0.2], [0.68, 0.18], [0.74, 0.23], [0.64, 0.26], [0.6, 0.32], [0.63, 0.45], [0.72, 0.56], [0.62, 0.66], [0.5, 0.62], [0.44, 0.52], [0.4, 0.41], [0.46, 0.3], [0.52, 0.25]]);
    P([[0.46, 0.33], [0.2, 0.17], [0.28, 0.3], [0.16, 0.32], [0.28, 0.39], [0.2, 0.45], [0.42, 0.45]]);
    P([[0.5, 0.62], [0.34, 0.7], [0.27, 0.64], [0.3, 0.76], [0.48, 0.74], [0.58, 0.66]]);
    P([[0.58, 0.19], [0.6, 0.11], [0.63, 0.19]]); P([[0.6, 0.44], [0.78, 0.41], [0.72, 0.47]]); P([[0.56, 0.58], [0.68, 0.66], [0.6, 0.65]]);
    c.fillStyle = css([0.3, 0.05, 0.05]); c.beginPath(); c.arc(0.65 * w, 0.21 * h, 4, 0, 7); c.fill();
    // the swallowtail foot is cut by the geometry; a gold fringe line above it
    c.fillStyle = css(emblem); c.fillRect(0, h - 48, w, 8);
    brushwork(c, w, h, r, { blobs: 10, strokes: 40, a: 0.05 });
  })));
}

// leaded glass: a pointed window's lattice of diamond panes (warm amber, a few blue and red), lead lines, lit (self-lit card)
export function latticeGlass({ seed = 71, cool = false } = {}) {
  return once(`lattice:${cool}`, () => texOf(canvas(256, 512, (c, w, h) => {
    const r = rng(seed), d = 40;
    for (let j = -1; j < h / (d / 2) + 1; j++) for (let i = -1; i < w / d + 1; i++) { const x = i * d + (j % 2 ? d / 2 : 0), y = j * d / 2, k = r();
      const pane = cool ? (k < 0.15 ? [0.5, 0.62, 0.95] : [0.72, 0.8, 1.0]) : (k < 0.1 ? [0.36, 0.5, 0.92] : k < 0.18 ? [0.86, 0.3, 0.22] : [1.0, 0.82 + 0.1 * r(), 0.5 + 0.15 * r()]);
      const g = c.createRadialGradient(x, y - 4, 1, x, y, d * 0.6); g.addColorStop(0, css(pane.map(v => Math.min(1, v * 1.12)))); g.addColorStop(1, css(pane.map(v => v * 0.78)));
      c.fillStyle = g; c.beginPath(); c.moveTo(x, y - d / 2); c.lineTo(x + d / 2, y); c.lineTo(x, y + d / 2); c.lineTo(x - d / 2, y); c.closePath(); c.fill(); }
    c.strokeStyle = 'rgba(46,30,26,0.95)'; c.lineWidth = 3.5; for (let k = -h; k < w + h; k += d) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + h, h); c.stroke(); c.beginPath(); c.moveTo(k, 0); c.lineTo(k - h, h); c.stroke(); }
  })));
}
// a rose window: radial petals of red, blue and gold glass, a gold centre, stone tracery spokes and rings
export function roseGlass() {
  return once('rose', () => texOf(canvas(512, 512, (c, w, h) => {
    const cx = w / 2, cy = h / 2, R = w / 2; c.clearRect(0, 0, w, h);
    const ring = (r0, r1, n, cols, off = 0) => { for (let k = 0; k < n; k++) { const a0 = (k + off) / n * Math.PI * 2, a1 = (k + 1 + off) / n * Math.PI * 2; c.fillStyle = css(cols[k % cols.length]); c.beginPath(); c.arc(cx, cy, r1, a0, a1); c.arc(cx, cy, r0, a1, a0, true); c.closePath(); c.fill(); } };
    ring(R * 0.62, R * 0.98, 16, [[0.25, 0.4, 0.9], [0.9, 0.28, 0.22], [0.98, 0.8, 0.4], [0.9, 0.28, 0.22]]);
    ring(R * 0.3, R * 0.62, 8, [[0.95, 0.74, 0.36], [0.3, 0.5, 0.95]], 0.5);
    c.fillStyle = css([1, 0.86, 0.5]); c.beginPath(); c.arc(cx, cy, R * 0.3, 0, 7); c.fill();
    c.strokeStyle = css([0.58, 0.54, 0.52]); c.lineWidth = 12; for (const rr of [R * 0.3, R * 0.62, R * 0.97]) { c.beginPath(); c.arc(cx, cy, rr, 0, 7); c.stroke(); }
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; c.lineWidth = k % 2 ? 7 : 11; c.beginPath(); c.moveTo(cx + Math.cos(a) * R * (k % 2 ? 0.62 : 0.3), cy + Math.sin(a) * R * (k % 2 ? 0.62 : 0.3)); c.lineTo(cx + Math.cos(a) * R * 0.97, cy + Math.sin(a) * R * 0.97); c.stroke(); }
    for (let k = 0; k < 16; k++) { const a = (k + 0.5) / 16 * Math.PI * 2; c.strokeStyle = css([0.58, 0.54, 0.52]); c.lineWidth = 6; c.beginPath(); c.arc(cx + Math.cos(a) * R * 0.8, cy + Math.sin(a) * R * 0.8, R * 0.09, 0, 7); c.stroke(); }
    c.strokeStyle = ink(0.9); c.lineWidth = 3; for (const rr of [R * 0.3 - 6, R * 0.3 + 6, R * 0.62 - 6, R * 0.62 + 6, R * 0.97 - 6]) { c.beginPath(); c.arc(cx, cy, rr, 0, 7); c.stroke(); }
  })));
}

// planks of oak: a warm brown with grain lines, each plank its own tone, ink seams; vertical planks across the map
export function planks({ base = [0.46, 0.28, 0.14], n = 4, seed = 81, N = 512 } = {}) {
  return once(`planks:${base}:${n}:${seed}`, () => {
    const r = rng(seed), pw = N / n, tones = Array.from({ length: n }, () => vary(base, r, 0.1));
    const draw = (c, relief) => { for (let i = 0; i < n; i++) { c.fillStyle = relief ? '#c0c0c0' : css(tones[i]); c.fillRect(i * pw, 0, pw, N);
        if (!relief) for (let k = 0; k < 9; k++) { const x = i * pw + pw * (0.1 + 0.8 * r()); c.strokeStyle = `rgba(40,20,8,${0.15 + 0.3 * r()})`; c.lineWidth = 1 + 2 * r(); c.beginPath(); c.moveTo(x, 0); for (let y = 0; y <= N; y += 32) c.lineTo(x + Math.sin(y / 50 + k + i) * 3, y); c.stroke(); }
        if (!relief && r() < 0.6) { const kx = i * pw + pw * (0.3 + 0.4 * r()), ky = N * r(); c.strokeStyle = 'rgba(40,20,8,0.6)'; c.lineWidth = 2; c.beginPath(); c.ellipse(kx, ky, 6, 12, 0, 0, 7); c.stroke(); }
        c.fillStyle = relief ? '#202020' : ink(0.85); c.fillRect(i * pw - 2, 0, 4, N); }
      if (!relief) brushwork(c, N, N, r, { blobs: 12, strokes: 50, a: 0.06 }); };
    return { map: texOf(canvas(N, N, c => draw(c, false))), normal: normalFrom(canvas(N, N, c => draw(c, true)), 2) };
  });
}

// a cartoon flame: a white-yellow core, orange tongues, a red-orange edge, clear round it (a self-lit card)
export function flameTex({ seed = 91 } = {}) {
  return once('flame', () => texOf(canvas(128, 256, (c, w, h) => {
    const r = rng(seed); c.clearRect(0, 0, w, h);
    const tongue = (x, top, ww, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - ww, h * 0.96); c.bezierCurveTo(x - ww * 1.3, h * 0.6, x - ww * 0.2, h * 0.45, x + (r() - 0.5) * ww * 0.6, top); c.bezierCurveTo(x + ww * 0.3, h * 0.45, x + ww * 1.3, h * 0.6, x + ww, h * 0.96); c.closePath(); c.fill(); };
    tongue(w / 2, h * 0.04, w * 0.42, 'rgba(255,96,24,0.95)'); tongue(w * 0.36, h * 0.3, w * 0.2, 'rgba(255,120,30,0.95)'); tongue(w * 0.66, h * 0.24, w * 0.2, 'rgba(255,120,30,0.95)');
    tongue(w / 2, h * 0.22, w * 0.3, 'rgba(255,186,60,1)'); tongue(w / 2, h * 0.46, w * 0.18, 'rgba(255,240,170,1)');
  })));
}
// a soft round glow (a lamp's halo, a fire's light on the air): additive card
export function glowTex() { return once('glow', () => texOf(canvas(128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,214,140,0.85)'); g.addColorStop(0.4, 'rgba(255,170,80,0.32)'); g.addColorStop(1, 'rgba(255,140,40,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }))); }

// a linen table cloth: off-white with soft folds, a woven red and gold band near each long edge
export function cloth({ base = [0.86, 0.82, 0.72], band = [0.62, 0.1, 0.1], seed = 101 } = {}) {
  return once(`cloth:${base}`, () => texOf(canvas(256, 512, (c, w, h) => {
    const r = rng(seed); c.fillStyle = css(base); c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { const s = 0.5 + 0.5 * Math.sin(y / h * Math.PI * 10 + Math.sin(y / 40)); c.fillStyle = `rgba(90,70,50,${0.1 * (1 - s)})`; c.fillRect(0, y, w, 2); }
    for (const x of [18, w - 30]) { c.fillStyle = css(band); c.fillRect(x, 0, 12, h); c.fillStyle = css([0.86, 0.66, 0.3]); c.fillRect(x + 4, 0, 4, h); }
    brushwork(c, w, h, r, { blobs: 16, strokes: 50, a: 0.05 });
  })));
}
// dark wrought iron: blue-black with a soft cool sheen along the top and an ink edge
export function ironTex({ seed = 111 } = {}) {
  return once('iron', () => texOf(canvas(128, 128, (c, w, h) => { const r = rng(seed), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, css([0.46, 0.43, 0.41])); g.addColorStop(0.5, css([0.34, 0.31, 0.3])); g.addColorStop(1, css([0.27, 0.24, 0.23])); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) { c.fillStyle = r() > 0.5 ? 'rgba(200,205,220,0.08)' : 'rgba(10,8,8,0.12)'; c.beginPath(); c.arc(r() * w, r() * h, 4 + 10 * r(), 0, 7); c.fill(); } })));
}
export { clamp01 };
