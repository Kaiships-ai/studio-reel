// The hair parts (slot hair). toonHair and curls keep their shape in the part cache: a style's mass and locks (curls' mass
// for a tilt) are built once and dressed in each figure's colour; a toon hair is painted again in place when only the colour
// moves (a slider). The older closures (hairCap, bun) are built whole each time.
import { definePart } from '#engine/figure/part.js';
import { curls, curlsDress, curlsShape, hairCap } from '#engine/cast.js';
import { HAIR_STYLES, hairDress, hairRecolour, hairShape, toonHair } from '../hair.js';
import { bun } from '../extras.js';
import { fromFactory } from '../legacy.js';

export const HAIR_SWATCHES = [[0.08, 0.06, 0.05], [0.62, 0.44, 0.26]];
const colour = { kind: 'colour', form: 'rgb', label: 'Màu', swatches: HAIR_SWATCHES };
const tilt = { kind: 'number', label: 'Nghiêng', min: 0, max: 30 };

export const TOON_HAIR = definePart({
  name: 'toonHair', slot: 'hair', label: 'Tóc',
  params: {
    style: { kind: 'enum', label: 'Kiểu', values: [...HAIR_STYLES], default: 'side', cost: 'dress', shape: true, tile: true },
    col: { ...colour, default: null, cost: 'live' },
  },
  shape: p => hairShape(p.style),
  dress: (sh, p) => hairDress(sh, p.col),
  update: (d, p) => hairRecolour(d, p.col),
  tag: p => ({ hairStyle: p.style }),
  legacy: p => toonHair(p.style, p.col ?? undefined),
});

const CURLS = curls().params;
export const HAIR_PARTS = [
  TOON_HAIR,
  definePart({
    name: 'curls', slot: 'hair', label: 'Tóc xoăn',
    params: { col: { ...colour, default: CURLS.col, cost: 'dress' }, tilt: { ...tilt, default: CURLS.tilt, cost: 'dress', shape: true } },
    shape: p => curlsShape(p.tilt),
    dress: (sh, p) => curlsDress(sh, p.col),
    legacy: p => curls(p.col, p.tilt),
  }),
  fromFactory({ name: 'hairCap', slot: 'hair', label: 'Tóc ngắn', factory: hairCap, params: { col: colour, tilt } }),
  fromFactory({ name: 'bun', slot: 'hair', label: 'Búi tóc', factory: bun, params: { col: colour, tilt } }),
];
