// costume.js's role layers as outfit parts (slots belt, holster, holsterL and hat), put on first by the costume dresser: a
// belt, a holster on each hip, a hat that can fly off (lose_hat). Their colours are rrggbb, as costume.js reads them.
import { defineCatalog, definePart } from '#engine/figure/part.js';
import { fromItem } from '../legacy.js';
import { costume, takes } from '../costume.js';
import * as EXTRAS from '../extras.js';

export const COSTUME = { name: 'costume', takes, put: costume };
const colour = { name: 'colour', label: 'Màu', form: 'rrggbb' };

// 'holster[:L][:rrggbb]': a holster on each hip, each its own slot (a figure can wear both). The side comes first only when it
// is the left. 'holster:R' is the right side in black: costume.js reads that R as its colour, which parses to 000000
const hip = (name, slot, label, left) => definePart({
  name, slot, label, wear: COSTUME.name, cost: 'figure',
  params: { colour: { kind: 'colour', form: 'rrggbb', label: 'Màu', default: null, cost: 'figure' } },
  read: item => {
    const [k, a, b] = String(item).split(':');
    if (k !== 'holster' || (a === 'L') !== left) return null;
    const c = left ? b : a === 'R' ? '000000' : a;
    return c ? { colour: c } : {};
  },
  item: p => ['holster', ...(left ? ['L'] : []), ...(p.colour ? [p.colour] : [])].join(':'),
});

export const COSTUME_PARTS = [
  fromItem({ name: 'belt', slot: 'belt', label: 'Thắt lưng', wear: COSTUME.name, args: [colour] }),
  hip('holster', 'holster', 'Bao súng (phải)', false),
  hip('holsterL', 'holsterL', 'Bao súng (trái)', true),
  // a bare 'hat' is costume.js's cowboy hat, and 'hat:<rrggbb>' its bowler in the bowler's own colour (the kind is read first)
  fromItem({ name: 'hat', slot: 'hat', label: 'Mũ', wear: COSTUME.name, strict: true, alias: it => (it === 'hat' ? 'hat:cowboy' : /^hat:[0-9a-f]{6}$/i.test(it) ? 'hat:bowler' : it), args: [{ name: 'style', label: 'Kiểu', values: ['cowboy', 'flat', 'bowler', 'top'], default: 'cowboy' }, colour] }),
];

// the extras' specs a film names by spec ('JUNE', 'OFFICER'): every kit/cast/extras.js export with a name and a shirt, as
// engine/play.js registered them before the catalog
export const EXTRA_SPECS = Object.fromEntries(Object.entries(EXTRAS).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v) && v.name && v.shirt));
// costume.js's layers and the extras: the catalog the stick-man pack's reel.html hands boot() (kit.manifest [stick_edit]), as
// no wardrobe or hoodie ships there
export const COSTUME_CATALOG = defineCatalog({ slots: COSTUME_PARTS.map(P => P.slot), parts: COSTUME_PARTS, dressers: [COSTUME], specs: EXTRA_SPECS });
