// The pure half of oneline.mjs: the compact kit catalog the script model picks from, the check of its plan against it, and
// the plan turned into a film (reel.js, reel2.js, storyboard.json, ambience) once the voice has word times. No fs writes,
// no processes: tests run it on fixtures.
//
// A plan (what the model returns):
//   { title, mood: 'eerie'|'sad'|'upbeat', lead: <spec>, lines: [{ id: 'L01', beat, text, style, time: 'day'|'night',
//     action: <clip>, expr, size: 'EWS'|'WS'|'FS'|'MS'|'MCU'|'CU', see, must_show: [{ kind, word?, name? }] }] }
// must_show kinds: figure (the lead in frame), dark (every window and lamp out, night), light (one window lights, night),
// prop (a catalog prop beside the lead). `word` (dark, light): the word the change lands on.
// With the world or hero layer the plan also names its places, { id, what, era, palette: ['#rrggbb', ...] }, and each line's
// `world` is a place id; the place step (oneline-places.mjs) writes each place's `set` before the film is built.
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dress } from '#kit/templates/h2.js';
import * as LOOK from '../../looks/ricksclips.js';
import { WORLDS, WORLD_NAMES, EXTRAS, LOOKS_MOOD, FILM, KEY } from '#kit/templates/worlds.js';
import { propNames, resolveProp } from '#kit/props/catalog.js';
import { ROLES, OTHERS, roleOf, rows as filmRows, ROLE_NAMES, ROLE_ABOUT, CROWDS } from '#kit/templates/pantry.js';
import { personKey, pair, refused, shapeOf } from '#kit/cast/compat.js';
import { expand } from '#kit/cast/wardrobe.js';
import * as OW from '#kit/templates/oneworld.js';
import { flyCam } from '#kit/camera/flight.js';
import { coverFlight, coverKeep, COVER } from './oneline-camera.mjs';
import { crowdSpots, crowdKeys, crowdCast, dressList } from './oneline-crowd.mjs';
import { placeDressOf } from '#kit/templates/dressing.js';
import { project, figureBox, boxShare, propSize } from '../gates/lib/pictures.mjs';
import { lineActing, TAKEOVER, talkBeats, talkFaults } from './oneline-acting.mjs';
import { lineCues, whipCues } from './oneline-sfx.mjs';
import { addEmanata, seenMarks } from './oneline-emanata.mjs';
import { actionFrames, blockLine, stageCam, stageFaults, inShot, HOLD_MAX, HELD_AT, STAGE_LEAD_F, VERBS, ACTORS, ANIMALS, WEAR, PERCH } from './oneline-staging.mjs';

const STYLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ROOT = path.resolve(STYLE, '../..');

// the clips a lone figure can play on the street with no set marks (sitting and lying need a seat or a floor mark)
export const CLIPS = {
  Idle_Stand_Loop: 'stand still', Idle_LookAround_Loop: 'look around, searching', Move_Walk_Fwd_Loop: 'walk along the street (moves 2 m)',
  Move_Run_Fwd_Loop: 'run along the street (moves 4 m)', Gest_Clap_Loop: 'clap, delighted', Gest_Wave_Loop: 'wave', Gest_Talk_Loop: 'talk with the hands',
  Gest_Point_Once: 'point', Gest_NodYes_Once: 'nod yes', Gest_ShakeNo_Once: 'shake the head no', Gest_Yawn_Once: 'yawn, bored',
  Gest_LookBack_Once: 'look back over the shoulder', React_Surprise_Once: 'surprise', React_Startle_Once: 'startle, jump back',
  React_Terrified_Once: 'terrified', React_Defeated_Once: 'defeated, slump', React_Cry_Loop: 'cry', Act_Jump_Once: 'jump for joy',
};
export const MOVES = { Move_Walk_Fwd_Loop: 2, Move_Run_Fwd_Loop: 4 };
export const PACE = { Move_Walk_Fwd_Loop: 1.4, Move_Run_Fwd_Loop: 3.5 };   // m/s the figure covers MOVES at (the tracking camera keeps up: round 2 the run left a camera eased over the whole line)
export const EXPRS = ['neutral', 'happy', 'shock', 'worried', 'bored', 'fear', 'sad'];
export const SIZES = ['EWS', 'WS', 'FS', 'MS', 'MCU', 'CU'];
export const SHOWS = { figure: 'the lead in frame', dark: 'every window and street lamp goes out (night only)',
  light: 'one window across the street lights up warm (night only)', prop: 'a prop stands beside the lead' };
export const PROPS = { chair: 'an empty chair', bench: 'a street bench' };
export const SPECS = ['BRAM', 'JUNE', 'MABEL', 'OTIS', 'WARREN', 'WREN'];
export const MOODS = ['eerie', 'sad', 'upbeat'];

export const secondsBand = F => [F.length.seconds[0], Math.max(F.length.seconds[1], F.length.approved_take?.voice_s ?? 0)];

/** the format file, checked: { format } | { error } */
export function readFormat(name) {
  const f = path.join(STYLE, 'formats', `${name}.json`);
  if (!/^[a-z0-9-]+$/.test(name) || !fs.existsSync(f)) return { error: `no format "${name}" in styles/stick-man/formats (${fs.readdirSync(path.join(STYLE, 'formats')).filter(x => x.endsWith('.json')).map(x => x.slice(0, -5)).join(', ')})` };
  const F = JSON.parse(fs.readFileSync(f, 'utf8')), miss = ['what', 'length', 'voice', 'music', 'hook', 'caption', 'camera', 'ending', 'beats'].filter(k => F[k] == null);
  if (miss.length) return { error: `${f}: missing ${miss.join(', ')} (formats/README.md)` };
  if (!F.beats.length || F.beats.some(b => !b.id || !(b.share > 0) || !b.show)) return { error: `${f}: every beat needs id, share and show` };
  return { format: F };
}

/** the catalog as the model sees it: names it may use and one line on each */
export function catalog({ worlds = false, hero = false, roles = false } = {}) {
  if (hero && roles) return { ...catalog({ hero: true }), leads: undefined, roles: ROLE_ABOUT, crowds: Object.fromEntries(Object.entries(CROWDS).map(([k, v]) => [k, [...new Set(v)].join(', ')])) };
  if (hero) return { worlds: Object.fromEntries(WORLD_NAMES.map(k => [k, WORLDS[k].about + (WORLDS[k].dark ? '' : ' (no dark/light)')])), actions: Object.keys(HERO_CLIPS), expr: HERO_EXPRS,
    hero: propNames().map(n => n.split('/')[1]), must_show: { figure: SHOWS.figure, dark: 'every lamp and sign in the world goes out', light: 'one warm lamp comes on' }, leads: SPECS, moods: MOODS };
  if (worlds) return { worlds: Object.fromEntries(WORLD_NAMES.map(k => [k, WORLDS[k].about + (WORLDS[k].dark ? '' : ' (no dark or light promises here)')])), actions: CLIPS, expr: EXPRS, sizes: SIZES,
    must_show: { ...SHOWS, dark: 'every lamp, sign and window in the world goes out', light: 'one warm lamp comes on beside the lead' }, props: PROPS, leads: SPECS, moods: MOODS, people: '0-3 other people in the world (0 when the line says the lead is alone)' };
  return { set: 'street (an autumn suburb: a road, houses both sides; time day or night)', actions: CLIPS, expr: EXPRS, sizes: SIZES,
    must_show: SHOWS, props: PROPS, leads: SPECS, moods: MOODS };
}

/** the one prompt: the format, the catalog, the line, the JSON shape. No process docs. */
export function prompt(line, F, { worlds = false, hero = false, one = false, roles = false, stage = false } = {}) {
  if (hero) return heroPrompt(line, F, { one, roles, stage });
  const shape = { title: 'short', mood: MOODS.join('|'), lead: SPECS[0], lines: [{ id: 'L01', beat: F.beats[0].id, text: 'the spoken line', style: `${F.voice.style_prefix}, <tone>`,
    ...(worlds ? { world: WORLD_NAMES.join('|'), people: 0 } : { time: 'day|night' }), action: Object.keys(CLIPS)[0], expr: EXPRS[0], size: SIZES[1], see: 'what the picture shows, one sentence', must_show: [{ kind: 'figure' }] }] };
  return [`Write a vertical stick-figure reel for this idea: "${line}"`, '',
    `FORMAT (${F.format}): ${JSON.stringify({ what: F.what, length: F.length, music: F.music, hook: F.hook, camera: F.camera, ending: F.ending, beats: F.beats, rules: F.rules || [] })}`, '',
    `KIT CATALOG (use only these names): ${JSON.stringify(catalog({ worlds }))}`, '',
    ...(worlds ? ['Every story beat happens in its OWN world (place): pick the world that shows what the words say; the lines of one beat share it; the next beat moves to another world.',
      'Keep it short: see at most 8 words, style at most 4 words after the prefix.',
      `Use at least 3 different worlds, at most ${WORLD_RUN} lines in one world, and never come back to a world you left. people: how many other people stand in the world (0 if the lead is alone).`, ''] : []),
    (worlds ? 'Each line gets one shot of the lead in its world.' : 'Each line gets one shot of the lead on the street.') + ' must_show lists every thing the words promise the viewer will see, from must_show kinds only:',
    'a line that says the lights or windows go out lists {"kind":"dark","word":"<the word it happens on>"}; a line that says a window or light comes on lists {"kind":"light","word":"<the word>"};',
    'a line that names an object lists {"kind":"prop","name":"<a catalog prop>"}; every line lists {"kind":"figure"}. Never promise a picture the catalog cannot show: rewrite the line instead.',
    worlds ? 'dark and light only in a world that allows them. Word counts: stay inside length.words.' : 'dark and light lines are night lines; all day lines come first. Word counts: stay inside length.words.', '',
    `Reply with JSON only, no prose, this shape: ${JSON.stringify(shape)}`].join('\n');
}

// round 3 (hero layer): each line shows the thing its words name, big (a catalog prop at real size, a close insert on it), the
// lead's face acting it (approved expressions only), and the people the line implies beside the lead
function heroPrompt(line, F, { one = false, roles = false, stage = false } = {}) {
  const shape = { title: 'short', mood: MOODS.join('|'), ...(roles ? { cast: { lead: 'everyman', roles: ['doctor', 'police'], crowd: `${Object.keys(CROWDS).join('|')}|none` } } : { lead: SPECS[0] }), ...(one ? { world: WORLD_NAMES.join('|') } : { places: [PLACE_SHAPE] }), lines: [{ id: 'L01', beat: F.beats[0].id, text: 'the spoken line', style: `${F.voice.style_prefix}, <tone>`,
    ...(one ? { spot: WORLD_NAMES.join('|') } : { world: PLACE_SHAPE.id }), hero: 'laptop', insert: true, expr: 'shock', ...(roles ? { with: [], crowd: false } : { others: 0 }), action: Object.keys(HERO_CLIPS)[0], ...(stage ? { stage: [{ who: 'lead', verb: 'wave', target: 'left', word: 'left' }] } : {}) }] };
  // the catalog and the rules first, the format and the line last: drafts share the prompt's head, so it is read from the cache
  const cat = catalog({ hero: true, roles });
  if (!one) delete cat.worlds;
  if (stage) Object.assign(cat, { verbs: VERBS, actors: ACTORS, animals: Object.fromEntries(Object.entries(ANIMALS).map(([k, v]) => [k, v.about])) });
  if (one) { cat.worlds = Object.fromEntries(WORLD_NAMES.map(k => [k, WORLDS[k].about])); cat.spots = Object.fromEntries(WORLD_NAMES.map(k => [k, OW.SPOTS[k] + (WORLDS[k].dark ? '' : ' (no dark/light)')])); }
  return [`KIT CATALOG (use only these names): ${JSON.stringify(cat)}`, '',
    one ? 'The whole reel happens in ONE world (one city, one light): world (top level) is its light and sky, from worlds. Each line happens at a spot of that world, from spots: the lines of one beat share a spot, the next beat moves on. At least 3 spots, at most 3 lines at one, never come back to a spot you left.'
      : `places: the real places the story happens in, as the facts and the words put them (never a nearest stand-in): id (lower-case-words), what (the place in a few words, then what it is made of), era (when it is, in words), palette (3-5 #rrggbb colours of the real place). Each line's world is a place id: the lines of one beat share a place, the next beat moves on. At least 3 places, at most ${WORLD_RUN} lines in one, never come back to a place you left.`,
    'hero: the one object the line names or implies, from hero (the closest one). insert: true when the picture should cut close on it (most lines).',
    roles ? 'cast: lead = the role of the viewer\'s character (from roles); roles = 2-4 OTHER roles from roles the story meets (in memories, a twist, a dream, the people the line talks about); crowd = the crowd kind a busy place fills with, or none. Per line: with = 0-2 of cast.roles standing beside the lead in that line (the people the line names or implies; [] when alone); crowd = true when the place should be full of people (a busy street, a hospital, a party). Every role in cast.roles stands in at least one line\'s with, and a crowd other than none fills at least one line: even a story about being alone shows the people it is about (a memory, a flashback, a dream, the life before); crowd none only when no line can show people. Pick roles a viewer names from the silhouette alone (a uniform or a hat: police, nurse, chef, pilot, doctor, student) over plain clothes when the story allows; with a crowd, set crowd: true on every line among people (2 lines or more). expr: the face that fits the line. style: at most 4 words after the prefix.'
      : 'expr: the face that fits the line. others: 0-2 people beside the lead when the line implies people (0 when alone). style: at most 4 words after the prefix.',
    `A line saying the lights go out adds "must_show":[{"kind":"dark","word":"<word>"}], a light coming on [{"kind":"light","word":"<word>"}], only in a ${one ? 'spot' : 'world'} that allows it; other lines leave must_show out.`,
    ...(stage ? ['stage: what happens on screen while the line is said, 0-5 actions in the order they happen { who, verb, target, word }: who an actor or an animal, verb from verbs, target an actor, an animal, hero, left or right (or left out), word the exact word of the line it lands on. An animal the story is about is cast as itself; it can only walk, run or charge. A line that only talks gets [].'] : []),
    'Word counts: stay inside length.words. Reply with JSON only, no prose, in the shape below.', '',
    `FORMAT (${F.format}): ${JSON.stringify({ what: F.what, length: F.length, music: F.music, hook: F.hook, ending: F.ending, beats: F.beats, rules: F.rules || [] })}`, '',
    `SHAPE: ${JSON.stringify(shape)}`, '', `Write a vertical stick-figure reel for this idea: "${line}"`].join('\n');
}

/** the JSON object in a model reply (it may wrap it in a fence) */
export function parseReply(text) {
  const s = String(text || ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('no JSON object in the reply');
  return JSON.parse(s.slice(a, b + 1));
}

/** the plan against the catalog and the format: [] or the faults, one line each */
export function validate(plan, F, { worlds = false, hero = false, one = false, roles = false } = {}) {
  if (hero) { worlds = true; heroNorm(plan); }
  if (one) oneNorm(plan);
  const E = [], L = plan?.lines;
  if (!Array.isArray(L) || !L.length) return ['no lines'];
  const placed = worlds && !one && plan.places !== undefined;
  if (placed) E.push(...placeFaults(plan));
  const worldOf = id => placed ? plan.places?.find?.(p => p?.id === id && p.set) && placeWorlds(plan)[id] : WORLDS[id];
  if (one && !WORLDS[plan.world]) E.push(`world "${plan.world}" is not one of ${WORLD_NAMES.join(', ')}`);
  if (roles && !plan.cast) E.push('no cast block { lead, roles, crowd }');
  if (worlds && new Set(L.map(l => l.world)).size < 3) E.push('fewer than 3 worlds');
  if (!MOODS.includes(plan.mood)) E.push(`mood "${plan.mood}" is not one of ${MOODS.join(', ')}`);
  if (plan.cast) E.push(...castFaults(plan)); else if (!SPECS.includes(plan.lead)) E.push(`lead "${plan.lead}" is not one of ${SPECS.join(', ')}`);
  const [lo, hi] = F.length.lines, words = L.reduce((n, l) => n + String(l.text || '').split(/\s+/).filter(Boolean).length, 0);
  if (L.length < lo || L.length > hi) E.push(`${L.length} lines; the format wants ${lo}-${hi}`);
  E.push(...stageFaults(plan));
  if (words < F.length.words[0] * 0.8 || words > F.length.words[1] * 1.2) E.push(`${words} words; the format wants ${F.length.words.join('-')}`);
  let night = false;
  L.forEach((l, i) => {
    const at = `line ${i + 1} (${l.id})`;
    if (l.id !== `L${String(i + 1).padStart(2, '0')}`) E.push(`${at}: id must be L${String(i + 1).padStart(2, '0')}`);
    if (!String(l.text || '').trim()) E.push(`${at}: no text`);
    if (worlds) { if (!placed && !WORLDS[l.world]) E.push(`${at}: world "${l.world}" is not one of ${WORLD_NAMES.join(', ')}`);
      else if (i && l.world !== L[i - 1].world && L.slice(0, i - 1).some(q => q.world === l.world)) E.push(`${at}: world "${l.world}" comes back after another world (one run per world)`);
      else if (i >= WORLD_RUN && L.slice(i - WORLD_RUN, i).every(q => q.world === l.world)) E.push(`${at}: more than ${WORLD_RUN} lines in world "${l.world}" (each beat moves to a new place)`);
      if (l.people != null && !(Number.isInteger(l.people) && l.people >= 0 && l.people <= 3)) E.push(`${at}: people must be 0-3`);
      if (hero && l.others != null && !(Number.isInteger(l.others) && l.others >= 0 && l.others <= 2)) E.push(`${at}: others must be 0-2`); }
    else { if (!['day', 'night'].includes(l.time)) E.push(`${at}: time "${l.time}" is not day or night`);
      if (l.time === 'night') night = true; else if (night) E.push(`${at}: a day line after a night line (day lines come first)`); }
    if (!(hero ? HERO_CLIPS : CLIPS)[l.action]) E.push(`${at}: action "${l.action}" is not in the catalog`);
    if (!(hero ? HERO_EXPRS : EXPRS).includes(l.expr)) E.push(`${at}: expr "${l.expr}" is not one of ${(hero ? HERO_EXPRS : EXPRS).join(', ')}`);
    if (!hero && !SIZES.includes(l.size)) E.push(`${at}: size "${l.size}" is not one of ${SIZES.join(', ')}`);
    if (!Array.isArray(l.must_show) || !l.must_show.length) { E.push(`${at}: must_show is empty`); return; }
    for (const m of l.must_show) {
      if (!SHOWS[m?.kind]) E.push(`${at}: must_show kind "${m?.kind}" is not one of ${Object.keys(SHOWS).join(', ')}`);
      if ((m?.kind === 'dark' || m?.kind === 'light') && (worlds ? !(worldOf(l.world)?.dark ?? placed) : l.time !== 'night')) E.push(`${at}: ${m.kind} needs ${worlds ? 'a world that allows it' : 'a night line'}`);
      if (m?.kind === 'prop' && !hero && !PROPS[m.name]) E.push(`${at}: prop "${m.name}" is not one of ${Object.keys(PROPS).join(', ')}`);
      if (m?.word != null && !norm(l.text).split(' ').includes(norm(m.word))) E.push(`${at}: word "${m.word}" is not in the line`);
    }
  });
  return E;
}
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9' ]/g, '').trim();

// ---- the film from the plan and the word times ----
// cameras: eye level, never above the head of a lone figure. [distance, lens, cam z, aim z]
export const HEAD_Z = 1.35;   // the head centre of the kit's adult figures stands 1.35-1.45 m (dbg rows headW)
// world r2: how two places meet (frames of the act dissolve; 0 a plain cut) and the lens blur on every shot ({ gain, band }: the
// band round the subject kept sharp, director.js); `rick` melts the back as the reference does, `light` keeps the set readable
export const PLACE_MOVE = { push: 0.3, arc: 12, glide: 0 };   // place layer: every shot pushes in 30 % and orbits 12 deg (rick's camera drifts ~15x ours, measured 01/12), shots meet on a cut
export const JOINS = { cut: 0, d6: 6, d12: 12 };
export const BUILT_BACK_Y = 3.6;   // a built set's back wall is not known to the plan: its dressing stays this near
export const DOFS = { off: { gain: 0 }, light: { gain: 0.35, band: [0.8, 1.3] }, rick: { gain: 0.8, band: [0.85, 1.2] } };
// place layer: the objects a world stands at the lens, tall (1.1-4 m) and at most 1 m wide, their middle at 0.6 of the frame's half width, clear of every face and hero on screen: from a camera at 1.3 m with lens 35 the frame's bottom edge
// 1 m out is 0.8 m up, so anything lower stands under the frame (measured 01/12: crates and hydrants gave 30 % of frames a near layer)
export const INSERT_FG = { home: 'care-home/lamp-round-floor', office: 'care-home/lamp-round-floor' };   // an insert's near object: a thin one (a pole, a stand)
export const SILL_FG = { home: 'care-home/lounge-chair', office: 'office/office-chair', city: 'street/crowd-pen', ruins: 'street/construction-barrier', nature: 'street/cart', hall: 'street/crowd-pen', rooftop: 'street/barrier-fixed' };
// clutter layer (P1q r3): the object at the lens belongs to its world (round 2's review: "a floor lamp in the forest"); a
// `piece:<kind>` is a kit/sets/dress.js piece (kit/sets/worlds.js builds it), its size in PIECE_DIMS
export const PIECE_DIMS = { tree: [0.45, 0.45, 6.2], pine: [1.8, 1.8, 3.4], bush: [1.9, 1.1, 0.9] };   // a tree at the lens is built 1.6x: its trunk (the crown starts 3.8 m up, over the frame's top)
export const FG_WORLD = { nature: ['piece:tree', 'piece:tree', 'piece:tree'], ruins: ['street/street-light', 'street/traffic-light', 'street/street-light-2'], city: ['street/street-lamp', 'street/traffic-light', 'street/ad-board'],
  office: ['office/coat-rack-standing', 'supermarket/shelf-end-cap', 'office/houseplant'], home: ['care-home/lamp-round-floor', 'office/coat-rack-standing', 'office/houseplant'],
  hall: ['supermarket/glass-cabinet', 'office/houseplant', 'care-home/lamp-round-floor'], rooftop: ['street/street-lamp', 'office/houseplant', 'street/street-light-2'] };
export const SILL_WORLD = { ...SILL_FG, nature: 'piece:bush' }, INSERT_WORLD = { ...INSERT_FG, nature: 'piece:tree', ruins: 'street/street-light-2', city: 'street/street-light-2' };
export const FG_PROPS = { home: ['care-home/lamp-round-floor', 'office/coat-rack-standing', 'supermarket/glass-cabinet'], city: ['street/street-lamp', 'care-home/lamp-round-floor', 'care-home/lamp-round-floor'],
  office: ['office/coat-rack-standing', 'supermarket/shelf-end-cap', 'care-home/lamp-round-floor'], nature: ['street/street-lamp', 'care-home/lamp-round-floor', 'office/coat-rack-standing'],
  hall: ['care-home/lamp-round-floor', 'supermarket/glass-cabinet', 'office/coat-rack-standing'], ruins: ['care-home/lamp-round-floor', 'street/street-lamp', 'care-home/lamp-round-floor'],
  rooftop: ['street/street-lamp', 'care-home/lamp-round-floor', 'care-home/lamp-round-floor'] };
export const FRAMING = { EWS: [11, 24, 1.3, 1.6], WS: [7, 26, 1.3, 1.0], FS: [4.6, 28, 1.25, 0.95], MS: [3.8, 32, 1.25, 1.05], MCU: [3.0, 35, 1.28, 1.15], CU: [2.4, 40, 1.3, 1.25] };
const r2 = v => +v.toFixed(2);

/** one camera for a line: size around the subject point [x, y]; a light line frames the lead and the window, a prop line both */
export function camera(size, at, { win = null, prop = null, framing = FRAMING, side = 0 } = {}) {
  if (win) {   // the lead on one side of the frame, the window on the other
    const d = win[0] - at[0];
    return { pos: [r2(at[0] - Math.sign(d) * 0.5), -5.5, 1.3], aim: [r2(at[0] + d * 0.3), 4.0, 1.3], lens: 24 };   // >= 0.27 of the frame width apart (searched)
  }
  if (prop) {
    const k = SIZES.indexOf(size) > SIZES.indexOf('FS') ? 'FS' : size, [d, lens, z, az] = framing[k], mx = (at[0] + prop[0]) / 2;
    return { pos: [r2(mx + 0.3 + side * d), r2(at[1] - d), z], aim: [r2(mx), at[1], az], lens };
  }
  const [d, lens, z, az] = framing[size];
  return { pos: [r2(at[0] + 0.3 + side * d), r2(at[1] - d), z], aim: [r2(at[0]), at[1], az], lens };
}

/** frames of each line from words.json: { L01: [first word frame, next line's first frame) } and the end frame */
export function lineFrames(plan, words, fps = 30) {
  const out = {}, ids = plan.lines.map(l => l.id), first = id => { const w = words.find(x => x.line === id); return w ? Math.round(w.t0 * fps) : null; };
  const end = Math.round(words.at(-1).t1 * fps) + 18;
  ids.forEach((id, i) => { out[id] = [i ? first(id) : 0, i + 1 < ids.length ? first(ids[i + 1]) : end]; });
  return { lines: out, end };
}

/** the frame a must_show word lands on (its first time in the line), else 10 frames into the line */
export function wordFrame(words, id, word, a, fps = 30) {
  const w = word && words.find(x => x.line === id && norm(x.word) === norm(word));
  return w ? Math.round(w.t0 * fps) : a + 10;
}

/** plan + words -> { files: { 'reel.js': text, 'reel2.js'?: text }, storyboard, ambience, promises, data (each act as written) }. layers: the
 *  recipe's layers to use (light, frame, camera from looks/ricksclips.js, set from kit/templates/h2.js, ...); none = the plain street */
const EST_F = 54, HOOK_F = [36];   // establish: a place's opening wide, 1.8 s (rick's square wide f450-505); hook: the hero close for 1.2 s, then the line's own views (3 views in 5 s)
export function buildFilm(plan, words, slug, fps = 30, layers = [], { pantry = null, one = false, link = null, join = null, dof = null, captions = null } = {}) {
  if (join && JOINS[join] == null) throw new Error(`--join: ${Object.keys(JOINS).join(', ')}`);
  if (dof && !DOFS[dof]) throw new Error(`--dof: ${Object.keys(DOFS).join(', ')}`);   // link: how one world's spots join (--link portal|city|mixed, kit/templates/oneworld.js LINKS); null: the hop over the city
  if (link && !OW.LINKS.includes(link)) throw new Error(`--link: ${OW.LINKS.join(', ')}`);   // pantry: a film's asset folder for the pantry layer (oneline.mjs --pantry)
  const T = new Set(layers), framing = T.has('frame') ? LOOK.FRAMING : FRAMING, HL = T.has('hero'), WL = T.has('world') || HL, BL = HL && T.has('beat');
  const FG = WL && T.has('place') && T.has('camera'), CLT = WL && T.has('clutter');   // place layer (world r2): an object at the lens in every shot (rick's foreground layer)
  const MOVE = FG ? PLACE_MOVE : LOOK.MOVE, AL = HL && T.has('acting'), ST = HL && T.has('stage'), staged = [], stageKeys = {};
  const EM = ST && AL && T.has('emanata'), emRows = [];
  const CL = T.has('cast') || T.has('roles'), PL = WL && T.has('pantry'), RL = HL && T.has('roles') && !!plan.cast;   // roles (P1 A1): the script's cast block names the people
  const CR = HL && T.has('crowd'), DR = BL && T.has('dress'), crewOf = A => plan.places?.find(p => p.id === A.state)?.crew;
  let CAST = null; const sp = (id, f) => CAST?.[id] ? CAST[id].name : f;
  const ONE = one && WL && T.has('camera');   // one world (--world one): the spots of one city, one flight (kit/templates/oneworld.js)
  if (one && !ONE) throw new Error('--world one needs the world (or hero) and camera layers');
  if (ONE) oneNorm(plan);   // pantry (P1q): the people are person()s of the Quầy's parts; H2.1's skyline and bank in the worlds
  const SH = { lead: 0, prev: null, ...(WL && T.has('place') ? { place: true } : {}) };
  const dropF = {};
  if (HL) heroNorm(plan);
  const PW = WL ? placeWorlds(plan) : WORLDS, kitOf = s => PW[s]?.built ? null : PW[s]?.kit ?? s;
  // hero1 layer (P1q r3, rank 3): the reel's one hero prop, the hero of its longest still line with an insert (rick: one hero, many
  // close shots); hook layer (rickwhy 01/12: rick opens with 3 shots in 5 s, one a close on the hero): the first line holds it too
  const LF0 = lineFrames(plan, words, fps).lines, stillIns = HL ? plan.lines.filter(l => l.insert !== false && !MOVES[l.action] && l.hero).sort((p, q) => (LF0[q.id][1] - LF0[q.id][0]) - (LF0[p.id][1] - LF0[p.id][0])) : [];
  const HERO1 = (T.has('hero1') || T.has('hook')) && stillIns[0] ? heroOf(stillIns[0].hero) : null, HOOK = HERO1 && T.has('hook') ? plan.lines[0].id : null;
  if (HOOK) plan.lines[0] = { ...plan.lines[0], hero: stillIns[0].hero };
  if (T.has('jobs') && plan.cast?.crowd && plan.cast.crowd !== 'none') plan.cast = { ...plan.cast, crowd: 'uniforms' };   // jobs layer (P1q r3, rank 6): every crowd member in a uniform that reads
  const worldOthers = {};   // hero layer: the people a world holds (its lines' most), so every close shot there frames them too
  for (const l of plan.lines) worldOthers[l.world] = Math.max(worldOthers[l.world] || 0, Math.min(2, l.others || 0));
  const actStart = k => { let j = k; while (j > 0 && plan.lines[j - 1][WL ? 'world' : 'time'] === plan.lines[k][WL ? 'world' : 'time']) j--; return j; }, holdFrom = new Map(), heldBy = {};
  if (ST && HL) plan.lines.forEach((l, k) => (l.stage || []).filter(s => s.with && (s.who === 'lead' || (s.who === 'other' && worldOthers[l.world]))).forEach(s => {
    const n = s.with === 'hero' ? (l.hero ? heroOf(l.hero) : null) : namedProp(s.with);
    if (n && n !== HERO_SIGN && Math.max(...propDims(n)) <= HOLD_MAX[s.hands === 2 ? 2 : 1]) holdFrom.set(n, Math.min(holdFrom.get(n) ?? Infinity, actStart(k))); }));
  const heldAt = (name, l) => holdFrom.has(name) && plan.lines.indexOf(l) >= holdFrom.get(name);
  const held = new Map();
  const knocked = new Map();
  const heroes = [];   // hero layer: [name, x, y, z, yaw, line] the props the lines name (a small one on a crate), placed in their world
  const ws = {};   // world layer: per world { blackoutF, lightF, win }; the lead starts each world at x 0
  const { lines: LF, end } = lineFrames(plan, words, fps);
  const pos = { x: 0, y: -0.6 }, anim = [], direct = [], promises = [], acted = [], actBeats = [], cueRows = [], fxMake = {};
  let blackoutF = null, lightF = null, win = null, winFrom = 0;
  const placed = [];   // [kind, x, y, yaw, line]: each promised prop, beside the lead, alternate sides
  let prevW = null;
  for (const l of plan.lines) {
    if (WL && l.world !== prevW) { pos.x = 0; pos.y = -0.6; prevW = l.world; ws[l.world] ??= {}; }
    const wo = WL ? ws[l.world] : null, Wd = WL ? PW[l.world] : null;
    const action = BL ? actOf(l) : l.action;   // beat layer: a lead that stands acts instead (points at the hero, reacts, claps)
    const [a, b] = LF[l.id], at = [pos.x, pos.y], move = MOVES[action];
    const key = { f: a, clip: action, body: 'adult', pos: [r2(pos.x), pos.y], yaw: BL && action === 'Gest_Point_Once' ? -30 : 0, expr: l.expr };
    if (move) { key.to = [r2(pos.x + move), pos.y]; delete key.yaw; pos.x += move; }
    anim.push(key);
    const hero = HL ? placeHero(l, at, wo, heroes, plan.places?.find(p => p.id === l.world)?.what) : null;
    const blk = ST && l.stage?.length ? blockLine(l, actionFrames(l, words, a, fps), [a, b], { at, other: !RL && worldOthers[l.world] ? [REACT_AT[0][0], r2(-0.6 + REACT_AT[0][1])] : null, hero: hero && hero.at.slice(0, 2), beasts: (wo.beasts ||= {}), crowd: CR && !!crewOf({ state: l.world }), fps, heroName: hero?.name ?? null, heroSize: hero ? [hero.w, hero.d, hero.h] : null, heroHeld: !!hero && heldAt(hero.name, l), heroCloth: !!(hero && resolveProp(hero.name).entry.cloth), heroStand: hero?.stand ?? null, heroZ: hero?.at[2] ?? 0, propOf: w => { const n = namedProp(w); return n && n !== HERO_SIGN ? { name: n, size: propDims(n), cloth: !!resolveProp(n).entry.cloth } : null; } }) : null;
    for (const r of blk?.rows || []) if (r.knock && !key.to && !key.yaw) key.yaw = (Math.sign(r.pts[0][0] - at[0]) || 1) * PERCH.lead_yaw;
    for (const r of blk?.rows || []) if (r.knock) { knocked.set(l.id, r.knock); if (wo.stood?.[hero.name]) wo.stood[hero.name] = { ...hero, at: [...r.landAt, 0], stand: null }; }
    if (blk) { staged.push(...blk.rows.map(r => ({ ...r, world: l.world }))); for (const [id, ks] of Object.entries(blk.keys)) ((stageKeys[l.world] ||= {})[id] ||= []).push(...ks); if (blk.keys.you) anim.push(...blk.keys.you); if (blk.leadTo) [pos.x, pos.y] = blk.leadTo; for (const h of blk.held || []) (heldBy[h.who] ||= []).push({ ...h, line: l.id }); }
    if (hero && heldAt(hero.name, l)) held.set(l.id, hero.name);
    const act = AL ? lineActing(l, words, 'you', fps) : null;
    if (act?.row.skipped) acted.push(act.row);
    else if (AL) {
      const { row, beats, clipStart } = act;
      key.takeover = TAKEOVER; acted.push(row); actBeats.push(...beats);
      const cue = lineCues(l, words, fps, cueRows); cueRows.push(...cue.rows); actBeats.push(...cue.beats); fxMake[l.id] = cue.make;
      if (move || row.clip === action || blk?.keys.you) row.clip = null;
      else if (clipStart - a < 12) key.clip = row.clip;
      else anim.push({ f: Math.min(clipStart, b - 12), clip: row.clip, body: 'adult', pos: [r2(pos.x), pos.y], ...(key.yaw ? { yaw: key.yaw } : {}), takeover: TAKEOVER });
    }
    const subj = move ? [(at[0] + pos.x) / 2, pos.y] : at, shows = l.must_show || [];
    let w = null, p = null;
    for (const m of shows) {
      const f = Math.max(wordFrame(words, l.id, m.word, a, fps), a + 9);   // a change lands inside its own shot, never on the cut
      if (m.kind === 'dark' && blackoutF == null) blackoutF = f;
      if (wo && m.kind === 'dark' && wo.blackoutF == null) wo.blackoutF = f;
      let held = false;   // a light promised again after it came on: it must still read as on (no rise to measure)
      if (m.kind === 'light' && wo) { if (wo.lightF == null) { wo.lightF = f; const x = pos.x + 3.2 <= 11 ? pos.x + 3.2 : pos.x - 3.2; wo.win = [r2(x), ...Wd.lightAt.slice(1)]; } else held = wo.lightF < a; w = wo.win; }
      else if (m.kind === 'light') { if (lightF == null) { lightF = f; win = winSpot(pos.x); winFrom = pos.x; } else held = lightF < a; w = win; }
      if (m.kind === 'prop') { p = [r2(pos.x + (placed.length % 2 ? -1.0 : 1.0)), r2(pos.y - 0.1), 0]; placed.push([m.name, p[0], p[1], 0, l.id]); }
      promises.push({ line: l.id, kind: m.kind, ...(m.word ? { word: m.word, f } : {}), ...(m.kind === 'prop' ? { name: m.name, at: [p[0], p[1], 0], h: PROP_H[m.name] } : {}),
        ...(m.kind === 'light' ? { at: wo ? wo.win : win, ...(held ? { held } : {}) } : {}),
        ...(wo && m.kind === 'dark' ? { src: Wd.practicals, srcR: Wd.srcR ?? 0.7 } : {}), ...(wo && m.kind === 'light' ? { src: [[wo.win[0], wo.win[1], wo.win[2] + 0.2]], srcR: 0.6 } : {}), frames: [a, b] });
    }
    const side = T.has('frame') ? LOOK.SIDE : 0;
    const at0 = promises.filter(q => q.line === l.id && (q.kind === 'dark' || q.kind === 'light') && q.f != null).map(q => q.f), still = at0.length ? Math.min(...at0) - 3 : 0;   // the camera is still by then
    // a clip that bows or turns the head never in a close shot; a line whose lights go out shows them (round 2: a CU on the face
    // in the city kept the neon out of frame, 0.40 % fell where the gate wants 0.5)
    const darkLine = shows.some(m => m.kind === 'dark'), lsz = l.size ?? 'MS';
    if (HL && !move && !shows.some(m => m.kind === 'dark' || m.kind === 'light')) {   // the hero grammar: establish (a world's first line) -> the lead MCU -> insert on the hero
      const first = !wo.seen; wo.seen = true;
      let views = heroShots({ ...l, action }, a, b, at, hero, first, worldOthers[l.world] || 0, MOVE, BL ? SH : null);
      if (blk && (blk.points.some(p => p !== at) || blk.held?.some(h => h.cloth))) views = stageViews(views, blk, a, b, at, SH);
      for (const s of views) {
        if (s.insert && BL) dropF[l.id] = s.a + 12;   // the hero falls into its insert as the glide lands (the drop takes 7 frames)
        if (s.insert) promises.push({ line: l.id, kind: 'prop', ...(s.held ? { name: s.held, at: s.heldAt } : { name: hero.name, at: hero.at, h: hero.h }), frames: [s.a, b] });
        direct.push({ at: { f: s.a }, b: s.b, still: 0, intent: s.intent, why: `${l.id} · ${s.intent} · ${String(l.see || l.text).replace(/'/g, '’').slice(0, 80)}`, cut: 'cut', cam: s.cam });
      }
      continue;
    }
    if (wo) wo.seen = true;
    const lightAt = HL && shows.some(m => m.kind === 'light') ? wo.win : null;   // hero layer: the lead and the lamp that comes on both well inside (round 3: the lamp at the edge read 0.43 %)
    const size = move && ['MCU', 'CU', 'MS'].includes(lsz) ? 'FS' : WL && HIDES_FACE.has(action) && ['MS', 'MCU', 'CU'].includes(lsz) ? 'FS' : WL && darkLine && ['MCU', 'CU'].includes(lsz) ? 'MS' : lsz;
    // world layer: a walk or run is followed (the camera starts on the lead and ends on where the lead stops), never a fixed
    // frame the lead runs out of (round 2 office run: the lead left the frame at WS)
    const track = WL && !HL && move && T.has('camera') && !w && !p ? camera(size, [pos.x, pos.y], { framing, side }) : null;
    // from near the lead's side, aimed 0.6 of the way to the lamp, lens 30: both inside (the lead ~13 deg off the axis, the half width 18 deg)
    // and the lamp 1.56x the area of a lens 24 (round 3: 0.457 % at lens 24 from the middle)
    // hero layer: a walk or run is framed whole from its middle (lens 28: the frame is 0.7 of the distance wide, the path + 1.4 m):
    // the engine starts a walk ~1.3 s late and spreads it over the line, so a camera paced at 1.4 m/s ran ahead and lost the lead
    // for 1 s (round 3 listicle, cutgate C4)
    // beat layer: a walk or run tracked from above (the floor in frame), the next one in a row from eye level
    const up = BL && SH.prev !== 'track high', moveCam = HL && move && !lightAt ? (D => ({ pos: [r2(subj[0] + 0.2 * D), r2(subj[1] - D), up ? (SH.place ? 2.0 : 2.6) : 1.45], aim: [r2(subj[0]), subj[1], up ? (SH.place ? 1.0 : 0.8) : 1.0], lens: 28 }))((move + 1.4) / 0.7) : null;
    if (BL) SH.prev = moveCam ? `track ${up ? 'high' : 'eye'}` : lightAt ? 'light' : size;
    const dl = lightAt ? lightAt[0] - at[0] : 0, cam = moveCam ? moveCam : lightAt && !move ? { pos: [r2(at[0] + 0.12 * dl), r2(at[1] - 5.2), 1.35], aim: [r2(at[0] + 0.6 * dl), 4.0, 1.4], lens: 30 } : camera(size, track ? at : subj, { win: w, prop: p, framing, side });
    direct.push({ at: { f: a }, b, still, ...(track ? { track, trackN: Math.round(move / PACE[l.action] * fps) } : {}), intent: BL ? SH.prev : (T.size ? size : lsz).toLowerCase(),   // no layer: the line's own size, as before (the camera may still frame a walk at FS)
      why: `${l.id} · ${String(l.see || l.text).replace(/'/g, '’').slice(0, 90)}`, cut: 'cut', cam });
  }
  for (const r of staged.filter(q => q.knock)) {
    const k = plan.lines.findIndex(l => l.id === r.line);
    for (const l of plan.lines.slice(k + 1)) { if (l.world !== r.world) break; staged.push({ line: l.id, who: r.who, verb: 'sit', f: LF[l.id][0], auto: true, id: r.id, span: LF[l.id], pts: [r.pts[0]], world: l.world }); }
  }
  for (const r of staged.filter(q => q.knock)) {
    const w = [r.f - COVER.knock.lead, r.land], fig = promises.find(p => p.line === r.line && p.kind === 'figure'), name = heroes.find(q => q[1] === r.knock.at[0] && q[2] === r.knock.at[1] && q[3] === r.knock.at[2])?.[0];
    if (fig) (fig.skip ||= []).push(w);
    if (!name) continue;
    const after = new Set(plan.lines.slice(plan.lines.findIndex(l => l.id === r.line)).filter(l => l.world === r.world).map(l => l.id));
    for (let i = promises.length; i--;) { const q = promises[i]; if (q.kind === 'prop' && q.name === name && after.has(q.line) && q.frames?.[0] > r.f && [r.knock.at, r.landAt].some(p => p && q.at?.[0] === p[0] && q.at?.[1] === p[1])) promises.splice(i, 1); }
    promises.push({ line: r.line, kind: 'prop', name, at: r.knock.at, h: propDims(name)[2], frames: [w[0], r.f] });
  }
  // acts: a run of day lines, then a run of night lines (validate keeps day first)
  const acts = [];
  for (const l of plan.lines) { const s = WL ? l.world : l.time; if (acts.at(-1)?.state !== s) acts.push({ state: s, lines: [], people: 0 }); acts.at(-1).lines.push(l.id); acts.at(-1).people = Math.max(acts.at(-1).people, HL ? Math.min(2, l.others || 0) : WL ? l.people || 0 : 0); if (RL && l.crowd === true && plan.cast.crowd !== 'none') acts.at(-1).crowd = true; }
  acts.forEach((A, i) => { A.frames = [LF[A.lines[0]][0], i + 1 < acts.length ? LF[acts[i + 1].lines[0]][0] - 1 : end]; });
  const CV = ST && T.has('cover') && T.has('camera') && !ONE;
  const whips = AL && BL && !join && !CV ? whipCues(acts.slice(1).map(A => A.frames[0]), cueRows, fps) : new Map();
  // establish and hook layers (P1q r3): views put into the act's shot list (so the place layer's object at the lens, the dressing's
  // keep-out and the flight all see them): every place opens on a wide (EST_F frames, high, the whole set behind the lead) unless
  // its first view is already one (8 m or more from what it looks at); the hook opens the reel on a close of its hero
  for (const A of acts) { if (!T.has('camera')) break;
    const ds = direct.filter(d => d.at.f >= A.frames[0] && d.at.f <= A.frames[1]), d0 = ds[0], end = ds[1]?.at.f ?? A.frames[1] + 1;
    if (!d0 || d0.at.f !== A.frames[0]) continue;
    const lead = anim.find(q => q.f >= A.frames[0] && q.f <= A.frames[1]), k = direct.indexOf(d0);
    if (HOOK && A.lines.includes(HOOK)) { const h = heroes.find(q => q[5] === HOOK && q[0] === HERO1), f1 = A.frames[0] + HOOK_F[0];
      const [w, dp, hh] = h ? propDims(h[0]) : [], cam = h && lead && insertCam({ at: h.slice(1, 4), w, d: dp, h: hh }, lead.pos, MOVE);
      if (cam && end - f1 >= 15) { direct.splice(k, 0, { at: { f: A.frames[0] }, b: f1, still: 0, intent: 'insert hook', why: `${HOOK} · hook: the hero first`, cut: 'cut', cam });
        d0.at = { f: f1 }; continue; } }
    if (!T.has('establish') || d0.track) continue;
    const c = d0.cam, far = Math.hypot(c.pos[0] - c.aim[0], c.pos[1] - c.aim[1]) >= 8, x = lead ? lead.pos[0] : 0;
    if (!far && end - A.frames[0] >= EST_F + 30) { direct.splice(k, 0, { at: { f: A.frames[0] }, b: A.frames[0] + EST_F, still: 0, intent: 'establish', why: `${A.lines[0]} · establish ${A.state}`, cut: 'cut', cam: { pos: [r2(x + 1.2), -9.0, 3.0], aim: [r2(x + 1.2), 3.0, 1.3], lens: 24 } }); d0.at = { f: A.frames[0] + EST_F }; }
  }
  // hero1 layer (P1q r3, rank 3): the reel's one hero prop, the longest insert of at least 2 s (else the longest): built finer, its own light
  const hero1Of = A => { if (!HERO1) return null; if (HOOK && A.lines.includes(HOOK)) return { name: HERO1, frames: [A.frames[0], A.frames[0] + HOOK_F[0]] };
    const q = promises.find(q => q.kind === 'prop' && q.name === HERO1 && A.lines.includes(q.line)); return q ? { name: HERO1, frames: q.frames } : null; };
  const own = A => placed.filter(q => A.lines.includes(q[4])).map(q => q.slice(0, 4)), dressing = T.has('set') ? dress(0, win ? [win[0], winFrom + 0.63 * (win[0] - winFrom)] : []) : [];   // 0.63: where the line from a camera at y -5.5 to the window (y 10.95) crosses the far pavement (y 4.9)
  // pantry layer: the world's rows of a film we made (kit/templates/pantry.js rows), only those whose file is here (film folders are git-ignored)
  const backdrop = A => { const rows = pantry ? filmRows(pantry, A.state).filter(r => fs.existsSync(path.join(ROOT, r.file))).map(({ piece, at, rot, tint }) => ({ piece, at, rot, tint })) : [];
    return rows.length ? { rows, tint: [1, 1, 1] } : null; };
  const knockOf = q => [...knocked.values()].find(K => K.at[0] === q[1] && K.at[1] === q[2] && K.at[2] === q[3]);
  const heroOpt = q => knockOf(q) ? [...q.slice(0, 5), { knock: knockOf(q) }] : BL && dropF[q[5]] != null && !isStand(q[0]) ? [...q.slice(0, 5), { drop: dropF[q[5]] }] : q.slice(0, 5);
  const heldNow = A => new Set(Object.keys(heldBy).map(w => holdOf(A, w)?.name).filter(Boolean));
  const heroesOf = A => [...heroes.filter(q => A.lines.includes(q[5]) && !heldNow(A).has(q[0]) && !(held.has(q[5]) && (q[0] === held.get(q[5]) || isStand(q[0])))).map(heroOpt), ...(FG ? fgOf(A).map(q => [...q.slice(0, 5), { during: q[5] }]) : [])];
  const setOpts = A => WL ? { world: kitOf(A.state) ?? A.state, ...(PW[A.state]?.built ? { place: { ...PW[A.state].built.place, id: PW[A.state].built.slug, module: PW[A.state].built.module } } : {}), ...(heroesOf(A).length ? { heroes: heroesOf(A) } : {}), ...(BL ? { dense: { keep: keepOut(A), seed: 7 + acts.indexOf(A), ...(T.has('fill') ? { fill: true } : {}), ...(DR && (crewOf(A)?.dress.length || ownDress(A)) ? placeDress(A) : {}) } } : {}), ...(WL && T.has('surface') ? { surface: true } : {}), ...(WL && T.has('mood') ? { mood: true } : {}), ...(WL && T.has('clutter') ? { clutter: true } : {}), ...(WL && T.has('tex') ? { tex: true } : {}), ...(WL && T.has('unify') ? { unify: true } : {}), ...(hero1Of(A) ? { hero1: hero1Of(A) } : {}), ...(ws[A.state].blackoutF != null ? { blackoutF: ws[A.state].blackoutF } : {}), ...(ws[A.state].lightF != null ? { lightF: ws[A.state].lightF, win: ws[A.state].win } : {}), ...(own(A).length ? { props: own(A) } : {}) } : ({ state: A.state, ...(A.state === 'night' && blackoutF != null ? { blackoutF } : {}), ...(A.state === 'night' && lightF != null ? { lightF, win } : {}),
    ...(own(A).length || dressing.length ? { props: [...own(A), ...dressing] } : {}) });
  // beat layer: where the dressing never goes in an act: [x, y, r] round the lead's spots, the people beside the lead, each hero and
  // every camera that frames the act (so no camera stands in a prop and nothing stands between it and the lead)
  const keepOut = A => { const inA = d => (d.at?.f ?? d.f) >= A.frames[0] && (d.at?.f ?? d.f) <= A.frames[1], k = [];
    for (const q of anim.filter(inA)) { k.push([q.pos[0], q.pos[1], 0.9]); if (q.to) k.push([(q.pos[0] + q.to[0]) / 2, q.pos[1], 0.9 + Math.abs(q.to[0] - q.pos[0]) / 2], [q.to[0], q.to[1], 0.9]); }
    if (A.people) for (const [x, dy] of REACT_AT) k.push([x, r2(-0.6 + dy), 0.7]);
    for (const q of placeCrowd(A)) k.push([...q.at, 0.7]);
    if (RL) for (const keys of Object.values(rolePeople(A).anim)) for (const q of keys) {   // every spot and every walked path of the roles and the crowd
      k.push([q.pos[0], q.pos[1], 0.7]); if (q.to) { const d = Math.hypot(q.to[0] - q.pos[0], q.to[1] - q.pos[1]); for (let u = 0.8; u < d; u += 0.8) k.push([q.pos[0] + (q.to[0] - q.pos[0]) * u / d, q.pos[1] + (q.to[1] - q.pos[1]) * u / d, 0.7]); } }
    for (const q of heroes.filter(q => A.lines.includes(q[5]))) { const [w, d] = propDims(q[0]); k.push([q[1], q[2], 0.4 + Math.max(w, d) / 2]); }
    for (const d of direct.filter(inA)) { k.push([d.cam.pos[0], d.cam.pos[1], 0.8]); if (d.track) k.push([d.track.pos[0], d.track.pos[1], 0.8]); }
    for (const d of direct.filter(e => inA(e) && e.intent === 'stage')) { const [p, q] = [d.cam.pos, d.cam.aim], L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let u = SIGHT.step; u < L; u += SIGHT.step) k.push([p[0] + (q[0] - p[0]) * u / L, p[1] + (q[1] - p[1]) * u / L, SIGHT.r]); }
    if (FG) for (const q of fgOf(A)) { const [w, d] = propDims(q[0]); k.push([q[1], q[2], 0.3 + Math.max(w, d) / 2]); }
    return k.map(v => v.map(r2)); };
  // place layer (world r2): each shot of the act gets an object at the lens, a third of the way to what it looks at (0.9-1.6 m), its
  // inner edge at 0.55 of the frame's half width on one side (the side away from the people beside the lead), never on another
  // shot's line to its subject nor within 0.7 m of a camera of the act; an insert keeps its hero as its near layer
  const fgMemo = new Map();
  const fgOf = A => { if (fgMemo.has(A)) return fgMemo.get(A);
    const inA = d => d.at.f >= A.frames[0] && d.at.f <= A.frames[1], ds = direct.filter(inA), out = [], list = (CLT ? FG_WORLD : FG_PROPS)[kitOf(A.state)] || FG_PROPS.city, INS = CLT ? INSERT_WORLD : INSERT_FG, SILL = CLT ? SILL_WORLD : SILL_FG;
    // what stands where and when: every actor's keys (held to its next key), the act's heroes all through it
    const keyed = Object.entries({ you: anim, ...(extras(A).anim || {}) }).flatMap(([id, ks]) => [...ks].sort((p, q) => p.f - q.f).flatMap((q, i, a) => [q.pos, q.to].filter(Boolean).map(p => ({ p, f0: q.f, f1: a[i + 1]?.f ?? A.frames[1], crowd: /^c\d+$/.test(id) }))));
    const busy = [...keyed, ...heroes.filter(q => A.lines.includes(q[5])).map(q => ({ p: [q[1], q[2]], f0: A.frames[0], f1: A.frames[1] }))];
    ds.forEach((d, k) => {
      if (d.intent === 'establish') return;   // a high wide: an object at its lens would fill it (a tree's crown at 3 m)
      if (d.intent === 'stage') return;
      const ins = /insert|macro/.test(d.intent || '');   // an insert: the object stands half way to the hero
      const win = [d.at.f, ds[k + 1]?.at.f ?? A.frames[1] + 1];
      // the camera's pose at share h of the shot (PLACE_MOVE: the push and the orbit, LOOK.flight): placed for the middle, kept clear at the start,
      // the middle and the end (a near object sweeps across the frame as the camera orbits)
      const Q = d.cam.aim, P0 = d.cam.pos, poseAt = h => { if (d.still || d.track) return P0; const m = [0, 1, 2].map(i => P0[i] + (Q[i] - P0[i]) * PLACE_MOVE.push * h), ang = (k % 2 ? 1 : -1) * PLACE_MOVE.arc * h * Math.PI / 180;
        return [Q[0] + (m[0] - Q[0]) * Math.cos(ang) - (m[1] - Q[1]) * Math.sin(ang), Q[1] + (m[0] - Q[0]) * Math.sin(ang) + (m[1] - Q[1]) * Math.cos(ang), m[2]]; };
      const P = poseAt(0.5), poses = [poseAt(0), P, poseAt(1)], D = Math.hypot(Q[0] - P[0], Q[1] - P[1]); if (D < (ins ? 0.6 : 1.2)) return;
      const u = [(Q[0] - P[0]) / D, (Q[1] - P[1]) / D], r = [u[1], -u[0]], t0 = ins ? 0.45 * D : Math.min(1.3, Math.max(0.8, D / 3.5)), th = 18 / (d.cam.lens || 35) * (9 / 16);
      const name = ins ? INS[kitOf(A.state)] || 'care-home/lamp-round-floor' : list[k % list.length], [w, dp] = propDims(name), rad = Math.max(w, dp) / 2;
      const sides = A.people ? [-1, 1] : k % 2 ? [1, -1] : [-1, 1];
      for (const [sd, t] of sides.flatMap(x => ins ? [[x, t0], [x, t0 * 0.7]] : [[x, t0], [x, t0 * 0.75], [x, t0 * 1.3]])) {
        const off = sd * 0.6 * th * t, at = [r2(P[0] + u[0] * t + r[0] * off), r2(P[1] + u[1] * t + r[1] * off)];
        // shown only through its own shot (a cut on each side): only that shot's people and heroes can stand in its way
        // and never in front of a person or a hero on screen: their bearings from the lens stay apart by both half widths
        const bear = (C, p) => { const e = Math.hypot(Q[0] - C[0], Q[1] - C[1]), uu = [(Q[0] - C[0]) / e, (Q[1] - C[1]) / e], v = [p[0] - C[0], p[1] - C[1]], al = v[0] * uu[0] + v[1] * uu[1];
          return al > 0.2 ? [(v[0] * uu[1] - v[1] * uu[0]) / al, al] : null; };
        const apart = (C, p) => { const a = bear(C, at), b = bear(C, p); return !a || !b || Math.abs(a[0] - b[0]) > 0.5 * rad / a[1] + 0.2 / b[1]; };
        const clear = busy.every(b => b.f1 < win[0] || b.f0 >= win[1] || (Math.hypot(at[0] - b.p[0], at[1] - b.p[1]) > rad + 0.3 && (b.crowd || poses.every(C => apart(C, b.p)))));
        if (clear) { out.push([name, at[0], at[1], 0, r2(Math.atan2(-u[0], u[1]) * 180 / Math.PI), win]); break; }
      }
      if (ins || out.at(-1)?.[5] === win) return;
      // else a low wide one across the frame's bottom (a sill: a railing, a chair back, a barrier), its top a fifth of the way up the
      // frame, under every shoulder on screen (rick's foreground table and railings)
      const sill = SILL[kitOf(A.state)] || 'street/construction-barrier', sh = propDims(sill)[2], tv = 18 / (d.cam.lens || 35), Z = P[2];
      const pitch = Math.atan2(Q[2] - Z, D), den = Math.tan(0.6 * Math.atan(tv) - pitch), ts = den > 0.05 ? (Z - sh) / den : -1;
      if (!(ts > 0.5 && ts < 0.55 * D)) return;
      const at = [r2(P[0] + u[0] * ts + r[0] * 0.25 * th * ts), r2(P[1] + u[1] * ts + r[1] * 0.25 * th * ts)], top = (sh - Z) / ts;
      const under = busy.every(b => b.f1 < win[0] || b.f0 >= win[1] || b.crowd || (Math.hypot(at[0] - b.p[0], at[1] - b.p[1]) > propDims(sill)[0] / 2 + 0.3
        && (1.15 - Z) / Math.max(0.3, (b.p[0] - P[0]) * u[0] + (b.p[1] - P[1]) * u[1]) > top + 0.04));
      if (under) out.push([sill, at[0], at[1], 0, r2(Math.atan2(-u[0], u[1]) * 180 / Math.PI), win]);
    });
    fgMemo.set(A, out); return out; };
  // the camera: a cut a line (the street), or one flight through the act (h2 camera layer); `b`, `still` are only for the flight
  const crowdInView = (A, ds) => {
    const rows = staged.filter(r => r.who === 'crowd' && !r.skipped && A.lines.includes(r.line)), pts = placeCrowd(A).map(q => q.at);
    if (!rows.length || !pts.length) return ds;
    let out = ds;
    for (const r of rows) {
      const e = out.find(d => d.at.f <= r.f && r.f < d.b), lead = (anim.filter(q => q.f <= r.f).at(-1) || anim[0]).pos;
      if (!e || inShot(e.cam, [lead, ...pts])) continue;
      const w0 = Math.max(e.at.f, r.f - STAGE_LEAD_F), w1 = Math.min(e.b, r.f + CROWD_HOLD_F), cam = stageCam([lead, ...pts], lead[1], []);
      out = out.flatMap(d => d !== e ? [d] : [...(w0 > d.at.f ? [{ ...d, b: w0 }] : []), { at: { f: w0 }, b: w1, still: 0, intent: 'stage', why: `${r.line} · stage · the crowd ${r.verb}`, cut: 'cut', cam }, ...(d.b > w1 ? [{ ...d, at: { f: w1 } }] : [])]);
    }
    return out; };
  const cams = A => { const inA = d => d.at.f >= A.frames[0] && d.at.f <= A.frames[1], ds = ST ? crowdInView(A, direct.filter(inA)) : direct.filter(inA);
    if (!T.has('camera')) return ds.map(({ b, still, track, trackN, ...d }) => d);
    const legs = ds.map(d => ({ a: d.at.f, b: Math.min(d.b, A.frames[1] + 1), cam: d.cam, still: d.still, ...(d.track ? { track: d.track, trackN: d.trackN } : {}) }));
    const fl = LOOK.flight(legs, A.frames[0], A.frames[1], MOVE);
    return dof ? fl.map(e => ({ ...e, dof: DOFS[dof] })) : fl; };
  const emSeen = new Set(), markSeen = new Set();
  const actData = (A, i) => { if (!EM) return actData0(A, i);
    const E = addEmanata(actData0(A, i), staged.filter(r => A.lines.includes(r.line)));
    if (!emSeen.has(A)) { emSeen.add(A); emRows.push(...E.rows.map(r => ({ ...r, act: A.state }))); } return E.data; };
  const actData0 = (A, i) => {
    const inA = x => x.f >= A.frames[0] && x.f <= A.frames[1], an = anim.filter(inA), first = an[0];
    return { title: `${slug} ${A.state}`, name: A.state, fps, glasses: false, style: 'kaiships', directDrift: 0.07, frames: A.frames,
      show: [i ? (CV ? { from: A.frames[0], dissolve: 0 } : join ? { from: A.frames[0], dissolve: JOINS[join] } : BL ? { from: A.frames[0], whip: 8, dir: i % 2 ? -1 : 1, snap: true } : { from: A.frames[0], dissolve: WL ? 10 : 0 }) : { from: 0 }], set: WL ? `world-${A.state}` : `street-${A.state}`, setModule: WL ? '/styles/stick-man/kit/sets/worlds.js' : '/styles/stick-man/kit/sets/street.js', setOpts: setOpts(A),
      ...(PL && backdrop(A) ? { backdrop: backdrop(A) } : {}),
      lines: A.lines, cast: { you: { spec: sp('you', plan.lead), at: first.pos, yaw: 0, expr: 'neutral', focus: 'camera', lead: true }, ...worn(extras(A).cast) },
      anim: swapped(withStage(A, { you: an, ...extras(A).anim }, extras(A).cast)), beats: [...actBeats.filter(q => A.lines.includes(q.line)), ...(AL ? talkOf(A) : []), ...[whips.get(A.frames[0])].filter(Boolean)], overlays: [], ...(AL ? { headMarks: 'bold', talkMix: 'viseme' } : {}), make: { world: { kind: 'ao_anim', prop: 'world' }, ...Object.assign({}, ...A.lines.map(x => fxMake[x])), ...beastsOf(A), ...clothsOf(A) }, direct: cams(A), ...(captions && !i ? { captions: { mode: captions } } : {}) };
  };
  const coverData = (A, i) => { const D = actData(A, i); if (!CV) return D;
    const direct = coverFlight(D, staged, { base: D.direct, hook: i ? null : plan.lines[0].id }), keep = coverKeep(direct), M = EM ? seenMarks({ ...D, direct }) : { data: D, moved: [], dropped: [] };
    if (EM && !markSeen.has(A)) { markSeen.add(A); for (const r of emRows.filter(q => q.mark && q.act === A.state)) { const m = M.moved.find(q => q.who === r.who && q.f === r.f && q.mark === r.mark), d = M.dropped.find(q => q.who === r.who && q.f === r.f && q.mark === r.mark); if (m) r.moved_to = m.to; if (d) r.dropped = 'not in view'; } }
    return { ...D, beats: M.data.beats, direct, ...(D.setOpts?.dense ? { setOpts: { ...D.setOpts, dense: { ...D.setOpts.dense, keep: [...D.setOpts.dense.keep, ...keep] } } } : {}) }; };
  const worn = cast => WORN && cast.p1 ? { ...cast, p1: { ...cast.p1, spec: WORN } } : cast;
  const actAt = id => acts.findIndex(B => B.lines.includes(id)), holdOf = (A, who) => (heldBy[who] || []).filter(h => actAt(h.line) <= acts.indexOf(A)).at(-1);
  const holding = (A, out) => { for (const who of Object.keys(heldBy)) { const h = holdOf(A, who); if (h && out[who]?.length) { const ks = [...out[who]].sort((p, q) => p.f - q.f); ks[0] = { ...ks[0], props: h.props }; out[who] = ks; } } return out; };
  const withStage = (A, anims, cast) => { const K = stageKeys[A.state]; if (!K) return holding(A, { ...anims });
    const out = { ...anims };
    if (K.p1 && out.p1) out.p1 = [...out.p1, ...K.p1.map(k => ({ ...k, pos: cast.p1.at, ...(k.to ? {} : { yaw: k.yaw || cast.p1.yaw }) }))].sort((p, q) => p.f - q.f);
    if (K.crowd) for (const id of Object.keys(out).filter(i => /^x\d+[wk]\d+$/.test(i))) out[id] = [...out[id], ...K.crowd.map(k => ({ ...k, pos: cast[id].at, yaw: cast[id].yaw }))].sort((p, q) => p.f - q.f);
    return holding(A, out); };
  const clothsOf = A => { const cast = { you: true, ...extras(A).cast }; return Object.fromEntries(Object.keys(heldBy).map(w => holdOf(A, w)).filter(h => h?.cloth && cast[h.who]).map(h => [`cloth_${h.who}`, { kind: 'heldCloth', who: h.who, prop: h.name, from: A.frames[0], to: A.frames[1] }])); };
  const beastsOf = A => Object.fromEntries(Object.entries(ws[A.state]?.beasts || {}).map(([sp, m]) => [`creature_${sp}`, { kind: 'creature', species: sp, keys: m.keys, charge: m.charge, from: A.frames[0], to: A.frames[1], ...(m.lifts ? { lift: m.lifts, sit: m.sit.map(([a, b]) => [a, Math.min(b, A.frames[1] + 30)]), swipe: m.swipe, face: m.face } : {}) }]));
  const talkOf = A => plan.lines.filter(l => A.lines.includes(l.id)).flatMap(l => talkBeats(l, words, Object.keys(extras(A).cast)));
  // roles layer: each person's keys with its stand-in clips (castOf's swap), once the cast is picked
  const swapped = anims => Object.fromEntries(Object.entries(anims).map(([id, keys]) => { const sw = CAST?.[id]?.swap; return [id, sw ? keys.map(k => sw[k.clip] ? { ...k, clip: sw[k.clip] } : k) : keys]; }));
  const beasts = Object.values(ws).some(w => Object.keys(w.beasts || {}).length), WORN = ST && !RL && typeof plan.wear === 'string' && Object.hasOwn(WEAR, plan.wear) ? WEAR[plan.wear].spec : null;
  const head = `// ${slug}: made by tools/run/oneline.mjs from one line; the plan is oneline.json. Regenerate, do not hand-edit.\n${AL ? "import '/styles/stick-man/engine/facestyles/s2expr.js';\n" : ''}${beasts ? "import '/styles/stick-man/kit/fx/creature.js';\n" : ''}${EM && staged.some(r => !r.skipped && ['run', 'charge'].includes(r.verb)) ? "import '/styles/stick-man/kit/fx/speedlines.js';\n" : ''}${WORN ? "import '/styles/stick-man/kit/cast/rolewear.js';\n" : ''}${Object.values(heldBy).flat().some(h => h.cloth) ? "import '/styles/stick-man/kit/fx/heldcloth.js';\n" : ''}${Object.values(heldBy).flat().some(h => !h.cloth) ? `import { holdable } from '/styles/stick-man/kit/cast/hold.js';\nawait holdable(${JSON.stringify([...new Set(Object.values(heldBy).flat().filter(h => !h.cloth).map(h => h.name))])});\n` : ''}`;
  // extras: other people in the world (the plan's people), behind and beside the lead, idling or talking in pairs
  const extras = A => { if (HL) return withCrowd(A, reactors(A)); const n = Math.min(A.people || 0, EXTRAS.length), cast = {}, anim = {}, others = SPECS.filter(x => x !== plan.lead);
    for (let k = 0; k < n; k++) { const [x, y, yaw] = EXTRAS[k], id = `p${k + 1}`; cast[id] = { spec: sp(id, others[k % others.length]), at: [x, y], yaw, expr: 'neutral' };
      anim[id] = [{ f: A.frames[0], clip: k % 2 ? 'Gest_Talk_Loop' : 'Idle_Stand_Loop', body: 'adult', pos: [x, y], yaw, expr: k % 2 ? 'happy' : 'neutral' }]; }
    return { cast, anim }; };
  const leadSpan = A => { const xs = anim.filter(q => q.f >= A.frames[0] && q.f <= A.frames[1]).flatMap(q => [q.pos[0], ...(q.to ? [q.to[0]] : [])]); return xs.length ? [Math.min(...xs), Math.max(...xs)] : [0, 0]; };
  const crowdMemo = new Map(), crowdRole = {};
  const placeCrowd = A => { if (!CR || !crewOf(A)) return []; if (crowdMemo.has(A)) return crowdMemo.get(A);
    const keep = [...heroes.filter(q => A.lines.includes(q[5])).map(q => [q[1], q[2], Math.max(...propDims(q[0]).slice(0, 2)) / 2]),
      ...direct.filter(d => d.at.f >= A.frames[0] && d.at.f <= A.frames[1]).map(d => [d.cam.pos[0], d.cam.pos[1], 0.8]), ...(A.people ? REACT_AT.map(([x, dy]) => [x, r2(-0.6 + dy), 0.5]) : [])];
    const out = crowdSpots(crewOf(A), `x${plan.places.findIndex(p => p.id === A.state) + 1}`, { span: leadSpan(A), keep });
    for (const q of out) crowdRole[q.id] = q.role;
    crowdMemo.set(A, out); return out; };
  const withCrowd = (A, { cast, anim: an }) => { const L = plan.lines.filter(l => A.lines.includes(l.id));
    placeCrowd(A).forEach((q, k) => { cast[q.id] = { spec: sp(q.id, 'everyman'), at: q.at, yaw: q.yaw, expr: 'neutral' }; an[q.id] = crowdKeys(q, k, L, LF, reactTo); });
    return { cast, anim: an }; };
  const ownDress = A => { const built = PW[A.state]?.built; return built ? placeDressOf(built.place?.words, plan.places?.find(p => p.id === A.state)?.what) : null; };
  const placeDress = A => { const [x0, x1] = leadSpan(A), built = PW[A.state]?.built, mid = (x0 + x1) / 2, R = ownDress(A), crew = crewOf(A);
    return { ...(crew?.dress.length ? { list: dressList(crew) } : {}), xs: [r2(x0 - 5), r2(x1 + 5)], ...(built ? { backY: BUILT_BACK_Y } : {}),
      ...(R ? { against: R.against.map(a => ({ ...a, x: r2(mid + a.dx) })), from: r2(Math.min(...anim.filter(q => q.f >= A.frames[0] && q.f <= A.frames[1]).map(q => q.pos[1]), -0.6)) } : {}) }; };
  // hero layer: the people the line implies stand just behind the lead's right shoulder, faces to the camera, and react to each line
  const reactors = A => { if (RL) return rolePeople(A); const cast = {}, anim = {}, others = SPECS.filter(x => x !== plan.lead), y0 = -0.6, named = RL ? actRoles(plan, A) : null;
    for (let k = 0; k < Math.min(RL ? named.length : A.people || 0, REACT_AT.length); k++) { const [x, dy, yaw] = REACT_AT[k], id = RL ? named[k] : `p${k + 1}`, at = [x, r2(y0 + dy)];
      cast[id] = { spec: sp(id, others[k % others.length]), at, yaw, expr: 'neutral' };
      anim[id] = plan.lines.filter(l => A.lines.includes(l.id)).map(l => { const [clip, expr] = reactTo(l.expr); return { f: LF[l.id][0], clip, body: 'adult', pos: at, yaw, expr }; }); }
    if (RL && A.crowd) crowdOf(plan).forEach(({ id, at, yaw }, k) => { cast[id] = { spec: sp(id, others[k % others.length]), at, yaw, expr: 'neutral' };   // the crowd: further back, reacting a beat behind or chatting
      anim[id] = plan.lines.filter(l => A.lines.includes(l.id)).map((l, i) => { const [clip, expr] = k % 2 ? ['Gest_Talk_Loop', 'happy'] : reactTo(l.expr); return { f: LF[l.id][0] + (i ? 6 * (k % 3) : 0), clip, body: 'adult', pos: at, yaw, expr }; }); });
    return { cast, anim }; };
  // roles layer, round 1 (P1 A1 r1): a named role stands beside the lead only round the lines that name it (it walks in from the
  // side ENTER_F frames before its line and walks out on the first line that no longer names it); the crowd is CROWD_STAND
  // standers (reacting a beat behind, or chatting) and CROWD_WALK walkers crossing behind the lead through the whole act
  const rolePeople = A => {
    const leadKeys = anim.filter(q => q.f >= A.frames[0] && q.f <= A.frames[1]), cast = {}, moves = {}, L = plan.lines.filter(l => A.lines.includes(l.id)), y0 = -0.6, key = (f, clip, pos, extra = {}) => ({ f, clip, body: 'adult', pos, ...extra });
    actRoles(plan, A).forEach((id, k) => {
      const [x, dy, yaw] = REACT_AT[k], at = [x, r2(y0 + dy)], off = [r2(Math.max(x, 0.75) + ENTER_M + 0.6 * k), at[1]], on = L.map(l => (l.with || []).includes(id)), keys = [];
      let here = on[0];
      if (!here) keys.push(key(A.frames[0], 'Idle_Stand_Loop', off, { yaw: k ? 90 : -90, expr: 'neutral' }));
      L.forEach((l, i) => {
        const f = LF[l.id][0];
        if (on[i] && !here) { const fe = Math.max(A.frames[0] + 1, f - ENTER_F, keys.at(-1).f + 1); keys.push(key(fe, 'Move_Walk_Fwd_Loop', off, { to: at, expr: 'neutral' })); here = true; }
        if (on[i]) { const [clip, expr] = reactTo(l.expr); keys.push(key(Math.max(f, (keys.at(-1)?.clip === 'Move_Walk_Fwd_Loop' ? keys.at(-1).f + ENTER_F : -1)), clip, at, { yaw, expr })); }
        else if (here) { keys.push(key(Math.max(f, keys.at(-1).f + 1), 'Move_Walk_Fwd_Loop', at, { to: off, expr: 'neutral' })); here = false; }
      });
      cast[id] = { spec: sp(id, 'everyman'), at: keys[0].pos, yaw: keys[0].yaw ?? yaw, expr: 'neutral' }; moves[id] = keys;
    });
    if (!A.crowd) return { cast, anim: moves };
    const leadX = (() => { const ks = []; for (const q of leadKeys) ks.push(q.pos[0], ...(q.to ? [q.to[0]] : [])); return ks.length ? (Math.min(...ks) + Math.max(...ks)) / 2 : 0; })();
    const heroLeft = Math.min(Infinity, ...heroes.filter(q => A.lines.includes(q[5])).map(q => q[1] - propDims(q[0])[0] / 2));
    crowdOf(plan).forEach(({ id, at: at0, yaw }, k) => {
      const at = at0[0] < 0 && heroLeft < at0[0] + 0.6 ? [r2(heroLeft - 0.6 - (at0[0] > -3 ? 0 : 0.8)), at0[1]] : at0;
      cast[id] = { spec: sp(id, 'everyman'), at, yaw, expr: 'neutral' };
      moves[id] = L.map((l, i) => { const [clip, expr] = k % 2 ? ['Gest_Talk_Loop', 'happy'] : reactTo(l.expr); return key(LF[l.id][0] + (i ? 6 * (k % 3) : 0), clip, at, { yaw, expr }); });
    });
    const D = Math.min(16, Math.max(6, 1.25 * (A.frames[1] - A.frames[0]) / fps));
    // a walker's lane passes behind the act's heroes (a hero as deep as a car reached y 2.1 and a walker went through it, round 1)
    const heroBack = Math.max(-Infinity, ...heroes.filter(q => A.lines.includes(q[5])).map(q => q[2] + propDims(q[0])[1] / 2));
    walkersOf(plan).forEach(({ id, lane, dir, phase }) => {
      const y = Math.max(lane, heroBack + 0.5 + (lane - CROWD_WALK[0][0])), from = [r2(leadX + dir * (-D / 2 + phase * D * 0.5)), r2(y)], to = [r2(from[0] + dir * D), r2(y)];
      cast[id] = { spec: sp(id, 'everyman'), at: from, yaw: dir > 0 ? -90 : 90, expr: 'neutral' };
      moves[id] = [key(A.frames[0], 'Move_Walk_Fwd_Loop', from, { to, expr: id.endsWith('1') || id.endsWith('3') ? 'happy' : 'neutral' })];
    });
    return { cast, anim: moves };
  };
  const look = A => PW[A.state]?.built ? `...${JSON.stringify(LOOK.LOOKS[PW[A.state].time])}` : `...LOOKS.${kitOf(A.state)}`, LOOKS_FROM = WL ? '/styles/stick-man/kit/templates/worlds.js' : T.has('light') ? '/styles/stick-man/looks/ricksclips.js' : '/styles/stick-man/kit/sets/street.js';
  // one world: the spot runs above (each built in its own frame) laid side by side along x, grouped into at most two acts, each
  // one flight through its spots with a flyCam hop (out of the spot, over the city, into the next) at every spot change
  let OUT = acts, outData = coverData;
  if (ONE) {
    const X = (link && link !== 'portal' ? OW.layoutCity : OW.layout)(acts.map(A => A.state)), xOf = id => X[acts.findIndex(A => A.lines.includes(id))], sh = (p, x) => p && [r2(p[0] + x), ...p.slice(1)];
    for (const q of promises) { const x = xOf(q.line); if (q.at) q.at = sh(q.at, x); if (q.src) q.src = q.src.map(s => sh(s, x)); }
    OUT = OW.actGroups(acts).map(g => ({ state: plan.world, runs: g.map(i => acts[i]), xs: g.map(i => X[i]), lines: g.flatMap(i => acts[i].lines), frames: [acts[g[0]].frames[0], acts[g.at(-1)].frames[1]] }));
    outData = (M, gi) => {
      const ds = M.runs.map(A => actData(A, acts.indexOf(A))), x = M.xs, anim = { you: [] }, cast = {};
      ds.forEach((d, k) => { for (const [id, keys] of Object.entries(d.anim)) {
        const nid = id === 'you' ? id : `${id}s${acts.indexOf(M.runs[k]) + 1}`;   // a spot's people are its own
        (anim[nid] ||= []).push(...keys.map(q => ({ ...q, pos: sh(q.pos, x[k]), ...(q.to ? { to: sh(q.to, x[k]) } : {}) })));
        cast[nid] = { ...d.cast[id], spec: sp(nid, d.cast[id].spec), at: sh(d.cast[id].at, x[k]) }; } });
      const cams = new Map(ds.flatMap((d, k) => d.direct.map(e => [e.at.f, { ...e, cam: { ...e.cam, pos: sh(e.cam.pos, x[k]), aim: sh(e.cam.aim, x[k]) } }])));
      const doors = [];
      const EASE = { both: u => u * u * (3 - 2 * u), in: u => u * u, out: u => 1 - (1 - u) * (1 - u) };   // in: leaves at rest, ends fast (into the dark); out: the reverse
      const ease = (fine, f0, n, S, k = 'both') => { for (let f = f0; f <= f0 + n; f++) { const u = (f - f0) / n, e = fine[Math.round(EASE[k](u) * n * S)]; cams.set(f, { ...e, at: { f } }); } };
      for (let k = 1; k < M.runs.length; k++) {   // the hop into spot k
        const aB = M.runs[k].frames[0], wa = M.runs[k - 1].state, wb = M.runs[k].state, long = link && OW.linkOf(link, wa, wb) === 'street' ? 1.25 : 1;
        const f0 = Math.max(aB - Math.round(OW.HOP.pre * long), M.runs[k - 1].frames[0] + 8), f1 = Math.min(aB + Math.round(OW.HOP.post * long), M.runs[k].frames[1] - 8);
        if (f1 - f0 < 10 || !cams.has(f0) || !cams.has(f1)) continue;
        // a street hop too short for the avenue between the spots (over 2 m a frame on average, 3 at the eased peak, reads as a whip): a doorway instead
        const how = link && OW.linkOf(link, wa, wb) === 'street' && OW.streetLength(cams.get(f0).cam, cams.get(f1).cam, x[k - 1], x[k], wa, wb) / (f1 - f0) > 2.0 ? 'portal' : link && OW.linkOf(link, wa, wb);
        if (how === 'portal' && aB - f0 >= 8 && f1 - aB >= 8) {   // out through a dark doorway, the cut inside the dark, in through the next one
          const [wo, wi] = OW.portalWaypoints(cams.get(f0).cam, cams.get(f1).cam, x[k - 1], x[k], wa, wb, f0, aB, f1), S = 10;
          ease(flyCam(wo.map(w => ({ ...w, f: (w.f - f0) * S })), 0, (aB - 1 - f0) * S, { intent: 'portal', why: `one world: out of the ${wa} through a dark doorway` }), f0, aB - 1 - f0, S, 'in');
          ease(flyCam(wi.map(w => ({ ...w, f: (w.f - aB) * S })), 0, (f1 - aB) * S, { intent: 'portal', why: `one world: into the ${wb} through a dark doorway` }), aB, f1 - aB, S, 'out');
          doors.push({ world: wa, x: x[k - 1], kind: 'out' }, { world: wb, x: x[k], kind: 'in' }); continue;
        }
        if (how === 'street') { const S = 10, n = f1 - f0; ease(flyCam(OW.streetWaypoints(cams.get(f0).cam, cams.get(f1).cam, x[k - 1], x[k], wa, wb, 0, n * S), 0, n * S, { intent: 'hop', why: `one world: along the avenue to the ${wb}` }), f0, n, S); continue; }
        // flown on a 10x finer clock and read through an ease in and out: the hop leaves and lands at rest (round A1: a CU that
        // started the hop at full speed read as a hard cut)
        const S = 10, n = f1 - f0, fine = flyCam(OW.hopWaypoints(cams.get(f0).cam, cams.get(f1).cam, 0, n * S), 0, n * S, { intent: 'hop', why: `one world: the camera flies to the ${M.runs[k].state}` });
        for (let f = f0; f <= f1; f++) { const u = (f - f0) / n, e = fine[Math.round((u * u * (3 - 2 * u)) * n * S)]; cams.set(f, { ...e, at: { f } }); }
      }
      const { backdrop: _b, ...d0 } = ds[0];
      return { ...d0, title: `${slug} one ${plan.world}`, name: plan.world, frames: M.frames, show: [gi ? { from: M.frames[0], dissolve: 0 } : { from: 0 }],
        set: 'world-one', setModule: '/styles/stick-man/kit/sets/oneworld.js', lines: M.lines, cast, anim, beats: ds.flatMap((d, k) => d.beats.map(b => b.who && b.who !== 'you' ? { ...b, who: `${b.who}s${acts.indexOf(M.runs[k]) + 1}` } : b)),
        setOpts: { sky: plan.world, ...(T.has('surface') ? { surface: true } : {}), ...(T.has('mood') ? { mood: true } : {}),
          spots: ds.map((d, k) => { const { surface: _s, mood: _m, ...so } = d.setOpts, w = M.runs[k].state;   // a doorway's path stays clear of the dressing
            if (so.dense && doors.some(q => q.kind === 'out' && q.world === w && q.x === x[k])) { const [dx, dy] = OW.DOOR[w].out; so.dense = { ...so.dense, keep: [...so.dense.keep, ...[1.2, 3.4, 5.6, 7.8].map(d => [dx, r2(dy - d), 1.5])] }; }
            return { ...so, x: x[k], from: M.runs[k].frames[0] }; }),
          ...(doors.length ? { doors } : {}), ...(link && link !== 'portal' ? { city: true } : {}) },
        ...(link && LOOKS_MOOD[plan.world]?.haze ? { haze: { ...LOOKS_MOOD[plan.world].haze, near: LOOKS_MOOD[plan.world].haze.near * 2, far: LOOKS_MOOD[plan.world].haze.far * 2.5 } } : {}),
        direct: [...cams.values()].sort((a, b) => a.at.f - b.at.f) };
    };
  }
  const files = {};
  // cast layer (pantry): every person of the film, picked once over all its acts' clips, defined in each reel file (person() takes the same definition twice)
  if (CL) CAST = castOf(plan, OUT.flatMap((A, i) => Object.entries(outData(A, i).anim)), RL ? roleById(plan, acts, ONE) : null, { stand: RL });
  if (CR) { const ex = OUT.flatMap((A, i) => Object.entries(outData(A, i).anim)).filter(([id]) => crowdRole[id]); if (ex.length) CAST = { ...CAST, ...crowdCast(ex, crowdRole, standIns) }; }
  const people = CAST ? personHead(CAST) : '';
  const act = (A, i) => JSON.stringify(outData(A, i), null, 1).replace(/^\{/, `{\n ${look(A)},`);
  const LOOKS_IMPORT = WL && T.has('mood') ? (T.has('unify') ? 'LOOKS_ONE as LOOKS' : T.has('palette') ? 'LOOKS_FILM as LOOKS' : 'LOOKS_MOOD as LOOKS') : 'LOOKS';   // unify layer (P1q A/B): one palette for every place   // palette layer (P1q r3): one film palette over the mood worlds   // mood layer (round 5): a strong key, a rim, lens blur on close shots
  files['reel.js'] = `${head}import '/styles/stick-man/kit/fx/make.js';\nimport { ${LOOKS_IMPORT} } from '${LOOKS_FROM}';\n${people}export const CUTS = ${JSON.stringify([...plan.lines.map(l => LF[l.id][0]), end])};\nexport default ${act(OUT[0], 0)};\n`;
  // palette layer (P1q r3, rank 5 "worldbuilding"): the reel's world bible, what every place shares and how each is lit
  if (WL && T.has('palette')) files['bible.json'] = JSON.stringify({ title: plan.title, era: [...new Set((plan.places || []).map(p => p.era))].join('; ') || null, architecture: (plan.places || []).map(p => p.what).join('; ') || null,
    palette: { shade: FILM.shade, lit: FILM.lit, haze: FILM.haze, accent: 'warm practicals (lamps, fires, neon) in every place' }, hero: HERO1, places: acts.map(A => ({ place: A.state, about: PW[A.state]?.about, key: KEY[kitOf(A.state)] ?? 1, frames: A.frames })) }, null, 1) + '\n';
  if (OUT.length > 1) files['reel2.js'] = `${head}import { ${LOOKS_IMPORT} } from '${LOOKS_FROM}';\n${people}export default { frames: ${JSON.stringify([OUT[1].frames[0], end])}, lines: ${JSON.stringify(OUT.slice(1).flatMap(A => A.lines))}, acts: [${OUT.slice(1).map((A, i) => act(A, i + 1)).join(', ')}] };\n`;
  const storyboard = { film: slug, fps, scenes: [], shots: [], last: end,
    lines: plan.lines.map(l => ({ id: l.id, see: l.see, set: WL ? `world-${l.world}` : `street-${l.time}`, size: l.size, act: { you: [l.action] }, must_show: promises.filter(p => p.line === l.id) })) };
  const tOf = f => +(f / fps).toFixed(2);
  const dayish = s => s === 'day' || ['office', 'nature', 'ruins'].includes(s);
  const ambience = { amb: OUT.map(A => [[tOf(A.frames[0]), tOf(A.frames[1] + 1)], dayish(kitOf(A.state) ?? PW[A.state].time) ? 'street_day' : 'tension', dayish(kitOf(A.state) ?? PW[A.state].time) ? -8 : -10, WL ? `the ${A.state}` : `the empty street, ${A.state}`]), dips: [] };
  // the acts' data for tests and the layers (not part of the output: a plan with no layer writes what it wrote before)
  const data = OUT.map(outData);
  return Object.defineProperty({ files, storyboard, ambience, promises, end, ...(ST ? { staging: staged } : {}), ...(EM ? { emanata: emRows } : {}), ...(AL ? { acting: acted, cues: cueRows, talk: talkFaults(plan.lines, words, data.flatMap(d => d.beats), fps) } : {}), acts: OUT.map(A => ({ state: A.state, frames: A.frames, lines: A.lines, ...(A.runs ? { spots: A.runs.map(R => R.state), xs: A.xs } : {}) })) }, 'data', { value: data, enumerable: false });
}
// cast layer (pantry): the role of each person (the lead's from the line, the others in turn), then the first look of the role
// (else of everyman, then neighbour) whose every pair the fits table holds usable: the adult face, each garment, each clip the
// person plays in the film, its hair through each clip. A look another person already wears is taken only when no other fits.
const LOOK_FAULT = (look, clips) => { const key = personKey({ body: 'adult', girth: look.girth, outfit: look.outfit }), style = look.hair[0];
  return refused([pair('face', 'adult', 'adult'), ...expand(look.outfit).map(shapeOf).map(g => pair('outfit', g, 'adult')), ...clips.map(n => pair('clip', key, n)), ...clips.map(n => pair('hair', style, n))]); };
// roles layer, round 1 (P1 A1 r1): the same beat played by another clip, best first. A look whose clip the fits table blocks
// plays the first stand-in it passes instead (casting round a blocked pair, never a loosened limit): a walk and a run cover the
// same ground (the key's to), a clap reads as delight in a wave or a nod, a jump as surprise. A clip with no passing stand-in
// still rules the look out.
export const STAND_INS = {
  Move_Walk_Fwd_Loop: ['Move_Run_Fwd_Loop'], Move_Run_Fwd_Loop: ['Move_Walk_Fwd_Loop'],
  Gest_Clap_Loop: ['Gest_Wave_Loop', 'Gest_NodYes_Once'], Gest_Wave_Loop: ['Gest_Point_Once', 'Gest_NodYes_Once'], Gest_Talk_Loop: ['Gest_Point_Once', 'Gest_NodYes_Once'],
  Gest_Point_Once: ['Gest_Talk_Loop'], Gest_NodYes_Once: ['Gest_Talk_Loop'], Gest_ShakeNo_Once: ['React_Defeated_Once'],
  React_Surprise_Once: ['React_Startle_Once'], React_Startle_Once: ['React_Surprise_Once'], React_Terrified_Once: ['React_Startle_Once', 'React_Surprise_Once'],
  React_Defeated_Once: ['React_Cry_Loop', 'Gest_ShakeNo_Once'], React_Cry_Loop: ['React_Defeated_Once'], Act_Jump_Once: ['React_Surprise_Once', 'Gest_Clap_Loop'],
  Idle_LookAround_Loop: ['Idle_Stand_Loop'], Gest_Yawn_Once: ['Idle_Stand_Loop'], Gest_LookBack_Once: ['Idle_LookAround_Loop'],
};
/** a look's clip for each clip it is asked to play: { clip: the clip or its first passing stand-in }, null when one has none */
export function standIns(look, clips) {
  const out = {};
  for (const c of clips) { const k = [c, ...(STAND_INS[c] || [])].find(x => !LOOK_FAULT(look, [x]).length); if (!k) return null; out[c] = k; }
  return out;
}
export const HEAVY = 1.3;
export function castOf(plan, entries, byId = null, { stand = false } = {}) {   // byId (roles layer): { id: role } for every person but the lead, whose role is plan.cast.lead; stand: cast round a blocked clip (STAND_INS)
  const clips = {}; for (const [id, keys] of entries) for (const k of keys) (clips[id] ||= new Set()).add(k.clip);
  const lead = byId ? plan.cast.lead : roleOf(`${plan.title || ''} ${plan.lines.map(l => l.text).join(' ')}`), others = OTHERS.filter(r => r !== lead), used = new Set(), out = {};
  const base = id => id.replace(/s\d+$/, ''), byRole = {};   // one world: a spot's people are `${id}s${spot}`; a named role wears one look at every spot
  const rank = id => (id === 'you' ? 0 : byId && /^c\d+$/.test(base(id)) ? 2 : 1);   // the lead, the named people, then the crowd (it takes the looks they leave)
  Object.keys(clips).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).forEach((id, k) => {
    const role = id === 'you' ? lead : byId ? byId[id] : others[(k - 1) % others.length], need = [...clips[id]].sort();
    const wide = stand && /^c\d*[02468]$/.test(base(id)), named = byId && rank(id) === 1;   // round 1: every other crowd member a heavier build (girth HEAVY) where the table holds that body's rows
    const fits = [...ROLES[role], ...ROLES.everyman, ...ROLES.neighbour].flatMap(L => wide && !L.girth ? [{ ...L, girth: HEAVY }, L] : [L]).map(L => [L, stand ? standIns(L, need) : LOOK_FAULT(L, need).length ? null : {}]).filter(([, m]) => m);
    const [look, swap] = (named && byRole[role] && fits.find(([L]) => JSON.stringify(L) === byRole[role])) || fits.find(([L]) => !used.has(JSON.stringify(L))) || fits[0] || [];
    if (named && look) byRole[role] ||= JSON.stringify(look);
    if (!look) throw new Error(`cast layer: no look of ${role}, everyman or neighbour fits ${id}'s clips (${need.join(', ')}) in kit/compat.json`);
    const sw = Object.fromEntries(Object.entries(swap).filter(([c, k]) => c !== k));
    used.add(JSON.stringify(look)); out[id] = { name: `PANTRY_${id.toUpperCase()}`, role, look, clips: stand ? [...new Set(need.map(c => swap[c]))].sort() : need, ...(Object.keys(sw).length ? { swap: sw } : {}) };
  });
  return out;
}
// the reel files' person() calls (kit/film.js checks every pair again in the page)
export const personHead = CAST => `import { person, toonHair } from '/styles/stick-man/kit/film.js';\n${Object.values(CAST).map(({ name, look, clips }) =>
  `person(${JSON.stringify({ name, body: 'adult', outfit: look.outfit, ...(look.girth ? { girth: look.girth } : {}), clips }).replace(/}$/, `, hair: [toonHair(${JSON.stringify(look.hair[0])}, ${JSON.stringify(look.hair[1])})] })`)};`).join('\n')}\n`;
export const PROP_H = { chair: 0.92, bench: 0.5 };
// ---- roles layer (P1 A1) ----
/** the roles beside the lead in an act: its lines' with, first seen first, at most 2 (REACT_AT) */
export const actRoles = (plan, A) => [...new Set(plan.lines.filter(l => A.lines.includes(l.id)).flatMap(l => l.with || []))].slice(0, REACT_AT.length);
// the crowd's spots: [x, y, yaw] behind the reactors (y 1.5-2.9 from the lead's line at -0.6), in pairs turned to each other, clear of the
// lead's walk (y -0.6) and the reactors (REACT_AT); CROWD_N people an act
// round 1: standers flank the lead (y -0.3-0.7, turned to it; the left pair moves out past the act's heroes) and walkers cross
// behind on lanes y 1.3 (+x) and 1.8 (-x), in front of the office desks (y 2.25 chairs: a back row at y 2.7-3.1 stood in them)
export const CROWD_AT = [[-2.5, 0.2, 35], [-3.3, 0.7, 20], [2.4, -0.15, -35], [3.5, -0.15, -20]];   // the right pair between the lead's line (y -0.6) and the lane a role walks in on (y 0.3)
export const CROWD_N = 4;
export const CROWD_WALK = [[1.3, 1, 0], [1.8, -1, 0.3], [1.3, 1, 0.75], [1.8, -1, 1.05]];   // [lane y, direction, phase: where on its path it starts]
export const ENTER_M = 3.5, ENTER_F = 90;   // a role walks in 3.5 m from the side, starting 90 frames (3 s) before its line
const kindOf = (plan, k) => CROWDS[plan.cast.crowd][k % CROWDS[plan.cast.crowd].length];
/** an act's crowd: [{ id, role, at, yaw }], dressed from the plan's crowd kind in turn (kit/templates/pantry.js CROWDS) */
export const crowdOf = plan => CROWD_AT.slice(0, CROWD_N).map(([x, y, yaw], k) => ({ id: `c${k + 1}`, role: kindOf(plan, k), at: [x, y], yaw }));
/** an act's walkers: [{ id, role, lane, dir, phase }], dressed from the crowd kind after the standers */
export const walkersOf = plan => CROWD_WALK.map(([lane, dir, phase], k) => ({ id: `c${CROWD_N + k + 1}`, role: kindOf(plan, CROWD_N + k), lane, dir, phase }));
/** every person's role but the lead's: a reactor is its role, a crowd member its kind's */
export function roleById(plan, acts, one = false) {   // one: the one world's ids, a spot's people its own (`${id}s${spot}`, buildFilm's outData)
  const out = {}; acts.forEach((A, n) => { const id = x => one ? `${x}s${n + 1}` : x;
    for (const r of actRoles(plan, A)) out[id(r)] = r; if (A.crowd) for (const c of [...crowdOf(plan), ...walkersOf(plan)]) out[id(c.id)] = c.role; });
  return out;
}

// ---- hero layer (round 3) ----
// faces the kit's face sheet approved (tools/series/kitfaces/review/faces-approved.json) that engine/faces.js draws
export const HERO_EXPRS = ['neutral', 'calm', 'happy', 'grin', 'laugh', 'excited', 'proud', 'sad', 'cry', 'worried', 'nervous', 'shock', 'panic', 'scream',
  'angry', 'furious', 'confused', 'smug', 'sly', 'stern', 'bored', 'deadpan', 'suspicious', 'skeptic', 'dizzy', 'pain', 'disgust'];
export const HERO_SIGN = 'supermarket/standing-chalkboard';   // a noun the catalog lacks: a text-free sign, never nothing
export const STAND = 'misc/crate';   // a small hero stands on a crate (0.6 m), never on the floor
export const STANDS = [{ words: ['table', 'kitchen', 'dining', 'cafe'], n: 'kitchen-home/table' }, { words: ['desk', 'study', 'office'], n: 'office/desk' }, { words: ['living room', 'sofa', 'bedroom', 'lounge'], n: 'care-home/night-stand' }];
export const ON_STAND = { side: 0.15, front: 0.19, next: 0.3 };
export const standOf = what => STANDS.find(s => s.words.some(w => new RegExp(`\\b${w}\\b`, 'i').test(what || '')))?.n ?? STAND;
export const isStand = n => n === STAND || STANDS.some(s => s.n === n);
/** hero layer: every line shows the lead (the model lists only dark and light, to keep the reply short) */
export function heroNorm(plan) { for (const l of plan?.lines || []) { if (!l.must_show?.some(m => m?.kind === 'figure')) l.must_show = [{ kind: 'figure' }, ...(Array.isArray(l.must_show) ? l.must_show : [])]; if (plan.cast && Array.isArray(l.with)) l.others = Math.min(2, l.with.length); } return plan; }
export const PLACE_SHAPE = { id: 'harbour', what: 'a fishing harbour, stone quay and moored boats', era: '<when, in words>', palette: ['#2f5d7a', '#d9c6a0', '#b5452f'] };
const HEX = /^#[0-9a-f]{6}$/i;
/** the plan's places against its lines: [] or the faults, one line each */
export function placeFaults(plan) {
  const P = plan.places, E = [];
  if (!Array.isArray(P) || !P.length) return ['places: name each place the story happens in ({ id, what, era, palette })'];
  const ids = new Set();
  P.forEach((p, i) => {
    const at = `place ${i + 1} (${p?.id})`;
    for (const k of Object.keys(PLACE_SHAPE)) if (p?.[k] == null || p[k] === '') E.push(`${at}: no ${k}`);
    if (p?.id != null && !/^[a-z][a-z0-9-]*$/.test(p.id)) E.push(`${at}: id must be lower-case words joined by -`);
    if (ids.has(p?.id)) E.push(`${at}: id used twice`);
    ids.add(p?.id);
    if (p?.palette != null && !(Array.isArray(p.palette) && p.palette.length >= 2 && p.palette.every(c => HEX.test(c)))) E.push(`${at}: palette must be 2 or more #rrggbb colours`);
  });
  for (const l of plan.lines) if (!ids.has(l.world)) E.push(`${l.id}: world "${l.world}" is not one of the places (${[...ids].join(', ')})`);
  for (const p of P) if (p?.id && !plan.lines.some(l => l.world === p.id)) E.push(`place ${p.id}: no line happens there`);
  return E;
}
/** each place id -> the world it is built as: a kit world, or the set made for it; a plan without places reads the kit worlds */
export function placeWorlds(plan) {
  if (!Array.isArray(plan?.places)) return WORLDS;
  return Object.fromEntries(plan.places.map(p => {
    const s = p.set;
    if (s?.kind === 'kit' && WORLDS[s.world]) return [p.id, { ...WORLDS[s.world], kit: s.world }];
    if (s?.kind === 'built' && s.place && s.module) return [p.id, { ...s.place, built: s }];
    throw new Error(`place ${p.id} has no set: oneline-places.mjs finds one in the pantry or makes it`);
  }));
}
/** one world: each line's spot is the place it is built in (the world layer's per-line world); the plan's world is the light */
export function oneNorm(plan) { for (const l of plan?.lines || []) if (l.spot != null) l.world = l.spot; return plan; }
// roles layer: the plan's cast block { lead, roles: 2-4, crowd } and each line's with (0-2 of cast.roles) and crowd
export function castFaults(plan) {
  const C = plan.cast, E = [];
  if (!ROLE_NAMES.includes(C.lead)) E.push(`cast.lead "${C.lead}" is not one of ${ROLE_NAMES.join(', ')}`);
  if (!Array.isArray(C.roles) || C.roles.length < 2 || C.roles.length > 4 || C.roles.some(r => !ROLE_NAMES.includes(r) || r === C.lead) || new Set(C.roles).size !== C.roles.length) E.push(`cast.roles must be 2-4 different roles of ${ROLE_NAMES.join(', ')}, not the lead's`);
  if (C.crowd !== 'none' && !CROWDS[C.crowd]) E.push(`cast.crowd "${C.crowd}" is not one of ${Object.keys(CROWDS).join(', ')}, none`);
  const shown = new Set((plan.lines || []).flatMap(l => (Array.isArray(l.with) ? l.with : [])));
  if (Array.isArray(C.roles) && C.roles.some(r => !shown.has(r))) E.push(`cast.roles ${C.roles.filter(r => !shown.has(r)).join(', ')} never stand in a line's with`);
  if (CROWDS[C.crowd] && !(plan.lines || []).some(l => l.crowd === true)) E.push(`cast.crowd is ${C.crowd} but no line has crowd: true`);
  (plan.lines || []).forEach((l, i) => { if (l.with != null && (!Array.isArray(l.with) || l.with.length > 2 || l.with.some(r => !(C.roles || []).includes(r)))) E.push(`line ${i + 1} (${l.id}): with must be 0-2 of cast.roles`); });
  return E;
}
/** the catalog prop a line's hero names: the name itself, else one whose slug holds the word (or the word the slug), else the sign */
export function namedProp(name) {
  const w = String(name || '').toLowerCase().trim().split('/').pop().replace(/[^a-z0-9-]+/g, '-'), all = propNames(), slug = k => k.split('/')[1];
  if (!w) return HERO_SIGN;
  return all.find(k => k === name || slug(k) === w) || all.find(k => slug(k).split('-').includes(w)) || HERO_SIGN;
}
export function heroOf(name) {
  const n = String(name || '').toLowerCase().trim(), all = propNames();
  if (all.includes(n)) return n;
  const w = n.split('/').pop().replace(/[^a-z0-9-]/g, ''), slug = k => k.split('/')[1];
  const hit = w && (all.find(k => slug(k) === w) || all.find(k => slug(k).includes(w) || (slug(k).length > 3 && w.includes(slug(k)))));
  return hit || HERO_SIGN;
}
/** [w, d, h] in metres: a .glb prop's box (the importer scaled it to metres), a built one's own size */
export function propDims(name) { if (String(name).startsWith('piece:')) return PIECE_DIMS[name.slice(6)].slice(); const r = resolveProp(name); return r.source === 'glb' ? r.entry.hi.map((h, i) => +(h - r.entry.lo[i]).toFixed(3)) : r.entry.size.slice(0, 3); }
/** place a line's hero to the lead's left (0.9 m clear: the glide to its insert passes >= 1.5 m from the lead's head), front edge level
 *  with the lead, each next one further left (wo.left): { name, at, h, w, d } */
function placeHero(l, at, wo, heroes, what) {
  const name = heroOf(l.hero), [w, d, h] = propDims(name), small = h < 0.45, st = standOf(what);
  if (wo.stand?.name === name) return { ...wo.stand };
  if (wo.stood?.[name]) return { ...wo.stood[name] };
  if (small && st !== STAND) {
    if (wo.stand?.name !== st) {
      const [tw, td, th] = propDims(st), right = Math.min(wo.left ?? Infinity, at[0] - 0.9), tx = r2(right - tw / 2), ty = r2(at[1] - 0.25 + td / 2);
      heroes.push([st, tx, ty, 0, 0, l.id]);
      wo.stand = { name: st, at: [tx, ty, 0], w: tw, d: td, h: th }; wo.left = tx - tw / 2 - 0.3;
    }
    const S = wo.stand, k = Object.keys(wo.stood || {}).length;
    const hero = { name, at: [r2(S.at[0] + S.w / 2 - ON_STAND.side - k * ON_STAND.next), r2(S.at[1] - S.d / 2 + ON_STAND.front), S.h], h, w, d, stand: S };
    heroes.push([name, ...hero.at, 0, l.id]);
    (wo.stood ||= {})[name] = hero;
    return hero;
  }
  if (st !== STAND && name === st) { const right = Math.min(wo.left ?? Infinity, at[0] - 0.9), at3 = [r2(right - w / 2), r2(at[1] - 0.25 + d / 2), 0]; heroes.push([name, ...at3, 0, l.id]); wo.left = at3[0] - w / 2 - 0.3; wo.stand = { name, at: at3, w, d, h }; return { ...wo.stand }; }
  const sw = Math.max(w, small ? 0.6 : 0), sd = Math.max(d, small ? 0.6 : 0);
  const right = Math.min(wo.left ?? Infinity, at[0] - 0.9), x = r2(right - sw / 2), y = r2(at[1] - 0.25 + sd / 2), z = small ? 0.6 : 0;
  wo.left = x - sw / 2 - 0.3;
  if (small) heroes.push([STAND, x, y, 0, 0, l.id]);
  heroes.push([name, x, y, z, 0, l.id]);
  return { name, at: [x, y, z], h, w, d };
}
// the lead's MCU: the head >= ~14 % of the frame height (lens 35: the frame is as tall as the camera is far, 2.5 m; heads ~0.35 m),
// the camera at the head's height (round 3: from 1.42 m a wide hat brim hid the face when the head bowed)
export const HERO_MCU = { d: 2.5, lens: 35, z: 1.3, aimZ: 1.32 };
// clips whose head leaves an MCU (a jump, a startle back): framed from 3.4 m (round 3: a jump filled the frame with the hat)
export const HERO_BIG = new Set(['Act_Jump_Once', 'React_Startle_Once']);
export const INSERT = { faceDeg: 75, leadShare: 0.25, heroShare: 0.1, xs: [-2.0, 0.6], ys: [-4.6, -0.3], step: 0.3, zs: [1.0, 1.3, 1.6], lenses: [24, 28, 32, 35] };
const PX = [9, 16], HEAD = [-0.18, 0.18, HEAD_Z - 0.1, HEAD_Z + 0.4];
const screen = (cam, pts) => { const p = pts.map(P => project(cam, PX, P)); if (p.some(q => !q)) return null;
  const u = p.map(q => q[0]), v = p.map(q => q[1]); return [Math.min(...u), Math.min(...v), Math.max(...u), Math.max(...v)]; };
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])) / ((a[2] - a[0]) * (a[3] - a[1]));
function insertFits(c, hero, at) {
  const cam = { pos: c.pos, target: c.aim, fov: 2 * Math.atan(18 / c.lens) * 180 / Math.PI }, [hx, hy, hz] = hero.at;
  const lead = figureBox({ camera: cam, px: PX, actors: { you: { pos: [at[0], at[1], 0], headW: [at[0], at[1], HEAD_Z] } } }, 'you');
  const head = screen(cam, [HEAD[0], HEAD[1]].flatMap(x => [HEAD[2], HEAD[3]].map(z => [at[0] + x, at[1], z])));
  const box = screen(cam, [-1, 1].flatMap(sx => [-1, 1].flatMap(sy => [hz, hz + hero.h].map(z => [hx + sx * hero.w / 2, hy + sy * hero.d / 2, z]))));
  const mid = project(cam, PX, [hx, hy, hz + hero.h / 2]);
  if (!lead || !head || !box || !mid || boxShare(lead) < INSERT.leadShare || head[0] < 0 || head[1] < 0 || head[2] > 1 || head[3] > 1 || mid.some(v => v < 0.05 || v > 0.95)) return null;
  const far = P => Math.hypot(...P.map((v, i) => v - c.pos[i])), heroNear = far([hx, hy, hz + hero.h / 2]) < far([at[0], at[1], HEAD_Z]);
  if (heroNear ? overlap(head, box) > 0.05 : mid[0] > lead[0] && mid[0] < lead[2] && mid[1] > lead[1] && mid[1] < lead[3]) return null;
  return propSize({ camera: cam, px: PX }, hero.at, hero.h);
}
function pushEnds(c, aim, move) {
  const m = c.pos.map((v, i) => v + (aim[i] - v) * move.push), x = m[0] - aim[0], y = m[1] - aim[1];
  const turn = deg => { const a = deg * Math.PI / 180; return { ...c, pos: [aim[0] + x * Math.cos(a) - y * Math.sin(a), aim[1] + x * Math.sin(a) + y * Math.cos(a), m[2]] }; };
  return move.arc ? [turn(-move.arc), turn(move.arc)] : [turn(0)];
}
const INSERT_CAMS = new Map();
export function insertCam(hero, at, move = LOOK.MOVE) {
  const key = JSON.stringify([hero.at, hero.w, hero.d, hero.h, at, move, INSERT]);
  if (!INSERT_CAMS.has(key)) INSERT_CAMS.set(key, searchInsert(hero, at, move));
  const c = INSERT_CAMS.get(key);
  return c && { ...c, pos: [...c.pos], aim: [...c.aim] };
}
function searchInsert(hero, at, move) {
  const [hx, hy, hz] = hero.at, aim = [r2((hx + at[0]) / 2), r2((hy + at[1]) / 2), r2((hz + hero.h / 2 + HEAD_Z + 0.15) / 2)], I = INSERT;
  const poses = c => [c, ...pushEnds(c, aim, move)];
  let best = null;
  const spots = [];
  for (let x = hx + I.xs[0]; x <= at[0] + I.xs[1]; x += I.step) for (let y = at[1] + I.ys[0]; y <= Math.min(at[1] + I.ys[1], hy - hero.d / 2 - 0.4); y += I.step) {
    const face = Math.round(Math.abs(Math.atan2(x - at[0], at[1] - y)) * 180 / Math.PI);
    if (face <= I.faceDeg) spots.push({ x, y, face });
  }
  const reads = b => b.size >= I.heroShare;
  for (const { x, y, face } of spots.sort((a, b) => a.face - b.face)) {
    if (best && reads(best) && face > best.face) break;
    for (const z of I.zs) for (const lens of I.lenses) {
      const c = { pos: [r2(x), r2(y), z], aim, lens }, ends = poses(c), size = insertFits(ends[0], hero, at);
      if (size == null || ends.slice(1).some(p => insertFits(p, hero, at) == null)) continue;
      if (!best || (reads({ size }) ? !reads(best) || size > best.size : !reads(best) && size > best.size)) best = { size, face, c };
    }
  }
  return best && best.c;
}
export const INSERT_F = { pre: 20, post: 40, min: 24 }, INSERT_CAM = { d: 2.0, z: 0.75, aimZ: 0.85, lens: 30 };
export const CROWD_HOLD_F = 36;
export const SIGHT = { step: 0.7, r: 0.9 }, STAGE_TAIL_F = 12, STAGE_MIN_F = 30, STAGE_SLIVER_F = 15;
function stageViews(views, blk, a, b, at, SH) {
  const viewAt = f => views.find(s => s.a <= f && f < s.b) || views.at(-1);
  const wins = [];
  for (const r of blk.rows.filter(r => r.span && r.pts?.length)) {
    const v = viewAt(r.f);
    if (v && !v.insert && inShot(v.cam, r.pts)) continue;
    const w = [Math.max(a, r.f - STAGE_LEAD_F), Math.min(b, r.span[1] + STAGE_TAIL_F)], last = wins.at(-1);
    if (last && w[0] - last[1] < STAGE_MIN_F) last[1] = Math.max(last[1], w[1]); else wins.push(w);
  }
  if (!wins.length && !(blk.held || []).some(h => h.cloth)) return views;
  for (const w of wins) { if (w[0] - a < STAGE_MIN_F) w[0] = a; if (b - w[1] < STAGE_MIN_F) w[1] = b; }
  const cam = stageCam(blk.points, at[1], blk.near), out = [];
  let t = a;
  for (const [x, y] of wins) {
    for (const s of views) if (s.b > t && s.a < x && !s.insert) out.push({ ...s, a: Math.max(s.a, t), b: Math.min(s.b, x) });
    out.push({ a: x, b: y, cam, intent: 'stage' }); t = y;
  }
  for (const s of views) if (s.b > t) out.push({ ...s, a: Math.max(s.a, t) });
  if (SH) SH.prev = 'stage';
  const towards = new Set(blk.rows.filter(r => ANIMALS[r.who] && r.target).map(r => ({ lead: 'you', other: 'p1' })[r.target])), c = (blk.held || []).find(h => h.cloth && !towards.has(h.who));
  if (c) {
    const i0 = Math.max(a, c.f - INSERT_F.pre), i1 = Math.min(b, c.f + INSERT_F.post), [x, y] = c.pos, sd = c.side;
    const ins = { a: i0, b: i1, cam: { pos: [r2(x + 0.25 * sd), r2(y - INSERT_CAM.d), INSERT_CAM.z], aim: [r2(x + 0.5 * sd), y, INSERT_CAM.aimZ], lens: INSERT_CAM.lens }, intent: 'insert', insert: true, held: c.name, heldAt: [x, y, HELD_AT[1]] };
    if (i1 - i0 >= INSERT_F.min) { const keep = out.flatMap(s => [{ ...s, b: Math.min(s.b, i0) }, { ...s, a: Math.max(s.a, i1) }]).filter(s => s.b - s.a > 0); out.length = 0; out.push(...keep, ins); out.sort((p, q) => p.a - q.a); }
  }
  const seq = [];
  for (const s of out.filter(s => s.b - s.a > 0)) {
    const p = seq.at(-1);
    if (p) p.b = s.a;
    if (p && s.b - s.a < STAGE_SLIVER_F) p.b = s.b; else seq.push({ ...s });
  }
  return seq;
}
/** the views of one still line: [{ a, b, cam, intent, insert? }] (rick: ~1.5-2 s a view; the flight glides between them) */
function heroShots(l, a, b, at, hero, first, others, move, SH = null) {
  const n = b - a, out = [], ax = at[0] + (others === 1 ? 0.25 : others ? 0.1 : 0), M = HERO_MCU, d = HERO_BIG.has(l.action) ? 3.4 : M.d;   // the people of the world in frame with the lead
  // with people the camera looks straight on (no side offset): the offset turned the axis 14 deg off a reactor straight ahead of the
  // camera, and its head sat on the frame edge for 1.3 s (round 3 listicle, cutgate C4)
  const mcu = { pos: [r2(ax + (others ? 0.05 : 0.25) * d), r2(at[1] - d), M.z], aim: [r2(ax), at[1], M.aimZ], lens: M.lens };
  const est = { pos: [r2(at[0] + 0.6), r2(at[1] - 5.6), 1.75], aim: [r2(at[0] - 0.7), r2(at[1] + 1.2), 1.2], lens: 26 };
  const ins = l.insert !== false ? insertCam(hero, at, move) : null;
  let t = a;
  if (SH) {
    const view = (list, k) => { let v = list[SH[k] % list.length]; if (v === SH.prev) v = list[++SH[k] % list.length]; SH[k]++; SH.prev = v; return v; };
    // place layer (world r2): the wide stays under the walls' top (from 3.8 m it looked over an interior's back wall into the void)
    if (first && n >= 70) { out.push({ a: t, cam: SH.place ? { pos: [r2(at[0] + 0.8), r2(at[1] - 4.6), 2.3], aim: [r2(at[0] - 0.4), r2(at[1] + 1.4), 1.0], lens: 24 } : { pos: [r2(at[0] + 0.8), r2(at[1] - 5.4), 3.8], aim: [r2(at[0] - 0.4), r2(at[1] + 1.4), 0.6], lens: 24 }, intent: 'wide' }); SH.prev = 'wide'; t = a + Math.round(Math.min(50, n * 0.35)); }
    // a jump or startle: the low view from 3.4 m (its head stays in, and a hat's brim never hides the face as it did from above: round 4
    // pov "pops"); the high wide establish is 24 deg down (cutgate C5: an eye-level establish made four takes in five one family)
    const big = HERO_BIG.has(l.action), lv = big ? (SH.prev = 'low') : view(LEAD_VIEWS.filter(v => !(others && v === 'cu')), 'lead');
    out.push({ a: t, cam: lv === 'mcu' ? mcu : leadCam(lv, ax, at[1], others, !!others, big), intent: lv });
    const insA = b - Math.max(32, Math.round(n * 0.4));
    if (ins && insA - t >= 26) { out.push({ a: insA, cam: ins, intent: 'insert', insert: true }); SH.prev = 'insert'; }
    return out.map((s, i) => ({ ...s, b: i + 1 < out.length ? out[i + 1].a : b }));
  }
  if (first && n >= 70) { out.push({ a: t, cam: est, intent: 'establish' }); t = a + Math.round(Math.min(50, n * 0.35)); }
  out.push({ a: t, cam: mcu, intent: 'mcu' });
  const insA = b - Math.max(32, Math.round(n * 0.4));
  if (ins && insA - t >= 26) out.push({ a: insA, cam: ins, intent: 'insert', insert: true });
  return out.map((s, i) => ({ ...s, b: i + 1 < out.length ? out[i + 1].a : b }));
}
// ---- beat layer (round 4): a view type a shot, the lead acting, the hero dropping in, dressing in every band, whip cuts ----
// the lead's views in turn: low 1 in 6 (cutgate C3: a low camera on at most 0.25 of the lead's frames), one eye-level medium in 6
export const LEAD_VIEWS = ['cu', 'high', 'low', 'mcu', 'cu', 'high'];
/** the lead's camera for a view type: cu (the head ~22 % of the frame, at eye level), high (24 deg down, the floor in frame), low (from
 *  knee height up at the face); with people beside the lead the camera looks straight on (round 3: cutgate C4) and the high view
 *  stands back (round 4: from 2.1 m the heads of the people behind the lead sat on the top edge for 62 frames, cutgate C6) */
export function leadCam(kind, ax, y, others = 0, wide = !!others, far = false) {
  const off = others ? 0 : 1;
  if (kind === 'cu') return { pos: [r2(ax + 0.2), r2(y - 1.7), 1.48], aim: [r2(ax), y, 1.46], lens: 38 };   // aimed above the head's centre: a hat's top stays in
  // 24 deg down at the head: steeper and a hat's crown hides the face (round 4: 40 deg showed only the beanie)
  if (kind === 'high') return wide ? { pos: [r2(ax), r2(y - 3.0), 2.55], aim: [r2(ax), y, 1.4], lens: 28 } : { pos: [r2(ax + 0.35 * off), r2(y - 2.1), 2.2], aim: [r2(ax), y, 1.25], lens: 30 };
  if (kind === 'low') return { pos: [r2(ax + 0.3 * off), r2(y - (far ? 3.4 : others ? 2.4 : 1.8)), 0.8], aim: [r2(ax), y, far ? 1.45 : 1.3], lens: 28 };
  throw new Error(`no lead view "${kind}"`);
}
// a lead the plan leaves standing acts the line's face instead (stock-face standing beats under 25 %): points at the hero, reacts
export const STANDING = new Set(['Idle_Stand_Loop', 'Idle_LookAround_Loop']);
export function actOf(l) {
  if (!STANDING.has(l.action)) return l.action;
  if (['shock', 'panic', 'scream', 'worried', 'nervous', 'pain', 'dizzy'].includes(l.expr)) return 'React_Surprise_Once';
  if (['happy', 'grin', 'laugh', 'excited', 'proud'].includes(l.expr)) return 'Gest_Clap_Loop';
  if (['angry', 'furious', 'stern', 'disgust', 'skeptic', 'suspicious', 'sad', 'cry'].includes(l.expr)) return 'Gest_ShakeNo_Once';
  if (['confused'].includes(l.expr)) return 'Gest_Talk_Loop';
  return 'Gest_Point_Once';
}
// where the people a line implies stand: [x, y from the lead's line, yaw] (yaw 0 faces the camera, -90 faces -x)
export const REACT_AT = [[0.75, 0.9, -25], [-0.55, 1.4, 25]];   // both inside the lead's close shot (round 3: one at 1.6 m was cut by the frame edge)
/** a reactor's clip and face for the lead's expression (approved faces only) */
export function reactTo(expr) {
  if (['shock', 'panic', 'scream', 'worried', 'nervous', 'pain', 'dizzy'].includes(expr)) return ['React_Surprise_Once', 'shock'];
  if (['happy', 'grin', 'laugh', 'excited', 'proud', 'calm'].includes(expr)) return ['Gest_Clap_Loop', 'happy'];
  if (['sad', 'cry'].includes(expr)) return ['Idle_Stand_Loop', 'sad'];
  if (['angry', 'furious', 'stern', 'disgust'].includes(expr)) return ['Gest_ShakeNo_Once', 'angry'];
  return ['Gest_Talk_Loop', 'confused'];
}
export const WORLD_RUN = 3;   // rick clips hold a place 4-7 s (1-2 lines); 3 lines at most
// clips that bow or turn the head away (round 1: the cap filled a close frame on "starts to", "GOES DARK"): never MCU/CU with the world layer
export const HIDES_FACE = new Set(['React_Defeated_Once', 'Gest_LookBack_Once', 'React_Cry_Loop', 'React_Terrified_Once', 'Gest_Yawn_Once']);
// the hero layer's clips: the face stays on camera (no bow, no turn), so the face carries the line
export const HERO_CLIPS = Object.fromEntries(Object.entries(CLIPS).filter(([k]) => !HIDES_FACE.has(k)));
// the window that lights: street.js windowNear (that module loads three and the page's paths, so it is mirrored here;
// test/unit/oneline.test.mjs keeps the two equal)
const HOUSE_X = Array.from({ length: 13 }, (_, k) => -66 + 13.5 * k);
export function winSpot(x) { const s = HOUSE_X.flatMap(h => [h - 2.7, h + 2.7]).filter(w => Math.abs(w - x) >= 5); return [s.reduce((a, w) => Math.abs(w - x) < Math.abs(a - x) ? w : a), 10.95, 1.75]; }
