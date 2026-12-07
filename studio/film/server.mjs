#!/usr/bin/env node
// Film studio server: HyperFrames Studio (vendored prebuilt app + studio API) over one film folder, plus the reel's own
// folders for the composition's imports.   node studio/film/server.mjs films/<name> [--port 5180] [--no-open]
// No HF cli: this file is the adapter. Telemetry is off, thumbnails are off (they boot a second Chrome), renders are
// not served (the reel renders through its own pipeline).
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, readFileSync, statSync, watch } from 'node:fs';
import http from 'node:http';
import { basename, dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { writeProject } from './compose.mjs';
import { buildStudio, DIST as STUDIO_DIST, isBuilt } from './build.mjs';
import { ensureDeps } from './deps.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const require = createRequire(join(ROOT, 'studio/package.json'));
const VENDOR = join(ROOT, 'studio/vendor/hyperframes');
const PANELS = join(HERE, 'panels');
const RUNTIME = join(VENDOR, 'core/dist/hyperframe.runtime.iife.js');
const REEL_ROOTS = ['styles', 'node_modules', 'kit', 'core', 'films'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
  '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.hdr': 'application/octet-stream' };
const WATCHED = /^(film\.json|index\.html|meta\.json|hyperframes\.json|compositions\/.+|vo\/.+|assets\/.+)$/;

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': '*' };
const inside = (base, f) => f === base || f.startsWith(base + sep);

/** A project folder's file watcher with the interface HF's /api/events wants: addListener(path) per changed file. */
function projectWatcher(dir) {
  const listeners = new Set(), last = new Map();
  const w = watch(dir, { recursive: true }, (_ev, rel) => {
    if (!rel || !WATCHED.test(rel)) return;
    const now = Date.now();
    if (now - (last.get(rel) ?? 0) < 50) return;
    last.set(rel, now);
    for (const l of listeners) l(rel);
  });
  return { addListener: l => listeners.add(l), removeListener: l => listeners.delete(l), close: () => w.close() };
}

async function buildApp(dir) {
  const { Hono } = require('hono');
  const { streamSSE } = require('hono/streaming');
  const { createStudioApi, PREVIEW_BUNDLE_OPTIONS, affectsPreview, compositionsAffectedBy, fileContentVersion, identifyFileWrite, DELETED_VERSION,
    historyCache, openProjectHistory, DEFAULT_HISTORY_ROOT, HistoryBusyError, HistoryClosedError } =
    await import('@hyperframes/studio-server');
  const { bundleToSingleHtml } = await import('@hyperframes/core/compiler');
  const { lintHyperframeHtml } = await import('@hyperframes/lint');
  const id = basename(dir), project = { id, dir, title: id };
  const watcher = projectWatcher(dir);

  // HF's own undo/redo goes through the server's project history (kept in ~/.cache/hyperframes/history, outside the repo).
  // Opened on first use; a failed open stays off, a busy one is retried on the next request.
  let ownerWaitMs;
  const histories = historyCache(() => openProjectHistory({ projectDir: dir, historyRoot: DEFAULT_HISTORY_ROOT, ownerWaitMs })
    .then(h => { ownerWaitMs = undefined; return h; })
    .catch(e => {
      console.warn(`[studio] Project history is off: ${e}`);
      if (e instanceof HistoryBusyError) ownerWaitMs = 0;
      if (e instanceof HistoryBusyError || e instanceof HistoryClosedError) histories.forget(dir);
      return null;
    }));
  watcher.addListener(path => { void histories.peek(dir)?.then(h => h?.noteChange(path)); });

  const adapter = {
    history: () => histories.get(dir),
    listProjects: () => [project],
    resolveProject: pid => (pid === id ? project : null),
    async bundle(d, options) {
      const html = await bundleToSingleHtml(d, { ...PREVIEW_BUNDLE_OPTIONS, ...options });
      return html.replace('data-hyperframes-preview-runtime="1" src=""', 'data-hyperframes-preview-runtime="1" src="/api/runtime.js"');
    },
    lint: (html, opts) => lintHyperframeHtml(html, opts),
    runtimeUrl: '/api/runtime.js',
    rendersDir: () => join(dir, 'renders'),
    startRender: o => ({ id: o.jobId, status: 'failed', progress: 0, outputPath: o.outputPath, error: 'Rendering is not served here: the reel renders through its own pipeline.' }),
  };

  const app = new Hono();
  app.get('/api/runtime.js', c => c.body(readFileSync(RUNTIME, 'utf8'), 200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-store' }));
  app.get('/api/telemetry-identity', c => c.json({ distinctId: null }));
  app.get('/api/events', c => streamSSE(c, async stream => {
    const listener = path => {
      let version = null;
      try { version = fileContentVersion(readFileSync(resolve(dir, path))); } catch { /* deleted */ }
      const receipt = identifyFileWrite(resolve(dir, path), version ?? DELETED_VERSION);
      const reloads = affectsPreview(dir, path);
      stream.writeSSE({ event: 'file-change', data: JSON.stringify({ path, version, projectId: id, affectsPreview: reloads,
        affectedCompositions: reloads ? compositionsAffectedBy(dir, path) : [], ...receipt }) }).catch(() => {});
    };
    watcher.addListener(listener);
    if (!stream.aborted) await new Promise(done => stream.onAbort(done));
    watcher.removeListener(listener);
  }));
  const api = createStudioApi(adapter, { allowedHosts: ['127.0.0.1', 'localhost'] });
  app.all('/api/*', c => {
    const url = new URL(c.req.url);
    url.pathname = url.pathname.replace(/^\/[^/]*/, '');
    return api.fetch(new Request(url.toString(), { method: c.req.method, headers: c.req.raw.headers, body: c.req.raw.body, duplex: 'half' }));
  });
  return { app, watcher, id, histories };
}

function sendFile(res, file, headers = {}) {
  const st = statSync(file);
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache', ...CORS, ...headers });
  createReadStream(file).pipe(res);
}

/** The repo's own folders (and studio/film for the composition script), served at the root. HF's preview prefixes the
 * project's absolute URLs with /api/projects/<id>/preview: strip it for these folders. */
function staticRoute(path, id) {
  const u = path.replace(new RegExp(`^/api/projects/${id}/preview(?:/~[^/]+)?(?=/)`), '');
  if (u.startsWith('/film/panels/')) {
    const panel = normalize(join(PANELS, u.slice('/film/panels/'.length)));
    return inside(PANELS, panel) ? panel : null;
  }
  const first = u.split('/')[1];
  if (!REEL_ROOTS.includes(first) && !u.startsWith('/studio/film/')) return null;
  const file = normalize(join(ROOT, u));
  return inside(ROOT, file) ? file : null;
}

/** `build: false` (unit tests): serve whatever studio/dist holds, never build. */
export async function startServer(dir, { port = 5180, host = '127.0.0.1', build = true } = {}) {
  if (build) ensureDeps({ dev: !isBuilt() });
  else ensureDeps();
  if (build && !isBuilt()) { console.error('building the studio app (the patch, vendored source or build script changed)...'); await buildStudio(); }
  writeProject(dir);
  const { app, watcher, id, histories } = await buildApp(dir);
  const shell = (existsSync(join(STUDIO_DIST, 'index.html')) ? readFileSync(join(STUDIO_DIST, 'index.html'), 'utf8') : '<html><head><title>HyperFrames Studio (not built)</title></head></html>')
    .replace('<head>', '<head><script>try{localStorage.setItem("hyperframes-studio:telemetryDisabled","1")}catch(e){}</script>');
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x'), path = decodeURIComponent(url.pathname);
      if (req.method === 'OPTIONS') return res.writeHead(204, CORS).end();
      if (path === '/' || path === '/index.html') { res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' }); return res.end(shell); }
      if (path.startsWith(`/api/projects/${id}/thumbnail/`)) return res.writeHead(404).end();
      const file = staticRoute(path, id);
      if (file) return existsSync(file) && statSync(file).isFile() ? sendFile(res, file) : res.writeHead(404).end();
      const asset = /^\/(assets|icons)\//.test(path) || path === '/favicon.svg' ? normalize(join(STUDIO_DIST, path)) : null;
      if (asset) return inside(STUDIO_DIST, asset) && existsSync(asset) ? sendFile(res, asset) : res.writeHead(404).end();
      const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : Readable.toWeb(req);
      const r = await app.fetch(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers, body, duplex: 'half' }));
      res.writeHead(r.status, { ...Object.fromEntries(r.headers), ...(path.startsWith('/api/') ? CORS : {}) });
      if (r.body) Readable.fromWeb(r.body).on('error', () => res.end()).pipe(res); else res.end();
      res.on('close', () => r.body?.cancel().catch(() => {}));
    } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(String(e.message)); }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, host, ok));
  return { server, url: `http://${host}:${server.address().port}/#project/${id}`, close: async () => { watcher.close(); server.closeAllConnections(); server.close(); await histories.closeAll().catch(() => {}); } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flag = n => args.indexOf(n);
  const dir = resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--port') ?? '');
  const port = flag('--port') >= 0 ? +args[flag('--port') + 1] : 5180;
  if (!existsSync(join(dir, 'film.json'))) { console.error('usage: node studio/film/server.mjs films/<name> [--port 5180] [--no-open]'); process.exit(2); }
  const { url, close } = await startServer(dir, { port });
  console.log(url);
  const stop = () => { const t = setTimeout(() => process.exit(0), 3000).unref(); close().finally(() => { clearTimeout(t); process.exit(0); }); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
  if (!args.includes('--no-open')) spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore', detached: true }).unref();
}
