// The studio on this Mac: node styles/stick-man/tools/run/studio.mjs [films/<name>] [--port 5180] [--no-open]
// serves the checkout, opens studio.html on the film in the browser, and is the only writer of the film's film.json.
//   POST /api/edit { film, act, why, edit }  film.json acts[act].camera.edit[why] = edit (null removes it), written whole
//                                            (tmp + rename); answers { ms, path, edit, tag (film.json's ETag) }
//   POST /api/words { film, size?, place?, text? }  film.json acts[0].words.captions (the Words tab); answers { ms, path, captions, tag }
//   POST /api/world { film, act, kind, ... } a Place / Light / Effects edit of one act (studio/world.js applyWorld), written whole; answers { ms, tag }
//   GET  /api/places                          the worlds and place modules the Place tab offers
//   POST /api/acts { film, acts: { <i>: act } }  puts those acts back whole (undo / redo / a rolled-back edit); answers { ms, prev, tag }
//   every write route (/api/world, /api/people, /api/acts) answers prev: { <i>: the act as it was } for the acts it wrote
//   POST /api/people { film, ops }           ops [{ act, path: ['people','cast',who,'costume'] | ['things',id] ..., value }] (value null removes), written whole like /api/edit
//   POST /api/make { film }                  a 720p render on the Mac Pro (studiomake.mjs, projob); answers { id }
//   GET|PUT /api/pic?film=<f>&key=<k>        the picture store: films/<f>/.studio/pics/<k>.jpg (404 when missing; PUT takes a jpeg body); key = <sig>-<frame> (engine/picsig.js)
//   GET  /api/watch?film=<f>                 server-sent events: a message each time that film's film.json is written
//   GET  /api/history, POST /api/restore, POST|GET /api/check, POST /api/feedback, GET /api/lanes   see studiolive.mjs
//   GET  /api/make?id=<id>                   that render's state, progress and, when done, the mp4 on this Mac
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import os from 'node:os';
import { fileURLToPath } from 'node:url'; import crypto from 'node:crypto';
import * as live from './studiolive.mjs';
import { applyWorld } from '../../studio/world.js';
import { splitShot } from '#engine/camedit.js';
import { markSound } from './mixstale.mjs';
import { keyLabel, cameraLabel, wordsLabel, peopleLabel, worldLabel } from './studiolabel.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const FILM = args.find(a => a.startsWith('films/')) || 'films/bulls-allout', PORT = Number(opt('--port') || 5180);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.webm': 'video/webm' };

// a file's version: its size and mtime in ns (the ETag below; /api/edit answers film.json's new one)
const tagOf = st => `"${st.size.toString(36)}-${st.mtimeNs.toString(36)}"`;
const filmFile = film => { const f = path.join(ROOT, film, 'film.json'); if (!live.filmOk(film) || !fs.existsSync(f)) throw new Error(`no film.json in ${film}`); return f; };
function writeEdit({ film, act, why, edit }) {
  const t0 = performance.now(), file = filmFile(film), F = JSON.parse(fs.readFileSync(file, 'utf8')), A = F.acts[act];
  if (!A?.camera?.direct?.some(r => r.why === why)) throw new Error(`act ${act} has no camera shot "${why}"`);
  const E = { ...(A.camera.edit || {}) };
  if (edit && Object.values(edit).some(v => v != null)) E[why] = Object.fromEntries(Object.entries(edit).filter(([, v]) => v != null)); else delete E[why];
  if (Object.keys(E).length) A.camera.edit = E; else delete A.camera.edit;
  live.writeFilm(ROOT, film, F, cameraLabel(F, act, why, E[why]));
  return { ms: +(performance.now() - t0).toFixed(1), path: `acts[${act}].camera.edit["${why}"]`, edit: E[why] ?? null, tag: tagOf(fs.statSync(file, { bigint: true })) };
}

function writeKey({ film, act, f }) {
  const t0 = performance.now(), file = filmFile(film), F = JSON.parse(fs.readFileSync(file, 'utf8')); if (!F.acts[act]?.camera?.direct) throw new Error(`no hand camera in act ${act}`);
  const r = splitShot(F.acts[act], f); if (!r) throw new Error(`a camera key already starts at frame ${f}`);
  live.writeFilm(ROOT, film, F, keyLabel(F, act, f));
  return { ms: +(performance.now() - t0).toFixed(1), path: `acts[${act}].camera.direct`, why: r.why, tag: tagOf(fs.statSync(file, { bigint: true })) };
}

// the Words tab: film.json acts[0].words.captions (size, place) and its text overrides { '<line>:<i>': 'text' }; null removes a key
const SIZES = ['S', 'M', 'L'], PLACES = ['center', 'bottom', 'follow'];
const wordTimes = film => { const f = path.join(ROOT, film, 'vo/words.json'); if (!fs.existsSync(f)) return {};
  try { return Object.fromEntries(JSON.parse(fs.readFileSync(f, 'utf8')).map(w => [`L${+String(w.line).slice(1)}:${w.i}`, w.t0])); } catch { return {}; } };
function writeWords({ film, size, place, text }) {
  const t0 = performance.now(), file = filmFile(film), F = JSON.parse(fs.readFileSync(file, 'utf8')), W = (F.acts[0].words ||= {}), C = (W.captions ||= {});
  if (size !== undefined) { if (size !== null && !SIZES.includes(size)) throw new Error(`size ${size}`); if (size === null || size === 'M') delete C.size; else C.size = size; }
  if (place !== undefined) { if (place !== null && !PLACES.includes(place)) throw new Error(`place ${place}`); if (place === null || place === 'center') delete C.place; else C.place = place; }
  if (text !== undefined) { const T = { ...(C.text || {}) };
    for (const [k, v] of Object.entries(text || {})) { if (!/^L\d+:\d+$/.test(k)) throw new Error(`word ${k}`); if (v == null || v === '') delete T[k]; else T[k] = String(v).slice(0, 40); }
    if (Object.keys(T).length) C.text = T; else delete C.text; }
  live.writeFilm(ROOT, film, F, wordsLabel(F, { size, place, text }, wordTimes(film)));
  return { ms: +(performance.now() - t0).toFixed(1), path: 'acts[0].words.captions', captions: C, tag: tagOf(fs.statSync(file, { bigint: true })) };
}

// People and Things edits: acts[act].people.{cast,anim}.<who>... and acts[act].things.<id>..., one path per op
// an acting-key list edit is a minimal insert / remove: a key the client sends that is a subset of a stored key of the same frame
// is the stored key itself (its pos / yaw / spine and the rest stay), only a new or changed key is the client's
const subset = (a, b) => a && typeof a === 'object' ? b && typeof b === 'object' && Object.keys(a).every(k => subset(a[k], b[k])) : a === b;
const keepKeys = (old, next) => Array.isArray(old) ? next.map(k => old.find(q => q.f === k.f && subset(k, q)) ?? k) : next;
const readWords = film => { const f = path.join(ROOT, film, 'vo', 'words.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []; };
function writePeople({ film, ops }) {
  const t0 = performance.now(), file = filmFile(film), F = JSON.parse(fs.readFileSync(file, 'utf8')), prev = snapActs(F, ops.map(o => o.act));
  for (const { act, path: P, value } of ops) {
    const A = F.acts[act]; if (!A) throw new Error(`no act ${act}`);
    if (!((P[0] === 'people' && ['cast', 'anim'].includes(P[1]) && P.length >= 3) || (P[0] === 'things' && P.length >= 2) || (P[0] === 'beats' && P.length === 1 && Array.isArray(value))) || P.some(x => typeof x !== 'string' || /^(__proto__|constructor|prototype)$/.test(x))) throw new Error(`path not allowed: ${P.join('.')}`);
    if (P[0] === 'beats') markSound(path.join(ROOT, film), { beats: A.beats, words: readWords(film) }, { beats: value });
    let o = A; for (const k of P.slice(0, -1)) o = o[k] ??= {};
    if (value == null) delete o[P.at(-1)]; else o[P.at(-1)] = P[1] === 'anim' && Array.isArray(value) ? keepKeys(o[P.at(-1)], value) : value;
  }
  live.writeFilm(ROOT, film, F, peopleLabel(F, ops));
  return { ms: +(performance.now() - t0).toFixed(1), ops: ops.length, prev, tag: tagOf(fs.statSync(file, { bigint: true })) };
}

const snapActs = (F, list) => Object.fromEntries([...new Set(list)].filter(i => F.acts[i]).map(i => [i, structuredClone(F.acts[i])]));
function writeActs({ film, acts }) {
  const t0 = performance.now(), file = filmFile(film), F = JSON.parse(fs.readFileSync(file, 'utf8')), ids = Object.keys(acts || {});
  if (!ids.length) throw new Error('no acts');
  for (const i of ids) if (!/^\d+$/.test(i) || !F.acts[i] || !acts[i] || typeof acts[i] !== 'object' || !Array.isArray(acts[i].frames)) throw new Error(`act ${i} cannot be put back`);
  const prev = snapActs(F, ids);
  for (const i of ids) F.acts[i] = acts[i];
  live.writeFilm(ROOT, film, F, `put back acts ${ids.join(', ')}`);
  return { ms: +(performance.now() - t0).toFixed(1), prev, tag: tagOf(fs.statSync(file, { bigint: true })) };
}

function buildTag(film) {
  const h = crypto.createHash('sha1'), skip = /(^|\/)(studio\.html|locales|tools\/run|bench|docs|renders|review|refs|\.studio|status\.json|DECISIONS\.json|LEDGER\.md|film\.json|history|history\.jsonl|lanes|node_modules|\.git)(\/|$)/;
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) { const f = path.join(d, e.name), rel = path.relative(ROOT, f);
    if (skip.test(rel) || e.name.endsWith('.md')) continue; if (e.isDirectory()) walk(f); else { const st = fs.statSync(f, { bigint: true }); h.update(`${rel}\0${st.size}\0${st.mtimeNs}\n`); } } };
  for (const d of ['styles/stick-man', 'kit', film]) walk(path.join(ROOT, d));
  h.update(String(fs.statSync(path.join(ROOT, 'node_modules/three/build/three.module.js'), { bigint: true }).mtimeNs)); return h.digest('hex').slice(0, 16);
}
function writeWorld(e) {
  const film = e.film, t0 = performance.now(), file = filmFile(e.film), F = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (e.kind === 'place') { const P = places(), p = e.place || {};
    if (p.world) { if (!P.worlds.includes(p.world)) throw new Error(`no world ${p.world}`); }
    else { const m = P.places.find(x => x.id === p.id); if (!m) throw new Error(`no place ${p.id}`); e.place = { id: m.id, place: m.place }; } }
  const prev = snapActs(F, e.all && e.kind === 'light' ? F.acts.map((_, i) => i) : [e.act]);
  const act = applyWorld(F, e);
  live.writeFilm(ROOT, film, F, worldLabel(F, e));
  return { ms: +(performance.now() - t0).toFixed(1), act, prev, tag: tagOf(fs.statSync(file, { bigint: true })) };
}
// the Place tab's list: the worlds of kit/templates/worlds.js and the place modules of kit/sets/places/ (their exported PLACE)
function places() {
  const K = path.join(ROOT, 'styles/stick-man/kit'), W = fs.readFileSync(path.join(K, 'templates/worlds.js'), 'utf8');
  const worlds = [...W.matchAll(/^  (\w+): \{ time:/gm)].map(m => m[1]), dir = path.join(K, 'sets/places');
  return { worlds, places: fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => { const id = f.slice(0, -3), m = /export const PLACE = (\{.*\});/.exec(fs.readFileSync(path.join(dir, f), 'utf8')); return { id, name: m ? JSON.parse(m[1]).name : id, place: m ? JSON.parse(m[1]) : {} }; }) };
}
// the picture store: the frame-0 still and the moment pictures the page drew exactly, kept by key beside the film (never read by the build tag)
const PICKEY = /^[0-9a-z]{3,16}-\d{1,6}$/, PICMAX = 2e6;
const picFile = (film, key) => { if (!live.filmOk(film) || !PICKEY.test(key || '')) throw new Error('bad film or key'); return path.join(ROOT, film, '.studio', 'pics', `${key}.jpg`); };
function servePic(req, res, f) {
  if (!fs.existsSync(f)) { res.writeHead(404).end(); return; }
  const tag = tagOf(fs.statSync(f, { bigint: true })), head = { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-cache', ETag: tag };
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, head).end(); return; }
  res.writeHead(200, head); fs.createReadStream(f).pipe(res);
}
function putPic(req, res, f) {
  const o = req.headers.origin;
  if (!/^image\/jpeg\b/.test(req.headers['content-type'] || '') || (o !== undefined && ![`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`].includes(o))) return json(res, 403, { error: 'PUT needs Content-Type: image/jpeg from the studio page' });
  const parts = []; let n = 0;
  req.on('data', d => { n += d.length; if (n <= PICMAX) parts.push(d); });
  req.on('end', () => { try {
    const b = Buffer.concat(parts);
    if (n > PICMAX || b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return json(res, 400, { error: 'not a jpeg, or over 2 MB' });
    fs.mkdirSync(path.dirname(f), { recursive: true }); const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, b); fs.renameSync(tmp, f); json(res, 200, { bytes: b.length });
  } catch (e) { json(res, 400, { error: String(e.message || e) }); } });
}
const SFXDIR = path.join(os.tmpdir(), 'studio-sfx');
const pixiPython = () => {
  const roots = [ROOT], g = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd: ROOT, encoding: 'utf8' }); if (!g.status) roots.push(path.dirname(path.resolve(ROOT, g.stdout.trim())));
  return [process.env.STUDIO_PYTHON, ...roots.flatMap(r => ['default', 'full'].map(e => path.join(r, '.pixi/envs', e, 'bin/python')))].find(p => p && fs.existsSync(p)) || 'python3';
};
async function sfxWav(name) {
  if (!/^[a-z_]+$/.test(name || '')) throw new Error(`bad sound name ${name}`);
  const f = path.join(SFXDIR, `${name}.wav`); if (fs.existsSync(f)) return f;
  fs.mkdirSync(SFXDIR, { recursive: true }); const tmp = `${f}.${process.pid}.tmp`;
  await new Promise((ok, no) => { const p = spawn(pixiPython(), [path.join(ROOT, 'styles/stick-man/tools/run/sfx_preview.py'), name, tmp], { stdio: ['ignore', 'ignore', 'pipe'] }); let e = ''; p.stderr.on('data', d => e += d); p.on('close', c => c ? no(new Error(e.trim().split('\n').pop() || `sfx_preview exit ${c}`)) : ok()); });
  fs.renameSync(tmp, f); return f;
}
let make = null;
const maker = async () => (make ||= await import('./studiomake.mjs'));
const body = req => new Promise((ok, no) => { let s = ''; req.on('data', d => s += d); req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { no(e); } }); });
const json = (res, code, o) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(o));

function serveFile(req, res, u) {
  const f = path.join(ROOT, u);
  if (!live.inRoot(ROOT, f) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404).end(); return; }
  const st = fs.statSync(f, { bigint: true }), size = Number(st.size), type = MIME[path.extname(f)] || 'application/octet-stream', r = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  // every file is revalidated on every load (no-cache) against its size and mtime in ns: an unchanged file is a 304 with no
  // body, so a second open reads the browser's cache; a film.json the studio or an agent wrote has a new tag and is sent again
  const tag = tagOf(st);
  const head = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', ETag: tag };
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, head).end(); return; }
  if (!r) { res.writeHead(200, { ...head, 'Content-Length': size }); fs.createReadStream(f).pipe(res); return; }
  const a = r[1] ? +r[1] : 0, b = r[2] ? +r[2] : size - 1;
  res.writeHead(206, { ...head, 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 }); fs.createReadStream(f, { start: a, end: b }).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const U = new URL(req.url, 'http://x'), u = decodeURIComponent(U.pathname);
    // DNS rebinding: a page on another domain pointed at 127.0.0.1 is same-origin to the browser but sends its own Host; refuse every request (files and GET APIs too) not addressed to this server
    if (!live.hostOk(req.headers.host, PORT)) return json(res, 403, { error: 'bad Host: the studio answers only 127.0.0.1 or localhost' });
    if (req.method === 'POST') {
      const o = req.headers.origin, mine = [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`];
      if (!/^application\/json\b/.test(req.headers['content-type'] || '') || (o !== undefined && !mine.includes(o))) return json(res, 403, { error: 'POST needs Content-Type: application/json from the studio page' });
    }
    if (u === '/favicon.ico') { res.writeHead(204).end(); return; }
    if (u === '/') { res.writeHead(302, { Location: `/styles/stick-man/studio.html?film=${FILM}` }).end(); return; }
    if (u === '/api/watch') {   // server-sent events: a message each time the film's film.json is written (by this server, an agent, anyone)
      const film = U.searchParams.get('film'); filmFile(film);
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' }); res.write(': watching\n\n');
      const w = fs.watch(path.join(ROOT, film), (ev, name) => { if (name === 'film.json') res.write(`data: ${Date.now()}\n\n`); });
      fs.mkdirSync(path.join(ROOT, film, 'lanes'), { recursive: true }); const wl = fs.watch(path.join(ROOT, film, 'lanes'), () => res.write(`event: lanes\ndata: ${Date.now()}\n\n`)); req.on('close', () => { w.close(); wl.close(); }); return;
    }
    if (u === '/api/pic' && (req.method === 'GET' || req.method === 'PUT')) { const f = picFile(U.searchParams.get('film'), U.searchParams.get('key')); return req.method === 'PUT' ? putPic(req, res, f) : servePic(req, res, f); }
    if (u === '/api/tag') { const film = U.searchParams.get('film'); filmFile(film); return json(res, 200, { tag: buildTag(film) }); }
    if (u === '/api/edit' && req.method === 'POST') return json(res, 200, writeEdit(await body(req)));
    if (u === '/api/camkey' && req.method === 'POST') return json(res, 200, writeKey(await body(req)));
    if (u === '/api/history') return json(res, 200, live.history(ROOT, U.searchParams.get('film')));
    if (u === '/api/restore' && req.method === 'POST') { const b = await body(req); return json(res, 200, live.restore(ROOT, b.film, b.id)); }
    if (u === '/api/check' && req.method === 'POST') { const b = await body(req); return json(res, 200, await live.check(ROOT, b.film)); }
    if (u === '/api/check') return json(res, 200, live.checkState(ROOT, U.searchParams.get('film')));
    if (u === '/api/feedback' && req.method === 'POST') { const b = await body(req); return json(res, 200, live.feedback(ROOT, b.film, b)); }
    if (u === '/api/lanes') return json(res, 200, live.lanes(ROOT, U.searchParams.get('film')));
    if (u === '/api/make' && req.method === 'POST') { const { film, size, range } = await body(req); filmFile(film); if (!live.checkState(ROOT, film).green) throw new Error('Check is not green: run Check and fix the red rows first'); return json(res, 200, await (await maker()).startMake({ root: ROOT, film, size: size || '720p', range: range || null })); }
    if (u === '/api/words' && req.method === 'POST') return json(res, 200, writeWords(await body(req)));
    if (u === '/api/world' && req.method === 'POST') return json(res, 200, writeWorld(await body(req)));
    if (u === '/api/reread' && req.method === 'POST') { const b = await body(req); filmFile(b.film); const r = await (await import('./studioreread.mjs')).reread({ root: ROOT, film: b.film, line: b.line }); return json(res, 200, { ...r, tag: buildTag(b.film) }); }
    if (u === '/api/places') return json(res, 200, places());
    if (u === '/api/acts' && req.method === 'POST') return json(res, 200, writeActs(await body(req)));
    if (u === '/api/sfx') { const f = await sfxWav(U.searchParams.get('name')); res.writeHead(200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'max-age=3600' }); fs.createReadStream(f).pipe(res); return; }
    if (u === '/api/people' && req.method === 'POST') return json(res, 200, writePeople(await body(req)));
    if (u === '/api/make') return json(res, 200, (await maker()).makeStatus({ root: ROOT, id: U.searchParams.get('id') }));
    res.on('finish', () => { if (res.statusCode === 404) console.error(`404 ${u}`); });
    serveFile(req, res, u);
  } catch (e) { json(res, 400, { error: String(e.message || e) }); }
});
server.listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}/`;
  console.log(`studio: ${url} (${FILM}, writes ${path.join(FILM, 'film.json')})`);
  if (!args.includes('--no-open')) spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
});
