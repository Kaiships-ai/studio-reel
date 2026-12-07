// tier: heavy (~60 s)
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
const snap = (stage, prune = new Set()) => {
  const out = [], sc = stage.scene;
  sc.updateMatrixWorld(true);
  const walk = (o, path) => {
    if (o.userData?.stick && (!o.visible || prune.has(path.replace(/^scene\/\d+/, 'scene/*')))) return;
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

const FILM = JSON.parse(fs.readFileSync(ROOT + 'test/fixtures/film-bulls/film.json'));
for (const m of FILM.modules) await import(m);
const { BUILD } = await import('../../styles/stick-man/kit/cast/handprops.js');
const THREE = await import('three');
for (const w of ['you', 'p1', 'p2']) for (const sd of ['l', 'r']) BUILD[`clothmk_${w}_${sd}`] ||= () => { const g = new THREE.Group(); g.userData = { mode: 'up', grip: [0, 0, 0] }; return g; };

const PLAYHEAD = 520, WHO = 'you', FRAMES = [609, 610, 1500, 700];
const HIDE = structuredClone(FILM);
HIDE.acts[1].beats.push({ do: 'set', who: WHO, key: 'show', f: 510, to: 0, dur: 0, studio: 'hide-moment' }, { do: 'set', who: WHO, key: 'show', f: 610, to: 1, dur: 0, studio: 'hide-moment' });
HIDE.acts[3].beats.push({ do: 'set', who: WHO, key: 'show', f: 1365, to: 0, dur: 0, studio: 'hide-film' });
const opts = fj => ({ film: 'test/fixtures/film-bulls', fj, at: PLAYHEAD, preview: true, width: 54, height: 96, catalog: () => import('../../styles/stick-man/kit/cast/catalog.js').then(m => m.CATALOG), kit: () => import('../../styles/stick-man/kit/film.js') });

const hiddenRoots = sc => { const out = new Set(), go = (o, p) => { if (o.userData?.stick && !o.visible) { out.add(p.replace(/^scene\/\d+/, 'scene/*')); return; } if (o.visible) o.children.forEach((c, i) => go(c, p + '/' + i)); }; go(sc, 'scene'); return out; };
const open = async fj => {
  const reel = await boot(opts(fj)), grabs = [];
  let prune = new Set();
  const r0 = reel.stage.render;
  reel.stage.render = o => { const c = reel.stage.camera; grabs.push(['render ' + JSON.stringify(o, (k, v) => typeof v === 'number' ? r4(v) : v), 'cam ' + [c.position.x, c.position.y, c.position.z, c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w, c.fov].map(r4), ...snap(reel.stage, prune)]); return r0(o); };
  await reel.buildAll(PLAYHEAD); reel.frame(PLAYHEAD);
  const at = async (f, p = new Set()) => {
    prune = p;
    if (!reel.exact(f)) { reel.frame(f, { fast: true }); await reel.prepare(f); }
    grabs.length = 0; LOG.length = 0; reel.frame(f);
    return { scene: grabs.flat().map(x => x.replace(/^scene\/\d+/, 'scene/*')).sort(), gl: LOG.slice(), hidden: hiddenRoots(reel.stage.scene) };
  };
  return { reel, at };
};
const count = l => { const m = new Map(); for (const x of l) m.set(x, (m.get(x) || 0) + 1); return m; };
const extra = (a, b) => { const cb = count(b), out = []; for (const [k, v] of count(a)) if ((cb.get(k) || 0) < v) out.push(k); return out; };

test('hiding a person draws that person\'s frames differently and nothing else', async () => {
  const shown = await open(FILM), live = await open(FILM);
  await live.reel.sync(structuredClone(HIDE), PLAYHEAD); await live.reel.prepare(PLAYHEAD); live.reel.frame(PLAYHEAD); await live.reel.buildAll(PLAYHEAD);
  const out = (await live.at(609)).hidden;
  for (const f of FRAMES) {
    const B = await live.at(f, out), A = await shown.at(f, out);
    const gone = f === 609 || f === 1500 ? 1 : 0;
    assert.equal(B.hidden.size, gone, `f${f}: the hidden figure`);
    assert.deepEqual(extra(A.scene, B.scene), [], `f${f}: scene graph, lights, materials, camera and render options of everything but the hidden person`);
    assert.deepEqual(extra(B.scene, A.scene), [], `f${f}: nothing new in the scene`);
    assert.deepEqual(extra(B.gl.filter(x => !/^(bufferSubData|drawElements)/.test(x)), A.gl), [], `f${f}: no GL uniform or state change the shown film lacks`);
    assert.ok(gone ? B.gl.length < A.gl.length : B.gl.length === A.gl.length, `f${f}: only the hidden person's draws are gone`);
  }
});
