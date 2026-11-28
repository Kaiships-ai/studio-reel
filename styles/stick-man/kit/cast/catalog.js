// The stick-man catalog: every part a figure can wear and every cast Look, as one value handed to createFigure
// (engine/figure.js). Built here, explicitly; no part module registers itself on import. check(look) is what person()
// checks (kit/film.js), for a Look: every pair it names (its face age on its body, each layer it wears) the fits table
// (kit/compat.json) holds usable, or a LookError. What it returns are the problems fits.mjs would report: a figure with no
// hair, no cap or hat and no bald: true, and a body wearing the adult face because it names no face age (the kit's own
// body samples, motion-lib/bodies.js, do: person() refuses that, a Look is read and built)
import { defineCatalog } from '#engine/figure/part.js';
import { KAI, TELLER, GUARD } from '#engine/cast.js';
import { BRAM, JUNE, MABEL, OFFICER, OTIS, WARREN, WREN } from './extras.js';
import { RAIL_SPECS } from './rail.js';
import { HAIR_PARTS } from './parts/hair.js';
import { HEAD_PARTS } from './parts/head.js';
import { lookOf } from './legacy.js';
import { LookError } from '#engine/figure/look.js';
import { measured, pair, refused, shapeOf } from './compat.js';
import { expand } from './jobs.js';

export const SLOTS = ['hair', 'head', 'eyes'];
const PARTS = [...HAIR_PARTS, ...HEAD_PARTS];
const SPEC_CAST = { KAI, TELLER, GUARD, BRAM, JUNE, MABEL, OFFICER, OTIS, WARREN, WREN, ...RAIL_SPECS };
const parts = defineCatalog({ slots: SLOTS, parts: PARTS });

export function check(look) {
  const b = look.body, kind = b.motionBody ?? 'adult', ws = b.waivers ?? [];
  if (!Array.isArray(ws) || !ws.every(w => w?.pair && w.why && w.by)) throw new LookError('body.waivers', 'waivers is a list of { pair, why, by }');
  let worn, hat; try { worn = measured(b.costume || []).map(shapeOf); hat = expand([].concat(b.costume || [])).map(shapeOf).some(g => /^(cap|hat):/.test(g)); } catch (e) { throw new LookError('body.costume', e.message); }
  const bad = refused([...(b.faceAge ? [pair('face', b.faceAge, kind)] : []), ...worn.map(g => pair('outfit', g, kind))], ws);
  if (bad.length) throw new LookError('body', bad.join('; '));
  return [...(b.faceAge ? [] : refused([pair('face', 'adult', kind)], ws)),
    ...(look.parts.hair || look.parts.head || b.bald || hat ? [] : ['noHair: no hair, no cap or hat and no bald: true'])];
}

export const CATALOG = defineCatalog({ slots: SLOTS, parts: PARTS, check, cast: Object.fromEntries(Object.entries(SPEC_CAST).map(([k, spec]) => [k, lookOf(spec, parts)])) });
