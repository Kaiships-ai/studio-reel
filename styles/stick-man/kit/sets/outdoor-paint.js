// Outdoor painters (p1q all-out lane A1, 02/12): the hand-painted maps rick's outdoor worlds are made of, drawn on canvases
// from a seed, so a set is the same on every page. Each map is painted like a storybook background: a base tone, a soft
// light-to-shade sweep, brush strokes in three or four tones of the same hue, a few bright dabs, and a dark brown ink edge
// where a block, a tile or a board meets the next. Maps tile (strokes wrap round the edges) unless said otherwise.
// Used by kit/sets/outdoor-*.js and kit/props/outdoor/; no film or default look reads them.
import * as THREE from 'three';
import { rng } from '#engine/rng.js';

const TEX = new Map();
// one map per key per page: a painter runs once, every set that asks for the same key shares it
export const once = (k, f) => TEX.get(k) || TEX.set(k, f()).get(k);
export const clamp01 = v => Math.max(0, Math.min(1, v));
export const css = (c, k = 1, a = 1) => `rgba(${Math.round(255 * clamp01(c[0] * k))},${Math.round(255 * clamp01(c[1] * k))},${Math.round(255 * clamp01(c[2] * k))},${a})`;
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const INK = [0.24, 0.13, 0.11];   // dark brown-plum ink, never black on a set (WORLD.md rules)

export function canvas(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); return cv; }
export function texOf(cv, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// draw f at (x, y) and again wrapped across the edges it crosses, so the map tiles without a seam
function wrap(w, h, x, y, r, f) { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const X = x + dx, Y = y + dy; if (X > -r && X < w + r && Y > -r && Y < h + r) f(X, Y); } }

// a height map on a canvas -> a tangent-space normal map (Sobel), so a painted relief also catches the light
export function normalFrom(cv, strength = 2) {
  const w = cv.width, h = cv.height, src = cv.getContext('2d').getImageData?.(0, 0, w, h)?.data, out = document.createElement('canvas'); out.width = w; out.height = h;
  const o = out.getContext('2d'), img = src && o.createImageData?.(w, h);
  if (!img) return texOf(out, { srgb: false });
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz);
    const i = (y * w + x) * 4; img.data[i] = 128 + 127 * nx / l; img.data[i + 1] = 128 + 127 * ny / l; img.data[i + 2] = 128 + 127 * nz / l; img.data[i + 3] = 255;
  }
  o.putImageData(img, 0, 0); return texOf(out, { srgb: false });
}

// ---------------------------------------------------------------- noise (seeded value noise, fbm, ridges)
export function noise2(seed = 1) {
  const r = rng(seed), P = new Uint8Array(512), G = new Float32Array(256); for (let i = 0; i < 256; i++) { P[i] = i; G[i] = r(); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; } for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const s = t => t * t * (3 - 2 * t), at = (i, j) => G[P[(P[i & 255] + j) & 255]];
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = s(x - i), fy = s(y - j);
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  n.fbm = (x, y, oct = 4) => { let t = 0, a = 0.5, f = 1, sum = 0; for (let k = 0; k < oct; k++) { t += a * n(x * f, y * f); sum += a; a *= 0.5; f *= 2.03; } return t / sum; };
  n.ridge = (x, y, oct = 4) => { let t = 0, a = 0.5, f = 1, sum = 0; for (let k = 0; k < oct; k++) { t += a * (1 - Math.abs(2 * n(x * f, y * f) - 1)); sum += a; a *= 0.5; f *= 2.1; } return t / sum; };
  return n;
}

// ---------------------------------------------------------------- the maps
// painted grass: a mid green field, blotches of light and shade, hundreds of short blade strokes in four tones, a few flowers
export function grassMap({ base = [0.42, 0.6, 0.26], seed = 3, flowers = true, N = 1024, blades = 5200 } = {}) {
  return once(`grass:${base}:${seed}:${flowers}:${N}`, () => texOf(canvas(N, N, (g, w, h) => {
    const r = rng(seed); g.fillStyle = css(base); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, s = 40 + 120 * r(); wrap(w, h, x, y, s * 1.6, (X, Y) => { g.fillStyle = css(base, r() > 0.5 ? 1.12 : 0.86, 0.22); g.beginPath(); g.ellipse(X, Y, s * 1.6, s * 0.7, r() * 3, 0, 7); g.fill(); }); }
    g.lineCap = 'round';
    for (let i = 0; i < blades; i++) { const x = r() * w, y = r() * h, l = 10 + 22 * r(), k = [0.7, 0.88, 1.08, 1.28][Math.floor(r() * 4)], lean = (r() - 0.5) * 10;
      wrap(w, h, x, y, 40, (X, Y) => { g.strokeStyle = css(mix(base, [0.75, 0.85, 0.35], k > 1.2 ? 0.35 : 0), k, 0.85); g.lineWidth = 2 + 2.5 * r(); g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + lean * 0.3, Y - l * 0.6, X + lean, Y - l); g.stroke(); }); }
    if (flowers) for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, c = [[1, 0.95, 0.55], [0.98, 0.97, 0.92], [0.95, 0.55, 0.6], [0.7, 0.6, 0.95]][i % 4];
      wrap(w, h, x, y, 10, (X, Y) => { g.fillStyle = css(c); g.strokeStyle = css(INK, 1, 0.6); g.lineWidth = 1.2; g.beginPath(); g.arc(X, Y, 3 + 2 * r(), 0, 7); g.fill(); g.stroke(); }); }
  })));
}
// earth: a warm dirt with dabs, pebbles and a few cracks (paths, ruts, a road)
export function dirtMap({ base = [0.74, 0.6, 0.42], seed = 5, N = 512 } = {}) {
  return once(`dirt:${base}:${seed}:${N}`, () => texOf(canvas(N, N, (g, w, h) => {
    const r = rng(seed); g.fillStyle = css(base); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, s = 10 + 50 * r(); wrap(w, h, x, y, s * 2, (X, Y) => { g.fillStyle = css(base, r() > 0.5 ? 1.1 : 0.88, 0.25); g.beginPath(); g.ellipse(X, Y, s * 1.8, s * 0.6, 0, 0, 7); g.fill(); }); }
    for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, s = 1.5 + 4 * r(), k = 0.7 + 0.5 * r(); wrap(w, h, x, y, 8, (X, Y) => { g.fillStyle = css(base, k); g.strokeStyle = css(INK, 1, 0.35); g.lineWidth = 1; g.beginPath(); g.ellipse(X, Y, s, s * 0.7, r() * 3, 0, 7); g.fill(); g.stroke(); }); }
    g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h; wrap(w, h, x, y, 60, (X, Y) => { g.strokeStyle = css(base, 0.62, 0.5); g.lineWidth = 1.5; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + (r() - 0.5) * 40, Y + (r() - 0.5) * 14); g.stroke(); }); }
  })));
}
// dressed stone blocks (rick's castle): pale blocks in courses, each with its own tone, a lit top edge, a shaded foot, chips and
// soft stains, warm grey mortar with an ink line. rows x cols blocks per tile; also returns a relief normal map
export function stoneMap({ base = [0.86, 0.84, 0.8], mortar = null, rows = 8, cols = 4, seed = 7, N = 512, moss = 0 } = {}) {
  return once(`stone:${base}:${mortar}:${rows}:${cols}:${seed}:${N}:${moss}`, () => {
    const r = rng(seed), bh = N / rows, bw = N / cols, mt = mortar || base.map(v => v * 0.62), blocks = [];
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) { const off = (j % 2) * bw / 2 + (r() - 0.5) * bw * 0.12, w0 = bw * (0.8 + 0.4 * r()); blocks.push([i * bw + off, j * bh, w0, bh, 0.86 + 0.24 * r(), r()]); }
    const col = canvas(N, N, (g, w, h) => {
      g.fillStyle = css(mt); g.fillRect(0, 0, w, h);
      for (const [x, y, bw2, bh2, k, q] of blocks) { const x0 = x + 2.5, y0 = y + 2.5, ww = bw2 - 5, hh = bh2 - 5;
        const gr = g.createLinearGradient(0, y0, 0, y0 + hh); gr.addColorStop(0, css(base, k * 1.1)); gr.addColorStop(0.6, css(base, k)); gr.addColorStop(1, css(base, k * 0.84));
        for (const dx of [-w, 0, w]) { g.fillStyle = gr; g.beginPath(); if (g.roundRect) g.roundRect(x0 + dx, y0, ww, hh, 4); else g.rect(x0 + dx, y0, ww, hh); g.fill();
          g.strokeStyle = css(INK, 1, 0.55); g.lineWidth = 1.6; g.stroke();
          g.strokeStyle = css(base, 1.25, 0.5); g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + dx + 4, y0 + 2.5); g.lineTo(x0 + dx + ww - 4, y0 + 2.5); g.stroke();
          if (q < 0.35) { g.strokeStyle = css(INK, 1, 0.35); g.lineWidth = 1.2; g.beginPath(); const cx = x0 + dx + ww * (0.2 + 0.6 * q * 2), cy = y0 + hh * 0.3; g.moveTo(cx, cy); g.lineTo(cx + 6, cy + 8); g.lineTo(cx + 2, cy + 15); g.stroke(); }
          if (q > 0.8) { g.fillStyle = css(base, 0.8, 0.35); g.beginPath(); g.ellipse(x0 + dx + ww * 0.7, y0 + hh * 0.6, ww * 0.18, hh * 0.2, 0, 0, 7); g.fill(); } } }
      if (moss) for (let i = 0; i < 60 * moss; i++) { const x = r() * w, y = h * (0.6 + 0.4 * r()); g.fillStyle = css([0.45, 0.55, 0.3], 0.8 + 0.4 * r(), 0.55); g.beginPath(); g.arc(x, y, 2 + 4 * r(), 0, 7); g.fill(); }
    });
    const hgt = canvas(N, N, (g, w, h) => { g.fillStyle = '#202020'; g.fillRect(0, 0, w, h);
      for (const [x, y, bw2, bh2] of blocks) for (const dx of [-w, 0, w]) { const gr = g.createLinearGradient(0, y + 3, 0, y + bh2 - 3); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#bdbdbd'); g.fillStyle = gr; g.fillRect(x + dx + 3, y + 3, bw2 - 6, bh2 - 6); } });
    return { map: texOf(col), normal: normalFrom(hgt, 2.2) };
  });
}
// roof tiles: scalloped rows (slate or terracotta), each tile lit on its round lip and shaded under the row above
export function tileMap({ base = [0.36, 0.42, 0.72], rows = 14, cols = 10, seed = 9, N = 512, shape = 'scale' } = {}) {
  return once(`tile:${base}:${rows}:${cols}:${seed}:${N}:${shape}`, () => texOf(canvas(N, N, (g, w, h) => {
    const r = rng(seed), th = h / rows, tw = w / cols; g.fillStyle = css(base, 0.6); g.fillRect(0, 0, w, h);
    for (let j = 0; j <= rows; j++) for (let i = -1; i <= cols; i++) { const x = (i + (j % 2) * 0.5) * tw, y = j * th, k = 0.85 + 0.3 * r();
      const gr = g.createLinearGradient(0, y - th, 0, y + th * 0.2); gr.addColorStop(0, css(base, k * 0.72)); gr.addColorStop(0.75, css(base, k)); gr.addColorStop(1, css(base, k * 1.18));
      for (const dx of [-w, 0, w]) { g.fillStyle = gr; g.strokeStyle = css(INK, 1, 0.6); g.lineWidth = 1.6; g.beginPath();
        if (shape === 'scale') { g.moveTo(x + dx, y - th * 1.1); g.lineTo(x + dx, y - th * 0.1); g.arc(x + dx + tw / 2, y - th * 0.1, tw / 2, Math.PI, 0, true); g.lineTo(x + dx + tw, y - th * 1.1); }
        else { g.rect(x + dx + 1, y - th * 1.05, tw - 2, th * 1.05); }
        g.closePath(); g.fill(); g.stroke(); } }
  })));
}
// rock: strata and angular faces, lit tops, dark cracks running down (a mountain's flank); light/shade by stroke, tiles
export function rockMap({ base = [0.74, 0.68, 0.78], seed = 11, N = 512 } = {}) {
  return once(`rock:${base}:${seed}:${N}`, () => texOf(canvas(N, N, (g, w, h) => {
    const r = rng(seed); g.fillStyle = css(base); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { const x = r() * w, y = r() * h, s = 14 + 40 * r(), k = r() > 0.5 ? 1.14 : 0.84;
      wrap(w, h, x, y, s * 1.5, (X, Y) => { g.fillStyle = css(base, k, 0.55); g.beginPath(); g.moveTo(X - s, Y); g.lineTo(X - s * 0.2, Y - s * 0.5); g.lineTo(X + s, Y - s * 0.2); g.lineTo(X + s * 0.6, Y + s * 0.4); g.closePath(); g.fill(); }); }
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, l = 20 + 60 * r(); wrap(w, h, x, y, l + 10, (X, Y) => { g.strokeStyle = css(INK, 1, 0.35 + 0.25 * r()); g.lineWidth = 1.2 + 1.6 * r(); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + (r() - 0.5) * 12, Y + l * 0.5); g.lineTo(X + (r() - 0.5) * 18, Y + l); g.stroke(); }); }
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, l = 10 + 26 * r(); wrap(w, h, x, y, l + 4, (X, Y) => { g.strokeStyle = css(base, 1.3, 0.6); g.lineWidth = 2; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + l, Y - l * 0.15); g.stroke(); }); }
  })));
}
// boards: planks with grain and dark gaps (a cart, a fence, a stall), a few nails
export function woodMap({ base = [0.55, 0.36, 0.2], n = 5, seed = 13, N = 256 } = {}) {
  return once(`wood:${base}:${n}:${seed}:${N}`, () => texOf(canvas(N, N, (g, w, h) => {
    const r = rng(seed), bw = h / n;
    for (let i = 0; i < n; i++) { const k = 0.86 + 0.26 * r(); g.fillStyle = css(base, k); g.fillRect(0, i * bw, w, bw);
      for (let j = 0; j < 8; j++) { g.strokeStyle = css(base, 0.7, 0.5); g.lineWidth = 1 + r() * 1.5; const y = i * bw + r() * bw; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 6, w * 0.7, y + (r() - 0.5) * 6, w, y); g.stroke(); }
      g.strokeStyle = css(base, 1.25, 0.45); g.lineWidth = 2; g.beginPath(); g.moveTo(0, i * bw + 3); g.lineTo(w, i * bw + 3); g.stroke();
      g.fillStyle = css(INK, 1, 0.8); g.fillRect(0, i * bw, w, 2); }
  })));
}
// straw: long golden strokes along v, a darker underlayer (a haystack, a thatch)
export function strawMap({ base = [0.86, 0.68, 0.32], seed = 15, N = 512 } = {}) {
  return once(`straw:${base}:${seed}:${N}`, () => texOf(canvas(N, N, (g, w, h) => {
    const r = rng(seed); g.fillStyle = css(base, 0.7); g.fillRect(0, 0, w, h); g.lineCap = 'round';
    for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, l = 18 + 40 * r(), k = [0.75, 0.95, 1.1, 1.25][Math.floor(r() * 4)], a = (r() - 0.5) * 0.5;
      wrap(w, h, x, y, l + 4, (X, Y) => { g.strokeStyle = css(base, k, 0.9); g.lineWidth = 1.5 + 1.5 * r(); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.sin(a) * l, Y + Math.cos(a) * l); g.stroke(); }); }
  })));
}
// leaves: overlapping inked leaf clumps in a few greens (a bush, a tree crown, a hedge)
export function leafMap({ base = [0.3, 0.5, 0.22], seed = 17, N = 512 } = {}) {
  return once(`leaf:${base}:${seed}:${N}`, () => texOf(canvas(N, N, (g, w, h) => {
    const r = rng(seed); g.fillStyle = css(base, 0.62); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { const x = r() * w, y = r() * h, s = 10 + 16 * r(), k = [0.8, 0.95, 1.1, 1.3][Math.floor(r() * 4)];
      wrap(w, h, x, y, s * 1.4, (X, Y) => { g.fillStyle = css(base, k); g.strokeStyle = css(INK, 0.8, 0.55); g.lineWidth = 1.4;
        g.beginPath(); g.moveTo(X - s, Y); g.quadraticCurveTo(X - s * 0.3, Y - s * 0.9, X + s, Y - s * 0.2); g.quadraticCurveTo(X + s * 0.2, Y + s * 0.6, X - s, Y); g.fill(); g.stroke(); }); }
  })));
}
// plaster with a few stains (a house wall); timber is geometry, not paint
export function plasterMap({ base = [0.95, 0.9, 0.82], seed = 19, N = 256 } = {}) {
  return once(`plaster:${base}:${seed}:${N}`, () => texOf(canvas(N, N, (g, w, h) => {
    const r = rng(seed); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(base, 1.04)); gr.addColorStop(1, css(base, 0.9)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, s = 8 + 30 * r(); wrap(w, h, x, y, s * 2, (X, Y) => { g.fillStyle = css(base, r() > 0.5 ? 1.08 : 0.88, 0.25); g.beginPath(); g.ellipse(X, Y, s * 1.4, s, 0, 0, 7); g.fill(); }); }
  })));
}
// a soft round glow (a sun's halo, a moon's, a lamp's): white centre to clear, colour by the material
export function glowMap(N = 256, k = 2.2) {
  return once(`glow:${N}:${k}`, () => texOf(canvas(N, N, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (let i = 0; i <= 10; i++) { const t = i / 10; gr.addColorStop(t, `rgba(255,255,255,${Math.pow(1 - t, k).toFixed(3)})`); } g.fillStyle = gr; g.fillRect(0, 0, w, h); }), { repeat: false }));
}

// ---------------------------------------------------------------- materials (the kit's toon takes them: createStage toonifies an opaque standard material)
const MATS = new Map();
// a painted material: the map's colour as drawn (white base), its relief if given; o.color tints, o.repeat tiles
export function paintMat(key, map, { normal = null, repeat = null, rough = 0.85, color = [1, 1, 1], side = THREE.FrontSide, vertexColors = false, normalScale = 1, glow = 0, fog = true } = {}) {
  const k = `${key}:${repeat}:${color}:${side}:${vertexColors}:${glow}:${fog}`; if (MATS.has(k)) return MATS.get(k);
  const rp = t => { if (!t || !repeat) return t; const c = t.clone(); c.needsUpdate = true; c.repeat.set(...repeat); return c; };
  const m = new THREE.MeshStandardMaterial({ map: rp(map), normalMap: rp(normal), roughness: rough, metalness: 0, side, vertexColors, color: new THREE.Color().setRGB(...color, THREE.SRGBColorSpace) });
  if (normal) m.normalScale.set(normalScale, normalScale);
  m.fog = fog;   // a far piece (a range, a castle on the horizon) paints its own aerial depth instead of the act's haze
  if (glow) { m.emissive = m.color.clone().multiplyScalar(glow); m.emissiveMap = m.map; }   // a backlit or far piece keeps its painted colour in shade
  m.userData.a1 = true; MATS.set(k, m); return m;
}
// a self-lit material (a sun, a moon, a lit window, a flame): never shaded, never inked
export function glowMat(c, k = 1, { map = null, additive = false, opacity = 1 } = {}) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...c, THREE.SRGBColorSpace).multiplyScalar(k), map, transparent: additive || opacity < 1 || !!map, opacity,
    depthWrite: !(additive || map), blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false, toneMapped: true });
  m.userData.noToon = true; m.userData.light = true; m.userData.a1 = true; return m;
}
// no ink and no prepass on a mesh (glows, cards, halos)
export const bare = o => { o.traverse(x => { if (x.isMesh) Object.assign(x.userData, { noInk: true, noPrepass: true }); }); return o; };
