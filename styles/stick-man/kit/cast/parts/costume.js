// costume.js's role layers as outfit parts (slots belt, holster and hat), put on first by the costume dresser: a belt, a
// holster on a hip, a hat that can fly off (lose_hat). Their colours are rrggbb, as costume.js reads them.
import { definePart } from '#engine/figure/part.js';
import { fromItem } from '../legacy.js';
import { costume } from '../costume.js';

export const COSTUME = { name: 'costume', put: costume };
const colour = { name: 'colour', label: 'Màu', form: 'rrggbb' };

// 'holster[:L][:rrggbb]': the side comes first only when it is the left. 'holster:R' is the right side in black: costume.js
// reads that R as its colour, which parses to 000000
const HOLSTER = definePart({
  name: 'holster', slot: 'holster', label: 'Bao súng', wear: COSTUME.name, cost: 'figure',
  params: {
    side: { kind: 'enum', label: 'Bên', values: ['R', 'L'], default: 'R', cost: 'figure' },
    colour: { kind: 'colour', form: 'rrggbb', label: 'Màu', default: null, cost: 'figure' },
  },
  read: item => {
    const [k, a, b] = String(item).split(':');
    if (k !== 'holster') return null;
    return a === 'L' ? { side: 'L', ...(b && { colour: b }) } : a === 'R' ? { colour: '000000' } : { ...(a && { colour: a }) };
  },
  item: p => ['holster', ...(p.side === 'L' ? ['L'] : []), ...(p.colour ? [p.colour] : [])].join(':'),
});

export const COSTUME_PARTS = [
  fromItem({ name: 'belt', slot: 'belt', label: 'Thắt lưng', wear: COSTUME.name, args: [colour] }),
  HOLSTER,
  fromItem({ name: 'hat', slot: 'hat', label: 'Mũ', wear: COSTUME.name, strict: true, args: [{ name: 'style', label: 'Kiểu', values: ['cowboy', 'flat', 'bowler', 'top'], default: 'cowboy' }, colour] }),
];
