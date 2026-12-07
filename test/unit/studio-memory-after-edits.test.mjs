// tier: heavy (~90 s)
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
  if (/^\\/(styles|films|kit|core|test)\\//.test(s)) return next(${JSON.stringify(pathToFileURL(ROOT).href)} + s.slice(1), c);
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
const FILM = JSON.parse(fs.readFileSync(ROOT + 'test/fixtures/film-bulls/film.json'));
for (const m of FILM.modules) await import(m);
const { BUILD } = await import('../../styles/stick-man/kit/cast/handprops.js');
const THREE = await import('three');
for (const w of ['you', 'p1', 'p2']) for (const sd of ['l', 'r']) BUILD[`clothmk_${w}_${sd}`] ||= () => { const g = new THREE.Group(); g.userData = { mode: 'up', grip: [0, 0, 0] }; return g; };

const PLAYHEAD = 520;

test('twenty edits that end on the starting film leave the GPU holding what the open held', async () => {
  const reel = await boot({ film: 'test/fixtures/film-bulls', fj: FILM, at: PLAYHEAD, preview: true, width: 54, height: 96, catalog: () => import('../../styles/stick-man/kit/cast/catalog.js').then(m => m.CATALOG), kit: () => import('../../styles/stick-man/kit/film.js') });
  const mem = () => { const { geometries, textures } = reel.stage.renderer.info.memory; return { geometries, textures }; };
  await reel.buildAll(PLAYHEAD); reel.frame(PLAYHEAD);
  const start = mem();
  const FJ = structuredClone(FILM);
  const edit = async fn => { fn(); const r = await reel.sync(structuredClone(FJ), PLAYHEAD); assert.equal(r.reload, false); await reel.settled(); reel.frame(PLAYHEAD); };
  const outfit = c => { for (const a of FJ.acts) a.people.cast.you.costume = [c]; };
  const place = structuredClone(FJ.acts[1].place), cloth = structuredClone(FJ.acts[2].things.cloth_you), costume = structuredClone(FJ.acts[1].people.cast.you.costume);
  for (const c of ['sweater:navy', 'sweater:coral', 'sweater:forest', 'sweater:plum']) await edit(() => outfit(c));
  await edit(() => { for (const a of FJ.acts) a.people.cast.you.costume = structuredClone(costume); });
  await edit(() => applyWorld(FJ, { act: 1, kind: 'fxAdd', fx: 'dust', f: 520, who: 'you' }));
  await edit(() => applyWorld(FJ, { act: 1, kind: 'fxDel', name: 'dust_520' }));
  await edit(() => applyWorld(FJ, { act: 1, kind: 'fxAdd', fx: 'smoke', f: 520, who: 'you' }));
  await edit(() => applyWorld(FJ, { act: 1, kind: 'fxDel', name: 'smoke_520' }));
  await edit(() => applyWorld(FJ, { act: 1, kind: 'place', place: { world: 'home' } }));
  await edit(() => applyWorld(FJ, { act: 1, kind: 'place', place: { world: 'rooftop' } }));
  await edit(() => { FJ.acts[1].place = structuredClone(place); });
  for (const p of ['sunset', 'cool', 'night', 'storm']) await edit(() => applyWorld(FJ, { act: 1, kind: 'light', preset: p }));
  await edit(() => { for (const k of ['light', 'lightBase', 'lightEdit']) FJ.acts[1][k] = structuredClone(FILM.acts[1][k]); });
  await edit(() => { FJ.acts[2].things.cloth_you.prop = 'bulls/muleta'; });
  await edit(() => { FJ.acts[2].things.cloth_you.prop = 'bulls/tablecloth'; });
  await edit(() => { FJ.acts[2].things.cloth_you = structuredClone(cloth); });
  assert.deepEqual(FJ, FILM);
  assert.deepEqual(mem(), start);
});
