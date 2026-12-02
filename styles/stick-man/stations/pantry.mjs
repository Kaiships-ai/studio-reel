// The pantry index (STANDARD.md §4 "one pantry index the order sheet reads"): every asset the kit already has, read from
// the kit's own data, never from prose. One row per item:
//   { id, cat, name, words, era, accepted: string | null, blocked?: [pair], from }
// cat: prop | set | wardrobe | handprop | fx | look | light. era: 'modern' (built for today's places) or 'any'.
// accepted names the check that accepted it (a test, the fits table, an acceptance verdict); null means the kit has it
// but nothing ever measured it against a reference (STANDARD.md §8 Atmosphere and FX, Contact shadow: "style frame; Kai").
// Station 5 adds to it: stations/pantry.json holds every asset that passed accept.mjs (the pantry only grows).
import fs from 'node:fs'; import path from 'node:path';
import { KIT, HERE, ROOT, readJson, words } from './lib.mjs';

export const ADDED = path.join(HERE, 'pantry.json');
// the catalog's places are today's rooms and streets; a few pieces fit any era
const ERA_ANY = new Set(['street/candles', 'street/candle-jar', 'street/jar', 'misc/crate', 'misc/book', 'misc/books', 'street/flowers',
  'street/bouquet', 'supermarket/wicker-basket-2', 'lab/jars', 'kitchen-home/fruit-crate', 'supermarket/crate-of-tomatoes']);
const SET_ERA = { street: 'modern', rail: 'modern', 'canyon-edge': 'any', backdrop: 'modern' };
const SET_WORDS = { street: 'street road pavement', rail: 'rail railway track platform', 'canyon-edge': 'canyon cliff rock edge hill', backdrop: 'skyline city roof' };
// engine and kit effects, by what they draw (kit/fx/*.js exports, engine/look.js passes)
const FX = { makeSmoke: 'smoke', makeExplosion: 'explosion', makeCrack: 'crack', makeShatter: 'shatter glass', makeSparks: 'spark',
  makeSteam: 'steam', makeSplash: 'splash water', makeShock: 'shock dust', makeFlock: 'bird flock', makeRays: 'ray', makeShimmer: 'heat shimmer' };

function src(rel) { return fs.readFileSync(path.join(KIT, rel), 'utf8'); }
const exportsOf = (rel, re) => [...src(rel).matchAll(re)].map(m => m[1]);

// a station-5 row counts only with its PASS verdict file for the same asset (a hand-added row is not the pantry)
export function passed(a) {
  const f = typeof a.accepted === 'string' && path.resolve(ROOT, a.accepted);
  if (!f || !fs.existsSync(f)) return false;
  const V = readJson(f); return V.state === 'PASS' && V.asset === a.file;
}
// the pantry only grows: every row of before is in after, unchanged -> faults
export function pantryGrows(before, after) {
  const now = new Map((after.items || []).map(i => [i.id, JSON.stringify(i)]));
  return (before.items || []).filter(i => now.get(i.id) !== JSON.stringify(i)).map(i => `${i.id} ${now.has(i.id) ? 'changed' : 'removed'}`);
}
export async function loadPantry({ added = ADDED } = {}) {
  // the catalog builds code props with a canvas; a canvas that draws nothing is enough to list them
  const ctx = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(k) ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  const { catalog } = await import('../kit/props/catalog.js');
  const compat = readJson(path.join(KIT, 'kit/compat.json')).rows;
  const rows = [];
  for (const p of catalog()) {
    const [place, s] = p.name.split('/');
    const nm = p.source === 'glb' ? readJson(path.join(KIT, 'assets/props/manifest.json')).props[s]?.name || s : s;
    rows.push({ id: p.name, cat: 'prop', name: p.name, words: [...new Set([...words(s), ...words(nm)])], era: ERA_ANY.has(p.name) ? 'any' : 'modern',
      accepted: 'test/unit/stick-props-catalog.test.mjs', place, size: p.size, from: 'kit/props/catalog.js' });
  }
  for (const f of fs.readdirSync(path.join(KIT, 'kit/sets'))) {
    const s = f.replace(/\.js$/, ''); if (!(s in SET_ERA)) continue;
    rows.push({ id: `set/${s}`, cat: 'set', name: s, words: words(`${s} ${SET_WORDS[s]}`), era: SET_ERA[s], accepted: null, from: `kit/sets/${f}` });
  }
  // wardrobe: garments, items, hats; accepted when the fits table holds a standing row for it
  const passOf = n => compat.some(r => (r.verdict === 'pass' || r.verdict === 'accepted') && r.pair.split('|').some(x => x.split(/[:+]/).includes(n)));
  const gsrc = src('kit/cast/garments.js');
  const block = name => { const i = gsrc.indexOf(`export const ${name} = {`); return gsrc.slice(i, gsrc.indexOf('\n};', i)); };
  const garments = [...block('GARMENTS').matchAll(/^ {2}([a-z]+):/gm), ...block('ITEMS').matchAll(/^ {2}([a-z]+)[:(]/gm)].map(m => m[1]);
  for (const g of new Set(garments)) rows.push({ id: `wardrobe/${g}`, cat: 'wardrobe', name: g, words: words(g), era: 'modern', accepted: passOf(g) ? 'kit/compat.json' : null, from: 'kit/cast/garments.js' });
  const { HAT_KINDS } = await import('../kit/cast/hats.js');
  for (const [k, v] of Object.entries(HAT_KINDS)) rows.push({ id: `wardrobe/hat-${k}`, cat: 'wardrobe', name: `${k} ${v.word}`, words: words(`${k} ${v.word}`), era: 'modern', accepted: passOf(k) ? 'kit/compat.json' : null, from: 'kit/cast/hats.js' });
  // hand props: usable only through a fits row that passes for the hand (kit/film.js must())
  for (const h of exportsOf('kit/cast/handprops.js', /^ {2}([a-zA-Z]+)\(\) \{/gm)) {
    const hand = compat.filter(r => r.kind === 'hand' && r.pair.split('|')[1] === h);
    const ok = hand.filter(r => r.verdict === 'pass' || r.verdict === 'accepted');
    rows.push({ id: `handprop/${h}`, cat: 'handprop', name: h, words: words(h.replace(/([A-Z])/g, ' $1')), era: 'any', accepted: ok.length ? 'kit/compat.json' : null,
      blocked: hand.filter(r => r.verdict === 'blocked').map(r => `${r.pair} ${r.verdict} (${r.number} ${r.unit.split(',')[0]})`), from: 'kit/cast/handprops.js' });
  }
  const fxsrc = fs.readdirSync(path.join(KIT, 'kit/fx')).map(f => src(`kit/fx/${f}`)).join('\n');
  for (const [fn, w] of Object.entries(FX)) if (fxsrc.includes(`export function ${fn}(`))
    rows.push({ id: `fx/${fn}`, cat: 'fx', name: w, words: words(w), era: 'any', accepted: null, from: 'kit/fx' });
  // the look layer the engine draws for every film
  const look = src('engine/look.js'), cast = src('engine/cast.js');
  if (look.includes('ShaftPass')) rows.push({ id: 'look/shafts', cat: 'look', name: 'haze light shafts', words: words('atmosphere haze air shaft beam volumetric'), era: 'any', accepted: null, from: 'engine/look.js ShaftPass' });
  if (cast.includes('export function contactTex')) rows.push({ id: 'look/contact', cat: 'look', name: 'contact shadow blob', words: words('contact shadow'), era: 'any', accepted: null, from: 'engine/cast.js contactTex' });
  if (look.includes('castShadow = true')) rows.push({ id: 'light/sun', cat: 'light', name: 'key light with shadow', words: words('key fill sun moon moonlight daylight backlight rim top front light'), era: 'any', accepted: 'engine/look.js', from: 'engine/look.js sun' });
  // station 5: every asset accept.mjs passed
  if (fs.existsSync(added)) for (const a of readJson(added).items) if (passed(a)) rows.push({ ...a, words: a.words || words(a.name), from: path.relative(KIT, added) });
  return rows;
}
