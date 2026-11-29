// A figure's outfit: the layers its Look wears in the catalog's outfit slots, put on by the catalog's dressers in their
// order (kit/cast/catalog.js: costume.js's role layers, then the wardrobe, then the hoodie), each dresser once with its
// layers in the Look's layers order. A costume list ('shirt:office:sky', presets expanded) reads into the same parts.
//   outfitOf(look, cat)          [{ P, item }] the Look wears, in its layers order
//   dressOutfit(S, worn, cat, o) puts them on a figure (o: { group } for a hat's flying twin)
//   putOn(S, list, cat, o)       a costume list straight onto a figure (look.js readOutfit: an unknown layer or value throws)
//   wearWords(S, list, cat, o)   the kit's dresser on a film's cast (engine/play.js HOOKS.costume): the same, but a string no
//                                part of cat reads is the film's own layer, left to the film's wrapper
import { readOutfit } from './look.js';

export const outfitOf = (look, cat) => (look.layers ?? []).flatMap(slot => {
  const ref = look.parts[slot], P = cat.parts[ref.part];
  return P?.wear ? [{ P, item: P.item({ ...Object.fromEntries(Object.entries(P.params).map(([k, d]) => [k, d.default])), ...ref.params }) }] : [];
});

export function dressOutfit(S, worn, cat, o) {
  for (const d of cat.dressers) {
    const items = worn.filter(w => w.P.wear === d.name).map(w => w.item);
    if (items.length) d.put(S, items, o);
  }
}

export const putOn = (S, list, cat, o) => dressOutfit(S, readOutfit(list, cat), cat, o);

export function wearWords(S, list, cat, o) {
  const layers = Object.values(cat.parts).filter(P => P.wear);
  // a preset no job names ('job:x') is no kit layer either
  const items = [].concat(list).flatMap(w => { if (!cat.expand) return [w]; try { return cat.expand([w]); } catch { return []; } }).map(String);
  dressOutfit(S, items.flatMap(item => { const P = layers.find(q => q.read(item)); return P ? [{ P, item }] : []; }), cat, o);
}
