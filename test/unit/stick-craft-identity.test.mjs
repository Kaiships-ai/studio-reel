// The shared prop-making library (styles/stick-man/kit/props/craft/) took the hall tools and the helpers castle.js,
// outdoor.js, allout-sculpt.js, allout-props.js and outdoor-paint.js each kept a copy of, moved without a change. Every prop
// and painter those files build is fingerprinted here: each mesh's geometry (every attribute's bytes, the index, groups),
// its transform, its material's parameters and every canvas draw call behind its textures (a recording canvas, as the
// catalog test's stub but logging each call and property set). The fingerprints in test/fixtures/craft/hashes.json were
// written on the commit named in it, before the move; a moved hash means a prop changed. CRAFT_WRITE=1 rewrites the file.
// Every float is rounded to 1e-5 first (as look-fingerprint.mjs does): libm's sin, cos and pow differ in the last bits
// between macOS and Linux, so exact bytes match only on one OS. Not seen: a change under 1e-5.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

// a recording canvas: each canvas logs its calls and property sets in order; getImageData answers nothing (as the stub)
const LOGS = [];
const r5 = x => (typeof x === 'number' ? Math.round(x * 1e5) / 1e5 : typeof x === 'string' ? x.replace(/-?\d+\.\d+(e-?\d+)?/g, m => String(Math.round(+m * 1e5) / 1e5)) : x);
function recCtx(log) {
  const val = v => typeof v === 'number' || typeof v === 'string' ? r5(v) : typeof v === 'boolean' || v == null ? v : v?.__rec ?? (v?.__canvas != null ? `cv${v.__canvas}` : String(v));
  return new Proxy({}, {
    get: (_, k) => {
      if (typeof k === 'symbol') return undefined;
      return (...a) => {
        log.push([k, ...a.map(val)]);
        if (k === 'measureText') return { width: 10 };
        if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') { const id = `g${log.length}`; return { __rec: id, addColorStop: (...s) => log.push([id, 'stop', ...s.map(val)]) }; }
        return undefined;
      };
    },
    set: (_, k, v) => { log.push(['=', k, val(v)]); return true; },
  });
}
globalThis.document = { createElement: () => { const log = [], id = LOGS.length; LOGS.push(log); let ctx; return { __canvas: id, width: 0, height: 0, getContext() { return ctx ??= recCtx(log); } }; } };

const K = '../../styles/stick-man/kit/';
const { BUILT, builtGroup } = await import(K + 'props/built.js');
const { HALL } = await import(K + 'props/hall/index.js');
const { CASTLE } = await import(K + 'props/castle.js');
const { OUTDOOR } = await import(K + 'props/outdoor/outdoor.js');
const AS = await import(K + 'fx/allout-sculpt.js');
const { helmet } = await import(K + 'fx/allout-props.js');
const { BUILD } = await import(K + 'cast/handprops.js');
const OP = await import(K + 'sets/outdoor-paint.js');

const FIX = fileURLToPath(new URL('../fixtures/craft/hashes.json', import.meta.url));
const sha = x => crypto.createHash('sha256').update(x).digest('hex');
const bytes = a => a instanceof Float32Array || a instanceof Float64Array ? JSON.stringify(Array.from(a, r5)) : Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const canvasHash = cv => cv?.__canvas != null ? sha(`${cv.width}x${cv.height}|${JSON.stringify(LOGS[cv.__canvas])}`) : String(cv);

// a three object as plain data: textures by their canvas's draw log, colours and vectors by value; ids and versions left out
const SKIP = new Set(['uuid', 'id', 'version', '_listeners', 'source', 'onBuild', 'pmremVersion', 'isRenderTargetTexture', 'updateRanges']);
function plain(v, seen = new Set()) {
  if (v == null || typeof v !== 'object') return typeof v === 'function' ? `fn:${sha(v.toString())}` : r5(v);
  if (ArrayBuffer.isView(v)) return sha(bytes(v));
  if (v.isTexture) return { tex: canvasHash(v.image), ...Object.fromEntries(['colorSpace', 'wrapS', 'wrapT', 'anisotropy', 'mapping', 'flipY', 'magFilter', 'minFilter', 'generateMipmaps'].map(k => [k, v[k]])), repeat: v.repeat.toArray().map(r5), offset: v.offset.toArray().map(r5), center: v.center.toArray().map(r5), rotation: r5(v.rotation) };
  if (v.isColor) return ['c', r5(v.r), r5(v.g), r5(v.b)];
  if (v.isVector2 || v.isVector3 || v.isVector4 || v.isMatrix3 || v.isMatrix4 || v.isQuaternion || v.isEuler) return v.toArray().map(r5);
  if (seen.has(v)) return '<cycle>'; seen.add(v);
  if (Array.isArray(v)) return v.map(x => plain(x, seen));
  const o = {}; for (const k of Object.keys(v).sort()) if (!SKIP.has(k) && !k.startsWith('_')) o[k] = plain(v[k], seen);
  return o;
}
function geoData(g) {
  const at = {}; for (const [k, a] of Object.entries(g.attributes)) at[k] = [a.itemSize, a.normalized, a.count, sha(bytes(a.array))];
  return { at, index: g.index ? sha(bytes(g.index.array)) : null, groups: g.groups, morph: Object.keys(g.morphAttributes || {}) };
}
function objectHash(root) {
  root.updateMatrixWorld(true); const rows = [];
  root.traverse(o => {
    const row = { type: o.type, name: o.name, m: o.matrixWorld.toArray().map(r5), vis: o.visible, cast: o.castShadow, recv: o.receiveShadow, order: o.renderOrder, ud: plain(o.userData) };
    if (o.geometry) row.geo = geoData(o.geometry);
    if (o.material) row.mat = (Array.isArray(o.material) ? o.material : [o.material]).map(m => ({ type: m.type, ...plain(m) }));
    if (o.isInstancedMesh) row.inst = [o.count, sha(bytes(o.instanceMatrix.array)), o.instanceColor ? sha(bytes(o.instanceColor.array)) : null];
    rows.push(row);
  });
  return sha(JSON.stringify(rows));
}

// every prop and painter the moved code builds, in one fixed order (the caches make order part of the result)
function fingerprints() {
  const out = {};
  for (const name of [...Object.keys(HALL), ...Object.keys(CASTLE), ...Object.keys(OUTDOOR)]) { assert.ok(BUILT[name], name); out[name] = objectHash(builtGroup(name)); }
  const geo = (n, g) => { out[n] = sha(JSON.stringify(geoData(g))); };
  geo('allout/puff:1', AS.puffGeo(1)); geo('allout/puff:4', AS.puffGeo(4, { lobes: 5, h: 0.2, flat: 0.8 }));
  geo('allout/rock:1', AS.rockGeo(1)); geo('allout/rock:3', AS.rockGeo(3, { h: 0.3, cuts: 7 })); geo('allout/log', AS.logGeo()); geo('allout/log:2', AS.logGeo(0.8, 0.07, 2));
  const n3 = AS.noise3(5); out['allout/noise3'] = sha(JSON.stringify([0.1, 1.7, 3.3, 9.9].map(x => [n3(x, x * 0.5, -x), n3.fbm(x, -x, x * 2)])));
  out['allout/smin'] = sha(JSON.stringify([[0.1, 0.2, 0.05], [-0.3, 0.4, 0.2], [1, 1.01, 0.5]].map(([a, b, k]) => [AS.smin(a, b, k), AS.smax(a, b, k)])));
  out['allout/stoneTex'] = sha(JSON.stringify(plain(AS.stoneTex()))); out['allout/barkTex'] = sha(JSON.stringify(plain(AS.barkTex())));
  out['allout/helmet'] = objectHash(helmet()()); out['allout/helmet:bare'] = objectHash(helmet({ plume: null, tilt: 8 })());
  out['allout/spear'] = objectHash(BUILD.spear());
  for (const k of ['grassMap', 'dirtMap', 'stoneMap', 'tileMap', 'rockMap', 'woodMap', 'strawMap', 'leafMap', 'plasterMap', 'glowMap']) out[`outdoor-paint/${k}`] = sha(JSON.stringify(plain(OP[k]())));
  const n2 = OP.noise2(3); out['outdoor-paint/noise2'] = sha(JSON.stringify([0.2, 2.5, 7.1].map(x => [n2(x, -x), n2.fbm(x, x), n2.ridge(-x, x)])));
  out['outdoor-paint/paintMat'] = sha(JSON.stringify(plain(OP.paintMat('craft-test', OP.woodMap(), { rough: 0.7, color: [0.9, 0.8, 0.7] }))));
  out['outdoor-paint/css'] = sha(JSON.stringify([OP.css([0.2, 0.5, 1.2]), OP.css([0.3, 0.3, 0.3], 1.5, 0.4), OP.clamp01(-1), OP.clamp01(0.4), OP.mix([0, 0, 0], [1, 1, 1], 0.25)]));
  return out;
}

test('every hall, castle, outdoor and all-out prop and painter fingerprints as before the move to kit/props/craft/', () => {
  const got = fingerprints();
  if (process.env.CRAFT_WRITE) {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    fs.mkdirSync(new URL('../fixtures/craft/', import.meta.url), { recursive: true });
    fs.writeFileSync(FIX, JSON.stringify({ madeOn: head, three: THREE.REVISION, hashes: got }, null, 1) + '\n');
  }
  const want = JSON.parse(fs.readFileSync(FIX, 'utf8')).hashes;
  assert.deepEqual(Object.keys(got), Object.keys(want), 'the same props, in the same order');
  const moved = Object.keys(want).filter(k => got[k] !== want[k]);
  assert.deepEqual(moved, [], `fingerprints moved: ${moved.join(', ')}`);
});
