// rick-remix Set3 (p1q set3, 01/12): rebuild everything but the people on SH020, SH110 and SH180, opt-in by ?try=SET3:<way>.
//   a  CC0 textured props: Poly Haven models and photo textures, two Quaternius dragons (set3/cc0/, LICENSES.json there)
//   b  Blender-modelled detailed props: set3/blend/*.glb from set3/tools/model.py (headless Blender), flat painted colours
//   c  hand-painted textures: canvas-painted, inked maps (this file) on the shared code shapes
// The layout, light and camera are the same for the three ways (WORLD.md); only where the props and surfaces come from changes.
// Off (no SET3 flag) nothing here runs: set.js builds the b1a places.
import * as THREE from 'three';
import { tex, rng } from '/styles/stick-man/kit/sets/kit.js';
import { loadGlb } from '/styles/stick-man/kit/sets/glb.js';
import { clone as skelClone } from 'three/addons/utils/SkeletonUtils.js';   // a skinned CC0 model keeps its own bones
import { paintStone } from '/films/rick-remix/fixes.js';

const QS = new URLSearchParams(globalThis.location?.search || '');
export const WAY = (QS.get('try') || '').split(',').map(x => x.split(':')).find(([k]) => k === 'SET3')?.[1] || globalThis.RR_SET3 || null;   // RR_SET3: films/rick-set3c
const HERE = '/films/rick-remix/set3';
const DEG = Math.PI / 180;

// ---------------------------------------------------------------- shared helpers
const rgb = (c, k = 1, a = 1) => `rgba(${Math.round(255 * Math.min(1, c[0] * k))},${Math.round(255 * Math.min(1, c[1] * k))},${Math.round(255 * Math.min(1, c[2] * k))},${a})`;
// UVs of any geometry from its x/y extent (an extruded shape: the face reads the whole map once)
function normUV(geo) {
  geo.computeBoundingBox(); const b = geo.boundingBox, p = geo.attributes.position, uv = new Float32Array(p.count * 2), w = b.max.x - b.min.x || 1, h = b.max.y - b.min.y || 1;
  for (let i = 0; i < p.count; i++) { uv[2 * i] = (p.getX(i) - b.min.x) / w; uv[2 * i + 1] = (p.getY(i) - b.min.y) / h; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
// a shape drawn in Blender x (right) / z (up), extruded `depth` toward the camera (-y) from its back face at y
function ext(K, shape, depth, m, at, { parent = K.root, bevel = 0 } = {}) {
  const geo = normUV(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 24 }));
  const x = new THREE.Mesh(geo, m); x.position.copy(K.B(at[0], at[1], at[2])); return K.add(x, parent);
}
const mesh = (K, geo, m, at, { parent = K.root, rotX = 0, rotY = 0, rotZ = 0, s = [1, 1, 1] } = {}) => { const x = new THREE.Mesh(geo, m); x.position.copy(K.B(...at)); x.rotation.set(rotX, rotY, rotZ); x.scale.set(...s); return K.add(x, parent); };
// shapes
function archShape(w, h, { pointed = false, x0 = 0, z0 = 0 } = {}) {   // a round (or pointed) arch: width w, total height h
  const s = new THREE.Shape(), r = w / 2, hs = h - r; s.moveTo(x0 - r, z0); s.lineTo(x0 + r, z0); s.lineTo(x0 + r, z0 + hs);
  if (pointed) s.quadraticCurveTo(x0 + r, z0 + hs + r * 0.8, x0, z0 + h); else s.absarc(x0, z0 + hs, r, 0, Math.PI, false);
  if (pointed) s.quadraticCurveTo(x0 - r, z0 + hs + r * 0.8, x0 - r, z0 + hs); s.lineTo(x0 - r, z0); return s;
}
function gableShape(w, h, peak) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(0, h + peak); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0); return s; }
function shieldShape(w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, h); s.lineTo(w / 2, h); s.lineTo(w / 2, h * 0.45); s.quadraticCurveTo(w / 2, h * 0.05, 0, 0); s.quadraticCurveTo(-w / 2, h * 0.05, -w / 2, h * 0.45); s.lineTo(-w / 2, h); return s; }
const loadTex = async (url, repeat) => { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; };
const cloneT = (t, repeat) => { const c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(...repeat); return c; };

// ---------------------------------------------------------------- way c: hand-painted maps (ink line, flat tone, a soft shade, dabs of light)
const INK = 'rgba(48,24,26,0.85)';
function strokes(g, w, h, r, n, a, len, light = [255, 248, 230], dark = [40, 25, 15]) {
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, l = len * (0.5 + r()), ang = (r() - 0.5) * 0.6, c = r() > 0.5 ? light : dark;
    g.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${a * r()})`; g.lineWidth = 2 + r() * 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (r() - 0.5) * 6, x + l * Math.cos(ang), y + l * Math.sin(ang)); g.stroke(); }
}
function fleur(g, x, y, s, fill, ink) {   // a fleur-de-lis glyph, centre (x, y), height s
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.fillStyle = fill; g.strokeStyle = ink; g.lineWidth = 6;
  g.beginPath(); g.moveTo(0, -50); g.bezierCurveTo(16, -30, 14, -8, 0, 8); g.bezierCurveTo(-14, -8, -16, -30, 0, -50); g.fill(); g.stroke();
  for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 4, 4); g.bezierCurveTo(sx * 20, -24, sx * 52, -16, sx * 40, 12); g.bezierCurveTo(sx * 34, 2, sx * 22, 2, sx * 14, 16); g.closePath(); g.fill(); g.stroke(); }
  g.fillRect(-24, 12, 48, 10); g.strokeRect(-24, 12, 48, 10);
  g.beginPath(); g.moveTo(-6, 22); g.lineTo(6, 22); g.lineTo(0, 46); g.closePath(); g.fill(); g.stroke(); g.restore();
}
const PAINT = {
  // button-tufted velvet: a diamond grid, each cell lit at its centre, ink seams, a gold button at each crossing
  quilt: (c = [0.62, 0.1, 0.1], { cells = 8 } = {}) => tex(1024, 1024, (g, w, h) => {
    const r = rng(4), d = w / cells; g.fillStyle = rgb(c, 0.7); g.fillRect(0, 0, w, h);
    for (let j = -1; j <= cells * 2 + 1; j++) for (let i = -1; i <= cells + 1; i++) { const x = i * d + (j % 2) * d / 2, y = j * d / 2;
      const gr = g.createRadialGradient(x - d * 0.08, y - d * 0.1, 2, x, y, d * 0.62); gr.addColorStop(0, rgb(c, 1.5)); gr.addColorStop(0.55, rgb(c, 1.0)); gr.addColorStop(1, rgb(c, 0.55));
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, y - d / 2); g.lineTo(x + d / 2, y); g.lineTo(x, y + d / 2); g.lineTo(x - d / 2, y); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(40,6,10,0.75)'; g.lineWidth = 3; for (let k = -cells; k <= cells * 2; k++) { g.beginPath(); g.moveTo(k * d, 0); g.lineTo(k * d + h, h); g.stroke(); g.beginPath(); g.moveTo(k * d, 0); g.lineTo(k * d - h, h); g.stroke(); }
    for (let j = 0; j <= cells * 2; j++) for (let i = 0; i <= cells; i++) { const x = i * d + (j % 2) * d / 2, y = j * d / 2; g.fillStyle = '#e8c46a'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,250,220,0.9)'; g.beginPath(); g.arc(x - 2, y - 2, 2, 0, 7); g.fill(); }
    strokes(g, w, h, r, 80, 0.06, 30);
  }),
  // a red wall hanging: a thin gold lattice and a gold fleur-de-lis in every diamond
  fleurs: (c = [0.5, 0.06, 0.07], { n = 6 } = {}) => tex(1024, 1024, (g, w, h) => {
    const r = rng(8), d = w / n; g.fillStyle = rgb(c); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(20,0,0,${0.08 * r()})`; g.fillRect(r() * w, 0, 8 + 30 * r(), h); }
    g.strokeStyle = 'rgba(214,160,72,0.55)'; g.lineWidth = 3; for (let k = -n; k <= 2 * n; k++) { g.beginPath(); g.moveTo(k * d, 0); g.lineTo(k * d + h, h); g.stroke(); g.beginPath(); g.moveTo(k * d, 0); g.lineTo(k * d - h, h); g.stroke(); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) fleur(g, i * d + d / 2, j * d + d / 2, d * 0.5, '#d9a441', 'rgba(70,20,10,0.9)');
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { g.fillStyle = '#e6b85a'; g.beginPath(); g.arc(i * d, j * d, 5, 0, 7); g.fill(); }
  }),
  // the throne carpet: blue field, a red border with a gold diamond chain, a red medallion
  carpet: () => tex(512, 1024, (g, w, h) => {
    g.fillStyle = '#7a1a1e'; g.fillRect(0, 0, w, h); const b = 70; g.fillStyle = '#20356e'; g.fillRect(b, b, w - 2 * b, h - 2 * b);
    g.strokeStyle = '#d6a64a'; g.lineWidth = 5; g.strokeRect(b - 10, b - 10, w - 2 * b + 20, h - 2 * b + 20); g.strokeRect(12, 12, w - 24, h - 24);
    for (let y = 40; y < h; y += 60) for (const x of [35, w - 35]) { g.fillStyle = '#e2b55a'; g.beginPath(); g.moveTo(x, y - 20); g.lineTo(x + 16, y); g.lineTo(x, y + 20); g.lineTo(x - 16, y); g.closePath(); g.fill(); g.fillStyle = '#7a1a1e'; g.fillRect(x - 4, y - 4, 8, 8); }
    for (let y = b + 60; y < h - b; y += 120) for (let x = b + 60; x < w - b; x += 120) { g.strokeStyle = 'rgba(120,150,220,0.45)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y - 40); g.lineTo(x + 40, y); g.lineTo(x, y + 40); g.lineTo(x - 40, y); g.closePath(); g.stroke(); }
    const cx = w / 2, cy = h * 0.3; g.fillStyle = '#8e1f22'; g.strokeStyle = '#d6a64a'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy - 120); g.lineTo(cx + 120, cy); g.lineTo(cx, cy + 120); g.lineTo(cx - 120, cy); g.closePath(); g.fill(); g.stroke();
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.fillStyle = '#c23a34'; g.beginPath(); g.ellipse(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34, 30, 18, a, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); }
    g.fillStyle = '#e2b55a'; g.beginPath(); g.arc(cx, cy, 16, 0, 7); g.fill();
  }),
  // gold leaf: warm gold, a pale highlight band, ink edge line, small engraved scrolls
  gold: (c = [0.84, 0.62, 0.22]) => tex(512, 512, (g, w, h) => {
    const r = rng(12), gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, rgb(c, 1.15)); gr.addColorStop(0.45, rgb(c, 0.95)); gr.addColorStop(1, rgb(c, 0.7)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(110,62,16,0.55)'; g.lineWidth = 3; for (let i = 0; i < 14; i++) { const x = r() * w, y = r() * h, s = 14 + 20 * r(); g.beginPath(); g.arc(x, y, s, 0, 4.4); g.stroke(); g.beginPath(); g.arc(x + s * 1.2, y, s * 0.6, 3, 7); g.stroke(); }
    g.fillStyle = 'rgba(255,246,190,0.55)'; for (let i = 0; i < 30; i++) { g.beginPath(); g.ellipse(r() * w, r() * h, 3 + 8 * r(), 2 + 3 * r(), r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(0, 0, w, h);
  }),
  // gold dragon scales: rows of overlapping scales, each lit at the top, an ink rim, a glint
  scales: (c = [0.82, 0.58, 0.16]) => tex(1024, 1024, (g, w, h) => {
    const s = 110, r = rng(3); g.fillStyle = rgb(c, 0.55); g.fillRect(0, 0, w, h);
    for (let j = 0; j < h / (s * 0.6) + 2; j++) for (let i = -1; i < w / s + 1; i++) { const x = i * s + (j % 2) * s / 2, y = j * s * 0.6;
      const gr = g.createRadialGradient(x, y - s * 0.2, 1, x, y, s * 0.75); gr.addColorStop(0, rgb(c, 1.35)); gr.addColorStop(0.6, rgb(c, 0.95)); gr.addColorStop(1, rgb(c, 0.6));
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, s * 0.58, 0, Math.PI); g.lineTo(x - s * 0.58, y - s * 0.3); g.lineTo(x + s * 0.58, y - s * 0.3); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(80,40,10,0.85)'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, s * 0.58, 0.1, Math.PI - 0.1); g.stroke();
      if (r() < 0.3) { g.fillStyle = 'rgba(255,252,220,0.9)'; g.beginPath(); g.ellipse(x - s * 0.12, y + s * 0.12, s * 0.12, s * 0.05, -0.4, 0, 7); g.fill(); } }
  }),
  // blue-violet night stone: blocks with their own tone, ink edges, a cool lit top
  stoneNight: () => paintStone([0.4, 0.4, 0.7], { rows: 10, cols: 5, seed: 12 }),
  stoneHall: () => paintStone([0.72, 0.7, 0.72], { rows: 10, cols: 5, seed: 13 }),
  // the road: lavender dirt, two dark cart ruts, scattered inked pebbles
  road: () => tex(512, 1024, (g, w, h) => {
    const r = rng(19); g.fillStyle = '#8a88b8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = r() > 0.5 ? 'rgba(230,220,255,0.10)' : 'rgba(40,36,80,0.12)'; g.beginPath(); g.ellipse(r() * w, r() * h, 40 + 60 * r(), 10 + 20 * r(), r() * 0.4, 0, 7); g.fill(); }
    for (const x of [0.32, 0.68]) { g.strokeStyle = 'rgba(52,46,98,0.75)'; g.lineWidth = 14; g.beginPath(); g.moveTo(x * w, 0); for (let y = 0; y <= h; y += 64) g.lineTo(x * w + Math.sin(y / 90) * 6, y); g.stroke(); g.strokeStyle = 'rgba(200,195,240,0.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x * w + 10, 0); for (let y = 0; y <= h; y += 64) g.lineTo(x * w + 10 + Math.sin(y / 90) * 6, y); g.stroke(); }
    for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, s = 3 + 7 * r(); g.fillStyle = `rgb(${150 + 60 * r()},${148 + 55 * r()},${200 + 40 * r()})`; g.strokeStyle = 'rgba(40,34,80,0.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, s, s * 0.6, r() * 3, 0, 7); g.fill(); g.stroke(); }
  }),
  grass: () => tex(512, 512, (g, w, h) => {
    const r = rng(23); g.fillStyle = '#2c4a63'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h; g.strokeStyle = r() > 0.5 ? 'rgba(90,140,150,0.8)' : 'rgba(20,40,60,0.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y - 10 - 12 * r()); g.stroke(); }
  }),
  slate: (c = [0.28, 0.3, 0.55]) => tex(512, 512, (g, w, h) => {
    const r = rng(29), sw = 32, sh = 24; g.fillStyle = rgb(c, 0.7); g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += sh) for (let x = ((y / sh) % 2) * sw / 2 - sw; x < w; x += sw) { g.fillStyle = rgb(c, 0.85 + 0.3 * r()); g.strokeStyle = 'rgba(20,18,45,0.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + sw, y); g.lineTo(x + sw, y + sh * 0.7); g.quadraticCurveTo(x + sw / 2, y + sh * 1.1, x, y + sh * 0.7); g.closePath(); g.fill(); g.stroke(); }
  }),
  wood: (c = [0.42, 0.26, 0.14]) => tex(256, 512, (g, w, h) => {
    const r = rng(31); g.fillStyle = rgb(c); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const x = r() * w; g.strokeStyle = `rgba(30,15,6,${0.2 + 0.4 * r()})`; g.lineWidth = 1 + 2 * r(); g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y / 40 + i) * 4, y); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
  }),
  hay: () => tex(512, 512, (g, w, h) => {
    const r = rng(37); g.fillStyle = '#b8903a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1200; i++) { const x = r() * w, y = r() * h, l = 10 + 26 * r(), a = -0.6 + (r() - 0.5) * 0.6; g.strokeStyle = r() > 0.4 ? 'rgba(236,200,110,0.8)' : 'rgba(110,76,24,0.7)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * Math.cos(a), y + l * Math.sin(a)); g.stroke(); }
  }),
  bush: () => tex(512, 512, (g, w, h) => {
    const r = rng(41); g.fillStyle = '#1f3b3c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) { const x = r() * w, y = r() * h, s = 14 + 18 * r(); g.fillStyle = r() > 0.5 ? '#3d6a5c' : '#2b5048'; g.strokeStyle = 'rgba(10,25,25,0.85)'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, s, Math.PI * 1.05, Math.PI * 1.95); g.quadraticCurveTo(x + s, y + s * 0.4, x, y + s * 0.3); g.quadraticCurveTo(x - s, y + s * 0.4, x - s, y); g.fill(); g.stroke(); }
  }),
  banner: (c = [0.62, 0.08, 0.1]) => tex(256, 512, (g, w, h) => {
    g.fillStyle = rgb(c); g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = 0; x < w; x += 40) g.fillRect(x, 0, 14, h);
    g.strokeStyle = '#d9a441'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#e0b04c'; g.strokeStyle = INK; g.lineWidth = 3;
    g.beginPath(); g.moveTo(w / 2, h * 0.25); g.lineTo(w * 0.72, h * 0.4); g.lineTo(w / 2, h * 0.55); g.lineTo(w * 0.28, h * 0.4); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.arc(w / 2, h * 0.7, 20, 0, 7); g.fill(); g.stroke();
  }),
  // the blue shield with a gold dragon rampant (a few ink strokes)
  crest: () => tex(256, 320, (g, w, h) => {
    g.fillStyle = '#2b5fb8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e0b04c'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
    g.strokeStyle = '#f0c75a'; g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); g.moveTo(w * 0.35, h * 0.82); g.bezierCurveTo(w * 0.2, h * 0.55, w * 0.75, h * 0.6, w * 0.6, h * 0.35); g.quadraticCurveTo(w * 0.5, h * 0.2, w * 0.68, h * 0.18); g.stroke();
    g.lineWidth = 10; g.beginPath(); g.moveTo(w * 0.5, h * 0.55); g.lineTo(w * 0.78, h * 0.5); g.moveTo(w * 0.45, h * 0.7); g.lineTo(w * 0.72, h * 0.8); g.stroke();
    g.fillStyle = '#7a1a1e'; g.beginPath(); g.arc(w * 0.66, h * 0.2, 5, 0, 7); g.fill();
  }),
  // town far behind the wall: steep slate roofs and lit windows, painted flat on a card
  town: () => tex(2048, 512, (g, w, h) => {
    const r = rng(43); g.clearRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const x = r() * w, bw = 70 + 90 * r(), bh = 90 + 160 * r(), y = h - bh; g.fillStyle = `rgb(${70 + 20 * r()},${70 + 20 * r()},${130 + 30 * r()})`; g.strokeStyle = 'rgba(20,18,50,0.9)'; g.lineWidth = 4; g.fillRect(x, y, bw, bh); g.strokeRect(x, y, bw, bh);
      g.fillStyle = `rgb(${40 + 15 * r()},${48 + 15 * r()},${100 + 20 * r()})`; g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x + bw / 2, y - 60 - 80 * r()); g.lineTo(x + bw + 8, y); g.closePath(); g.fill(); g.stroke();
      for (let k = 0; k < 2; k++) { if (r() < 0.6) { g.fillStyle = '#ffb45a'; g.fillRect(x + 14 + k * (bw - 40), y + 24 + 30 * r(), 14, 20); g.strokeRect(x + 14 + k * (bw - 40), y + 24, 14, 20); } } }
  }),
};

// ---------------------------------------------------------------- materials per way
async function mats(K, way) {
  const flat = (c, rough = 0.7, o = {}) => K.mat(c, rough, o);
  if (way === 'c') return {
    stoneHall: flat([1, 1, 1], 0.9, { map: PAINT.stoneHall(), repeat: [3, 3] }), stoneNight: flat([1, 1, 1], 0.9, { map: PAINT.stoneNight(), repeat: [6, 2] }),
    tower: flat([1, 1, 1], 0.9, { map: PAINT.stoneNight(), repeat: [2, 4] }),
    quilt: flat([1, 1, 1], 0.8, { map: PAINT.quilt() }), fleurs: flat([1, 1, 1], 0.85, { map: PAINT.fleurs(), repeat: [3, 3] }), carpet: flat([1, 1, 1], 0.9, { map: PAINT.carpet() }),
    gold: flat([1, 1, 1], 0.35, { map: PAINT.gold(), metal: 0.3 }), velvet: flat([0.66, 0.1, 0.1], 0.8), scales: flat([1, 1, 1], 0.3, { map: PAINT.scales(), repeat: [1, 1], metal: 0.4 }),
    road: flat([1, 1, 1], 0.95, { map: PAINT.road() }), grass: flat([1, 1, 1], 0.95, { map: PAINT.grass(), repeat: [6, 6] }), slate: flat([1, 1, 1], 0.8, { map: PAINT.slate(), repeat: [2, 2] }),
    wood: flat([1, 1, 1], 0.7, { map: PAINT.wood() }), hay: flat([1, 1, 1], 0.95, { map: PAINT.hay(), repeat: [2, 2] }), bush: flat([1, 1, 1], 0.9, { map: PAINT.bush() }),
    banner: flat([1, 1, 1], 0.85, { map: PAINT.banner() }), crest: flat([1, 1, 1], 0.6, { map: PAINT.crest() }), floor: flat([1, 1, 1], 0.8, { map: PAINT.stoneHall(), repeat: [6, 6] }),
    iron: flat([0.16, 0.12, 0.12], 0.6), mouth: flat([0.42, 0.06, 0.07], 0.7), teeth: flat([0.96, 0.94, 0.88], 0.4), eye: flat([0.2, 0.08, 0.05], 0.4), ball: flat([0.7, 0.42, 0.14], 0.25, { metal: 0.8 }),
    town: PAINT.town(),
  };
  if (way === 'a') {
    const T = n => `${HERE}/cc0/tex/${n}_diff_1k.jpg`;
    const [brick, slates, velvet, jacq, roof, cobble, dirt, grass, wood, marble, fabric, metal] = await Promise.all(['castle_brick_07', 'castle_wall_slates', 'velour_velvet', 'quatrefoil_jacquard_fabric', 'roof_slates_02', 'cobblestone_floor_01', 'stony_dirt_path', 'sparse_grass', 'medieval_wood', 'marble_tiles', 'fabric_pattern_07', 'rusty_metal_02'].map(n => loadTex(T(n))));
    return {
      stoneHall: flat([0.95, 0.92, 0.9], 0.9, { map: cloneT(slates, [3, 3]) }), stoneNight: flat([0.62, 0.62, 0.95], 0.9, { map: cloneT(slates, [12, 2]) }), tower: flat([0.62, 0.62, 0.95], 0.9, { map: cloneT(slates, [2, 5]) }),
      quilt: flat([0.95, 0.25, 0.25], 0.8, { map: cloneT(velvet, [2, 2]) }), fleurs: flat([0.9, 0.25, 0.22], 0.85, { map: cloneT(jacq, [8, 8]) }), carpet: flat([0.5, 0.62, 1.3], 0.9, { map: cloneT(fabric, [2, 4]) }),
      gold: flat([1.0, 0.72, 0.3], 0.35, { map: cloneT(metal, [1, 1]), metal: 0.7 }), velvet: flat([0.95, 0.25, 0.25], 0.8, { map: cloneT(velvet, [1, 1]) }), scales: flat([1.0, 0.75, 0.3], 0.35, { metal: 0.8 }),
      road: flat([1.0, 0.95, 1.3], 0.95, { map: cloneT(dirt, [1, 3]) }), grass: flat([0.45, 0.6, 0.8], 0.95, { map: cloneT(grass, [6, 6]) }), slate: flat([0.55, 0.6, 1.0], 0.8, { map: cloneT(roof, [2, 2]) }),
      wood: flat([0.8, 0.65, 0.55], 0.7, { map: cloneT(wood, [1, 1]) }), hay: flat([0.85, 0.65, 0.3], 0.95, { map: cloneT(grass, [2, 2]) }), bush: flat([0.3, 0.5, 0.45], 0.9),
      banner: flat([0.85, 0.2, 0.2], 0.85, { map: cloneT(jacq, [1, 2]) }), crest: flat([0.25, 0.45, 0.9], 0.6), floor: flat([0.8, 0.78, 0.76], 0.6, { map: cloneT(marble, [6, 6]) }),
      iron: flat([0.16, 0.12, 0.12], 0.6), mouth: flat([0.42, 0.06, 0.07], 0.7), teeth: flat([0.96, 0.94, 0.88], 0.4), eye: flat([0.2, 0.08, 0.05], 0.4), ball: flat([0.7, 0.42, 0.14], 0.25, { metal: 0.8 }),
      town: PAINT.town(), cobble: flat([0.7, 0.7, 1.0], 0.9, { map: cloneT(cobble, [4, 4]) }),
    };
  }
  // b: the Blender pieces carry their own detail; the surfaces between them are flat painted colours (no maps)
  return {
    stoneHall: flat([0.66, 0.64, 0.66], 0.9), stoneNight: flat([0.5, 0.5, 0.78], 0.9), tower: flat([0.5, 0.5, 0.78], 0.9), quilt: flat([0.62, 0.1, 0.1], 0.8), fleurs: flat([0.5, 0.07, 0.08], 0.85),
    carpet: flat([0.14, 0.22, 0.5], 0.9), gold: flat([0.85, 0.62, 0.22], 0.35, { metal: 0.5 }), velvet: flat([0.66, 0.1, 0.1], 0.8), scales: flat([0.86, 0.66, 0.24], 0.3, { metal: 0.6 }),
    road: flat([0.54, 0.53, 0.72], 0.95), grass: flat([0.17, 0.29, 0.39], 0.95), slate: flat([0.28, 0.3, 0.55], 0.8), wood: flat([0.42, 0.26, 0.14], 0.7), hay: flat([0.72, 0.56, 0.23], 0.95),
    bush: flat([0.2, 0.36, 0.33], 0.9), banner: flat([0.62, 0.08, 0.1], 0.85), crest: flat([0.17, 0.37, 0.72], 0.6), floor: flat([0.62, 0.6, 0.6], 0.8),
    iron: flat([0.16, 0.12, 0.12], 0.6), mouth: flat([0.42, 0.06, 0.07], 0.7), teeth: flat([0.96, 0.94, 0.88], 0.4), eye: flat([0.2, 0.08, 0.05], 0.4), ball: flat([0.7, 0.42, 0.14], 0.25, { metal: 0.8 }),
    town: PAINT.town(),
  };
}
// a glTF piece placed in Blender metres, scaled to a height (m) or by a factor, yaw in degrees about z
// raw: the piece was modelled in place (film metres), so it is not re-centred
async function piece(K, url, at, { h = null, s = 1, yaw = 0, parent = K.root, tint = null, raw = false } = {}) {
  const src = await loadGlb(url), g = skelClone(src); const wrap = new THREE.Group(); wrap.add(g);
  const box = new THREE.Box3().setFromObject(g), size = box.getSize(new THREE.Vector3()), k = h ? h / size.y : s;
  if (!raw) g.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2); wrap.scale.setScalar(k); wrap.position.copy(K.B(...at)); wrap.rotation.y = yaw * DEG;
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (tint && o.material?.color) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(...tint)); } } });
  parent.add(wrap); return wrap;
}

// ---------------------------------------------------------------- SH020: the hero dragon head (snout along local +x, y up)
function dragonHead(K, M, parent) {
  const g = new THREE.Group(); parent.add(g); const S = (geo, m, p, sc = [1, 1, 1], rot = [0, 0, 0], par = g) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); x.scale.set(...sc); x.rotation.set(...rot); x.castShadow = true; par.add(x); return x; };
  const sph = (r, a = 28) => new THREE.SphereGeometry(r, a, Math.round(a * 0.7));
  // a sphere that narrows toward +x (a snout): y and z shrink by k from its back to its tip
  const taper = (r, k, a = 32) => { const geo = sph(r, a), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getX(i) / r + 1) / 2, f = 1 - k * t; p.setY(i, p.getY(i) * f); p.setZ(i, p.getZ(i) * f); } geo.computeVertexNormals(); return geo; };
  S(sph(0.2), M.scales, [0.0, 0.1, 0], [1.25, 0.9, 1.0]);                         // cranium
  S(taper(0.22, 0.4), M.scales, [0.36, 0.06, 0], [1.6, 0.5, 0.62]);               // upper snout, narrowing to the nose
  S(sph(0.09), M.scales, [0.66, 0.06, 0], [1.0, 0.8, 1.35]);                      // nose pad
  for (const z of [-1, 1]) { S(sph(0.034, 14), M.eye, [0.73, 0.1, z * 0.055], [0.5, 1, 1]);   // nostrils
    S(taper(0.09, 0.5), M.scales, [0.12, 0.2, z * 0.1], [1.7, 0.6, 0.7], [0, 0, -0.15]);   // brow ridges over the eyes
    S(sph(0.03, 14), M.eye, [0.2, 0.14, z * 0.15], [1.2, 0.6, 0.6]); }
  const jaw = new THREE.Group(); jaw.position.set(-0.02, -0.03, 0); jaw.rotation.z = -0.5; g.add(jaw);
  S(taper(0.2, 0.45), M.scales, [0.3, -0.06, 0], [1.55, 0.3, 0.5], [0, 0, 0], jaw);
  S(sph(0.12), M.mouth, [0.3, -0.01, 0], [2.1, 0.32, 0.62], [0, 0, 0], jaw);
  S(sph(0.14), M.mouth, [0.28, -0.04, 0], [2.0, 0.5, 0.62]);                      // the mouth between the jaws
  const tooth = (L, r) => new THREE.ConeGeometry(r, L, 10);
  for (let t = 0; t < 6; t++) for (const z of [-1, 1]) { const x = 0.14 + 0.085 * t, zz = z * (0.115 - 0.012 * t), L = t === 5 ? 0.1 : 0.05 + 0.01 * (t % 2);
    S(tooth(L, 0.016), M.teeth, [x, -0.04 - L / 2, zz], [1, 1, 1], [Math.PI, 0, 0]);
    S(tooth(L * 0.9, 0.014), M.teeth, [x + 0.02, 0.0 + L * 0.45, zz * 0.92], [1, 1, 1], [0, 0, 0], jaw); }
  for (const z of [-1, 1]) { const horn = S(new THREE.ConeGeometry(0.05, 0.55, 14), M.gold, [-0.22, 0.32, z * 0.12], [1, 1, 1], [z * 0.15, 0, 1.15]); horn.castShadow = true; }
  for (let k = 0; k < 3; k++) S(new THREE.ConeGeometry(0.03, 0.14, 10), M.gold, [-0.02 - 0.12 * k, 0.29 - 0.02 * k, 0], [1, 1, 1], [0, 0, 0.35]);
  S(new THREE.CylinderGeometry(0.18, 0.22, 0.6, 24), M.scales, [-0.32, 0.1, 0], [1, 1, 1], [0, 0, 1.25]);   // the neck into the jar
  const ball = S(sph(0.095, 32), M.ball, [0.46, -0.1, 0]);
  return { g, ball };
}

// ---------------------------------------------------------------- SH110: the throne end of the hall (throne at [0, ty])
async function throneEnd(K, M, way, ty) {
  if (way === 'b') { await piece(K, `${HERE}/blend/throne.glb`, [0, 0, 0], { raw: true }); }
  else {
    const tb = ty + 0.55;   // the back plate's back face
    ext(K, gableShape(2.3, 2.95, 0.85), 0.14, M.gold, [0, tb, 0]);                                           // the gold back plate with its peak
    ext(K, archShape(1.62, 2.3, { z0: 0.85 }), 0.06, M.quilt, [0, tb - 0.14, 0]);                            // the red quilted arch
    const ring = new THREE.Shape(); ring.absarc(0, 3.25, 0.24, 0, Math.PI * 2, false); const hole = new THREE.Path(); hole.absarc(0, 3.25, 0.15, 0, Math.PI * 2, true); ring.holes.push(hole);
    ext(K, ring, 0.05, M.gold, [0, tb - 0.14, 0]); mesh(K, new THREE.CircleGeometry(0.15, 24), M.iron, [0, tb - 0.15, 3.25], { rotX: 0 });
    ext(K, shieldShape(0.42, 0.5), 0.04, M.crest, [0, tb - 0.2, 2.4]);                                        // the blue crest
    for (const sx of [-1, 1]) {
      K.box([sx * 1.02 - 0.13, ty + 0.25, 0], [sx * 1.02 + 0.13, ty + 0.55, 3.0], M.gold);                     // the side posts
      K.cyl([sx * 1.02, ty + 0.4, 3.35], 0.17, 0.7, M.gold, { r2: 0.0, seg: 4 }); K.sphere([sx * 1.02, ty + 0.4, 3.72], 0.05, M.gold);
      K.cyl([sx * 1.02, ty + 0.4, 3.04], 0.19, 0.08, M.gold, { seg: 4 });
      K.box([sx * 1.02 - 0.1, ty - 0.55, 0.3], [sx * 1.02 + 0.1, ty - 0.35, 1.05], M.gold);                     // arm posts
      K.box([sx * 1.02 - 0.08, ty - 0.55, 0.95], [sx * 1.02 + 0.08, ty + 0.3, 1.05], M.gold);                   // arm rails
    }
    K.box([-0.9, ty - 0.45, 0.3], [0.9, ty + 0.4, 0.62], M.gold); K.box([-0.85, ty - 0.5, 0.62], [0.85, ty + 0.4, 0.82], M.velvet, { r: 0.06 });   // seat
    K.box([-1.3, ty - 0.75, 0], [1.3, ty + 0.6, 0.3], M.gold);                                                // the step
    if (way === 'a') {
      for (const sx of [-1, 1]) await piece(K, `${HERE}/cc0/models/lion_head/lion_head.gltf`, [sx * 1.02, ty - 0.45, 1.05], { h: 0.3, yaw: 0 });
      await piece(K, `${HERE}/cc0/models/brass_goblets/brass_goblets.gltf`, [-1.02, ty - 0.2, 1.05], { h: 0.22 });
    } else {
      for (const sx of [-1, 1]) { K.sphere([sx * 1.02, ty - 0.45, 1.2], 0.13, M.gold, { sz: 1.1 }); K.sphere([sx * 1.02, ty - 0.55, 1.2], 0.06, M.gold); }
      K.lathe([-1.02, ty - 0.2, 1.05], [[0, 0], [0.06, 0], [0.02, 0.03], [0.015, 0.1], [0.07, 0.14], [0.08, 0.22], [0.07, 0.22], [0.0, 0.16]], M.gold);
    }
  }
  // the wall behind: the red fleur-de-lis hanging framed in gold, grey stone either side, curtains at the edges
  K.box([-3.0, ty + 1.2, 0], [3.0, ty + 1.35, 6.5], M.fleurs, { r: 0 }); K.box([-3.1, ty + 1.15, 6.5], [3.1, ty + 1.4, 6.7], M.gold);
  K.box([-9, ty + 1.4, 0], [9, ty + 1.7, 12], M.stoneHall, { r: 0 });
  const curt = way === 'a' ? M.velvet : K.mat([0.5, 0.06, 0.07], 0.8, way === 'c' ? { map: PAINT.banner([0.55, 0.06, 0.08]) } : {});
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) K.cyl([sx * (3.2 + 0.26 * k), ty + 0.9 - 0.05 * k, 3.25], 0.15, 6.5, curt, { seg: 14 });
  // the carpet from the step toward the camera
  const c = K.box([-1.5, ty - 9, 0.002], [1.5, ty - 0.75, 0.02], M.carpet, { r: 0 }); if (way === 'c') { /* the painted carpet reads once along its length */ }
  K.point([0, ty - 3.5, 3.2], [1.0, 0.82, 0.6], 16, 12); K.point([-2.5, ty - 1, 4.5], [1.0, 0.7, 0.45], 6, 8);
  return c;
}

// ---------------------------------------------------------------- SH180: the castle wall and gate at night, the road to it
async function castleNight(K, M, way) {
  const wy = 24, top = 7.5;   // the wall's front face y, its height
  // ground: road toward the gate, grass verges
  K.box([-40, -10, -0.2], [40, 60, 0], M.grass, { r: 0 });
  const road = K.box([-2.6, -10, 0], [2.6, wy, 0.015], way === 'a' ? M.road : M.road, { r: 0 });
  if (M.road.map) { M.road.map.wrapS = M.road.map.wrapT = THREE.RepeatWrapping; M.road.map.repeat.set(1, 3); }
  if (way === 'b') {
    await piece(K, `${HERE}/blend/castle.glb`, [0, 0, 0], { raw: true });
    for (const sx of [-1, 1]) K.point([3.6 + sx * 2.2, wy - 1.0, 4.3], [1.0, 0.6, 0.25], 10, 9); K.point([3.6, wy - 1.5, 2.2], [1.0, 0.58, 0.25], 8, 7);
  } else {
    // the curtain wall with its walkway and merlons, the gate arch at x 1.4
    const gx = 3.6, gw = 3.0, gh = 4.6;
    const wall = new THREE.Shape(); wall.moveTo(-30, 0); wall.lineTo(30, 0); wall.lineTo(30, top); wall.lineTo(-30, top); wall.lineTo(-30, 0);
    const hole = new THREE.Path(); hole.moveTo(gx - gw / 2, 0); hole.lineTo(gx - gw / 2, gh - gw / 2); hole.absarc(gx, gh - gw / 2, gw / 2, Math.PI, 0, true); hole.lineTo(gx + gw / 2, 0); hole.lineTo(gx - gw / 2, 0); wall.holes.push(hole);
    const wm = ext(K, wall, 1.6, M.stoneNight, [0, wy + 1.6, 0]); wm.geometry = normUV(wm.geometry);
    if (M.stoneNight.map) { M.stoneNight.map.repeat.set(12, 2); }
    for (let x = -30; x < 30; x += 1.3) K.box([x, wy, top], [x + 0.75, wy + 1.6, top + 0.8], M.stoneNight);
    K.box([gx - gw / 2 - 0.25, wy - 0.1, 0], [gx - gw / 2, wy + 1.6, gh - gw / 2], M.stoneNight); K.box([gx + gw / 2, wy - 0.1, 0], [gx + gw / 2 + 0.25, wy + 1.6, gh - gw / 2], M.stoneNight);
    // the portcullis: warm light behind iron bars
    K.box([gx - gw / 2, wy + 1.2, 0], [gx + gw / 2, wy + 1.3, gh], K.glow([1.0, 0.6, 0.25], 1.6), { r: 0 });
    if (way === 'a') await piece(K, `${HERE}/cc0/models/large_iron_gate/large_iron_gate.gltf`, [gx, wy + 0.6, 0], { h: gh * 0.95 });
    else { for (let x = gx - gw / 2 + 0.2; x < gx + gw / 2; x += 0.28) K.box([x, wy + 0.5, 0], [x + 0.08, wy + 0.6, gh], M.iron); for (let z = 0.6; z < gh; z += 0.7) K.box([gx - gw / 2, wy + 0.5, z], [gx + gw / 2, wy + 0.6, z + 0.08], M.iron); }
    // towers: the gatehouse keep at left of the gate, two round towers, slate cones
    const sq = (x, w, h, d = 4) => { K.box([x - w / 2, wy - 1.0, 0], [x + w / 2, wy - 1.0 + d, h], M.tower); for (let k = 0; k < 4; k++) K.box([x - w / 2 + k * w / 4, wy - 1.05, h], [x - w / 2 + k * w / 4 + w / 7, wy - 1.0 + d, h + 1.0], M.tower);
      K.box([x - w / 2 - 0.2, wy - 1.2, h - 0.3], [x + w / 2 + 0.2, wy - 1.0 + d + 0.2, h], M.tower); };
    sq(-1.2, 4.4, 13.5); K.cyl([-1.2, wy + 1, 16.8], 1.8, 4.2, M.slate, { r2: 0.02, seg: 4 }); K.cyl([-1.2, wy + 1, 19.4], 0.03, 1.2, M.iron);
    for (const [x, h] of [[-10, 11], [9.5, 12], [15, 10]]) { K.cyl([x, wy + 1.5, h / 2], 2.0, h, M.tower, { seg: 20 }); K.cyl([x, wy + 1.5, h + 2.0], 2.4, 4.0, M.slate, { r2: 0.02, seg: 20 }); }
    // banners and lit windows
    for (const x of [-2.4, 0.0]) { K.box([x - 0.35, wy - 1.1, 7.2], [x + 0.35, wy - 1.05, 10.8], M.banner, { r: 0 }); }
    for (const x of [6, 11.5]) K.box([x - 0.35, wy - 0.06, 3.2], [x + 0.35, wy - 0.01, 6.8], M.banner, { r: 0 });
    for (const [x, z] of [[-1.2, 9.5], [-2.2, 5.5], [-0.2, 5.5], [9.5, 8], [-10, 7.5], [7, 5.2], [-6, 4.8]]) { K.box([x - 0.25, wy - 1.12 + (x === 9.5 || x === -10 ? -0.4 : 0), z], [x + 0.25, wy - 1.1, z + 0.6], K.glow([1.0, 0.68, 0.32], 1.8), { r: 0 }); }
    // torches either side of the gate
    for (const sx of [-1, 1]) { const x = gx + sx * (gw / 2 + 0.7); K.box([x - 0.05, wy - 0.25, 3.6], [x + 0.05, wy - 0.05, 4.2], M.iron); K.sphere([x, wy - 0.2, 4.4], 0.14, K.glow([1.0, 0.62, 0.22], 2.6), { sz: 1.6 }); K.point([x, wy - 1.0, 4.3], [1.0, 0.6, 0.25], 10, 9); }
    K.point([gx, wy - 1.5, 2.2], [1.0, 0.58, 0.25], 8, 7);
  }
  // the town behind the wall: a painted card, lit windows
  K.card([0, wy + 14, 9], 70, 17.5, M.town, { emissive: 0.55, transparent: true });
  // haystack, bushes, the fence down the left of the road, a stone
  if (way === 'b') { await piece(K, `${HERE}/blend/haystack.glb`, [-4.6, 16, 0], { h: 2.6 }); for (const [x, y, s] of [[-7.4, 18, 1.6], [-1.6, 20, 1.3], [6.8, 19, 1.4], [8.6, 21, 1.2]]) await piece(K, `${HERE}/blend/bush.glb`, [x, y, 0], { h: s }); }
  else {
    K.sphere([-4.6, 16, 0], 2.2, M.hay, { sz: 1.2, sx: 1.25 });
    for (const [x, y, s] of [[-7.4, 18, 1.0], [-1.6, 20, 0.8], [6.8, 19, 0.9], [8.6, 21, 0.8]]) {
      if (way === 'a') await piece(K, `${HERE}/cc0/models/wild_rooibos_bush/wild_rooibos_bush.gltf`, [x, y, 0], { h: s * 1.6, tint: [0.35, 0.55, 0.7] });
      else for (let k = 0; k < 3; k++) K.sphere([x + (k - 1) * s * 0.6, y, s * (0.7 + 0.15 * k)], s * (0.7 - 0.08 * k), M.bush, { sz: 0.85 });
    }
  }
  for (let y = -1; y < 20; y += 2.4) K.box([-3.0, y, 0], [-2.82, y + 0.18, 1.4], M.wood);
  for (const z of [0.65, 1.2]) K.box([-3.0, -1, z], [-2.88, 20, z + 0.12], M.wood);
  K.box([-4.0, 14.2, 0], [-3.4, 14.4, 0.9], M.stoneNight, { r: 0.12 });
  // the moon top-left with a soft halo (the sky's own moon sits behind the keep)
  K.sphere([-18, 82, 47], 2.1, K.glow([1.0, 0.97, 0.88], 2.0)); K.card([-18, 81, 47], 9, 9, tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(220,225,255,0.55)'); gr.addColorStop(1, 'rgba(220,225,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), { emissive: 1, transparent: true });
  // light: a cool moon from the left, a soft pool on the road where he walks
  K.spot([-18, -6, 22], [0, 12, 0], [0.62, 0.7, 1.0], 90, { angle: 45, pen: 0.8, dist: 80 });
  K.point([0, 2, 2.4], [1.0, 0.72, 0.5], 2.2, 5);
  return road;
}

// ---------------------------------------------------------------- the entry: set.js calls one of these when ?try=SET3:<way> is on
// the hero head stands at angle HERO_A round the jar (jar heads 4 and 5 hide: set.js), its snout turned to HERO_D (Blender degrees)
export const HERO_A = 115, HERO_D = 135, HIDE_HEADS = [4, 5], THRONE_BACK = 0.9;   // the throne 0.9 m behind b1a's, the emperor stays
export async function set3Hall(K, o, ty) {
  const M = await mats(K, WAY); await throneEnd(K, M, WAY, ty + THRONE_BACK);
  // the hero dragon of SH020 replaces the jar head that faces the brazier (jar head 6 points -x: set.js passes it to hide)
  const at = o.jarAt ?? [0.9, 0.3, 0], A = HERO_A * DEG, hp = [at[0] + 0.95 * Math.cos(A), at[1] + 0.95 * Math.sin(A), 1.32];
  const g = K.group(hp, 0); g.rotation.y = HERO_D * DEG;   // the snout toward +y and the camera (SH020 looks along +x at it)
  if (WAY === 'b') { await piece(K, `${HERE}/blend/dragon.glb`, [0, 0, 0], { raw: true, parent: g }); }
  else if (WAY === 'a') {
    // the Quaternius dragon turned so its head (glTF +z, ~2 m up) lands on the hero spot, snout along +x
    const d = await piece(K, `${HERE}/cc0/models/dragon_LlwD0QNUPj.glb`, [0, 0, 0], { s: 0.5, yaw: 90, parent: g, tint: [1.0, 0.8, 0.35], raw: true });
    // its head bone onto the hero spot (local x 0.25, 0.05 up): a skinned model's box is not its pose, its bones are
    let head = null; d.traverse(o => { if (!head && o.isBone && /head/i.test(o.name)) head = o; });
    if (head) { g.updateMatrixWorld(true); const p = g.worldToLocal(head.getWorldPosition(new THREE.Vector3())); d.position.add(new THREE.Vector3(0.25, 0.05, 0).sub(p)); }
    K.sphere([0.46, 0, -0.1], 0.095, M.ball, { parent: g });
  } else dragonHead(K, M, g);
  g.scale.setScalar(1.25);
  const jarG = K.props.jar; if (jarG) for (const ch of jarG.children) if (ch.isGroup && !ch.userData.hero) { const a = Math.atan2(-ch.position.z, ch.position.x) / DEG; if (Math.hypot(ch.position.x, ch.position.z) > 1.4 && HIDE_HEADS.some(i => Math.abs(((i * 45 - 90 - a) % 360 + 540) % 360 - 180) < 10)) ch.visible = false; }
  // the floor and side walls of the hall in this way's surfaces
  K.box([-14, -14, -0.2], [14, 16, 0.001], M.floor, { r: 0 });
  if (WAY === 'a') { await piece(K, `${HERE}/cc0/models/stone_fire_pit/stone_fire_pit.gltf`, [-1.7, 0.6, 0.5], { h: 0.5 }); for (const y of [-2, 2]) await piece(K, `${HERE}/cc0/models/wooden_candlestick/wooden_candlestick.gltf`, [-3.0, y, 0], { h: 1.9 }); }
  // SH020's background (the camera looks along +x): a tall lattice window on the east wall, a brazier low behind the head
  const lat = K.group([9.0, 1.6, 0], 0); const win = K.glow([1.0, 0.92, 0.75], 1.25);
  K.box([9.02, 0.2, 1.6], [9.06, 3.0, 6.8], win, { r: 0 });
  for (let y = 0.2; y <= 3.01; y += 0.35) K.box([8.95, y - 0.04, 1.6], [9.01, y + 0.04, 6.8], M.iron, { r: 0 });
  for (let z = 1.6; z <= 6.81; z += 0.5) K.box([8.95, 0.2, z - 0.04], [9.01, 3.0, z + 0.04], M.iron, { r: 0 });
  void lat;
  const bz = [2.6, 2.1]; K.cyl([bz[0], bz[1], 0.25], 0.05, 0.5, M.iron); K.cyl([bz[0], bz[1], 0.56], 0.3, 0.14, M.gold, { r2: 0.18 });
  for (let k = 0; k < 7; k++) K.sphere([bz[0] + 0.12 * Math.cos(k * 1.9), bz[1] + 0.12 * Math.sin(k * 1.9), 0.7 + 0.04 * k], 0.1 - 0.008 * k, K.glow([1.0, 0.78 - 0.05 * k, 0.22], 2.0), { sz: 1.9 });
  K.point([bz[0] - 0.5, bz[1] - 0.3, 1.1], [1.0, 0.6, 0.25], 7, 4);
  return M;
}
export async function set3Street(K, o) { const M = await mats(K, WAY); await castleNight(K, M, WAY); return M; }
