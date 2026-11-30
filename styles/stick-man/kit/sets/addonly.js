// A film's COLLIDE as the kit sees it: add-only. A kit (glbKit, propKit) takes the film's array and may push boxes to it,
// never drop one: shortening it, overwriting, deleting or moving a box throws a TypeError naming the boxes it would have
// lost, before anything changes (#200: glbKit's `collide.length = 0` emptied the film's COLLIDE, and every prop placed
// before it stopped being solid).
//   addOnly(list, what = 'COLLIDE')   the same array behind a guard; push, reads and own properties (unchecked, waivers) pass
const GUARDED = new WeakMap();
const index = k => (typeof k === 'string' && /^\d+$/.test(k) ? Number(k) : -1);
const names = (t, from = 0) => t.slice(from).map(b => b?.name ?? '?').join(', ');
// array methods that would move or drop a box already in it: refused whole, so a half-done shift never leaves the array changed
const MOVES = new Set(['pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin']);

export function addOnly(list, what = 'COLLIDE') {
  if (GUARDED.has(list)) return GUARDED.get(list);
  const fail = (how, gone) => { throw new TypeError(`${what} is add-only: ${how} would drop ${gone || 'a box'}. A kit only pushes to the film's ${what} (#200)`); };
  // the one rule for set and defineProperty: length never shrinks, a box already there is never replaced
  const check = (t, k, v, how) => {
    if (k === 'length' && v < t.length) fail(`${how}length = ${v}`, names(t, v));
    const i = index(k);
    if (i >= 0 && i < t.length && t[i] !== v) fail(`${how}${what}[${i}] = …`, t[i]?.name);
  };
  const p = new Proxy(list, {
    get(t, k, r) {
      if (MOVES.has(k) && t.length) {
        const append = k === 'splice' ? (start, del = 0) => del === 0 && start >= t.length : null;
        return (...a) => (append?.(...a) ? Array.prototype.splice.apply(p, a) : fail(`${what}.${String(k)}()`, names(t)));
      }
      return Reflect.get(t, k, r);
    },
    set(t, k, v) { check(t, k, v, ''); t[k] = v; return true; },
    defineProperty(t, k, d) { if ('value' in d) check(t, k, d.value, 'defineProperty '); else if (k === 'length' || index(k) >= 0 && index(k) < t.length) fail(`defineProperty ${String(k)} with a getter`, names(t)); return Reflect.defineProperty(t, k, d); },
    deleteProperty(t, k) { const i = index(k); if (i >= 0 && i < t.length) fail(`delete ${what}[${i}]`, t[i]?.name); return Reflect.deleteProperty(t, k); },
  });
  GUARDED.set(list, p); GUARDED.set(p, p);
  return p;
}
