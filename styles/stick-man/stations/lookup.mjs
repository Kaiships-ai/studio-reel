// Station 4 lookup: one need -> the pantry code that IS that thing, or 'new'. A wrong code puts a wrong object on screen
// (a "false HAVE"); a missed one only orders a new item. So a code is returned only when the need's whole name is one of
// the names the item answers to, word for word (plurals folded, 'a/an/the/of/and' left out, nothing else: no adjective,
// material, colour, synonym or stop word is dropped, so a high chair is not a chair and a round table not a table):
//   - an object (prop, hand prop, accepted asset) answers only to its code's own name ('kitchen-home/high-chair' to
//     "high chair"; never a catalog nickname: 'scuba-tanks' is not a "tank");
//   - a kit vocabulary row (set, light, FX, look) answers only to the names NAMES lists for it, a wardrobe row only to
//     its own name: never one word of a word list ('rock' is no canyon, 'cap' no police cap, 'beam' no haze);
//   - in a cat the need may be: a prop need reaches a set only by one of the set's listed names ("street"); a set need
//     is only a set; a practical light (torch glow, a moon) only a light row's listed name (none today), never its
//     source object (its own need) nor the engine key; a generic light (key, sun, backlight) is the engine key light;
//   - of the film's era: 'any' or the film's own (a modern film's "torch" is not a medieval wall torch); no era: 'any'.
// Free-text word matching failed three reviews on #253 and two on #262 (each round found the next near word); the names
// below are the whole vocabulary, so a new meaning is a reviewed line here, never a looser rule.
// Measured on the 10-topic gold set (test/fixtures/station4/gold.json, labels by an independent AI): false HAVE 0, against
// 9-10 for a model picking from the code list (test/unit/stick-stations-lookup.test.mjs).

// every name a kit vocabulary row answers to (wardrobe rows answer to their own name)
export const NAMES = {
  'set/street': ['street', 'road', 'city street', 'pavement', 'empty street', 'quiet street', 'silent street', 'dark street', 'empty road', 'quiet road'],
  'set/rail': ['railway', 'railway track', 'railway platform', 'train platform'],
  'set/canyon-edge': ['canyon', 'canyon edge', 'cliff edge'],
  'set/backdrop': ['skyline', 'city skyline'],
  'look/shafts': ['atmosphere', 'haze', 'light shaft'],
  'look/contact': ['contact shadow'],
  'fx/makeSmoke': ['smoke', 'smoke column', 'smoke plume'],
  'fx/makeExplosion': ['explosion'],
  'fx/makeCrack': ['crack'],
  'fx/makeShatter': ['shattering glass', 'glass shatter'],
  'fx/makeSparks': ['spark'],
  'fx/makeSteam': ['steam'],
  'fx/makeSplash': ['splash', 'water splash'],
  'fx/makeShock': ['shockwave', 'shock wave'],
  'fx/makeFlock': ['flock', 'bird flock', 'flock bird'],
  'fx/makeRays': ['ray', 'sun ray', 'light ray'],
  'fx/makeShimmer': ['heat shimmer'],
};
export const CATS = { prop: ['prop', 'set'], set: ['set'], wardrobe: ['wardrobe'], handprop: ['handprop'], fx: ['fx', 'look'], look: ['look'], light: ['light'] };
const OBJECT = new Set(['prop', 'handprop']);
const DROP = new Set(['a', 'an', 'the', 'of', 'and']);

// plural only: no synonym table (lib.mjs folds haystack into hay, mug into cup)
const one = w => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 4 && /(ch|sh|x|ss)es$/.test(w) ? w.slice(0, -2)
  : w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w;
// a name as its words: camelCase and dashes split, lower case, plurals folded
export const tokens = s => String(s).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(' ').filter(w => w && !DROP.has(w)).map(one);
const key = s => tokens(s).join(' ');

export const fitsEra = (p, era) => p.era === 'any' || (!!era && p.era === era);
// the whole names an item answers to
export function namesOf(p) {
  if (OBJECT.has(p.cat)) return [key(p.id.startsWith('accepted/') ? p.name : p.id.split('/').pop())];
  if (p.cat === 'wardrobe') return [key(p.name)];
  return (NAMES[p.id] || []).map(key);
}
// the need's whole name and the cats it may be
export function needName(need) {
  const name = need.cat === 'light' ? tokens(need.practical || need.name).filter(w => w !== 'light').join(' ') : key(need.name);
  return { name, cats: CATS[need.cat] || [] };
}
// every pantry item that answers to the need's whole name, any era -> [row]
export function named(need, pantry) {
  if (need.cat === 'light' && need.generic) return pantry.filter(p => p.cat === 'light');   // a key, sun or backlight is the engine key light
  const { name, cats } = needName(need); if (!name) return [];
  return pantry.filter(p => cats.includes(p.cat) && namesOf(p).includes(name));
}
// the one code for a need in a film of this era -> { code, row, rows } | { code: 'new', other: [rows of another era] }
export function lookup(need, pantry, era) {
  const all = named(need, pantry), fit = all.filter(p => fitsEra(p, era));
  return fit.length ? { code: fit[0].id, row: fit[0], rows: fit } : { code: 'new', other: all };
}
