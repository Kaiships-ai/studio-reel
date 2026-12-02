// Station 4 lookup: one need -> the pantry code that IS that thing, or 'new'. A wrong code puts a wrong object on screen
// (a "false HAVE"); a missed one only orders a new item. So a code is returned only on an exact name:
//   - the need's whole core name (lib.mjs core: look words left out) equals the item's own name, no more and no less;
//     an object (prop, hand prop, accepted asset) answers only to its code's name (forms[0]), never to a catalog
//     nickname ('scuba-tanks' is not a 'tank'); a kit vocabulary row (set, wardrobe, light, FX, look) to its name, its
//     word list, or one of its words alone ('road' is the street set, 'atmosphere' the haze pass);
//   - in a cat the need may be (a place named as a thing is its set: a prop need 'street' is set/street; a set need is
//     only a set, never a prop: the 'throne' set is a throne room, not castle/throne);
//   - of the film's era: 'any' or the film's own (a modern film's 'torch' is not a medieval wall torch); no era: only 'any'.
// A generic light (key, sun, backlight) is the engine key light.
// Measured on the 10-topic gold set (test/fixtures/station4/gold.json, labels by an independent AI): false HAVE 0, against
// 9-10 for a model picking from the code list (test/unit/stick-stations-lookup.test.mjs).
import { core, words } from './lib.mjs';

// a prop need may be a set only by the set's own name ('street'), never by one of its words ('rock' is no canyon)
export const CATS = { prop: ['prop', 'set'], set: ['set'], wardrobe: ['wardrobe'], handprop: ['handprop'], fx: ['fx', 'look'], look: ['look'] };
const OBJECT = new Set(['prop', 'handprop']);
// a practical light (torch glow, brazier light, a moon) is light from an object: only a light item of that very name is it,
// never the object itself (its own need in the shot) and never the engine key, so it stays an order line
// words that only say how a thing looks (colour, material, light, distance): an object is the same thing without them.
// Every other word is kept on both sides: a high chair is not a chair, a long table not a table (lib.mjs core() drops them)
const LOOK = new Set(('gold golden bronze brass iron stone wooden wood red blue green grey gray dark black white brown purple pink ' +
  'orange violet yellow lilac navy painted pale warm cool soft bright dim lit wet distant far near gothic').split(' '));
const bare = ws => ws.filter(w => !LOOK.has(w));

export const fitsEra = (p, era) => p.era === 'any' || (!!era && p.era === era);
// the names an item answers to for this need, each a word list: an object its code's own name (adjectives kept, never a
// catalog nickname); a wardrobe or light row its whole name; a set its name, and only a set need its single words; an FX
// or look row its name, its word list or one of its words
export function namesOf(p, need = {}) {
  if (OBJECT.has(p.cat)) return [bare(p.forms?.[0] || words(p.name))];
  if (p.cat === 'wardrobe' || p.cat === 'light') return [core(p.name)];
  if (p.cat === 'set') return [core(p.name), ...(need.cat === 'set' ? [p.words, ...p.words.map(w => [w])] : [])];
  return [core(p.name), p.words, ...p.words.map(w => [w])];
}
const same = (a, b) => a.length === b.length && a.every(w => b.includes(w)) && b.every(w => a.includes(w));

// the need's name and the cats it may be: { nc (core words), nw (words with only look words left out), cats }
export function needName(need) {
  if (need.cat === 'light') { const n = need.practical || need.name, f = ws => ws.filter(w => w !== 'light');
    return { nc: f(core(n)), nw: f(bare(words(n))), cats: ['light'] }; }
  return { nc: core(need.name), nw: bare(words(need.name)), cats: CATS[need.cat] || [] };
}
// every pantry item whose own name is the need, any era -> [row]
export function named(need, pantry) {
  if (need.cat === 'light' && need.generic) return pantry.filter(p => p.cat === 'light');   // a key, sun or backlight is the engine key light
  const { nc, nw, cats } = needName(need); if (!nc.length || !nw.length) return [];
  return pantry.filter(p => cats.includes(p.cat) && namesOf(p, need).some(f => same(f, OBJECT.has(p.cat) ? nw : nc)));
}
// the one code for a need in a film of this era -> { code, row } | { code: 'new', other: [rows of another era] }
export function lookup(need, pantry, era) {
  const all = named(need, pantry), fit = all.filter(p => fitsEra(p, era));
  return fit.length ? { code: fit[0].id, row: fit[0], rows: fit } : { code: 'new', other: all };
}
