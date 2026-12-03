// The sets a script's places stand in (station 4 for set lines): each place { id, what, era, palette } is built in a set
// the pantry has, else a set is made for it in code (make-prop's set path) and accepted (station 5) before the film is built.
// A place stands in a set only when the place NAMES it (placeFits): one of the place's noun groups has the head noun of one of
// the set's phrases and every word that phrase qualifies it with; any other qualifying noun in that group must be the set's
// own word ("a marble bank hall" is the hall world, "a school sports hall" and "a river bank" are not); the place's hour and
// era are the set's. Nothing is ever matched by being near: a bullring is not a hall, a coliseum is not ruins.
//   node styles/stick-man/stations/places.mjs check <slug>        the set module's contract (exit 1 with the faults)
//   node styles/stick-man/stations/places.mjs ref "<what>" <out.jpg>   a reference photo of the real place (Wikimedia Commons)
import fs from 'node:fs'; import path from 'node:path';
import { KIT, ROOT, readJson, core, words, singular, ADJ } from './lib.mjs';
import { WORLDS } from '../kit/templates/worlds.js';
import { eraOf } from './breakdown.mjs';
import { ADDED, passed } from './pantry.mjs';

export const SETS_DIR = path.join(KIT, 'kit/sets/places');
export const SET_KEYS = { name: 'string', words: 'array', time: 'string', dark: 'boolean', practicals: 'array', lightAt: 'array', srcR: 'number', about: 'string' };
// PLACE.era (optional, the brief's era as written): a set file a stopped run left is reused only for a place of its era

/** the set module's data line -> PLACE | null. PLACE is one line of JSON so node reads it without loading three.js */
export function readPlace(file) {
  const m = fs.readFileSync(file, 'utf8').match(/^export const PLACE = (\{.*\});\s*$/m);
  try { return m ? JSON.parse(m[1]) : null; } catch { return null; }
}
/** a set module against its contract: [] or the faults */
export function setFaults(file) {
  if (!fs.existsSync(file)) return [`${path.relative(ROOT, file)}: no such file`];
  const src = fs.readFileSync(file, 'utf8'), P = readPlace(file), E = [];
  if (!P) return ['no data line: export const PLACE = {...}; (one line of JSON)'];
  for (const [k, t] of Object.entries(SET_KEYS)) if (t === 'array' ? !Array.isArray(P[k]) : typeof P[k] !== t) E.push(`PLACE.${k} must be a ${t}`);
  if (P.time && !['day', 'night'].includes(P.time)) E.push('PLACE.time must be day or night');
  if ('era' in P && typeof P.era !== 'string') E.push('PLACE.era must be a string');
  if (Array.isArray(P.words) && (!P.words.length || P.words.some(w => typeof w !== 'string' || !core(w).length))) E.push('PLACE.words: one or more phrases, each naming the place');
  const pt = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
  if (Array.isArray(P.practicals) && (P.practicals.length < 2 || !P.practicals.every(pt))) E.push('PLACE.practicals: 2 or more [x, y, z] lamps, fires or signs (a dark promise puts them out)');
  if (Array.isArray(P.lightAt) && !pt(P.lightAt)) E.push('PLACE.lightAt: one [x, y, z] (a light promise turns a lamp on there)');
  // lights stay behind the lead's lane, clear of the figure, the heroes and the cameras
  for (const p of [...(Array.isArray(P.practicals) ? P.practicals : []), ...(pt(P.lightAt) ? [P.lightAt] : [])]) if (pt(p) && p[1] < 1.5) E.push(`light at y ${p[1]}: behind the lead's line (y >= 1.5)`);
  if (!/export async function make\s*\(/.test(src)) E.push('no export async function make(c)');
  if (/Math\.random/.test(src)) E.push('Math.random: use c.r (seeded)');
  E.push(...outsideFaults(src));
  return E;
}
// a set's licence is 'own' only when nothing in it can come from outside. Read from its text (outsideFaults): it imports only
// three and kit modules that load no file, it reaches the page through `c` alone, and no string in it is a URL, an encoded
// file or a file name. Measured (requestFaults): every request the page made while the set was built (setdailies.mjs
// probeSet) is three, the set, a kit module it imports or a catalog prop c.loadP fetched, each prop with its own licence
const KIT_IMPORT = /^(three|\/styles\/stick-man\/kit\/(?:[\w-]+\/)*[\w-]+\.js)$/;
const LOADS = /\w*Loader\b|\bloadAsync\b|\bfetch\s*\(|XMLHttpRequest|\bnew\s+(Image|Audio)\b|\bimport\s*\(|createImageBitmap/;
const IMPORTS = /^\s*(?:import\s+(?:[^'"`;]*?\bfrom\s*)?|export\s+[^'"`;=]*?\bfrom\s*)['"`]([^'"`]+)['"`]/gm;
const OUTSIDE = [
  [/\bimport\s*\(/, 'a dynamic import'],
  [/\w*Loader\b|\bloadAsync\b/, 'a three.js loader'],
  [/\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts/, 'a network call'],
  [/\bnew\s+(Image|Audio|URL|Worker|FontFace|Blob)\b|\.src\b|\bsrcset\b|\bcreateElement\b|\bcreateImageBitmap\b|\bsetAttribute\b|\b(inner|outer)HTML\b|insertAdjacent/, 'an image, a URL or an element'],
  [/\b(globalThis|window|self|document|navigator|location|eval|require)\b|\bFunction\s*\(|\bimport\s*\.\s*meta\b/, 'the page itself, past c'],
  [/\bconstructor\b|__proto__|\bprototype\b|\bReflect\b|\bProxy\b|getPrototypeOf/, 'a constructor or prototype, code past c'],
  [/\b(atob|btoa|fromCharCode|fromCodePoint|unescape|decodeURI(Component)?)\b/, 'a string decoded at run time'],
  [/\b(THREE|K|c)\s*\[/, 'a computed member of THREE, K or c'],
  [/:\/\/|['"`]\s*(data|blob):/i, 'a URL or a data: / blob: string'],
  [/\.(png|jpe?g|webp|gif|avif|bmp|svg|ktx2|basis|hdr|exr|glb|gltf|obj|fbx|bin|mp3|wav|ogg|woff2?|ttf|otf)\b/i, 'a file name'],
];
const ALIAS = { '/styles/stick-man/': '', '#engine/': 'engine/', '#kit/': 'kit/', '#motion-lib/': 'motion-lib/', '#tools/': 'tools/' };
const kitPath = (spec, from) => spec.startsWith('.') ? path.resolve(path.dirname(from), spec)
  : Object.entries(ALIAS).filter(([a]) => spec.startsWith(a)).map(([a, d]) => path.join(KIT, d, spec.slice(a.length)))[0] || null;
const LOADER = new Map();
/** the kit file a module loads files through (itself or a module it imports, at any depth) -> path | null */
export function loaderIn(file, seen = new Set()) {
  if (LOADER.has(file)) return LOADER.get(file);
  if (seen.has(file) || !fs.existsSync(file)) return null; seen.add(file);
  const src = fs.readFileSync(file, 'utf8');
  let hit = LOADS.test(src.replace(/\/\/.*$/gm, '')) ? file : null;
  for (const m of src.matchAll(IMPORTS)) { if (hit) break; const f = kitPath(m[1], file); if (f) hit = loaderIn(f, seen); }
  LOADER.set(file, hit); return hit;
}
export function outsideFaults(src) {
  const E = [];
  for (const m of src.matchAll(IMPORTS)) {
    if (!KIT_IMPORT.test(m[1])) { E.push(`imports ${m[1]}: only three and /styles/stick-man/kit/ modules, by a path with no ..`); continue; }
    const L = m[1] !== 'three' && loaderIn(kitPath(m[1]));
    if (L) E.push(`imports ${m[1]}: it loads files (${path.relative(ROOT, L)}); a catalog prop comes only through c.loadP and c.put`);
  }
  const body = src.replace(/^\s*(?:import|export)\s[^;=]*?\bfrom\s*['"`][^'"`]+['"`];?|^\s*import\s*['"`][^'"`]+['"`];?/gm, '');
  for (const [re, what] of OUTSIDE) { const m = body.match(re); if (m) E.push(`${what} (${m[0].trim()}): paint every map on a kit canvas; a catalog prop comes only through c.loadP and c.put`); }
  return E;
}
const PROPS = path.join(KIT, 'assets/props');
/** a set's request log (setdailies.mjs probeSet: { module, requests: [url] }) against what the set may load
 *  -> { faults: [], props: [{ name, licence, author }] } */
export function requestFaults(log, file) {
  const faults = [], props = [], mine = new Set([file]), walk = f => { for (const m of fs.readFileSync(f, 'utf8').matchAll(IMPORTS)) { const k = m[1] !== 'three' && kitPath(m[1], f); if (k && !mine.has(k) && fs.existsSync(k)) { mine.add(k); walk(k); } } };
  walk(file);
  const MAN = JSON.parse(fs.readFileSync(path.join(PROPS, 'manifest.json'), 'utf8')).props;
  const byFile = new Map(Object.values(MAN).map(v => [path.join(PROPS, v.file), v]));
  if (!Array.isArray(log?.requests)) return { faults: ['no request log of the set\'s build'], props };
  const origin = log.origin && new URL(log.origin).origin;
  for (const u of log.requests) {
    let url; try { url = new URL(u); } catch { faults.push(`${u}: not a URL`); continue; }
    if (url.protocol === 'data:' || url.protocol === 'blob:') { faults.push(`${u.slice(0, 60)}: a ${url.protocol} load`); continue; }
    if (url.origin !== origin) { faults.push(`${u}: outside the page's own server`); continue; }
    const f = path.join(ROOT, decodeURIComponent(url.pathname));
    if (f.startsWith(path.join(ROOT, 'node_modules/three/')) || mine.has(f)) continue;
    const prop = byFile.get(f);
    if (prop) props.push({ name: `${prop.place}/${path.basename(prop.file, '.glb')}`, licence: prop.licence, author: prop.author || null });
    else faults.push(`${url.pathname}: not three, the set, a kit module it imports or a catalog prop`);
  }
  return { faults, props };
}
export const setFile = (slug, dir = SETS_DIR) => path.join(dir, `${slug}.js`);
export const setModule = slug => `/${path.relative(ROOT, setFile(slug))}`;

/** the places' sets the pantry has: the kit worlds and every set module station 5 accepted
 *  -> [{ id, kind, world?, slug?, phrases, era, time }] */
export function placeRows(added = ADDED, dir = SETS_DIR) {
  const out = Object.entries(WORLDS).map(([k, w]) => ({ id: `world/${k}`, kind: 'kit', world: k, phrases: w.words, era: 'modern', time: w.time }));
  const items = fs.existsSync(added) ? readJson(added).items : [];
  for (const a of items.filter(i => i.cat === 'set')) {
    const r = passed(a, path.join(path.dirname(added), 'accepted')); if (!r) continue;
    const V = readJson(path.resolve(ROOT, a.accepted)), src = V.source?.file && path.resolve(ROOT, V.source.file);
    if (!V.asset?.set || !src || path.dirname(src) !== dir) continue;
    const P = readPlace(src); if (!P) continue;
    out.push({ id: r.id, kind: 'built', slug: V.asset.set, phrases: [...new Set([...P.words, groups(r.name).at(-1)?.join(' ')].filter(Boolean))], era: r.era, time: P.time, place: P });
  }
  return out;
}

const SPLIT = new Set(['of', 'in', 'at', 'with', 'on', 'near', 'by', 'from', 'under', 'behind', 'after', 'before', 'during', 'inside',
  'outside', 'beside', 'beneath', 'along', 'across', 'for', 'over', 'into', 'round', 'and', 'or', 'where', 'while', 'than']);
const DROP = new Set(['a', 'an', 'the', 'its', 'his', 'her', 'their', 'our', 'my', 'your', 'this', 'that', 'some', 'one']);
export const HOUR = { night: 'night', midnight: 'night', evening: 'night', dusk: 'night', sunset: 'night', nighttime: 'night',
  day: 'day', daytime: 'day', noon: 'day', midday: 'day', morning: 'day', afternoon: 'day', dawn: 'day', sunrise: 'day', daylight: 'day' };
// words that say how a place looks or feels, never what it is: any number of them may qualify a set's head noun
const LOOK = new Set([...[...ADJ].filter(w => !HOUR[w]), ...'cosy cozy quiet busy noisy crowded messy tidy clean dirty shabby fancy grand modern plain plan marble neon sunny rainy foggy misty snowy dusty'.split(' ')]);
/** a description's first clause -> its noun groups, each { by, det, words: [...qualifiers, head] }: `by` the word that opens it
 *  (of, in, at ...), `det` whether a/the/its... starts it; hour words leave the groups */
function parse(what) {
  const out = [{ by: null, det: false, words: [] }];
  for (const w of String(what).split(',')[0].toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(' ')) {
    const g = out.at(-1);
    if (!w) continue;
    if (DROP.has(w)) { if (!g.words.length) g.det = true; continue; }
    if (SPLIT.has(w)) { if (g.words.length) out.push({ by: w, det: false, words: [] }); else g.by = w; continue; }
    if (!HOUR[w]) g.words.push(singular(w));
  }
  return out.filter(g => g.words.length);
}
export const groups = what => parse(what).map(g => g.words);
// a noun that names a row of things, never a place, when bare things follow it: "a bank of monitors", "a row of shops"
const COLLECTIVE = new Set('bank row line rank stack pile heap bunch crowd sea wall array set rack bay cluster'.split(' '));
/** what a place is, as the noun groups that may name its set: the first group alone; with "of" and a determiner after it
 *  ("the fence of a village bullring", "the bank of the Thames") the first group is a part of that place, so the part qualified
 *  by it and the place itself; with "of" and bare things ("an office of grey desks", "a bank of monitors") the things fill
 *  the first group, unless it only counts them. Groups after in, at, with ... never name the set ("a desk in an office") */
export function heads(what) {
  const [h, of] = parse(what);
  if (of?.by !== 'of') return h ? [h.words] : [];
  if (of.det) return [[...of.words, ...h.words], of.words];
  return COLLECTIVE.has(h.words.at(-1)) ? [of.words] : [h.words];
}
export const hourOf = what => [...new Set(String(what).toLowerCase().split(/[^a-z]+/).map(w => HOUR[w]).filter(Boolean))].join('/') || null;
// a place's era as the brief writes it: blank or a word for now is today; anything else is read as station 4 reads a bible
const NOW = /^\s*(the\s+)?(present([- ]day)?|now|nowadays|today|modern([- ]day| times)?|contemporary|current([- ]day| times)?|these days)?\s*\.?\s*$/i;
export const placeEra = era => NOW.test(String(era ?? '')) ? 'modern' : eraOf({ era });
/** one set row against one place -> { ok: true, phrase } or { ok: false, why } (why: null when the set has no phrase on the place's head nouns) */
export function placeFits(place, row) {
  const G = heads(place.what), era = placeEra(place.era), hour = hourOf(place.what);
  const own = new Set(row.phrases.flatMap(ph => groups(ph).flat())), near = [];
  for (const ph of row.phrases) {
    const P = groups(ph)[0], need = P?.slice(0, -1) || [], at = hourOf(ph);
    for (const g of P ? G : []) {
      if (g.at(-1) !== P.at(-1)) continue;
      const lacks = need.filter(w => !g.includes(w)), extra = g.slice(0, -1).filter(w => !need.includes(w) && !LOOK.has(w) && !own.has(w));
      if (lacks.length || extra.length || (at && at !== hour)) { near.push(`"${ph}" is not "${g.join(' ')}"${hour ? ` (${hour})` : ''}`); continue; }
      if (hour && row.time && hour !== row.time) return { ok: false, why: `${row.id} is a ${row.time} set, the place is at ${hour}` };
      if (row.era !== 'any' && row.era !== era) return { ok: false, why: `${row.id} is named but is ${row.era}, the place is ${era || `"${place.era}"`}` };
      return { ok: true, phrase: ph };
    }
  }
  return { ok: false, why: near.length ? `${row.id}: ${near[0]}` : null };
}
/** one place against the pantry's sets -> the set it stands in, or { kind: 'build' } with why */
export function resolvePlace(place, rows) {
  const tried = rows.map(r => ({ r, f: placeFits(place, r) })), fit = tried.filter(x => x.f.ok);
  if (!fit.length) {
    const why = tried.find(x => x.f.why)?.f.why;
    return { kind: 'build', why: why || `no set in the pantry names "${heads(place.what).map(g => g.join(' ')).join(' / ')}"` };
  }
  // the longest phrase named wins; an accepted set made for such a place before a kit world
  const n = x => groups(x.f.phrase).flat().length;
  const best = fit.sort((a, b) => n(b) - n(a) || (a.r.kind === 'built' ? -1 : 1) + (b.r.kind === 'built' ? 1 : -1))[0];
  return best.r.kind === 'kit' ? { kind: 'kit', world: best.r.world, via: best.r.id, why: `names "${best.f.phrase}"` }
    : { kind: 'built', slug: best.r.slug, module: setModule(best.r.slug), place: best.r.place, via: best.r.id, why: `names "${best.f.phrase}"` };
}

/** a reference photo of the real place: the first JPEG Wikimedia Commons finds for the words of `what`'s first clause, the
 *  leading words dropped one by one until a search finds one ("bull gate village bullring spain" ... "village bullring spain")
 *  -> { file, url, title, q } or { error }. vet(file) -> true keeps a photo: the hits of the whole words are tried in turn (at
 *  most `tries`), no word dropped, so a search that loses its context ("cape" alone finds a headland) never answers */
export async function fetchRef(what, out, { fetcher = fetch, colours = false, vet = null, tries = 4 } = {}) {
  const W = (colours ? words : core)(what.split(',')[0]), headers = { 'user-agent': 'stick-man-places/1.0 (reference lookup)' };
  try {
    let hits = [], q = '';
    for (let i = 0; i < (vet ? 1 : Math.max(1, W.length - 1)) && !hits.length; i++) {
      q = W.slice(i).join(' ');
      const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap`)}&prop=imageinfo&iiprop=url|mime&iiurlwidth=900`;
      const J = await (await fetcher(api, { headers })).json();
      hits = Object.values(J?.query?.pages || {}).sort((a, b) => a.index - b.index).filter(p => p.imageinfo?.[0]?.mime === 'image/jpeg' && p.imageinfo[0].thumburl);
    }
    if (!hits.length) return { error: `Wikimedia Commons has no photo for "${W.join(' ')}" or its last words` };
    fs.mkdirSync(path.dirname(out), { recursive: true });
    for (const h of hits.slice(0, vet ? tries : 1)) {
      const r = await fetcher(h.imageinfo[0].thumburl, { headers });
      if (!r.ok) { if (!vet) return { error: `${h.imageinfo[0].thumburl}: HTTP ${r.status}` }; continue; }
      fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
      if (!vet || await vet(out, h.title)) return { file: out, url: h.imageinfo[0].descriptionurl || h.imageinfo[0].url, title: h.title, q };
    }
    fs.rmSync(out, { force: true });
    return { error: `none of the first ${Math.min(tries, hits.length)} photos for "${q}" shows it` };
  } catch (e) { return { error: `Wikimedia Commons: ${String(e.message || e).slice(0, 200)}` }; }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === 'check' && a) { const E = setFaults(setFile(a)); for (const e of E) console.error(e); console.log(E.length ? `FAIL ${a}: ${E.length} fault(s)` : `PASS ${a}`); process.exit(E.length ? 1 : 0); }
  if (cmd === 'ref' && a && b) { const r = await fetchRef(a, path.resolve(b)); console.log(r.error || `${r.file} <- ${r.url}`); process.exit(r.error ? 2 : 0); }
  console.error('usage: places.mjs check <slug> | ref "<what>" <out.jpg>'); process.exit(2);
}
