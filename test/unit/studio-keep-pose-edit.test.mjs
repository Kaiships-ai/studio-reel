// tier: heavy (~30 s)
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

const LOG = [];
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

const hex = c => c && c.isColor ? [r4(c.r), r4(c.g), r4(c.b)].join(',') : String(c);
const snap = stage => {
  const out = [], sc = stage.scene;
  sc.updateMatrixWorld(true);
  const walk = (o, path) => {
    const L = [`${path} ${o.type} ${o.name || ''} vis=${o.visible}`];
    if (o.isLight) L.push(`col=${hex(o.color)} int=${r4(o.intensity)} pos=${[o.position.x, o.position.y, o.position.z].map(r4)} dist=${o.distance} sh=${o.castShadow}`, o.groundColor ? `ground=${hex(o.groundColor)}` : '');
    else L.push(`pos=${[o.position.x, o.position.y, o.position.z].map(r4)} q=${[o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w].map(r4)} s=${[o.scale.x, o.scale.y, o.scale.z].map(r4)}`);
    if (o.isMesh || o.isLine || o.isPoints) {
      for (const m of [].concat(o.material)) if (m) {
        L.push(`mat ${m.type} col=${hex(m.color)} em=${hex(m.emissive)} op=${r4(m.opacity)}`);
        for (const [k, v] of Object.entries(m.userData?.toon || {})) L.push(`${k}=${v.value?.isColor ? hex(v.value) : v.value?.isVector3 ? [v.value.x, v.value.y, v.value.z].map(r4) : r4(v.value)}`);
      }
      const pa = o.geometry?.attributes?.position;
      if (pa) L.push(`geo n=${pa.count} h=${sum(pa.array)}`);
    }
    out.push(L.filter(Boolean).join(' | '));
    if (o.visible) o.children.forEach((c, i) => walk(c, path + '/' + i));
  };
  walk(sc, 'scene');
  out.unshift(`bg=${hex(sc.background)} fog=${sc.fog ? [hex(sc.fog.color), sc.fog.near, sc.fog.far].join(',') : null} env=${sc.environment ? 'y' : 'n'} tm=${stage.renderer.toneMapping} exp=${r4(stage.renderer.toneMappingExposure)} sun=${hex(stage.sun.color)},${r4(stage.sun.intensity)} hemi=${hex(stage.hemi.color)},${hex(stage.hemi.groundColor)},${r4(stage.hemi.intensity)} fill=${hex(stage.fill.color)},${r4(stage.fill.intensity)}`);
  return out;
};


const { applyWorld } = await import('../../styles/stick-man/studio/world.js');
const FILM = JSON.parse(fs.readFileSync(ROOT + 'test/fixtures/film-bulls/film.json'));
const ACT = 2, PLAYHEAD = 780;
const SUNSET = { haze: { color: [1, 0.58, 0.4] }, grade: { sat: 1.69, exp: 1.019 },
  light: { hemi: 0.741, power: 4.32, background: [0.95, 0.5, 0.4], sun: [1, 0.33, 0.101], lit: [1.345, 0.806, 0.441], shade: [0.25, 0.176, 0.504] } };
const EDITS = {
  light: F => { const L = F.acts[ACT].light; L.haze = { ...L.haze, ...SUNSET.haze }; L.grade = { ...L.grade, ...SUNSET.grade }; L.light = { ...L.light, ...SUNSET.light }; F.acts[ACT].lightEdit = { preset: 'sunset' }; },
  dust: F => applyWorld(F, { act: ACT, kind: 'fxAdd', fx: 'dust', f: PLAYHEAD, who: 'you' }),
  smoke: F => applyWorld(F, { act: ACT, kind: 'fxAdd', fx: 'smoke', f: PLAYHEAD, who: 'you' }),
  none: () => {},
};
const opts = fj => ({ film: 'test/fixtures/film-bulls', fj, at: PLAYHEAD, preview: true, width: 54, height: 96, catalog: () => import('../../styles/stick-man/kit/cast/catalog.js').then(m => m.CATALOG), kit: () => import('../../styles/stick-man/kit/film.js') });
const open = async fj => {
  const reel = await boot(opts(fj)), grabs = [], r0 = reel.stage.render;
  reel.stage.render = o => { grabs.push(['render ' + JSON.stringify(o, (k, v) => typeof v === 'number' ? r4(v) : v), ...snap(reel.stage)]); return r0(o); };
  await reel.buildAll(PLAYHEAD);
  let cloth = 0;
  reel.stage.scene.traverse(o => { if (o.name?.startsWith('heldCloth:')) for (const m of o.children) { const g = m.geometry, c = g.computeVertexNormals; g.computeVertexNormals = function () { cloth++; return c.apply(this, arguments); }; } });
  const shot = () => { const gl = LOG.slice(); LOG.length = 0; const scene = grabs.flat(); grabs.length = 0; return { scene, gl }; };
  return { reel, shot, cloth: () => cloth };
};
const firstDiff = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return `@${i}\n fresh : ${a[i]}\n edited: ${b[i]}`; return null; };
const bag = l => l.filter(x => /^(draw|uniform|clear|blend|depth|color|stencil|cull|frontFace|polygonOffset|tex|2d)/.test(x)).sort();

for (const [kind, edit] of Object.entries(EDITS)) test(`a ${kind} edit at the playhead redraws the held pose: no cloth or pose replay, the picture is a straight play's`, async () => {
  const edited = structuredClone(FILM); edit(edited);
  const fresh = await open(edited), live = await open(FILM);
  await fresh.reel.prepare(PLAYHEAD); fresh.reel.frame(PLAYHEAD); fresh.shot(); fresh.reel.frame(PLAYHEAD);
  const A = fresh.shot();
  await live.reel.prepare(PLAYHEAD); live.reel.frame(PLAYHEAD);
  assert.ok(live.reel.parked(PLAYHEAD), 'the frame drawn last is held');
  live.shot();
  const before = live.cloth(), r = await live.reel.sync(structuredClone(edited), PLAYHEAD);
  assert.equal(r.reload, false); assert.equal(r.kept, true, 'the edit keeps the pose');
  live.reel.frame(PLAYHEAD, { camera: true });
  assert.equal(live.cloth() - before, 0, 'the cloth is not stepped again: its state is the one the frame holds');
  const B = live.shot();
  assert.equal(firstDiff(A.scene, B.scene), null, 'the scene graph, lights, materials and cloth geometry');
  assert.equal(firstDiff(bag(A.gl), bag(B.gl)), null, 'every GL uniform, state change and draw (a buffer upload of unchanged data is skipped: the scene graph above holds the geometry)');
});

test('redrawing the same held frame twice keeps it held', async () => {
  const o = await open(FILM);
  await o.reel.prepare(PLAYHEAD); o.reel.frame(PLAYHEAD);
  assert.ok(o.reel.parked(PLAYHEAD), 'the first draw holds the frame');
  o.reel.frame(PLAYHEAD, { camera: true });
  o.reel.frame(PLAYHEAD, { camera: true });
  assert.ok(o.reel.parked(PLAYHEAD), 'the second redraw of the same frame still holds it');
});
