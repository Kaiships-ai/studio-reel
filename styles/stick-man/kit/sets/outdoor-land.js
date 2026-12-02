// Outdoor land (p1q all-out lane A1, 02/12): sculpted ground for rick's outdoor shots, in real volume, painted.
//   terrain()   a height field (rolling hills, a slope, a bank) with painted vertex colour (light on the crowns, shade in the
//               dips, patches) under a tiled brush map (grass strokes, dirt); rows run dense near the lens, sparse far off
//   mountain()  one sculpted peak: radial gullies and ridges from ridged noise, painted rock in two tones, a snow cap with a
//               ragged line, a ink line round it from the kit's outline pass; range() a row of them, the far ones paler
//   ribbon()    a path or a road draped on a height field: wobbly edges, painted dirt, ruts optional
//   fields()    a patchwork of crop strips and hedgerows painted onto a terrain's colour (a farm plain seen from afar)
//   groundAt()  the height of what a set already built (rays down onto its ground), so a new terrain meets the feet exactly
// All in Blender metres (x right, y in, z up); meshes go into the group returned, never into a film's set by themselves.
import * as THREE from 'three';
import { rng } from '#engine/rng.js';
import { noise2, paintMat, grassMap, dirtMap, rockMap, leafMap, mix, clamp01 } from './outdoor-paint.js';

export const B = (x, y, z) => new THREE.Vector3(x, z, -y);
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- height of what is already built
// rays straight down onto `meshes` (or every visible mesh wider than 4 m under root): z at (x, y), or `fallback`
export function groundAt(root, { meshes = null, fallback = 0, top = 60 } = {}) {
  root.updateMatrixWorld(true); const ray = new THREE.Raycaster(), box = new THREE.Box3(), sz = new THREE.Vector3();
  const list = meshes || []; if (!meshes) root.traverse(o => { if (o.isMesh && o.visible && !o.isInstancedMesh) { box.setFromObject(o).getSize(sz); if (sz.x > 4 && sz.z > 4) list.push(o); } });
  return (x, y) => { ray.set(B(x, y, top), new THREE.Vector3(0, -1, 0)); const h = ray.intersectObjects(list, false)[0]; return h ? h.point.y : fallback; };
}

// ---------------------------------------------------------------- terrain
// height(x, y) -> z; paint(x, y, z, slope, n) -> [r, g, b] (multiplies the map); rows from y0 to y1 spaced by `bias` (> 1: dense
// at y0, the lens side); uv: metres per map tile
export function terrain({ x0 = -40, x1 = 40, y0 = -10, y1 = 120, nx = 160, ny = 160, bias = 2.2, height = () => 0, paint = null, map = grassMap(), tile = 3, rough = 0.95, normal = null, name = 'a1-terrain' } = {}) {
  const pos = new Float32Array((nx + 1) * (ny + 1) * 3), uv = new Float32Array((nx + 1) * (ny + 1) * 2), colr = new Float32Array((nx + 1) * (ny + 1) * 3), idx = [];
  const Y = j => y0 + (y1 - y0) * Math.pow(j / ny, bias), Z = new Float32Array((nx + 1) * (ny + 1)), n = noise2(91);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, y = Y(j), k = j * (nx + 1) + i; Z[k] = height(x, y);
    pos.set([x, Z[k], -y], k * 3); uv.set([x / tile, y / tile], k * 2); }
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i, x = x0 + (x1 - x0) * i / nx, y = Y(j);
    const dx = (Z[j * (nx + 1) + Math.min(nx, i + 1)] - Z[j * (nx + 1) + Math.max(0, i - 1)]) / (2 * (x1 - x0) / nx), jy = Math.min(ny, j + 1), jm = Math.max(0, j - 1);
    const dy = (Z[jy * (nx + 1) + i] - Z[jm * (nx + 1) + i]) / Math.max(1e-3, Y(jy) - Y(jm)), slope = Math.hypot(dx, dy);
    const c = paint ? paint(x, y, Z[k], slope, n) : [1, 1, 1]; colr.set(c, k * 3); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colr, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, paintMat(`${name}:${map.uuid}`, map, { rough, vertexColors: true, normal })); m.name = name; m.receiveShadow = true; m.castShadow = false;
  m.userData.a1 = 'terrain'; return m;
}
// a gaussian bump (a hill): adds h at (cx, cy) with radii rx, ry, turned by `rot` (radians)
export const bump = (cx, cy, rx, ry, h, rot = 0) => (x, y) => { const c = Math.cos(rot), s = Math.sin(rot), u = ((x - cx) * c + (y - cy) * s) / rx, v = (-(x - cx) * s + (y - cy) * c) / ry; return h * Math.exp(-(u * u + v * v)); };
// the painter's light on a ground: crowns lighter, dips and steep banks darker, a slow blotch, a cooler tone far off
export function groundPaint({ base = [1, 1, 1], light = 1.12, shade = 0.78, far = null, farAt = 80, blotch = 0.12, scale = 0.06 } = {}) {
  return (x, y, z, slope, n) => { const b = 1 + blotch * (n.fbm(x * scale, y * scale) - 0.5) * 2, s = mix([light, light, light], [shade, shade, shade], clamp01(slope * 1.6))[0];
    let c = base.map(v => v * b * s); if (far) c = mix(c, far, smooth((y - farAt * 0.4) / farAt)); return c; };
}

// ---------------------------------------------------------------- mountains
// one peak at (x, y) with foot radius R and height H; gullies: how deep the radial gullies cut (0-1); snow: the snow line as a
// share of H (null: none); rock and shade tones; far: blends every tone toward the sky (aerial depth)
export function mountain({ at = [0, 100], R = 40, H = 60, seed = 5, gullies = 0.35, snow = 0.72, rock = [0.74, 0.66, 0.8], shade = null, snowCol = [0.97, 0.96, 1.0], far = null, farK = 0, na = 120, nr = 44, lean = 0, tile = 14, skew = [1, 1], fog = false, strata = 0, strataK = 0.65, flutes = 0, fluteK = 0.06 } = {}) {
  const n = noise2(seed), r0 = rng(seed), sh = shade || rock.map(v => v * 0.62), pos = [], uv = [], col = [], idx = [], ph = r0() * 10;
  const tone = c => (far ? mix(c, far, farK) : c);
  const hAt = (t, a) => { // t: 0 at the peak, 1 at the foot; a: angle
    const prof = Math.pow(1 - t, 1.35) * (1 - 0.18 * Math.sin(Math.PI * t));            // a concave flank that steepens to the top
    const g = n.ridge(Math.cos(a) * 2.4 + ph, Math.sin(a) * 2.4 + t * 1.4) - 0.5;        // ridges and gullies running down the flank
    const lump = n.fbm(a * 3 + ph, t * 3) - 0.5;
    if (!strata) return H * prof * (1 + gullies * g * (0.4 + t) + 0.25 * lump * t);
    let p = prof * (1 + gullies * g * (0.4 + t) + 0.25 * lump * t);
    { const sb = p * strata + 0.6 * (n.fbm(a * 2 + 9, t * 2) - 0.5), k = Math.floor(sb), f = sb - k;   // rock beds: flat ledges, steep risers
      p += strataK * ((k + smooth((f - 0.55) / 0.4)) / strata - p); }
    return H * p;
  };
  // strata: the bed under a point (its index and how far up its riser), for the paint; flutes: vertical grooves down the cliffs
  const bed = (t, a) => { if (!strata) return null; const p = hAt(t, a) / H, sb = p * strata; return [Math.floor(sb), sb - Math.floor(sb)]; };
  const flute = a => (flutes ? Math.pow(Math.abs(Math.sin(a * flutes * 0.5 + 0.7 * Math.sin(a * 3))), 0.5) : 1);
  for (let j = 0; j <= nr; j++) { const t = j / nr;
    for (let i = 0; i <= na; i++) { const a = (i / na) * Math.PI * 2, rr = R * Math.pow(t, 0.92) * (1 + 0.18 * (n.fbm(Math.cos(a) * 1.5 + 7, Math.sin(a) * 1.5) - 0.5)) * (flutes ? 1 + fluteK * (flute(a) - 0.7) * (1 - t * 0.5) : 1);
      const x = at[0] + Math.cos(a) * rr * skew[0] + lean * H * (1 - t), y = at[1] + Math.sin(a) * rr * skew[1], z = (at[2] || 0) + Math.max(0, hAt(t, a)) - (t > 0.97 ? R * 0.02 : 0);
      pos.push(x, z, -y); uv.push((i / na) * tile, z / (H / (tile / 3)));
      const gul = n.ridge(Math.cos(a) * 2.4 + ph, Math.sin(a) * 2.4 + t * 1.4), sideLit = 0.5 + 0.5 * Math.cos(a - 2.4);   // the lit side faces the sun (upper left)
      let c = mix(sh, rock, clamp01(0.25 + 0.55 * sideLit + 0.35 * (gul - 0.5)));
      if (strata) { const [k, f] = bed(t, a), riser = smooth((f - 0.5) / 0.3) * (1 - smooth((f - 0.92) / 0.08));   // ledges catch the sky, risers fall in shade
        c = mix(c, sh, 0.45 * riser + 0.08 * (k % 2)).map(v => v * (0.9 + 0.12 * (1 - riser))); }
      if (flutes) c = mix(sh, c, 0.55 + 0.45 * flute(a));
      if (snow != null) { const line = snow + 0.08 * (n.fbm(a * 4 + 3, 1) - 0.5) - 0.12 * (gul - 0.5); if (z / H > line) c = mix(snowCol, snowCol.map(v => v * 0.8), clamp01(1 - sideLit) * 0.9); }
      col.push(...tone(c)); } }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + 1, c = a + na + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, paintMat(`mtn:${rock}:${fog}`, rockMap({ base: [0.92, 0.9, 0.94], seed: 11 }), { vertexColors: true, rough: 0.95, fog })); m.name = 'a1-mountain'; m.userData.a1 = 'mountain'; return m;
}
// a range: n peaks along x from x0 to x1 at depth y (+- jitter), heights between h0 and h1; returns a group
export function range({ x0 = -150, x1 = 150, y = 300, z = 0, n = 6, h = [50, 110], R = [50, 90], seed = 21, ...o } = {}) {
  const g = new THREE.Group(), r = rng(seed); g.name = 'a1-range';
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t + (r() - 0.5) * (x1 - x0) / n * 0.6, H = h[0] + (h[1] - h[0]) * r(), RR = R[0] + (R[1] - R[0]) * r();
    g.add(mountain({ at: [x, y + (r() - 0.5) * 40, z], R: RR, H, seed: seed * 7 + i, ...o })); }
  return g;
}

// ---------------------------------------------------------------- a path draped on a height field
// pts: [[x, y], ...] (a Catmull curve through them), width w (m, or a function of t), height(x, y) of the ground under it
export function ribbon({ pts, w = 1.2, height = () => 0, lift = 0.02, map = dirtMap(), tile = 2, seed = 3, steps = 120, wobble = 0.12, color = [1, 1, 1], name = 'a1-path' } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), n = noise2(seed), pos = [], uv = [], idx = []; let len = 0, prev = null;
  for (let s = 0; s <= steps; s++) { const t = s / steps, p = curve.getPointAt(t), tg = curve.getTangentAt(t), nx = -tg.y, ny = tg.x, W = (typeof w === 'function' ? w(t) : w) / 2;
    if (prev) len += p.distanceTo(prev); prev = p.clone();
    for (const side of [-1, 1]) { const ww = W * (1 + wobble * (n.fbm(t * 9 + (side > 0 ? 5 : 0), 0.5) - 0.5) * 2), x = p.x + nx * ww * side, y = p.y + ny * ww * side;
      pos.push(x, height(x, y) + lift, -y); uv.push((side + 1) / 2 * (2 * W / tile), len / tile); } }
  for (let s = 0; s < steps; s++) { const a = s * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, paintMat(`path:${map.uuid}:${color}`, map, { color, rough: 0.95 })); m.name = name; m.receiveShadow = true; m.userData.a1 = 'path'; return m;
}

// ---------------------------------------------------------------- a farm plain's patchwork, as a paint function for terrain()
// strips of crops (greens, wheat yellow, ploughed brown) in tilted blocks, hedgerow lines darker between them
export function fields({ seed = 33, scale = 1 / 14, palette = [[0.55, 0.7, 0.3], [0.78, 0.72, 0.36], [0.46, 0.6, 0.26], [0.6, 0.45, 0.28], [0.66, 0.76, 0.36]], rot = 0.35, hedge = 0.72, rowK = 0 } = {}) {
  const r = rng(seed), P = Array.from({ length: 64 }, () => palette[Math.floor(r() * palette.length)]), c = Math.cos(rot), s = Math.sin(rot);
  return (x, y) => { const u = (x * c + y * s) * scale, v = (-x * s + y * c) * scale * 1.6, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const col = P[((i * 7 + j * 13) % 64 + 64) % 64], edge = Math.min(fu, 1 - fu, fv, 1 - fv);
    const rows = rowK ? 1 - rowK + rowK * Math.pow(0.5 + 0.5 * Math.sin((((i + j) & 1) ? x * c + y * s : -x * s + y * c) * 9), 0.6)   // furrows, each field its own way
      : 0.92 + 0.08 * Math.sin((x * c + y * s) * 7);   // crop rows
    return edge < 0.04 ? col.map(v2 => v2 * hedge) : col.map(v2 => v2 * rows); };
}

// ---------------------------------------------------------------- grass in volume: clumps of curved blades, instanced
// n clumps scattered over [x0, x1] x [y0, y1] (or along `line` points with a spread), on height(x, y); each clump 7 blades,
// dark at the root, `tip` at the top; h: blade height (m); keep(x, y): false leaves a spot bare (a path, a doorway)
export function grassClumps({ x0 = -5, x1 = 5, y0 = -5, y1 = 5, n = 400, h = 0.35, height = () => 0, root = [0.2, 0.3, 0.12], tip = [0.55, 0.75, 0.3], seed = 5, keep = () => true, lean = 0.25, blades = 7 } = {}) {
  const r = rng(seed), pos = [], col = [], idx = [];
  for (let b = 0; b < blades; b++) { const a = (b / blades) * Math.PI * 2 + r(), d = 0.03 + 0.05 * r(), L = 0.6 + 0.5 * r(), bend = lean * (0.5 + r()), w = 0.035 + 0.02 * r(), base = pos.length / 3;
    const ox = Math.cos(a) * d, oz = Math.sin(a) * d, tx = Math.cos(a) * bend, tz = Math.sin(a) * bend;
    for (let k = 0; k <= 4; k++) { const t = k / 4, ww = w * (1 - t), x = ox + tx * t * t, z = oz + tz * t * t, y = L * t;
      pos.push(x - Math.sin(a) * ww, y, z + Math.cos(a) * ww, x + Math.sin(a) * ww, y, z - Math.cos(a) * ww); const c = mix(root, tip, Math.pow(t, 0.8)); col.push(...c, ...c); }
    for (let k = 0; k < 4; k++) { const q = base + k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }); mat.userData.a1 = true;
  const M = new THREE.InstancedMesh(geo, mat, n), T = new THREE.Matrix4(), q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(); let k = 0;
  for (let i = 0; i < n * 3 && k < n; i++) { const x = x0 + (x1 - x0) * r(), y = y0 + (y1 - y0) * r(); if (!keep(x, y)) continue; const s = h * (0.6 + 0.8 * r());
    T.compose(new THREE.Vector3(x, height(x, y) - 0.01, -y), q.setFromEuler(E.set(0, r() * 6.28, 0)), S.set(s, s, s)); M.setMatrixAt(k++, T); }
  M.count = k; M.name = 'a1-grass'; M.receiveShadow = true; M.userData.noInk = true; M.userData.a1 = 'grass'; return M;
}

// ---------------------------------------------------------------- a vegetable patch: rows of round crops in volume
// rows along x over [x0, x1] at y0, y0 + gap, ... (n rows), one lumpy head every `step` m on height(x, y); outer leaves
// darker and splayed, the heart paler (a cabbage, a lettuce); one instanced mesh, painted by vertex colour
export function crops({ x0 = -2, x1 = 2, y0 = 0, rows = 4, gap = 0.6, step = 0.45, size = 0.22, height = () => 0, leaf = [0.3, 0.52, 0.24], heart = [0.66, 0.8, 0.46], seed = 51, keep = () => true } = {}) {
  const r = rng(seed), n = noise2(seed), geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), lobe = 1 + 0.18 * Math.sin(Math.atan2(v.z, v.x) * 5) * (1 - v.y) + 0.1 * (n.fbm(v.x * 2, v.z * 2 + v.y) - 0.5);
    v.set(v.x * lobe * (1.2 - 0.25 * v.y), Math.max(v.y, -0.15) * 0.62, v.z * lobe * (1.2 - 0.25 * v.y)); p.setXYZ(i, v.x, v.y, v.z); col.push(...mix(leaf.map(c => c * 0.75), heart, smooth((v.y - 0.05) / 0.5))); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); mat.userData.a1 = true;
  const spots = []; for (let k = 0; k < rows; k++) for (let x = x0; x <= x1; x += step) { const xx = x + (r() - 0.5) * step * 0.3, yy = y0 + k * gap + (r() - 0.5) * gap * 0.15; if (keep(xx, yy)) spots.push([xx, yy]); }
  const M = new THREE.InstancedMesh(geo, mat, Math.max(1, spots.length)), T = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler();
  spots.forEach(([x, y], i) => { const s = size * (0.8 + 0.4 * r()); T.compose(new THREE.Vector3(x, height(x, y) + s * 0.05, -y), q.setFromEuler(E.set(0, r() * 6.28, 0)), new THREE.Vector3(s, s, s)); M.setMatrixAt(i, T); });
  M.count = spots.length; M.name = 'a1-crops'; M.castShadow = M.receiveShadow = true; M.userData.a1 = 'crops'; return M;
}

// ---------------------------------------------------------------- trees and bushes: sculpted leaf crowns
// a crown: a few lumpy balls (icospheres pushed by noise) under a painted leaf map; a trunk that forks into it
// at: foot [x, y, z]; h: height to the crown top; crown: crown radius; lumps: how many balls; leaf / bark: tones
export function tree({ at = [0, 0, 0], h = 6, crown = 2, lumps = 5, seed = 9, leaf = [0.32, 0.5, 0.22], bark = [0.4, 0.27, 0.17], trunk = true } = {}) {
  const g = new THREE.Group(), r = rng(seed), n = noise2(seed + 3), lm = paintMat(`a1leaf:${leaf}`, leafMap({ base: leaf, seed: 17 }), { rough: 0.9 });
  const ball = (c, rad) => { const geo = new THREE.IcosahedronGeometry(rad, 3), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 + 0.22 * (n.fbm(v.x * 1.3 / rad + c[0], v.y * 1.3 / rad + v.z * 0.7 / rad) - 0.5) * 2; v.multiplyScalar(k); if (v.y < -rad * 0.35) v.y = -rad * 0.35 - (v.y + rad * 0.35) * 0.3; p.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, lm); m.position.copy(B(...c)); m.castShadow = m.receiveShadow = true; g.add(m); };
  const top = h - crown;
  ball([0, 0, top], crown); for (let i = 0; i < lumps - 1; i++) { const a = (i / (lumps - 1)) * Math.PI * 2 + r(), d = crown * (0.55 + 0.25 * r()); ball([Math.cos(a) * d, Math.sin(a) * d * 0.7, top - crown * (0.15 + 0.35 * r())], crown * (0.55 + 0.25 * r())); }
  if (trunk) { const bm = paintMat(`a1bark:${bark}`, null, { color: bark, rough: 0.9 }), t = new THREE.Mesh(new THREE.CylinderGeometry(crown * 0.1, crown * 0.16, top + crown * 0.2, 8), bm); t.position.copy(B(0, 0, (top + crown * 0.2) / 2)); t.castShadow = true; g.add(t);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(crown * 0.05, crown * 0.08, crown * 0.9, 6), bm); b.position.copy(B(s * crown * 0.25, 0, top - crown * 0.1)); b.rotation.z = -s * 0.6; g.add(b); } }
  g.position.copy(B(...at)); g.userData.a1 = 'tree'; return g;
}
