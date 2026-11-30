// A film's COLLIDE as the kit sees it: add-only. A kit (glbKit, propKit) takes the film's array and may push boxes to it,
// never drop one: shortening it, overwriting or deleting a box throws a TypeError naming the boxes it would have lost
// (#200: glbKit's `collide.length = 0` emptied the film's COLLIDE, and every prop placed before it stopped being solid).
//   addOnly(list, what = 'COLLIDE')   the same array behind a guard; pushes, reads and own properties (unchecked, waivers) pass
const GUARDED = new WeakMap();
const lost = (t, from) => t.slice(from).map(b => b?.name ?? '?').join(', ');

export function addOnly(list, what = 'COLLIDE') {
  if (GUARDED.has(list)) return GUARDED.get(list);
  const fail = (how, gone) => { throw new TypeError(`${what} is add-only: ${how} would drop ${gone || 'a box'}. A kit only pushes to the film's ${what} (#200)`); };
  const p = new Proxy(list, {
    set(t, k, v) {
      if (k === 'length' && v < t.length) fail(`length = ${v}`, lost(t, v));
      const i = typeof k === 'string' && /^\d+$/.test(k) ? Number(k) : -1;
      if (i >= 0 && i < t.length && t[i] !== v) fail(`${what}[${i}] = …`, t[i]?.name);
      t[k] = v; return true;
    },
    deleteProperty(t, k) { if (typeof k === 'string' && /^\d+$/.test(k) && Number(k) < t.length) fail(`delete ${what}[${k}]`, t[k]?.name); return delete t[k]; },
  });
  GUARDED.set(list, p); GUARDED.set(p, p);
  return p;
}
