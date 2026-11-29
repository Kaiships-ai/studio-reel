// The kit's own cast specs by name, as data: importing this registers nothing. OWN_SPECS are the engine's three and the
// extras, the names kit/film.js refuses for a person(); the railroad cast's (kit/cast/railspecs.js) are a film's own once it
// loads kit/cast/rail.js, which puts them into engine/play.js SPECS. The catalog's cast Looks (kit/cast/catalog.js) are made
// from CAST_SPECS. Kept apart from the catalog so film.js need not load the outfit parts (the hoodie fetches its .glb on import).
//   castSpec(SPECS, name)   a cast entry's spec as engine/play.js castFigure finds it: the film's and the engine's (SPECS,
//                           passed in so the catalog never loads the engine), else the kit's
import { KAI, TELLER, GUARD } from '#engine/cast.js';
import { BRAM, JUNE, MABEL, OFFICER, OTIS, WARREN, WREN } from './extras.js';
import { RAIL_SPECS } from './railspecs.js';

export const OWN_SPECS = { KAI, TELLER, GUARD, BRAM, JUNE, MABEL, OFFICER, OTIS, WARREN, WREN };
export const CAST_SPECS = { ...OWN_SPECS, ...RAIL_SPECS };
export const castSpec = (SPECS, name) => SPECS[name] ?? CAST_SPECS[name];
