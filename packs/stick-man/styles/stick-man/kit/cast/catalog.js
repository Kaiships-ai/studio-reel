// The stick-man pack's catalog: only the parts the pack ships (the hair and hats of engine/cast.js and kit/cast/extras.js,
// costume.js's belt, holster and hats), and its cast. reel.html hands it to the engine (engine/play.js boot), which builds
// every cast figure from it (engine/figure.js). Your own characters (kit/cast/characters.js) are specs.
//   putOn(S, ['belt', 'hat:cowboy'], { group })   a costume list straight onto a makeStick figure
import { defineCatalog } from '#engine/figure/part.js';
import { putOn as wear } from '#engine/figure/outfit.js';
import { TELLER, GUARD, curls, hairCap, bandana, flatCap, guardCap, visor } from '#engine/cast.js';
import { BRAM, JUNE, MABEL, OFFICER, OTIS, WARREN, WREN, bun, beanie, sunHat } from './extras.js';
import { fromFactory, lookOf, specOf } from './legacy.js';
import { COSTUME, COSTUME_PARTS } from './parts/costume.js';

const rgb = (label = 'Màu') => ({ kind: 'colour', form: 'rgb', label, swatches: [[0.10, 0.15, 0.32], [0.70, 0.12, 0.10]] });
const tilt = { kind: 'number', label: 'Nghiêng', min: 0, max: 30 };
const hair = (name, label, factory) => fromFactory({ name, slot: 'hair', label, factory, params: { col: rgb(), tilt } });
const hat = (name, label, factory, params) => fromFactory({ name, slot: 'head', label, factory, params: { ...params, tilt } });
const PARTS = [
  hair('curls', 'Tóc xoăn', curls), hair('hairCap', 'Tóc ngắn', hairCap), hair('bun', 'Búi tóc', bun),
  hat('bandana', 'Khăn quấn', bandana, { col: rgb() }), hat('beanie', 'Mũ len', beanie, { col: rgb(), pom: rgb('Quả bông') }),
  hat('flatCap', 'Mũ nồi', flatCap, { col: rgb(), band: rgb('Dải mũ') }), hat('guardCap', 'Mũ bảo vệ', guardCap, { col: rgb() }),
  hat('sunHat', 'Mũ rộng vành', sunHat, { col: rgb(), ribbon: rgb('Ruy băng') }), hat('visor', 'Mũ lưỡi trai hở', visor, { col: rgb() }),
  ...COSTUME_PARTS,
];
const BASE = { slots: [...new Set(PARTS.map(P => P.slot))], parts: PARTS, dressers: [COSTUME] };
const parts = defineCatalog(BASE);
const SPEC_CAST = { TELLER, GUARD, BRAM, JUNE, MABEL, OFFICER, OTIS, WARREN, WREN };

export const CATALOG = defineCatalog({ ...BASE, lookOf: spec => lookOf(spec, parts), specOf: look => specOf(look, parts), cast: Object.fromEntries(Object.entries(SPEC_CAST).map(([k, spec]) => [k, lookOf(spec, parts)])) });
export const putOn = (S, list, o = {}) => wear(S, list, CATALOG, o);
