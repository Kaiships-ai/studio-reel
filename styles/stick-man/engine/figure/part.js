// A part describes itself: its slot, its params (label, kind, default, cost) and how it is made. A catalog gathers parts
// into one value the engine is handed; nothing registers on import, so the order modules load in changes nothing.
//   definePart({ name, slot, label, params, build(p) })                       a part rebuilt whole on every change
//   definePart({ name, slot, label, params, shape(p), dress(shape, p) })   shape: the costly colour-free geometry, kept in
//     the PartCache by its `shape: true` params; dress: fresh materials on it for one figure (a figure that writes its
//     vertices takes its own copy first, cast.js ownGeometry)
//   definePart({ ..., update(d, p, keys) })   d (what build or dress returned, on the figure) changed in place to params p,
//     only keys moved: what a param of cost live needs
//   definePart({ ..., wear, read(item), item(p), cost: 'figure' })   an outfit layer: put on by the catalog's dresser named
//     wear, from costume strings (read: 'shirt:office:sky' -> its params, or null when the string is not this part's;
//     item: its params -> the string the dresser takes); its `shape: true` params are the words that change its cut (a
//     colour never does): what the fits table keys a garment by (kit/cast/compat.js)
// cost names the work a change of the param needs (figure/plan.js): live (the part's update, on the figure as it is: a
// slider's every frame), dress (the part again), figure
// (the whole figure again), stage (every figure on the stage). A part's own cost is the work of putting it on or taking it off.
import { COLOUR, checkParam, deepFreeze, parseLook } from './look.js';

export const COSTS = ['live', 'dress', 'figure', 'stage'];
const KINDS = ['enum', 'number', 'colour', 'bool'];

function param(part, k, d) {
  const at = `${part}.params.${k}`;
  if (!KINDS.includes(d.kind)) throw new Error(`${at}: kind is one of ${KINDS.join(', ')}`);
  if (!COSTS.includes(d.cost)) throw new Error(`${at}: cost is one of ${COSTS.join(', ')}`);
  if (typeof d.label !== 'string' || !d.label) throw new Error(`${at}: a label`);
  if (d.kind === 'enum' && !(Array.isArray(d.values) && (d.values.length || d.also?.length))) throw new Error(`${at}: an enum lists its values`);
  if (d.kind === 'number' && !(d.min <= d.max)) throw new Error(`${at}: a number has min <= max`);
  if (d.kind === 'colour' && !(d.form in COLOUR)) throw new Error(`${at}: a colour names its form, one of ${Object.keys(COLOUR).join(', ')}`);
  checkParam(d, d.default, `${at}.default`);
  for (const s of d.swatches || []) checkParam(d, s, `${at}.swatches`);
  return d;
}

export function definePart(def) {
  const { name, slot, label, params = {} } = def;
  if (typeof name !== 'string' || !name) throw new Error('definePart: a name');
  if (typeof slot !== 'string' || !slot) throw new Error(`${name}: a slot`);
  if (typeof label !== 'string' || !label) throw new Error(`${name}: a label`);
  const shaped = typeof def.shape === 'function';
  if (def.wear === undefined && (shaped ? typeof def.dress !== 'function' || def.build : typeof def.build !== 'function')) throw new Error(`${name}: either build(p), or shape(p) and dress(shape, p)`);
  if (def.cost !== undefined && !COSTS.slice(1).includes(def.cost)) throw new Error(`${name}: cost is one of ${COSTS.slice(1).join(', ')}`);
  if (def.wear !== undefined && !(typeof def.wear === 'string' && typeof def.read === 'function' && typeof def.item === 'function')) throw new Error(`${name}: an outfit layer names its dresser (wear) and has read(item) and item(p)`);
  if (def.wear !== undefined && def.cost !== 'figure') throw new Error(`${name}: an outfit layer costs figure (nothing worn comes off a figure)`);
  for (const [k, d] of Object.entries(params)) {
    param(name, k, d);
    if (d.shape && !shaped && def.wear === undefined) throw new Error(`${name}.params.${k}: shape params need shape()`);
    if (d.cost === 'live' && typeof def.update !== 'function') throw new Error(`${name}.params.${k}: a live param needs update(d, p, keys)`);
    if (d.cost === 'live' && def.wear !== undefined) throw new Error(`${name}.params.${k}: an outfit layer's param is never live (nothing worn changes on a figure)`);
    if (d.cost === 'live' && d.shape) throw new Error(`${name}.params.${k}: a shape param is never live (its shape comes from the cache)`);
  }
  return deepFreeze({ ...def, params: { ...params } });
}

// the shape params of a part's params: what its PartCache entry is keyed by
export const shapeKey = (P, p) => P.name + JSON.stringify(Object.keys(P.params).filter(k => P.params[k].shape).map(k => p[k]));

// dressers: the outfit's put-on functions in the order they dress a figure ({ name, takes(item), put(S, items, { group }) }:
// figure/outfit.js); expand: what turns a costume list's presets ('job:doctor') into its layers; lookOf(spec), specOf(look): between a makeStick spec and a Look of this catalog
// (kit/cast/legacy.js), both or neither; specs: the makeStick specs a film's cast names by spec (engine/play.js castFigure)
export function defineCatalog({ slots, parts, cast = {}, check, dressers = [], expand, lookOf, specOf, specs = {} }) {
  for (const d of dressers) if (!(typeof d?.name === 'string' && typeof d.takes === 'function' && typeof d.put === 'function')) throw new Error(`defineCatalog: a dresser is { name, takes(item), put(S, items, o) }, not ${d?.name ?? d}`);
  if (!lookOf !== !specOf) throw new Error('defineCatalog: lookOf and specOf come together');
  for (const [k, v] of Object.entries(specs)) if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(`defineCatalog: specs.${k} is a makeStick spec`);
  const byName = {};
  for (const P of [...parts].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    if (byName[P.name]) throw new Error(`defineCatalog: two parts named ${P.name}`);
    if (!slots.includes(P.slot)) throw new Error(`defineCatalog: ${P.name} wears slot ${P.slot}, not one of ${slots.join(', ')}`);
    if (P.wear !== undefined && !dressers.some(d => d.name === P.wear)) throw new Error(`defineCatalog: ${P.name} is put on by ${P.wear}, not one of ${dressers.map(d => d.name).join(', ') || 'no dresser'}`);
    byName[P.name] = P;
  }
  const cat = { slots: Object.freeze([...slots]), parts: Object.freeze(byName), dressers: Object.freeze([...dressers]), ...(expand && { expand }) };
  return Object.freeze({ ...cat, ...(check && { check }), ...(lookOf && { lookOf, specOf }), specs: Object.freeze({ ...specs }), cast: Object.freeze(Object.fromEntries(Object.entries(cast).map(([k, look]) => [k, parseLook(look, cat)]))) });
}
