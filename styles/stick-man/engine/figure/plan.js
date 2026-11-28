// The work that turns one Look into another, from the cost of what changed (pure: two parsed Looks and the catalog in,
// a plan out). A body field changes the whole figure, so does a part's param of cost figure; a slot whose part changed
// costs what putting either part on or off costs (an outfit layer: the figure), one whose param of cost dress changed is
// dressed again; the same layers put on in another order cost the figure. The strongest cost wins: a figure
// step is the only step. Two equal Looks give no steps.
//   { cost: 'none' | 'dress' | 'figure' | 'stage', steps: [{ slot, cost, keys }] }    keys: the params (or 'part') that moved
const RANK = { none: 0, dress: 1, figure: 2, stage: 3 };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), max = (c, d) => (RANK[d] > RANK[c] ? d : c);

export function plan(prev, next, cat) {
  if (!same(prev.body, next.body) || prev.name !== next.name) return { cost: 'figure', steps: [{ slot: 'body', cost: 'figure', keys: [...(prev.name !== next.name ? ['name'] : []), ...diffKeys(prev.body, next.body)] }] };
  const steps = [];
  for (const slot of cat.slots) {
    const a = prev.parts[slot], b = next.parts[slot];
    if (same(a, b)) continue;
    if (!a || !b || a.part !== b.part) { steps.push({ slot, cost: [a, b].filter(Boolean).map(r => cat.parts[r.part].cost ?? 'dress').reduce(max, 'dress'), keys: ['part'] }); continue; }
    const keys = Object.keys(b.params).filter(k => !same(a.params[k], b.params[k])), defs = cat.parts[b.part].params;
    steps.push({ slot, cost: keys.map(k => defs[k].cost).reduce(max, 'dress'), keys });
  }
  const kept = (a = [], b = []) => a.filter(s => b.includes(s));
  if (!same(kept(prev.layers, next.layers), kept(next.layers, prev.layers))) steps.push({ slot: 'layers', cost: 'figure', keys: ['layers'] });
  const cost = steps.map(s => s.cost).reduce(max, 'none');
  return { cost, steps: RANK[cost] >= RANK.figure ? steps.filter(s => s.cost === cost) : steps };
}

const diffKeys = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !same(a[k], b[k])).sort();
