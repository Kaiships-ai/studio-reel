// The stick-man catalog: every part a figure can wear and every cast Look, as one value handed to createFigure
// (engine/figure.js). Built here, explicitly; no part module registers itself on import. The outfit slots come after the
// hair and hats, and their dressers put them on in today's order: costume.js's layers, the wardrobe, the hoodie.
//   putOn(S, ['job:doctor'], { group })   a costume list straight onto a makeStick figure, as a film's cast is dressed
// check(look) is what person() checks (kit/film.js), for a Look: every pair it names (its face age on its body, each layer it wears) the fits table
// (kit/compat.json) holds usable, or a LookError. What it returns are the problems fits.mjs would report: a figure with no
// hair, no cap or hat and no bald: true, and a body wearing the adult face because it names no face age (the kit's own
// body samples, motion-lib/bodies.js, do: person() refuses that, a Look is read and built)
import { defineCatalog } from '#engine/figure/part.js';
import { CAST_SPECS } from './castspecs.js';
import { HAIR_PARTS } from './parts/hair.js';
import { HEAD_PARTS } from './parts/head.js';
import { COSTUME, COSTUME_PARTS } from './parts/costume.js';
import { WARDROBE, WEAR_PARTS } from './parts/wear.js';
import { HOODIE, OUTER_PARTS } from './parts/outer.js';
import { dressWords, outfitOf } from '#engine/figure/outfit.js';
import { KNOWN } from './wardrobe.js';
import { lookOf, specOf } from './legacy.js';
import { LookError } from '#engine/figure/look.js';
import { measured, pair, refused, shapeOf } from './compat.js';
import { expand } from './jobs.js';

const PARTS = [...HAIR_PARTS, ...HEAD_PARTS, ...COSTUME_PARTS, ...WEAR_PARTS, ...OUTER_PARTS];
export const SLOTS = [...new Set(PARTS.map(P => P.slot))];
// known: a name a film registered in KNOWN for its own layer, never one an outfit part of the kit's is drawn by ('hat:cowbo'
// is still no layer)
const OWN = new Set(PARTS.filter(P => P.wear).map(P => P.item(Object.fromEntries(Object.keys(P.params).map(k => [k, null]))).split(':')[0]));
const BASE = { slots: SLOTS, parts: PARTS, dressers: [COSTUME, WARDROBE, HOODIE], expand, known: k => KNOWN.has(k) && !OWN.has(k) };
const parts = defineCatalog(BASE);

export function check(look) {
  const b = look.body, kind = b.motionBody ?? 'adult', ws = b.waivers ?? [], costume = outfitOf(look, parts).map(w => w.item);
  if (!Array.isArray(ws) || !ws.every(w => w?.pair && w.why && w.by)) throw new LookError('body.waivers', 'waivers is a list of { pair, why, by }');
  let worn, hat; try { worn = measured(costume).map(shapeOf); hat = costume.map(shapeOf).some(g => /^(cap|hat):/.test(g)); } catch (e) { throw new LookError('body.costume', e.message); }
  const bad = refused([...(b.faceAge ? [pair('face', b.faceAge, kind)] : []), ...worn.map(g => pair('outfit', g, kind))], ws);
  if (bad.length) throw new LookError('body', bad.join('; '));
  return [...(b.faceAge ? [] : refused([pair('face', 'adult', kind)], ws)),
    ...(look.parts.hair || look.parts.head || b.bald || hat ? [] : ['noHair: no hair, no cap or hat and no bald: true'])];
}

export const CATALOG = defineCatalog({ ...BASE, check, lookOf: spec => lookOf(spec, parts), specOf: look => specOf(look, parts), specs: CAST_SPECS, cast: Object.fromEntries(Object.entries(CAST_SPECS).map(([k, spec]) => [k, lookOf(spec, parts)])) });
export const putOn = (S, list, o = {}) => dressWords(S, list, CATALOG, o);
