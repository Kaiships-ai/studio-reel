// The stick-man catalog: every part a figure can wear and every cast Look, as one value handed to createFigure
// (engine/figure.js). Built here, explicitly; no part module registers itself on import.
import { defineCatalog } from '#engine/figure/part.js';
import { KAI, TELLER, GUARD } from '#engine/cast.js';
import { BRAM, JUNE, MABEL, OFFICER, OTIS, WARREN, WREN } from './extras.js';
import { RAIL_SPECS } from './rail.js';
import { HAIR_PARTS } from './parts/hair.js';
import { HEAD_PARTS } from './parts/head.js';
import { lookOf } from './legacy.js';

export const SLOTS = ['hair', 'head', 'eyes'];
const PARTS = [...HAIR_PARTS, ...HEAD_PARTS];
const SPEC_CAST = { KAI, TELLER, GUARD, BRAM, JUNE, MABEL, OFFICER, OTIS, WARREN, WREN, ...RAIL_SPECS };
const parts = defineCatalog({ slots: SLOTS, parts: PARTS });

export const CATALOG = defineCatalog({ slots: SLOTS, parts: PARTS, cast: Object.fromEntries(Object.entries(SPEC_CAST).map(([k, spec]) => [k, lookOf(spec, parts)])) });
