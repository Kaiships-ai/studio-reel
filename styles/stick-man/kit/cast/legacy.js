// Between today's makeStick specs (objects with hair closures) and Looks (plain JSON, engine/figure/look.js).
//   lookOf(spec, cat)   a spec's Look: its hair closures by their tags ({ part, params }, cast.js Object.assign), the rest
//                       of the spec as body. What no part describes (an untagged closure, a param no part takes, hair in
//                       an order the slots cannot keep) makes the Look opaque: readable, never built.
//   specOf(look, cat)   the spec makeStick builds that Look from, through the same factories
//   fromFactory(...)    a part from one of today's hair or hat factories: its defaults are the factory's own
import { definePart } from '#engine/figure/part.js';
import { LEGACY_CLOSURE, LookError, parseLook } from '#engine/figure/look.js';

export function fromFactory({ name, slot, label, factory, params }) {
  const defaults = factory().params, args = Object.keys(defaults);
  return definePart({
    name, slot, label,
    params: Object.fromEntries(args.map(k => [k, { cost: 'dress', ...params[k], default: defaults[k] }])),
    build: p => factory(...args.map(k => p[k]))(),
    legacy: p => factory(...args.map(k => p[k])),
  });
}

const opaque = (cat, spec, body, why) => ({ v: 1, ...(typeof spec.name === 'string' && { name: spec.name }), body, parts: { [cat.slots[0]]: { part: LEGACY_CLOSURE, params: { why } } }, opaque: true });
const isJson = v => v === null || ['boolean', 'string'].includes(typeof v) || Number.isFinite(v) || (Array.isArray(v) ? v.every(isJson) : Object.getPrototypeOf(v ?? 0) === Object.prototype && Object.values(v).every(x => x === undefined || isJson(x)));

export function lookOf(spec, cat) {
  const { name, hair: given, ...rest } = spec, hair = given ?? [], body = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined && isJson(v))), parts = {};
  const raw = { v: 1, ...(name !== undefined && { name }), body, parts };
  const bad = Object.keys(rest).filter(k => rest[k] !== undefined && !(k in body));
  if (bad.length) return parseLook(opaque(cat, spec, body, `not JSON: ${bad.join(', ')}`), cat);
  let at = -1;
  for (const [i, fn] of [].concat(hair).entries()) {
    const P = cat.parts[fn?.part], slot = cat.slots.indexOf(P?.slot);
    if (!P) return parseLook(opaque(cat, spec, body, `hair[${i}]: ${fn?.part ? `no part ${fn.part}` : 'an untagged closure'}`), cat);
    if (slot <= at) return parseLook(opaque(cat, spec, body, `hair[${i}]: ${P.name} after the ${cat.slots[at]} slot`), cat);
    if (fn.params?.patch) return parseLook(opaque(cat, spec, body, `hair[${i}]: ${P.name} with a measure's patch`), cat);
    parts[P.slot] = { part: P.name, params: Object.fromEntries(Object.entries(fn.params || {}).filter(([, v]) => v !== undefined)) };
    at = slot;
  }
  try { return parseLook(raw, cat); } catch (e) { if (e instanceof LookError) return parseLook(opaque(cat, spec, body, e.message), cat); throw e; }
}

export function specOf(look, cat) {
  if (look.opaque) throw new LookError('opaque', 'this Look came from closures no part describes: it can be read, not built');
  const hair = cat.slots.filter(s => look.parts[s]).map(s => cat.parts[look.parts[s].part].legacy(look.parts[s].params));
  return { ...(look.name !== undefined && { name: look.name }), ...look.body, hair };
}
