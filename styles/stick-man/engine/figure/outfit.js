// A figure's outfit: the layers its Look wears in the catalog's outfit slots, put on by the catalog's dressers in their
// order (kit/cast/catalog.js: costume.js's role layers, then the wardrobe, then the hoodie), each dresser once with its
// layers in the Look's layers order. A costume list ('shirt:office:sky', presets expanded) reads into the same parts.
//   outfitOf(look, cat)          [{ P, item }] the Look wears, in its layers order
//   readOutfit(list, cat)        [{ P, item }] for a costume list, in its own order (an unknown layer or value throws)
//   dressOutfit(S, worn, cat, o) puts them on a figure (o: { group } for a hat's flying twin)
//   putOn(S, list, cat, o)       a costume list straight onto a figure, as a cast's costume always went on
import { LookError, checkParam } from './look.js';

export const outfitOf = (look, cat) => (look.layers ?? []).flatMap(slot => {
  const ref = look.parts[slot], P = cat.parts[ref.part];
  return P?.wear ? [{ P, item: P.item({ ...Object.fromEntries(Object.entries(P.params).map(([k, d]) => [k, d.default])), ...ref.params }) }] : [];
});

// the LookError a layer's read params give, or null when each is one its param takes
function fault(P, item) {
  try { for (const [k, v] of Object.entries(P.read(item))) checkParam(P.params[k], v, `body.costume "${item}" ${k}`); return null; }
  catch (e) { if (e instanceof LookError) return e; throw e; }
}

export function readOutfit(list, cat) {
  const layers = Object.values(cat.parts).filter(P => P.wear);
  return (cat.expand ? cat.expand([].concat(list)) : [].concat(list)).map(it => {
    const item = String(it), fits = layers.filter(q => q.read(item)), errors = fits.map(P => fault(P, item)), at = errors.indexOf(null);
    if (at >= 0) return { P: fits[at], item };
    if (errors.length) throw errors[0];
    throw new LookError('body.costume', `costume "${item}": no such layer (${layers.map(q => q.name).join(', ')})`, layers.map(q => q.name));
  });
}

export function dressOutfit(S, worn, cat, o) {
  for (const d of cat.dressers) {
    const items = worn.filter(w => w.P.wear === d.name).map(w => w.item);
    if (items.length) d.put(S, items, o);
  }
}

export const putOn = (S, list, cat, o) => dressOutfit(S, readOutfit(list, cat), cat, o);
