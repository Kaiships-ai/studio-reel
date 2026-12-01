// rick-remix cast (b1a): the kit's person() with the nearest outfits the fits table holds. Rick's costumes the kit lacks
// (topknot cap with a pin, a robe with a sash, a flat crown with beads, scale armour, a plumed cap) are logged in KIT-GAPS.md.
import { person, toonHair, bun } from '/styles/stick-man/kit/film.js';
import { FIX, crown, helmet } from '/films/rick-remix/fixes.js';
import { A3 } from '/films/rick-remix/a3.js';   // ?try=ALLOUT:1: lane A3's guard helmet, courtiers and bystanders (kit/cast/extras-allout.js)
import { guard, courtiers, bystanders } from '/styles/stick-man/kit/cast/extras-allout.js';
const BLACK = [0.04, 0.035, 0.035];
export const INV = person({ name: 'RR_INVENTOR', outfit: [A3 ? 'dress:0b1a6a' : 'dress:2f5fb8'], hair: [bun(BLACK, 0)] });   // ALLOUT: rick's deep blue robe, so the hero reads on the pale grey jar (INT readability)
export const EMP = person({ name: 'RR_EMPEROR', outfit: ['dress:plum'], hair: [toonHair('crop', BLACK), ...(FIX.HAT ? [crown()] : [])] });   // HAT:1 the flat bead crown (fixes.js)
export const GRD = A3 ? person({ ...guard('RR'), name: 'RR_GUARD' }) : FIX.HAT ? person({ name: 'RR_GUARD', outfit: ['shirt:work:silver', 'skirt:red'], hair: [helmet()] })   // HAT:1 the helmet with a red knob
  : person({ name: 'RR_GUARD', outfit: ['shirt:work:silver', 'skirt:red', 'cap:police'] });
// SH100 (integrator, A3 review): the hall's warm light washed the robes to cream; rick's courtiers read deep green and brown
const RICH = { '3f6b2c': '1f6312', '6b7a32': '4a6410', '2f4f25': '17460f', '6e4426': '58260a', '9a6a3a': '6e3a12' };
export const CRT = A3 ? courtiers('RR_A3').map(d => person({ ...d, outfit: d.outfit.map(x => x.replace(/^dress:(\w+)/, (m, h) => `dress:${RICH[h] || h}`)) })) : [['sweater:forest', 'crop'], ['sweater:mustard', 'side'], ['cardigan:slate', 'curly'], ['sweater:coral', 'elder']].map(([o, h], i) =>
  person({ name: `RR_COURT${i}`, outfit: [o], hair: [toonHair(h, [0.2, 0.12, 0.07])] }));
const DEEP = { '6e4426': '3a1e0c', '2f5f9f': '1f3f78' };   // INT readability: SH120's bystanders in rick's deep brown and blue, off the sand
export const BYS = A3 ? bystanders('RR_A3').map(d => person({ ...d, outfit: d.outfit.map(x => x.replace(/^dress:(\w+)/, (m, h) => `dress:${DEEP[h] || h}`)) })) : null;   // ALLOUT: SH120's bystanders in brown and blue
