// Station 4 lookup: one need -> the pantry code that IS that thing, or 'new'. A wrong code puts a wrong object on screen
// (a "false HAVE"); a missed one only orders a new item. #262 matched the need's name to the row's id word for word and
// failed its third review with the right name on the wrong thing (a medieval film's "phone" got a smartphone, any "jar"
// rick's bronze seismograph jar, "light ray" an explainer's bouncing beams). The name alone never says what a row is, so
// a code comes only from the row's IDENTITY CARD (stations/identity.json): what it really is, the eras it fits, the exact
// names it answers to, its size and hands, and the one film it belongs to, if any. One AI drafted every card from the
// kit's own data and code, a second checked each one against the same evidence; a card either rejected is not there.
//   - a row with no card is never a code (the pantry grows faster than cards: a new row is a miss, never a guess);
//   - the need's whole name must be one of the card's names, word for word (plurals folded, 'a/an/the/of/and' left out),
//     or one of its filmNames for the film asking (rick's storyboard calls rick's seismoscope jar "jar"; no other film does);
//   - the row's cat must be one the need may be (CATS): a prop need is never a garment or a hand prop;
//   - the film's era must be on the card (no era: only a card for every era);
//   - a card with a film answers only in that film;
//   - a light need, generic or practical, is a light row only by a name on its card (review 1 of #264: a cold moonlight
//     was coded as the warm sun);
//   - a need the film describes (a detail: "tv: a cracked tube television", "chair (electric chair)") is never a code: the
//     detail may say it is another thing, and no card can read it; the rows its name reaches go back as candidates to look
//     at (#264 review 2). Only a station-5 asset answers it: its spec sheet was written from this film's described line and
//     its acceptance test checked it. The order sheet's own standard needs (contact shadow, atmosphere) carry no film detail;
//   - a station-5 asset (accepted/<film>/<spec>/<file>) carries its own card: its spec sheet's name and era, in the film
//     whose order line it was made for, nowhere else.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';

export const IDENTITY = path.join(path.dirname(fileURLToPath(import.meta.url)), 'identity.json');
export const CATS = { prop: ['prop', 'set'], set: ['set'], wardrobe: ['wardrobe'], handprop: ['handprop'], fx: ['fx', 'look'], look: ['look'], light: ['light'] };
export const ERAS = ['modern', 'period'];
const DROP = new Set(['a', 'an', 'the', 'of', 'and']);

// plural only: no synonym table (lib.mjs folds haystack into hay, mug into cup)
const one = w => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 4 && /(ch|sh|x|ss)es$/.test(w) ? w.slice(0, -2)
  : w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w;
// a name as its words: camelCase and dashes split, lower case, plurals folded
export const tokens = s => String(s).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(' ').filter(w => w && !DROP.has(w)).map(one);
export const key = s => tokens(s).join(' ');

let CARDS = null;
export const loadCards = (f = IDENTITY) => JSON.parse(fs.readFileSync(f, 'utf8')).cards;
const cardsOf = c => c || (CARDS ??= loadCards());
// a station-5 row's own card: the film in its id, its spec sheet's name and era
const acceptedCard = p => { const m = /^accepted\/([^/]+)\/[^/]+\/[^/]+$/.exec(p.id);
  return m && ERAS.includes(p.era) ? { is: p.name, era: [p.era], names: [p.name], film: m[1] } : null; };
export const cardOf = (p, cards) => p.id.startsWith('accepted/') ? acceptedCard(p) : cardsOf(cards)[p.id] || null;

export const fitsEra = (card, era) => era ? card.era.includes(era) : ERAS.every(e => card.era.includes(e));
export const fitsFilm = (card, film) => !card.film || card.film === film;
// the need's whole name and the cats it may be
export function needName(need) {
  const name = need.cat === 'light' ? tokens(need.practical || need.name).filter(w => w !== 'light').join(' ') : key(need.name);
  return { name, cats: CATS[need.cat] || [] };
}
const namesIn = (card, film) => [...card.names, ...(film && card.filmNames?.[film] || [])];
// every carded pantry row that answers to the need's whole name in this film, any era -> [{ row, card }]
export function named(need, pantry, cards, film = null) {
  const withCard = pantry.map(row => ({ row, card: cardOf(row, cards) })).filter(x => x.card);
  const { name, cats } = needName(need); if (!name) return [];
  return withCard.filter(({ row, card }) => cats.includes(row.cat) && namesIn(card, film).some(n => key(n) === name));
}
// the one code for a need in a film of this era -> { code, row, rows } | { code: 'new', other: [rows of another era or film] }
export const described = need => need.from !== 'standard' && (need.detail || []).some(d => String(d).trim());
export function lookup(need, pantry, era, { film = null, cards = null } = {}) {
  const all = named(need, pantry, cards, film), fit = all.filter(x => fitsEra(x.card, era) && fitsFilm(x.card, film)).map(x => x.row);
  if (fit.length && described(need)) { const own = fit.filter(p => p.id.startsWith('accepted/'));
    if (!own.length) return { code: 'new', other: [], candidates: fit };
    return { code: own[0].id, row: own[0], rows: own }; }
  return fit.length ? { code: fit[0].id, row: fit[0], rows: fit } : { code: 'new', other: all.map(x => x.row) };
}
