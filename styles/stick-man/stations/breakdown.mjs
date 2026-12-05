// Station 4, breakdown + order sheet (STANDARD.md §4): every shot's needs (cast, wardrobe, set, hero prop, lights, FX and
// the look layer every shot needs), diffed against the pantry index (pantry.mjs) into films/<name>/order.json.
//   node styles/stick-man/stations/breakdown.mjs films/<name> [--storyboard <json>] [--bible <WORLD.md>] [--out <json>]
//   -> order.json { film, era, shots: [{ id, needs }], missing: [order line], counts }; exit 1 while missing is not empty
// Inputs: the film's storyboard.json (station 3: set, props, light, cast, acting, kind) and its world bible (station 2:
// bible/WORLD.md with "## One era", "## One palette" and one "### SHxxx" build table per shot: Props, Background, Light, Cast).
// Which pantry rows MAY be a need is lookup.mjs (candidates, best first, never HAVE). A need is 'have' only when one
// candidate passed the film's shot check (shotcheck.mjs: its identity card's era, film and size, then the film's dailies
// judged on colour, size and era). Otherwise it is an order line:
//   candidate - some candidates still pass the code checks: render their dailies and judge them (shotcheck.mjs)
//   missing   - no candidate, or every candidate failed its check: the need is ordered new
//   blocked   - a hand prop that passed its check but whose fits rows (kit/compat.json) are blocked for the hand
// A film-local stand-in (the film builds its own) never counts as the pantry: it is noted as standIn on the line.
import fs from 'node:fs'; import path from 'node:path';
import { ROOT, words, core, key, splitTop, slug } from './lib.mjs'; import { readRecord } from '../tools/gates/lib/readrecord.mjs';
import { loadPantry } from './pantry.mjs';
import { lookup, needName } from './lookup.mjs';
import { settle, loadRecords } from './shotcheck.mjs';

const GARMENT = /\b(cap|hat|crown|helmet|robe|sash|armou?r|skirt|plume|shirt|coat|dress|cloak|boots?|gown|tunic|apron|scarf|tie)s?\b/;
const LIGHTW = new Set(['light', 'backlit', 'sunset', 'sunrise', 'highlight', 'pool', 'glow', 'spot', 'key', 'fill', 'rim', 'backlight', 'sconce', 'lamp', 'lit', 'sun', 'moon', 'moonlight', 'daylight', 'sunlight', 'candlelight', 'medium', 'backdrop', 'bright',
  'catch', 'specular', 'amber', 'cooler', 'warmer', 'shadow']);
const DIRW = new Set(['left', 'right', 'below', 'above', 'top', 'front', 'frontal', 'behind', 'side', 'centre', 'center', 'overhead', 'from', 'round', 'walker', 'gate', 'back', 'sky', 'carpet', 'red', 'gold', 'hall', 'scale', 'focus']);
const SOURCE = new Set(['torch', 'lantern', 'candle', 'brazier', 'fire', 'lamp', 'sconce', 'fireplace', 'hearth', 'chandelier', 'candelabrum', 'neon', 'sign', 'screen', 'window', 'streetlight', 'bulb']);
const GENERIC_LIGHT = /\b(key|fill|rim|sun|moon|moonlight|daylight|sunlight|backlit|backlight|frontal|front light|top-left|top-front|soft)\b/;
// effects a shot's words call for: [name, pattern]
const FXW = [['fire', /\b(flames?|fire|campfire|burning)\b/], ['smoke', /\bsmoke\b/], ['dust', /\bdust\b/], ['rain', /\brain\b/],
  ['wet ground glints', /\b(wet|puddles?|glints?)\b/], ['haze', /\b(haze|hazy|mist|fog)\b/], ['glow', /\bglow(ing)?\b/], ['debris', /\b(rubble|debris)\b/], ['ray', /\brays\b/]];
const CUT = /\s+\b(with|on|in|at|behind|running|each|from|round|left of|right of|pushing|holding|filling|under|beside|between|across|along|before|seen|to|if)\b\s+/i;

// one bible item: 'gothic throne: dark gold frame, ...' or 'stone castle wall with crenellations' or 'lit windows (warm)'
function item(text) {
  let [name, ...rest] = text.split(':'); const detail = rest.length ? splitTop(rest.join(':'), ',') : [];
  const paren = [...name.matchAll(/\(([^)]*)\)/g)].map(m => m[1]); name = name.replace(/\([^)]*\)/g, ' ');
  const m = name.match(CUT); if (m) { detail.unshift(name.slice(m.index).trim()); name = name.slice(0, m.index); }
  return { name: name.replace(/^\s*(a|an|the)\s+/i, '').trim(), detail: [...detail, ...paren].map(d => d.trim()).filter(Boolean) };
}
const items = cell => splitTop(cell.replace(/^out of focus:\s*/i, ''), ';').flatMap(seg => seg.includes(':') ? [item(seg)] : splitTop(seg, ',').map(item)).filter(i => core(i.name).length);

// bible/WORLD.md -> { era, rules, palette: [{ where, shots, colours }], shots: { SH020: { props, background, light, cast } } }
export function readBible(file) {
  const md = fs.readFileSync(file, 'utf8'), sec = h => (md.split(/^## /m).find(s => s.startsWith(h)) || '').split('\n').slice(1).join('\n').trim();
  const row = (tbl, name) => (tbl.match(new RegExp(`^\\| ${name} \\| (.*) \\|\\s*$`, 'm')) || [])[1] || '';
  const palette = sec('One palette').split('\n').filter(l => /^\| [^-|]/.test(l) && !/^\| Where/.test(l)).map(l => { const c = l.split('|').map(x => x.trim());
    return { where: c[1], shots: c[1].match(/\b[A-Z]{1,3}\d+\b/g) || [], colours: c[3].match(/#[0-9a-f]{6}/gi) || [], reads: c[4] }; });
  const shots = {};
  for (const part of md.split(/^### /m).slice(1)) {
    const id = (part.match(/^([A-Z]{1,3}\d+)\b/) || [])[1]; if (!id) continue;
    shots[id] = { props: items(row(part, 'Props')), background: items(row(part, 'Background')), light: splitTop(row(part, 'Light'), ',;'), cast: row(part, 'Cast'), frame: row(part, 'Frame') };
  }
  return { era: sec('One era'), place: sec('One place'), rules: (sec('One palette').split(/\n\s*\n/).find(p => p.startsWith('Rules:')) || '').replace(/\s*\n\s*/g, ' '), palette, shots };
}
// the bible's era: 'period', 'modern', or null when its words do not say (or say both); null holds the film (UNMEASURED)
// 'period' is what the period cards are: a European medieval storybook (rick's castle and hall); 'modern' is today. Any other
// era (Roman, Edo, Viking, Victorian, prehistoric, the 20th century, the future, BC) has no cards and is held (#264 review 2)
const PERIOD = /\b(medieval|mediaeval|middle ages|feudal|storybook kingdom|storybook castle|1[0-4]\d\ds|1[1-5]th[- ]century)\b/i;
const OTHER = /\b(ancient|antique|victorian|edwardian|georgian|regency|roman|greek|dynasty|edo|meiji|samurai|viking|renaissance|baroque|pharaoh\w*|egypt\w*|bronze age|iron age|stone age|prehistoric|colonial|old west|wild west|1[5-8]\d\ds?|1[6-9]th[- ]century|\d+\s*(bc|bce)|sci-?fi|futur\w*|space (station|opera|ship)|2[1-9]\d\d|(2[1-9]|[3-9]\d)(st|nd|rd|th)[- ]century)\b/i;
const MODERN = /\b(modern|contemporary|present[- ]day|today|nowadays|20[1-3]\ds?|office|suburb\w*)\b/i;
// a word under 'no' is what the era is not: 'no modern props' says nothing modern
// the 20th century is neither: a card's 'modern' is today's object (a flat-screen TV, a smartphone), 'period' is pre-industrial,
// so a 1950s or 1980s film has no era a card can answer and is held (UNMEASURED), never handed today's things (#264 review 1)
// #264 review 3: "the 90s office", "Y2K office", "retro office", "cyberpunk 2045" read as today by "office", and "medieval
// Japan" as the European storybook; they are held too. This list is only the code layer: the shot check's judges are asked
// the bible's own era words, so a phrase it misses still meets a judge who reads "the 90s"
const ELSE = /\b('?[2-9]0s|200\ds|noughties|y2k|retro|vintage|cyberpunk|steampunk|dieselpunk|20[4-9]\d|japan\w*|chin(a|ese)|korea\w*|india\w*|cairo|arab\w*|persia\w*|ottoman|mongol\w*|aztec|maya\w*|inca\w*|africa\w*|islamic|byzantine|asia\w*|shogun\w*|heian|sengoku|kyoto|beijing|baghdad|constantinople)\b/i;
const C20 = /\b19\d\d(s|'s)?\b|\b(19\d\d|twentieth|20th)[- ]century\b|\b(fifties|sixties|seventies|eighties|nineties|mid-century|interwar|post-war|wartime)\b/i;
export const eraOf = bible => { const t = (`${bible.era || ''}`.trim() ? bible.era : `${bible.place || ''}`).replace(/\b(no|not|never|without)\b[^.,;]*/gi, ' '), p = PERIOD.test(t), m = MODERN.test(t);
  return C20.test(t) || ELSE.test(t) || OTHER.test(t) || p === m ? null : p ? 'period' : 'modern'; };

// the needs of one shot: [{ cat, name, detail, hero, from }]
export function needsOf(shot, bible) {
  const B = bible.shots[shot.id] || { props: [], background: [], light: [], cast: '' }, out = [];
  const add = (cat, name, detail = [], from = 'storyboard', extra = {}) => {
    const k = key(name); if (!k) return;
    // one need per thing: the same core words, never a longer name folded into a shorter one (a plumed hat is not a hat)
    const same = out.find(n => n.cat === cat && key(n.name).split(' ').sort().join(' ') === k.split(' ').sort().join(' '));
    if (same) { same.detail = [...new Set([...same.detail, ...detail])]; same.from = [...new Set([...same.from.split('+'), from])].join('+'); Object.assign(same, extra); return; }
    out.push({ cat, name: name.trim(), detail, hero: false, from, ...extra });
  };
  if (shot.set) add('set', splitTop(shot.set, ',')[0].split(CUT)[0]);
  for (const c of shot.cast || []) {
    const who = c.split('(')[0].trim(), groups = [...c.matchAll(/\(([^)]*)\)/g)].map(m => m[1]);
    add('cast', who.replace(/^(two|three|four)\s+/i, ''), [], 'storyboard', { count: /^two/i.test(who) ? 2 : 1 });
    for (const g of groups) for (const part of splitTop(g, ',')) {
      if (GARMENT.test(part)) add('wardrobe', part.split(/\s+with\s+/)[0], part.includes(' with ') ? [part] : [], 'storyboard', { who });
      const held = !GARMENT.test(part) && part.match(/\bwith (?:a |an |the )?([a-z ]+)$/i); if (held && !GARMENT.test(held[1])) add('handprop', held[1], [], 'storyboard', { who, hero: true });
    }
  }
  const text = [shot.acting?.do, shot.purpose].join(' ').toLowerCase();
  (shot.props || []).forEach((p, i) => { const it = item(p); add(/\b(smoke|dust|cloud)\b/i.test(it.name) ? 'fx' : 'prop', it.name, it.detail, 'storyboard', { hero: (shot.kind === 'insert' && i === 0) || core(it.name).some(w => words(text).includes(w)) }); });
  for (const it of [...B.props, ...B.background]) add('prop', it.name, it.detail, 'bible');
  // a prop the cast holds is a hand prop, not a set prop
  for (const h of out.filter(n => n.cat === 'handprop')) { const i = out.findIndex(n => n.cat === 'prop' && key(n.name) === key(h.name)); if (i >= 0) { h.detail.push(...out[i].detail); out.splice(i, 1); } }
  // lights: a generic light is the engine's key; a practical (torch pool, brazier highlight) needs its source object
  for (const [l, from] of [...splitTop(shot.light || '', ',').map(l => [l, 'storyboard']), ...B.light.map(l => [l, 'bible'])]) {
    const src = core(l).filter(w => !LIGHTW.has(w) && !DIRW.has(w));
    // 'wet street glints' is an effect, read below; 'torch glow' is an effect with a source object that still needs ordering
    if (FXW.some(([, re]) => re.test(l)) && !src.some(w => SOURCE.has(w))) continue;
    if (src.length) add('light', `${src.join(' ')} light`, [l], from, { practical: src.join(' ') });
    else if (GENERIC_LIGHT.test(l)) add('light', 'key light', [l], from, { generic: true });
  }
  const all = [shot.set, ...(shot.props || []), shot.light, ...[...B.props, ...B.background].flatMap(i => [i.name, ...i.detail]), ...B.light].join(' ; ').toLowerCase();
  for (const [name, re] of FXW) if (re.test(all)) add('fx', name, [all.match(re)[0]], 'storyboard+bible');
  // the look layer STANDARD.md §8 asks of every shot: air between camera and background, and a grounded figure
  add('look', 'atmosphere', ['haze, dust or glow between camera and background (STANDARD.md §8 Atmosphere and FX)'], 'standard');
  if ((shot.cast || []).length) add('look', 'contact shadow', ['every figure touching the ground casts a soft shadow under it (STANDARD.md §8 Contact shadow)'], 'standard');
  return out;
}

// the people a film declares: `const king = person(` or `person({ name: 'RR_KING'`, comments left out; each name's words
export function castOf(src) {
  const code = codeOf(src), out = new Set();
  const names = [...code.matchAll(/\b(\w+)\s*=\s*person\s*\(/g), ...code.matchAll(/person\s*\(\s*\{\s*name\s*:\s*['"`]([^'"`]+)/g)].map(m => m[1]);
  for (const n of names)
    for (const w of n.split(/[_\W]+|(?<=[a-z])(?=[A-Z])/)) if (w) out.add(w.toLowerCase());
  return out;
}
// code only: comments out, string contents out except a person({ name: '...' })
const codeOf = src => src.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|(['"`])(?:\\.|(?!\1)[^\\\n])*\1/g, (m, q, i, all) =>
  !q ? '' : /person\s*\(\s*\{\s*name\s*:\s*$/.test(all.slice(Math.max(0, i - 40), i)) ? m : q + q);

// one need against the pantry -> { status, via, check, candidates, reason }: lookup.mjs proposes, the film's shot check
// (records: shotcheck.mjs loadRecords) decides; a need with no shot check passed is never 'have'
export function resolve(need, pantry, era, filmSrc, { film = null, cards = null, records = new Map(), eraText = '' } = {}) {
  if (need.cat === 'cast') { const nc = core(need.name); return castOf(filmSrc).has(nc[nc.length - 1].toLowerCase()) ? { status: 'film', via: 'film cast.js', reason: 'the film designs its own people (station 2 model sheet)' } : { status: 'missing', reason: 'no person of this name in the film' }; }
  const L = lookup(need, pantry, era, { film, cards }), candidates = L.candidates.map(c => c.id).slice(0, 5);
  if (L.state === 'NEW') return { status: 'missing', reason: `nothing in the pantry is called a '${needName(need).name}'` };
  const S = settle(need, L.candidates, { era, film, cards, eraText }, records);
  if (S.status === 'have') { const p = L.candidates.find(c => c.id === S.via[0]).row;
    if (p.cat === 'handprop' && p.blocked?.length) return { status: 'blocked', via: S.via, reason: `the fits table blocks it: ${p.blocked.join('; ')}` };
    return { status: 'have', via: S.via, reason: 'its shot check passed' }; }
  if (S.status === 'candidate') return { status: 'candidate', check: S.check.slice(0, 5), candidates, reason: `look at ${S.check.slice(0, 3).join(', ')} in the film's dailies (shotcheck.mjs): no shot check has passed yet` };
  return { status: 'missing', candidates, reason: `every candidate failed its shot check: ${S.checked.slice(0, 3).map(c => `${c.id} (${c.why.slice(0, 2).join('; ')})`).join(', ')}` };
}

// One real thing is one order line: 'brazier', 'brazier bowl', 'brazier flames' and 'brazier light' are one brazier;
// 'castle', 'castle wall' and 'battlement wall' one castle. Lines of one class (objects: prop, hand prop, practical light;
// sets; each other cat alone) share a thing when they share an anchor word: a core word that names two or more of the
// class's lines. Of a line's anchors the first in the name wins ('castle wall' is a castle, 'brazier bowl' a brazier),
// a place word last ('wall torch' is a torch). Wardrobe, cast, FX and look lines never merge (a topknot cap is not a
// plumed cap). The merged line keeps every name, shot and detail, and the worst status. setsApart: each set line stays
// its own (the place step: the script's places are distinct places by id, and 'a small home kitchen' and 'a dim home
// study' share the word home, not the room)
const CLASS = { prop: 'object', handprop: 'object', light: 'object', set: 'set', fx: 'fx' };
const PLACE_WORD = new Set(['wall', 'side', 'ground', 'floor', 'top', 'end', 'room', 'body', 'foreground']);
const ANCHOR_ALIAS = { crenellation: 'castle', battlement: 'castle', flame: 'fire' };
const RANK = { missing: 0, blocked: 1, unproven: 2 }, CAT_RANK = { handprop: 0, prop: 1, light: 2 };
export function mergeLines(lines, { setsApart = false } = {}) {
  const cls = l => (setsApart && l.cat === 'set' ? null : CLASS[l.cat]) || `${l.cat}:${l.key}`, wordsOf = l => core(l.key).map(w => ANCHOR_ALIAS[w] || w);
  const uses = new Map();
  for (const l of lines) for (const w of new Set(wordsOf(l))) { const k = `${cls(l)}:${w}`; uses.set(k, (uses.get(k) || 0) + 1); }
  const groups = new Map();
  for (const l of lines) {
    // a place word anchors only the line it heads: 'stone wall' and 'side walls' are walls, a 'wall hanging' is not
    const ws = wordsOf(l), anchors = ws.filter(w => uses.get(`${cls(l)}:${w}`) >= 2 && (!PLACE_WORD.has(w) || w === ws.at(-1)));
    const a = anchors.sort((x, y) => PLACE_WORD.has(x) - PLACE_WORD.has(y) || ws.indexOf(x) - ws.indexOf(y))[0];
    const g = `${cls(l)}:${a || l.key}`; (groups.get(g) || groups.set(g, []).get(g)).push(l);
  }
  return [...groups.entries()].map(([g, ls]) => {
    if (ls.length === 1) return { ...ls[0], names: [ls[0].name] };
    const lead = [...ls].sort((x, y) => (CAT_RANK[x.cat] ?? 9) - (CAT_RANK[y.cat] ?? 9) || y.shots.length - x.shots.length)[0];
    const worst = [...ls].sort((x, y) => RANK[x.status] - RANK[y.status])[0];
    return { ...lead, key: g.split(':')[1], names: [...new Set(ls.map(l => l.name))], status: worst.status, reason: worst.reason,
      shots: [...new Set(ls.flatMap(l => l.shots))].sort(), detail: [...new Set(ls.flatMap(l => l.detail))], hero: ls.some(l => l.hero) };
  });
}

export async function breakdown(filmDir, { storyboard, bible, pantry, cards, setsApart = false } = {}) {
  const sbf = storyboard || path.join(filmDir, 'storyboard.json');
  const got = readRecord(sbf); if (!got.ok) throw new Error(`the storyboard ${path.relative(ROOT, sbf)} cannot be read: ${got.why}`); const SB = got.value;
  if (!SB || typeof SB !== 'object') throw new Error(`the storyboard ${path.relative(ROOT, sbf)} is not an object`);
  const bfile = bible || [path.join(filmDir, 'bible/WORLD.md'), path.join(filmDir, 'WORLD.md')].find(f => fs.existsSync(f));
  if (!bfile) throw new Error(`no world bible in ${filmDir} (bible/WORLD.md): station 2 comes first`);
  const B = readBible(bfile), era = eraOf(B), P = pantry || await loadPantry();
  // the film's own code at its root, never old/ copies
  const film = SB.film || path.basename(filmDir), records = loadRecords(filmDir);
  const filmSrc = fs.readdirSync(filmDir).filter(f => /\.(m?js)$/.test(f)).map(f => fs.readFileSync(path.join(filmDir, f), 'utf8')).join('\n');
  const shots = (Array.isArray(SB.shots) ? SB.shots : []).map(s => ({ id: s.id, kind: s.kind, needs: needsOf(s, B).map(n => ({ ...n, ...resolve(n, P, era, filmSrc, { film, cards, records, eraText: B.era || B.place || '' }) })) }));
  const lines = new Map();
  for (const s of shots) for (const n of s.needs) if (!['have', 'film'].includes(n.status)) {
    const k = `${n.cat}:${key(n.practical || n.name)}`;
    const L = lines.get(k) || { cat: n.cat, name: n.name, key: key(n.practical || n.name), status: n.status, shots: [], detail: [], hero: false, reason: n.reason, via: n.via, ...(n.check ? { check: n.check } : {}), ...(n.candidates ? { candidates: n.candidates } : {}) };
    L.shots.push(s.id); L.detail = [...new Set([...L.detail, ...n.detail])]; L.hero ||= n.hero; if (n.who) L.who = n.who; lines.set(k, L);
  }
  const head = l => core(l.key).pop();
  const missing = mergeLines([...lines.values()], { setsApart }).sort((a, b) => b.shots.length - a.shots.length || a.key.localeCompare(b.key)).map((l, i) => ({
    id: `M${String(i + 1).padStart(2, '0')}-${slug(l.key)}`, ...l,
    standIn: head(l) && new RegExp(`\\b${head(l)}\\b`, 'i').test(codeOf(filmSrc)) ? 'the film builds its own (not in the pantry)' : null }));
  const counts = { shots: shots.length, needs: shots.reduce((t, s) => t + s.needs.length, 0) };
  for (const s of shots) for (const n of s.needs) counts[n.status] = (counts[n.status] || 0) + 1;
  counts.lines = missing.length;
  return { film, era, eraText: B.era, bible: path.relative(ROOT, bfile), storyboard: path.relative(ROOT, storyboard || path.join(filmDir, 'storyboard.json')), pantry: P.length, counts, missing, shots };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), dir = path.resolve(a[0] || ''), opt = k => { const i = a.indexOf(`--${k}`); return i > 0 ? a[i + 1] : undefined; };
  if (!a[0] || !fs.existsSync(dir)) { console.error('usage: breakdown.mjs films/<name> [--storyboard f] [--bible f] [--out f]'); process.exit(2); }
  // input that cannot be read (no bible, an empty or broken storyboard) is UNMEASURED, never a crash
  let O; try { O = await breakdown(dir, { storyboard: opt('storyboard'), bible: opt('bible') }); }
  catch (e) { console.error(`UNMEASURED: ${e.message}`); process.exit(2); }
  if (!O.shots.length) { console.error(`UNMEASURED: ${dir} has no shots in its storyboard`); process.exit(2); }
  if (!O.era) { console.error(`UNMEASURED: the bible's era does not say period or modern ("${O.eraText}")`); process.exit(2); }
  const out = opt('out') || path.join(dir, 'order.json'); fs.writeFileSync(out, JSON.stringify(O, null, 1));
  console.log(`order sheet ${path.relative(process.cwd(), out)}: ${O.counts.shots} shots, ${O.counts.needs} needs, have ${O.counts.have || 0}, film ${O.counts.film || 0}, candidate ${O.counts.candidate || 0}, missing ${O.counts.missing || 0}, blocked ${O.counts.blocked || 0} -> ${O.missing.length} order lines (era ${O.era})`);
  for (const l of O.missing) console.log(`  ${l.id.padEnd(28)} ${l.status.padEnd(8)} ${l.cat.padEnd(8)} ${l.shots.join(' ')}`);
  process.exit(O.missing.length ? 1 : 0);
}
