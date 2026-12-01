// rick-remix acts (b1a): rick 0-60 s rebuilt shot by shot from ~/.claude/orchestrate/dream-studio/p1q/remix/storyboard.json.
// One act per place; a place shown again (the hall, the farm) is one act with several `show` windows. Joins as the sheet says:
// a whip or a hard cut inside a place is a `direct` shot (kit/acting/director.js); a dissolve or a whip between places is the
// act window (engine/play.js: a window's dissolve is centred on its `from`, rick's f0 is the blend's midpoint).
// ?try=<SHOT>:<reading> switches a conflict reading on one shot (CONFLICTS.md): see READ below.
import '/styles/stick-man/kit/fx/make.js';
import { STAND, BREATH } from '/styles/stick-man/kit/film.js';
import { LOOKS_FILM } from '/styles/stick-man/kit/templates/worlds.js';
import { INV, EMP, GRD, CRT, BYS } from '/films/rick-remix/cast.js';
import { FIX, CAP_LINE } from '/films/rick-remix/fixes.js';
import { WAY as SET3 } from '/films/rick-remix/set3.js';
import { CANON, CU_LENS, CU_KINDS, relens as relensTo } from '/films/rick-remix/canon.js';
import { L2 } from '/films/rick-remix/l2.js';
import { FLAT, FLAT_LOOK } from '/films/rick-remix/flat.js';   // ?try=FLAT:1 (flat.js)   // ?try=L2:1 (l2.js)
import { ALLOUT, PEAK } from '/films/rick-remix/a1.js';   // ?try=ALLOUT:1 (a1.js)
import { A3 } from '/films/rick-remix/a3.js';   // ?try=ALLOUT:1 (a3.js)

const QS = new URLSearchParams(globalThis.location?.search || '');
// the defaults are each conflict's winner (CONFLICTS.md); ?try= overrides one
export const READ = { SH020: 'lens85', ...Object.fromEntries((QS.get('try') || '').split(',').filter(Boolean).map(x => x.split(':'))) };
// rick's shot starts (the sheet's f0), the end frame last
export const F0 = { SH010: 0, SH020: 25, SH030: 67, SH040: 92, SH050: 160, SH060: 224, SH070: 406, SH080: 536, SH090: 613, SH100: 676, SH110: 722, SH120: 806,
  SH130: 892, SH140: 956, SH150: 992, SH160: 1118, SH170: 1214, SH180: 1309, SH190: 1381, SH200: 1421, SH210: 1459, SH220: 1667, SH230: 1751 };
export const CUTS = [...Object.values(F0), 1800];
const LAST = 1799;

// ---- helpers
const C = (pos, aim, lens) => ({ pos, aim, lens });
const hold = (f, extra) => ({ f, pose: STAND, cycle: BREATH, ease: 'snap', ...extra });
const key = (f, extra) => ({ f, pose: STAND, cycle: BREATH, ...extra });
// a shot of the director: at f, kind cut | whip | dissolve | move (n frames), cam, and a move to `to` over [m0, m1]
const shot = (id, f, cut, n, intent, cam, to, m0, m1, ease = 'inout') => ({ at: { f }, intent, why: `P1 · ${id} as rick`, cut, ...(n ? { n } : {}), cam,
  ...(to ? { to, move: { from: { f: m0 }, dur: m1 - m0, ease } } : {}), ...(to ? { drift: 0 } : {}) });   // a held shot breathes (act directDrift)
// arms
const ARM = (raise, swing, elbow) => ({ raise, swing, elbow, roll: 0 });
const FINGER_UP = { armR: ARM(60, 40, 120) }, FLING = { armL: ARM(150, 20, 30), armR: ARM(150, 20, 30) }, HAND_JAR = { armL: ARM(40, 20, 50) };
const night = (L, k = 0.45) => ({ ...L, light: { ...L.light, power: L.light.power * k, hemi: 1.2, sun: [0.62, 0.7, 1.0], sky: [0.45, 0.55, 1.0], ground: [0.3, 0.3, 0.5], fill: [0.5, 0.55, 1.0], fillPower: 0.9, shade: [0.4, 0.42, 0.85] }, grade: { ...L.grade, exp: 1.35, sat: 0.9 } });
const haze = (L, near, far) => ({ ...L, haze: { ...(L.haze || { color: [0.8, 0.7, 0.6] }), near, far } });
const expo = (L, k) => ({ ...L, grade: { ...L.grade, exp: +(L.grade.exp * k).toFixed(3) } });
const DRIFT = +(READ.DRIFT || 0);   // ?try=DRIFT:0.06 breathes held shots (director.js:21); v8 scored the same as v7 (R1A.md), so off
const BASE = { fps: 30, glasses: false, style: 'kaiships', lines: [], captions: { mode: 'word' }, directDrift: DRIFT, beats: [], overlays: [], steps: 'all' };
const SET = '/films/rick-remix/set.js';

// ---- the throne hall: SH010-SH060, SH080, SH090, SH110
const ty = 9.5;   // the throne's y
export const HALL = {
  ...haze(LOOKS_FILM.hall, 18, 90), grade: { ...LOOKS_FILM.hall.grade, sat: 0.55 }, ...BASE, ...(READ.MBLUR ? { look: { ...haze(LOOKS_FILM.hall, 18, 90).look, mblur: { px: +READ.MBLUR, k: 0.9 } } } : {}), name: 'hall', title: 'rick-remix', frames: [0, LAST],
  show: [{ from: 0 }, { from: F0.SH080, dissolve: 9 }, { from: F0.SH110, dissolve: 7 }],
  set: 'rr-hall', setModule: SET, setOpts: { place: 'hall', throneY: ty, jarAt: [0.9, 0.3, 0], ballFrogs: [7] },
  cast: {
    inv: INV.cast({ at: [-0.55, -0.35, 0], yaw: 10, expr: 'proud', focus: 'camera', lead: true }),
    emp: EMP.cast({ at: [0, ty - 0.9, 0], yaw: 0, expr: 'y_stern', focus: 'camera' }),
    g1: GRD.cast({ at: [-1.1, ty - 1.1, 0], yaw: 10, expr: 'y_stern', focus: 'camera' }),
    g2: GRD.cast({ at: [1.1, ty - 1.1, 0], yaw: -10, expr: 'y_stern', focus: 'camera' }),
  },
  anim: {
    inv: [hold(0, { pos: [-0.55, -0.35], yaw: 15, expr: 'proud', look: 'camera', ...HAND_JAR }), key(14, { expr: 'happy', ...HAND_JAR, t: 6 }), hold(23, { pos: [-6, -6], yaw: 0 }),
      hold(92, { pos: [-0.55, -0.35], yaw: 15, expr: 'y_stern', look: 'camera' }), key(110, { expr: 'y_alert', ...FINGER_UP, t: 8 }), key(140, { expr: 'y_sweat', ...FLING, t: 8 }),
      hold(536, { pos: [0.05, -2.0], yaw: 0, expr: 'y_shock', look: [0, ty, 3] }), key(560, { expr: 'y_fear', t: 8 })],
    emp: [hold(0, { pos: [0, ty - 0.9], yaw: 0, expr: 'y_stern', look: 'camera' }), key(175, { expr: 'y_stern', t: 6 }), key(190, { expr: 'laugh', spine: { bend: -8 }, t: 8 }),
      hold(613, { pos: [0, ty - 0.9], yaw: 0, expr: 'y_stern', look: 'camera', armR: ARM(40, 60, 90) }),
      hold(722, { pos: [0, ty - 0.9], yaw: 0, expr: 'laugh', look: 'camera' }), key(765, { expr: 'y_suspicious', t: 10 })],
    g1: [hold(0, { pos: [-1.1, ty - 1.1], yaw: 10, expr: 'y_stern' }), key(190, { expr: 'laugh', spine: { bend: -6, side: 6 }, t: 8 }), hold(722, { pos: [-7, ty - 1.1] })],
    g2: [hold(0, { pos: [1.1, ty - 1.1], yaw: -10, expr: 'y_stern' }), key(192, { expr: 'laugh', spine: { bend: -6, side: -6 }, t: 8 }), hold(722, { pos: [7, ty - 1.1] })],
  },
  make: {},
  direct: [
    shot('SH010', 0, 'cut', 0, 'ms', C([-0.25, -3.5, 1.5], [0.25, 0.2, 1.45], 35), C([-0.25, -3.2, 1.5], [0.25, 0.2, 1.45], 35), 0, 22, 'linear'),
    shot('SH020', 22, 'whip', 7, 'cu', C([-1.55, -1.0, 1.5], [-0.15, 0.3, 1.3], 50), C([-1.57, -1.02, 1.46], [-0.17, 0.3, 1.26], 50), 29, 60, 'linear'),
    shot('SH030', 55, 'whip', 14, 'wide', C([0.9, -1.75, 2.95], [0.1, ty - 1, 1.45], 50), C([0.9, -1.8, 2.95], [0.1, ty - 1, 1.45], 50), 75, 91, 'out'),
    shot('SH040', 92, 'cut', 0, 'ms', C([-0.3, -3.5, 1.5], [0.2, 0.2, 1.45], 35), C([-0.35, -3.0, 1.5], [0.1, 0.1, 1.45], 35), 92, 140, 'linear'),
    shot('SH040b', 141, 'move', 9, 'mcu', C([-0.55, -2.3, 1.55], [-0.5, -0.35, 1.55], 35)),
    shot('SH050', 160, 'whip', 10, 'low', C([0, ty - 3.7, 0.85], [0, ty, 1.8], 30), C([0, ty - 2.9, 0.85], [0, ty, 1.8], 30), 167, 186),
    shot('SH050b', 186, 'move', 36, 'low', C([0, ty - 3.9, 0.85], [0, ty, 1.8], 30)),
    shot('SH060', 220, 'dissolve', 9, 'wide', C([0.2, -8.0, 2.8], [0.8, 0.3, 1.4], 28), C([0.6, -3.0, 1.8], [0.85, 0.3, 1.3], 28), 220, 370, 'linear'),
    shot('SH060b', 370, 'move', 32, 'insert', C([0.9, -2.0, 0.95], [0.9, -1.1, 0.5], 45)),
    shot('SH080', 536, 'cut', 0, 'wide', C([-0.1, -6.4, 1.8], [0.4, 0.3, 1.4], 30), C([-0.1, -6.1, 1.8], [0.4, 0.3, 1.4], 30), 542, 588, 'linear'),
    shot('SH080b', 588, 'move', 18, 'insert', C([-0.3, -1.6, 0.95], [-0.09, -0.69, 0.5], 45)),
    shot('SH090', 609, 'dissolve', 9, 'cu', C([0.0, ty - 3.2, 1.45], [0.0, ty - 0.9, 1.45], 85), C([0.0, ty - 4.0, 1.85], [0, ty - 0.9, 1.6], 45), 612, 670),
    shot('SH110', 722, 'cut', 0, 'mcu', C([0, ty - 6.2, 1.6], [0, ty - 0.6, 1.7], 35), C([0, ty - 5.4, 1.6], [0, ty - 0.6, 1.7], 35), 722, 806, 'linear'),
  ],
};

// ---- the balcony over the plaza: SH070
const BALCONY = {
  ...haze(LOOKS_FILM.office, 120, 700), ...BASE, name: 'balcony', show: [{ from: F0.SH070, dissolve: 13 }],
  set: 'rr-balcony', setModule: SET, setOpts: { place: 'balcony' },
  cast: { emp: EMP.cast({ at: [0, -0.2, 0], yaw: 0, expr: 'y_stern', focus: 'camera' }) },
  anim: { emp: [hold(406, { pos: [0, -0.2], yaw: 0, expr: 'y_stern', look: 'camera' }), key(470, { neck: { turn: 15 }, t: 12 }), key(500, { neck: { turn: 0 }, t: 12 })] },
  direct: [
    shot('SH070', 400, 'cut', 0, 'ms', C([0, -2.7, 1.75], [0, 0, 1.6], 40), C([0, -7.0, 5.2], [0, 30, -6], 40), 412, 450),
    shot('SH070b', 462, 'move', 60, 'ms', C([0, -3.0, 1.85], [0, 0, 1.6], 40)),
  ],
};

// ---- the banquet: SH100
const BANQUET = {
  ...expo(haze(LOOKS_FILM.home, 20, 90), 0.72), ...BASE, name: 'banquet', show: [{ from: F0.SH100, dissolve: 11 }],
  set: 'rr-banquet', setModule: SET, setOpts: { place: 'banquet' },
  cast: Object.fromEntries(CRT.map((p, i) => [`c${i}`, p.cast({ at: i ? [1.75, -2.6 + i * 1.3, 0] : [-1.75, -2.2, 0], yaw: i ? -70 : 60, expr: 'laugh', posture: 'sit' })])),
  anim: Object.fromEntries(CRT.map((p, i) => [`c${i}`, [hold(670, { pos: i ? [1.75, -2.6 + i * 1.3] : [-1.75, -2.2], yaw: i ? -70 : 60, expr: 'laugh', look: 'camera', spine: { bend: -10 } }),
    ...(i ? [key(690 + i * 3, { spine: { bend: 6 }, t: 6 }), key(704 + i * 3, { spine: { bend: -8 }, t: 6 })] : [key(695, { spine: { bend: -35 }, ...FLING, t: 10 })])]])),
  direct: [shot('SH100', 670, 'cut', 0, 'wide', C([-1.7, -4.4, 2.3], [0.8, 0.4, 0.95], 35), C([-1.55, -4.0, 2.25], [0.8, 0.4, 0.95], 35), 670, 722, 'linear')],
};

// ---- the city gate: SH120
const GATE = {
  ...haze(LOOKS_FILM.office, 80, 500), ...BASE, name: 'gate', show: [{ from: F0.SH120, dissolve: 9 }],
  set: 'rr-gate', setModule: SET, setOpts: { place: 'gate' },
  cast: { inv: INV.cast({ at: [0, 11.5, 0], yaw: 0, expr: 'y_shock' }), c0: CRT[0].cast({ at: [-1.8, -3.4, 0], yaw: 40, expr: 'grin' }), c1: CRT[1].cast({ at: [1.9, -3.0, 0], yaw: -40, expr: 'grin' }) },
  anim: { inv: [hold(800, { pos: [0, 11.5], yaw: 0, expr: 'y_shock', ...FLING })], c0: [hold(800, { pos: [-1.8, -3.4], yaw: 40, expr: 'laugh' })], c1: [hold(800, { pos: [1.9, -3.0], yaw: -40, expr: 'laugh' })] },
  direct: [shot('SH120', 800, 'cut', 0, 'wide', C([0, -11, 1.5], [0, 10, 4.0], 26), C([0, -9.2, 1.5], [0, 10, 4.0], 26), 800, 892, 'linear')],
};

// ---- the hill at sunset: SH130
const HILL = {
  ...haze(LOOKS_FILM.rooftop, 60, 400), ...BASE, name: 'hill', show: [{ from: F0.SH130, dissolve: 10 }],
  set: 'rr-hill', setModule: SET, setOpts: { place: 'hill' },
  cast: { inv: INV.cast({ at: [0.9, 0, 0], yaw: -80, expr: 'y_strain' }) },
  anim: { inv: [hold(886, { pos: [0.4, 0], yaw: -80, expr: 'y_strain', spine: { bend: 18 }, armL: ARM(30, -40, 20), armR: ARM(30, -40, 20) }), key(950, { pos: [1.2, 0], t: 60 })] },
  direct: [shot('SH130', 886, 'cut', 0, 'low', C([-2.2, -9, 0.4], [-1.6, 0, 1.9], 35), C([0.6, -9, 0.4], [1.2, 0, 1.9], 35), 886, 956, 'linear')],
};

// ---- the farm by day: SH140, SH190, SH220, SH230
const FARM = {
  ...haze(LOOKS_FILM.nature, 120, 700), ...BASE, name: 'farm',
  show: [{ from: F0.SH140, dissolve: 11 }, { from: F0.SH190, dissolve: 11 }, { from: F0.SH220, dissolve: 6 }],
  set: 'rr-farm', setModule: SET, setOpts: { place: 'farm', jarAt: [2.4, 1.2, 0] },
  cast: { inv: INV.cast({ at: [-0.9, -0.2, 0], yaw: 20, expr: 'sad', posture: 'sit' }) },
  anim: { inv: [hold(950, { pos: [-0.9, -0.2], yaw: 20, expr: 'sad', look: 'camera' }), key(975, { neck: { tilt: 8 }, t: 10 }),
    hold(1375, { pos: [-0.6, -1.4], yaw: 0, expr: 'y_calm', look: 'camera' }), key(1400, { yaw: 160, t: 12 }),
    hold(1660, { pos: [-9, -9], yaw: 0 })] },
  direct: [
    shot('SH140', 950, 'cut', 0, 'wide', C([0.4, -7.5, 2.2], [0.6, 10, 3.4], 30), C([0.4, -7.0, 2.2], [0.6, 10, 3.4], 30), 950, 992, 'linear'),
    shot('SH190', 1375, 'cut', 0, 'ms', C([0.9, -6.5, 1.5], [1.0, 20, 3.5], 32), C([0.9, -6.0, 1.5], [1.0, 20, 3.5], 32), 1375, 1417, 'linear'),
    shot('SH190b', 1417, 'move', 5, 'ms', C([0.9, -6.0, 1.5], [-6, 20, 14], 32)),
    shot('SH220', 1660, 'cut', 0, 'mcu', C([0.3, -0.9, 0.5], [1.35, 1.2, 1.1], 40), C([0.45, -0.6, 0.5], [1.35, 1.2, 1.1], 40), 1660, 1751, 'linear'),
    shot('SH230', 1748, 'dissolve', 9, 'low', C([1, -10, 1.5], [60, 230, 100], 85), C([1, -10, 1.5], [60, 230, 92], 85), 1748, 1783, 'linear'),
    shot('SH230b', 1784, 'move', 15, 'low', C([1, -10, 1.6], [2.4, 1.2, 1.3], 40)),
  ],
};

// ---- the farm by night: SH150
const FARMNIGHT = {
  ...haze(night(LOOKS_FILM.nature), 120, 700), ...BASE, name: 'farmnight', show: [{ from: F0.SH150, dissolve: 9 }],
  set: 'rr-farmnight', setModule: SET, setOpts: { place: 'farm', night: true, jarAt: [2.4, 1.2, 0] },
  cast: { inv: INV.cast({ at: [2.2, 0.0, 0], yaw: 0, expr: 'sleep', posture: 'sit' }) },
  anim: { inv: [hold(986, { pos: [2.2, 0.0], yaw: 0, expr: 'sleep', look: 'camera' }), key(1050, { expr: 'y_shock', t: 6 }), key(1080, { expr: 'y_fear', t: 8 })] },
  direct: [shot('SH150', 986, 'cut', 0, 'cu', C([1.85, -1.1, 1.15], [2.05, 0.4, 1.15], 40), C([2.2, -7.5, 1.7], [2.4, 1.2, 1.5], 35), 1000, 1110, 'inout')],
};

// ---- the bars at night: SH160
const BARS = {
  ...expo(haze(night(LOOKS_FILM.city, 2.0), 60, 400), 1.3), ...BASE, name: 'bars', show: [{ from: F0.SH160, dissolve: 8 }],
  set: 'rr-bars', setModule: SET, setOpts: { place: 'bars' },
  cast: { inv: INV.cast({ at: [0, 7, 0], yaw: 0, expr: 'y_panic' }) },
  anim: { inv: [hold(1112, { pos: [0, 7], yaw: 0, expr: 'y_panic', look: 'camera' }), key(1160, { pos: [0, 1.3], t: 40, expr: 'y_sweat' }), key(1190, { expr: 'c_shout', ...FLING, t: 6 })] },
  direct: [shot('SH160', 1112, 'cut', 0, 'wide', C([0, -4.4, 2.9], [0, 1, 2.9], 28), C([0, -3.2, 2.8], [0, 1, 2.8], 28), 1112, 1214, 'linear')],
};

// ---- the wall walk at night: SH170
const WALLWALK = {
  ...haze(night(LOOKS_FILM.city, 1.3), 60, 400), ...BASE, name: 'wallwalk', show: [{ from: F0.SH170, dissolve: 8 }],
  set: 'rr-wallwalk', setModule: SET, setOpts: { place: 'wallwalk' },
  cast: { g1: GRD.cast({ at: [0.9, -0.2, 0], yaw: 20, expr: 'c_shout' }), g2: GRD.cast({ at: [-0.6, 4.0, 0], yaw: 10, expr: 'grin' }) },
  anim: { g1: [hold(1208, { pos: [0.9, -0.2], yaw: 20, expr: 'c_shout', look: 'camera', ...FINGER_UP }), key(1280, { expr: 'laugh', t: 6 })], g2: [hold(1208, { pos: [-0.6, 4.0], yaw: 10, expr: 'grin' }), key(1282, { expr: 'laugh', t: 6 })] },
  direct: [shot('SH170', 1208, 'cut', 0, 'ms', C([1.6, -2.5, 3.2], [-1.0, 6, 0.8], 28))],
};

// ---- the street before the wall at night: SH180
const STREET = {
  ...haze(night(LOOKS_FILM.city, 1.6), 60, 400), ...BASE, name: 'street', show: [{ from: F0.SH180, dissolve: 8 }],
  set: 'rr-street', setModule: SET, setOpts: { place: 'nightstreet' },
  cast: { inv: INV.cast({ at: [0, 4, 0], yaw: 0, expr: 'sad' }) },
  anim: { inv: [hold(1303, { pos: [0, 2.6], yaw: 0, expr: 'sad', look: 'camera', neck: { nod: 14 } }), key(1378, { pos: [0, 1.2], t: 70 })] },
  direct: [shot('SH180', 1303, 'cut', 0, 'wide', C([0, -2.8, 1.2], [0, 4, 2.7], 32), C([0, -3.0, 1.2], [0, 4, 2.7], 32), 1315, 1380, 'linear')],
};

// ---- the city from the hill, the palace falls: SH200
const RUINS = {
  ...haze(LOOKS_FILM.nature, 150, 900), ...BASE, name: 'ruins', show: [{ from: F0.SH200, whip: 7, dir: -1 }],
  set: 'rr-ruins', setModule: SET, setOpts: { place: 'ruins' },
  make: { dust: { kind: 'smoke', at: [0, 66, 2], size: 5, count: 30, column: true, life: 6, rise: 2.0, color: [0.9, 0.74, 0.6] } },
  beats: [{ f: 1415, who: 'dust', do: 'fire' }],
  cast: {}, anim: {},
  direct: [shot('SH200', 1415, 'cut', 0, 'wide', C([0, -12, 5], [0, 66, 5], 60), C([0, -12, 5], [0, 66, 12], 60), 1421, 1459, 'linear')],
};

// ---- inside the jar: SH210
const JARIN = {
  ...expo(LOOKS_FILM.hall, 1.5), ...BASE, name: 'jarin', show: [{ from: F0.SH210, dissolve: 21 }],
  set: 'rr-jarin', setModule: SET, setOpts: { place: 'jarin' },
  make: { pendulum: { kind: 'ao_anim', prop: 'pendulum' } }, cast: {}, anim: {},
  direct: [shot('SH210', 1449, 'cut', 0, 'top', C([0, -0.4, 4.2], [0, 0, -0.8], 24), C([0.8, -0.6, 2.4], [0, 0, -0.8], 24), 1449, 1540),
    shot('SH210b', 1540, 'move', 50, 'top', C([1.4, 0.6, 2.0], [0.2, 0, -0.8], 24)),
    shot('SH210c', 1590, 'move', 70, 'insert', C([1.2, -1.4, 0.4], [1.6, 0, -0.6], 30))],
};

export const ACTS = [BALCONY, BANQUET, GATE, HILL, FARM, FARMNIGHT, BARS, WALLWALK, STREET, RUINS, JARIN];

// ---- conflict readings (inventory.md section 2), one shot each, by ?try=<SHOT>:<reading>
// C2 lens kit, SH020: the same framing on another lens (the camera slides along its aim line): lens85 (kit, CP:90 "85 mm+ for
//    close-ups"), lens40 (oneline-plan.mjs FRAMING CU 40); the default is the kit's 50
const relens = (c, L) => c && { ...c, pos: c.aim.map((a, i) => +(a + (c.pos[i] - a) * L / c.lens).toFixed(3)), lens: L };
const at = id => HALL.direct.findIndex(x => x.why.includes(id + ' '));
if (READ.SH020 === 'lens85' || READ.SH020 === 'lens40') { const L = +READ.SH020.slice(4), k = at('SH020'), x = HALL.direct[k]; HALL.direct[k] = { ...x, cam: relens(x.cam, L), to: relens(x.to, L) }; }
// C2 lens kit, whole film: every shot on the nearest kit lens (PREPRO.md:62-68, CP:191 "no option uses a lens outside the kit"),
//    framing kept; ?try=ALL:free keeps the lens each shot was matched to rick with (26-60 mm)
const KIT = [24, 35, 50, 85, 135], near = L => KIT.reduce((a, b) => (Math.abs(b - L) < Math.abs(a - L) ? b : a));
if (READ.ALL !== 'free') for (const A of [HALL, ...ACTS]) A.direct = A.direct.map(x => READ[x.why.split(' ')[2]] ? x : ({ ...x, cam: x.cam && relens(x.cam, near(x.cam.lens)), to: x.to && relens(x.to, near(x.to.lens)) }));
// C1 pace, SH020: 'nocut' = the gate's reading (fewer hard cuts: SH010 runs on through SH020's 42 frames, no whip to the insert)
if (READ.SH020 === 'nocut') HALL.direct.splice(at('SH020'), 1);
// C3 cut vs flight, SH050: 'fly' = one continuous flight (kit/README.md flyCam: never cuts): the camera glides 16 f from SH040's
//    framing to the throne instead of whipping in 10 f
if (READ.SH050 === 'fly') { const k = at('SH050'); HALL.direct[k] = { ...HALL.direct[k], cut: 'move', n: 30 }; }
// C5 hold length, SH210 (rick's 6.9 s take): 'static' = PREPRO T2 read as a held frame (no move, the cap waived by a reason);
//    the default is the moving long take (push, orbit) that satisfies both the 4.5 s hold cap and cutgate's 6.5 s take
if (READ.SH210 === 'static') JARIN.direct = [{ ...JARIN.direct[0], to: undefined, move: undefined, hold: 'C5 reading A: one held frame' }];

// ---- matrix fixes (fixes.js, MATRIX.md): opt-in, ?try=CAP:1 | PAINT:1 | FRAME:1 | SMOKE:1 (HAT:1 is in cast.js)
if (FIX.CAP) HALL.lines = [CAP_LINE];   // R1's lines carry the film's captions (engine/play.js createCaptions); words in vo/words.json
if (FIX.PAINT) { GATE.setOpts = { ...GATE.setOpts, paint: true }; STREET.setOpts = { ...STREET.setOpts, paint: true }; }
// SH170 as rick frames it: a high camera close behind the near guard's right shoulder, the guard big at lower right, the walk
// running away to the lit tower door at upper left
if (FIX.FRAME) WALLWALK.direct = [shot('SH170', 1208, 'cut', 0, 'ms', C([1.75, -1.9, 2.25], [-0.7, 4.5, 1.65], 24), C([1.72, -1.75, 2.25], [-0.7, 4.5, 1.65], 24), 1214, 1309, 'linear')];
if (FIX.SMOKE || CANON) { RUINS.make = { smokeCol: { kind: 'ao_anim', prop: 'smokeCol' } }; RUINS.beats = []; RUINS.setOpts = { ...RUINS.setOpts, smoke: true }; }

// ---- Set3 (p1q set3, set3.js): ?try=SET3:a|b|c rebuilds the places, props, light and camera of SH020, SH110 and SH180; the people
// stay as they are. Off: nothing below runs.
if (SET3) {
  HALL.setOpts = { ...HALL.setOpts, set3: SET3 }; STREET.setOpts = { ...STREET.setOpts, set3: SET3 };
  const put = (A, id, s) => { const k = A.direct.findIndex(x => x.why.includes(id + ' ')); A.direct[k] = { ...s, why: `P1 · ${id} as rick (Set3)` }; };
  // SH020: the camera on the -x side looks along +x at the hero head (snout to frame left), the lattice window and candles
  // behind; rick drifts down-left about 2 px a frame
  put(HALL, 'SH020', { ...shot('SH020', 22, 'whip', 7, 'cu', C([-4.3, 1.02, 1.44], [0.2, 1.28, 1.3], 85), C([-4.3, 1.06, 1.39], [0.2, 1.32, 1.25], 85), 29, 66, 'linear'), dof: { gain: 1.2, band: [0.9, 1.1] } });
  // SH110: closer and a little higher, the throne filling the width behind the emperor; a slow push
  put(HALL, 'SH110', shot('SH110', 722, 'cut', 0, 'mcu', C([0, ty - 4.5, 1.45], [0, ty + 0.9, 1.3], 35), C([0, ty - 4.3, 1.45], [0, ty + 0.9, 1.3], 35), 722, 806, 'linear'));
  // SH180: the wall 24 m off across the upper half, the gate right of centre, he walks down the road at left of centre; slight pull
  put(STREET, 'SH180', shot('SH180', 1303, 'cut', 0, 'wide', C([0.7, -2.4, 1.45], [1.0, 24, 4.6], 35), C([0.7, -2.7, 1.45], [1.0, 24, 4.6], 35), 1315, 1380, 'linear'));
  // p1q L2 (l2.js, ?try=L2:1): the air runs every frame; the inventor carries the kit hand lantern in his right fist
  if (L2) { HALL.make = { ...(HALL.make || {}), l2air: { kind: 'ao_anim', prop: 'l2AirHall' } }; STREET.make = { ...(STREET.make || {}), l2air: { kind: 'ao_anim', prop: 'l2AirStreet' } };
    STREET.anim.inv = STREET.anim.inv.map((k, i) => (i === 0 ? { ...k, props: { R: 'handLantern' } } : k)); }
}

// ---- CANON (p1q lane L3, canon.js): ?try=CANON:1 carries Set3's painted way (on above: SET3 is 'c') to every place, the smoke
// column on (SMOKE), and every close shot (cu, mcu, insert) on the 40 mm close-up lens, the framing kept. Cut timing unchanged.
if (CANON) for (const A of [HALL, ...ACTS]) {
  A.setOpts = { ...A.setOpts, canon: true };
  A.direct = A.direct.map(x => CU_KINDS.includes(x.intent) ? { ...x, cam: relensTo(x.cam, CU_LENS), to: x.to && relensTo(x.to, CU_LENS) } : x);
}

// ---- ALLOUT lane A1 (a1.js): the outdoor worlds' per-frame pieces (the sun's rays, birds) run from one anim on every act
if (ALLOUT) for (const A of [HALL, ...ACTS]) A.make = { ...(A.make || {}), a1anim: { kind: 'ao_anim', prop: 'a1Anim' } };
// the farm's sunset (rick SH140, SH190, SH230 are warm, saturated, a pink haze): the grade a little warmer and fuller, the haze pink
if (ALLOUT) { const g = FARM.grade || {}; FARM.grade = { ...g, sat: +((g.sat ?? 1) * 1.22).toFixed(3), tint: [1.06, 0.97, 0.9] }; FARM.haze = { ...FARM.haze, color: [1, 0.8, 0.66] }; }
// SH070: a1.js builds the courtyard to the horizon under its own dome (r 650); the stage's 70 m sky dome under it is never seen in
// the picture, but it is the nearest sky the void pass reads (its id pass writes the dome's depth), so it is switched off here
if (ALLOUT) BALCONY.grade = { ...(BALCONY.grade || {}), sky: false };
// SH200 from the hill as rick: the lens up on the wooded hill over the city (a1.js ruins), the same lens and rise
if (ALLOUT) { const x = RUINS.direct[0]; RUINS.direct[0] = { ...x, cam: { pos: [0, -16, 30], aim: [0, 68, 5], lens: 38 }, to: { pos: [0, -16, 30], aim: [0, 68, 12], lens: 38 } }; }   // review r1: closer, the palace and its dust fill the middle as rick
// SH230 looks up the peak where it now stands (behind the castle, a1.js PEAK), the same lens and tilt down to the jar after
if (ALLOUT) { const k = FARM.direct.findIndex(x => x.why.includes('SH230 ')), x = FARM.direct[k]; FARM.direct[k] = { ...x, cam: { ...x.cam, aim: [PEAK[0], PEAK[1], PEAK[2] * 0.75] }, to: { ...x.to, aim: [PEAK[0], PEAK[1], PEAK[2] * 0.7] } }; }
// ---- ALLOUT (p1q all-out lane A3, a3.js): the crowds and FX run every frame; SH050's guards carry the spear; SH120's
// bystanders in brown and blue. Off: nothing below runs.
if (A3) {
  const run = (A, ...names) => { A.make = { ...(A.make || {}), ...Object.fromEntries(names.map(n => [n, { kind: 'ao_anim', prop: n }])) }; };
  run(BALCONY, 'a3Army'); run(HILL, 'a3Sun'); run(FARM, 'a3Camp', 'a3Slide'); run(FARMNIGHT, 'a3Camp'); run(WALLWALK, 'a3Wall'); run(RUINS, 'smokeCol'); RUINS.beats = [];
  for (const g of ['g1', 'g2']) HALL.anim[g] = HALL.anim[g].map((k, i) => (i === 0 ? { ...k, props: { R: 'spear' } } : k));
  const spots = [[-1.8, -3.4, 40], [1.9, -3.0, -40], [-3.7, 1.5, 60], [3.5, 2.6, -60], [-2.7, 6.2, 25]];
  GATE.cast = { inv: GATE.cast.inv, ...Object.fromEntries(BYS.map((p, i) => [`b${i}`, p.cast({ at: [spots[i][0], spots[i][1], 0], yaw: spots[i][2], expr: i % 2 ? 'grin' : 'laugh' })])) };
  GATE.anim = { inv: GATE.anim.inv, ...Object.fromEntries(BYS.map((p, i) => [`b${i}`, [hold(800, { pos: [spots[i][0], spots[i][1]], yaw: spots[i][2], expr: 'laugh', look: 'camera' }), key(830 + 7 * i, { spine: { bend: -8 }, t: 8 }), key(852 + 7 * i, { spine: { bend: 4 }, t: 8 })]])) };
}
// FLAT:1 (flat.js): the flat-2D look test's stage options on the film's first act (createStage reads them from it)
if (FLAT) HALL.look = { ...(HALL.look || {}), ...FLAT_LOOK };
// ---- p1q all-out lane A2 (allout-a2.js, ?try=ALLOUT:1): SH200 from high on the hill as rick, the ruined palace in the
// middle of the city below; off: nothing changes
if (ALLOUT && ALLOUT !== '0' && globalThis.RR_SH200 === 'a2') {   // integrator: A1's wider SH200 lens wins (the city wall, the column, the range, as rick); RR_SH200='a2' shows A2's close lens
  const at = (A, id) => A.direct.findIndex(x => x.why.includes(id + ' '));
  RUINS.direct[at(RUINS, 'SH200')] = shot('SH200', 1415, 'cut', 0, 'wide', C([0, -8, 26], [0, 69, 8], 50), C([0, -8, 27], [0, 69, 10], 50), 1421, 1459, 'linear');
}
