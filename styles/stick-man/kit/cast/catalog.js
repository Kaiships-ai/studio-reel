// The stick-man catalog: every part a figure can wear and every cast Look, as one value handed to createFigure
// (engine/figure.js). Built here, explicitly; no part module registers itself on import. The outfit slots come after the
// hair and hats, and their dressers put them on in today's order: costume.js's layers, the wardrobe, the hoodie.
//   putOn(S, ['job:doctor'], { group })   a costume list straight onto a live figure (fig.S), as a film's cast is dressed
// MEASURE is the same catalog without check, for the sheets and measures that build blocked pairs on purpose
// check(look) is what person() checks (kit/film.js), for a Look: every pair it names (its face age on its body, each layer it wears) the fits table
// (kit/compat.json) holds usable, or a LookError. What it returns are the problems fits.mjs would report: a figure with no
// hair, no cap or hat and no bald: true, and a body wearing the adult face because it names no face age (the kit's own
// body samples, motion-lib/bodies.js, do: person() refuses that, a Look is read and built)
import { defineCatalog } from '#engine/figure/part.js';
import { createFigure } from '#engine/figure.js';
import { CAST_SPECS } from './castspecs.js';
import { HAIR_PARTS } from './parts/hair.js';
import { HEAD_PARTS } from './parts/head.js';
import { COSTUME, COSTUME_PARTS } from './parts/costume.js';
import { WARDROBE, WEAR_PARTS } from './parts/wear.js';
import { OUTER_PARTS } from './parts/outer.js';
import { hoodie, jerseyAt } from './hoodie.js';
import { dressWords, outfitOf } from '#engine/figure/outfit.js';
import { lookOf, specOf } from './legacy.js';
import { LookError } from '#engine/figure/look.js';
import { measured, pair, refused, shapeOf } from './compat.js';
import { expand } from './jobs.js';

const isDown = it => String(it).split(':')[2] === 'down';
const HOODIE = { name: 'hoodie', takes: it => String(it).startsWith('hoodie'), put: (S, items) => { for (const it of items) hoodie(S, { down: isDown(it) }); },
  surface: items => (th, y) => jerseyAt(th, y, isDown(items[0])) };
const PARTS = [...HAIR_PARTS, ...HEAD_PARTS, ...COSTUME_PARTS, ...WEAR_PARTS, ...OUTER_PARTS];
export const SLOTS = [...new Set(PARTS.map(P => P.slot))];
const BASE = { slots: SLOTS, parts: PARTS, dressers: [COSTUME, WARDROBE, HOODIE], expand };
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

const WHOLE = { ...BASE, lookOf: spec => lookOf(spec, parts), specOf: look => specOf(look, parts), specs: CAST_SPECS, cast: Object.fromEntries(Object.entries(CAST_SPECS).map(([k, spec]) => [k, lookOf(spec, parts)])) };
export const CATALOG = defineCatalog({ ...WHOLE, check });
// the catalog without its check: for the tools that build what the fits table refuses, to draw or measure it (the sheets,
// the measure harnesses: tools/gates/motionlib.mjs rigStick)
export const MEASURE = defineCatalog(WHOLE);
// a spec's figure (fig.S) as a film's cast is built, through MEASURE: what the measure harnesses and the fingerprint build.
// Hair no part describes (a draft style, a measure's patch) makes the Look opaque: the figure is built bare headed and that
// hair baked on, as makeStick would have built it. o goes to createFigure ({ cache }: a timing that must miss the cache)
export function measureFigure(spec, o) {
  const look = MEASURE.lookOf(spec), hair = [].concat(spec.hair ?? []);
  if (!look.opaque) return createFigure(look, MEASURE, o).S;
  const bare = hair.length ? MEASURE.lookOf({ ...spec, hair: [] }) : look;
  if (bare.opaque) throw new LookError('opaque', `measureFigure: ${Object.values(bare.parts)[0].params.why}`);
  const S = createFigure(bare, MEASURE, o).S;
  S.bakeHair(hair);
  return S;
}
export const putOn = (S, list, o = {}) => dressWords(S, list, CATALOG, o);
