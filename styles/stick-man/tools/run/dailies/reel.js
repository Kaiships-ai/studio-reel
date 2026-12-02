// The dailies page (dev only): one kit prop in a shot, at its real size, beside two kit figures (TELLER stands at its
// side and looks at it, GUARD idles behind), under the kit's day light, a slow 3/4 camera move round it at eye level.
//   node styles/stick-man/tools/render/shot.mjs --film styles/stick-man/tools/run/dailies --query "prop=street/bench" --w 720 --h 1280 --mp4 ...
// tools/run/dailies.mjs renders it (stills, mp4, rows) and assetdoctor.mjs --dailies reads what it wrote.
import { STAND } from '/styles/stick-man/kit/acting/keys.js';
import { K } from '/styles/stick-man/motion-lib/base.js';
import { resolveProp } from '/styles/stick-man/kit/props/catalog.js';

const QS = new URLSearchParams(globalThis.location?.search || '');
const PROP = QS.get('prop') || 'street/bench', r = resolveProp(PROP), [w, d, h] = r.source === 'glb' ? [0, 1, 2].map(k => r.entry.hi[k] - r.entry.lo[k]) : r.entry.size;
const LAST = 119, side = Math.max(0.55, w / 2 + 0.45), back = Math.max(0.9, d / 2 + 0.8);
// the camera frames the prop and the standing figure beside it in a 9:16 frame: the narrow side (horizontal) sets the
// distance, the taller of the prop and a figure the height; from above eye level, so the floor (never a pale sky, valuegate's
// blown object) is behind them, aimed at the prop's middle
const LENS = 32, vHalf = Math.atan(12 / LENS), hHalf = Math.atan(Math.tan(vHalf) * 9 / 16), tall = Math.max(h, 1.75);
const half = Math.max(w / 2, side + 0.35) * 1.2, dist = Math.max(half / Math.tan(hHalf), 0.6 * tall / Math.tan(vHalf)) + d / 2;
const cam = az => { const a = az * Math.PI / 180; return { pos: [dist * Math.sin(a), -dist * Math.cos(a), 1.5 + 0.25 * dist], aim: [0, 0, Math.max(0.5, Math.min(tall, 1.8) * 0.45)], lens: LENS }; };
const stand = (at, yaw) => [K(0, { ...STAND, pos: at, yaw }, { ease: 'snap' }), { f: 1, clip: 'Idle_Stand_Loop', times: 3 }];
// view=close (dailies.mjs close.jpg, a square still): the prop alone, framed to its size, so a 9 cm watch fills the frame
// where the wide shot leaves it ~10 px (sp-experiment 02/12: colour unmeasured on 6 of 15 props, judges unsure on 7).
// Its bounding sphere just fills the frame from a 3/4 front view; a flat piece (a mat, a watch lying down) is seen
// from higher up so its face, not its edge, faces the camera. No figures: they would hold the frame's colour
export const CLOSE = QS.get('view') === 'close';
const CLENS = 50, cHalf = Math.atan(12 / CLENS), R = 0.5 * Math.hypot(w, d, h), flat = h < 0.25 * Math.max(w, d);
const closeCam = () => { const a = -35 * Math.PI / 180, el = (flat ? 55 : 22) * Math.PI / 180, cd = 0.95 * R / Math.sin(cHalf), aim = [0, 0, h / 2];
  return { pos: [aim[0] + cd * Math.sin(a) * Math.cos(el), aim[1] - cd * Math.cos(a) * Math.cos(el), aim[2] + cd * Math.sin(el)], aim, lens: CLENS }; };

export default {
  title: `dailies ${PROP}`, fps: 30, glasses: false, steps: 'all', captions: { mode: 'word' }, style: 'kaiships', directDrift: 0,
  lines: [], show: [{ from: 0 }], beats: [], overlays: [], frames: [0, LAST], name: 'dailies',
  look: { ao: 0.6, aoRadius: 0.5, shadowRadius: 2.0, sat: 1.0, con: 1.05, vig: 0.04, bloom: 0.05, hot: 0.1, ink: 2.4 },
  light: { sun: [1.0, 0.97, 0.93], power: 3.0, sky: [0.86, 0.86, 0.88], ground: [0.55, 0.55, 0.56], hemi: 0.5, fill: [0.95, 0.95, 1.0], fillPower: 0.4,
    sunDir: [0.35, 0.45, -0.85], background: [0.34, 0.37, 0.42] },   // a mid blue-grey: a pale sky over the floor is valuegate's blown object
  grade: { exp: 1.0, lift: 0.0, sat: 1.0, haze: 0 },
  set: 'dailies', setModule: '/styles/stick-man/tools/run/dailies/set.js', setOpts: { prop: PROP },
  cast: CLOSE ? {} : {
    teller: { spec: 'TELLER', at: [side, 0.3, 0], yaw: -20, expr: 'neutral', focus: 'camera', lead: true },
    guard: { spec: 'GUARD', at: [-side - 0.3, back, 0], yaw: 30, expr: 'neutral', focus: 'camera' },
  },
  anim: CLOSE ? {} : { teller: stand([side, 0.3], -20), guard: stand([-side - 0.3, back], 30) },
  direct: CLOSE ? [{ at: { f: 0 }, intent: 'cu', why: 'dailies · the prop close, alone', cut: 'cut', cam: closeCam() }]
    : [{ at: { f: 0 }, intent: 'ws', why: 'dailies · the prop at its size beside a figure', cut: 'cut', cam: cam(-35), to: cam(25), move: { from: { f: 0 }, dur: LAST, ease: 'inout' } }],
};
