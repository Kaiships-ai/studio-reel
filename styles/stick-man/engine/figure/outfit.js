// A figure's outfit: the layers its Look wears in the catalog's outfit slots, put on by the catalog's dressers in their
// order (kit/cast/catalog.js: costume.js's role layers, then the wardrobe, then the hoodie). A dresser is
// { name, takes(item), put(S, items, { group }) }: takes says which costume strings it draws, put draws them in the list's
// order.
//   outfitOf(look, cat)          [{ P, item }] the Look wears, in its layers order
//   dressWords(S, list, cat, o)  a costume list onto a figure, each string as it is given to the dresser that takes it (a
//                                film's cast, engine/play.js HOOKS.costume, and a Look's items alike). A preset expands first
//                                (a preset no job names throws); a string no dresser takes throws, unless its name is one a
//                                film registered (cat.known: kit/cast/wardrobe.js KNOWN), which the film's wrapper draws

export const outfitOf = (look, cat) => (look.layers ?? []).flatMap(slot => {
  const ref = look.parts[slot], P = cat.parts[ref.part];
  return P?.wear ? [{ P, item: P.item({ ...Object.fromEntries(Object.entries(P.params).map(([k, d]) => [k, d.default])), ...ref.params }) }] : [];
});

// a costume list's strings by the dresser that takes each, in the catalog's dresser order (what dressWords puts on, and what
// fits.mjs checks a film's cast against): a preset no job names, or a string no dresser takes and no film registered, throws
export function sortWords(list, cat) {
  const items = (cat.expand ? cat.expand([].concat(list)) : [].concat(list)).map(String), by = cat.dressers.map(() => []);
  for (const it of items) {
    const i = cat.dressers.findIndex(d => d.takes(it));
    if (i >= 0) by[i].push(it);
    else if (!cat.known?.(it.split(':')[0])) throw new Error(`costume "${it}": no such layer (${Object.values(cat.parts ?? {}).filter(P => P.wear).map(P => P.name).join(', ')})`);
  }
  return by;
}

// each dresser is also handed `over`: the surfaces of the layers the dressers after it put on (a dresser's surface(items),
// (th, y) -> [x, z] of that layer's surface at the torso's angle th and height y, body metres), which a piece worn over everything (a scarf) lies on
export function dressWords(S, list, cat, o) {
  const by = sortWords(list, cat);
  by.forEach((items, i) => { if (items.length) cat.dressers[i].put(S, items, { ...o, over: cat.dressers.flatMap((d, j) => (j > i && by[j].length && d.surface ? [d.surface(by[j])] : [])) }); });
}
