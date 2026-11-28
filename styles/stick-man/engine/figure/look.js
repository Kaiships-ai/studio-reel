// A Look: one stick-man figure as plain JSON, what createFigure (engine/figure.js) builds and fig.apply changes.
//   { v: 1, name: 'June', body: { shirt: [0.74, 0.94, 0.82], glasses: true, clothes: [...] },
//     parts: { hair: { part: 'bun', params: { col: [0.16, 0.09, 0.05], tilt: 16 } } } }
// body holds the makeStick spec fields no part owns yet. parts maps a catalog slot to the part worn there and its params
// (the hair, the hats, and each outfit layer in its own slot). layers: the outfit slots worn, in the order they go on (a
// costume list's order: a pocket's pens before or after its badge); a slot it leaves out goes on last, in slot order, and a
// slot it names that wears nothing is dropped, so a patch that adds or removes a layer need not restate it. A Look that
// came from closures no part describes is opaque: it can be read, not built.
// parseLook is the one boundary: everything past it trusts the Look it returns (deep frozen, params complete and ordered).

/** @typedef {null | boolean | number | string | Json[] | { [k: string]: Json }} Json */
/** @typedef {{ part: string, params: Record<string, Json> }} PartRef */
/** @typedef {{ v: 1, name?: string, body: Record<string, Json>, parts: Record<string, PartRef>, layers?: string[], opaque?: true }} Look */

export const LEGACY_CLOSURE = 'legacy:closure';
const TOP = ['v', 'name', 'body', 'parts', 'layers', 'opaque'];

export class LookError extends Error {
  constructor(field, message, allowed) { super(`${field}: ${message}`); this.name = 'LookError'; this.field = field; if (allowed) this.allowed = allowed; }
}

const isPlain = x => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype;
const list = a => a.map(v => JSON.stringify(v)).join(', ');

export function deepFreeze(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); for (const v of Object.values(x)) deepFreeze(v); }
  return x;
}

function json(x, field) {
  if (x === null || typeof x === 'boolean' || typeof x === 'string') return x;
  if (typeof x === 'number') { if (!Number.isFinite(x)) throw new LookError(field, `${x} is not a finite number`); return x; }
  if (Array.isArray(x)) return x.map((v, i) => json(v, `${field}[${i}]`));
  if (isPlain(x)) return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => [k, json(v, `${field}.${k}`)]));
  throw new LookError(field, `${typeof x === 'function' ? 'a function' : String(x)} is not JSON`);
}

const HEX = /^#[0-9a-f]{6}$/i, HEX6 = /^[0-9a-f]{6}$/i;
const isRgb = v => Array.isArray(v) && v.length === 3 && v.every(c => typeof c === 'number' && c >= 0 && c <= 1);
// a colour param's one form, the form its factory takes: [r, g, b] (rgb), '#rrggbb' (hex) or 'rrggbb' (costume.js's)
export const COLOUR = { rgb: [isRgb, '[r, g, b] from 0 to 1'], hex: [v => typeof v === 'string' && HEX.test(v), "'#rrggbb'"], rrggbb: [v => typeof v === 'string' && HEX6.test(v), "'rrggbb'"] };
// an enum takes its values, then what it also names (an outfit layer's colour names), then any 'rrggbb' when it says hex
const inEnum = (def, v) => def.values.includes(v) || def.also?.includes(v) || (def.hex && typeof v === 'string' && HEX6.test(v)) || (v === null && def.default === null);
export function checkParam(def, v, field) {
  if (def.kind === 'enum') {
    if (!inEnum(def, v)) { const ok = [...def.values, ...(def.also || [])]; throw new LookError(field, `${JSON.stringify(v)} is not one of ${list(ok)}${def.hex ? ", or 'rrggbb'" : ''}`, ok); }
    return v;
  }
  if (def.kind === 'number') {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < def.min || v > def.max) throw new LookError(field, `${JSON.stringify(v)} is not a number from ${def.min} to ${def.max}`, [def.min, def.max]);
    return v;
  }
  if (def.kind === 'bool') { if (typeof v !== 'boolean') throw new LookError(field, `${JSON.stringify(v)} is not true or false`, [true, false]); return v; }
  const [is, form] = COLOUR[def.form];
  if ((v === null && def.default === null) || is(v)) return Array.isArray(v) ? [...v] : v;
  throw new LookError(field, `${JSON.stringify(v)} is not a colour: ${form}${def.default === null ? ', or null for the part\'s own' : ''}`);
}

function parsePart(slot, ref, cat, opaque) {
  const at = `parts.${slot}`;
  if (!isPlain(ref)) throw new LookError(at, 'a part is { part, params }');
  for (const k of Object.keys(ref)) if (k !== 'part' && k !== 'params') throw new LookError(`${at}.${k}`, 'unknown field', ['part', 'params']);
  if (ref.part === LEGACY_CLOSURE) {
    if (!opaque) throw new LookError(`${at}.part`, `${LEGACY_CLOSURE} only stands in an opaque Look`);
    return { part: LEGACY_CLOSURE, params: json(ref.params ?? {}, `${at}.params`) };
  }
  const names = Object.keys(cat.parts).filter(n => cat.parts[n].slot === slot);
  const P = cat.parts[ref.part];
  if (!P || P.slot !== slot) throw new LookError(`${at}.part`, `${JSON.stringify(ref.part)} is not a ${slot} part: ${list(names)}`, names);
  const given = ref.params ?? {};
  if (!isPlain(given)) throw new LookError(`${at}.params`, 'params is an object');
  for (const k of Object.keys(given)) if (!(k in P.params)) throw new LookError(`${at}.params.${k}`, `${P.name} has no param ${k}: ${list(Object.keys(P.params))}`, Object.keys(P.params));
  const params = {};
  for (const [k, def] of Object.entries(P.params)) params[k] = given[k] === undefined ? json(def.default, `${at}.params.${k}`) : checkParam(def, given[k], `${at}.params.${k}`);
  return { part: P.name, params };
}

// raw JSON (a file, a paste, a merge patch's result) -> a Look this catalog can build, or a LookError naming the field
export function parseLook(raw, cat) {
  if (!isPlain(raw)) throw new LookError('look', 'a Look is a JSON object');
  for (const k of Object.keys(raw)) if (!TOP.includes(k)) throw new LookError(k, 'unknown field', TOP);
  if ((raw.v ?? 1) !== 1) throw new LookError('v', `version ${JSON.stringify(raw.v)} is not 1`, [1]);
  if (raw.name !== undefined && typeof raw.name !== 'string') throw new LookError('name', 'the name is a string');
  if (raw.opaque !== undefined && raw.opaque !== true) throw new LookError('opaque', 'opaque is true or left out', [true]);
  const body = json(raw.body ?? {}, 'body');
  if (!isPlain(body)) throw new LookError('body', 'body is an object');
  if ('hair' in body) throw new LookError('body.hair', `hair is worn in parts: ${list(cat.slots)}`, cat.slots);
  if ('name' in body) throw new LookError('body.name', 'the name is the Look\'s own field');
  if ('costume' in body) throw new LookError('body.costume', `outfits are worn in parts: ${list(cat.slots)}`, cat.slots);
  const given = raw.parts ?? {};
  if (!isPlain(given)) throw new LookError('parts', 'parts is an object');
  for (const k of Object.keys(given)) if (!cat.slots.includes(k)) throw new LookError(`parts.${k}`, `no slot ${k}: ${list(cat.slots)}`, cat.slots);
  const parts = {};
  for (const slot of cat.slots) if (given[slot] != null) parts[slot] = parsePart(slot, given[slot], cat, raw.opaque === true);
  const layers = layersOf(raw.layers, parts, cat);
  return deepFreeze({ v: 1, ...(raw.name !== undefined && { name: raw.name }), body, parts, ...(layers.length && { layers }), ...(raw.opaque && { opaque: true }) });
}

function layersOf(given = [], parts, cat) {
  const outfit = cat.slots.filter(s => cat.parts[parts[s]?.part]?.wear);
  if (!Array.isArray(given)) throw new LookError('layers', 'layers is a list of outfit slots');
  given.forEach((s, i) => {
    if (!cat.slots.includes(s) || !Object.values(cat.parts).some(P => P.slot === s && P.wear)) throw new LookError(`layers[${i}]`, `${JSON.stringify(s)} is not an outfit slot`);
    if (given.indexOf(s) !== i) throw new LookError(`layers[${i}]`, `${JSON.stringify(s)} is listed twice`);
  });
  return [...given.filter(s => outfit.includes(s)), ...outfit.filter(s => !given.includes(s))];
}

// a JSON merge patch (RFC 7396) of a Look: objects merge key by key, null removes, anything else replaces. One rule on top:
// a slot patch naming another part replaces the slot (the old part's params mean nothing to the new one)
export function mergeLook(look, patch) {
  const merged = merge(look, patch);
  for (const [slot, p] of Object.entries(patch?.parts ?? {})) if (p?.part && p.part !== look.parts?.[slot]?.part) merged.parts[slot] = merge({}, p);
  return merged;
}
function merge(target, patch) {
  if (!isPlain(patch)) return patch;
  const out = isPlain(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) { if (v === null) delete out[k]; else out[k] = merge(out[k], v); }
  return out;
}
