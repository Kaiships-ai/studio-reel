// The work that turns one Look into another, from the cost of what changed (pure: two parsed Looks and the catalog in,
// a plan out). The name changes the whole figure, so does a body field the figure cannot change in place (bodyCost) and a
// part's param of cost figure; a slot whose part changed costs what putting either part on or off costs (an outfit layer:
// the figure), one whose param of cost dress changed is dressed again, one whose params of cost live alone changed is
// updated in place, and so are the body fields of cost live; the same layers put on in another order cost the figure. The
// strongest cost wins: a figure step is the only step, and a dress step stages every slot's hair again, so it takes the
// place of the slots' live steps (the body's stay). Two equal Looks give no steps.
//   { cost: 'none' | 'live' | 'dress' | 'figure' | 'stage', steps: [{ slot, cost, keys }] }    keys: the params (or 'part') that moved
import { deepFreeze } from './look.js';

const RANK = { none: 0, live: 1, dress: 2, figure: 3, stage: 4 };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), max = (c, d) => (RANK[d] > RANK[c] ? d : c);

// the body fields a figure changes in place (cast.js S.setBody; every pose reads them): its skin and its mass always, its
// sizes only while it wears no outfit layer, as a layer is cut and draped to the size it was put on at
const BODY_LIVE = { skin: 'always', kg: 'always', scale: 'bare', headScale: 'bare', legScale: 'bare' };
export const bodyCost = (k, look) => (BODY_LIVE[k] === 'always' || (BODY_LIVE[k] === 'bare' && !look.layers?.length) ? 'live' : 'figure');
// the body fields a page offers as controls (inspect.js), each described as a part's param is (figure/part.js): girth reaches
// the heavy body's 1.9, scale the child's 0.62; skin runs between two skin tones, null is the figure's own. Their cost is
// bodyCost on the Look they are changed on
export const BODY_PARAMS = deepFreeze({
  scale: { kind: 'number', label: 'Cao', min: 0.6, max: 1.4, default: 1 },
  girth: { kind: 'number', label: 'Rộng vai', min: 0.5, max: 2, default: 1 },
  headScale: { kind: 'number', label: 'Cỡ đầu', min: 0.7, max: 1.5, default: 1 },
  skin: { kind: 'colour', form: 'rgb', label: 'Màu da', default: null, swatches: [[0.8963, 0.7157, 0.552], [0.2542, 0.1022, 0.0437]] },
});

export function plan(prev, next, cat) {
  const moved = diffKeys(prev.body, next.body), steps = [];
  if (prev.name !== next.name || moved.some(k => bodyCost(k, prev) !== 'live' || bodyCost(k, next) !== 'live')) return { cost: 'figure', steps: [{ slot: 'body', cost: 'figure', keys: [...(prev.name !== next.name ? ['name'] : []), ...moved] }] };
  if (moved.length) steps.push({ slot: 'body', cost: 'live', keys: moved });
  for (const slot of cat.slots) {
    const a = prev.parts[slot], b = next.parts[slot];
    if (same(a, b)) continue;
    if (!a || !b || a.part !== b.part) { steps.push({ slot, cost: [a, b].filter(Boolean).map(r => cat.parts[r.part].cost ?? 'dress').reduce(max, 'dress'), keys: ['part'] }); continue; }
    const keys = Object.keys(b.params).filter(k => !same(a.params[k], b.params[k])), defs = cat.parts[b.part].params;
    steps.push({ slot, cost: keys.map(k => defs[k].cost).reduce(max, 'live'), keys });
  }
  const kept = (a = [], b = []) => a.filter(s => b.includes(s));
  if (!same(kept(prev.layers, next.layers), kept(next.layers, prev.layers))) steps.push({ slot: 'layers', cost: 'figure', keys: ['layers'] });
  const cost = steps.map(s => s.cost).reduce(max, 'none');
  return { cost, steps: RANK[cost] >= RANK.figure ? steps.filter(s => s.cost === cost) : cost === 'dress' ? steps.filter(s => s.cost !== 'live' || s.slot === 'body') : steps };
}

const diffKeys = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !same(a[k], b[k])).sort();
