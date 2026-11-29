// Between today's makeStick specs (objects with hair closures) and Looks (plain JSON, engine/figure/look.js).
//   lookOf(spec, cat)   a spec's Look: its hair closures by their tags ({ part, params }, cast.js Object.assign), each layer
//                       of its costume in its outfit slot (layers: the list's order), the rest of the spec as body. What no
//                       part describes (an untagged closure, a param no part takes, hair in an order the slots cannot keep)
//                       makes the Look opaque: readable, never built; so does a costume no outfit part reads (a film still draws it,
//                       engine/figure/outfit.js dressWords) or two layers in one slot.
//   specOf(look, cat)   the spec makeStick builds that Look from, through the same factories
//   fromFactory(...)    a part from one of today's hair or hat factories: its defaults are the factory's own
//   fromItem(...)       an outfit layer from a costume string ('key:arg:arg'): each arg a param of cost figure, an arg of
//                       the layer's own words (values) a shape param
import { definePart } from '#engine/figure/part.js';
import { LEGACY_CLOSURE, LookError, outfitParts, parseLook } from '#engine/figure/look.js';
import { outfitOf } from '#engine/figure/outfit.js';

export function fromFactory({ name, slot, label, factory, params }) {
  const defaults = factory().params, args = Object.keys(defaults);
  return definePart({
    name, slot, label,
    params: Object.fromEntries(args.map(k => [k, { cost: 'dress', ...params[k], default: defaults[k] }])),
    build: p => factory(...args.map(k => p[k]))(),
    legacy: p => factory(...args.map(k => p[k])),
  });
}

// args: [{ name, label, values, also, form, default, required }] in the string's order; an arg with a form is a colour of that
// form, any other an enum (also: the colour names it takes besides its values, and any rrggbb); a required arg left out of the
// string is refused (a bare 'badge' names no badge). strict: the part owns only the strings whose first arg is one of its
// values (two parts share the key 'hat', and a bare 'cap' is no layer). alias(item): the string a shorthand stands for, read
// in its place (costume.js draws a bare 'hat' as 'hat:cowboy'); hangs: cloth below the waist (kit/cast/clothsafe.js)
export function fromItem({ name, slot, label, wear, key = name, args = [], strict = false, alias = it => it, hangs }) {
  const params = Object.fromEntries(args.map(a => [a.name, a.form
    ? { kind: 'colour', form: a.form, label: a.label, default: null, cost: 'figure' }
    : { kind: 'enum', label: a.label, values: a.values, ...(a.values.length && { shape: true }), ...(a.also && { also: a.also, hex: true, swatches: a.also.slice(0, 2) }), default: a.default ?? null, cost: 'figure' }]));
  return definePart({
    name, slot, label, wear, params, cost: 'figure', ...(hangs && { hangs }),
    read: item => {
      const [k, ...given] = alias(String(item)).split(':');
      if (k !== key || given.length > args.length || (strict && !args[0].values.includes(given[0]))) return null;
      return Object.fromEntries(args.map((a, i) => [a.name, given[i] || undefined]).filter(([, v], i) => v !== undefined || args[i].required));
    },
    item: p => [key, ...args.map(a => p[a.name] ?? '')].join(':').replace(/:+$/, ''),
  });
}

const opaque = (cat, spec, body, why) => ({ v: 1, ...(typeof spec.name === 'string' && { name: spec.name }), body, parts: { [cat.slots[0]]: { part: LEGACY_CLOSURE, params: { why } } }, opaque: true });
const isJson = v => v === null || ['boolean', 'string'].includes(typeof v) || Number.isFinite(v) || (Array.isArray(v) ? v.every(isJson) : Object.getPrototypeOf(v ?? 0) === Object.prototype && Object.values(v).every(x => x === undefined || isJson(x)));

export function lookOf(spec, cat) {
  const { name, hair: given, costume, ...rest } = spec, hair = given ?? [], body = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined && isJson(v))), parts = {};
  const layers = [], raw = { v: 1, ...(name !== undefined && { name }), body, parts, layers };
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
  if (costume?.length) {
    try { const worn = outfitParts(costume, cat); Object.assign(parts, worn.parts); layers.push(...worn.layers); } catch (e) { if (e instanceof LookError) return parseLook(opaque(cat, spec, body, e.message), cat); throw e; }
  }
  try { return parseLook(raw, cat); } catch (e) { if (e instanceof LookError) return parseLook(opaque(cat, spec, body, e.message), cat); throw e; }
}

export function specOf(look, cat) {
  if (look.opaque) throw new LookError('opaque', 'this Look came from closures no part describes: it can be read, not built');
  const worn = cat.slots.filter(s => look.parts[s]).map(s => [cat.parts[look.parts[s].part], look.parts[s].params]);
  const hair = worn.filter(([P]) => !P.wear).map(([P, p]) => P.legacy(p)), costume = outfitOf(look, cat).map(w => w.item);
  return { ...(look.name !== undefined && { name: look.name }), ...look.body, hair, ...(costume.length && { costume }) };
}
