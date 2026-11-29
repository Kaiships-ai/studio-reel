// A Look and its catalog as rows a page can draw (the look bench, a dashboard): each slot, the part worn there, each param
// with its value, its range or values, its swatches and its cost, the tiles (an enum param marked tile: one tile a value), and
// the problems the catalog's check reports (none for a read-only Look).
import { LookError } from './look.js';

export function inspect(look, cat) {
  const slots = cat.slots.map(slot => {
    const ref = look.parts[slot], P = ref && cat.parts[ref.part];
    return { slot, part: ref?.part ?? null, label: P?.label ?? null, choices: Object.values(cat.parts).filter(q => q.slot === slot).map(q => ({ part: q.name, label: q.label })),
      params: P ? Object.entries(P.params).map(([name, d]) => ({ name, label: d.label, kind: d.kind, cost: d.cost, value: ref.params[name], default: d.default,
        ...(d.values && { values: d.values }), ...(d.also && { also: d.also }), ...(d.hex && { hex: true }), ...(d.kind === 'number' && { min: d.min, max: d.max }), ...(d.form && { form: d.form }), ...(d.swatches && { swatches: d.swatches }) })) : [] };
  });
  const tiles = slots.flatMap(s => s.params.filter(q => cat.parts[s.part].params[q.name].tile).flatMap(q => q.values.map(value => ({ slot: s.slot, part: s.part, param: q.name, value, on: value === q.value }))));
  return { readOnly: !!look.opaque, slots, tiles, problems: look.opaque ? [] : problems(look, cat) };
}
// what check reports, and the pair or field it refuses (a page draws a refused Look too)
function problems(look, cat) {
  try { return cat.check?.(look) ?? []; } catch (e) { if (e instanceof LookError) return [e.message]; throw e; }
}
