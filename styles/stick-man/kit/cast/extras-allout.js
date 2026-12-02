// Period extras for a kingdom (p1q lane A3, 02/12; rick SH100 "courtiers in green and brown", SH120 "bystanders in brown and
// blue", SH050/SH170 the guards): person() definitions built only from what the fits table already holds (kit/compat.json:
// outfit|dress|adult, outfit|shirt:work|adult, outfit|skirt|adult, outfit|apron|adult, outfit|scarf|adult, all pass) and hair the
// kit draws (toonHair styles the table measured, bun, hairCap); the helmet is a hair-slot prop (kit/fx/allout-props.js). No new
// face, body or garment. A film passes each to kit/film.js person(), which checks every pair again:
//   import { COURTIERS } from '#kit/cast/extras-allout.js'; const C = COURTIERS.map(d => person(d));
// Names carry the film's prefix so two films never ask for the same name (person() refuses a taken one).
import { toonHair } from './hair.js';
import { hairCap } from '#engine/cast.js';
import { bun } from './extras.js';
import { helmet } from '#kit/fx/allout-props.js';

const BLACK = [0.04, 0.035, 0.035], BROWN_H = [0.2, 0.12, 0.07], GREY_H = [0.5, 0.5, 0.52];
// robes: the kit dress in rick's colours (rrggbb, read as costume.js reads it); a sash is a scarf where the table holds it
export const ROBES = { green: '3f6b2c', olive: '6b7a32', moss: '2f4f25', brown: '6e4426', tan: '9a6a3a', blue: '2f5f9f', navy: '24386e', teal: '2a6670' };
// a black cap with a knot (rick's court caps): the kit's hair cap in black, a bun on the crown
const cap = () => [bun(BLACK, 0)];

export const courtiers = (prefix = 'A3') => [
  { name: `${prefix}_COURT0`, outfit: [`dress:${ROBES.green}`], hair: cap() },
  { name: `${prefix}_COURT1`, outfit: [`dress:${ROBES.brown}`], hair: [toonHair('crop', BLACK)] },
  { name: `${prefix}_COURT2`, outfit: [`dress:${ROBES.olive}`, 'scarf:mustard'], hair: cap() },
  { name: `${prefix}_COURT3`, outfit: [`dress:${ROBES.tan}`], hair: [hairCap(GREY_H, 10)] },
  { name: `${prefix}_COURT4`, outfit: [`dress:${ROBES.moss}`], hair: [toonHair('side', BROWN_H)] },
  { name: `${prefix}_COURT5`, outfit: [`dress:${ROBES.brown}`, 'apron:sand:low'], hair: cap() },
];
export const bystanders = (prefix = 'A3') => [
  { name: `${prefix}_BYST0`, outfit: [`dress:${ROBES.brown}`], hair: cap() },
  { name: `${prefix}_BYST1`, outfit: [`dress:${ROBES.blue}`], hair: [toonHair('crop', BLACK)] },
  { name: `${prefix}_BYST2`, outfit: [`dress:${ROBES.tan}`, 'apron:sand'], hair: [toonHair('side', BROWN_H)] },
  { name: `${prefix}_BYST3`, outfit: [`dress:${ROBES.navy}`], hair: cap() },
  { name: `${prefix}_BYST4`, outfit: [`dress:${ROBES.teal}`], hair: [toonHair('curly', BROWN_H)] },
];
// a guard: the work shirt in silver (the scale armour's stand-in), the red skirt, the helmet
export const guard = (prefix = 'A3', o = {}) => ({ name: `${prefix}_GUARD`, outfit: ['shirt:work:silver', 'skirt:red'], hair: [helmet(o)] });
