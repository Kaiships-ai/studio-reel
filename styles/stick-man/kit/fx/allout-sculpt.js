// Sculpt and paint helpers for the all-out FX (p1q lane A3, 02/12): the same method as lane L2's dragon (kit/props/castle.js):
// a shape as signed distances, meshed by surface nets, then painted on a canvas. Nothing here runs unless a film imports it.
//   surfaceNets(f, lo, hi, h)   f(p) < 0 inside; one vertex per crossed cell pulled onto the surface; normals from the gradient
//   noise3(seed)                smooth value noise in [-1, 1] (seeded from engine/rng.js), fbm(p, octaves)
//   puffGeo(seed, o)            a cauliflower smoke puff about the origin, radius ~1: a core and lobes, smooth-unioned
//   rockGeo(seed, o)            a chipped rock about the origin, radius ~1: a rounded box, flattened, faceted by planes, noise
//   logGeo(len, r, seed)        a split log along +y with knots, its ends cut
//   stoneTex(), barkTex()       painted maps (cached per page): grey stone with dabs and ink cracks, bark with a charred end
// Three's axes throughout (y up); callers place the meshes with B() as kit/sets do.
import * as THREE from 'three';
import { rng } from '#engine/rng.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);

// copied from kit/props/castle.js (lane L2) so this lane does not edit that file: surface nets over [lo, hi] at cell h
export function surfaceNets(f, lo, hi, h) {
  const n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h) + 1), idx = (i, j, k) => (k * n[1] + j) * n[0] + i, F = new Float32Array(n[0] * n[1] * n[2]), p = v3();
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[idx(i, j, k)] = f(p.set(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h));
  const vid = new Int32Array(F.length).fill(-1), pos = [], nor = [], ind = [], E = 1e-3, q0 = v3();
  const grad = q => { const a = f(q0.set(q.x + E, q.y, q.z)) - f(q0.set(q.x - E, q.y, q.z)), b = f(q0.set(q.x, q.y + E, q.z)) - f(q0.set(q.x, q.y - E, q.z)), c = f(q0.set(q.x, q.y, q.z + E)) - f(q0.set(q.x, q.y, q.z - E)); return v3(a, b, c).normalize(); };
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const d = C.map(([a, b, c]) => F[idx(i + a, j + b, k + c)]); let m = 0; for (const x of d) if (x < 0) m++; if (m === 0 || m === 8) continue;
    const s = v3(); let cnt = 0;
    for (const [a, b] of ED) { if ((d[a] < 0) === (d[b] < 0)) continue; const t = d[a] / (d[a] - d[b]); s.add(v3(C[a][0] + t * (C[b][0] - C[a][0]), C[a][1] + t * (C[b][1] - C[a][1]), C[a][2] + t * (C[b][2] - C[a][2]))); cnt++; }
    s.divideScalar(cnt); const q = v3(lo[0] + (i + s.x) * h, lo[1] + (j + s.y) * h, lo[2] + (k + s.z) * h);
    for (let it = 0; it < 2; it++) { const g = grad(q), dd = f(v3(q.x, q.y, q.z)); q.addScaledVector(g, -dd); }
    vid[idx(i, j, k)] = pos.length / 3; pos.push(q.x, q.y, q.z); const g = grad(q); nor.push(g.x, g.y, g.z);
  }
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

// smooth value noise on a hashed lattice (the hash is the seed's own stream: one table per seed)
export function noise3(seed = 1) {
  const r = rng(seed), P = new Uint8Array(512), V = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; V[i] = r() * 2 - 1; }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const h = (x, y, z) => V[P[P[P[x & 255] + (y & 255)] + (z & 255)]], s = t => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
  const n = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = s(x - X), v = s(y - Y), w = s(z - Z);
    return L(L(L(h(X, Y, Z), h(X + 1, Y, Z), u), L(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v), L(L(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), L(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w); };
  n.fbm = (x, y, z, oct = 3) => { let a = 0, k = 1, t = 0; for (let o = 0; o < oct; o++) { a += n(x * k, y * k, z * k) / k; t += 1 / k; k *= 2.03; } return a / t; };
  return n;
}

const GEO = new Map();
const cached = (k, f) => GEO.get(k) || GEO.set(k, f()).get(k);

// a cauliflower puff: a slightly flattened core and 5-8 lobes on its upper half, smooth-unioned, a little noise on the skin;
// h: the cell (0.17 gives ~700 triangles)
export function puffGeo(seed = 1, { lobes = 7, h = 0.17, flat = 0.86 } = {}) {
  return cached(`puff${seed}:${lobes}:${h}:${flat}`, () => {
    const r = rng(0xb10f + seed * 7919), N = noise3(seed + 3), L = [];
    for (let i = 0; i < lobes; i++) { const a = (i / lobes) * Math.PI * 2 + r() * 0.6, el = 0.05 + 0.9 * r(), R = 0.42 + 0.3 * r(), d = 0.62 + 0.18 * r();
      L.push([Math.cos(a) * Math.cos(el) * d, Math.sin(el) * d * 0.9 + 0.05, Math.sin(a) * Math.cos(el) * d, R]); }
    const f = p => { let d = Math.hypot(p.x, p.y / flat, p.z) - 0.78;
      for (const [x, y, z, R] of L) d = smin(d, Math.hypot(p.x - x, p.y - y, p.z - z) - R, 0.22);
      return d + 0.045 * N.fbm(p.x * 2.6, p.y * 2.6, p.z * 2.6, 2); };
    const g = surfaceNets(f, [-1.7, -1.4, -1.7], [1.7, 1.7, 1.7], h); g.computeBoundingSphere(); return g;
  });
}
// a rock: a rounded box flattened a little, cut by 5 random planes (chips), its skin roughened
export function rockGeo(seed = 1, { h = 0.2, cuts = 5 } = {}) {
  return cached(`rock${seed}:${h}:${cuts}`, () => {
    const r = rng(0x70c + seed * 104729), N = noise3(seed + 11), ex = [0.85 + 0.3 * r(), 0.55 + 0.3 * r(), 0.75 + 0.3 * r()], P = [];
    for (let i = 0; i < cuts; i++) { const n = v3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); P.push([n, 0.55 + 0.3 * r()]); }
    const f = p => { const q = [Math.abs(p.x) - ex[0] * 0.7, Math.abs(p.y) - ex[1] * 0.7, Math.abs(p.z) - ex[2] * 0.7];
      let d = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - 0.28;
      for (const [n, o] of P) d = smax(d, n.x * p.x + n.y * p.y + n.z * p.z - o, 0.06);
      return d + 0.06 * N.fbm(p.x * 2.2, p.y * 2.2, p.z * 2.2, 2); };
    const g = surfaceNets(f, [-1.3, -1.1, -1.3], [1.3, 1.1, 1.3], h);
    // box-projected UVs for the painted stone
    const p = g.attributes.position, nn = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)), az = Math.abs(nn.getZ(i));
      const [u, v] = ax > ay && ax > az ? [p.getZ(i), p.getY(i)] : ay > az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)]; uv[2 * i] = u * 0.45 + 0.5; uv[2 * i + 1] = v * 0.45 + 0.5; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeBoundingSphere(); return g;
  });
}
// a split log along +y, radius r, len long; bark ridges by noise, a knot or two
export function logGeo(len = 0.5, rad = 0.05, seed = 1) {
  return cached(`log${len}:${rad}:${seed}`, () => {
    const g = new THREE.CylinderGeometry(rad, rad * 1.08, len, 7, 3, false), N = noise3(seed + 21), p = g.attributes.position, r = rng(seed + 5);
    const knots = [[r() * Math.PI * 2, (r() - 0.5) * len * 0.6], [r() * Math.PI * 2, (r() - 0.5) * len * 0.6]];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), rr = Math.hypot(x, z); if (rr < 1e-6) continue;
      let k = 1 + 0.09 * N(a * 3, y * 9, 0) + 0.05 * Math.sin(a * 9);
      for (const [ka, ky] of knots) k += 0.25 * Math.exp(-(((a - ka + 9 * Math.PI) % (2 * Math.PI) - Math.PI) ** 2) / 0.08 - ((y - ky) ** 2) / (rad * rad * 2));
      p.setXYZ(i, x * k, y, z * k); }
    g.computeVertexNormals(); return g;
  });
}

// ---------------------------------------------------------------- painted maps (one per page)
const TEX = new Map();
const once = (k, f) => TEX.get(k) || TEX.set(k, f()).get(k);
const css = (c, a = 1) => `rgba(${c.map(v => Math.round(255 * Math.max(0, Math.min(1, v)))).join(',')},${a})`;
function canvas(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); return cv; }
const texOf = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
// grey stone: a warm-grey base, big soft value dabs, short brush strokes, dark ink cracks, a few pale chips (rick's rubble)
export const stoneTex = (base = [0.62, 0.58, 0.56]) => once('stone' + base.join(), () => texOf(canvas(256, 256, (c, w, h) => {
  const r = rng(0x570e); c.fillStyle = css(base); c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { const k = 0.8 + 0.4 * r(); c.fillStyle = css(base.map(v => v * k), 0.35); c.beginPath(); c.ellipse(r() * w, r() * h, 20 + 40 * r(), 10 + 25 * r(), r() * 3, 0, 7); c.fill(); }
  for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, l = 6 + 14 * r(); c.strokeStyle = r() > 0.5 ? css([1, 0.97, 0.9], 0.18) : css([0.2, 0.15, 0.16], 0.18); c.lineWidth = 2 + 3 * r(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + (r() - 0.5) * 6); c.stroke(); }
  for (let i = 0; i < 7; i++) { let x = r() * w, y = r() * h; c.strokeStyle = css([0.16, 0.11, 0.12], 0.7); c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); for (let s = 0; s < 5; s++) { x += (r() - 0.5) * 30; y += 8 + 10 * r(); c.lineTo(x, y); } c.stroke(); }
})));
// bark: long dark furrows on brown, lighter ridges, one charred end (v near 1)
export const barkTex = () => once('bark', () => texOf(canvas(128, 256, (c, w, h) => {
  const r = rng(0xba4c); c.fillStyle = css([0.40, 0.25, 0.13]); c.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const x = r() * w; c.strokeStyle = r() > 0.4 ? css([0.18, 0.10, 0.05], 0.7) : css([0.62, 0.44, 0.26], 0.5); c.lineWidth = 1 + 3 * r(); c.beginPath(); c.moveTo(x, 0); for (let y = 0; y <= h; y += 16) c.lineTo(x + (r() - 0.5) * 5, y); c.stroke(); }
  const g = c.createLinearGradient(0, h * 0.7, 0, h); g.addColorStop(0, css([0.05, 0.03, 0.02], 0)); g.addColorStop(1, css([0.05, 0.03, 0.02], 0.95)); c.fillStyle = g; c.fillRect(0, h * 0.7, w, h * 0.3);
})));
