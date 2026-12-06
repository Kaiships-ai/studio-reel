// The golden fingerprint of every stick-man look this checkout builds, headless (no GPU): per case a hash of the scene graph
// (names, visibility, world matrices), every geometry attribute and group, every material's values, userData (the toon
// uniforms), shader patches (onBeforeCompile source, customProgramCacheKey) and textures with their sampling, every light's
// colour, intensity and shadow, and every 2D canvas
// as a log of the draw calls made on it, with the bytes of each putImageData (the hair maps are pixels written straight in).
// A look that changes by one colour step changes its hash; one that is rebuilt the same way keeps it.
//   node test/unit/look-fingerprint.mjs [--all | --order wh|hw|h-w [--part k/n] [--only <regex>]] [--via json] [--mutate coral] [--out file.json] [--write]
// --all: every case, the three orders and the reference order's parts each in its own process; --order: the import order of
// costume.js / hoodie.js / wardrobe.js (only the hoodie cases differ by it, so the other two orders build only those);
// every case is built by createFigure (engine/figure.js) from its spec's Look, its costume in the Look, as a film's cast is;
// --via json: built again from that figure's Look sent through JSON; --via cast: only the spec cases, each cast as a film's act
// casts it (engine/play.js castFigure: makeStick, then HOOKS.costume on the kit's catalog); --part k/n: every n-th case from k; --only <regex>: the cases it names; --mutate coral: PALETTES.coral.main[0] += 0.01 (the
// test's control); --write: add cases missing from test/golden/looks.json (never rewrites a recorded hash: a changed look
// needs Kai's row in approvals.json)
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { Group, ShaderLib } from 'three';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const GOLDEN = join(ROOT, 'test/golden/looks.json'), APPROVALS = join(ROOT, 'test/golden/approvals.json');
export const ORDERS = ['wh', 'hw', 'h-w'];
export const HOODIES = [['hoodie', ['hoodie:grey']], ['hoodie + scarf', ['hoodie:grey', 'scarf:mustard']], ['hoodie down', ['hoodie:grey:down']]];
export const MARK = '\n@@look-fingerprint@@\n';   // engine code may log to stdout: the JSON follows the last marker
const WH_PROCESSES = 2;
export const BODIES = ['adult', 'heavy', 'thin', 'elder', 'child'];

const sha = b => createHash('sha256').update(b).digest('hex').slice(0, 16);
const r5 = x => (typeof x === 'number' ? Math.round(x * 1e5) / 1e5 : x);
const bytes = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength);

export function recordingDocument() {
  const canvas = () => {
    const cv = { width: 1, height: 1, style: {}, __log: [], addEventListener() {}, toDataURL: () => '' };
    const base = {
      measureText: () => ({ width: 10 }),
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      getImageData: (x, y, w, h) => { cv.__log.push(['getImageData', [x, y, w, h]]); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
      // pixels put over the whole canvas leave nothing drawn before them to see (a hair map painted again in another colour)
      putImageData: (im, ...a) => { if (a.length === 2 && !a[0] && !a[1] && im.width >= cv.width && im.height >= cv.height) cv.__log = cv.__log.filter(([k]) => k.startsWith('=')); cv.__log.push(['putImageData', [im.width, im.height, sha(bytes(im.data)), ...a]]); },
    };
    const ctx = new Proxy(base, {
      get: (t, k) => (k in t ? t[k] : (t[k] = /^create(Linear|Radial|Conic)Gradient$|^createPattern$/.test(String(k))
        ? (...a) => { cv.__log.push([k, a]); return { addColorStop: (...b) => cv.__log.push(['stop', b]) }; }
        : (...a) => cv.__log.push([k, a]))),
      set: (t, k, v) => { cv.__log.push(['=' + String(k), v]); t[k] = v; return true; },
    });
    cv.getContext = () => ctx;
    return cv;
  };
  return { createElement: canvas, createElementNS: canvas };
}
const hashingInProgress = new Set();
function canvasHash(cv) {
  if (hashingInProgress.has(cv)) return 'self';
  hashingInProgress.add(cv);
  try { return sha(JSON.stringify([cv.width, cv.height, cv.__log], (k, v) => (v?.__log ? 'cv:' + canvasHash(v) : ArrayBuffer.isView(v) ? 'b:' + sha(bytes(v)) : r5(v)))); }
  finally { hashingInProgress.delete(cv); }
}
const TEXTURE_PARAMS = ['wrapS', 'wrapT', 'repeat', 'offset', 'center', 'rotation', 'flipY', 'colorSpace', 'magFilter', 'minFilter', 'anisotropy', 'generateMipmaps', 'premultiplyAlpha'];
function textureHash(t) {
  const im = t.image, params = sha(JSON.stringify(TEXTURE_PARAMS.map(k => value(t[k]))));
  if (im?.__log) return 'cv:' + canvasHash(im) + ':' + params;
  if (im?.data) return 'dt:' + sha(bytes(im.data)) + ':' + im.width + 'x' + im.height + ':' + params;
  return 'tex:' + params;
}
// Plain objects (userData, uniforms) are walked; a function is its source (an onBeforeCompile shader patch); an Object3D
// stands for its type and name (a reference, hashed where the scene graph holds it).
function value(v, depth = 0) {
  if (typeof v === 'function') return 'fn:' + sha(String(v));
  if (v == null || typeof v !== 'object') return r5(v);
  if (v.isTexture) return textureHash(v);
  if (v.isObject3D) return `o3d:${v.type}:${v.name}`;
  if (ArrayBuffer.isView(v)) return 'b:' + sha(bytes(v));
  if (typeof v.toArray === 'function') return v.toArray().map(r5);
  if (depth > 4) return typeof v;
  if (Array.isArray(v)) return v.map(x => value(x, depth + 1));
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return typeof v;
  return Object.keys(v).sort().map(k => [k, value(v[k], depth + 1)]);
}
// A shader patch is hashed by what it does: run on the material's own three.js shader, its output covers values its
// closure holds (a constant in a template, the uniforms it adds), not only its source.
const SHADERS = { MeshStandardMaterial: 'standard', MeshPhysicalMaterial: 'physical', MeshBasicMaterial: 'basic', MeshLambertMaterial: 'lambert', MeshPhongMaterial: 'phong', MeshToonMaterial: 'toon', MeshMatcapMaterial: 'matcap', LineBasicMaterial: 'basic', PointsMaterial: 'points' };
function patchHash(m) {
  if (!Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) return null;
  const lib = ShaderLib[SHADERS[m.type]] || {}, sh = { uniforms: {}, defines: {}, vertexShader: lib.vertexShader || '', fragmentShader: lib.fragmentShader || '' };
  try { m.onBeforeCompile(sh, {}); } catch (e) { return 'threw:' + e.message; }
  return sha(JSON.stringify([sh.vertexShader, sh.fragmentShader, value(sh.defines), Object.keys(sh.uniforms).sort().map(k => [k, value(sh.uniforms[k]?.value)])]));
}
function materialHash(m) {
  const own = Object.keys(m).filter(k => !k.startsWith('_') && k !== 'uuid' && k !== 'id' && k !== 'version').sort();
  const u = m.uniforms ? Object.keys(m.uniforms).sort().map(k => [k, value(m.uniforms[k].value)]) : null;
  return JSON.stringify([own.map(k => [k, value(m[k])]), u, m.customProgramCacheKey?.(), patchHash(m)]);
}
const LIGHT_PARAMS = ['color', 'groundColor', 'intensity', 'distance', 'decay', 'angle', 'penumbra', 'castShadow'];
const lightHash = o => JSON.stringify([LIGHT_PARAMS.map(k => value(o[k])), o.shadow && [o.shadow.bias, o.shadow.normalBias, o.shadow.radius, value(o.shadow.mapSize)].map(r5)]);
export function hashFigure(S, group) {
  const h = createHash('sha256'); let meshes = 0, canvases = 0;
  for (const top of [S.root, group].filter(Boolean)) {
    top.updateMatrixWorld(true);
    top.traverse(o => {
      h.update(o.type + '|' + o.name + '|' + o.visible + '|' + o.renderOrder + '|' + Array.from(o.matrixWorld.elements, r5).join(','));
      if (o.geometry) {
        meshes++;
        for (const k of Object.keys(o.geometry.attributes).sort()) h.update(k + Array.from(o.geometry.attributes[k].array, r5).join(','));
        if (o.geometry.index) h.update(bytes(o.geometry.index.array));
        h.update(JSON.stringify(o.geometry.groups));
      }
      if (o.isLight) h.update(lightHash(o));
      for (const m of [o.material].flat().filter(Boolean)) { h.update(materialHash(m)); for (const v of Object.values(m)) if (v?.isTexture && v.image?.__log) canvases++; }
    });
  }
  return { hash: h.digest('hex').slice(0, 16), meshes, canvases };
}

// the one place these harnesses build a figure (a recording document first, so its canvases are hashed), from the engine of
// any checkout: the fingerprint, the in-place swaps (hair-swap.mjs), the rebake test, the bench's perf probe. A spec's figure
// as a film's cast is built (kit/cast/catalog.js measureFigure); a checkout from before it (C2 to C6) is built by its own
// harness's stickBuilder, as it built its figures then, its part cache (C3 on) emptied before a fresh build. A checkout from
// before C2 has no builder here: its numbers are the ones recorded then (codescore.json). { fresh: true }: a cold cache, so
// a timed build misses it. o.fallback: this is an older checkout's call, which must not fall back again
export async function stickBuilder(root = ROOT, o = {}) {
  globalThis.document ??= recordingDocument();
  const S_ = p => import(pathToFileURL(join(root, 'styles/stick-man', p)).href);
  (await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
  const has = p => existsSync(join(root, p));
  const { measureFigure } = has('styles/stick-man/kit/cast/catalog.js') ? await S_('kit/cast/catalog.js') : {};
  const { CACHE, PartCache } = has('styles/stick-man/engine/figure/cache.js') ? await S_('engine/figure/cache.js') : {};
  if (measureFigure) return (spec, { fresh = false } = {}) => measureFigure(spec, fresh ? { cache: new PartCache() } : undefined);
  const own = !o.fallback && has('test/unit/look-fingerprint.mjs') && (await import(pathToFileURL(join(root, 'test/unit/look-fingerprint.mjs')).href)).stickBuilder;
  if (!own) throw new Error(`stickBuilder: ${root} is from before C2: it has neither measureFigure nor a stickBuilder of its own`);
  const make = await own(root, { fallback: true });
  return (spec, { fresh = false } = {}) => { if (fresh) CACHE?.entries.clear(); return make(spec); };
}

// every case on this checkout under one import order, in this process (the import order is module state: one per process)
export const VIAS = ['figure', 'json', 'cast'];
export async function fingerprintCases({ order = 'wh', part = [0, 1], only = null, mutate = null, via = 'figure', onCase = () => {} } = {}) {
  if (!VIAS.includes(via)) throw new Error(`--via: one of ${VIAS.join(', ')}`);
  if (!ORDERS.includes(order)) throw new Error(`--order: one of ${ORDERS.join(', ')}`);
  globalThis.document = recordingDocument();   // before rigStick (tools/gates/motionlib.mjs) would install its no-op canvas
  const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
  (await S_('tools/gates/cordjump.mjs')).serveRoot();   // hoodie.js loads its .glb with fetch: served from the repo
  const { rigStick } = await S_('tools/gates/motionlib.mjs');
  await rigStick('adult');
  if (order === 'wh') { await S_('kit/cast/wardrobe.js'); await S_('kit/cast/hoodie.js'); }
  else if (order === 'hw') { await S_('kit/cast/costume.js'); await S_('kit/cast/hoodie.js'); await S_('kit/cast/wardrobe.js'); }
  else { await S_('kit/cast/hoodie.js'); await S_('kit/cast/wardrobe.js'); }
  await S_('kit/cast/rail.js');
  const PLAY = await S_('engine/play.js'), { SPECS } = PLAY;
  const { toonHair, HAIR_STYLES } = await S_('kit/cast/hair.js'), { LOOKS } = await S_('kit/cast/sheetcells.js');
  const { EXPRESSION_NAMES } = await S_('engine/expressions.js'), { useFaceStyle } = await S_('engine/facestyles/index.js');
  const { play } = await import(pathToFileURL(join(ROOT, 'test/unit/wardrobe-measure.mjs')).href);
  const face = await useFaceStyle();
  if (mutate === 'coral') { const { PALETTES } = await S_('kit/cast/palette.js'); PALETTES.coral.main[0] += 0.01; }
  else if (mutate) throw new Error(`--mutate: only coral`);
  const { CATALOG } = await S_('kit/cast/catalog.js'), EXTRAS = await S_('kit/cast/extras.js'), { createFigure } = await S_('engine/figure.js'), { lookOf } = await S_('kit/cast/legacy.js');
  const make = (spec, list) => {
    let fig = createFigure(lookOf(list?.length ? { ...spec, costume: list } : spec, CATALOG), CATALOG);
    if (via === 'json') { const look = JSON.parse(JSON.stringify(fig.look)); fig.dispose(); fig = createFigure(look, CATALOG); }
    return { S: fig.S, group: fig.group };
  };
  const dressed = make, rigged = async b => make((await rigStick(b)).S.spec).S;
  const cast = n => {
    const kit = PLAY.HOOKS.catalog; PLAY.HOOKS.catalog = CATALOG;
    // the act's group holds the figure and what its costume put beside it; the fingerprint takes that second part alone
    try { const group = new Group(), S = PLAY.castFigure(n, { spec: n }, {}, group); group.remove(S.root); return { S, group }; } finally { PLAY.HOOKS.catalog = kit; }
  };
  const todo = order !== 'wh' ? [] : via === 'cast' ? Object.keys(CATALOG.cast).map(n => [`spec:${n}`, () => cast(n)]) : [
    ...BODIES.map(b => [`body:${b}`, () => rigged(b)]),
    ...BODIES.map(b => [`face:${b}`, async () => {
      const S = await rigged(b);
      EXPRESSION_NAMES.forEach((expr, t) => S.face({ t, expr, age: 6, cam: [0, -4, 1.6] }));
      return S;
    }]),
    ...HAIR_STYLES.map(st => [`hair:${st}`, async () => { const { S } = await rigStick('adult'); return dressed({ ...S.spec, hair: [toonHair(st)] }).S; }]),
    ...LOOKS.map(([n, list]) => [`look:${n}`, () => play(list, 'adult', 'stand', { to: 4, make })]),
    ...LOOKS.slice(0, 3).map(([n, list]) => [`look:${n}@walk`, () => play(list, 'adult', 'walk', { to: 12, make })]),
    ...Object.keys(CATALOG.cast).map(n => [`spec:${n}`, () => { const spec = SPECS[n] ?? EXTRAS[n]; return dressed(spec, spec.costume); }]),
  ];
  if (via !== 'cast') todo.push(...HOODIES.map(([n, list]) => [`${n}@${order}`, () => play(list, 'adult', 'stand', { to: 4, make })]));
  const cases = {}, ms = {};
  for (const [i, [name, build]] of todo.entries()) {
    if (i % part[1] !== part[0] || (only && !only.test(name))) continue;
    const t0 = performance.now(), out = await build(), t1 = performance.now();
    cases[name] = hashFigure(out.S || out, out.group);
    ms[name] = [Math.round(t1 - t0), Math.round(performance.now() - t1)];
    onCase(name);
  }
  return { order, via, face, cases, ms };
}

export const FINGERPRINT_TIMEOUT_MS = 120_000;
export const CASE_DONE = 'look-fingerprint built ';
const doneCases = err => [...err.matchAll(new RegExp(`^${CASE_DONE}(.*)$`, 'gm'))].map(m => m[1]);
export async function fingerprintAll({ mutate = null, orders = ORDERS, processes = WH_PROCESSES, via = 'figure', timeoutMs = FINGERPRINT_TIMEOUT_MS, script = fileURLToPath(import.meta.url) } = {}) {
  const jobs = [...(orders.includes('wh') ? Array.from({ length: processes }, (_, k) => ['wh', k, processes]) : []), ...orders.filter(o => o !== 'wh').map(o => [o, 0, 1])];
  const kids = new Set();
  const runs = await Promise.all(jobs.map(([order, k, n]) => new Promise((ok, fail) => {
    const args = [script, '--order', order, '--part', `${k}/${n}`, ...(mutate ? ['--mutate', mutate] : []), '--via', via];
    const p = spawn(process.execPath, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    kids.add(p);
    let out = '', err = '', built = 0, timer;
    const hung = () => { for (const c of kids) c.kill('SIGKILL'); fail(new Error(`look-fingerprint timed out after ${timeoutMs} ms: --order ${order} --part ${k}/${n} --via ${via} built no case in that time (last built: ${doneCases(err).at(-1) ?? 'none'})`)); };
    const progress = () => { clearTimeout(timer); timer = setTimeout(hung, timeoutMs); };
    progress();
    p.stdout.on('data', d => (out += d));
    p.stderr.on('data', d => { err += d; const now = err.split(CASE_DONE).length - 1; if (now > built) { built = now; progress(); } });
    p.on('close', code => { clearTimeout(timer); kids.delete(p); code === 0 ? ok(JSON.parse(out.slice(out.lastIndexOf(MARK) + MARK.length))) : fail(new Error(`look-fingerprint --order ${order} exit ${code}\n${err.replace(new RegExp(`^${CASE_DONE}.*\n`, 'gm'), '').slice(-2000)}`)); });
  }))).catch(e => { for (const c of kids) c.kill('SIGKILL'); throw e; });
  return { face: runs[0].face, cases: Object.assign({}, ...runs.map(r => r.cases)), ms: Object.assign({}, ...runs.map(r => r.ms)) };
}

// The before|after page Kai looked at: a claude.ai artifact. `by: 'Kai'` is a string any agent can write, so Kai checks every
// approvals.json row in the PR diff before he merges; this only refuses a row that names no page he could have seen.
export const ARTIFACT = /^https:\/\/claude\.ai\/(code\/)?artifact\/[\w-]+$/;
// what fails against the golden: a case whose hash moved with no row { case, from, to, page, by: 'Kai' } chaining from the
// recorded hash to this one, a recorded case no longer built, and a built case never recorded
export function judge(golden, approvals, cases) {
  const fails = [], rows = approvals.filter(a => a && a.by === 'Kai' && a.case && a.from && a.to && ARTIFACT.test(a.page || ''));
  for (const [name, want] of Object.entries(golden.cases)) {
    const got = cases[name]?.hash;
    if (!got) { fails.push({ case: name, why: 'no longer built', want }); continue; }
    if (got === want) continue;
    const seen = new Set([want]); let at = want;
    for (let moved = true; moved && at !== got;) { moved = false; for (const a of rows) if (a.case === name && a.from === at && !seen.has(a.to)) { at = a.to; seen.add(at); moved = true; } }
    if (at !== got) fails.push({ case: name, why: 'hash changed without an approval by Kai', want, got });
  }
  for (const name of Object.keys(cases)) if (!(name in golden.cases)) fails.push({ case: name, why: 'not in test/golden/looks.json (run look-fingerprint.mjs --write)', got: cases[name].hash });
  return fails;
}
export const readJSON = f => JSON.parse(readFileSync(f, 'utf8'));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  if (process.argv.includes('--write') || process.argv.includes('--all')) {
    const t0 = performance.now(), { face, cases } = await fingerprintAll({ mutate: arg('--mutate'), via: arg('--via') || 'figure' });
    if (process.argv.includes('--write')) {
      let golden; try { golden = readJSON(GOLDEN); } catch { golden = { note: 'never rewrite a hash: a changed look needs a row by Kai in approvals.json', face, cases: {} }; }
      let added = 0;
      for (const [n, c] of Object.entries(cases)) if (!(n in golden.cases)) { golden.cases[n] = c.hash; added++; }
      if (added) golden.sha = { ...golden.sha, [execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim()]: added };
      golden.cases = Object.fromEntries(Object.entries(golden.cases).sort(([a], [b]) => a.localeCompare(b)));
      writeFileSync(GOLDEN, JSON.stringify(golden, null, 1) + '\n');
      console.error(`${added} cases added, ${Object.keys(golden.cases).length} in ${GOLDEN}`);
    }
    console.error(`${Object.keys(cases).length} cases in ${Math.round(performance.now() - t0)} ms`);
    const out = JSON.stringify({ face, cases }, null, 1);
    if (arg('--out')) writeFileSync(arg('--out'), out); else if (!process.argv.includes('--write')) console.log(out);
  } else {
    const res = await fingerprintCases({ order: arg('--order') || 'wh', part: (arg('--part') || '0/1').split('/').map(Number), only: arg('--only') && new RegExp(arg('--only')), mutate: arg('--mutate'), via: arg('--via') || 'figure', onCase: name => process.stderr.write(`${CASE_DONE}${name}\n`) });
    if (arg('--out')) writeFileSync(arg('--out'), JSON.stringify(res, null, 1)); else process.stdout.write(MARK + JSON.stringify(res));
  }
}
