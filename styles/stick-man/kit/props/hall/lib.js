// The hall props' shared tools (p1q all-out lane A2, 02/12): a signed-distance sculpt meshed by surface nets inside a
// triangle budget, and a bake that paints the sculpt's own detail into a texture, so a low mesh still reads as sculpted:
//   - the field is meshed at the finest cell that keeps the triangles under the budget (netsBudget);
//   - each texel of a spherical map finds the outermost surface point along its ray from the prop's centre, and the bake
//     paints it: the prop's colour there (paint(p, n, ao)), its crevices inked dark (ambient occlusion from the field),
//     a soft painted top light; an object-space normal map from the field's gradient goes with it (lamps catch the relief).
// Lathe, extrude and card helpers for the turned and flat pieces, painted canvases, and the shared materials.
// Three axes (y up) inside a builder; the builders turn and settle their group into the kit's Blender frame (built.js).
import * as THREE from 'three';
import { SimplifyModifier } from 'three/addons/modifiers/SimplifyModifier.js';
import { rng } from '#engine/rng.js';

export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp01 = x => Math.max(0, Math.min(1, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- signed distances (p: {x, y, z}, three axes)
export const sph = (p, c, r) => Math.hypot(p.x - c[0], p.y - c[1], p.z - c[2]) - r;
export const ell = (p, c, r) => { const x = (p.x - c[0]) / r[0], y = (p.y - c[1]) / r[1], z = (p.z - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(...r); };
// a round cone (capsule when ra = rb) from a to b
export const rcone = (p, a, b, ra, rb = ra) => { const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p.x - a[0], p.y - a[1], p.z - a[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
  const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L2)); return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) - (ra + (rb - ra) * t); };
// a box of half sizes h about c, its edges rounded by r
export const rbox = (p, c, h, r = 0) => { const qx = Math.abs(p.x - c[0]) - h[0] + r, qy = Math.abs(p.y - c[1]) - h[1] + r, qz = Math.abs(p.z - c[2]) - h[2] + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
export const torusY = (p, c, R, r) => Math.hypot(Math.hypot(p.x - c[0], p.z - c[2]) - R, p.y - c[1]) - r;
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
// p turned by angle a about the y axis through c (to place a part turned)
export const rotY = (p, c, a) => { const s = Math.sin(a), co = Math.cos(a), x = p.x - c[0], z = p.z - c[2]; return { x: c[0] + co * x + s * z, y: p.y, z: c[2] - s * x + co * z }; };
export const rotX = (p, c, a) => { const s = Math.sin(a), co = Math.cos(a), y = p.y - c[1], z = p.z - c[2]; return { x: p.x, y: c[1] + co * y - s * z, z: c[2] + s * y + co * z }; };
export const rotZ = (p, c, a) => { const s = Math.sin(a), co = Math.cos(a), x = p.x - c[0], y = p.y - c[1]; return { x: c[0] + co * x - s * y, y: c[1] + s * x + co * y, z: p.z }; };

// ---------------------------------------------------------------- surface nets
// One vertex per cell the surface crosses (the mean of its edge crossings, pulled onto the surface along the gradient), a
// quad per crossed grid edge, normals from the field's gradient.
export function surfaceNets(f, lo, hi, h) {
  const n = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h) + 1), idx = (i, j, k) => (k * n[1] + j) * n[0] + i, F = new Float32Array(n[0] * n[1] * n[2]), p = v3();
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[idx(i, j, k)] = f(p.set(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h));
  const vid = new Int32Array(F.length).fill(-1), pos = [], nor = [], ind = [], E = 1e-3, q = v3(), t1 = v3();
  const grad = (x, y, z, out) => out.set(f(t1.set(x + E, y, z)) - f(t1.set(x - E, y, z)), f(t1.set(x, y + E, z)) - f(t1.set(x, y - E, z)), f(t1.set(x, y, z + E)) - f(t1.set(x, y, z - E))).normalize();
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const d = new Float32Array(8), g = v3();
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { d[c] = F[idx(i + C[c][0], j + C[c][1], k + C[c][2])]; if (d[c] < 0) m++; } if (m === 0 || m === 8) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [a, b] of ED) { if ((d[a] < 0) === (d[b] < 0)) continue; const t = d[a] / (d[a] - d[b]); sx += C[a][0] + t * (C[b][0] - C[a][0]); sy += C[a][1] + t * (C[b][1] - C[a][1]); sz += C[a][2] + t * (C[b][2] - C[a][2]); cnt++; }
    q.set(lo[0] + (i + sx / cnt) * h, lo[1] + (j + sy / cnt) * h, lo[2] + (k + sz / cnt) * h);
    for (let it = 0; it < 2; it++) { grad(q.x, q.y, q.z, g); const dd = f(t1.copy(q)); q.addScaledVector(g, -dd); }
    vid[idx(i, j, k)] = pos.length / 3; pos.push(q.x, q.y, q.z); grad(q.x, q.y, q.z, g); nor.push(g.x, g.y, g.z);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = F[idx(i, j, k)] < 0;
    for (const [ax, c1, c2] of [[0, [0, -1, 0], [0, 0, -1]], [1, [0, 0, -1], [-1, 0, 0]], [2, [-1, 0, 0], [0, -1, 0]]]) {
      const o = [i, j, k]; o[ax]++; if (o[ax] >= n[ax]) continue; const b = F[idx(...o)] < 0; if (a === b) continue;
      const qd = [[0, 0, 0], c1, [c1[0] + c2[0], c1[1] + c2[1], c1[2] + c2[2]], c2].map(([x, y, z]) => vid[idx(i + x, j + y, k + z)]); if (qd.some(v => v < 0)) continue;
      if (a) ind.push(qd[0], qd[1], qd[2], qd[0], qd[2], qd[3]); else ind.push(qd[0], qd[2], qd[1], qd[0], qd[3], qd[2]);
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(ind);
  return geo;
}
// the finest cell whose mesh stays under maxTris (the cell grows by the square root of the overshoot)
export function netsBudget(f, lo, hi, maxTris, h0) {
  let h = h0, geo = null;
  for (let it = 0; it < 8; it++) { geo = surfaceNets(f, lo, hi, h); const t = geo.index.count / 3; if (t <= maxTris) return geo; h *= Math.sqrt(t / maxTris) * 1.02; }
  return geo;
}
// a fine sculpt brought down to its budget by edge collapse (three's SimplifyModifier): the shape keeps its silhouette where a
// coarse grid would lose it; vertices are pulled back onto the surface and normals taken from the field's gradient
export function sculptBudget(f, lo, hi, maxTris, h = 0.006) {
  const fine = surfaceNets(f, lo, hi, h), t = fine.index.count / 3;
  if (t <= maxTris) return fine;
  // only the vertices a face uses (surface nets leaves cell vertices at the grid's edge with none: the collapse chokes on them)
  const I = fine.index.array, F = fine.attributes.position, map = new Int32Array(F.count).fill(-1), pos = [], ind = [];
  for (const i of I) { if (map[i] < 0) { map[i] = pos.length / 3; pos.push(F.getX(i), F.getY(i), F.getZ(i)); } ind.push(map[i]); }
  const src = new THREE.BufferGeometry(); src.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); src.setIndex(ind);
  const n = pos.length / 3; let keep = Math.round(maxTris / 2), geo = null;
  for (let it = 0; it < 4; it++) { geo = new SimplifyModifier().modify(src.clone(), n - keep); const got = geo.index.count / 3; if (got <= maxTris) break; keep = Math.floor(keep * maxTris / got * 0.98); }
  const P = geo.attributes.position, nor = new Float32Array(P.count * 3), q = v3(), t1 = v3(), g = v3(), E = 1e-3;
  const grad = (x, y, z) => g.set(f(t1.set(x + E, y, z)) - f(t1.set(x - E, y, z)), f(t1.set(x, y + E, z)) - f(t1.set(x, y - E, z)), f(t1.set(x, y, z + E)) - f(t1.set(x, y, z - E))).normalize();
  for (let i = 0; i < P.count; i++) {
    q.fromBufferAttribute(P, i); for (let it = 0; it < 2; it++) { grad(q.x, q.y, q.z); q.addScaledVector(g, -f(t1.copy(q))); }
    P.setXYZ(i, q.x, q.y, q.z); grad(q.x, q.y, q.z); nor.set([g.x, g.y, g.z], i * 3);
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.deleteAttribute('uv');
  return geo;
}
export const trisOf = g => { let t = 0; g.traverse(o => { if (o.isMesh) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return t; };

// ---------------------------------------------------------------- canvases (a test's stub canvas draws nothing: no bake)
export const canvas = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); if (draw) draw(c, w, h); return cv; };
export const texOf = (cv, { srgb = true, repeat = null } = {}) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (repeat) t.repeat.set(...repeat); return t; };
export const css = (c, a = 1) => `rgba(${c.map(v => Math.round(255 * clamp01(v))).join(',')},${a})`;
export const INK = [0.2, 0.1, 0.09];   // dark brown/plum, never black (the bible: ink lines dark brown on sets)
const canDraw = c => !!(c && typeof c.getImageData === 'function' && c.createImageData?.(1, 1)?.data);

// a height canvas -> a tangent-space normal map (Sobel)
export function normalFrom(cv, strength = 2.5) {
  const w = cv.width, h = cv.height, c = cv.getContext('2d'), out = canvas(w, h), o = out.getContext('2d');
  if (!canDraw(c)) return texOf(out, { srgb: false });
  const src = c.getImageData(0, 0, w, h).data, img = o.createImageData(w, h), H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); const i = (y * w + x) * 4;
    img.data[i] = 128 + 127 * nx / l; img.data[i + 1] = 128 + 127 * ny / l; img.data[i + 2] = 128 + 127 * nz / l; img.data[i + 3] = 255;
  }
  o.putImageData(img, 0, 0); return texOf(out, { srgb: false });
}

// ---------------------------------------------------------------- the spherical bake
// UVs round an axis through c: u the angle round it, v from one pole (along -axis) to the other. Vertices of a triangle that
// crosses the seam get u + 1 (the mesh goes non-indexed for that; triangles stay as they are).
function frame(axis) { const a = axis.clone().normalize(), t = Math.abs(a.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), e1 = t.sub(a.clone().multiplyScalar(t.dot(a))).normalize(), e2 = a.clone().cross(e1); return { a, e1, e2 }; }
export function sphereUV(geo, c, axis = v3(1, 0, 0)) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, uv = new Float32Array(P.count * 2), F = frame(axis), d = v3();
  for (let i = 0; i < P.count; i++) { d.fromBufferAttribute(P, i).sub(c).normalize(); uv[2 * i] = Math.atan2(d.dot(F.e2), d.dot(F.e1)) / (2 * Math.PI) + 0.5; uv[2 * i + 1] = Math.asin(Math.max(-1, Math.min(1, d.dot(F.a)))) / Math.PI + 0.5; }
  for (let i = 0; i < P.count; i += 3) { const u = [uv[2 * i], uv[2 * i + 2], uv[2 * i + 4]]; if (Math.max(...u) - Math.min(...u) > 0.5) for (let k = 0; k < 3; k++) if (u[k] < 0.5) uv[2 * (i + k)] += 1; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
// paint(p, n, ao, rnd) -> [r, g, b] sRGB 0..1: the prop's colour at surface point p (three axes) with normal n. The bake
// multiplies in a soft painted top light and inks the crevices (ao from the field: 1 open, 0 shut).
export function bakeSphere(f, c, rMax, paint, { w = 512, h = 256, axis = v3(1, 0, 0), ink = INK, inkAt = 0.55, light = 0.22, seed = 7, normalMap = true } = {}) {
  const cv = canvas(w, h), cx = cv.getContext('2d'), nv = canvas(w, h), nx = nv.getContext('2d');
  if (!canDraw(cx)) return { map: texOf(cv), normal: normalMap ? texOf(nv, { srgb: false }) : null };
  const img = cx.createImageData(w, h), nimg = nx.createImageData(w, h), F = frame(axis), d = v3(), p = v3(), t1 = v3(), n = v3(), E = 1.5e-3, R = rng(seed);
  const at = (x, y, z) => f(t1.set(x, y, z));
  for (let j = 0; j < h; j++) {
    const lat = (0.5 - (j + 0.5) / h) * Math.PI, cl = Math.cos(lat), sl = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const lon = ((i + 0.5) / w - 0.5) * 2 * Math.PI;
      d.copy(F.e1).multiplyScalar(cl * Math.cos(lon)).addScaledVector(F.e2, cl * Math.sin(lon)).addScaledVector(F.a, sl);
      // from outside inward: the first crossing is the outermost surface along the ray
      let t = rMax, v = at(c.x + d.x * t, c.y + d.y * t, c.z + d.z * t), guard = 0;
      while (v > 4e-4 && t > 0 && guard++ < 200) { t -= Math.max(v * 0.9, 6e-4); v = at(c.x + d.x * t, c.y + d.y * t, c.z + d.z * t); }
      if (v < -4e-4) { let a = t, b = t + Math.max(v * -1, 1e-3); for (let k = 0; k < 8; k++) { const m = (a + b) / 2; if (at(c.x + d.x * m, c.y + d.y * m, c.z + d.z * m) < 0) a = m; else b = m; } t = (a + b) / 2; }
      p.set(c.x + d.x * t, c.y + d.y * t, c.z + d.z * t);
      n.set(at(p.x + E, p.y, p.z) - at(p.x - E, p.y, p.z), at(p.x, p.y + E, p.z) - at(p.x, p.y - E, p.z), at(p.x, p.y, p.z + E) - at(p.x, p.y, p.z - E)).normalize();
      // ambient occlusion: how far the field stays under the open distance a few steps out along the normal
      let occ = 0; for (let k = 1; k <= 5; k++) { const s = 0.012 * k; occ += (s - Math.max(0, at(p.x + n.x * s, p.y + n.y * s, p.z + n.z * s))) / s / (1 << k); }
      const ao = clamp01(1 - 1.6 * occ);
      let col = paint(p, n, ao, R);
      const top = 1 - light + light * 1.35 * smooth(-0.7, 0.9, n.y), dark = mix(0.55, 1, smooth(0.25, 0.9, ao));
      col = col.map(x => x * top * dark);
      if (ao < inkAt) { const k = smooth(inkAt, inkAt - 0.18, ao) * 0.85; col = col.map((x, q) => mix(x, ink[q], k)); }
      const o = (j * w + i) * 4; img.data[o] = 255 * clamp01(col[0]); img.data[o + 1] = 255 * clamp01(col[1]); img.data[o + 2] = 255 * clamp01(col[2]); img.data[o + 3] = 255;
      nimg.data[o] = 128 + 127 * n.x; nimg.data[o + 1] = 128 + 127 * n.y; nimg.data[o + 2] = 128 + 127 * n.z; nimg.data[o + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0); nx.putImageData(nimg, 0, 0);
  const map = texOf(cv); map.wrapT = THREE.ClampToEdgeWrapping;
  const normal = normalMap ? texOf(nv, { srgb: false }) : null; if (normal) normal.wrapT = THREE.ClampToEdgeWrapping;
  return { map, normal };
}

// ---------------------------------------------------------------- materials
// a painted surface: the stage turns it into the set toon ramp (createStage toonify, SET_LOOK); an object-space normal map
// from a bake (lamps and the practical light read the sculpt)
const MATS = new Map();
// paint a sculpt per vertex (a small prop's budget leaves too few texels for a sphere bake to land cleanly in its folds):
// paint(p, n, ao) at each vertex, a soft painted top light, crevices darkened and inked; sets the geometry's colour
export function paintVerts(geo, f, paint, { ink = INK, inkAt = 0.55, light = 0.22, step = 0.012, seed = 7 } = {}) {
  const P = geo.attributes.position, col = new Float32Array(P.count * 3), p = v3(), n = v3(), t1 = v3(), E = 1.5e-3, R = rng(seed);
  const at = (x, y, z) => f(t1.set(x, y, z));
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i);
    n.set(at(p.x + E, p.y, p.z) - at(p.x - E, p.y, p.z), at(p.x, p.y + E, p.z) - at(p.x, p.y - E, p.z), at(p.x, p.y, p.z + E) - at(p.x, p.y, p.z - E)).normalize();
    let occ = 0; for (let k = 1; k <= 5; k++) { const s = step * k; occ += (s - Math.max(0, at(p.x + n.x * s, p.y + n.y * s, p.z + n.z * s))) / s / (1 << k); }
    const ao = clamp01(1 - 1.6 * occ);
    let c = paint(p, n, ao, R);
    const top = 1 - light + light * 1.35 * smooth(-0.7, 0.9, n.y), dark = mix(0.55, 1, smooth(0.25, 0.9, ao));
    c = c.map(x => x * top * dark);
    if (ao < inkAt) { const k = smooth(inkAt, inkAt - 0.18, ao) * 0.85; c = c.map((x, q) => mix(x, ink[q], k)); }
    const lin = new THREE.Color().setRGB(clamp01(c[0]), clamp01(c[1]), clamp01(c[2]), THREE.SRGBColorSpace);
    col[i * 3] = Math.min(1, lin.r / VKL); col[i * 3 + 1] = Math.min(1, lin.g / VKL); col[i * 3 + 2] = Math.min(1, lin.b / VKL);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
}
// the vertex colours are stored over VK (sRGB) and the material's colour is VK: the same picture, and its base colour
// reads as the stone it is, not white (the catalog's near-white check reads the material colour)
const VK = 0.8, VKL = new THREE.Color().setRGB(VK, VK, VK, THREE.SRGBColorSpace).r;
// cast metal that shows a painted sculpt's vertex colours: three's shading on the hall reflection (out of the toon ramp, like
// metal()), so a bronze toad has the dragon heads' sheen
export function bronzePainted(key, { rough = 0.42, metalness = 0.55, env = 1.0 } = {}) {
  if (MATS.has(key)) return MATS.get(key);
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(VK, VK, VK, THREE.SRGBColorSpace), vertexColors: true, roughness: rough, metalness, envMap: hallEnv(), envMapIntensity: env });
  m.userData.noToon = true; m.userData.pbr = true; MATS.set(key, m); return m;
}
export function painted(key, make, o = {}) {
  if (MATS.has(key)) return MATS.get(key);
  const t = make(), m = new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 1, 1), roughness: o.rough ?? 0.85, metalness: o.metal ?? 0, map: t.map || t });
  if (t.normal) { m.normalMap = t.normal; if (o.objNormal) m.normalMapType = THREE.ObjectSpaceNormalMap; else m.normalScale.set(o.relief ?? 1, o.relief ?? 1); }
  if (o.side) m.side = o.side;
  MATS.set(key, m); return m;
}
// a warm hall the metal reflects: dark beams, a bright window band, fire low down (equirect)
function hallEnv() {
  return once('env', () => { const t = texOf(canvas(256, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, css([0.32, 0.28, 0.26])); g.addColorStop(0.42, css([0.86, 0.8, 0.68])); g.addColorStop(0.56, css([0.42, 0.36, 0.3])); g.addColorStop(1, css([0.8, 0.54, 0.28]));
    c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = css([1, 0.94, 0.78]); for (let x = 14; x < w; x += 56) c.fillRect(x, h * 0.28, 16, h * 0.22);
    c.fillStyle = css([0.14, 0.1, 0.08]); for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 5, h * 0.4); }));
    t.mapping = THREE.EquirectangularReflectionMapping; return t; });
}
const ONCE = new Map();
export const once = (k, f) => ONCE.has(k) ? ONCE.get(k) : ONCE.set(k, f()).get(k);
// a flat painted colour (sRGB 0..1), the set toon ramp
export function flat(key, rgb, o = {}) {
  if (MATS.has(key)) return MATS.get(key);
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...rgb, THREE.SRGBColorSpace), roughness: o.rough ?? 0.8, metalness: 0 }); MATS.set(key, m); return m;
}
// polished metal (gold, bronze, brass): three's own shading on the hall reflection, kept out of the toon ramp (set3 round 2:
// the toon ramp read gold as wood); userData.pbr keeps it so in films that run toKitLook
export function metal(key, rgb, { rough = 0.3, metalness = 0.85, map = null, normal = null, objNormal = false, env = 1.3 } = {}) {
  if (MATS.has(key)) return MATS.get(key);
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...rgb, THREE.SRGBColorSpace), metalness, roughness: rough, envMap: hallEnv(), envMapIntensity: env, map, normalMap: normal });
  if (normal && objNormal) m.normalMapType = THREE.ObjectSpaceNormalMap;
  m.userData.noToon = true; m.userData.pbr = true; MATS.set(key, m); return m;
}
// a self-lit card material (flame, glass glow): no toon, no ink, no prepass on its meshes (glowCard sets those)
export function glowMat(key, map, { add = true, opacity = 1 } = {}) {
  if (MATS.has(key)) return MATS.get(key);
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false, side: THREE.DoubleSide });
  m.userData.noToon = true; m.userData.light = true; MATS.set(key, m); return m;
}
export const markGlow = x => { Object.assign(x.userData, { noInk: true, noPrepass: true }); x.castShadow = false; x.receiveShadow = false; return x; };

// ---------------------------------------------------------------- mesh helpers (three axes)
export function mesh(geo, m, at = [0, 0, 0], { rot = [0, 0, 0], s = [1, 1, 1], name = '', shadow = true } = {}) {
  const x = new THREE.Mesh(geo, m); x.position.set(...at); x.rotation.set(...rot); x.scale.set(...(typeof s === 'number' ? [s, s, s] : s)); x.castShadow = x.receiveShadow = shadow; if (name) x.name = name; return x;
}
// a turned profile [[r, y], ..] (bottom outside up, over the rim and down inside), v along the profile's length
export function lathe(pts, seg = 32) { return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg); }
// a shape in x/y extruded `depth` along +z, UVs from its x/y box (a face reads its whole map once)
export function extrude(shape, depth, { bevel = 0.01, curve = 12 } = {}) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: curve });
  const b = new THREE.Box3().setFromBufferAttribute(geo.attributes.position), uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x || 1), (p.getY(i) - b.min.y) / (b.max.y - b.min.y || 1));
  return geo;
}
// a box whose UVs are in metres over `tile` (its faces tile one painted map at one scale)
export function boxUV(w, h, d, tile = 1) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, n = geo.attributes.normal, p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); const [a, b] = ax > 0.5 ? [p.getZ(i), p.getY(i)] : ay > 0.5 ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)]; uv.setXY(i, a / tile, b / tile); }
  return geo;
}
// a flame (three crossed cards, so it reads from every side), base at its origin
export function flameGeo(w, h) {
  const geos = [0, 1, 2].map(k => { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); g.rotateY(k * Math.PI / 3); return g; });
  const out = new THREE.BufferGeometry(), pos = [], uv = [], ind = []; let o = 0;
  for (const g of geos) { pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array); ind.push(...g.index.array.map(i => i + o)); o += g.attributes.position.count; }
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); out.setIndex(ind); return out;
}
// every piece's bounds measured and set: origin at the bottom centre; then the group turned from three axes (front +z)
// into the kit's frame (front -y is three +z: no turn needed; Blender z up is three y)
export function settle(g) { g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g, true), c = b.getCenter(v3()); for (const ch of g.children) ch.position.sub(v3(c.x, b.min.y, c.z)); return g; }
