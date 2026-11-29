// Which kit parts go together: the reader of kit/compat.json (written by tools/gates/fits.mjs, never by hand). Browser and node.
//   personKey({ body, girth, outfit })   'elder/g1/cardigan+shirt:office': kit parts only. Colours are dropped, the garments sorted, the words
//                                        that change a garment's shape kept (its outfit part's shape params); scale, headScale, legScale
//                                        too where they are not the body's own. outfit: a costume list ('job:…' is opened)
//   pair(kind, ...parts)                 the row's name: 'clip' (personKey, clip) · 'face' (age, body) · 'mark' (mark, hat) ·
//                                        'hand' (prop, body, 'hand' | 'seat') · 'outfit' (garment, body) · 'light' (prop, light) ·
//                                        'hair' (toon hair style, adult clip).
//                                        A bold mark is 'bold:<mark>'
//   lookup(pair)                         { pair, verdict, number, unit, why? }; a pair with no row is 'untested'
//   usable(pair, waivers)                { ok, row }: ok for a verdict in USABLE, or a waiver { pair, why, by } of exactly this pair
//   refused(pairs, waivers)              each pair not usable, as one line: 'pair: verdict, number unit (why)'
//   table(data)                          the same lookup and usable over another table's data ({ rows })
import T from '../compat.json' with { type: 'json' };
import { BODIES } from '#motion-lib/bodies.js';
import { expand } from './jobs.js';
import { clipId } from './clothsafe.js';
import { COSTUME_PARTS } from './parts/costume.js';
import { WEAR_PARTS } from './parts/wear.js';
import { OUTER_PARTS } from './parts/outer.js';

export const USABLE = ['pass', 'accepted'], VERDICTS = [...USABLE, 'blocked', 'untested'];
// a layer's key -> the words after it that change its shape: what its outfit parts fix in their string ('holster:L') and
// their shape params' values; any other word of these layers is a colour. own: the keys and words the wardrobe draws, the
// layers the table is measured on (a hoodie, a belt, a holster and costume.js's hats are not)
const itemOf = (P, v) => P.item(Object.fromEntries(Object.entries(P.params).map(([k, d]) => [k, v(d)]))).split(':');
const WORDS = new Map(), OWN = new Map();
for (const P of [...COSTUME_PARTS, ...WEAR_PARTS, ...OUTER_PARTS]) {
  const [k, ...bare] = itemOf(P, () => null), fixed = bare.filter(w => itemOf(P, d => d.default).includes(w));   // in its string whatever its params
  const words = [...fixed, ...Object.values(P.params).filter(d => d.shape).flatMap(d => d.values)];
  if (!WORDS.has(k)) WORDS.set(k, new Set());
  for (const w of words) WORDS.get(k).add(w);
  if (P.wear === 'wardrobe') { if (!OWN.has(k)) OWN.set(k, new Set()); for (const w of words) OWN.get(k).add(w); }
}
export const shapeOf = item => { const [k, ...w] = String(item).split(':'); return WORDS.has(k) ? [k, ...w.filter(x => WORDS.get(k).has(x))].join(':') : String(item); };
// another dresser's layer under a key the wardrobe shares ('hat:cowboy' is costume.js's, 'hat:hard' the wardrobe's)
const OTHERS = new Map([...OWN].map(([k, own]) => [k, new Set([...WORDS.get(k)].filter(w => !own.has(w)))]));
export const measured = list => expand([].concat(list || [])).filter(it => { const [k, w] = String(it).split(':'); return OWN.has(k) && !OTHERS.get(k).has(w); });

export function personKey({ body = 'adult', girth, scale, headScale, legScale, outfit = [] } = {}) {
  const own = BODIES[body]?.spec; if (!own) throw new Error(`compat: no body "${body}" (${Object.keys(BODIES).join(', ')})`);
  const n = v => +(+v).toFixed(3), odd = (v, k, l) => (v != null && n(v) !== n(own[k] ?? 1) ? `,${l}${n(v)}` : '');
  const build = `g${n(girth ?? own.girth ?? 1)}${odd(scale, 'scale', 's')}${odd(headScale, 'headScale', 'h')}${odd(legScale, 'legScale', 'l')}`;
  return `${body}/${build}/${expand([].concat(outfit || [])).map(shapeOf).sort().join('+') || 'plain'}`;
}

// the bodies each face age is drawn for: a face row is measured, and usable, on these only
export const FACE_BODIES = { adult: ['adult', 'heavy', 'thin'], elder: ['elder'], child: ['child'], teen: ['teen'], toddler: ['toddler'] };

const KINDS = { clip: 2, face: 2, mark: 2, hand: 3, outfit: 2, light: 2, hair: 2 };
export function pair(kind, ...parts) {
  if (!KINDS[kind]) throw new Error(`compat: no pair kind "${kind}" (${Object.keys(KINDS).join(', ')})`);
  if (parts.length !== KINDS[kind] || parts.some(p => !p)) throw new Error(`compat: ${kind} takes ${KINDS[kind]} parts, not ${JSON.stringify(parts)}`);
  if (kind === 'hand' && !['hand', 'seat'].includes(parts[2])) throw new Error(`compat: hand|prop|body|hand or seat, not "${parts[2]}"`);
  return [kind, ...(kind === 'clip' || kind === 'hair' ? [parts[0], clipId(parts[1])] : parts)].join('|');
}

export function table({ rows }) {
  const M = new Map(); for (const r of rows) { if (M.has(r.pair)) throw new Error(`compat: ${r.pair} is in the table twice`); M.set(r.pair, r); }
  const lookup = p => { const r = M.get(p); return r && VERDICTS.includes(r.verdict) ? r : { pair: p, verdict: 'untested', number: null, unit: null, why: r ? `verdict "${r.verdict}" is not one of the table's` : 'no row: not measured' }; };
  return { lookup, usable(p, waivers = []) { const row = lookup(p); return { ok: USABLE.includes(row.verdict) || waivers.some(w => w.pair === p && !!w.why && !!w.by), row }; } };
}
export const { lookup, usable } = table(T);
export const refused = (pairs, ws = []) => [...new Set(pairs)].map(p => [p, usable(p, ws)]).filter(([, u]) => !u.ok)
  .map(([p, { row }]) => `${p}: ${row.verdict}${row.number != null ? `, ${row.number} ${row.unit ?? ''}`.trimEnd() : ''}${row.why ? ` (${row.why})` : ''}`);
