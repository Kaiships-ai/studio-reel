// The sets a script's places stand in (station 4 for set lines): each place { id, what, era, palette } is built in a set
// the pantry has, else a set is made for it in code (make-prop's set path) and accepted (station 5) before the film is built.
// A set is a candidate only when the place NAMES it: every word of one of its identity phrases is a core word of the
// place's id and what (a kit world's `words`, an accepted set's own name), and its era is the place's. Nothing is ever
// matched by being near: a bullring is not a hall, a coliseum is not ruins.
//   node styles/stick-man/stations/places.mjs check <slug>        the set module's contract (exit 1 with the faults)
//   node styles/stick-man/stations/places.mjs ref "<what>" <out.jpg>   a reference photo of the real place (Wikimedia Commons)
import fs from 'node:fs'; import path from 'node:path';
import { KIT, ROOT, readJson, core } from './lib.mjs';
import { WORLDS } from '../kit/templates/worlds.js';
import { eraOf } from './breakdown.mjs';
import { ADDED, passed } from './pantry.mjs';

export const SETS_DIR = path.join(KIT, 'kit/sets/places');
export const SET_KEYS = { name: 'string', words: 'array', time: 'string', dark: 'boolean', practicals: 'array', lightAt: 'array', srcR: 'number', about: 'string' };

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
  if (Array.isArray(P.words) && (!P.words.length || P.words.some(w => typeof w !== 'string' || !core(w).length))) E.push('PLACE.words: one or more phrases, each naming the place');
  const pt = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
  if (Array.isArray(P.practicals) && (P.practicals.length < 2 || !P.practicals.every(pt))) E.push('PLACE.practicals: 2 or more [x, y, z] lamps, fires or signs (a dark promise puts them out)');
  if (Array.isArray(P.lightAt) && !pt(P.lightAt)) E.push('PLACE.lightAt: one [x, y, z] (a light promise turns a lamp on there)');
  // lights stay behind the lead's lane, clear of the figure, the heroes and the cameras
  for (const p of [...(Array.isArray(P.practicals) ? P.practicals : []), ...(pt(P.lightAt) ? [P.lightAt] : [])]) if (pt(p) && p[1] < 1.5) E.push(`light at y ${p[1]}: behind the lead's line (y >= 1.5)`);
  if (!/export async function make\s*\(/.test(src)) E.push('no export async function make(c)');
  if (/Math\.random/.test(src)) E.push('Math.random: use c.r (seeded)');
  if (/TextureLoader|\bfetch\s*\(|\.(png|jpe?g|webp|ktx2|hdr)['"`]/i.test(src)) E.push('loads a picture from outside: paint every map on a kit canvas');
  return E;
}
export const setFile = slug => path.join(SETS_DIR, `${slug}.js`);
export const setModule = slug => `/${path.relative(ROOT, setFile(slug))}`;

/** the places' sets the pantry has: the kit worlds and every set module station 5 accepted -> [{ id, kind, world?, slug?, phrases, era }] */
export function placeRows(added = ADDED) {
  const out = Object.entries(WORLDS).map(([k, w]) => ({ id: `world/${k}`, kind: 'kit', world: k, phrases: w.words, era: 'modern' }));
  const items = fs.existsSync(added) ? readJson(added).items : [];
  for (const a of items.filter(i => i.cat === 'set')) {
    const r = passed(a, path.join(path.dirname(added), 'accepted')); if (!r) continue;
    const V = readJson(path.resolve(ROOT, a.accepted)), src = V.source?.file && path.resolve(ROOT, V.source.file);
    if (!V.asset?.set || !src || path.dirname(src) !== SETS_DIR) continue;
    const P = readPlace(src); if (!P) continue;
    out.push({ id: r.id, kind: 'built', slug: V.asset.set, phrases: [...new Set([...P.words, core(r.name).at(-1)])], era: r.era, place: P });
  }
  return out;
}
const names = (phrase, have) => core(phrase).length > 0 && core(phrase).every(w => have.has(w));
/** one place against the pantry's sets -> the set it stands in, or { kind: 'build' } with why */
export function resolvePlace(place, rows) {
  const have = new Set([...core(place.id.replace(/-/g, ' ')), ...core(place.what)]), era = eraOf({ era: place.era });
  const fit = rows.map(r => ({ r, p: r.phrases.filter(ph => names(ph, have)).sort((a, b) => core(b).length - core(a).length)[0] }))
    .filter(x => x.p && (x.r.era === 'any' || x.r.era === era));
  if (!fit.length) {
    const named = rows.find(r => r.phrases.some(ph => names(ph, have)));
    return { kind: 'build', why: named ? `${named.id} is named but is ${named.era}, the place is ${era || `"${place.era}"`}` : `no set in the pantry is a ${core(place.what).join(' ')}` };
  }
  // the most words named wins; an accepted set made for such a place before a kit world
  const best = fit.sort((a, b) => core(b.p).length - core(a.p).length || (a.r.kind === 'built' ? -1 : 1) + (b.r.kind === 'built' ? 1 : -1))[0];
  return best.r.kind === 'kit' ? { kind: 'kit', world: best.r.world, via: best.r.id, why: `names "${best.p}"` }
    : { kind: 'built', slug: best.r.slug, module: setModule(best.r.slug), place: best.r.place, via: best.r.id, why: `names "${best.p}"` };
}

/** a reference photo of the real place: the first JPEG Wikimedia Commons finds for the words of `what`'s first clause, the
 *  leading words dropped one by one until a search finds one ("bull gate village bullring spain" ... "village bullring spain")
 *  -> { file, url, title, q } or { error } */
export async function fetchRef(what, out, { fetcher = fetch } = {}) {
  const W = core(what.split(',')[0]), headers = { 'user-agent': 'stick-man-places/1.0 (reference lookup)' };
  try {
    let hits = [], q = '';
    for (let i = 0; i < Math.max(1, W.length - 1) && !hits.length; i++) {
      q = W.slice(i).join(' ');
      const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap`)}&prop=imageinfo&iiprop=url|mime&iiurlwidth=900`;
      const J = await (await fetcher(api, { headers })).json();
      hits = Object.values(J?.query?.pages || {}).sort((a, b) => a.index - b.index).filter(p => p.imageinfo?.[0]?.mime === 'image/jpeg' && p.imageinfo[0].thumburl);
    }
    if (!hits.length) return { error: `Wikimedia Commons has no photo for "${W.join(' ')}" or its last words` };
    const r = await fetcher(hits[0].imageinfo[0].thumburl, { headers });
    if (!r.ok) return { error: `${hits[0].imageinfo[0].thumburl}: HTTP ${r.status}` };
    fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
    return { file: out, url: hits[0].imageinfo[0].descriptionurl || hits[0].imageinfo[0].url, title: hits[0].title, q };
  } catch (e) { return { error: `Wikimedia Commons: ${String(e.message || e).slice(0, 200)}` }; }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === 'check' && a) { const E = setFaults(setFile(a)); for (const e of E) console.error(e); console.log(E.length ? `FAIL ${a}: ${E.length} fault(s)` : `PASS ${a}`); process.exit(E.length ? 1 : 0); }
  if (cmd === 'ref' && a && b) { const r = await fetchRef(a, path.resolve(b)); console.log(r.error || `${r.file} <- ${r.url}`); process.exit(r.error ? 2 : 0); }
  console.error('usage: places.mjs check <slug> | ref "<what>" <out.jpg>'); process.exit(2);
}
