// Station 4 lookup: one need -> the pantry rows that MAY be it, best first, as CANDIDATES. It never says HAVE.
// Kai 02/12 (option B): the lookup only suggests; a candidate becomes HAVE only when the film's own shot check passes
// (stations/shotcheck.mjs: the candidate beside kit figures in dailies, judged by stations/judge.mjs on colour, size and
// era, which block, after the code checks of its identity card). #262 (a name read from the row's id) and #264 (the name
// on a checked identity card) each failed their third review on a right name for a wrong thing; here both only propose.
// A candidate is a row whose whole name is the need's, word for word (plurals folded, 'a/an/the/of/and' left out):
//   - by 'card': one of the names on the row's identity card (stations/identity.json), or a filmName of the film asking;
//   - by 'id' (#262): an object's code name ('kitchen-home/tv' -> "tv"), a garment's own name, a kit vocabulary row's
//     listed NAMES; what the row really is stays unknown, so the shot check also asks the object question for it.
// Rows of every era and film are proposed: era, film and size are the check's to decide, never the lookup's. The order:
// a card name before an id name, then a row whose card fits the film's era and film before one that does not.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

export const IDENTITY = path.join(path.dirname(fileURLToPath(import.meta.url)), 'identity.json');
export const CATS = { prop: ['prop', 'set'], set: ['set'], wardrobe: ['wardrobe'], handprop: ['handprop'], fx: ['fx', 'look'], look: ['look'], light: ['light'] };
export const ERAS = ['modern', 'period'];
const DROP = new Set(['a', 'an', 'the', 'of', 'and']);
const OBJECT = new Set(['prop', 'handprop']);
// the names a kit vocabulary row answers to by id (#262); #262 review 3 struck 'atmosphere' and 'haze' (a mood word, not
// the sun shafts) and 'ray' (fx/makeRays is an explainer's bouncing beams), so they are not here
export const NAMES = {
  'set/street': ['street', 'road', 'city street', 'pavement', 'empty street', 'quiet street', 'silent street', 'dark street', 'empty road', 'quiet road'],
  'set/rail': ['railway', 'railway track', 'railway platform', 'train platform'],
  'set/canyon-edge': ['canyon', 'canyon edge', 'cliff edge'],
  'set/backdrop': ['skyline', 'city skyline'],
  'look/shafts': ['light shaft'],
  'look/contact': ['contact shadow'],
  'fx/makeSmoke': ['smoke', 'smoke column', 'smoke plume'],
  'fx/makeExplosion': ['explosion'],
  'fx/makeCrack': ['crack'],
  'fx/makeShatter': ['shattering glass', 'glass shatter'],
  'fx/makeSparks': ['spark'],
  'fx/makeSteam': ['steam'],
  'fx/makeSplash': ['splash', 'water splash'],
  'fx/makeShock': ['shockwave', 'shock wave'],
  'fx/makeFlock': ['flock', 'bird flock', 'flock bird'],
  'fx/makeShimmer': ['heat shimmer'],
};

// plural only: no synonym table (lib.mjs folds haystack into hay, mug into cup)
const one = w => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 4 && /(ch|sh|x|ss)es$/.test(w) ? w.slice(0, -2)
  : w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w;
// a name as its words: camelCase and dashes split, lower case, plurals folded
export const tokens = s => String(s).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(' ').filter(w => w && !DROP.has(w)).map(one);
export const key = s => tokens(s).join(' ');

let CARDS = null;
export const loadCards = (f = IDENTITY) => JSON.parse(fs.readFileSync(f, 'utf8')).cards;
const cardsOf = c => c || (CARDS ??= loadCards());
// a station-5 row's own card: the film in its id (accepted/<film>/<sheet>/<asset>[/v<n>]), its spec sheet's name and era
const acceptedCard = p => { const m = /^accepted\/([^/]+)\/[^/]+\/[^/]+(\/v\d+)?$/.exec(p.id);
  return m && ERAS.includes(p.era) ? { is: p.name, era: [p.era], names: [p.name], size: null, hands: null, film: m[1] } : null; };
export const cardOf = (p, cards) => p.id.startsWith('accepted/') ? acceptedCard(p) : cardsOf(cards)[p.id] || null;
export const fitsEra = (card, era) => !!card && ERAS.includes(era) && card.era.includes(era);
export const fitsFilm = (card, film) => !!card && (!card.film || card.film === film);

// the need's whole name and the cats it may be
export function needName(need) {
  const name = need.cat === 'light' ? tokens(need.practical || need.name).filter(w => w !== 'light').join(' ') : key(need.name);
  return { name, cats: CATS[need.cat] || [] };
}
export const cardNames = (card, film) => [...(card?.names || []), ...(film && card?.filmNames?.[film] || [])].map(key);
// #262's names: what the row's id calls it
export function idNames(p) {
  if (OBJECT.has(p.cat)) return [key(p.id.startsWith('accepted/') ? p.name : p.id.split('/').pop())];
  if (p.cat === 'wardrobe') return [key(p.name)];
  return (NAMES[p.id] || []).map(key);
}
// a need the film describes (a detail: "tv: a cracked tube television") may be another thing than its name says
export const described = need => need.from !== 'standard' && (need.detail || []).some(d => String(d).trim());

// one need -> { state: 'CANDIDATE' | 'NEW', candidates: [{ id, row, card, by: 'card' | 'id', fits }] }, best first
export function lookup(need, pantry, era, { film = null, cards = null } = {}) {
  const { name, cats } = needName(need), out = [];
  if (name) for (const row of pantry) {
    if (!cats.includes(row.cat)) continue;
    const card = cardOf(row, cards), by = cardNames(card, film).includes(name) ? 'card' : idNames(row).includes(name) ? 'id' : null;
    if (by) out.push({ id: row.id, row, card, by, fits: fitsEra(card, era) && fitsFilm(card, film) });
  }
  const rank = c => (c.by === 'card' ? 0 : 2) + (c.fits ? 0 : 1);
  out.sort((a, b) => rank(a) - rank(b));   // stable: pantry order inside a rank
  return { state: out.length ? 'CANDIDATE' : 'NEW', candidates: out };
}
