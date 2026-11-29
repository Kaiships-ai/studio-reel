// The kit's own cast specs by name: the engine's three, the extras and the railroad cast. The catalog's cast Looks
// (kit/cast/catalog.js) are made from them; kit/film.js refuses a person() with one of these names. Kept apart from the
// catalog so film.js need not load the outfit parts (the hoodie fetches its .glb on import).
import { KAI, TELLER, GUARD } from '#engine/cast.js';
import { BRAM, JUNE, MABEL, OFFICER, OTIS, WARREN, WREN } from './extras.js';
import { RAIL_SPECS } from './rail.js';

export const CAST_SPECS = { KAI, TELLER, GUARD, BRAM, JUNE, MABEL, OFFICER, OTIS, WARREN, WREN, ...RAIL_SPECS };
