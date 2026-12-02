// Shared words for stations 4 and 5 (STANDARD.md §4 order sheet, §5 spec sheet): how a need's name and a pantry item's
// name are cut into the words that say WHAT it is (core) and the words that only say how it looks (adjectives).
// A need matches a pantry item when every core word of the need is one of the item's words; adjectives never match.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createHash } from 'node:crypto';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '../../..');
export const KIT = path.resolve(HERE, '..');
export const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));

const STOP = new Set(['a', 'an', 'the', 'of', 'and', 'or', 'to', 'its', 'his', 'her', 'their', 'two', 'three', 'eight', 'one', 'each', 'some', 'few', 'x', 'at', 'by', 'in', 'on', 'from', 'with', 'into', 'over', 'under',
  'behind', 'round', 'near', 'for', 'then', 'as', 'out']);
// look words: colour, material, size, state, light. They describe; they never say what the thing is.
export const ADJ = new Set(('gold golden bronze brass iron stone wooden wood red blue green grey gray dark black white brown purple pink ' +
  'orange violet yellow lilac navy warm cool soft bright dim small big large huge long tall short round flat lit low high old new ' +
  'distant far near wet painted gothic square conical steep slate tiny wide narrow heavy thin pale deep hot cold empty full open ' +
  'closed little giant sad night morning').split(' '));
// one name per thing: the second word is read as the first
const SYN = { chalice: 'goblet', cup: 'cup', doors: 'door', gateway: 'gate', drape: 'curtain', drapes: 'curtain', rug: 'carpet',
  candelabra: 'candelabrum', candelabras: 'candelabrum', flames: 'fire', flame: 'fire', campfire: 'fire', bonfire: 'fire',
  mug: 'cup', lamp: 'lamp', bushes: 'bush', hedge: 'bush', haystack: 'hay', battlement: 'crenellation', battlements: 'crenellation' };

export function singular(w) {
  if (SYN[w]) return SYN[w];
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && /(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) return SYN[w.slice(0, -1)] || w.slice(0, -1);
  return w;
}
export const words = s => String(s).toLowerCase().replace(/[^a-z]+/g, ' ').trim().split(' ').filter(w => w && !STOP.has(w)).map(singular);
export const core = s => words(s).filter(w => !ADJ.has(w));
export const key = s => core(s).join(' ');
// every core word of the need is a word of the item (the item may say more: 'street/candle-jar' has 'candle')
export const covers = (itemWords, needCore) => needCore.length > 0 && needCore.every(w => itemWords.includes(w));

// split at top-level separators (not inside brackets)
export function splitTop(s, seps = ';') {
  const out = []; let depth = 0, cur = '';
  for (const ch of String(s)) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (depth === 0 && seps.includes(ch)) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
export const slug = s => key(s).replace(/ /g, '-') || 'item';

// evidence: a file's sha256, and whether a file is a real PNG or JPEG picture (its size read from its own header)
export const sha256 = f => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export function imageSize(f) {
  const b = fs.readFileSync(f);
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { type: 'png', w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { type: 'jpeg', w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
    i += 2 + len;
  }
  return null;
}
