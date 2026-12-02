// Station 4 lookup: one need -> the pantry code that IS that thing, or 'new'. A wrong code puts a wrong object on screen
// (a "false HAVE"); a missed one only orders a new item. So a code is returned only on an exact name:
//   - the need's whole core name (lib.mjs core: look words left out) equals the item's own name, no more and no less;
//     an object (prop, hand prop, accepted asset) answers only to its code's name (forms[0]), never to a catalog
//     nickname ('scuba-tanks' is not a 'tank'); a kit vocabulary row (set, wardrobe, light, FX, look) to its name, its
//     word list, or one of its words alone ('road' is the street set, 'atmosphere' the haze pass);
//   - in a cat the need may be (a place named as a thing is its set: a prop need 'street' is set/street);
//   - of the film's era: 'any', the film's own, or anything for a modern film; no era: only 'any'.
// A generic light (key, sun, backlight) is the engine key light; a practical light is its source object.
// Measured on the 10-topic gold set (test/fixtures/station4/gold.json, labels by an independent AI): false HAVE 0, against
// 6-7 for a model picking from the code list (test/unit/stick-stations-lookup.test.mjs).
import { core } from './lib.mjs';

export const CATS = { prop: ['prop', 'set'], set: ['set', 'prop'], wardrobe: ['wardrobe'], handprop: ['handprop'], fx: ['fx', 'look'], look: ['look'] };
const OBJECT = new Set(['prop', 'handprop']);
const LIGHT_CATS = { generic: ['light'], practical: ['prop', 'handprop', 'fx'] };

export const fitsEra = (p, era) => era ? p.era === 'any' || p.era === era || era === 'modern' : p.era === 'any';
// the names an item answers to, each a word list
export const namesOf = p => OBJECT.has(p.cat) ? [p.forms?.[0] || core(p.name)] : [core(p.name), p.words, ...p.words.map(w => [w])];
const same = (a, b) => a.length === b.length && a.every(w => b.includes(w)) && b.every(w => a.includes(w));

// the need's core name and the cats it may be: { nc, cats }
export function needName(need) {
  if (need.cat === 'light') return need.generic ? { nc: ['light'], cats: LIGHT_CATS.generic } : { nc: core(need.practical || need.name).filter(w => w !== 'light'), cats: LIGHT_CATS.practical };
  return { nc: core(need.name), cats: CATS[need.cat] || [] };
}
// every pantry item whose own name is the need, any era -> [row]
export function named(need, pantry) {
  const { nc, cats } = needName(need); if (!nc.length) return [];
  return pantry.filter(p => cats.includes(p.cat) && namesOf(p).some(f => same(f, nc)));
}
// the one code for a need in a film of this era -> { code, row } | { code: 'new', other: [rows of another era] }
export function lookup(need, pantry, era) {
  const all = named(need, pantry), fit = all.filter(p => fitsEra(p, era));
  return fit.length ? { code: fit[0].id, row: fit[0], rows: fit } : { code: 'new', other: all };
}
