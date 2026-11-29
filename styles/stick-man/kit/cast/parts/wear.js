// The wardrobe's layers as outfit parts, one generator over kit/cast/garments.js (every GARMENTS and ITEMS entry, each in a
// slot of its own name) and the wardrobe's caps and hats (slot hat), put on after costume.js's by the wardrobe dresser.
// Each string arg is a param (garments.js LAYER_ARGS): a layer's own words, and any colour where it takes one.
import { GARMENTS, ITEMS, LAYER_ARGS } from '../garments.js';
import { CAPS, HATS, takes, wardrobe } from '../wardrobe.js';
import { PALETTE_ORDER, UNIFORM } from '../palette.js';
import { fromItem } from '../legacy.js';

export const WARDROBE = { name: 'wardrobe', takes, put: wardrobe };
const COLOURS = [...PALETTE_ORDER, ...Object.keys(UNIFORM)];
// arg i of a layer: its first a style (or a colour when it has no words of its own), its second a colour (or a cut); a first
// arg of its own words only is required, as the wardrobe draws no jacket or badge it is not told the style of
const arg = ({ values, colours }, i) => ({
  name: values.length ? (i ? 'cut' : 'style') : 'colour', label: values.length ? (i ? 'Dáng' : 'Kiểu') : 'Màu',
  values, ...(colours && { also: COLOURS }), default: colours || i ? null : values[0], ...(!colours && !i && { required: true }),
});
const layer = k => { const [head, ...args] = LAYER_ARGS[k], { label, hangs } = typeof head === 'string' ? { label: head } : head; return fromItem({ name: k, slot: k, label, hangs, wear: WARDROBE.name, args: args.map(arg) }); };

export const WEAR_PARTS = [
  ...[...Object.keys(GARMENTS), ...Object.keys(ITEMS)].map(layer),
  fromItem({ name: 'cap', slot: 'hat', label: 'Mũ đồng phục', wear: WARDROBE.name, strict: true, args: [{ name: 'style', label: 'Kiểu', values: CAPS, default: CAPS[0] }] }),
  fromItem({ name: 'workHat', key: 'hat', slot: 'hat', label: 'Mũ nghề', wear: WARDROBE.name, strict: true, args: [{ name: 'style', label: 'Kiểu', values: HATS, default: HATS[0] }] }),
];
