// film.json: a whole film in one file, grouped by what a studio edits, so each tab reads and writes its own part. boot()
// plays it directly (play.js); tools/run/filmjson.mjs makes one from a film's reel.js / reel2.js.
//
// film.json {
//   film: 'film/1',                     the shape's version
//   modules: ['/styles/...js', ...],    code the film needs, imported in this order before anything is built: kit effects and a
//                                       film's own asset kinds (a hero creature, its sky); the kinds `make` entries name
//   people: { NAME: { body, outfit, clips, girth?, hair: [{ toonHair: [style, colour, patch?] }] } }   kit/film.js person()
//   cuts: [0, 151, ...],                the frames where a line starts (reel.js CUTS, the timing gates read it)
//   storyboard: { lines: [...] },       the shot plan per line (storyboard.json)
//   acts: [{                            one place each, in film order; the first act also carries the film's header (fps, look)
//     name, frames: [a, b], fps,
//     place:   { set, setModule, setOpts, make },        make = { <id>: { kind, ... } } of the kinds KIND_TAB puts there
//     light:   { light, look, grade, haze, make },        the sky and the production look are `make` entries here
//     people:  { cast, anim, style, talkMix, headMarks, glasses, make },   cast = who stands where, anim = their acting keys,
//                                                         make = creatures (a bull is not a stick figure)
//     things:  { <id>: { kind, ... } },                  props held, dropped, opened
//     effects: { <id>: { kind, ... } },                  dust, smoke, speed lines, explainer graphics, colour passes
//     camera:  { show, direct, directDrift, shots },     how the act comes in (cut, dissolve, whip), the camera per frame
//     words:   { lines, captions, overlays, title },     captions, titles drawn over the picture
//     beats:   [...],                                    moments pinned to a word or a frame (faces, marks, sounds, verbs)
//     order:   ['<id>', ...],                            the build order of every `make` entry above (it decides what is
//                                                         built first; ids not listed are built after, in tab order)
//     other:   { ... },                                  act keys no tab holds yet, passed to the engine as they are
//   }]
// }

// an act key -> the tab that holds it (name, frames, fps, beats stay at the act's top level; anything else goes to `other`)
export const KEY_TAB = {
  set: 'place', setModule: 'place', setOpts: 'place',
  light: 'light', look: 'light', grade: 'light', haze: 'light',
  cast: 'people', anim: 'people', style: 'people', talkMix: 'people', headMarks: 'people', glasses: 'people',
  show: 'camera', direct: 'camera', directDrift: 'camera', shots: 'camera',
  lines: 'words', captions: 'words', overlays: 'words', title: 'words',
};
const TOP = ['name', 'frames', 'fps', 'beats'];
// a `make` kind -> its tab (a kind not listed is a thing)
export const KIND_TAB = {
  ao_anim: 'place',
  handsky: 'light', prodlook: 'light',
  herobull: 'people', creature: 'people',
  dust: 'effects', smoke: 'effects', speedlines: 'effects', cones: 'effects', bullVision: 'effects',
};
const MAKE_TABS = ['place', 'light', 'people', 'things', 'effects'];
const makeOf = (A, tab) => (tab === 'things' || tab === 'effects' ? A[tab] : A[tab]?.make) || {};

// one act as the engine reads it (reel.js, or an entry of reel2.js acts)
export function toAct(A) {
  const d = {};
  for (const k of TOP) if (A[k] !== undefined) d[k] = A[k];
  for (const tab of ['place', 'light', 'people', 'camera', 'words']) for (const [k, v] of Object.entries(A[tab] || {})) if (k !== 'make') d[k] = v;
  Object.assign(d, A.other);
  const all = Object.assign({}, ...MAKE_TABS.map(t => makeOf(A, t)));
  const ids = [...(A.order || []).filter(id => id in all), ...Object.keys(all).filter(id => !(A.order || []).includes(id))];
  if (ids.length) d.make = Object.fromEntries(ids.map(id => [id, all[id]]));
  return d;
}

// an engine act -> its film.json act
export function fromAct(d) {
  const A = { place: {}, light: {}, people: {}, things: {}, effects: {}, camera: {}, words: {}, other: {} };
  for (const [k, v] of Object.entries(d)) {
    if (TOP.includes(k)) A[k] = v;
    else if (k === 'make') for (const [id, m] of Object.entries(v)) { const t = KIND_TAB[m.kind] || 'things'; if (t === 'things' || t === 'effects') A[t][id] = m; else (A[t].make ||= {})[id] = m; }
    else (KEY_TAB[k] ? A[KEY_TAB[k]] : A.other)[k] = v;
  }
  if (d.make) A.order = Object.keys(d.make);
  for (const k of Object.keys(A)) if (A[k] && typeof A[k] === 'object' && !Array.isArray(A[k]) && !Object.keys(A[k]).length) delete A[k];
  return A;
}

// film.json -> the two reel objects boot() builds: R1 (the first act, which also holds the film's header) and R2 (the rest)
export function toReels(F) {
  const [R1, ...rest] = F.acts.map(toAct);
  return { R1, R2: rest.length ? { frames: [rest[0].frames[0], rest.at(-1).frames[1]], lines: rest.flatMap(d => d.lines || []), acts: rest } : null };
}

// in the page: run the film's code and register its people, then the reels (play.js boot)
export async function loadFilm(F) {
  for (const m of F.modules || []) await import(m);
  if (F.people) {
    const { person, toonHair } = await import('#kit/film.js');
    for (const [name, p] of Object.entries(F.people)) person({ name, ...p, ...(p.hair ? { hair: p.hair.map(h => toonHair(...h.toonHair)) } : {}) });
  }
  return toReels(F);
}
