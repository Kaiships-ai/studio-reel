// The work that turns one Look into another, from the cost of what changed (pure: two parsed Looks and the catalog in,
// a plan out). A body field changes the whole figure, so does a part's param of cost figure; a slot whose part, or a
// param of cost dress, changed is dressed again; a live param is updated in place. The strongest cost wins: a figure
// step is the only step. Two equal Looks give no steps.
//   { cost: 'none' | 'live' | 'dress' | 'figure' | 'stage', steps: [{ slot, cost, keys }] }    keys: the params (or 'part') that moved
const RANK = { none: 0, live: 1, dress: 2, figure: 3, stage: 4 };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function plan(prev, next, cat) {
  if (!same(prev.body, next.body) || prev.name !== next.name) return { cost: 'figure', steps: [{ slot: 'body', cost: 'figure', keys: [...(prev.name !== next.name ? ['name'] : []), ...diffKeys(prev.body, next.body)] }] };
  const steps = [];
  for (const slot of cat.slots) {
    const a = prev.parts[slot], b = next.parts[slot];
    if (same(a, b)) continue;
    if (!a || !b || a.part !== b.part) { steps.push({ slot, cost: 'dress', keys: ['part'] }); continue; }
    const keys = Object.keys(b.params).filter(k => !same(a.params[k], b.params[k])), defs = cat.parts[b.part].params;
    steps.push({ slot, cost: keys.reduce((c, k) => (RANK[defs[k].cost] > RANK[c] ? defs[k].cost : c), 'live'), keys });
  }
  const cost = steps.reduce((c, s) => (RANK[s.cost] > RANK[c] ? s.cost : c), 'none');
  return { cost, steps: RANK[cost] >= RANK.figure ? steps.filter(s => s.cost === cost) : steps };
}

const diffKeys = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !same(a[k], b[k])).sort();
