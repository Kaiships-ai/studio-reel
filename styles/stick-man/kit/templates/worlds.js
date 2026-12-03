// World library for one-line drafts (round 2 of the P1 quality run): one world per story beat, each with its own palette,
// practical lights in frame, haze and dense props (rick clips change place every beat, 4-7 s a place, mostly soft changes).
// Pure data (no three): oneline-plan.mjs reads it in node (the catalog, the promise sources), a film's reel.js reads LOOKS
// in the page, kit/sets/worlds.js builds each world from it.
// Layout of every world (Blender metres, z up): the lead starts at x 0, y -0.6 and walks +x (at most ~8 m in a beat); the
// camera stands on -y looking +y; the world's back plane is at y ~4-12; practical lights sit behind the lead at x -3..9.
//   practicals: the lamps / windows / signs that go out on a `dark` promise (and the pictures gate's src for it)
//   srcR: the practicals' radius (m: a neon sign is 2.2 m wide, a lamp shade 0.6 m), what the pictures gate reads round each
//   lightAt: the one source that comes on for a `light` promise (src for it); dark: the world can show both promises
//   words: what a script's place must name to be built in this world (stations/places.mjs placeFits); time: its hour, day or night

const FINISH = { ao: 0.7, aoRadius: 0.6, shadowRadius: 1.2, sat: 1.15, con: 1.1, vig: 0.22, bloom: 0.55, hot: 0.3, ink: 2.1, shafts: 0, mblur: { px: 34, k: 0.45 } };
const L = (sunDir, sun, power, sky, ground, hemi, fill, fillPower, lit, shade, lamp) => ({ sunDir, sun, power, sky, ground, hemi, fill, fillPower, lit, shade, lamp });
// grade saturation near 1: the rick clips' mean saturation is 0.38-0.48; round 2's first worlds at 1.2-1.35 measured 0.52-0.61 (garish)
const G = (exp, sat, shadow, lift = 0.02) => ({ exp, lift, sat, haze: 0, shadow: { c: shadow, k: 0.24 }, air: false });

export const WORLDS = {
  home: { time: 'night', words: ['living room', 'home', 'flat', 'apartment', 'lounge'], srcR: 0.5, about: 'living room at night, lamps', dark: true,
    practicals: [[-2.6, 2.2, 1.55], [2.2, 3.4, 1.2], [5.6, 2.3, 1.55], [8.6, 3.4, 1.2]], lightAt: [3.6, 3.0, 0.95],
    look: { look: { ...FINISH, vig: 0.26 }, light: L([0.25, 0.8, -0.5], [0.55, 0.65, 1.0], 1.1, [0.32, 0.4, 0.7], [0.3, 0.2, 0.14], 0.9, [1.0, 0.72, 0.45], 0.7, [1.05, 0.95, 0.85], [0.42, 0.42, 0.72], 1.4),
      grade: G(1.35, 1.0, [0.08, 0.06, 0.16]), haze: { color: [0.35, 0.22, 0.16], near: 9, far: 40 } } },
  city: { time: 'night', words: ['city street', 'neon street', 'downtown street', 'night street'], srcR: 1.1, about: 'neon city street at night', dark: true,
    practicals: [[-3.0, 6.2, 3.0], [1.5, 6.2, 3.4], [5.8, 6.2, 3.0], [9.5, 6.2, 3.4]], lightAt: [3.6, 6.1, 2.2],
    look: { look: { ...FINISH, bloom: 0.7 }, light: L([-0.35, 0.75, -0.55], [0.45, 0.55, 1.0], 1.4, [0.3, 0.3, 0.7], [0.2, 0.12, 0.22], 1.0, [0.9, 0.4, 0.9], 0.55, [0.9, 0.85, 1.05], [0.3, 0.32, 0.75], 1.6),
      grade: G(1.4, 1.05, [0.06, 0.04, 0.16]), haze: { color: [0.22, 0.12, 0.32], near: 10, far: 60 } } },
  office: { time: 'day', words: ['office', 'lab', 'laboratory', 'workplace'], srcR: 0.45, about: 'bright office or lab by day', dark: true,
    practicals: [[-2.2, 2.6, 1.0], [1.6, 2.6, 1.0], [5.4, 2.6, 1.0], [9.0, 2.6, 1.0]], lightAt: [3.6, 2.6, 1.0],
    look: { look: FINISH, light: L([0.35, 0.8, -0.5], [1.0, 0.92, 0.8], 3.2, [0.7, 0.82, 1.0], [0.6, 0.5, 0.4], 1.1, [0.8, 0.9, 1.0], 0.4, [1.06, 1.02, 0.95], [0.5, 0.56, 0.8], 0.6),
      grade: G(1.1, 1.0, [0.08, 0.1, 0.2]), haze: { color: [0.85, 0.9, 1.0], near: 14, far: 70 } } },
  nature: { time: 'day', words: ['forest', 'pine forest', 'meadow', 'woods', 'woodland', 'glade'], about: 'forest meadow at golden hour', dark: false,
    practicals: [], lightAt: null,
    look: { look: { ...FINISH, bloom: 0.6 }, light: L([0.45, 0.8, -0.35], [1.0, 0.78, 0.48], 4.2, [0.6, 0.72, 1.0], [0.6, 0.5, 0.3], 1.05, [1.0, 0.75, 0.5], 0.35, [1.1, 1.0, 0.82], [0.45, 0.5, 0.82], 0.2),
      grade: G(1.12, 1.05, [0.12, 0.1, 0.2]), haze: { color: [1.0, 0.8, 0.55], near: 10, far: 70 } } },
  hall: { time: 'night', words: ['palace', 'hall', 'bank', 'ballroom', 'lobby'], srcR: 0.75, about: 'palace hall or bank, chandeliers', dark: true,
    practicals: [[-2.0, 3.0, 3.1], [2.5, 3.0, 3.1], [7.0, 3.0, 3.1], [11.0, 3.0, 3.1]], lightAt: [3.6, 5.6, 1.6],
    look: { look: { ...FINISH, bloom: 0.6 }, light: L([0.3, 0.8, -0.55], [1.0, 0.85, 0.62], 3.0, [0.7, 0.62, 0.6], [0.55, 0.32, 0.2], 1.0, [1.0, 0.7, 0.45], 0.5, [1.1, 1.0, 0.85], [0.5, 0.42, 0.62], 1.0),
      grade: G(1.15, 1.0, [0.14, 0.06, 0.12]), haze: { color: [0.8, 0.55, 0.35], near: 10, far: 50 } } },
  ruins: { time: 'day', words: ['ruins', 'ruined city', 'wasteland'], about: 'ruined empty city, wrecks, fires', dark: false,
    practicals: [[-2.4, 3.2, 1.2], [6.5, 3.8, 1.2]], lightAt: null,
    look: { look: { ...FINISH, bloom: 0.55 }, light: L([-0.4, 0.75, -0.45], [1.0, 0.7, 0.42], 3.6, [0.62, 0.62, 0.7], [0.55, 0.4, 0.28], 0.95, [1.0, 0.65, 0.4], 0.35, [1.1, 0.95, 0.78], [0.38, 0.5, 0.66], 0.6),
      grade: G(1.1, 0.95, [0.06, 0.14, 0.18]), haze: { color: [0.95, 0.68, 0.45], near: 8, far: 55 } } },
  rooftop: { time: 'night', words: ['rooftop', 'roof terrace'], srcR: 0.4, about: 'city rooftop at dusk, lanterns', dark: true,
    practicals: [[-3.0, 2.8, 2.4], [0.0, 2.8, 2.4], [3.0, 2.8, 2.4], [6.0, 2.8, 2.4], [9.0, 2.8, 2.4]], lightAt: [3.6, 3.2, 1.0],
    look: { look: { ...FINISH, bloom: 0.65 }, light: L([0.5, 0.75, -0.3], [1.0, 0.6, 0.55], 2.6, [0.55, 0.45, 0.85], [0.4, 0.26, 0.3], 1.0, [0.9, 0.55, 0.8], 0.45, [1.08, 0.92, 0.95], [0.4, 0.36, 0.78], 1.2),
      grade: G(1.2, 1.05, [0.12, 0.06, 0.22]), haze: { color: [0.75, 0.5, 0.7], near: 12, far: 80 } } },
};
export const WORLD_NAMES = Object.keys(WORLDS);
export const LOOKS = Object.fromEntries(Object.entries(WORLDS).map(([k, w]) => [k, w.look]));
// extras (people in a world that is not empty): spots behind and beside the lead, facing each other in pairs
export const EXTRAS = [[-2.6, 2.0, 30], [-1.6, 2.4, 210], [4.2, 2.2, 330], [5.2, 2.6, 150], [8.0, 1.8, 20]];
// mood layer (round 5): the same worlds lit for drama. Round 4's review: "flat light, evenly lit close shots". The key is
// stronger against a weaker fill and sky (the shade side reads), the sun comes low from the side in the day worlds (golden
// hour in the meadow, fire glow in the ruins), bloom is up a little for the practicals, and a close camera (under 5.5 m)
// melts the room behind the lead (director.js dofAuto), and the sun worlds get light shafts. The set adds a rim light from behind the lead (kit/sets/worlds.js).
const SHAFTS = new Set(['nature', 'ruins', 'office', 'hall']);   // sun shafts through the trees, the shells and the windows
const SIDE = { nature: [0.8, 0.25, -0.3], ruins: [-0.75, 0.3, -0.35], office: [0.6, 0.55, -0.45] };
const moody = (k, { look, light, grade, haze }) => ({ haze, grade: { ...grade, shadow: { ...grade.shadow, k: 0.3 } },
  look: { ...look, bloom: Math.min(0.8, look.bloom + 0.12), vig: look.vig + 0.06, dofAuto: { below: 5.5, gain: 0.8 }, ...(SHAFTS.has(k) ? { shafts: 0.018 } : {}) },
  light: { ...light, sunDir: SIDE[k] || light.sunDir, power: light.power * 1.15, fillPower: light.fillPower * 0.5, hemi: light.hemi * 0.8,
    ...(k === 'nature' ? { sun: [1.0, 0.66, 0.36] } : {}) } });
export const LOOKS_MOOD = Object.fromEntries(Object.entries(WORLDS).map(([k, w]) => [k, moody(k, w.look)]));
// the rim light each world's set adds with the mood layer: colour and power (a directional light from behind and above)
export const RIM = { home: [[1.0, 0.7, 0.42], 1.6], city: [[0.55, 0.75, 1.0], 2.0], office: [[1.0, 0.92, 0.8], 1.4], nature: [[1.0, 0.72, 0.4], 2.2],
  hall: [[1.0, 0.78, 0.5], 1.8], ruins: [[1.0, 0.55, 0.28], 2.2], rooftop: [[1.0, 0.55, 0.65], 1.8] };
// palette layer (P1q round 3, rank 4 "colour script"): one film palette over the mood worlds. Rick's places differ in light
// (hall, square, gate) but share one palette (red, gold, blue, warm shade); ours were seven unrelated grades. Each world keeps its
// own key (sun colour and power, practicals) and moves its shade tint, sky, ground, haze and grade shadow FILM_K of the way to
// the film's: a warm plum shade, an amber haze, a gold-white lit side.
export const FILM = { shade: [0.46, 0.4, 0.66], lit: [1.08, 0.98, 0.84], sky: [0.56, 0.56, 0.78], ground: [0.5, 0.34, 0.24], haze: [0.86, 0.62, 0.42], shadow: [0.12, 0.06, 0.14], fill: [1.0, 0.72, 0.5] };
export const FILM_K = 0.55;
const mix = (a, b, k = FILM_K) => a.map((v, i) => +(v + (b[i] - v) * k).toFixed(3));
// rickwhy (01/12): rick's places swing from dark to bright (p90-p10 of the frames' mean grey 76, ours 55) at a calmer saturation (HSV
// S 106, ours 135). So each place is LIT brighter or darker by its key (KEY: the sun and lamps x k, the sky and fill x k for a
// night place), never graded; only the grade's saturation comes down (SAT)
export const KEY = { office: 1.9, nature: 1.8, hall: 1.2, ruins: 1.1, rooftop: 0.7, home: 0.55, city: 0.5 };
export const SAT = { city: 0.68, home: 0.72, rooftop: 0.72 }, SAT_DAY = 0.8;
const filmy = (k, { look, light, grade, haze }, K = KEY[k] ?? 1) => { const dim = K < 1 ? K : 1;   // a day place: the sun, sky and fill up; a night place: the sky and fill down, its lamps a little up
  return { look, haze: { ...haze, color: mix(haze.color, FILM.haze) },
    grade: { ...grade, sat: SAT[k] ?? SAT_DAY, shadow: { ...grade.shadow, c: mix(grade.shadow.c, FILM.shadow) } },
    light: { ...light, power: +(light.power * K).toFixed(3), lamp: +(light.lamp * Math.min(1.25, Math.max(1, 1 / K))).toFixed(3), hemi: +(light.hemi * (K < 1 ? 0.8 * K : Math.min(1.4, K))).toFixed(3), fillPower: +(light.fillPower * (K < 1 ? dim : Math.min(1.4, K))).toFixed(3),
      shade: mix(light.shade, FILM.shade), lit: mix(light.lit, FILM.lit), sky: mix(light.sky, FILM.sky), ground: mix(light.ground, FILM.ground), fill: mix(light.fill, FILM.fill) } }; };
export const LOOKS_FILM = Object.fromEntries(Object.entries(LOOKS_MOOD).map(([k, w]) => [k, filmy(k, w)]));
// unify layer (P1q A/B, B: one world per reel): the palette layer pulls each place FILM_K (0.55) of the way to the film palette
// and keeps a saturation per place; rick's places share one palette outright. Here every place takes ONE_K (0.9) of the film's
// shade, lit, sky, ground, haze, fill and shadow and one saturation (ONE_SAT, rick's mean is ~0.4 HSV S) at one hour (KEY_ONE).
// One hour too (blind round 1 of the A/B test: every "no" named day vs night): each place's key comes from KEY_ONE, all late
// afternoon, the interiors a little under (their lamps on), never a night key.
export const ONE_K = 0.9, ONE_SAT = 0.76, KEY_ONE = { office: 1.3, nature: 1.3, hall: 1.1, ruins: 1.1, rooftop: 1.0, city: 1.0, home: 0.85 };
const oneish = (k, w) => { const f = filmy(k, w, KEY_ONE[k] ?? 1), m = (a, b) => a.map((v, i) => +(v + (b[i] - v) * ONE_K).toFixed(3)), L0 = w.light;
  return { ...f, haze: { ...f.haze, color: m(w.haze.color, FILM.haze) }, grade: { ...f.grade, sat: ONE_SAT, shadow: { ...f.grade.shadow, c: m(w.grade.shadow.c, FILM.shadow) } },
    light: { ...f.light, shade: m(L0.shade, FILM.shade), lit: m(L0.lit, FILM.lit), sky: m(L0.sky, FILM.sky), ground: m(L0.ground, FILM.ground), fill: m(L0.fill, FILM.fill) } }; };
export const LOOKS_ONE = Object.fromEntries(Object.entries(LOOKS_MOOD).map(([k, w]) => [k, oneish(k, w)]));
