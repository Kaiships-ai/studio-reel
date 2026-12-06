// The studio on this Mac: node styles/stick-man/tools/run/studio.mjs [films/<name>] [--port 5180] [--no-open]
// serves the checkout, opens studio.html on the film in the browser, and is the only writer of the film's film.json.
//   POST /api/edit { film, act, why, edit }  film.json acts[act].camera.edit[why] = edit (null removes it), written whole
//                                            (tmp + rename); answers { ms, path, edit, tag (film.json's ETag) }
//   POST /api/people { film, ops }           ops [{ act, path: ['people','cast',who,'costume'] | ['things',id] ..., value }] (value null removes), written whole like /api/edit
//   POST /api/make { film }                  a 720p render on the Mac Pro (studiomake.mjs, projob); answers { id }
//   GET  /api/watch?film=<f>                 server-sent events: a message each time that film's film.json is written
//   GET  /api/make?id=<id>                   that render's state, progress and, when done, the mp4 on this Mac
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url'; import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const FILM = args.find(a => a.startsWith('films/')) || 'films/bulls-allout', PORT = Number(opt('--port') || 5180);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.webm': 'video/webm' };

// a file's version: its size and mtime in ns (the ETag below; /api/edit answers film.json's new one)
const tagOf = st => `"${st.size.toString(36)}-${st.mtimeNs.toString(36)}"`;
const filmFile = film => { const f = path.join(ROOT, film, 'film.json'); if (!/^films\/[\w.-]+$/.test(film) || !fs.existsSync(f)) throw new Error(`no film.json in ${film}`); return f; };
function writeEdit({ film, act, why, edit }) {
  const t0 = performance.now(), file = filmFile(film), F = JSON.parse(fs.readFileSync(file, 'utf8')), A = F.acts[act];
  if (!A?.camera?.direct?.some(r => r.why === why)) throw new Error(`act ${act} has no camera shot "${why}"`);
  const E = { ...(A.camera.edit || {}) };
  if (edit && Object.values(edit).some(v => v != null)) E[why] = Object.fromEntries(Object.entries(edit).filter(([, v]) => v != null)); else delete E[why];
  if (Object.keys(E).length) A.camera.edit = E; else delete A.camera.edit;
  fs.writeFileSync(file + '.tmp', JSON.stringify(F) + '\n'); fs.renameSync(file + '.tmp', file);
  return { ms: +(performance.now() - t0).toFixed(1), path: `acts[${act}].camera.edit["${why}"]`, edit: E[why] ?? null, tag: tagOf(fs.statSync(file, { bigint: true })) };
}

// People and Things edits: acts[act].people.{cast,anim}.<who>... and acts[act].things.<id>..., one path per op
function writePeople({ film, ops }) {
  const t0 = performance.now(), file = filmFile(film), F = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const { act, path: P, value } of ops) {
    const A = F.acts[act]; if (!A) throw new Error(`no act ${act}`);
    if (!((P[0] === 'people' && ['cast', 'anim'].includes(P[1]) && P.length >= 3) || (P[0] === 'things' && P.length >= 2)) || P.some(x => typeof x !== 'string' || /^(__proto__|constructor|prototype)$/.test(x))) throw new Error(`path not allowed: ${P.join('.')}`);
    let o = A; for (const k of P.slice(0, -1)) o = o[k] ??= {};
    if (value == null) delete o[P.at(-1)]; else o[P.at(-1)] = value;
  }
  fs.writeFileSync(file + '.tmp', JSON.stringify(F) + '\n'); fs.renameSync(file + '.tmp', file);
  return { ms: +(performance.now() - t0).toFixed(1), ops: ops.length, tag: tagOf(fs.statSync(file, { bigint: true })) };
}

// the build of everything a frame is drawn from, but film.json (its camera edits change per frame, see engine/framecache.js):
// the studio, the kit, three, and the film's own folder but its renders, reviews and notes. Size + mtime ns of every file, hashed
function buildTag(film) {
  const h = crypto.createHash('sha1'), skip = /(^|\/)(studio\.html|locales|tools\/run|bench|docs|renders|review|refs|status\.json|DECISIONS\.json|LEDGER\.md|film\.json|node_modules|\.git)(\/|$)/;
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) { const f = path.join(d, e.name), rel = path.relative(ROOT, f);
    if (skip.test(rel) || e.name.endsWith('.md')) continue; if (e.isDirectory()) walk(f); else { const st = fs.statSync(f, { bigint: true }); h.update(`${rel}\0${st.size}\0${st.mtimeNs}\n`); } } };
  for (const d of ['styles/stick-man', 'kit', film]) walk(path.join(ROOT, d));
  h.update(String(fs.statSync(path.join(ROOT, 'node_modules/three/build/three.module.js'), { bigint: true }).mtimeNs)); return h.digest('hex').slice(0, 16);
}
let make = null;
const maker = async () => (make ||= await import('./studiomake.mjs'));
const body = req => new Promise((ok, no) => { let s = ''; req.on('data', d => s += d); req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { no(e); } }); });
const json = (res, code, o) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(o));

function serveFile(req, res, u) {
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404).end(); return; }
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
  const U = new URL(req.url, 'http://x'), u = decodeURIComponent(U.pathname);
  try {
    if (u === '/') { res.writeHead(302, { Location: `/styles/stick-man/studio.html?film=${FILM}` }).end(); return; }
    if (u === '/api/watch') {   // server-sent events: a message each time the film's film.json is written (by this server, an agent, anyone)
      const film = U.searchParams.get('film'); filmFile(film);
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' }); res.write(': watching\n\n');
      const w = fs.watch(path.join(ROOT, film), (ev, name) => { if (name === 'film.json') res.write(`data: ${Date.now()}\n\n`); }); req.on('close', () => w.close()); return;
    }
    if (u === '/api/tag') { const film = U.searchParams.get('film'); filmFile(film); return json(res, 200, { tag: buildTag(film) }); }
    if (u === '/api/edit' && req.method === 'POST') return json(res, 200, writeEdit(await body(req)));
    if (u === '/api/people' && req.method === 'POST') return json(res, 200, writePeople(await body(req)));
    if (u === '/api/make' && req.method === 'POST') { const { film } = await body(req); filmFile(film); return json(res, 200, await (await maker()).startMake({ root: ROOT, film })); }
    if (u === '/api/make') return json(res, 200, (await maker()).makeStatus({ root: ROOT, id: U.searchParams.get('id') }));
    serveFile(req, res, u);
  } catch (e) { json(res, 400, { error: String(e.message || e) }); }
});
server.listen(PORT, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORT}/`;
  console.log(`studio: ${url} (${FILM}, writes ${path.join(FILM, 'film.json')})`);
  if (!args.includes('--no-open')) spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
});
