// The Ricks Clips look, version 1: the light, grade, framing and camera grammar of Hot Money Ep1 H2 V2.1, our best film.
// Tokens only: no set lives here (the street dressing is kit/templates/h2.js `dress`). recipes/ricksclips.json pairs it
// with the format and the layers. Pure data and functions (no three): oneline-plan.mjs imports it in node, a film's reel.js
// imports LOOKS in the page.
//   LOOKS    day / night: the finish (AO 0.7, bloom 0.45, vignette) and the bright night (warm fill, cool shade, exposure and
//            saturation up) so the mean luma sits near the rick clips' 112-136; sunDir is the way the light TRAVELS
//            (docs/SETS.md): a low sun from behind the camera's left lays each figure's shadow behind it
//   FRAMING  the figure fills a third of the frame width at MS, the camera at eye level, SIDE 17 deg off the nose, one side all film
//   flight   one continuous camera per act through each line's framing: a slow push inside a line, a short eased glide
//            between lines, one hard cut per film (the act change)

export const LOOK = { id: 'ricksclips', name: 'Ricks Clips v1', from: 'Hot Money Ep1, our best film' };

const FINISH = { ao: 0.7, aoRadius: 0.6, shadowRadius: 1.2, sat: 1.15, con: 1.1, vig: 0.2, bloom: 0.45, hot: 0.3, ink: 2.1, shafts: 0, mblur: { px: 34, k: 0.45 } };
export const LOOKS = {
  day: { look: FINISH,
    light: { sunDir: [0.5, 0.75, -0.55], sun: [1.0, 0.8, 0.56], power: 4, sky: [0.62, 0.72, 1.0], ground: [0.7, 0.52, 0.32], hemi: 1.05, fill: [1.0, 0.8, 0.6], fillPower: 0.35, lit: [1.08, 1.0, 0.86], shade: [0.48, 0.5, 0.82], lamp: 0.2 },
    grade: { exp: 1.12, lift: 0.02, sat: 1.3, haze: 0, shadow: { c: [0.1, 0.1, 0.22], k: 0.24 }, air: false },
    haze: { color: [0.92, 0.78, 0.62], near: 18, far: 120 } },
  night: { look: { ...FINISH, vig: 0.24, bloom: 0.5 },
    light: { sunDir: [-0.45, 0.7, -0.55], sun: [0.45, 0.6, 1.0], power: 1.8, sky: [0.3, 0.4, 0.85], ground: [0.16, 0.14, 0.18], hemi: 1.0, fill: [0.55, 0.6, 1.0], fillPower: 0.4, lit: [0.68, 0.76, 1.05], shade: [0.34, 0.4, 0.82], lamp: 1.4 },
    grade: { exp: 1.5, lift: 0.03, sat: 1.3, haze: 0, shadow: { c: [0.05, 0.07, 0.16], k: 0.24 }, air: false },
    haze: { color: [0.1, 0.12, 0.26], near: 14, far: 90 } },
};

// [distance, lens, camera z, aim z]: 0.6-0.85 of the street's distances, the camera at eye level (head centre 1.35-1.45, a
// cap or bun above it: MCU and CU keep headroom), a little above it only for the wides
export const FRAMING = { EWS: [6, 24, 1.7, 1.2], WS: [4.2, 26, 1.6, 1.1], FS: [3.3, 28, 1.52, 1.05], MS: [2.6, 30, 1.48, 1.15], MCU: [2.3, 32, 1.46, 1.28], CU: [2.0, 35, 1.45, 1.35] };
export const SIDE = 0.3;   // the camera's sideways offset per metre of distance (about 17 deg off the nose), one side all film

// one camera per act: each line's framing eases in from where the last line's push ended (a glide of `glide` frames, no
// overshoot: a smoothstep blend of position, aim and lens, never a spline that swings past either end), then pushes in by
// `push` of the way to the aim until the line ends. shots: [{ a, b, cam, still? }] in frame order, cam = { pos, aim, lens }.
// still: the frame a line's promised change lands on (lights out, a window on): the glide ends by it and the camera holds
// still through the line (no push), so the change
// reads as the picture changing, not the camera (the words-have-pictures gate measured a pushing camera as lights coming on).
// One `direct` entry a frame, cut: 'cut' on each (as flyCam writes them): the picture never jumps inside an act.
const ease = u => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };
const mix3 = (p, q, u) => p.map((v, k) => +(v + (q[k] - v) * u).toFixed(4));
export function flight(shots, F0, F1, { push = 0.1, glide = 20, arc = 0 } = {}) {
  // track: the camera of the line's last frame (a walk or run followed from start to stop); without it the line pushes in
  // glide 0: a hard cut between shots (the place layer: rick cuts every ~2.5 s)
  // arc (deg, world r2 place layer: rick's camera never holds): the push also orbits round the aim, one way then the other shot to shot
  const orbit = (p, q, deg) => { if (!deg) return p; const a = deg * Math.PI / 180, x = p[0] - q[0], y = p[1] - q[1]; return [+(q[0] + x * Math.cos(a) - y * Math.sin(a)).toFixed(4), +(q[1] + x * Math.sin(a) + y * Math.cos(a)).toFixed(4), p[2]]; };
  const end = s => s.track ? { pos: s.track.pos, aim: s.track.aim, lens: s.track.lens } : { pos: s.still ? s.cam.pos : orbit(mix3(s.cam.pos, s.cam.aim, push), s.cam.aim, arc * (shots.indexOf(s) % 2 ? 1 : -1)), aim: s.cam.aim, lens: s.cam.lens }, out = [];
  for (let f = F0; f <= F1; f++) {
    let i = shots.findIndex((s, k) => f >= s.a && (k + 1 === shots.length || f < shots[k + 1].a)); if (i < 0) i = 0;
    const s = shots[i], b = i + 1 < shots.length ? shots[i + 1].a : F1 + 1, from = i ? end(shots[i - 1]) : s.cam, to = end(s);
    const g = i && glide ? Math.max(1, Math.min(glide, (b - s.a) / 2, s.still ? s.still - s.a : 1e9)) : 0, u = f - s.a < g ? ease((f - s.a) / g) : 1, w = s.still ? 0 : ease((f - s.a) / Math.max(1, s.trackN ? Math.min(s.trackN, b - 1 - s.a) : b - 1 - s.a));   // trackN: a followed walk or run moves with the figure
    const at = { pos: mix3(s.cam.pos, to.pos, w), aim: s.track ? mix3(s.cam.aim, to.aim, w) : s.cam.aim, lens: s.cam.lens }, cam = u < 1 ? { pos: mix3(from.pos, at.pos, u), aim: mix3(from.aim, at.aim, u), lens: +(from.lens + (at.lens - from.lens) * u).toFixed(3) } : at;
    out.push({ at: { f }, intent: 'flight', why: 'Ricks Clips look: one camera through the act', cut: 'cut', drift: 0, cam });
  }
  return out;
}
