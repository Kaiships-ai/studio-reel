// The hoodie as an outfit part (slot outer), put on last by the hoodie dresser: 'hoodie:grey[:down]' (grey is its only
// colour), the hood up or folded down.
import { definePart } from '#engine/figure/part.js';
import { hoodie } from '../hoodie.js';

export const HOODIE = { name: 'hoodie', put: (S, items) => { for (const it of items) hoodie(S, { down: String(it).split(':')[2] === 'down' }); } };

export const OUTER_PARTS = [definePart({
  name: 'hoodie', slot: 'outer', label: 'Áo hoodie', wear: HOODIE.name, cost: 'figure',
  params: {
    colour: { kind: 'enum', label: 'Màu', values: ['grey'], default: 'grey', cost: 'figure' },
    down: { kind: 'bool', label: 'Hạ mũ', default: false, cost: 'figure' },
  },
  read: item => { const [k, a, b] = String(item).split(':'); return k === 'hoodie' ? { ...(a && { colour: a }), down: b === 'down' } : null; },
  item: p => `hoodie:${p.colour}${p.down ? ':down' : ''}`,
})];
