// A kit set prop measured the one way the catalog test and assetdoctor both use (moved out of
// test/unit/stick-props-catalog.test.mjs unchanged): a .glb read by hand from its bytes, a code-built prop from its THREE
// group, both as Blender-axis bounds, triangles with their sRGB base colour, and flat base colours. Node only.
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

// built props paint cards on a canvas (kit/sets/canvas.js): a canvas that draws nothing is enough to measure geometry
const ctx = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const { BUILT, builtGroup } = await import('#kit/props/built.js');

export const PROPS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../assets/props');
export const MAN = JSON.parse(fs.readFileSync(path.join(PROPS, 'manifest.json'), 'utf8'));
export const s8 = v => v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;   // linear -> sRGB
// a base colour over WHITE (max channel, sRGB) is near-white, under BLACK black: valuegate's blown object / crushed subject
export const WHITE = 0.905, BLACK = 0.07;
// the load-time budget: assets/props in all, one .glb, one built prop, a stocked shelf (triangles)
// how far a measure may sit off its rule, metres or a share: a manifest bound off the file, the bottom off the floor, the
// centre off the pivot (a share of the width plus a slack), a built prop's size off its declared one (a share plus a
// slack), and the share of a prop's vertices its boxes must hold. One copy: the catalog and props-kit tests and
// assetdoctor read these; the catalog test pins them, so they only tighten
export const TOL = { bounds: 0.01, floor: 0.01, centre: [0.08, 0.02], size: [0.15, 0.01], cover: 0.97, band: [0.06, 1.7] };
// One copy, in props.limits.json (pinned by ledger.mjs): station 5's spec sheet and import_props.py read the same file.
// propTris holds every prop, a code-built one or a .glb: one prop costs a frame the same either way
const L = JSON.parse(fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../props.limits.json'), 'utf8'));
export const BUDGET = Object.freeze({ totalBytes: L.totalBytes, fileBytes: L.fileBytes, propTris: L.propTris, shelfTris: L.shelfTris, shelves: L.shelves });

// a .glb read by hand: JSON + BIN chunks, triangles, Blender-space bounds (glTF is +Y up), flat base colours
export function readGlb(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.readUInt32LE(0), 0x46546c67, `${file}: not a glb`); assert.equal(b.readUInt32LE(8), b.length, `${file}: length`);
  const jn = b.readUInt32LE(12); assert.equal(b.readUInt32LE(16), 0x4e4f534a, `${file}: JSON chunk`);
  const j = JSON.parse(b.subarray(20, 20 + jn).toString('utf8')), bn = b.readUInt32LE(20 + jn);
  assert.equal(b.readUInt32LE(24 + jn), 0x004e4942, `${file}: BIN chunk`); assert.ok(bn >= j.buffers[0].byteLength, `${file}: BIN shorter than its buffer`);
  for (const v of j.bufferViews) assert.ok((v.byteOffset || 0) + v.byteLength <= j.buffers[0].byteLength, `${file}: a view past the buffer`);
  for (const n of j.nodes) assert.ok(!n.matrix && !n.rotation && !n.scale && !n.translation, `${file}: node ${n.name} has a transform (bounds would be wrong)`);
  let tris = 0; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], colours = [];
  for (const m of j.meshes) for (const p of m.primitives) {
    const pos = j.accessors[p.attributes.POSITION]; tris += (p.indices != null ? j.accessors[p.indices].count : pos.count) / 3;
    const bl = [[pos.min[0], -pos.max[2], pos.min[1]], [pos.max[0], -pos.min[2], pos.max[1]]];
    for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], bl[0][k]); hi[k] = Math.max(hi[k], bl[1][k]); }
  }
  for (const mt of j.materials || []) { const pb = mt.pbrMetallicRoughness || {}; if (pb.baseColorTexture) continue;
    colours.push({ name: mt.name, srgb: (pb.baseColorFactor || [1, 1, 1]).slice(0, 3).map(s8) }); }
  return { tris, lo, hi, colours, list: glbTris(b, j, 28 + jn) };
}
// the same file as triangles: Blender axes, sRGB base colour (null where the material is a picture)
function glbTris(b, j, o0) {
  const A = { 5121: [Uint8Array, 1], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }, N = { SCALAR: 1, VEC2: 2, VEC3: 3 }, out = [];
  const read = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], [C, s] = A[a.componentType], o = b.byteOffset + o0 + (v.byteOffset || 0) + (a.byteOffset || 0); return new C(b.buffer.slice(o, o + a.count * N[a.type] * s)); };
  for (const m of j.meshes) for (const p of m.primitives) {
    const P = read(p.attributes.POSITION), ix = p.indices != null ? read(p.indices) : Uint32Array.from({ length: P.length / 3 }, (_, i) => i), pb = j.materials?.[p.material]?.pbrMetallicRoughness || {};
    const c = pb.baseColorTexture ? null : (pb.baseColorFactor || [1, 1, 1]).slice(0, 3).map(s8);
    for (let i = 0; i < ix.length; i += 3) out.push({ v: [0, 1, 2].map(k => { const q = 3 * ix[i + k]; return [P[q], -P[q + 2], P[q + 1]]; }), c, map: !c });
  }
  return out;
}
// a built prop measured like a glb: triangles, bounds, flat colours (painted cards carry a map and are skipped)
export function readBuilt(name) {
  const g = builtGroup(name); g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g, true), colours = [], list = []; let tris = 0; const p = new THREE.Vector3();
  g.traverse(o => { if (!o.isMesh) return; const ix = o.geometry.index; tris += (ix ? ix.count : o.geometry.attributes.position.count) / 3;
    const mt = o.material, at = o.geometry.attributes.position, flat = mt.map || !mt.color || mt.transparent ? null : [mt.color.r, mt.color.g, mt.color.b].map(s8);
    for (let i = 0; i < (ix ? ix.count : at.count); i += 3) list.push({ map: !!mt.map, v: [0, 1, 2].map(k => { p.fromBufferAttribute(at, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); return [p.x, -p.z, p.y]; }), c: flat });
    if (mt.map || !mt.color) return; colours.push({ name: o.name || mt.type, srgb: [mt.color.r, mt.color.g, mt.color.b].map(s8) }); });
  return { tris, lo: [box.min.x, -box.max.z, box.min.y], hi: [box.max.x, -box.min.z, box.max.y], colours, list };
}
// one catalog prop measured: { name, src: 'glb' | 'code', m, v } (v: its manifest entry or its BUILT entry)
export function measureProp(name) {
  const g = Object.entries(MAN.props).find(([slug, v]) => `${v.place}/${slug}` === name);
  if (g) return { name, src: 'glb', m: readGlb(path.join(PROPS, g[1].file)), v: g[1] };
  if (BUILT[name]) return { name, src: 'code', m: readBuilt(name), v: BUILT[name] };
  return null;
}
export const ALL = () => [
  ...Object.entries(MAN.props).map(([slug, v]) => ({ name: `${v.place}/${slug}`, src: 'glb', m: readGlb(path.join(PROPS, v.file)), v })),
  ...Object.keys(BUILT).map(name => ({ name, src: 'code', m: readBuilt(name), v: BUILT[name] })),
];

// GLTFLoader in node (moved from test/unit/stick-props-kit.test.mjs): no server and no pictures, the file's bytes from the
// repo root, its textures left out; enough for propKit to place a .glb and write its COLLIDE boxes
export async function nodeGltf() {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const ROOT = path.resolve(PROPS, '../../../..') + path.sep;
  GLTFLoader.prototype.loadAsync = function (url) {
    const b = fs.readFileSync(ROOT + url), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); delete j.textures; delete j.images;
    for (const m of j.materials || []) { for (const o of [m, m.pbrMetallicRoughness || {}]) for (const k of Object.keys(o)) if (/Texture$/.test(k)) delete o[k]; }
    let t = JSON.stringify(j); t += ' '.repeat((4 - Buffer.byteLength(t) % 4) % 4); const h = Buffer.from(b.subarray(0, 20)), out = Buffer.concat([h, Buffer.from(t), b.subarray(20 + n)]);
    out.writeUInt32LE(Buffer.byteLength(t), 12); out.writeUInt32LE(out.length, 8); return new Promise((ok, no) => this.parse(new Uint8Array(out).buffer, '', ok, no));
  };
}

// a prop's COLLIDE boxes, placed alone at the origin unturned (propKit, collide.js) -> { C, g }; needs nodeGltf() for a .glb
export async function placeAlone(name) {
  const { propKit } = await import('#kit/props/catalog.js');
  const S = { scene: new THREE.Scene(), prop() {}, glow() {} }, C = [], p = propKit(S, C); await p.load([name]);
  const g = p.place(name, [0, 0, 0], 0, { shadow: false }); S.scene.updateMatrixWorld(true); return { C, g };
}
// few boxes (the caps of parts.js) and, but for a seat, its surface inside them (97 % of the vertices in the body band
// 0.06-1.7 m): what test/unit/stick-props-kit.test.mjs holds every prop to. null, or what it measured
export async function boxFault(name, { C, g }) {
  const { PARTS_MAX, PARTS_BIG, TRIM_MAX } = await import('#kit/props/parts.js');
  if (C.length > (name === 'arena/concert-stage' || name === 'arena/stage' ? PARTS_BIG : PARTS_MAX) + TRIM_MAX + 2) return `${name}: ${C.length} boxes`;
  const seat = C.some(b => b.grace > 0); if (seat) return null;
  let all = 0, in_ = 0; const v = new THREE.Vector3();
  const { drawnSolid } = await import('#kit/props/drawn.js');
  // its surface = its drawn solid (kit/props/drawn.js, the one filter collide.js boxes): a glow or flame card is light, not solid
  g.traverse(m => { if (!drawnSolid(m)) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); const q = [v.x, -v.z, v.y]; if (q[2] < TOL.band[0] || q[2] > TOL.band[1]) continue; all++; if (C.some(b => [0, 1, 2].every(k => q[k] > b.lo[k] - 0.002 && q[k] < b.hi[k] + 0.002))) in_++; } });
  if (all && C.length && in_ < TOL.cover * all) return `${name}: ${(100 * in_ / all).toFixed(0)} % of its vertices are in its boxes`;
  return null;
}
