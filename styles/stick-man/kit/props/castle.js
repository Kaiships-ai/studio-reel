// Code-built props of a storybook castle (p1q lane L2, 02/12): the hero pieces rick's kingdom shots need and no CC0 model
// covers in the kit's hand-painted look. Same contract as built.js BUILT (Blender metres, origin bottom centre, front to
// -y, size held by the catalog test, <= 6000 triangles each); built.js spreads CASTLE into BUILT.
//   castle/dragon-head  a sculpted gold dragon head on its neck stub: one signed-distance sculpt (cranium, snout, brow, cheeks,
//                       nostrils, eye sockets) meshed by surface nets, an open lower jaw, fangs, swept horns, a finned mane;
//                       painted scales (colour + relief) on polished gold
//   castle/throne       a gothic throne: gilded frame with carved relief, two pinnacles, a pointed arch with a quatrefoil
//                       window, a red button-tufted back, a crest shield with a gold dragon, a red seat cushion, lion-head finials
//   castle/goblet       a gold goblet with a jewelled band
// Gold is three's metal shading on a painted warm hall reflection (userData.noToon: createStage leaves it out of the toon
// ramp, as set3 round 2 found the toon ramp reads gold as wood); everything else is the kit's toon via tm().
import * as THREE from 'three';
import { B } from '#engine/look.js';
import { tm } from '#kit/sets/dress.js';
import { canvasTex } from '#kit/sets/canvas.js';
import { rng } from '#engine/rng.js';

// ---------------------------------------------------------------- painted maps (cached: one per page)
const TEX = new Map();
const once = (k, f) => TEX.get(k) || TEX.set(k, f()).get(k);
const css = (c, a = 1) => `rgba(${c.map(v => Math.round(255 * Math.max(0, Math.min(1, v)))).join(',')},${a})`;

// a height map drawn on a canvas -> a tangent-space normal map (Sobel), so the painted relief also catches a lamp
function normalFrom(cv, strength = 2.5) {
  const w = cv.width, h = cv.height, src = cv.getContext('2d').getImageData?.(0, 0, w, h)?.data, out = document.createElement('canvas'); out.width = w; out.height = h;
  const o = out.getContext('2d'), img = src && o.createImageData?.(w, h);
  if (!img) { const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }   // a canvas that draws nothing (the node tests' stub)
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4; img.data[i] = 128 + 127 * nx; img.data[i + 1] = 128 + 127 * ny; img.data[i + 2] = 128 + 127 * nz; img.data[i + 3] = 255;
  }
  o.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const canvas = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); return cv; };
const texOf = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

// overlapping dragon scales, rows offset by half a scale: each scale a pale dab at its crown, a darker rim, a brown ink edge
function scaleSheets() {
  return once('scales', () => {
    const N = 512, R = rng(0x5ca1e), cols = 12, rows = 16, sw = N / cols, sh = N / rows;
    const each = (c, f) => { for (let r = rows; r >= -1; r--) for (let k = -1; k <= cols; k++) { const x = (k + (r % 2 ? 0.5 : 0)) * sw, y = r * sh; f(c, x, y, R()); } };
    const col = canvas(N, N, (c) => {
      c.fillStyle = css([0.8, 0.64, 0.26]); c.fillRect(0, 0, N, N);
      each(c, (c, x, y, j) => {
        const g = c.createRadialGradient(x, y - sh * 0.15, 2, x, y + sh * 0.2, sw * 0.75);
        g.addColorStop(0, css([1.0, 0.92, 0.6])); g.addColorStop(0.5, css([0.9 + 0.04 * j, 0.76, 0.34])); g.addColorStop(1, css([0.74, 0.56, 0.2]));
        c.fillStyle = g; c.beginPath(); c.ellipse(x, y, sw * 0.56, sh * 0.95, 0, 0, Math.PI); c.lineTo(x - sw * 0.56, y - sh * 0.2); c.closePath(); c.fill();
        c.strokeStyle = css([0.42, 0.28, 0.08], 0.35); c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, sw * 0.56, sh * 0.95, 0, 0.12, Math.PI - 0.12); c.stroke();
        c.fillStyle = css([1, 0.97, 0.8], 0.25); c.beginPath(); c.ellipse(x - sw * 0.12, y + sh * 0.18, sw * 0.12, sh * 0.1, -0.4, 0, Math.PI * 2); c.fill();
      });
    });
    const hgt = canvas(N, N, (c) => {
      c.fillStyle = '#202020'; c.fillRect(0, 0, N, N);
      each(c, (c, x, y) => { const g = c.createRadialGradient(x, y + sh * 0.1, 1, x, y + sh * 0.3, sw * 0.62); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#9a9a9a'); g.addColorStop(1, '#303030');
        c.fillStyle = g; c.beginPath(); c.ellipse(x, y, sw * 0.56, sh * 0.95, 0, 0, Math.PI); c.lineTo(x - sw * 0.56, y - sh * 0.2); c.closePath(); c.fill(); });
    });
    return { map: texOf(col), normal: normalFrom(hgt, 1.8) };
  });
}
// carved gilt relief: scrolls and a bead line, for the throne's frame
function carvedSheets() {
  return once('carved', () => {
    const N = 256;
    const draw = (c, w, h, lightCol) => {
      c.lineCap = 'round';
      for (const [y0, s] of [[h * 0.25, 1], [h * 0.75, -1]]) for (let k = 0; k < 2; k++) { const x0 = (k + 0.5) * w / 2;
        c.strokeStyle = lightCol; c.lineWidth = 9; c.beginPath(); for (let t = 0; t <= 1.001; t += 0.02) { const a = t * Math.PI * 3.2, r = 34 * (1 - t * 0.8); c.lineTo(x0 + s * r * Math.cos(a), y0 + r * Math.sin(a)); } c.stroke(); }
      for (let x = 8; x < w; x += 16) { c.beginPath(); c.arc(x, h / 2, 5, 0, Math.PI * 2); c.fillStyle = lightCol; c.fill(); }
    };
    const col = canvas(N, N, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, css([0.84, 0.64, 0.26])); g.addColorStop(1, css([0.66, 0.46, 0.16])); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.save(); c.translate(2, 3); draw(c, w, h, css([0.3, 0.17, 0.04], 0.7)); c.restore(); draw(c, w, h, css([1.0, 0.88, 0.5], 0.9));
    });
    const hgt = canvas(N, N, (c, w, h) => { c.fillStyle = '#303030'; c.fillRect(0, 0, w, h); draw(c, w, h, '#ffffff'); });
    return { map: texOf(col), normal: normalFrom(hgt, 2.6) };
  });
}
// a button-tufted (capitonné) red back: diamonds of puffed velvet, a button where four meet
function tuftSheets() {
  return once('tuft', () => {
    const N = 256, n = 4, s = N / n;
    const dia = (c, f) => { for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) f(c, (i + (j % 2 ? 0.5 : 0)) * s, j * s * 0.5 + s * 0.25); };
    const col = canvas(N, N, (c) => {
      c.fillStyle = css([0.42, 0.04, 0.05]); c.fillRect(0, 0, N, N);
      dia(c, (c, x, y) => { const g = c.createRadialGradient(x - s * 0.08, y - s * 0.08, 2, x, y, s * 0.55); g.addColorStop(0, css([0.86, 0.22, 0.2])); g.addColorStop(0.6, css([0.66, 0.08, 0.08])); g.addColorStop(1, css([0.32, 0.02, 0.03]));
        c.fillStyle = g; c.beginPath(); c.moveTo(x, y - s * 0.5); c.lineTo(x + s * 0.5, y); c.lineTo(x, y + s * 0.5); c.lineTo(x - s * 0.5, y); c.closePath(); c.fill();
        c.strokeStyle = css([0.24, 0.02, 0.03], 0.9); c.lineWidth = 2; c.stroke(); });
      dia(c, (c, x, y) => { c.fillStyle = css([0.96, 0.78, 0.36]); c.beginPath(); c.arc(x + s * 0.5, y, 5, 0, Math.PI * 2); c.fill(); c.strokeStyle = css([0.3, 0.16, 0.04]); c.lineWidth = 1.5; c.stroke(); });
    });
    const hgt = canvas(N, N, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, N, N);
      dia(c, (c, x, y) => { const g = c.createRadialGradient(x, y, 1, x, y, s * 0.55); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#202020'); c.fillStyle = g;
        c.beginPath(); c.moveTo(x, y - s * 0.5); c.lineTo(x + s * 0.5, y); c.lineTo(x, y + s * 0.5); c.lineTo(x - s * 0.5, y); c.closePath(); c.fill(); }); });
    return { map: texOf(col), normal: normalFrom(hgt, 4) };
  });
}
// the crest: a blue shield, a gold rampant dragon (body, wing, tail, head with a horn), a gold rim, a red tongue
function crestTex() {
  return once('crest', () => canvasTex(256, 320, (c, w, h) => {
    c.fillStyle = css([0.85, 0.66, 0.26]); c.fillRect(0, 0, w, h);
    c.beginPath(); c.moveTo(14, 14); c.lineTo(w - 14, 14); c.lineTo(w - 14, h * 0.5); c.quadraticCurveTo(w - 14, h * 0.88, w / 2, h - 12); c.quadraticCurveTo(14, h * 0.88, 14, h * 0.5); c.closePath();
    c.fillStyle = css([0.12, 0.22, 0.6]); c.fill();
    const P = pts => { c.beginPath(); c.moveTo(pts[0][0] * w, pts[0][1] * h); for (const [x, y] of pts.slice(1)) c.lineTo(x * w, y * h); c.closePath(); c.fillStyle = css([0.96, 0.78, 0.3]); c.fill(); c.strokeStyle = css([0.36, 0.22, 0.06]); c.lineWidth = 3; c.stroke(); };
    P([[0.56, 0.22], [0.66, 0.2], [0.72, 0.26], [0.64, 0.29], [0.6, 0.36], [0.62, 0.5], [0.7, 0.62], [0.62, 0.74], [0.5, 0.7], [0.44, 0.58], [0.4, 0.46], [0.46, 0.34], [0.52, 0.28]]);   // head, neck, body
    P([[0.46, 0.38], [0.24, 0.2], [0.3, 0.34], [0.2, 0.36], [0.3, 0.44], [0.22, 0.5], [0.42, 0.5]]);                                            // the wing
    P([[0.5, 0.7], [0.36, 0.78], [0.3, 0.72], [0.34, 0.84], [0.48, 0.82], [0.58, 0.74]]);                                                     // the tail
    P([[0.58, 0.21], [0.6, 0.12], [0.62, 0.21]]);                                                                                            // a horn
    P([[0.6, 0.5], [0.76, 0.46], [0.7, 0.52]]); P([[0.56, 0.66], [0.66, 0.74], [0.58, 0.72]]);                                                 // claws
    c.fillStyle = css([0.8, 0.1, 0.08]); c.beginPath(); c.moveTo(0.72 * w, 0.26 * h); c.lineTo(0.8 * w, 0.24 * h); c.lineTo(0.78 * w, 0.28 * h); c.fill();
    c.beginPath(); c.arc(0.64 * w, 0.235 * h, 4, 0, Math.PI * 2); c.fillStyle = css([0.2, 0.06, 0.04]); c.fill();
  }));
}
// the crest's outline as a mesh (its texture fills the shape's box)
function shieldGeo(wd, ht) { const s = new THREE.Shape(); s.moveTo(-wd / 2, ht); s.lineTo(wd / 2, ht); s.lineTo(wd / 2, ht * 0.5); s.quadraticCurveTo(wd / 2, ht * 0.1, 0, 0); s.quadraticCurveTo(-wd / 2, ht * 0.1, -wd / 2, ht * 0.5); s.closePath();
  const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / wd + 0.5, p.getY(i) / ht); g.translate(0, -ht / 2, 0); return g; }
// a warm hall as a reflection: dark beams, a bright lattice window band, fire orange low down (equirect)
function hallEnv() {
  return once('env', () => { const t = canvasTex(256, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, css([0.36, 0.3, 0.24])); g.addColorStop(0.45, css([0.9, 0.82, 0.62])); g.addColorStop(0.55, css([0.4, 0.32, 0.22])); g.addColorStop(1, css([0.85, 0.55, 0.25]));
    c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = css([1, 0.92, 0.7]); for (let x = 20; x < w; x += 64) c.fillRect(x, h * 0.3, 18, h * 0.2);
    c.fillStyle = css([0.12, 0.08, 0.05]); for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 5, h * 0.42); });
    t.mapping = THREE.EquirectangularReflectionMapping; return t; });
}
const MATS = new Map();
function gold(kind = 'plain', rep = [1, 1]) {
  const k = kind + rep.join('x'); if (MATS.has(k)) return MATS.get(k);
  const sh = kind === 'scales' ? scaleSheets() : kind === 'carved' ? carvedSheets() : null;
  const rp = t => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(...rep); return c; };
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.95, 0.9, 0.78, THREE.SRGBColorSpace), metalness: 0.8, roughness: kind === 'scales' ? 0.34 : 0.3, envMap: hallEnv(), envMapIntensity: 1.3,
    map: sh ? rp(sh.map) : null, normalMap: sh ? rp(sh.normal) : null });
  if (!sh) m.color.setRGB(0.8, 0.6, 0.22, THREE.SRGBColorSpace);
  m.userData.noToon = true; MATS.set(k, m); return m;
}
function painted(kind, rep = [1, 1], o = {}) {
  const k = kind + rep.join('x'); if (MATS.has(k)) return MATS.get(k);
  const sh = kind === 'tuft' ? tuftSheets() : null, rp = t => { const c = t.clone(); c.needsUpdate = true; c.repeat.set(...rep); return c; };
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(0.9, 0.9, 0.9, THREE.SRGBColorSpace), roughness: o.rough ?? 0.7, map: rp(sh.map), normalMap: rp(sh.normal), normalScale: new THREE.Vector2(1.4, 1.4) });
  m.userData.noToon = true; MATS.set(k, m); return m;
}

// ---------------------------------------------------------------- the sculpt: signed distances -> surface nets
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (p, c, r) => { const x = (p.x - c[0]) / r[0], y = (p.y - c[1]) / r[1], z = (p.z - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(...r); };
// a round cone from a (radius ra) to b (radius rb)
const rcone = (p, a, b, ra, rb) => { const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p.x - a[0], p.y - a[1], p.z - a[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2)); return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) - (ra + (rb - ra) * t); };
const sph = (p, c, r) => Math.hypot(p.x - c[0], p.y - c[1], p.z - c[2]) - r;

// surface nets over [lo, hi] at cell h: one vertex per cell the surface crosses (the mean of its edge crossings, then pulled
// onto the surface along the gradient), a quad per crossed grid edge; normals from the field's gradient (smooth at any cell)
function surfaceNets(f, lo, hi, h) {
  const n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h) + 1), idx = (i, j, k) => (k * n[1] + j) * n[0] + i, F = new Float32Array(n[0] * n[1] * n[2]), p = v3();
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[idx(i, j, k)] = f(p.set(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h));
  const vid = new Int32Array(F.length).fill(-1), pos = [], nor = [], ind = [], E = 1e-3;
  const grad = q => { const a = f(v3(q.x + E, q.y, q.z)) - f(v3(q.x - E, q.y, q.z)), b = f(v3(q.x, q.y + E, q.z)) - f(v3(q.x, q.y - E, q.z)), c = f(v3(q.x, q.y, q.z + E)) - f(v3(q.x, q.y, q.z - E)); return v3(a, b, c).normalize(); };
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const d = C.map(([a, b, c]) => F[idx(i + a, j + b, k + c)]); let m = 0; for (const x of d) if (x < 0) m++; if (m === 0 || m === 8) continue;
    const s = v3(); let cnt = 0;
    for (const [a, b] of ED) { if ((d[a] < 0) === (d[b] < 0)) continue; const t = d[a] / (d[a] - d[b]); s.add(v3(C[a][0] + t * (C[b][0] - C[a][0]), C[a][1] + t * (C[b][1] - C[a][1]), C[a][2] + t * (C[b][2] - C[a][2]))); cnt++; }
    s.divideScalar(cnt); const q = v3(lo[0] + (i + s.x) * h, lo[1] + (j + s.y) * h, lo[2] + (k + s.z) * h);
    for (let it = 0; it < 2; it++) { const g = grad(q), dd = f(q); q.addScaledVector(g, -dd); }
    vid[idx(i, j, k)] = pos.length / 3; pos.push(q.x, q.y, q.z); const g = grad(q); nor.push(g.x, g.y, g.z);
  }
  // a quad for each grid edge with a sign change, between the four cells round it
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = F[idx(i, j, k)] < 0;
    for (const [ax, c1, c2] of [[0, [0, -1, 0], [0, 0, -1]], [1, [0, 0, -1], [-1, 0, 0]], [2, [-1, 0, 0], [0, -1, 0]]]) {
      const o = [i, j, k]; o[ax]++; if (o[ax] >= n[ax]) continue; const b = F[idx(...o)] < 0; if (a === b) continue;
      const q = [[0, 0, 0], c1, [c1[0] + c2[0], c1[1] + c2[1], c1[2] + c2[2]], c2].map(([x, y, z]) => vid[idx(i + x, j + y, k + z)]); if (q.some(v => v < 0)) continue;
      if (a) ind.push(q[0], q[1], q[2], q[0], q[2], q[3]); else ind.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(ind);
  return geo;
}
// cylindrical UVs about the snout (+x): u along the head, v round it (the scales run along the snout, as rick's do)
function snoutUV(geo, x0, x1, yc = 0.05) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[2 * i] = (p.getX(i) - x0) / (x1 - x0); uv[2 * i + 1] = Math.atan2(p.getZ(i), p.getY(i) - yc) / (2 * Math.PI) + 0.5; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
// a curved tapering horn along points (three axes), radius r0 at its root to a point
function horn(pts, r0, seg = 6, steps = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => v3(...p))), geo = new THREE.TubeGeometry(curve, steps, 1, seg, false), P = geo.attributes.position, N = geo.attributes.normal;
  for (let s = 0; s <= steps; s++) { const t = s / steps, c = curve.getPointAt(t), r = r0 * (1 - t) ** 0.9 + 0.002;
    for (let k = 0; k <= seg; k++) { const i = s * (seg + 1) + k; P.setXYZ(i, c.x + N.getX(i) * r, c.y + N.getY(i) * r, c.z + N.getZ(i) * r); } }
  geo.computeVertexNormals(); return geo;
}
const GEO = new Map();

// The head: snout along +x, up +y, built in three axes then turned so the snout faces Blender -y (three +z)
function dragonHead(g) {
  const geos = GEO.get('dragon') || (() => {
    const head = p => {
      let d = ell(p, [0, 0.1, 0], [0.2, 0.17, 0.17]);                                                   // cranium
      d = smin(d, rcone({ x: p.x, y: 0.05 + (p.y - 0.05) * 1.35, z: p.z }, [0.05, 0.06, 0], [0.5, 0.05, 0], 0.13, 0.075), 0.09);   // snout, flatter than round
      d = smin(d, ell(p, [0.54, 0.06, 0], [0.085, 0.07, 0.1]), 0.05);                                    // nose pad
      for (const z of [-1, 1]) {
        d = smin(d, ell(p, [0.12, 0.2, z * 0.09], [0.15, 0.05, 0.065]), 0.05);                           // brow ridges
        d = smin(d, ell(p, [0.06, 0.02, z * 0.13], [0.13, 0.09, 0.06]), 0.06);                           // cheeks
        d = smin(d, ell(p, [0.36, 0.11, z * 0.06], [0.16, 0.025, 0.03]), 0.03);                          // ridge along the snout
        d = smax(d, -sph(p, [0.6, 0.1, z * 0.045], 0.028), 0.015);                                       // nostrils
        d = smax(d, -sph(p, [0.2, 0.15, z * 0.145], 0.05), 0.02);                                        // eye sockets
      }
      d = smin(d, rcone(p, [-0.05, 0.05, 0], [-0.42, 0.34, 0], 0.15, 0.16), 0.08);                       // the neck, back and up
      d = smax(d, -Math.max(p.y + 0.005, 0.02 - p.x), 0.02);                                             // the upper jaw's underside: flat over the open mouth
      return d;
    };
    const jaw = p => {   // the lower jaw, opened 28 deg about the hinge at (-0.02, -0.03)
      const a = 0.49, c = Math.cos(a), s = Math.sin(a), x = p.x + 0.02, y = p.y + 0.03, q = { x: c * x - s * y - 0.02, y: s * x + c * y - 0.03, z: p.z };
      let d = rcone({ x: q.x, y: -0.06 + (q.y + 0.06) * 1.7, z: q.z }, [0.0, -0.06, 0], [0.46, -0.06, 0], 0.12, 0.055);
      d = smax(d, q.y + 0.04, 0.02);    // its top flat: the mouth floor
      for (const z of [-1, 1]) d = smin(d, ell(q, [0.02, -0.08, z * 0.1], [0.1, 0.06, 0.05]), 0.05);
      return d;
    };
    const H = snoutUV(surfaceNets(head, [-0.62, -0.2, -0.26], [0.68, 0.56, 0.26], 0.034), -0.6, 0.66);
    const J = snoutUV(surfaceNets(jaw, [-0.14, -0.42, -0.2], [0.5, 0.02, 0.2], 0.032), -0.6, 0.66);
    const o = { H, J }; GEO.set('dragon', o); return o;
  })();
  const s = new THREE.Group(); s.rotation.y = -Math.PI / 2; g.add(s);
  const add = (geo, m, at = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) => { const x = new THREE.Mesh(geo, m); x.position.set(...at); x.rotation.set(...rot); x.scale.set(...sc); x.castShadow = x.receiveShadow = true; s.add(x); return x; };
  const G = gold('scales', [4, 2.5]), mouth = tm([0.42, 0.05, 0.05]), tooth = tm([0.72, 0.68, 0.55]), eye = tm([0.34, 0.16, 0.05], { sheen: 0.8, rough: 0.2 }), horns = gold('plain');
  add(geos.H, G).name = 'dragon:head'; add(geos.J, G).name = 'dragon:jaw';
  add(new THREE.SphereGeometry(0.15, 12, 8), mouth, [0.2, -0.1, 0], [0, 0, -0.25], [1.45, 0.5, 0.62]).name = 'dragon:mouth';
  add(new THREE.SphereGeometry(0.06, 10, 6), tm([0.62, 0.18, 0.16]), [0.16, -0.15, 0], [0, 0, -0.45], [1.8, 0.35, 0.9]);   // the tongue
  // fangs: down from the upper jaw's rim, up from the lower one (which turns with its opening)
  const cone = (r, L) => GEO.get('cone' + r + L) || GEO.set('cone' + r + L, new THREE.ConeGeometry(r, L, 6)).get('cone' + r + L);
  for (let t = 0; t < 6; t++) for (const z of [-1, 1]) {
    const x = 0.12 + 0.07 * t, zz = z * (0.1 - 0.008 * t), L = t === 1 ? 0.075 : 0.04 + 0.008 * (t % 2);
    add(cone(0.013, L), tooth, [x, -0.01 - L / 2, zz], [Math.PI, 0, 0]);
    // a rest-jaw point (x, -0.04 + L/2) turned down by the opening a about the hinge (-0.02, -0.03)
    const a = 0.49, u = x + 0.02, v = -0.01 + 0.425 * L, jx = -0.02 + Math.cos(a) * u + Math.sin(a) * v, jy = -0.03 - Math.sin(a) * u + Math.cos(a) * v;
    add(cone(0.012, L * 0.85), tooth, [jx, jy, zz * 0.92], [0, 0, -a]);
  }
  for (const z of [-1, 1]) {
    add(new THREE.SphereGeometry(0.036, 10, 8), eye, [0.2, 0.15, z * 0.12], [0, 0, 0], [1.2, 0.75, 0.7]);
    add(horn([[-0.08, 0.24, z * 0.1], [-0.3, 0.36, z * 0.16], [-0.55, 0.42, z * 0.2], [-0.72, 0.5, z * 0.2]], 0.045), horns).name = 'dragon:horn';
    add(horn([[0.05, 0.02, z * 0.17], [-0.08, 0.0, z * 0.25], [-0.22, 0.03, z * 0.3]], 0.025, 5, 6), horns);   // cheek barbel
  }
  for (let k = 0; k < 4; k++) add(horn([[-0.02 - 0.13 * k, 0.26 + 0.07 * k, 0], [-0.1 - 0.13 * k, 0.4 + 0.07 * k, 0], [-0.2 - 0.13 * k, 0.46 + 0.07 * k, 0]], 0.03, 5, 6), horns);   // spikes up the neck
  // the mane: swept flame fins down each side of the neck
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.quadraticCurveTo(-0.1, 0.12, -0.26, 0.1); fin.quadraticCurveTo(-0.14, 0.05, -0.2, -0.04); fin.quadraticCurveTo(-0.1, 0.0, 0, 0);
  const finG = GEO.get('fin') || GEO.set('fin', new THREE.ExtrudeGeometry(fin, { depth: 0.012, bevelEnabled: false, curveSegments: 4 })).get('fin');
  for (const z of [-1, 1]) for (let k = 0; k < 3; k++) add(finG, horns, [-0.12 - 0.12 * k, 0.12 + 0.1 * k, z * (0.17 + 0.01 * k)], [z * 0.25, 0, 0.2]);
}

// ---------------------------------------------------------------- shapes for the throne
// a pointed (gothic) arch w wide, its sides straight up to `spring`, two arcs of radius r = 0.85 w meeting at the apex
// (spring + 0.775 w)
function pointedArch(w, spring) { const r = 0.85 * w, th = Math.acos((r - w / 2) / r), s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, spring); s.absarc(w / 2 - r, spring, r, 0, th, false); s.absarc(-w / 2 + r, spring, r, Math.PI - th, Math.PI, false); s.lineTo(-w / 2, 0); return s; }
function extrude(shape, depth, m, curve = 10) { const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: curve });
  const b = new THREE.Box3().setFromBufferAttribute(geo.attributes.position), uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x || 1), (p.getY(i) - b.min.y) / (b.max.y - b.min.y || 1));
  return new THREE.Mesh(geo, m); }

function throne(g) {
  const Gc = gold('carved', [2, 3]), Gp = gold('plain'), red = tm([0.55, 0.06, 0.06]), redD = tm([0.4, 0.04, 0.05]), tuft = painted('tuft', [3, 4]);
  const put = (x, at, rx = 0) => { x.position.copy(B(...at)); x.rotation.x = rx; x.castShadow = x.receiveShadow = true; g.add(x); return x; };
  const box = (lo, hi, m) => { const a = B(...lo), b = B(...hi), x = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(b.x - a.x), Math.abs(b.y - a.y), Math.abs(b.z - a.z)), m); x.position.copy(a).add(b).multiplyScalar(0.5); x.castShadow = x.receiveShadow = true; g.add(x); return x; };
  const W = 1.1, D = 0.75, yb = 0.2;    // the back plate's front face at y = yb
  // the gilded back: a pointed arch 2.2 m, its front face carved; the red tufted arch inset in it
  const back = extrude(pointedArch(W, 1.55), 0.1, Gc); back.rotation.y = Math.PI; put(back, [0, yb, 0]);          // apex 2.40
  const pad = extrude(pointedArch(W - 0.28, 0.95), 0.05, tuft); put(pad, [0, yb, 0.5]);                         // top 2.09
  // the quatrefoil window in the arch's peak: four gold rings round a dark centre
  for (const [dx, dz] of [[0, 0.045], [0, -0.045], [0.045, 0], [-0.045, 0]]) put(new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 14), Gp), [dx, yb - 0.012, 2.22 + dz]);
  put(new THREE.Mesh(new THREE.CircleGeometry(0.075, 16), tm([0.3, 0.06, 0.06])), [0, yb - 0.004, 2.22]);
  // the crest shield on the pad
  const cr = new THREE.Mesh(shieldGeo(0.3, 0.375), new THREE.MeshStandardMaterial({ map: crestTex(), roughness: 0.45, metalness: 0.2 })); cr.material.userData.noToon = true;
  put(cr, [0, yb - 0.07, 1.6]); cr.userData.noPrepass = true;
  // pinnacles: a post each side, a crocketed spire on it, a ball on top
  for (const sx of [-1, 1]) {
    box([sx * W / 2 - 0.07, yb - 0.08, 0], [sx * W / 2 + 0.07, yb + 0.12, 2.0], Gc);
    put(new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.5, 4), Gp), [sx * W / 2, yb + 0.02, 2.25]).rotation.y = Math.PI / 4;
    for (let k = 0; k < 3; k++) put(new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 4), Gp), [sx * (W / 2 + 0.05 - 0.012 * k), yb + 0.02, 2.08 + 0.12 * k]).rotation.z = sx * 0.9;
    put(new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), Gp), [sx * W / 2, yb + 0.02, 2.52]);
    // the arm: a post at the front, a rail back to the frame, a lion-head finial on the post
    box([sx * W / 2 - 0.06, -D / 2 - 0.02, 0], [sx * W / 2 + 0.06, -D / 2 + 0.1, 0.72], Gc);
    box([sx * W / 2 - 0.05, -D / 2 - 0.02, 0.66], [sx * W / 2 + 0.05, yb, 0.74], Gc);
    box([sx * W / 2 - 0.045, -D / 2 + 0.1, 0.5], [sx * W / 2 + 0.045, yb, 0.66], red);   // the arm's red panel
    const lion = new THREE.Group(); lion.position.copy(B(sx * W / 2, -D / 2 + 0.04, 0.83)); g.add(lion);
    const lp = (geo, at, sc = [1, 1, 1]) => { const x = new THREE.Mesh(geo, Gp); x.position.set(...at); x.scale.set(...sc); x.castShadow = true; lion.add(x); return x; };
    lp(new THREE.SphereGeometry(0.075, 12, 9), [0, 0, 0]);                                   // the mane
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; lp(new THREE.ConeGeometry(0.025, 0.06, 5), [0.08 * Math.cos(a), 0.08 * Math.sin(a), 0]).rotation.z = a - Math.PI / 2; }
    lp(new THREE.SphereGeometry(0.05, 10, 8), [0, -0.005, 0.05], [1, 0.95, 0.9]);              // the face
    lp(new THREE.SphereGeometry(0.025, 8, 6), [0, -0.03, 0.095], [1.3, 0.8, 1]);               // the muzzle
    for (const ex of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), tm([0.3, 0.16, 0.05])); e.position.set(ex * 0.022, 0.012, 0.094); lion.add(e); }
    lp(new THREE.CylinderGeometry(0.05, 0.065, 0.06, 10), [0, -0.09, 0]);
  }
  // the seat: a gilded box, its front carved, a red cushion with piping, a step/plinth under it
  box([-W / 2 - 0.1, -D / 2 - 0.12, 0], [W / 2 + 0.1, yb + 0.12, 0.08], Gc);
  box([-W / 2 + 0.06, -D / 2, 0.08], [W / 2 - 0.06, yb, 0.42], Gc);
  const cush = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, 0.1, yb + D / 2 - 0.05), red); cush.position.copy(B(0, (-D / 2 + yb) / 2 - 0.02, 0.47)); cush.castShadow = cush.receiveShadow = true; g.add(cush);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, W - 0.14, 6), redD); pipe.rotation.z = Math.PI / 2; pipe.position.copy(B(0, -D / 2 + 0.005, 0.52)); g.add(pipe);
  for (let k = -3; k <= 3; k++) put(new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), Gp), [k * 0.15, -D / 2 - 0.005, 0.25]);   // beads along the seat front
  // the frame's gold trim: a rope of beads round the arch
  const arch = pointedArch(W + 0.04, 1.55).getSpacedPoints(40);
  for (const p of arch) if (p.y > 0.05) put(new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), Gp), [p.x, yb - 0.005, p.y]);
}

function goblet(g) {
  const pts = [[0.045, 0], [0.045, 0.008], [0.012, 0.02], [0.009, 0.07], [0.02, 0.085], [0.01, 0.095], [0.035, 0.12], [0.048, 0.16], [0.05, 0.185], [0.045, 0.185], [0.043, 0.16], [0.03, 0.125], [0.0, 0.112]];
  const geo = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 20), m = new THREE.Mesh(geo, gold('carved', [4, 1])); m.castShadow = m.receiveShadow = true; g.add(m);
  const wine = new THREE.Mesh(new THREE.CircleGeometry(0.042, 16), tm([0.36, 0.04, 0.06])); wine.rotation.x = -Math.PI / 2; wine.position.y = 0.175; g.add(wine);
  [[0.66, 0.06, 0.08], [0.08, 0.2, 0.62], [0.66, 0.06, 0.08], [0.1, 0.45, 0.2]].forEach((c, i) => { const a = i * Math.PI / 2, j = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), tm(c, { sheen: 0.8, rough: 0.2 }));
    j.position.set(0.042 * Math.sin(a), 0.15, 0.042 * Math.cos(a)); g.add(j); });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 18), gold('plain')); ring.rotation.x = Math.PI / 2; ring.position.y = 0.085; g.add(ring);
}

// every piece's bounds measured and set: origin at the bottom centre (the builders draw about their own centre)
function settle(g) { g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g, true), c = b.getCenter(v3()); for (const ch of g.children) ch.position.sub(v3(c.x, b.min.y, c.z)); return g; }

export const CASTLE = {
  'castle/dragon-head': { size: [0.6, 1.35, 0.99], make(k) { dragonHead(k.g); settle(k.g); } },
  'castle/throne': { size: [1.32, 0.82, 2.56], make(k) { throne(k.g); settle(k.g); } },
  'castle/goblet': { size: [0.1, 0.1, 0.185], make(k) { goblet(k.g); settle(k.g); } },
};
