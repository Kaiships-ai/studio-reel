// The hoodie as an outfit part (slot outer), put on last by the hoodie dresser: 'hoodie:<colour>[:down]', the hood up or
// folded down. Grey is its only colour: another colour is read as grey, as hoodie.js always drew it.
import { definePart } from '#engine/figure/part.js';
import { hoodie, jerseyAt } from '../hoodie.js';

const isDown = it => String(it).split(':')[2] === 'down';
export const HOODIE = { name: 'hoodie', takes: it => String(it).startsWith('hoodie'), put: (S, items) => { for (const it of items) hoodie(S, { down: isDown(it) }); },
  surface: items => (th, y) => jerseyAt(th, y, isDown(items[0])) };

export const OUTER_PARTS = [definePart({
  name: 'hoodie', slot: 'outer', label: 'Áo hoodie', wear: HOODIE.name, cost: 'figure',
  params: {
    colour: { kind: 'enum', label: 'Màu', values: ['grey'], default: 'grey', cost: 'figure' },
    down: { kind: 'bool', label: 'Hạ mũ', default: false, cost: 'figure' },
  },
  read: item => { const [k, , b] = String(item).split(':'); return k === 'hoodie' ? { down: b === 'down' } : null; },
  item: p => `hoodie:${p.colour}${p.down ? ':down' : ''}`,
})];
