// tier: heavy (~30 s)
// E1 (studio contract): the first light edit after the open must not compile shaders (it cost ~250 ms of the 350)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fakeGL } from './fakegl.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
register('data:text/javascript,' + encodeURIComponent(`
const ROOT = ${JSON.stringify(ROOT)};
const M = { '#engine/': 'styles/stick-man/engine/', '#kit/': 'styles/stick-man/kit/', '#motion-lib/': 'styles/stick-man/motion-lib/', '#tools/': 'styles/stick-man/tools/' };
export async function resolve(s, c, next) {
  for (const [k, v] of Object.entries(M)) if (s.startsWith(k)) return next(${JSON.stringify(pathToFileURL(ROOT).href)} + v + s.slice(k.length), c);
  if (/^\\/(styles|films|kit|core)\\//.test(s)) return next(${JSON.stringify(pathToFileURL(ROOT).href)} + s.slice(1), c);
  return next(s, c);
}`));

const LOG = { push() {} };
const r4 = x => (Number.isInteger(x) ? x : +x.toFixed(4));
const sum = a => { let h = 0; for (let i = 0; i < a.length; i++) h += (a[i] || 0) * (1 + (i % 11)); return +h.toFixed(3); };
const fmt = a => typeof a === 'number' ? r4(a) : ArrayBuffer.isView(a) || Array.isArray(a) ? `[${a.length}:${sum(a)}]` : typeof a === 'string' ? a.slice(0, 40) : a && typeof a === 'object' ? '_' : a;
const KEEP = /^(draw|uniform|clear|blend|depth|color|stencil|cull|frontFace|polygonOffset|bufferData|bufferSubData|texImage|texSubImage)/;
const logGL = gl => new Proxy(gl, { get(t, k) { const v = t[k]; if (typeof v !== 'function' || typeof k !== 'string') return v; return (...a) => { if (KEEP.test(k) && !/^uniformBlock/.test(k)) LOG.push(k + '(' + a.map(fmt).join(',') + ')'); return v.apply(t, a); }; } });
const ctx2d = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : (...a) => { LOG.push('2d.' + String(k) + '(' + a.map(fmt).join(',') + ')'); }, set: (_, k, v) => { LOG.push('2d.' + String(k) + '=' + fmt(v)); return true; } });
const canvas = () => ({ width: 64, height: 64, style: {}, addEventListener() {}, removeEventListener() {}, getContext: t => (t === '2d' ? ctx2d : logGL(fakeGL())), getBoundingClientRect: () => ({ left: 0, top: 0, width: 64, height: 64 }) });
globalThis.document = { createElement: canvas, createElementNS: canvas, body: { appendChild() {} }, fonts: { load: async () => {} } };
globalThis.window = globalThis;
globalThis.location = { search: '', href: 'http://x/' };
globalThis.requestAnimationFrame = f => setTimeout(f, 0);
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
GLTFLoader.prototype.loadAsync = function (url) {
  const b = fs.readFileSync(ROOT + url), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)); delete j.textures; delete j.images;
  for (const m of j.materials || []) for (const o of [m, m.pbrMetallicRoughness || {}]) for (const k of Object.keys(o)) if (/Texture$/.test(k)) delete o[k];
  let t = JSON.stringify(j); t += ' '.repeat((4 - Buffer.byteLength(t) % 4) % 4);
  const out = Buffer.concat([Buffer.from(b.subarray(0, 20)), Buffer.from(t), b.subarray(20 + n)]);
  out.writeUInt32LE(Buffer.byteLength(t), 12); out.writeUInt32LE(out.length, 8);
  return new Promise((ok, no) => this.parse(new Uint8Array(out).buffer, '', ok, no));
};
globalThis.fetch = async u => {
  const p = ROOT + String(u).replace(/^https?:\/\/[^/]+/, '').split('?')[0];
  if (!fs.existsSync(p)) return { ok: false };
  const b = fs.readFileSync(p);
  return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length), text: async () => b.toString() };
};
const { boot } = await import('../../styles/stick-man/engine/play.js');


const { applyWorld } = await import('../../styles/stick-man/studio/world.js');
const FILM = JSON.parse(fs.readFileSync(ROOT + 'films/bulls-allout/film.json'));
for (const m of FILM.modules) await import(m);
const { BUILD } = await import('../../styles/stick-man/kit/cast/handprops.js');
const THREE = await import('three');
for (const w of ['you', 'p1', 'p2']) for (const sd of ['l', 'r']) BUILD[`clothmk_${w}_${sd}`] ||= () => { const g = new THREE.Group(); g.userData = { mode: 'up', grip: [0, 0, 0] }; return g; };



test('after warm(), a light edit and the first frame of every act compile (almost) no new shader program', async () => {
  const reel = await boot({ film: 'films/bulls-allout', fj: FILM, at: 780, preview: true, width: 54, height: 96, catalog: () => import('../../styles/stick-man/kit/cast/catalog.js').then(m => m.CATALOG), kit: () => import('../../styles/stick-man/kit/film.js') });
  await reel.buildAll(780); reel.frame(780);
  const P = () => reel.stage.renderer.info.programs.length;
  const cold = P();
  reel.warm();
  const warm = P();
  assert.ok(warm > cold + 20, `warm() compiled the other acts' programs (${cold} -> ${warm})`);
  const FJ = structuredClone(FILM);
  for (const p of ['sun', 'sunset', 'cool']) {
    applyWorld(FJ, { act: 2, kind: 'light', preset: p });
    const r = await reel.sync(structuredClone(FJ), 780);
    assert.deepEqual([r.reload, r.built, r.nodes, r.info], [false, [], [], [2]], `light ${p} is the in-place path`);
    reel.frame(780);
  }
  assert.equal(P(), warm, 'three light presets at the playhead compiled no program');
  for (const f of [100, 500, 1000, 1500, 1900]) reel.frame(f);
  assert.ok(P() - warm <= 10, `the first frame of every act compiled ${P() - warm} programs after warm (${warm - cold} before it would have been paid at the first draw)`);
});
