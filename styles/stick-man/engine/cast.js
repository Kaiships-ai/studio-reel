// Posable 3D stick figures: squashed-sphere head with a sliding face decal, capsule torso with painted clothes,
// thin black tube limbs, hair and hats as solids. Each solid gets an inverted-hull outline, thick on the shadow side, thin on the lit side.
// Units: W = head width. Pose numbers are in W, in the figure's own plane (u = its right as the camera sees it, v = up).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, lin, css, B, INK_RGB, INK_SUN, PLACE } from './look.js';
import { DEG } from './mathx.js';
import { EXPR, faceRig, mixFace, FACE_STYLE, headTint } from './faces.js';
import { makeHandProp } from '#kit/cast/handprops.js';
import { drawnSolid } from '#kit/props/drawn.js';
import { SOFT, footDown, legReach, limitArm, limitBody, ROM, torsoSlices, ellipsoid, worldBox, solveArm, armPenetration, propPush, PHYS, centreOfMass, balanceShift, crownAdd, headWear, shellGrid, wearVolume } from './body.js';

const SPIN_Q = new THREE.Quaternion(), SPIN_AX = new THREE.Vector3(0, 1, 0), _camL = new THREE.Vector3();
export const W_M = 0.60;                     // head width in metres
const W = W_M;
export const INK_T = 0.046 * W;              // outline base width; the hull shader scales it 0.35-1.6x by the light (below):
                                             // reference rim 3.8-5.6 % of head width, thick/thin side ratio 1.65-2.47
const CREAM = [0.90, 0.87, 0.78];             // reference bodies: flat cream
const HEAD_FLAT = [0.92, 0.905, 0.89];         // the unlit head sits a little under white so the grade's exposure keeps its soft wash (else it clips flat)      // reference heads are lighter than the body: lit sRGB (251, 246, 243), shade (230, 219, 231)
const FILL_RGB = [0.20, 0.06, 0.48];            // rage purple, linear (= faces.js furious tint): the head fills from the chin up (verb face_fill)
const LIMB_R = 0.046 * W / 2;                // limbs: reference legs and arms ~0.045-0.05 W (QlDPM f600), a bold line, not a thread
export const HEAD_C = [0.0, 2.43], HEAD_H = 0.94, HIP_V = 1.34, SHOULDER_V = 2.00;
export const TORSO = { cx: 0.0, cy: 1.72, w: 0.57, h: 0.90, depth: 0.80 };
const HA = 0.5 * W, HB = 0.5 * HEAD_H * W;   // head half width / half height (m)
const LOOK_RAD = 0.36;                       // face slide per unit of `look`

// Faces (expressions, skin marks, head-attached emotion marks): faces.js. Hand props: kit/cast/handprops.js.
export { EXPR, EXPR_NAMES, MARK_NAMES, baseExpr } from './faces.js';

const inkMat = new THREE.MeshBasicMaterial({ color: lin(...INK_RGB) });
const hullMat = new THREE.MeshBasicMaterial({ color: lin(...INK_RGB), side: THREE.BackSide });
// light-driven line weight: the shell grows on the side away from the sun and thins on the lit side (k = 0.95 - 0.75 N.L,
// clamped 0.35-1.6), like the reference's brush line. inkT = the base offset baked into the geometry (hullGeo).
hullMat.onBeforeCompile = sh => {
  sh.uniforms.inkSun = INK_SUN;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float inkT; uniform vec3 inkSun;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      float ndl = dot(normalize(mat3(modelMatrix) * normal), inkSun);
      transformed += normal * inkT * (clamp(1.0 - 0.45 * ndl, 0.8, 1.45) - 1.0);   // lit side never under ~0.6x: the reference line stays bold all round (thick/thin ~2)`);
};
// what every figure shares: the ink and outline materials and the scene's light uniforms. A figure never writes or disposes
// them (Object.freeze would not stop a colour write: test/unit/stick-shared-materials.test.mjs checks their values)
export const SHARED = { inkMat, hullMat, PLACE, INK_SUN };
// a mesh's own copy of a geometry the part cache holds (engine/figure/cache.js: shared with other figures, the cache
// disposes it), made before the first write to its vertices (a hat tucks the hair under it, skinToNeck binds lengths to the
// neck), so every other figure wearing the shape keeps it as built
export function ownGeometry(o) {
  const g = o.geometry; if (!g.userData.cached) return g;
  const c = g.clone(); c.userData = { ...g.userData }; delete c.userData.cached; delete c.userData.rest;
  return (o.geometry = c);
}
export const disposeTree = top => top.traverse(o => {
  const own = !o.userData.sharedMap;   // a face mark's card: its plane and its mark texture are every figure's (faces.js card)
  if (own && !o.geometry?.userData.cached) o.geometry?.dispose();
  for (const m of [o.material].flat()) if (m && m !== inkMat && m !== hullMat) { if (own) for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
});

// ------------------------------------------------------------------ outline
// A hull's arrays depend only on its source's positions, index and t: the same again (an outfit's figure built again, a Tủ
// click) is rebuilt from the arrays kept from the first, not merged and given normals again (~25 % of an outfit's build), the
// oldest dropped past HULL_FLOATS. The rest is the source's, as geo.clone() gives it: its class (quay/stage.js headBall and
// engine/solids.js read it), type, parameters, groups, draw range, name, bounds and its userData (the same object). A rebuild
// draws as many uuids from Math.random as making it does (two clones): a page's later draws, its AO noise among them, stay put
const HULLS = new Map(), HULL_FLOATS = 6e6; let hullFloats = 0;
const hullKey = (pos, idx, t) => { let h = 2166136261; const w = new Uint32Array(pos.buffer, pos.byteOffset, pos.length);
  for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w[i], 16777619); if (idx) for (let i = 0; i < idx.length; i++) h = Math.imul(h ^ idx[i], 16777619);
  return `${t}|${pos.length}|${idx?.length ?? -1}|${h >>> 0}`; };
const same = (a, b) => { if (a === b) return true; if (!a || !b || a.length !== b.length || a.constructor !== b.constructor) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const kept = g => ({ attrs: Object.entries(g.attributes).map(([k, a]) => [k, a.array.slice(), a.itemSize, a.normalized]), index: g.index && g.index.array.slice() });
function rebuilt(geo, k) {
  const g = Reflect.construct(THREE.BufferGeometry, [], geo.constructor); THREE.MathUtils.generateUUID();
  g.type = geo.type; if (geo.parameters) g.parameters = Object.assign({}, geo.parameters);
  g.name = geo.name; g.userData = geo.userData; g.morphTargetsRelative = geo.morphTargetsRelative;
  g.boundingBox = geo.boundingBox && geo.boundingBox.clone(); g.boundingSphere = geo.boundingSphere && geo.boundingSphere.clone();
  for (const [n, a, size, norm] of k.attrs) g.setAttribute(n, new THREE.BufferAttribute(a.slice(), size, norm));
  if (k.index) g.setIndex(new THREE.BufferAttribute(k.index.slice(), 1));
  for (const x of geo.groups) g.addGroup(x.start, x.count, x.materialIndex);
  g.setDrawRange(geo.drawRange.start, geo.drawRange.count);
  return g;
}
export function hullGeo(geo, t) {
  const P = geo.attributes.position, pos = P.array, idx = geo.index?.array ?? null;
  if (P.isInterleavedBufferAttribute || !(pos instanceof Float32Array) || geo.morphAttributes.position?.length) return makeHull(geo, t);
  const k = hullKey(pos, idx, t), list = HULLS.get(k) || [];
  const hit = list.find(e => same(e.pos, pos) && same(e.idx, idx));
  HULLS.delete(k); HULLS.set(k, list);
  if (hit) return rebuilt(geo, hit.hull);
  const hull = makeHull(geo, t), K = kept(hull), n = pos.length + (idx?.length ?? 0) + K.attrs.reduce((a, [, x]) => a + x.length, 0) + (K.index?.length ?? 0);
  list.push({ pos: pos.slice(), idx: idx && idx.slice(), hull: K, n }); hullFloats += n;
  for (const [key, l] of HULLS) { if (hullFloats <= HULL_FLOATS || key === k) break; for (const e of l) hullFloats -= e.n; HULLS.delete(key); }
  return hull;
}
function makeHull(geo, t) {
  let g = geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  g = mergeVertices(g, 1e-5); g.computeVertexNormals();          // shared normals so the shell never cracks at seams
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * t, p.getY(i) + n.getY(i) * t, p.getZ(i) + n.getZ(i) * t);
  g.setAttribute('inkT', new THREE.Float32BufferAttribute(new Float32Array(p.count).fill(t), 1));
  return g;
}
export function solid(geo, mat, t = INK_T, hullSrc = geo) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
  const h = new THREE.Mesh(hullGeo(hullSrc, t), hullMat); h.castShadow = false; h.receiveShadow = false;
  m.add(h); return m;
}

// ------------------------------------------------------------------ geometry helpers
const ell = (lat, lon, out = 0) => new THREE.Vector3((HA + out) * Math.cos(lat) * Math.sin(lon), (HB + out) * Math.sin(lat), (HA + out) * Math.cos(lat) * Math.cos(lon));
export function lathe(profile, seg = 64) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y)), seg);
  g.rotateY(Math.PI);                                            // lathe seam to the back, front of the texture at u = 0.5
  return g;
}
// closed band hugging the head between two latitudes, rounded top and bottom
function bandGeo(lat0, lat1, thick, n = 14) {
  const pr = [];
  for (let i = 0; i <= n; i++) {
    const s = i / n, la = lat0 + (lat1 - lat0) * s, t = thick * Math.pow(Math.sin(Math.PI * s), 0.35) + 0.004 * W;
    pr.push([(HA + t) * Math.cos(la), (HB + t) * Math.sin(la)]);
  }
  for (let i = n; i >= 0; i--) { const la = lat0 + (lat1 - lat0) * i / n; pr.push([(HA - 0.01 * W) * Math.cos(la), (HB - 0.01 * W) * Math.sin(la)]); }
  pr.push(pr[0]);
  return lathe(pr);
}
// flat crescent brim sticking out in front, attached at height y where the head radius is rIn
function brimGeo(rIn, rx, rz, span = 80) {
  const s = new THREE.Shape(), N = 28;
  for (let i = 0; i <= N; i++) { const a = (-span + 2 * span * i / N) * DEG; const p = [Math.sin(a) * rx, Math.cos(a) * rz]; i ? s.lineTo(...p) : s.moveTo(...p); }
  for (let i = N; i >= 0; i--) { const a = (-span + 2 * span * i / N) * DEG; s.lineTo(Math.sin(a) * rIn, Math.cos(a) * rIn); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.012 * W, bevelEnabled: true, bevelThickness: 0.010 * W, bevelSize: 0.010 * W, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(Math.PI / 2); g.userData.sheet = true;
  return g;
}

// ------------------------------------------------------------------ hair and hats (built round the head centre)
const hairMat = col => toon(col, { shade: [0.82, 0.79, 0.93], sheen: 0, rough: 1, rim: 0.12 });   // near-flat: a deep shade tone turns the curl bumps into dark blotches
// One closed mass: from the head centre, the surface sits where each ray leaves the union of the curl spheres,
// so the silhouette is scalloped but there is one mesh and one hull (no inner outlines between curls).
// Where mask(dir) is 0 the surface tucks inside the head and is never seen.
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function massGeo(balls, mask, tilt, soft = 0) {
  const g = new THREE.SphereGeometry(1, 128, 96), p = g.attributes.position, d = new THREE.Vector3();
  const c = Math.cos(tilt), s = Math.sin(tilt);
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    const lat = Math.asin(Math.max(-1, Math.min(1, d.y * c - d.z * s))), lon = Math.atan2(d.x, d.y * s + d.z * c);  // in the band's tilted frame
    const inner = 0.94 / Math.hypot(d.x / HA, d.y / HB, d.z / HA);
    let u = inner;
    const m = mask(lat, lon);
    if (m > 0) {
      let acc = soft ? Math.exp(inner / soft) : 0;
      for (const [bx, by, bz, br] of balls) {
        const bd = d.x * bx + d.y * by + d.z * bz, disc = bd * bd - (bx * bx + by * by + bz * bz) + br * br;
        if (disc >= 0) { const h = bd + Math.sqrt(disc); u = Math.max(u, h); if (soft) acc += Math.exp(h / soft); }
      }
      if (soft) u = soft * Math.log(acc);                         // smooth max: rounded valleys
    }
    const r = inner + (u - inner) * m;                             // soft mask: the hairline is a slope, not a jagged wall
    p.setXYZ(i, d.x * r, d.y * r, d.z * r);
  }
  g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-6); m.computeVertexNormals(); return m;
}
// curls' shape, colour-free: the mass and its ink hull (kit/cast/parts/hair.js keeps it in the part cache by tilt)
export function curlsShape(tilt = 18) {
  const balls = [], t = -tilt * DEG, c = Math.cos(t), s = Math.sin(t);
  const add = (lat, lon, r, out) => { const p = ell(lat, lon, out); balls.push([p.x, p.y * c - p.z * s, p.y * s + p.z * c, r]); };
  for (let i = 0; i < 12; i++) add(42 * DEG, (i * 30 + 15) * DEG, 0.17 * W * (1 + 0.10 * Math.sin(i * 2.1)), -0.03 * W);
  for (let i = 0; i < 8; i++) add(62 * DEG, (i * 45) * DEG, 0.17 * W, -0.04 * W);
  for (let i = 0; i < 4; i++) add(80 * DEG, (i * 90 + 45) * DEG, 0.16 * W, -0.05 * W);
  for (let i = 0; i < 9; i++) add(10 * DEG, (100 + i * 20) * DEG, 0.16 * W, -0.04 * W);   // down the back, under the band
  for (let i = 0; i < 7; i++) add(-14 * DEG, (120 + i * 20) * DEG, 0.15 * W, -0.05 * W);
  for (let i = 0; i < 5; i++) add(-34 * DEG, (140 + i * 20) * DEG, 0.13 * W, -0.06 * W);
  // above the band everywhere; below it only at the back and sides (the face stays clear)
  const mask = (lat, lon) => { const L = lat / DEG, O = Math.abs(lon) / DEG;
    return Math.max(sm(33, 39, L), sm(88, 102, O) * sm(-48, -40, L), sm(74, 86, O) * sm(2, 9, L)); };
  // one smooth sculpted mass (reference hair is a clean solid shape, never a pile of balls): a soft union of the curls,
  // its hull from rounded valleys: no folds, no inner lines
  const geo = massGeo(balls, mask, -t, 0.034 * W);
  return { geo, hull: hullGeo(geo, INK_T) };
}
// curls on their shape in one colour. No received shadow: the bumps would self-shadow into acne
export function curlsDress(sh, col) {
  const mop = new THREE.Mesh(sh.geo, hairMat(col)); mop.castShadow = true; mop.receiveShadow = false;
  const h = new THREE.Mesh(sh.hull, hullMat); h.castShadow = false; h.receiveShadow = false; mop.add(h);
  const g = new THREE.Group(); g.add(mop);
  return g;
}
export function curls(col = [0.45, 0.25, 0.12], tilt = 18) {
  return Object.assign(() => curlsDress(curlsShape(tilt), col), { part: 'curls', params: { col, tilt } });
}
export function hairCap(col = [0.30, 0.19, 0.12], tilt = 20) {
  return Object.assign(() => {
    const pr = [[0, -0.30 * W]];
    for (let i = 0; i <= 16; i++) { const la = (8 + 82 * i / 16) * DEG; pr.push([(HA + 0.03 * W) * Math.cos(la), (HB + 0.035 * W) * Math.sin(la)]); }
    const g = new THREE.Group(); g.rotation.x = -tilt * DEG;
    const cap = solid(lathe(pr, 48), hairMat(col)); g.add(cap);
    return g;
  }, { part: 'hairCap', params: { col, tilt } });
}
// flat cap (Bram, bible v1.1: "flat cap with a pale grey band" - his thumbnail silhouette): a low wide crown that
// overhangs the head, a short stiff peak at the front, and a pale band round the bottom that always shows
export function flatCap(col = [0.13, 0.15, 0.22], band = [0.80, 0.82, 0.86], tilt = 16) {
  return Object.assign(() => {
    const g = new THREE.Group(); g.rotation.x = -tilt * DEG;
    const y0 = 0.31 * W, R = 0.50 * W, Hc = 0.17 * W, pr = [[0, y0], [R * 0.95, y0]];   // sits above the brows (never over the eyes; round 4: ep1 close shot)
    for (let i = 0; i <= 14; i++) { const a = 90 * i / 14 * DEG; pr.push([R * Math.pow(Math.cos(a), 0.4) * (1 + 0.06 * Math.sin(2 * a)), y0 + Hc * Math.sin(a)]); }
    const crown = solid(lathe(pr, 64), toon(col, { sheen: 0, rough: 1, char: 1 })); crown.scale.set(1, 1, 1.08); crown.position.z = 0.04 * W; g.add(crown);
    g.add(solid(bandGeo(30 * DEG, 42 * DEG, 0.07 * W), toon(band, { sheen: 0, rough: 1, char: 1 })));
    const peak = solid(brimGeo(HA * Math.cos(34 * DEG) + 0.03 * W, 0.50 * W, 0.68 * W), toon(col.map(c => c * 0.8), { sheen: 0, rough: 1, char: 1 }));
    peak.position.set(0, y0 - 0.01 * W, 0); peak.rotation.x = 0.22; g.add(peak);
    return g;
  }, { part: 'flatCap', params: { col, band, tilt } });
}
function stripeTex(base, draw) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const c = cv.getContext('2d');
  c.fillStyle = css(base); c.fillRect(0, 0, 1024, 128); draw(c);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function bandana(col = [0.86, 0.06, 0.06], tilt = 18) {
  return Object.assign(() => {
    // the band's outer face is the first half of the lathe profile (v 0..0.5); chevrons sit at the front (u 0.5)
    const map = stripeTex(col, c => {
      c.strokeStyle = '#fff'; c.lineWidth = 11; c.lineCap = 'round'; c.lineJoin = 'round';
      for (let i = -2; i <= 2; i++) { const x = 512 + i * 40; c.beginPath(); c.moveTo(x - 9, 128 * (1 - 0.40)); c.lineTo(x + 7, 128 * (1 - 0.25)); c.lineTo(x - 9, 128 * (1 - 0.10)); c.stroke(); }
    });
    const g = new THREE.Group(); g.rotation.x = -tilt * DEG;
    g.add(solid(bandGeo(17 * DEG, 37 * DEG, 0.05 * W), toon([1, 1, 1], { map, sheen: 0.2 })));
    const m = toon(col, { sheen: 0.2 });
    for (const [lat, ry] of [[24, 0.5], [12, -0.4]]) {                 // knot tails at the back-right
      const k = new THREE.SphereGeometry(1, 16, 10); k.scale(0.05 * W, 0.12 * W, 0.025 * W);
      const t = solid(k, m); const p = ell(lat * DEG, 118 * DEG, 0.14 * W); t.position.copy(p); t.rotation.set(0, 128 * DEG, ry); g.add(t);
    }
    return g;
  }, { part: 'bandana', params: { col, tilt } });
}
export function visor(col = [0.10, 0.42, 0.30], tilt = 12) {
  return Object.assign(() => {
    const g = new THREE.Group(); g.rotation.x = -tilt * DEG;
    g.add(solid(bandGeo(22 * DEG, 38 * DEG, 0.06 * W), toon(col, { sheen: 0.3 })));
    const la = 22 * DEG, y = HB * Math.sin(la), rIn = HA * Math.cos(la) + 0.02 * W;
    const brim = solid(brimGeo(rIn, 0.62 * W, 0.86 * W), toon(col.map(c => Math.min(1, c * 1.5 + 0.05)), { sheen: 0.4, rough: 0.3 }));
    brim.position.set(0, y + 0.01 * W, 0); brim.rotation.x = 0.30; g.add(brim);
    return g;
  }, { part: 'visor', params: { col, tilt } });
}
export function guardCap(col = [0.10, 0.15, 0.32], tilt = 8) {
  return Object.assign(() => {
    const g = new THREE.Group(); g.rotation.x = -tilt * DEG;
    const y0 = 0.10 * W, R = 0.56 * W, Hc = 0.42 * W, pr = [[0, y0], [R * 0.9, y0]];
    for (let i = 0; i <= 16; i++) { const a = 90 * i / 16 * DEG; pr.push([R * Math.pow(Math.cos(a), 0.55), y0 + Hc * Math.sin(a)]); }
    g.add(solid(lathe(pr, 64), toon(col, { sheen: 0.35, rough: 0.35 })));
    const band = solid(bandGeo(4 * DEG, 14 * DEG, 0.07 * W), toon(col.map(c => c * 0.55), { sheen: 0.2 })); g.add(band);
    const brim = solid(brimGeo(HA * Math.cos(12 * DEG) + 0.03 * W, 0.62 * W, 0.92 * W), toon([0.03, 0.04, 0.08], { sheen: 0.5, rough: 0.25 }));
    brim.position.set(0, y0, 0); brim.rotation.x = 0.16; g.add(brim);
    const bg = new THREE.CylinderGeometry(0.06 * W, 0.06 * W, 0.03 * W, 24); bg.rotateX(Math.PI / 2);
    const badge = solid(bg, toon([1.0, 0.72, 0.16], { sheen: 0.8, rough: 0.2, shade: [0.7, 0.55, 0.5] }), INK_T * 0.6);
    const a = 42 * DEG; badge.position.set(0, y0 + Hc * Math.sin(a), R * Math.pow(Math.cos(a), 0.55) + 0.01 * W); badge.rotation.x = -0.5;
    g.add(badge);
    return g;
  }, { part: 'guardCap', params: { col, tilt } });
}
// frames are tubes drawn ON the head surface (projected straight back onto it), so they hug it from any angle
function glasses() {
  const g = new THREE.Group(), r = 0.112 * W, lift = 0.022 * W;
  const onHead = (x, y) => { const z = HA * Math.sqrt(Math.max(0.02, 1 - (x / HA) ** 2 - (y / HB) ** 2)); const n = new THREE.Vector3(x / HA ** 2, y / HB ** 2, z / HA ** 2).normalize(); return new THREE.Vector3(x, y, z).addScaledVector(n, lift); };
  const tube = pts => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, pts.length > 3), 64, 0.013 * W, 8, pts.length > 3), inkMat); m.castShadow = true; return m; };
  for (const s of [-1, 1]) g.add(tube(Array.from({ length: 40 }, (_, i) => { const a = 2 * Math.PI * i / 40; return onHead(s * 0.15 * W + r * Math.cos(a), 0.02 * W + r * Math.sin(a)); })));
  g.add(tube([onHead(-0.038 * W, 0.03 * W), onHead(0, 0.038 * W), onHead(0.038 * W, 0.03 * W)]));
  return g;
}

// hats and hair sit HAT_LIFT higher than they were modelled so the brows always show
export const HAT_LIFT = 0.035;
const _nm = new THREE.Matrix4(), _hm2 = new THREE.Matrix4();
// a neck-bound hair group (toonHair st.neck): each vertex a blend of the head and the neck, skin-weight style. On the head at the
// lengths' top (userData.neckTop, m in the head frame), on the neck userData.neckRamp m below it: the crown never leaves the head,
// the hem does not swing with every nod. Rest positions are kept on the geometry; normals stay the rest ones (toon shading)
const _sv = new THREE.Vector3(), _sw = new THREE.Vector3();
function skinToNeck(G, M) {
  const top = G.userData.neckTop, ramp = G.userData.neckRamp;
  G.traverse(o => { if (!o.isMesh) return; const P = ownGeometry(o).attributes.position, R = (o.geometry.userData.rest ||= P.array.slice());
    for (let i = 0; i < P.count; i++) { _sv.set(R[3 * i], R[3 * i + 1], R[3 * i + 2]); let t = Math.max(0, Math.min(1, (top - _sv.y) / ramp)); t = t * t * (3 - 2 * t);
      if (t > 0) { _sw.copy(_sv).applyMatrix4(M); _sv.lerp(_sw, t); } P.setXYZ(i, _sv.x, _sv.y, _sv.z); }
    P.needsUpdate = true; o.geometry.computeBoundingSphere(); });
}
// Kai 11/11: "the reference face and line are very 2D, ours is a 3D sphere". The head is drawn flat (unlit white, one thin
// shade crescent at the edge, no light gradient) and, whenever a camera is given, the face is a flat card that always faces
// the lens and slides across the head disc as the head turns (clipped by its edge), instead of a texture wrapped round a sphere.
// flat head: unlit fill, a thin crescent of shade inside the silhouette on the side away from the key (screen down-right,
// reference sRGB 251/246/243 lit, 230/219/231 shade), lightly tinted by the place light so a night head is not a lamp
function flatHeadMat(rgb, shade) {
  const U = { uColor: { value: lin(...rgb) }, uShade: { value: lin(...shade) }, uPlaceLit: PLACE.lit, uFill: { value: -2 }, uFillCol: { value: lin(...FILL_RGB) } };
  const m = new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec2 vP;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = vec2(position.x / ${HA.toFixed(5)}, position.y / ${HB.toFixed(5)}); gl_Position = projectionMatrix * mv;
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform vec3 uColor, uShade, uPlaceLit, uFillCol; uniform float uFill; varying vec3 vN; varying vec3 vV; varying vec2 vP;
      #include <logdepthbuf_pars_fragment>
      void main(){
      #include <logdepthbuf_fragment>
        // a soft top-to-bottom wash (reference: top 255/253/250, middle 246/243/239, bottom 220/210/218) plus a thin
        // crescent at the edge on the shadow side; never a lit 3D ball
        vec3 n = normalize(vN);
        float edge = 1.0 - clamp(dot(n, normalize(vV)), 0.0, 1.0);
        float side = clamp(0.35 + 0.9 * dot(normalize(n.xy + 1e-4), normalize(vec2(0.55, -0.85))), 0.0, 1.0);
        float k = max(max(0.85 * smoothstep(0.35, -0.95, n.y), 0.55 * smoothstep(0.5, 0.95, edge)), smoothstep(0.6, 0.9, edge) * side);
        // rage fill (verb face_fill): colour rises from the chin like a liquid, a soft wavy surface line
        float lvl = uFill + 0.035 * sin(vP.x * 9.0 + uFill * 14.0);
        vec3 base = mix(uColor, uFillCol, smoothstep(lvl + 0.03, lvl - 0.03, vP.y));
        vec3 c = mix(base, base * uShade, k) * mix(vec3(1.0), uPlaceLit, 0.25);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` });
  m.color = U.uColor.value;            // S.face tints it for rage through .color, like the toon material
  return m;
}
// the face shell: a unit front hemisphere (+z) kept as the base; aimShell lays it on the head toward the head-local lens
// direction d (unit), on the head's ellipsoid, with the uv of each point its position across the lens
const SHELL_R = 1.015, HEAD_UP = new THREE.Vector3(0, 1, 0), _hU = new THREE.Vector3(), _fU = new THREE.Vector3(), _sx = new THREE.Vector3(), _sy = new THREE.Vector3(), _sz = new THREE.Vector3(), _sp = new THREE.Vector3();
export function faceShell() {
  const g = new THREE.SphereGeometry(1, 40, 30, 0, Math.PI, 0, Math.PI);
  g.userData.base = g.attributes.position.array.slice(); g.userData.d = null;
  return g;
}
function aimShell(g, d, up) {
  const last = g.userData.d, k = [d.x, d.y, d.z, up.x, up.y, up.z]; if (last && k.every((v, i) => Math.abs(v - last[i]) < 1e-5)) return;
  g.userData.d = k;
  _sz.copy(d); _sx.copy(up).cross(_sz); if (_sx.lengthSq() < 1e-6) _sx.set(1, 0, 0); _sx.normalize(); _sy.crossVectors(_sz, _sx);
  g.userData.sy = _sy.toArray();
  const B0 = g.userData.base, p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const bx = B0[3 * i], by = B0[3 * i + 1], bz = B0[3 * i + 2];
    _sp.set(0, 0, 0).addScaledVector(_sx, bx).addScaledVector(_sy, by).addScaledVector(_sz, bz).multiplyScalar(HA * SHELL_R); _sp.y *= HEAD_H;
    p.setXYZ(i, _sp.x, _sp.y, _sp.z); uv.setXY(i, 0.5 + _sp.dot(_sx) / W, 0.5 + _sp.dot(_sy) / W);
  }
  p.needsUpdate = true; uv.needsUpdate = true; g.computeBoundingSphere();
}
// lays the face shell on the head toward the head-local lens direction d with the HEAD's up (Kai 23/11, Ep1 v12: with the
// world's up, as the flat card stood, the face stayed level while the teller's head tilted 13 deg to the phone, and slid
// round it); returns faceRoll
export function layFace(g, d) { aimShell(g, d, HEAD_UP); return faceRollOf(g, d); }
// faceRoll (deg): how far the shell's drawn up (the frame aimShell laid it with) is turned from the head's own up, both seen
// along the lens (tools/gates/facegate.mjs)
export function faceRollOf(g, d) {
  const sy = g.userData.sy; if (!sy) return 0;
  _fU.fromArray(sy); _hU.set(0, 1, 0).addScaledVector(d, -d.y);
  return _fU.lengthSq() > 1e-8 && _hU.lengthSq() > 1e-8 ? +(_fU.angleTo(_hU) / DEG).toFixed(1) : 0;
}
// spherical patch just above the head; UVs are the straight-on projection, so from the front it reads as the flat 2D face
function facePatch() {
  const R = 1.012, g = new THREE.SphereGeometry(HA * R, 48, 36, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.80, 1.6);
  g.scale(1, HEAD_H, 1);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / W, 0.5 + p.getY(i) / W);
  return g;
}

// ------------------------------------------------------------------ clothes (painted on the torso texture)
const TEX_W = 1536, TEX_H = 864;
function clothesCanvas(spec) {
  const T = TORSO, r = T.w / 2, v0 = T.cy - T.h / 2;
  const cv = document.createElement('canvas'); cv.width = TEX_W; cv.height = TEX_H; const g = cv.getContext('2d');
  // (u, v) on the front (W units) -> texture pixel; u wraps round the capsule by angle
  const P = (u, v) => [(0.5 + Math.asin(Math.max(-1, Math.min(1, u / r))) / (2 * Math.PI)) * TEX_W, (1 - (v - v0) / T.h) * TEX_H];
  const k = TEX_H / T.h;                                         // px per W, so widths stay in W units
  const poly = (pts, fill, ink = 0) => { g.beginPath(); pts.forEach((q, i) => { const [x, y] = P(...q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
    if (ink) { g.lineWidth = ink * k * 2; g.strokeStyle = css(INK_RGB); g.lineJoin = 'round'; g.stroke(); } g.fillStyle = css(fill); g.fill(); };
  const line = (pts, w, col) => { g.beginPath(); pts.forEach((q, i) => { const [x, y] = P(...q); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.lineWidth = w * k; g.strokeStyle = css(col); g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  const dot = (c, rr, col) => { const [x, y] = P(...c); g.beginPath(); g.arc(x, y, rr * k, 0, Math.PI * 2); g.fillStyle = css(col); g.fill(); };
  const dense = (a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  const sh = spec.shirt || CREAM, white = Math.min(...sh) > 0.9;          // a white shirt is the reference's cream body
  g.fillStyle = css(white ? CREAM : sh); g.fillRect(0, 0, TEX_W, TEX_H);
  const top = T.cy + T.h / 2, BRASS = [1.0, 0.70, 0.16];
  for (const c of spec.clothes || []) {
    if (c.vest) {
      g.fillStyle = css(c.vest); g.fillRect(0, 0, TEX_W, TEX_H);
      if (c.check) { g.strokeStyle = css(c.check); g.globalAlpha = 0.85; g.lineWidth = 0.022 * k; const s = 0.13 * k;      // window-pane check
        for (let x = 0; x < TEX_W; x += s) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, TEX_H); g.stroke(); }
        for (let y = 0; y < TEX_H; y += s) { g.beginPath(); g.moveTo(0, y); g.lineTo(TEX_W, y); g.stroke(); } g.globalAlpha = 1; }
      if (c.pin) { g.fillStyle = css(c.pin); const s = 0.085 * k; for (let x = 0; x < TEX_W; x += s) g.fillRect(x, 0, 0.026 * k, TEX_H); }
      const L = s => [[s * 0.075, top + 0.02], [s * 0.075, top - 0.02], [s * 0.115, T.cy + 0.05], [s * 0.10, v0 + 0.03], [s * 0.10, v0 - 0.02]];
      const strip = [...L(-1).flatMap((q, i, a) => i ? dense(a[i - 1], q, 6).slice(1) : [q]), ...L(1).reverse().flatMap((q, i, a) => i ? dense(a[i - 1], q, 6).slice(1) : [q])];
      poly(strip, spec.shirt || [1, 1, 1]);
      for (const s of [-1, 1]) { line(L(s).slice(1, 4), 0.020, INK_RGB); dot([s * 0.19, T.cy + 0.14], 0.028, BRASS); }
      if (c.strap) {
        const a = [-T.w * 0.34, T.cy + T.h * 0.40], b = [T.w * 0.44, T.cy - T.h * 0.30];
        line(dense(a, b, 20), 0.085, INK_RGB); line(dense(a, b, 20), 0.050, c.strap);
      }
    }
    if (c.kerchief) {                                             // a knotted neckerchief under the chin, the point down the chest
      const t0 = top - 0.06; poly([[-0.16, t0], [0.16, t0], [0, t0 - 0.30]], c.kerchief, 0.010);
      dot([0, t0 - 0.02], 0.045, c.kerchief.map(x => x * 0.75));
    }
    if (c.tie) {
      const t0 = top - 0.10;
      poly([[-0.045, t0], [0.045, t0], [0.075, t0 - 0.42], [0, t0 - 0.52], [-0.075, t0 - 0.42]], c.tie, 0.010);
      for (let i = 0; i < 4; i++) { const v = t0 - 0.08 - i * 0.10; line([[-0.05 - i * 0.006, v - 0.03], [0.05 + i * 0.006, v + 0.02]], 0.028, c.stripe || [1.0, 0.72, 0.35]); }
    }
    if (c.bowtie) {
      const v = top - 0.30;                                       // below the chin: the head hides the collar
      poly([[0, v], [-0.12, v - 0.07], [-0.12, v + 0.07]], c.bowtie, 0.009);
      poly([[0, v], [0.12, v + 0.07], [0.12, v - 0.07]], c.bowtie, 0.009);
      dot([0, v], 0.03, INK_RGB);
    }
    if (c.uniform) {
      const v = T.cy - T.h * 0.22;
      g.fillStyle = css([0.02, 0.02, 0.03]); const y = P(0, v)[1]; g.fillRect(0, y - 0.035 * k, TEX_W, 0.07 * k);
      poly([[-0.04, v - 0.04], [0.04, v - 0.04], [0.04, v + 0.04], [-0.04, v + 0.04]], BRASS, 0.007);
      dot([-0.14, T.cy + 0.22], 0.048, INK_RGB); dot([-0.14, T.cy + 0.22], 0.040, BRASS);
      for (const s of [-1, 1]) line(dense([s * 0.03, top - 0.02], [s * 0.05, v + 0.05], 8), 0.012, c.uniform.seam || [0.08, 0.11, 0.24]);
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function torsoGeo() {
  const T = TORSO, r = T.w / 2 * W, h = T.h * W, pr = [], n = 14;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI / 2 * i / n; pr.push([r * Math.cos(a), r + r * Math.sin(a)]); }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 * i / n; pr.push([r * Math.cos(a), h - r + r * Math.sin(a)]); }
  // an egg, not a pill: the reference bodies are fuller at the belly and narrower at the shoulders (QlDPM f600, VS1Z)
  for (const q of pr) { const u = q[1] / h; q[0] *= 1.10 - 0.20 * u * u; }
  const g = lathe(pr, 64); g.scale(1, 1, T.depth);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) / h);
  return g;
}

// ------------------------------------------------------------------ limbs
class Tube {
  constructor(n, r, radial = 10) {
    this.n = n; this.r = r; this.k = radial;
    const g = new THREE.BufferGeometry(), idx = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * radial * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * radial * 3), 3));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
      const a = i * radial + j, b = i * radial + (j + 1) % radial, c = a + radial, d = b + radial;
      idx.push(a, c, b, b, c, d);
    }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, inkMat); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
  }
  set(pts) {
    const { n, r, k } = this, P = this.mesh.geometry.attributes.position, N = this.mesh.geometry.attributes.normal;
    const t = new THREE.Vector3(), nr = new THREE.Vector3(0, 0, 1), bn = new THREE.Vector3(), d = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      t.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      if (i === 0) { nr.set(0, 0, 1); if (Math.abs(nr.dot(t)) > 0.9) nr.set(1, 0, 0); }
      nr.addScaledVector(t, -nr.dot(t)).normalize();             // parallel transport: no twist along the limb
      bn.crossVectors(t, nr);
      for (let j = 0; j < k; j++) {
        const a = 2 * Math.PI * j / k; d.copy(nr).multiplyScalar(Math.cos(a)).addScaledVector(bn, Math.sin(a));
        P.setXYZ(i * k + j, pts[i].x + d.x * r, pts[i].y + d.y * r, pts[i].z + d.z * r); N.setXYZ(i * k + j, d.x, d.y, d.z);
      }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
}
// Bone lengths (W). Leg = hip (v 1.38) to ankle (v 0.022) when straight; the arm hangs in a soft ~25 deg arc at rest.
// Arms 25 % longer than the first design (Kai 2026-11-12: at 0.41 the arm was shorter than the head and a raised hand hid
// behind it); both bones stay equal (ik() assumes it).
export const LIMB = { thigh: 0.679, shin: 0.679, upper: 0.5125, fore: 0.5125, stub: 0.122 };
// the foot (W): a heel behind the ankle as well as the toe in front, so the body has something to stand on (rig B2; a
// 4 cm toe stub with no heel put a standing body's centre of mass behind its feet). FOOT_R: the drawn line's radius,
// the height of the sole under a foot point
// out: the toe turned out from straight ahead (deg). A person's feet point forward with a few degrees of toe-out (gait
// studies: ~5-10); 55 deg (the first design) splayed them like a duck's
export const FOOT = { heel: 0.08, out: 8 };
const FOOT_R = 0.022;
// SOFT (the share of full reach above which a joint eases toward straight) and legReach live in body.js, so the
// motion library can build hips from legs without the renderer
export { legReach };
const ROUND = { leg: 0.40, arm: 0.50 };                          // bend roundness: control-point reach as a share of the bone
const V = (a) => new THREE.Vector3(a[0], a[1], a[2] || 0);
// Arms never rubber-hose: exact two-bone geometry down to an elbow of ARM_MIN_FLEX; past that the bones stretch at most
// ARM_STRETCH and the hand stops short of its target (the body's reach assist in pose() keeps targets inside reach).
// Legs never stretch: a foot past full reach stops short on the hip-to-target line, the leg straight (a planted foot
// brings the hips down to it instead, pose2's reach pass). The soft knee is already straight at full reach, so the
// clamp starts without a pop. (A stretch let a clip's keys pull a shin 11 % long, Trans_JumpWindow_Once frame 32.)
const ARM_MIN_FLEX = 15, ARM_STRETCH = 1.03;
// Two equal bones root -> joint -> end; pole = the side the joint points to. Returns the joint, the flex (deg, 0 = straight)
// and the end actually reached (a target past its reach is pulled in).
function ik(root, end, l, pole, soft, arm = false) {
  const ax = end.clone().sub(root); let d = Math.max(1e-6, ax.length()); ax.divideScalar(d);
  const rs = Math.cos(ARM_MIN_FLEX / 2 * DEG), reach = arm ? 2 * l * rs * ARM_STRETCH : 2 * l;
  if (d > reach) { d = reach; end = root.clone().addScaledVector(ax, d); }
  const r = d / (2 * l), full = rr => 2 * Math.acos(Math.min(1, rr));
  const half = arm ? (r <= rs ? full(r) / 2 : ARM_MIN_FLEX / 2 * DEG) : r <= soft ? full(r) / 2 : full(soft) / 2 * (1 - sm(soft, 1, r));
  const perp = pole.clone().normalize(); perp.addScaledVector(ax, -perp.dot(ax));
  if (arm) {                                                       // pole near the arm's axis: blend toward down-and-out
    const fb = new THREE.Vector3(Math.sign(pole.x || 1) * 0.5, -1, -0.2).normalize(); fb.addScaledVector(ax, -fb.dot(ax));
    const w = Math.max(0, 1 - perp.length() / 0.45); perp.multiplyScalar(1 - w).addScaledVector(fb, w);
  }
  if (perp.lengthSq() < 1e-8) perp.set(0, 0, 1).addScaledVector(ax, -ax.z);
  perp.normalize();
  const joint = root.clone().addScaledVector(ax, d / 2).addScaledVector(perp, d / 2 * Math.tan(half));
  return { joint, flex: 2 * half / DEG, end };
}
// One smooth tube through root, joint and end: two quadratic arcs sharing the chord direction as tangent at the joint,
// resampled to n points evenly by arc length (W units in, metres out).
// fold (legs): past 60 deg of flex the roundness fades to a near-sharp joint by 120 deg. The control points lie along the
// root-to-end line, which a deep fold makes short and crosswise to both bones: a round bend there balloons into a loop
// (a knee in a climb or a squat drawn as a rubber hose), so a deep knee is drawn as an angle
function hose(a, k, e, round, n, fold = false) {
  if (fold) { const u = k.clone().sub(a).normalize(), v = e.clone().sub(k).normalize(), fl = Math.acos(Math.max(-1, Math.min(1, u.dot(v)))) / DEG;
    round *= 1 - 0.85 * Math.max(0, Math.min(1, (fl - 60) / 60)); }
  const t = e.clone().sub(a).normalize(), l1 = a.distanceTo(k), l2 = k.distanceTo(e);
  const c1 = k.clone().addScaledVector(t, -round * l1), c2 = k.clone().addScaledVector(t, round * l2), dense = [];
  const q = (p0, c, p1, s) => new THREE.Vector3().copy(p0).multiplyScalar((1 - s) ** 2).addScaledVector(c, 2 * (1 - s) * s).addScaledVector(p1, s * s);
  for (let i = 0; i <= 24; i++) dense.push(q(a, c1, k, i / 24));
  for (let i = 1; i <= 24; i++) dense.push(q(k, c2, e, i / 24));
  const cum = [0]; for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + dense[i].distanceTo(dense[i - 1]));
  const out = [], tot = cum[cum.length - 1] || 1e-6; let j = 0;
  for (let i = 0; i < n; i++) {
    const s = tot * i / (n - 1); while (j < dense.length - 2 && cum[j + 1] < s) j++;
    const u = (s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]);
    out.push(dense[j].clone().lerp(dense[j + 1], Math.min(1, u)).multiplyScalar(W));
  }
  return out;
}
// FK arm in the figure's frame (gravity frame, not the leaning torso): fwd = upper arm swung forward (deg),
// out = away from the body (deg), flex = elbow bend (deg), the forearm folding forward and a little inward.
function armFK(sh, sg, a) {
  const f = (a.fwd || 0) * DEG, o = (a.out ?? 10) * DEG;
  const d = new THREE.Vector3(sg * Math.sin(o), -Math.cos(o) * Math.cos(f), Math.cos(o) * Math.sin(f)).normalize();
  const elbow = sh.clone().addScaledVector(d, LIMB.upper);
  const n = new THREE.Vector3(-sg * 0.25, 0, 1).addScaledVector(d, -new THREE.Vector3(-sg * 0.25, 0, 1).dot(d));
  if (n.lengthSq() < 1e-6) n.set(0, 1, 0);
  n.normalize();
  const fl = (a.flex ?? 25) * DEG, fd = d.clone().multiplyScalar(Math.cos(fl)).addScaledVector(n, Math.sin(fl));
  return { elbow, hand: elbow.clone().addScaledVector(fd, LIMB.fore) };
}

export function contactTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(cv);
}

// ------------------------------------------------------------------ reach assist
// When a hand target lies past REACH of the full arm, the body takes it there: the pelvis shifts toward it (weight onto
// the near leg), the torso rolls and pitches toward it, the shoulders twist, the knees give for a low target. A few
// damped Gauss-Newton steps on the over-reach, each parameter weighted by how readily a body uses it and held inside
// LIMITS of the pose it was given. Continuous in the targets, so a moving target never makes the body jump.
const REACH = 0.92;
const LIMITS = { dx: 0.28, lean: 20, pitch: [-12, 46], bob: [-0.18, 0.03], shTwist: 36 };
// how readily the body uses each (pitch 3 : lean 2 : pelvis shift 1.5 : twist 1.5 : knees 0.6), times the square of a
// natural step (0.1 W, 10 deg), so the shares do not depend on the units
const WEIGHT = { dx: 1.5 * 0.01, lean: 2 * 100, pitch: 3 * 100, bob: 0.6 * 0.01, shTwist: 1.5 * 100 };
const shoulderOf = (q, sg) => {
  const L = (q.lean || 0) * DEG, c = Math.cos(L), s = Math.sin(L), pt = (q.pitch || 0) * DEG, dx = q.dx || 0;
  const u = sg * TORSO.w * 0.40, y = SHOULDER_V + (q.shrug || 0) - HIP_V, yy = -u * s + y * c;
  const x = u * c + y * s + dx, a = (q.shTwist || 0) * DEG, uu = x - dx;
  return [dx + uu * Math.cos(a), yy * Math.cos(pt) + HIP_V + (q.bob || 0), yy * Math.sin(pt) + uu * Math.sin(a)];
};
export function reachAssist(P) {
  const front = new Set(P.front || []), T = [];
  for (const [side, sg] of [['L', -1], ['R', 1]]) {
    const h0 = P['hand' + side]; if (!h0) continue;
    const fk = P['armFK' + side], fw = fk ? Math.max(0, Math.min(1, fk.w ?? 1)) : 0;
    if (fw > 0.999) continue;
    T.push({ sg, w: 1 - fw, hand: [h0[0], h0[1], h0.length > 2 ? h0[2] : (front.has('arm' + side) ? 0.16 : 0.0)] });
  }
  if (!T.length) return P;
  const K = Object.keys(WEIGHT), q0 = Object.fromEntries(K.map(k => [k, P[k] || 0])), q = { ...q0, shrug: P.shrug || 0 };
  const lim = (k, x) => { const L = LIMITS[k], b = q0[k]; return Array.isArray(L) ? Math.max(Math.min(b, b + L[0]), Math.min(Math.max(b, b + L[1]), x)) : Math.max(b - L, Math.min(b + L, x)); };
  const over = (t, qq) => { const sh = shoulderOf(qq, t.sg); return Math.hypot(t.hand[0] - sh[0], t.hand[1] - sh[1], t.hand[2] - sh[2]) - REACH * 2 * LIMB.upper; };
  let moved = false;
  for (let it = 0; it < 6; it++) {
    for (const t of T) {
      const e = over(t, q); if (e <= 1e-5) continue;
      const g = {}; let gg = 0;
      for (const k of K) { const h = k === 'dx' || k === 'bob' ? 0.005 : 0.25, qq = { ...q, [k]: q[k] + h }; g[k] = (over(t, qq) - e) / h; gg += WEIGHT[k] * g[k] * g[k]; }
      if (gg < 1e-9) continue;
      for (const k of K) q[k] = lim(k, q[k] - 0.8 * t.w * e * WEIGHT[k] * g[k] / gg);   // a half-busy hand gets half the help
      moved = true;
    }
  }
  if (!moved) return P;
  return { ...P, ...Object.fromEntries(K.map(k => [k, q[k]])), assist: +Math.abs(q.pitch - q0.pitch + q.lean - q0.lean).toFixed(2) };
}

// ------------------------------------------------------------------ joint-space pose (motion v2)
// The body curves progressively from the hip (y = 0, body space, W) to the top of the torso: `bend` (forward) and `side`
// (toward the figure's +x) in degrees in total, `twist` about the spine by the top; `sq` squashes (-) or stretches (+) it
// about the hip, volume kept (x and z scale by 1 / sqrt of the y scale). Points above the top go on straight.
export const SPINE_L = TORSO.cy + TORSO.h / 2 - HIP_V, TORSO_Y0 = TORSO.cy - TORSO.h / 2 - HIP_V;
export function spineParams(sp = {}, sq = 0) {
  const f = (sp.bend || 0) * DEG, sd = (sp.side || 0) * DEG;
  return { th: Math.hypot(f, sd), phi: Math.atan2(sd, f), tw: (sp.twist || 0) * DEG, s: Math.max(0.4, 1 + sq) };
}
// bend one point (and optionally its normal) in place; returns the frame angle at its height
export function bendPt(B, v, n) {
  const k = 1 / Math.sqrt(B.s); let x = v.x * k, y = v.y * B.s, z = v.z * k;
  const L = SPINE_L * B.s, u = Math.max(0, Math.min(1, y / L)), t = B.tw * u, ct = Math.cos(t), st = Math.sin(t);
  [x, z] = [x * ct + z * st, -x * st + z * ct];
  const cp = Math.cos(B.phi), sp = Math.sin(B.phi);
  [x, z] = [x * cp - z * sp, x * sp + z * cp];
  let a = 0;
  if (y > 0 && B.th > 1e-5) {
    const R = L / B.th; a = B.th * Math.min(y, L) / L;
    const yb = (R - z) * Math.sin(a), zb = R - (R - z) * Math.cos(a), e = Math.max(0, y - L);
    y = yb + e * Math.cos(a); z = zb + e * Math.sin(a);
  }
  [x, z] = [x * cp + z * sp, -x * sp + z * cp];
  v.set(x, y, z);
  if (n) {
    let nx = n.x, ny = n.y, nz = n.z;
    [nx, nz] = [nx * ct + nz * st, -nx * st + nz * ct];
    [nx, nz] = [nx * cp - nz * sp, nx * sp + nz * cp];
    [ny, nz] = [ny * Math.cos(a) - nz * Math.sin(a), ny * Math.sin(a) + nz * Math.cos(a)];
    [nx, nz] = [nx * cp + nz * sp, -nx * sp + nz * cp];
    n.set(nx, ny, nz);
  }
  return a;
}
// the spine frame at height y (body space, W): where it is and how it is turned
const _Y = new THREE.Vector3(0, 1, 0), _X = new THREE.Vector3(1, 0, 0);
export function spineFrame(B, y) {
  const p = new THREE.Vector3(0, y, 0), a = bendPt(B, p), u = Math.max(0, Math.min(1, y / SPINE_L));
  const q = new THREE.Quaternion().setFromAxisAngle(_Y, B.phi).multiply(new THREE.Quaternion().setFromAxisAngle(_X, a))
    .multiply(new THREE.Quaternion().setFromAxisAngle(_Y, -B.phi)).multiply(new THREE.Quaternion().setFromAxisAngle(_Y, B.tw * u));
  return { p, q };
}
// an arm swung from the shoulder in the chest's frame: raise = out to the side (deg), swing = forward (deg), elbow = flex
// (deg), roll = turns the plane the elbow folds in (deg, + = the forearm folds up toward the face)
function armDirs(a, sg) {
  const d = new THREE.Vector3(0, -1, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), sg * (a.raise || 0) * DEG)
    .applyAxisAngle(_X, -(a.swing || 0) * DEG).normalize();
  const pref = new THREE.Vector3(-sg * 0.25, 0.3, 1).normalize().applyAxisAngle(d, sg * (a.roll || 0) * DEG);
  const b = pref.addScaledVector(d, -pref.dot(d)); if (b.lengthSq() < 1e-6) b.set(0, 1, 0); b.normalize();
  const fl = (a.elbow ?? 20) * DEG, fd = d.clone().multiplyScalar(Math.cos(fl)).addScaledVector(b, Math.sin(fl));
  return { d, fd, pole: b };
}

// ------------------------------------------------------------------ the figure
// the head's hair and hats from their builders, staged off the figure in a group placed as its hair group (hairG), with
// what follows from them: the solid the head wears (held props stop on it, body.js headWear) and the hair lengths bound to
// the neck. Points are taken in the head's own frame, so a figure already posed gets the same shell as a fresh build. A
// builder that throws takes the staged group down with it; wearHair puts a staged group on, the old hair disposed. On a
// figure (makeStick), the hair and hats swapped as a fresh build with spec.hair = fns would have them, the next pose placing
// them: S.stageHair(fns) builds them off the figure (a wardrobe tucks them there), S.wearHair(staged) puts them on and cannot
// fail (S.swapHair(staged) the same, handing back the old hair undisposed), S.dropHair(staged) lets them go, S.bakeHair(fns)
// is the two in one
// a part-cache geometry (never written: cast.js ownGeometry) -> its crown bins at the head-space matrix it was last staged at:
// a hair worn again is not binned again (a toon hair's 0.1-0.3 M vertices, 30 ms of a click on the Tủ)
const CROWNS = new WeakMap(), _cv = new THREE.Vector3();
function cachedCrown(geo, m) {
  const key = m.elements.join(), got = CROWNS.get(geo);
  if (got?.key === key) return got.grid;
  const grid = shellGrid(), P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) { _cv.fromBufferAttribute(P, i).applyMatrix4(m); crownAdd(grid, _cv.x, _cv.y, _cv.z, HA, HB); }
  CROWNS.set(geo, { key, grid }); return grid;
}
function stageHair(hairG, fns) {
  const group = new THREE.Group(); group.matrix.copy(hairG.matrix); group.matrixAutoUpdate = false;
  try { for (const f of fns) group.add(f()); } catch (e) { disposeTree(group); throw e; }
  group.updateMatrixWorld(true);
  const inHead = o => { const m = o.matrix.clone(); for (let q = o.parent; q; q = q.parent) m.premultiply(q.matrix); return m; };
  const crown = [], sheets = [], neckBound = [], grid = shellGrid(); group.traverse(o => { if (o.userData.neckBound) neckBound.push(o);
    if (!o.isMesh || o.material?.transparent || o.material?.blending === THREE.AdditiveBlending) return;
    const P = o.geometry.attributes.position, m = inHead(o), at = i => new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(m);
    if (!o.geometry.userData.sheet && o.geometry.userData.cached) { const c = cachedCrown(o.geometry, m); for (let k = 0; k < c.length; k++) if (c[k] > grid[k]) grid[k] = c[k]; return; }
    if (!o.geometry.userData.sheet) { for (let i = 0; i < P.count; i++) crown.push(at(i)); return; }
    const I = o.geometry.index; for (let i = 0; i < (I ? I.count : P.count); i += 3) sheets.push([0, 1, 2].map(j => at(I ? I.getX(i + j) : i + j))); });
  return { group, fns, wornShell: headWear(crown, sheets, HA, HB, { grid }), neckBound };
}
// o put under p at index i (null p: taken out) by the parent and children fields alone: no add or remove, no events, nothing
// that can throw. What a restore uses, so the scene graph's methods whose throw it undoes cannot stop it (engine/figure.js)
export function reparent(o, p, i = p?.children.length) {
  const q = o.parent; if (q) { const j = q.children.indexOf(o); if (j >= 0) q.children.splice(j, 1); }
  o.parent = p ?? null; if (p) p.children.splice(Math.min(i, p.children.length), 0, o);
}
// the staged hair moved onto hairG and the old moved off into a group of its own, references only (nothing disposed, no
// builder called): the caller disposes what it returns once the swap stands (engine/figure.js retires it after its commit).
// All or nothing: a throw on the way puts every child back where it was (hairG's in their order, the staged group's)
function swapHair(hairG, staged) {
  const old = new THREE.Group(), was = [...hairG.children], next = [...staged.group.children];
  try {
    for (const o of was) old.add(o);
    for (const o of next) hairG.add(o);
    hairG.updateMatrixWorld(true);
  } catch (e) { next.forEach((o, i) => reparent(o, staged.group, i)); was.forEach((o, i) => reparent(o, hairG, i)); throw e; }
  return old;
}
// from the end of a build on: a repainted torso, or anything on the figure but a hand prop, is a costume put on it. A costume
// keeps the girth it was put on at and is never taken off, so setGirth refuses a dressed figure (build it again instead)
function dressedSince(S, holders) {
  const torso = S.parts.torso, built = new Set(holders.flatMap(o => o.children)), map0 = torso.material.map;
  return () => torso.material.map !== map0 || holders.some(o => o.children.some(c => !built.has(c) && !Object.values(S.props).includes(c)));
}
// the torso and its ink shell back at their rest positions (the copies pose2 took before bending them)
const restBent = bent => { for (const b of bent || []) { const P = b.g.attributes.position, N = b.g.attributes.normal; P.array.set(b.p); N.array.set(b.n); P.needsUpdate = N.needsUpdate = true; b.g.computeBoundingSphere(); } };
// S.setBody(fields): body fields changed in place, as a fresh build of the spec with them would have them (null: the field
// left out); the next pose places them, as every pose reads them. Only what no build step reads: the skin, the mass and, on
// a figure no outfit was cut for (figure/plan.js bodyCost), the sizes. This is the spec it leaves
const SET_BODY = ['skin', 'scale', 'headScale', 'legScale', 'kg'];
function setBody(spec, b) {
  const out = { ...spec };
  for (const [k, v] of Object.entries(b)) { if (!SET_BODY.includes(k)) throw new Error(`setBody: ${k} is built in, not set (${SET_BODY.join(', ')})`); if (v == null) delete out[k]; else out[k] = v; }
  return out;
}
// engine-only under its own name: outside engine/ a figure is built with createFigure (engine/figure.js); codescore.mjs
// makeStickFiles and makeStickExported keep it so
export { makeStick as bareStick };
function makeStick(spec) {
  const root = new THREE.Group(); root.name = spec.name || 'stick'; root.userData.stick = true;   // look.js: no screen ink (own hull)
  const body = new THREE.Group(); root.add(body);
  // flat like the reference (a glossy lavender-blue body against flat off-white heads): a hard 2-step cel
  // ramp, no gloss, no rim light; the shade is a soft cool grey that never reaches the lit side; place light tints the
  // figure only a little (char: 1)
  // girth: a body silhouette per actor; 1 = the default, Bram is stocky, Mabel slim.
  // rimCool: a cool rim light on dark places (bible v1.1: a dark figure keeps an edge on any set darker than Y 95)
  let girth = spec.girth ?? 1; const rc = spec.rimCool ? 1 : 0;
  // body proportions (motion v2, styles/stick-man/motion-lib/bodies.js): scale = the whole figure from its soles; headScale =
  // the head (and its contact volume) larger than the body, on the same neck; legScale = shorter legs, the hip lowered with
  // them (feet stay where they are keyed); kg = the body's mass (a carried load's share of the centre of mass)
  let SC = spec.scale ?? 1, HK = spec.headScale ?? 1, LK = spec.legScale ?? 1, LT = LIMB.thigh * LK, DROP = (1 - LK) * 2 * LIMB.thigh, KG = spec.kg ?? 70; root.scale.setScalar(SC);
  const torso = solid(torsoGeo(), toon([1, 1, 1], { map: clothesCanvas(spec), sheen: 0, rough: 1, rim: 0, soft: 0, shade: [0.78, 0.78, 0.86], char: 1, rimCool: rc }));
  const restTorso = () => { torso.scale.set(girth, 1, 0.9 + 0.1 * girth); torso.position.set(0, (TORSO.cy - TORSO.h / 2 - HIP_V) * W, 0); }; restTorso(); body.add(torso);

  const head = new THREE.Group(); root.add(head);
  const hg = new THREE.SphereGeometry(HA, 64, 40); hg.scale(1, HEAD_H, 1);
  const headSolid = solid(hg, flatHeadMat(spec.skin || HEAD_FLAT, [0.80, 0.77, 0.84]));
  headSolid.receiveShadow = false;   // no hard cast shadows from hair or hats on the face (a lit white triangle cut the face, ep01 f1240); the reference head is one soft white form
  head.add(headSolid);
  const rig = new THREE.Group(); head.add(rig);
  // spec.faceTop (W): the top of the face plate a hood or a cap leaves open (faces.js drawFaceState o.top); spec.faceTurn:
  // how far the face slides round the head with the skull's yaw (0.8 default; a hood's opening wants the marks further in)
  // (spec.faceTopSide / faceTopUp: how much lower that top is in profile / seen from above; spec.faceEdge: [z0, ramp] where the face fades going round)
  // (spec.faceAge: elder | teen | child | toddler draws the s2 face at that age, facestyles/s2age.js; left out = the face as it is, whatever the body)
  const FR = faceRig(W, { glasses: !!spec.glasses, top: spec.faceTop, topSide: spec.faceTopSide, topKnee: spec.faceTopKnee, topUp: spec.faceTopUp, edge: spec.faceEdge, edgeKnee: spec.faceEdgeKnee, faceAge: spec.faceAge }), TURN = spec.faceTurn ?? 0.8;
  const face = new THREE.Mesh(facePatch(), new THREE.MeshBasicMaterial({ map: FR.tex, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  face.userData.noPrepass = true; face.userData.faceInk = true; face.renderOrder = 2; rig.add(face); head.add(FR.group);
  // the 2D face's card. Under a face style (faces.js FACE_STYLE): a shell on the head (the head's own shape, 1.5 % out)
  // turned to the lens each frame, its texture laid on along the lens direction, so it shows exactly what the flat card
  // showed but at the head's depth: a cap's band, a hood's rim or hair in front of the face hides the marks behind it (the
  // flat card stood in front of the head and painted eyes over the hair band, Hot Money r5 diner / hot dog). The kit's own
  // faces keep the flat card
  const shell = !!FACE_STYLE.name;
  const card2d = new THREE.Mesh(shell ? faceShell() : new THREE.PlaneGeometry(W, W), new THREE.MeshBasicMaterial({ map: FR.tex, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  card2d.userData.noPrepass = true; card2d.userData.faceInk = true; card2d.renderOrder = shell ? 6 : 2; card2d.visible = false; head.add(card2d);   // after a set's additive light cards (5): ink stays ink under a lamp's glow
  face.visible = false;
  const skin0 = headSolid.material.color.clone();
  if (spec.glasses) rig.add(glasses());
  // hair and hats: one group fixed to the head
  const hairG = new THREE.Group(); head.add(hairG);
  hairG.position.y = HAT_LIFT; hairG.updateMatrix(); hairG.matrixAutoUpdate = false;
  let first; try { first = stageHair(hairG, spec.hair || []); } catch (e) { disposeTree(root); throw e; } swapHair(hairG, first); let neckBound = first.neckBound;

  const limbs = { armL: new Tube(16, LIMB_R), armR: new Tube(16, LIMB_R), legL: new Tube(18, LIMB_R), legR: new Tube(18, LIMB_R) };
  // hand mitt: reference hands are ~0.10 W across, about twice the arm line
  const dotGeo = new THREE.SphereGeometry(0.050 * W, 16, 10), jointGeo = new THREE.SphereGeometry(LIMB_R * 1.05, 10, 8);
  const ball = geo => { const m = new THREE.Mesh(geo, inkMat); m.castShadow = true; root.add(m); return m; };
  // gloves (spec.gloves = rgb): a light mitt with its own ink edge, so a hand reads against a dark coat or a dark set
  const glove = () => { const m = solid(dotGeo.clone().scale(1.15, 1.15, 1.15), toon(spec.gloves, { rough: 1, rim: 0, sheen: 0, soft: 0, char: 1 }), INK_T * 0.7); root.add(m); return m; };
  const hands = spec.gloves ? { L: glove(), R: glove() } : { L: ball(dotGeo), R: ball(dotGeo) }, ankles = { L: ball(jointGeo), R: ball(jointGeo) }, toes = { L: ball(jointGeo), R: ball(jointGeo) }, heels = { L: ball(jointGeo), R: ball(jointGeo) };
  const heelT = { L: new Tube(6, LIMB_R), R: new Tube(6, LIMB_R) }; for (const t of Object.values(heelT)) root.add(t.mesh);
  for (const t of Object.values(limbs)) root.add(t.mesh);

  const contact = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: lin(0.05, 0.09, 0.22),
    alphaMap: contactTex(), transparent: true, opacity: 0.42, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.scale.set(0.48 * W, 0.24 * W, 1); contact.position.set(0.03 * W, 0.004, 0);
  contact.userData.noPrepass = true; root.add(contact);
  // spec.tidyFeet (opt-in): the foot shadow a soft neutral grey, and the heel balls hidden on a figure posed by beats (S.pose
  // has no heels: the two balls stay at the root, a black dot on the floor between the feet; S.pose2 places them and shows them again)
  if (spec.tidyFeet) { contact.material.color.copy(lin(0.10, 0.10, 0.10)); contact.material.opacity = 0.3; }

  // (spec: the build a costume layer sizes itself from, kit/cast/wardrobe.js; parts.limbs: the drawn limb lines, root metres)
  const S = { root, spec, yaw: 0, hand: {}, parts: { head: headSolid, torso, toes, ankles, hands, face, marks: FR.group, hair: hairG, limbs: Object.fromEntries(Object.entries(limbs).map(([k, t]) => [k, t.mesh])) }, xmarks: [], props: {}, wornShell: first.wornShell };
  S.stageHair = fns => stageHair(hairG, fns); S.dropHair = st => disposeTree(st.group); S.bakeHair = fns => S.wearHair(S.stageHair(fns));
  S.swapHair = st => { const old = swapHair(hairG, st); S.wornShell = st.wornShell; neckBound = st.neckBound; S.spec = { ...S.spec, hair: st.fns }; delete S.neckLm; return old; }; S.wearHair = st => disposeTree(S.swapHair(st));
  S.setBody = b => { S.spec = setBody(S.spec, b); ({ scale: SC = 1, headScale: HK = 1, legScale: LK = 1, kg: KG = 70 } = S.spec); LT = LIMB.thigh * LK; DROP = (1 - LK) * 2 * LIMB.thigh; if ('scale' in b) root.scale.setScalar(SC); skin0.copy(lin(...(S.spec.skin || HEAD_FLAT))); headSolid.material.color.copy(skin0); };
  const inv = new THREE.Matrix4();

  // pos (Blender metres), and either yaw (deg, 0 = facing Blender -Y) or face (a Blender point to turn toward)
  S.place = (P = {}) => {
    if (P.pos) root.position.copy(B(...P.pos));
    if (P.yaw != null) S.yaw = P.yaw * DEG;
    else if (P.face) { const d = B(...P.face).sub(root.position); S.yaw = Math.atan2(d.x, d.z); }
    // x_tumble / x_roll (deg, opt-in): the whole figure tips about its soles (+ tumble = falls on
    // its face, - = on its back; + roll = toward its right), x_lift (m) raises it so a body lying down rests on the floor
    root.rotation.set((P.x_tumble || 0) * DEG, S.yaw + (P.yaw_extra || 0) * DEG, -(P.x_roll || 0) * DEG, 'YXZ');
    if (P.x_spin) root.quaternion.multiply(SPIN_Q.setFromAxisAngle(SPIN_AX, P.x_spin * DEG));   // + x_spin turns the fallen body about its own length (cheek to the ground, the face to one side)
    if (P.x_lift) root.position.y += P.x_lift;
    if (P.x_slide) { const y = S.yaw; root.position.x += Math.sin(y) * P.x_slide; root.position.z += Math.cos(y) * P.x_slide; }   // a fallen body skids on along its facing
    root.updateMatrixWorld(true);
  };
  // a Blender world point -> this figure's (u, v) in W units
  S.toLocal = pB => { inv.copy(root.matrixWorld).invert(); const v = B(...pB).applyMatrix4(inv); return [v.x / W, v.y / W]; };

  // face only (expression cell, blink, eye slide): the reel runtime sets it after every prop has moved this frame
  // Extra keys: t (frame), age (frames since this expression began), cam (camera, Blender metres: mark cards face it),
  // marks ([[kind, age]] on top of the expression's own; verbs add them through the pose keys x_mark_<kind> = age + 1).
  // state (acting.js faceStateAt): a continuous face (in-betweened change, visemes, hold drift) drawn instead of expr; measure: false (faces.js)
  S.face = (P = {}) => {
    const e = EXPR[P.expr] ? P.expr : 'neutral', E = EXPR[e], t = P.t || 0, age = P.age ?? 99;
    const marks = (E.marks || []).filter(([, life]) => !life || age < life).map(([k]) => [k, age]);
    for (const m of [...(P.marks || []), ...S.xmarks]) if (!marks.some(q => q[0] === m[0])) marks.push(m);
    const mx = P.mix || (P.state ? mixFace(P.state) : null), blink = Math.max(P.blink || 0, mx ? mx.blink : 0);
    let slide = null;
    if (P.cam) {
      // where the lens is, seen from the head (head-local, +z = the face's front): the face slides toward the side it turns
      // to, up / down with the lens height, and is gone when the lens sees the back of the head
      head.updateWorldMatrix(true, false); _camL.copy(B(...P.cam)); head.worldToLocal(_camL);
      const d = _camL.lengthSq() > 1e-8 ? _camL.normalize() : _camL.set(0, 0, 1);
      const yaw = Math.atan2(d.x, d.z) - (P.look || 0) * LOOK_RAD, el = Math.asin(Math.max(-1, Math.min(1, d.y))) + (P.look_v || 0) * 0.12;
      // the face turns 80% as far as the skull (the cartoon cheat that keeps it on the ball in profile, approved at 1.3);
      // each feature hides itself as it goes round the edge, the whole face only at the back of the head
      const vis = Math.max(0, Math.min(1, (Math.cos(yaw) + 0.35) / 0.3));
      slide = [-TURN * yaw, -0.40 * Math.sin(el) * HEAD_H, vis, ...(shell || spec.faceTopUp ? [Math.sin(el)] : [])];
      card2d.visible = true;
      if (shell) S.faceRoll = layFace(card2d.geometry, d);
      else { card2d.position.copy(d).multiplyScalar(HA * 1.02); card2d.lookAt(B(...P.cam)); S.faceRoll = 0; }
    } else { card2d.visible = false; S.faceRoll = 0; }
    face.visible = !P.cam;
    FR.draw(e, blink, t, marks, P.cam ? B(...P.cam) : null, mx ? mx.F : null, slide, P.measure !== false);
    S.facePlate = spec.faceTop == null ? null : spec.faceEdge ? 'cap' : 'hood';
    S.faceStats = FR.stats; S.faceVis = slide ? +slide[2].toFixed(3) : 1;   // how much of the face the lens sees (0 = the back of the head)
    S.faceSlide = slide ? slide.map(v => +v.toFixed(3)) : null;   // [face yaw, dy, vis, sin(elevation)] for the dbg rows
    const ta = P.state && EXPR[typeof P.state.a === 'string' ? P.state.a : P.state.a?.name]?.tint, tb = E.tint, u = P.state ? Math.max(0, Math.min(1, P.state.u)) : 1;
    const tint = headTint(ta, tb, u, age, [skin0.r, skin0.g, skin0.b]);
    headSolid.material.color.copy(skin0); if (tint) headSolid.material.color.setRGB(...tint);
    if (headSolid.material.uniforms?.uFill) headSolid.material.uniforms.uFill.value = S.fill > 0 ? -1.08 + 2.2 * Math.min(1, S.fill) : -2;
    rig.rotation.set(-(P.look_v || 0) * 0.12, (P.look || 0) * LOOK_RAD, 0);
  };
  // Hand props: pose key x_hp<L|R>_<kind> > 0.5 shows that prop in that hand (x_hpB_<kind> = between both hands);
  // x_tilt<L|R> (deg) tilts it (a cup pours toward the figure's right for +, an 'along' prop pitches about the fist).
  // A prop a library clip holds is a scene object (engine/propobj.js): P.propRest[id] is where it rests out of the hand
  // (three.js world), and x_hp is the weight that parents it to the hand (0 = at rest, 1 = in the hand, between = blended)
  const up = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ax = new THREE.Vector3();
  const _mA = new THREE.Matrix4(), _mI = new THREE.Matrix4(), _pA = new THREE.Vector3(), _qA = new THREE.Quaternion(), _sA = new THREE.Vector3(), _qR = new THREE.Quaternion();
  const _tA = new THREE.Vector3(), _wA = new THREE.Vector3(), _cA = new THREE.Vector3();
  S.propState = {};
  function handProps(P, r) {
    for (const o of Object.values(S.props)) o.visible = false;
    const held = []; S.propState = {};
    for (const k of Object.keys(P)) {
      const m = /^x_hp([LRBH])_(\w+)$/.exec(k), rest = m && P.propRest?.[m[1] + m[2]];
      if (!m || (!rest && !(P[k] > 0.5))) continue;
      const side = m[1], kind = m[2], id = side + kind, hw = rest ? Math.max(0, Math.min(1, P[k])) : 1;
      const o = S.props[id] ||= (() => { const g = makeHandProp(kind); root.add(g); return g; })();
      o.visible = true;
      // H: worn on the head (a cap put on by a hand): on the crown, turned and sized with the head
      if (side === 'H') { o.quaternion.copy(head.quaternion); o.scale.setScalar(HK); o.position.set(0, HB * HK * 0.80, 0).applyQuaternion(head.quaternion).add(head.position); continue; }
      const tilt = (P['x_tilt' + (side === 'B' ? 'L' : side)] || 0) * DEG, U = o.userData, gp = new THREE.Vector3(...(U.grip || [0, 0, 0]));
      const yw = (P['x_yaw' + side] || 0) * DEG;                 // x_yaw<L|R|B> (deg): an upright prop turned about the vertical (a bag held crosswise)
      let hand;
      if (side === 'B') { hand = r.L.hand.clone().add(r.R.hand).multiplyScalar(0.5 * W); o.quaternion.setFromAxisAngle(ax.set(0, 1, 0), yw).multiply(qb.setFromAxisAngle(ax.set(1, 0, 0), tilt)); }
      else {
        hand = r[side].hand.clone().multiplyScalar(W);
        if (U.mode === 'along') {                                 // +y out of the fist along the forearm, then pitched by tilt
          const d = r[side].hand.clone().sub(r[side].elbow).normalize(); if (U.flip) d.negate();
          qa.setFromUnitVectors(up, d); qb.setFromAxisAngle(ax.set(1, 0, 0), tilt); o.quaternion.copy(qa).multiply(qb);
          // U.top: the prop's own axis that faces up in the hand (a pistol's slide, over its grip). The shortest arc from
          // up leaves the roll about the forearm to chance: on an arm held forward it laid the pistol on its side (Hot Money
          // ep01 r5 "cảnh sát cầm súng sai"). Rolled about the forearm so that axis points up; on a forearm steeper than
          // 37-53 deg (a gun raised by the face) the roll eases back to the arc's, which keeps it off the head and cap
          if (U.top) {
            const t = _tA.set(...U.top).applyQuaternion(o.quaternion), want = _wA.copy(up).addScaledVector(d, -d.dot(up));
            const s = Math.min(1, Math.max(0, (Math.abs(d.dot(up)) - 0.6) / 0.2)), k = 1 - s * s * (3 - 2 * s);
            if (k > 0 && want.lengthSq() > 1e-6) { want.normalize(); t.addScaledVector(d, -t.dot(d)).normalize();
              o.quaternion.premultiply(qa.setFromAxisAngle(d, k * Math.atan2(_cA.crossVectors(t, want).dot(d), t.dot(want)))); }
          }
        } else {
          const t0 = U.tilt0 || [0, 0];
          qa.setFromAxisAngle(ax.set(0, 0, 1), -tilt + t0[1] * DEG); qb.setFromAxisAngle(ax.set(1, 0, 0), t0[0] * DEG); o.quaternion.copy(qa).multiply(qb);
          const pw = (P['x_pitch' + side] || 0) * DEG;            // x_pitch<L|R> (deg, + tips the top forward): matches a nodding head (a cap set on it)
          if (pw) o.quaternion.premultiply(qa.setFromAxisAngle(ax.set(1, 0, 0), pw));
          if (yw) o.quaternion.premultiply(qa.setFromAxisAngle(ax.set(0, 1, 0), yw));
        }
      }
      o.position.copy(hand).sub(gp.applyQuaternion(o.quaternion));
      if (U.floor) o.position.y = (P.ground || 0) * W;          // floor: a pushed load stands on the ground, the hands move it along
      if (U.level) U.level(P['x_lvl' + (side === 'B' ? 'L' : side)] ?? 1);     // x_lvl<L|R>: a container's fill 0..1 (beaker)
      if (rest && hw < 1) {                                       // out of the hand (or on the way): blended toward its rest in the world
        // (a load the floor carries moves only while the hands hold it fully: hands coming off it or onto it leave it where
        // it stands, its rest being where they took or left it; a crate slid back 3 cm a frame with hands drawing away)
        const k = U.floor ? 0 : hw;
        root.updateMatrixWorld(true); _mA.compose(o.position, o.quaternion, o.scale).premultiply(root.matrixWorld).decompose(_pA, _qA, _sA);
        _pA.lerp(_pA.clone().fromArray(rest.p), 1 - k); _qA.copy(_qR.fromArray(rest.q).slerp(_qA, k));
        _mI.copy(root.matrixWorld).invert(); _mA.compose(_pA, _qA, _sA).premultiply(_mI).decompose(o.position, o.quaternion, _sA);
      }
      S.propState[id] = { w: hw, v: rest && hw < 1 ? rest.v * (1 - hw) : 0 };
      const box = propBox(o); if (box && hw > 0) held.push({ o, side, kind, box, w: hw });
    }
    return held;
  }
  // a hand prop's oriented box in root space (W): its own geometry's box (light cones and glows left out), once
  function propBox(o) {
    const U = o.userData;
    if (!U.box || U.box.isEmpty()) {
      o.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), m = new THREE.Matrix4(); U.box = new THREE.Box3();
      o.traverse(c => { if (!drawnSolid(c)) return;
        if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); U.box.union(c.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv, c.matrixWorld))); });
      if (U.box.isEmpty()) return null;
    }
    const c = U.box.getCenter(new THREE.Vector3()).multiply(o.scale).applyQuaternion(o.quaternion).add(o.position).multiplyScalar(1 / W);
    const h = U.box.getSize(new THREE.Vector3()).multiply(o.scale).multiplyScalar(0.5 / W);
    return { c, q: o.quaternion.clone(), h: [h.x, h.y, h.z] };
  }
  const propOverlap = (held, segs, vols) => { let w = null;
    for (const h of held) { if (h.o.userData.soft) continue;                 // a soft prop (a cloth cap) gives way: no contact
      // (the set stops a prop in the hand, at least half held; one on its way out of it is the scene's: engine/propobj.js
      // drops it onto what is under it)
      const r = propPush(h.box, segs, h.w >= 0.5 ? vols : vols.filter(v => !v.boxPush), { limb: LIMB_R / W }); if (r && (!w || r.depth > w.depth)) w = { ...r, side: h.side, w: h.w, o: h.o }; }
    return w; };
  // (reported: the overlap of a prop the hand holds, at least half; one mostly at rest is the scene's, not the hand's)
  const heldPen = pp => (pp && (pp.w ?? 1) >= 0.5 ? pp.depth : 0);
  // Extra keys for the reel runtime: pitch (deg, upper body forward about the hip), hands and feet may carry a
  // third number = depth toward where the figure faces (W), kneeF{L,R} = knee pushed forward (W), toeF = toe reach.
  S.pose = (P = {}) => {
    S.place(P);
    if (spec.posture) P = { ...P, pitch: (P.pitch || 0) + (spec.posture.spine?.bend || 0), head_pitch: (P.head_pitch || 0) + (spec.posture.neck?.nod || 0) };
    P = reachAssist(P);
    const dx = P.dx || 0, dz = P.bob || 0, lean = (P.lean || 0) * DEG, c = Math.cos(lean), s = Math.sin(lean);
    const pt = (P.pitch || 0) * DEG, pc = Math.cos(pt), ps = Math.sin(pt);
    const bt = (u, v) => { const y = v - HIP_V, yy = -u * s + y * c; return [u * c + y * s + dx, yy * pc + HIP_V + dz, yy * ps]; };
    body.position.set(dx * W, (HIP_V + dz) * W, 0); body.rotation.set(pt, 0, -lean);
    const hc = bt(HEAD_C[0] + (P.head_dx || 0), HEAD_C[1] + (P.head_dv || 0));
    head.position.set(hc[0] * W, hc[1] * W, hc[2] * W);
    head.rotation.set(pt * 0.6 + (P.head_pitch || 0) * DEG, (P.head_yaw || 0) * DEG, -(lean + (P.head_tilt || 0) * DEG));   // (head_yaw, a pose's: + = toward its right)
    S.fill = P.x_fill || 0;                                        // rage fill (verb face_fill): the face pass reads it
    S.face(P);
    // Limbs. Extra keys: elbow{L,R} / kneeDir (or kneeDir{L,R}) = pole vectors (figure-local), armFK{L,R} =
    // {fwd, out, flex, w} swing the arm from the shoulder (w blends it over the hand target), footPitch{L,R} (deg,
    // + = toe up), shTwist / hipTwist (deg, + = the right shoulder / hip forward). Legacy bend{L,R} only picks a side.
    const front = new Set(P.front || []), rig = { pitch: P.pitch || 0, roll: P.lean || 0, assist: P.assist || 0, body: [P.dx || 0, P.bob || 0, P.shTwist || 0].map(x => +x.toFixed(3)) };
    const twist = (q, deg) => { const a = (deg || 0) * DEG, u = q[0] - dx; return [dx + u * Math.cos(a), q[1], q[2] + u * Math.sin(a)]; };
    for (const [side, sg] of [['L', -1], ['R', 1]]) {
      const sh = V(twist(bt(sg * TORSO.w * 0.40 * girth, SHOULDER_V + (P.shrug || 0) + (P['shrug' + side] || 0)), P.shTwist)), h0 = P['hand' + side];
      let hand = V(h0 ? [h0[0], h0[1], h0.length > 2 ? h0[2] : (front.has('arm' + side) ? 0.16 : 0.0)] : bt(sg * 0.41, 1.22));
      let pole;
      if (P['elbow' + side]) pole = V(P['elbow' + side]);
      else {
        pole = new THREE.Vector3(sg * 0.6, -0.2, -0.75);
        const b = P['bend' + side];
        if (b) { const ex = hand.x - sh.x, ey = hand.y - sh.y, ln = Math.hypot(ex, ey) || 1, k = Math.max(-1, Math.min(1, b / 0.1)); pole.multiplyScalar(0.4).add(new THREE.Vector3(-ey / ln * k, ex / ln * k, 0)); }
      }
      const fk = P['armFK' + side], fw = fk ? Math.max(0, Math.min(1, fk.w ?? 1)) : 0;
      if (fw > 0) {
        const k = armFK(sh, sg, fk), mid = sh.clone().lerp(k.hand, 0.5);
        hand.lerp(k.hand, fw); pole.normalize().lerp(k.elbow.clone().sub(mid).normalize(), fw);
      }
      const arm = ik(sh, hand, LIMB.upper, pole, SOFT.arm, true);
      hand = arm.end;
      const pts = hose(sh, arm.joint, hand, ROUND.arm, 16);
      limbs['arm' + side].set(pts); hands[side].position.copy(pts[15]); S.hand[side] = hand.toArray();
      const hb = bt(sg * 0.14 * girth, HIP_V + 0.04), hip = V(twist([hb[0], hb[1], 0], P.hipTwist));
      const f0 = P['foot' + side] || [sg * 0.22, 0.022], foot = V(f0);
      const kp = P['kneeDir' + side] || P.kneeDir || [sg * 0.15, 0, 1];
      const leg = ik(hip, foot, LIMB.thigh, V(kp), SOFT.leg); foot.copy(leg.end);
      const lp = hose(hip, leg.joint, foot, ROUND.leg, 13, true);
      const td = P['toe' + side] ?? sg, h = new THREE.Vector3(0.10 * td, 0, P.toeF ?? 0.07).normalize(), pt = (P['footPitch' + side] || 0) * DEG;
      h.applyAxisAngle(new THREE.Vector3(0, 1, 0), (P['footYaw' + side] ?? P.footYaw ?? 0) * DEG);   // + turns the toe toward the figure's right
      const toeL = foot.clone().addScaledVector(h, LIMB.stub * Math.cos(pt)); toeL.y += LIMB.stub * Math.sin(pt) - 0.004;
      const toe = toeL.clone().multiplyScalar(W);
      for (let i = 1; i <= 5; i++) lp.push(lp[12].clone().lerp(toe, i / 5));
      limbs['leg' + side].set(lp); ankles[side].position.copy(lp[12]); toes[side].position.copy(toe);
      rig[side] = { hip, knee: leg.joint, ankle: foot, toe: toeL, shoulder: sh, elbow: arm.joint, hand,
        kneeFlex: leg.flex, elbowFlex: arm.flex, footPitch: P['footPitch' + side] || 0 };
    }
    S.rig = rig; S.spineB = null;                                  // (no spine bend on this path: the torso is drawn at rest)
    if (spec.tidyFeet) for (const h of Object.values(heels)) h.visible = false;
    handProps(P, rig);
    S.xmarks = Object.keys(P).filter(k => k.startsWith('x_mark_') && P[k] >= 1).map(k => [k.slice(7), Math.floor(P[k] - 1)]);
    contact.visible = P.contact !== false && !(P.x_air > 0) && Math.abs(P.x_tumble || 0) < 20 && Math.abs(P.x_roll || 0) < 20;   // a figure tipped over or airborne has no foot shadow
    contact.position.y = 0.004 + (P.ground || 0) * W;
    root.updateMatrixWorld(true);
    return S;
  };
  // Joint-space pose (motion v2, engine/motion.js): every number is an angle or a position the animator keyed; nothing
  // here moves a joint on its own (no reach assist, no hand smoothing). Keys: pos, yaw, bob (W), hip {x, z} (W shift),
  // pelvis {pitch, roll, yaw} (deg), spine {bend, side, twist} (deg), sq, neck {nod, tilt, turn} (deg), headSq,
  // arm{L,R} {raise, swing, elbow, roll, ik: [x, y, z] figure W, ikw, pole}, leg{L,R} {foot: [x, y, z] W, pitch, yaw, knee},
  // plus the x_ keys (props, marks) and contact.
  let bent = null, slices = null;
  // a new girth on this figure: the torso and its ink shell go back to rest, so the next pose bends them as a fresh build would
  S.setGirth = g => { if (dressed()) throw new Error('setGirth: this figure is dressed, and its costume keeps the girth it was put on at; build it again at the new girth'); restBent(bent); girth = g; S.spec = { ...S.spec, girth: g }; bent = slices = null; restTorso(); };
  const _e = new THREE.Euler();
  // spec.posture, spec.stance (motion-lib/bodies.js bodySpec(spec, body, { posture: true }), opt-in): the body's own way of standing on every
  // channel a pose does not name (an elder's stoop, a toddler's held-out arms and wide feet)
  const postured = Q => (spec.posture ? { ...Q, ...Object.fromEntries(Object.entries(spec.posture).filter(([, v]) => typeof v === 'object').map(([k, v]) => [k, { ...v, ...(Q[k] || {}) }])) } : Q);
  S.pose2 = (Q0 = {}) => {
    const LB = limitBody(postured(Q0)), Q = LB.Q;
    S.place(Q);
    if (!bent) {                                                   // rest copies of the torso and its ink shell, once
      const hull = torso.children[0];
      bent = [torso, hull].map(m => ({ g: m.geometry, p: m.geometry.attributes.position.array.slice(), n: m.geometry.attributes.normal.array.slice() }));
      torso.scale.set(1, 1, 1); torso.position.set(0, 0, 0);
      slices = torsoSlices(bent[0].p, { girth, gz: 0.9 + 0.1 * girth, W, y0: TORSO_Y0 });
    }
    const B = spineParams(Q.spine, Q.sq || 0), gz = 0.9 + 0.1 * girth, v = new THREE.Vector3(), n = new THREE.Vector3();
    S.spineB = B;                                                  // the bend the torso is drawn with: layers on it bend the same (kit/cast/wardrobe.js)
    for (const b of bent) {
      const P = b.g.attributes.position, N = b.g.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        v.set(b.p[3 * i] * girth / W, b.p[3 * i + 1] / W + TORSO_Y0, b.p[3 * i + 2] * gz / W); n.set(b.n[3 * i], b.n[3 * i + 1], b.n[3 * i + 2]);
        bendPt(B, v, n); P.setXYZ(i, v.x * W, v.y * W, v.z * W); N.setXYZ(i, n.x, n.y, n.z);
      }
      P.needsUpdate = N.needsUpdate = true; b.g.computeBoundingSphere();
    }
    const pv = Q.pelvis || {}, hipP = new THREE.Vector3(Q.hip?.x || 0, HIP_V + (Q.bob || 0) - DROP, Q.hip?.z || 0);
    const qb = new THREE.Quaternion().setFromEuler(_e.set((pv.pitch || 0) * DEG, (pv.yaw || 0) * DEG, -(pv.roll || 0) * DEG, 'YXZ'));
    body.position.copy(hipP).multiplyScalar(W); body.quaternion.copy(qb);
    const toRoot = p => p.clone().applyQuaternion(qb).add(hipP);
    // head: on the neck at the top of the spine, nodded / tilted / turned, squashed with its volume kept
    const top = spineFrame(B, SPINE_L), nk = Q.neck || {};
    const qn = new THREE.Quaternion().setFromEuler(_e.set((nk.nod || 0) * DEG, (nk.turn || 0) * DEG, -(nk.tilt || 0) * DEG, 'YXZ'));
    const qTop = top.q.clone().multiply(qn), hOff = new THREE.Vector3(0, (HEAD_C[1] - HIP_V - SPINE_L + (HK - 1) * 0.5 * HEAD_H) * B.s, 0).applyQuaternion(qTop);
    head.position.copy(toRoot(top.p.clone().add(hOff))).multiplyScalar(W); head.quaternion.copy(qb.clone().multiply(qTop));
    const hs = Math.max(0.5, 1 + (Q.headSq || 0)); head.scale.set(HK / Math.sqrt(hs), HK * hs, HK / Math.sqrt(hs));
    // hair lengths bound to the neck (toonHair's long styles, userData.neckBound): drawn where the head would be without the
    // neck's nod / tilt / turn, so they stay on the neck and the upper back while the crown turns with the head
    if (neckBound.length) { const hN = new THREE.Vector3(0, hOff.length(), 0).applyQuaternion(top.q), qN = qb.clone().multiply(top.q);
      _nm.compose(toRoot(top.p.clone().add(hN)).multiplyScalar(W), qN, head.scale); S.neckLm = _hm2.compose(head.position, head.quaternion, head.scale).invert().multiply(_nm).clone();
      for (const o of neckBound) skinToNeck(o, S.neckLm); }
    S.fill = Q.x_fill || 0;
    const rig = { pitch: (pv.pitch || 0) + (Q.spine?.bend || 0), roll: (pv.roll || 0) + (Q.spine?.side || 0), assist: 0,
      body: [Q.hip?.x || 0, Q.bob || 0, Q.spine?.twist || 0].map(x => +x.toFixed(3)), sq: Q.sq || 0, headSq: Q.headSq || 0 };
    const shY = SHOULDER_V - HIP_V, qChest = qb.clone().multiply(spineFrame(B, shY).q);
    // the body as volumes (engine/body.js): the head as drawn (squash kept), the torso as bent elliptic slices
    const kS = 1 / Math.sqrt(B.s), vols = [ellipsoid(toRoot(top.p.clone().add(hOff)), qb.clone().multiply(qTop), [0.5 * HK / Math.sqrt(hs), 0.5 * HEAD_H * HK * hs, 0.5 * HK / Math.sqrt(hs)], 'head')];
    for (const sl of slices) {
      const c = new THREE.Vector3(sl.cx, sl.y, sl.cz); bendPt(B, c);
      vols.push(ellipsoid(toRoot(c), qb.clone().multiply(spineFrame(B, Math.max(0, sl.y)).q), [sl.rx * kS, sl.ry * B.s, sl.rz * kS], 'torso'));
    }
    // the set's solid pieces near the figure (S.obstacles: [{ lo, hi }] Blender world metres, from the set's COLLIDE): the
    // arms and held props stop on them as they stop on the body (a hand on a window frame, not through the wall)
    if (S.obstacles?.length) {
      root.updateMatrixWorld(true); const M = root.matrixWorld, Mi = M.clone().invert(), k = W * root.scale.x;
      const toW = p => { const v = p.clone().multiplyScalar(W).applyMatrix4(M); return [v.x, -v.z, v.y]; }, fromW = b => new THREE.Vector3(b[0], b[2], -b[1]).applyMatrix4(Mi).multiplyScalar(1 / W);
      const at = toW(hipP);
      for (const o of S.obstacles) if ([0, 1, 2].every(i => at[i] > o.lo[i] - 1.5 && at[i] < o.hi[i] + 1.5)) vols.push(worldBox(o.lo, o.hi, toW, fromW, k, 'set', o.ledge || 0));
    }
    const legs = {}, arms = {};
    // a hand is on a target when an ik weight holds it there or it carries a hand prop (x_hp<side|B>_<kind>): how much, 0..1
    // (a prop the scene holds too, Q.propRest: its attach weight; any other prop is in the hand or not)
    const holdW = side => Math.max(0, ...Object.keys(Q).map(n => { const m = /^x_hp([LRB])_(\w+)$/.exec(n); if (!m || (m[1] !== side && m[1] !== 'B')) return 0;
      return Q.propRest?.[m[1] + m[2]] ? Math.max(0, Math.min(1, Q[n] || 0)) : Q[n] > 0.5 ? 1 : 0; }));
    for (const [side, sg] of [['L', -1], ['R', 1]]) {
      // shrugL / shrugR (W, - = dropped): one shoulder pulled down by a load in that hand while the trunk leans away
      const shB = new THREE.Vector3(sg * TORSO.w * 0.40 * girth, shY + (Q['shrug' + side] || 0), 0); bendPt(B, shB);
      const lim = limitArm(Q['arm' + side] || {}), sh = toRoot(shB), A = lim.A;
      // FK from the shoulder; with an ik target the hand goes there instead, blended by ikw (0 = FK, 1 = on the target),
      // the elbow still folding the FK way
      const k = armDirs(A, sg); k.d.applyQuaternion(qChest); k.fd.applyQuaternion(qChest); k.pole.applyQuaternion(qChest);
      let elbow = sh.clone().addScaledVector(k.d, LIMB.upper), hand = elbow.clone().addScaledVector(k.fd, LIMB.fore), flex = A.elbow ?? 20;
      const iw = A.ik ? Math.max(0, Math.min(1, A.ikw ?? 1)) : 0, want = iw > 0 ? hand.clone().lerp(V(A.ik), iw) : hand.clone(), gw = Math.max(iw >= 0.5 ? 1 : 0, holdW(side)), grip = gw >= 0.999;   // (grip: on its target; a hand taking or letting go is on its way)
      // a keyed pole (A.pole) takes the elbow from where the FK arm has it (its offset from the shoulder-hand line) as far
      // as the hand is on its target (ikw). Used whole from the first frame of a reach, it put the elbow on a pole pointing
      // down the hanging arm, and the elbow swung round behind the body as the hand rose (Gest_PhoneCall_Loop's reach to
      // the ear: 37 deg/f)
      const pk = A.pole ? V(A.pole) : null, fkP = elbow.clone().sub(sh.clone().lerp(hand, 0.5)).normalize();
      const pole = pk && pk.lengthSq() > 1e-12 ? fkP.multiplyScalar(1 - iw).addScaledVector(pk.normalize(), iw) : k.pole;
      if (iw > 0) {
        const r = ik(sh, want, LIMB.upper, pole, SOFT.arm, true); elbow = r.joint; hand = r.end; flex = r.flex;
      }
      // physics: a hand inside the head or the torso stops on its surface, an elbow inside is pushed out, the elbow
      // stays in its range (bones keep their length)
      const arm = keep => solveArm({ sh, elbow, hand, flex, pole, l: LIMB.upper, vols, limb: LIMB_R / W, handR: 0.05, out: new THREE.Vector3(sg, -0.3, 0.4).applyQuaternion(qChest),
        ik: (a, b, l, p) => ik(a, b, l, p, SOFT.arm, true), keep });
      let sol = PHYS.on ? arm(gw > 0)
        : (w => ({ elbow, hand, flex, pen0: w ? w.depth : 0, pen: w ? w.depth : 0, limits: 0 }))(armPenetration(sh, elbow, hand, vols, { limb: LIMB_R / W, handR: 0.05 }));
      // a hand taking or letting go of a prop (0 < gw < 1): the gripping solve (the hand stays on its grip) and the free one
      // (it steps out of what it is in) blended by that weight, the elbow re-solved so the bones keep their length (a grip
      // switched off in one frame stepped the fist 7 cm, Act_PutDown_Once at its release)
      if (PHYS.on && gw > 0 && gw < 1) { const s0 = arm(false), H = s0.hand.clone().lerp(sol.hand, gw), E = s0.elbow.clone().lerp(sol.elbow, gw).sub(sh);
        const r = ik(sh, H, LIMB.upper, E, SOFT.arm, true); sol = { ...sol, elbow: r.joint, hand: r.end, flex: r.flex, pen: Math.max(sol.pen, s0.pen) }; }
      elbow = sol.elbow; hand = sol.hand; flex = sol.flex;
      arms[side] = { sh, pole, want, grip };
      const hipJ = toRoot(new THREE.Vector3(sg * 0.14 * girth, 0.04, 0)), G = Q['leg' + side] || {};
      const foot0 = V(G.foot || [sg * 0.22 * (spec.stance ?? 1), 0.022, 0]);
      // the knee bends in the leg's own plane (hip, foot and the pelvis's sideways axis), always to the front of the
      // hip-to-foot line: a fixed 'forward' pole points almost along that line when the foot kicks up behind (a run's
      // heel kick), and the knee then swung out sideways up to 35 cm. A keyed
      // knee [x, y, z] (keyed, default [sg 0.15, 0, 1]) is read in that frame: z = to the front of the line, x = out to
      // the side (a squat's knees open with a larger x), y = up.
      // The front of the line is the pelvis's sideways axis crossed with it, plus the pelvis's forward axis taken off the
      // line: the cross alone has no direction when the line lies along the sideways axis (a foot out to the side at the
      // hip's height) and turns round to the back as the foot rises past it, so the knee flipped half a turn in a frame
      // (Trans_JumpWindow_Once fitted to a 1.0 m window, frame 60: 60 deg/f); for a leg in the body's own plane the two
      // are the same direction. (The sum vanishes only for a foot straight above its hip, in the pelvis's frame.)
      const latP = new THREE.Vector3(1, 0, 0).applyQuaternion(qb), fwdP = new THREE.Vector3(0, 0, 1).applyQuaternion(qb), KN = G.knee || [sg * 0.15, 0, 1];
      const legPole = f => { const ax = f.clone().sub(hipJ).normalize(), fw = ax.clone().cross(latP).add(fwdP.clone().addScaledVector(ax, -fwdP.dot(ax)).multiplyScalar(ax.dot(latP) ** 2)).normalize(), up = latP.clone().cross(fw);
        return fw.multiplyScalar(KN[2]).addScaledVector(latP, KN[0]).addScaledVector(up, KN[1] || 0); };
      let kp = legPole(foot0);
      const hdir = new THREE.Vector3(Math.sin(FOOT.out * DEG) * sg, 0, Math.cos(FOOT.out * DEG)).applyAxisAngle(_Y, (G.yaw || 0) * DEG), gnd = Q.ground || 0;
      // heel and toe turn about the ankle with the foot's pitch; no part of the sole goes under the ground (a toes-down
      // foot stands on its toes, so the ankle rises). Past the ankle's range the heel lifts instead (second pass).
      let ptc = (G.pitch || 0) * DEG, foot, toeO, heelO, leg, ankleLift = 0;
      for (let pass = 0; pass < 2; pass++) {
        toeO = hdir.clone().multiplyScalar(LIMB.stub * Math.cos(ptc)).setY(LIMB.stub * Math.sin(ptc) - 0.004);
        heelO = hdir.clone().multiplyScalar(-FOOT.heel * Math.cos(ptc)).setY(-FOOT.heel * Math.sin(ptc) - 0.004);
        foot = foot0.clone(); const sole = Math.min(foot.y, foot.y + toeO.y, foot.y + heelO.y) - FOOT_R;
        if (sole < gnd) foot.y += gnd - sole;
        kp = legPole(foot);
        leg = ik(hipJ, foot, LT, kp, SOFT.leg);
        const shin = foot.clone().sub(leg.joint).normalize(), soleD = toeO.clone().sub(heelO).normalize();
        const df = 90 - Math.acos(Math.max(-1, Math.min(1, -shin.dot(soleD)))) / DEG;
        if (!PHYS.rom || df <= ROM.ankleDF[1] + 0.5 || pass) break;
        ptc -= (df - ROM.ankleDF[1]) * DEG; ankleLift = 1;
      }
      const footWant = foot.clone(), past = Math.max(0, footWant.distanceTo(hipJ) - 2 * LT);
      const plant = Q['x_plant' + side] ?? footDown((foot.y - gnd - 0.022) * W);
      foot = leg.end;
      // the leg is a solid too (rig B5): a thigh or shin inside the trunk or the head turns its knee out round the
      // hip-foot line (the foot stays planted) by the smallest angle that clears, as knees open in a deep squat
      let legPen0 = 0, legPen = 0;
      {
        const w0 = armPenetration(hipJ, leg.joint, foot, vols, { limb: LIMB_R / W, handR: 0.03 });
        if (w0 && !PHYS.on) legPen0 = legPen = w0.depth;
        else if (w0) { legPen0 = w0.depth; const ax = foot.clone().sub(hipJ).normalize(), out = new THREE.Vector3(sg, 0, 0.3).applyQuaternion(qb);
          let best = null;
          // at most 45 deg round the line: past that the knee would point sideways or behind (a tucked jump's thigh against
          // a thick trunk turned the knees round backwards); a deeper overlap is left and reported (legPen)
          for (let k = 1; k <= 9 && !best; k++) for (const sgn of [1, -1]) {
            const P = kp.clone().applyAxisAngle(ax, sgn * k * 5 * DEG), r = ik(hipJ, foot, LT, P, SOFT.leg);
            if (!armPenetration(hipJ, r.joint, foot, vols, { limb: LIMB_R / W, handR: 0.03 }) && (!best || r.joint.clone().sub(hipJ).dot(out) > best.joint.clone().sub(hipJ).dot(out))) best = r;
            if (best && sgn === -1) break;
          }
          if (best) leg = best; else legPen = w0.depth; }
      }
      rig[side] = { shoulder: sh, elbow, hand, elbowFlex: flex, pen0: sol.pen0, pen: sol.pen, limits: lim.hits + sol.limits + (side === 'L' ? LB.hits : 0) };
      legs[side] = { sg, hipJ, foot, leg, kp, ptc, toeO, heelO, ankleLift, legPen0, legPen, footWant, past, plant };
    }
    // legs never pass through each other: two leg lines closer than two radii turn their knees apart (each away from the
    // other), smallest angle first; crossed feet still cross, but one shin passes in front of the other
    const segD = (p1, q1, p2, q2) => { // closest distance between two segments
      const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b;
      let s1 = den > 1e-9 ? Math.max(0, Math.min(1, (b * f - c * e) / den)) : 0, t1 = (b * s1 + f) / e;
      if (t1 < 0) { t1 = 0; s1 = Math.max(0, Math.min(1, -c / a)); } else if (t1 > 1) { t1 = 1; s1 = Math.max(0, Math.min(1, (b - c) / a)); }
      return p1.clone().addScaledVector(d1, s1).distanceTo(p2.clone().addScaledVector(d2, t1)); };
    const legGap = () => { const A = legs.L, B = legs.R, lerp = (h, k, t) => h.clone().lerp(k, t);
      const segs = X => [[lerp(X.hipJ, X.leg.joint, 0.35), X.leg.joint], [X.leg.joint, X.foot]];
      let m = Infinity; for (const [p, q] of segs(A)) for (const [r, t] of segs(B)) m = Math.min(m, segD(p, q, r, t)); return m; };
    const minGap = 2 * LIMB_R / W, gap0 = legGap(); let legHit = 0;
    if (gap0 < minGap) legHit = minGap - gap0;
    if (PHYS.on && gap0 < minGap) {
      for (let k = 1; k <= 12 && legGap() < minGap; k++) for (const sd of ['L', 'R']) { const X = legs[sd], ax = X.foot.clone().sub(X.hipJ).normalize();
        const P = X.kp.clone().applyAxisAngle(ax, -X.sg * k * 3 * DEG); X.leg = ik(X.hipJ, X.foot, LT, P, SOFT.leg); }
    }
    for (const [side, sg] of [['L', -1], ['R', 1]]) {
      const { hipJ, foot, leg, ptc, toeO, heelO, ankleLift, legPen0, legPen, footWant, past, plant } = legs[side];
      const lp = hose(hipJ, leg.joint, foot, ROUND.leg, 13, true);
      const toeL = foot.clone().add(toeO), heelL = foot.clone().add(heelO);
      const toe = toeL.clone().multiplyScalar(W);
      for (let i = 1; i <= 5; i++) lp.push(lp[12].clone().lerp(toe, i / 5));
      limbs['leg' + side].set(lp); ankles[side].position.copy(lp[12]); toes[side].position.copy(toe);
      heelT[side].set(Array.from({ length: 6 }, (_, i) => lp[12].clone().lerp(heelL.clone().multiplyScalar(W), i / 5))); heels[side].position.copy(heelL).multiplyScalar(W); heels[side].visible = true;   // (shown again after S.pose hid them, spec.tidyFeet)
      // joint angles as a clinician measures them (deg): hip flexion (+ forward) and abduction (+ outward) of the thigh
      // in the pelvis frame, ankle dorsiflexion (+ toes toward the shin) between the shin and the sole
      const th = leg.joint.clone().sub(hipJ).applyQuaternion(qb.clone().invert());
      const hipFlex = Math.atan2(th.z, -th.y) / DEG, hipAbd = Math.atan2(sg * th.x, Math.hypot(th.y, th.z)) / DEG;
      const shin = foot.clone().sub(leg.joint).normalize(), soleD = toeL.clone().sub(heelL).normalize();
      const ankleDF = 90 - Math.acos(Math.max(-1, Math.min(1, -shin.dot(soleD)))) / DEG;
      Object.assign(rig[side], { hip: hipJ, knee: leg.joint, ankle: foot, toe: toeL, heel: heelL, kneeFlex: leg.flex, footPitch: ptc / DEG,
        hipFlex, hipAbd, ankleDF, heelUp: ankleLift, legPen0, legPen, legGap0: side === 'L' ? legHit : 0, footWant, past, plant });
    }
    // carried props (rig K5): a held prop is a solid too. It never passes through a thigh, a shin, the trunk or the head:
    // the hand holding it moves it out (that arm re-solved, bones keep their length) and the hand's gap from its target
    // is reported (targetGap). With PHYS off the overlap is only measured.
    const legSegs = ['L', 'R'].flatMap(sd => [[rig[sd].hip, rig[sd].knee], [rig[sd].knee, rig[sd].ankle]]);
    // (a held prop also stops on what the head wears: the arms do not, they are solved against the skull as before)
    const propVols = S.wornShell ? [...vols, wearVolume(vols[0].c, vols[0].q, vols[0].r, S.wornShell)] : vols;
    let held = handProps(Q, rig), pp = held.length ? propOverlap(held, legSegs, propVols) : null;
    const propPen0 = heldPen(pp);
    for (let it = 0; PHYS.on && pp && it < 6; it++) {
      for (const sd of pp.side === 'B' ? ['L', 'R'] : [pp.side]) {
        // the elbow stays on the side the contact solve chose (its own direction as the pole): no jump when an overlap starts
        // (a prop on its way into or out of the hand moves w as far as the hand: the hand moves it out by w of the overlap)
        const a = arms[sd], r = ik(a.sh, rig[sd].hand.clone().addScaledVector(pp.push, pp.w ?? 1), LIMB.upper, rig[sd].elbow.clone().sub(a.sh), SOFT.arm, true);
        rig[sd].elbow = r.joint; rig[sd].hand = r.end; rig[sd].elbowFlex = r.flex;
      }
      held = handProps(Q, rig); pp = propOverlap(held, legSegs, propVols);
    }
    // a held prop the arms could not take out of a set piece (the body walked on into a wall with the crate before it, out
    // of the arms' reach) stops on that piece anyway: the set holds it there, the hands stay where they got to (their gap
    // from it is the hand's targetGap, reported). Only the set does this: a body is not a wall (ep01 SH150 pushed the
    // crate out through the room's wall)
    const setV = PHYS.on ? vols.filter(v => v.boxPush) : [];
    if (setV.length) { let moved = false;
      for (const h of held) for (let it = 0; h.w >= 0.5 && it < 4; it++) { const r = propPush(h.box, [], setV); if (!r) break;
        h.o.position.addScaledVector(r.push, W); h.o.updateMatrixWorld(true); h.box = propBox(h.o); moved = true; }
      if (moved) pp = propOverlap(held, legSegs, propVols); }
    rig.propBox = heldPen(pp) ? propBox(pp.o) : null; rig.held = held.map(h => ({ side: h.side, box: h.box }));
    for (const side of ['L', 'R']) {
      const a = arms[side], r = rig[side], pts = hose(a.sh, r.elbow, r.hand, ROUND.arm, 16);
      limbs['arm' + side].set(pts); hands[side].position.copy(pts[15]); S.hand[side] = r.hand.toArray();
      Object.assign(r, { targetGap: r.hand.distanceTo(a.want), want: a.want, grip: a.grip, propPen0: side === 'L' ? propPen0 : 0, propPen: side === 'L' ? heldPen(pp) : 0, propIn: side === 'L' && heldPen(pp) ? pp.kind : null });
    }
    // the skeleton in root space (W): pelvis, five points up the spine, the neck base, the head centre, the trunk's
    // centre; and the centre of mass of the whole body with what it carries (x_kg<L|R|B> kg, else the prop's userData.mass)
    const neck = toRoot(top.p.clone()), headC = toRoot(top.p.clone().add(hOff)), trunk = toRoot(spineFrame(B, TORSO.cy - HIP_V).p);
    S.skel = { pelvis: hipP.clone(), spine: [0, 0.25, 0.5, 0.75, 1].map(u => toRoot(spineFrame(B, u * SPINE_L).p)), neck, head: headC, trunk };
    // a load the floor carries (userData.floor: a pushed crate) is no weight on the body; a load on its way into or out of
    // the hand weighs as much as the hand holds it (x_kg times the attach weight: no 25 kg step in one frame)
    const loads = held.filter(h => !h.o.userData.floor).map(h => ({ p: h.box.c, w: (Q['x_kg' + h.side] ?? h.o.userData.mass ?? 0) * h.w / KG }));
    S.com = centreOfMass({ head: headC, trunk, L: rig.L, R: rig.R, extra: loads });
    S.carryKg = loads.reduce((a, l) => a + l.w * KG, 0);
    S.chan = { bend: +(Q.spine?.bend || 0).toFixed(1), side: +(Q.spine?.side || 0).toFixed(1), twist: +(Q.spine?.twist || 0).toFixed(1), nod: +(nk.nod || 0).toFixed(1), tilt: +(nk.tilt || 0).toFixed(1), turn: +(nk.turn || 0).toFixed(1) };
    S.rig = rig; S.vols = vols;
    S.xmarks = Object.keys(Q).filter(k => k.startsWith('x_mark_') && Q[k] >= 1).map(k => [k.slice(7), Math.floor(Q[k] - 1)]);
    contact.visible = Q.contact !== false; contact.position.y = 0.004 + (Q.ground || 0) * W;
    root.updateMatrixWorld(true);
    return S;
  };
  // balance (rig B4): a body standing on both feet with its centre of mass outside them moves its hips over its feet,
  // as a person does, feet staying where they are (a pelvis shift moves ~85% of the body's mass with it). The shift is
  // weighed by how far the body stands on its own legs: not while a seat or the floor carries it (fall, keyed 0..1), not
  // in a captured pose (x_raw, motion.js: a real body's balance is in the capture, its load's too; the solve on top of it
  // moved the hips 10-35 cm in a frame as a foot lifted, Adult_Move_Walk_Fwd, Trans_JumpWindow), both faded over frames;
  // nor while the hands lean on a load the floor carries (a pushed crate, userData.floor: it holds the body up), by how
  // much they hold it (the push's lean balanced on the feet alone moved the hips 10 cm in a frame, Move_PushHeavy_Loop)
  const pose2raw = S.pose2, c01 = x => Math.max(0, Math.min(1, x || 0));
  S.pose2 = (Q = {}) => {
    let r = pose2raw(Q), shift = 0, sx = 0, sz = 0;
    const lean = Math.max(0, ...Object.entries(S.propState).filter(([id]) => S.props[id]?.userData.floor && S.props[id].visible).map(([, p]) => p.w));
    // (x_stand: both feet down, eased over frames by motion.js; a pose without it falls back to the feet's own height)
    const st = Q.x_stand, bw = (1 - c01(Q.fall)) * (1 - c01(Q.x_raw)) * (1 - lean) * (st == null ? 1 : c01(st));
    if (PHYS.on && PHYS.balance && bw > 0) {
      const Q0 = Q;
      for (let i = 0; i < 4; i++) {
        const b = balanceShift(S.com, ['L', 'R'].map(sd => S.rig[sd]), Q.ground || 0, st == null ? {} : { k: 1 }); if (!b) break;
        sx += b.x / 0.85; sz += b.z / 0.85; Q = { ...Q0, hip: { ...(Q0.hip || {}), x: (Q0.hip?.x || 0) + sx, z: (Q0.hip?.z || 0) + sz } }; r = pose2raw(Q);
      }
      if (bw < 1 && (sx || sz)) { sx *= bw; sz *= bw; Q = { ...Q0, hip: { ...(Q0.hip || {}), x: (Q0.hip?.x || 0) + sx, z: (Q0.hip?.z || 0) + sz } }; r = pose2raw(Q); }
      shift = Math.hypot(sx, sz) * 0.85;
    }
    // a foot on the ground past its leg's reach brings the hips to it, as game foot placement and mocap retargets keep a
    // contact by moving the pelvis (hips keyed high and back over flat feet, Act_DropInTrunk_Once frames 29-38: the legs
    // were 5 % long); by how much the foot stands, so a foot lifting off the ground hands over to stopping short (ik). Not
    // while a seat or the floor carries the body (fall): it lifted a sleeper's hips 3 cm off the floor (Idle_Sleep_Loop)
    // (one leg a pass, the furthest: both feet pulling at once brought the hips twice as far and bent the knees)
    const carried = 1 - c01(Q.fall);
    for (let i = 0; i < 4 && carried > 0; i++) {
      const g = ['L', 'R'].map(sd => S.rig[sd]).reduce((a, b) => b.past * b.plant > a.past * a.plant ? b : a);
      if (g.past * g.plant * carried < 1e-5) break;
      const pull = g.footWant.clone().sub(g.hip).setLength(g.past * g.plant * carried);
      Q = { ...Q, bob: (Q.bob || 0) + pull.y, hip: { ...(Q.hip || {}), x: (Q.hip?.x || 0) + pull.x, z: (Q.hip?.z || 0) + pull.z } }; r = pose2raw(Q);
    }
    S.rig.balanceShift = shift; S.rig.balanceHip = [sx, sz];         // (the hips' shift, root space W: x to the right, z forward)
    return r;
  };
  // the last pose's joints in Blender world metres (y = depth), flexes and pitches in degrees, for __dbg
  S.rigWorld = () => {
    const w = q => { const v = q.clone().multiplyScalar(W).applyMatrix4(root.matrixWorld); return [v.x, -v.z, v.y].map(x => +x.toFixed(4)); };
    // a prop box's centre and corners (heldPts: the props a hand holds, which show where the hand is when it is hidden in them)
    const boxPts = ({ c, q, h }) => [[0, 0, 0], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1])]
      .map(([x, y, z]) => w(new THREE.Vector3(x * h[0], y * h[1], z * h[2]).applyQuaternion(q).add(c)));
    const o = { torsoLean: +S.rig.pitch.toFixed(2), torsoRoll: +S.rig.roll.toFixed(2), assist: S.rig.assist, body: S.rig.body, sq: S.rig.sq ?? 0, headSq: S.rig.headSq ?? 0 };
    for (const s of ['L', 'R']) {
      const r = S.rig[s];
      o[s] = { hip: w(r.hip), knee: w(r.knee), ankle: w(r.ankle), toe: w(r.toe), ...(r.heel ? { heel: w(r.heel) } : {}), shoulder: w(r.shoulder), elbow: w(r.elbow), hand: w(r.hand),
        kneeFlex: +r.kneeFlex.toFixed(2), elbowFlex: +r.elbowFlex.toFixed(2), footPitch: +r.footPitch.toFixed(2),
        ...(r.hipFlex != null ? { hipFlex: +r.hipFlex.toFixed(1), hipAbd: +r.hipAbd.toFixed(1), ankleDF: +r.ankleDF.toFixed(1), legPenCm0: +(r.legPen0 * W * 100).toFixed(2), legPenCm: +(r.legPen * W * 100).toFixed(2), legGapCm: +(r.legGap0 * W * 100).toFixed(2) } : {}),
        ...(r.pen0 != null ? { penCm0: +(r.pen0 * W * 100).toFixed(2), penCm: +(r.pen * W * 100).toFixed(2), limits: r.limits } : {}),
        ...(r.targetGap != null ? { targetGapCm: +(r.targetGap * W * SC * 100).toFixed(2), grip: !!r.grip, target: w(r.want) } : {}),
        ...(S.rig.held?.some(h => h.side === s || h.side === 'B') ? { heldPts: S.rig.held.filter(h => h.side === s || h.side === 'B').flatMap(h => boxPts(h.box)) } : {}) };
    }
    if (S.chan) o.chan = S.chan;
    if (S.rig.balanceShift != null) o.balanceCm = +(S.rig.balanceShift * W * 100).toFixed(2);
    if (S.rig.L.propPen0 != null) { o.propPenCm0 = +(S.rig.L.propPen0 * W * SC * 100).toFixed(2); o.propPenCm = +(S.rig.L.propPen * W * SC * 100).toFixed(2); if (S.rig.L.propIn) o.propIn = S.rig.L.propIn; o.carryKg = +(S.carryKg || 0).toFixed(1); }
    // the held prop in the body: its box's centre and corners, so a report can ask whether the camera sees it
    if (S.rig.propBox) o.propPts = boxPts(S.rig.propBox);
    if (S.com) { o.com = w(S.com); o.skel = { pelvis: w(S.skel.pelvis), neck: w(S.skel.neck), head: w(S.skel.head), spine: S.skel.spine.map(w) }; }
    return o;
  };
  S.pose({});
  const dressed = dressedSince(S, [root, body, head, torso]);
  return S;
}

// ------------------------------------------------------------------ our cast
export const KAI = { name: 'Kai', shirt: [1, 1, 1], glasses: true, hair: [curls([0.42, 0.20, 0.08]), bandana()],
  clothes: [{ vest: [0.95, 0.30, 0.06], strap: [0.08, 0.50, 0.22] }] };
export const TELLER = { name: 'Teller', shirt: [1, 1, 1], hair: [hairCap([0.30, 0.17, 0.09]), visor([0.06, 0.45, 0.24])],
  clothes: [{ vest: [0.07, 0.38, 0.26] }, { bowtie: [0.80, 0.06, 0.08] }] };
export const GUARD = { name: 'Guard', shirt: [0.14, 0.21, 0.46], hair: [guardCap()], clothes: [{ uniform: {} }] };
