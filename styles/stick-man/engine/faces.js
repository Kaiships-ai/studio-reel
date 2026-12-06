// Faces: every expression is drawn in code onto a per-figure canvas (1 W x 1 W, head centre in the middle, v up), as a
// pure function of (expression, blink, frame, age). Head-attached marks (sweat drop, steam, zzz, and a few quiet extras)
// are flat camera-facing cards parented to the head.
//
// The face grammar is the reference's (Ricks Clips shorts, studied frame by frame):
//   - five marks and no more: two eyes, two brows, one mouth. No highlights, no colour in the eyes, no skin effects
//     except a soft blush and, rarely, small tears. Rage turns the whole head purple (tint) with steam; it never adds
//     veins or red eyes.
//   - eyes are small solid ink ovals (0.085 W wide), 0.24 W apart, at the head's middle. The signature is the lid: a
//     thick straight stroke, longer than the eye, cutting the top off the oval (deadpan, smug, bored, angry = the same
//     eye with a different lid height and tilt). Shock opens the oval into an ink ring with a dot pupil; joy closes it
//     into a thin ^ arc. The oval -> ring change is continuous (`white`), so a face can ramp from deadpan to shock.
//   - brows are short tapered crescents (pointed ends, 0.15 W long), 0.10-0.16 W above the eye, almost always uneven.
//   - the mouth is tiny when shut (a 0.06 W dark lens, a little off-centre) and only gets big when it opens: a dark
//     lens with no tongue, a teeth grid when gritted, a crescent of teeth when grinning.
// Changes are in-betweened (mixFace): every number blends, and a change of eye or mouth kind hides inside a squeeze /
// a gasp, so each frame of a change is its own drawing (the reference redraws a face ~5 times in 12 frames).
import * as THREE from 'three';
import { css, INK_RGB } from './look.js';
import { DEG, clamp } from './mathx.js';

// Expression table. eye: oval (ink oval -> ring with `white` 1) | happy (^) | content (u, eyes shut softly) | pinch
// (> <, squeezed shut). rx, ry = eye radii (W); lid = top lid cut 0..1 (0.5 = half the eye), lidTilt = deg (+ = inner
// end lower: angry), lidA = extra lid on the figure's right eye (asymmetry), low = cheek push from below 0..1; white =
// 0 solid oval .. 1 ring eye, pupil = ring pupil radius (W), gx = gaze (-1..1, + = the figure's right), cross = pupils
// apart (+) or together (-); brow = [tilt deg (+ = inner end down), height above the eye centre (W), arch (W), lift L,
// lift R], bw = brow weight; mouth = shape (below), mw = width scale, mx / my = mouth shift (W); skin = { blush, tears }
// 0..1; marks = head-attached cards; tint = head colour (linear) for rage.
// DOT eye ~0.09 x 0.12 W on the head
const DOT = { eye: 'oval', rx: 0.037, ry: 0.049 }, RING = { eye: 'oval', rx: 0.056, ry: 0.062, white: 1, pupil: 0.031 };
// ring eyes v2: smaller and closer, big pupils that look somewhere (gx / cross), often one lid
// lower (lidA); every brow sits BROW_DROP lower than its table height so it is never hidden under a hat brim
const BROW_DROP = 0.03;
// The film's face style (reel.js faceStyle, set by engine/facestyles/index.js; s2 when left out): null = 'kit', the kit's own faces,
// drawn and timed exactly as before styles existed. With a style on, the face engine also runs the rules that style was made
// on: a shut eye that sags, a lid stroke that shortens as it lifts, no gasp between two shut
// mouths, fear mouths that never open into a smile, teeth that grow in, face ink after the light cards and kept under the
// blooms (look.js inkKeep), the face card a shell at the head's depth (cast.js), strips tiled on whole pixels, tense faces
// blinking fast, fewer forced and turn blinks, a human chew rate and breath and chew beats (acting.js, play.js)
export const FACE_STYLE = { name: null };
export const EXPR = {
  neutral: { ...DOT, brow: [0, 0.125, 0.008, 0, 0.006], mouth: 'flat', mx: 0.008 },
  calm: { ...DOT, lid: 0.34, brow: [-3, 0.120, 0.010, 0, 0.006], mouth: 'smile', mw: 0.7 },
  happy: { ...DOT, ry: 0.058, low: 0.22, brow: [-6, 0.135, 0.014, 0, 0.008], mouth: 'smile' },
  grin: { ...DOT, low: 0.10, brow: [-4, 0.135, 0.014, 0, 0.012], mouth: 'grin' },   // the reference beam: open dot eyes over the big grin
  closed: { eye: 'happy', rx: 0.048, ry: 0.050, brow: [-6, 0.130, 0.012, 0, 0.006], mouth: 'smile', skin: { blush: 0.45 } },
  smug: { ...DOT, lid: 0.50, lidTilt: -5, gx: 0.45, brow: [6, 0.112, 0.008, 0, 0.030], mouth: 'smirk', mx: 0.016 },
  sly: { ...DOT, lid: 0.56, lidTilt: 5, gx: -0.55, low: 0.2, brow: [10, 0.106, 0.002, 0.026, -0.004], mouth: 'smirk_l', mx: -0.014 },
  stern: { ...DOT, lid: 0.36, lidTilt: 12, brow: [16, 0.108, -0.004], bw: 1.2, mouth: 'frown', mw: 0.8 },
  worried: { ...DOT, ry: 0.058, lid: 0.10, brow: [-18, 0.135, 0.010, 0, 0.010], mouth: 'wobble' },
  shock: { ...RING, cross: -0.35, lidA: 0.15, brow: [-10, 0.180, 0.022, 0, 0.026], mouth: 'o' },
  sleep: { eye: 'content', rx: 0.046, ry: 0.050, brow: [0, 0.112, 0.004], mouth: 'flat', mw: 0.6, mx: 0, marks: [['zzz']] },
  // the reference's manic grin: ring eyes with dot pupils over a wide grid of teeth (rail "anyone"). No red, no veins.
  manic: { ...RING, rx: 0.058, ry: 0.066, pupil: 0.030, cross: -0.3, lidA: 0.48, lidTilt: -8, brow: [-4, 0.180, 0.026, 0, -0.012], mouth: 'teeth_grin', mw: 1.25, mx: 0.012 },
  panic: { ...RING, ry: 0.066, pupil: 0.027, gx: -0.7, brow: [-24, 0.180, 0.010, 0, 0.018], mouth: 'wavy', marks: [['sweat']] },
  blush: { eye: 'happy', rx: 0.048, ry: 0.050, brow: [-10, 0.130, 0.014], mouth: 'smile', mw: 0.7, skin: { blush: 1 } },
  angry: { ...DOT, lid: 0.40, lidTilt: 22, brow: [26, 0.098, -0.008], bw: 1.45, mouth: 'teeth' },
  // rage (rail "purple."): the head goes purple, steam puffs, the mouth a dark bar; the eyes stay ink
  furious: { ...DOT, lid: 0.40, lidTilt: 26, brow: [30, 0.094, -0.010], bw: 1.6, mouth: 'bar', tint: [0.20, 0.06, 0.48], marks: [['steam']] },
  nervous: { ...DOT, lid: 0.08, gx: 0.5, brow: [-14, 0.135, 0.010, 0, 0.012], mouth: 'teeth_grin', mw: 0.8, marks: [['sweat']] },
  sad: { ...DOT, lid: 0.30, lidTilt: -14, brow: [-22, 0.125, 0.008], mouth: 'frown', mw: 0.85 },
  cry: { eye: 'pinch', rx: 0.050, ry: 0.050, brow: [-24, 0.125, 0.006], mouth: 'wail', skin: { tears: 1 } },
  dizzy: { ...RING, pupil: 0.027, cross: 0.9, lidA: 0.18, brow: [-6, 0.175, 0.016, 0, 0.030], mouth: 'wobble' },
  confused: { ...DOT, gx: 0.3, brow: [0, 0.122, 0.008, -0.016, 0.040], mouth: 'skew', mx: 0.012 },
  excited: { ...RING, rx: 0.060, ry: 0.066, pupil: 0.031, cross: -0.25, brow: [-12, 0.190, 0.024, 0, 0.014], mouth: 'big' },
  deadpan: { ...DOT, lid: 0.55, brow: [0, 0.104, 0, 0, 0.008], mouth: 'flat', mw: 0.85, mx: 0.012 },
  suspicious: { ...DOT, lid: 0.55, lidTilt: 8, gx: 0.6, low: 0.3, brow: [14, 0.100, -0.004, -0.018, 0.024], mouth: 'flat', mw: 0.7, mx: 0.016 },
  scream: { ...RING, rx: 0.062, ry: 0.072, pupil: 0.024, cross: -0.2, brow: [-26, 0.195, 0.018, 0, 0.012], mouth: 'scream', marks: [['sweat']] },
  pain: { eye: 'pinch', rx: 0.050, ry: 0.050, brow: [-20, 0.118, 0], bw: 1.2, mouth: 'teeth', mw: 1.05, marks: [['sweat']] },
  proud: { eye: 'happy', rx: 0.048, ry: 0.050, brow: [-12, 0.140, 0.016, 0, 0.008], mouth: 'grin', mw: 0.95 },
  disgust: { ...DOT, lid: 0.40, lidTilt: 10, lidA: 0.12, low: 0.45, brow: [18, 0.108, 0, 0.020, -0.020], mouth: 'sneer', mw: 0.9 },
  // added in the reference pass (new names; every name above still works)
  laugh: { eye: 'happy', rx: 0.050, ry: 0.052, brow: [-8, 0.140, 0.014, 0, 0.010], mouth: 'big_open', skin: { blush: 0.35 } },
  skeptic: { ...DOT, lid: 0.42, lidA: 0.14, gx: 0.25, brow: [8, 0.108, 0.004, -0.010, 0.050], mouth: 'flat', mw: 0.75, mx: 0.018 },
  bored: { ...DOT, lid: 0.62, lidTilt: -6, brow: [-4, 0.110, 0.004], mouth: 'flat', mw: 0.6, mx: 0.010 },
};
// open-mouth twins (`<expr>_o`) are shown while a word is being said: each mouth opens in its own way
const OPEN = { flat: 'open', smile: 'open', grin: 'open_big', smirk: 'open_skew', smirk_l: 'open_skew', frown: 'open_frown', wobble: 'open_frown',
  o: 'o_big', wavy: 'scream_small', teeth: 'teeth_open', teeth_grin: 'teeth_open', bar: 'teeth_open', sad_open: 'wail', wail: 'wail',
  skew: 'open_skew', stretch: 'stretch', grimace: 'teeth_open', tight: 'open_frown', big: 'big_open', big_open: 'big_open', scream: 'scream', sneer: 'open_frown' };
for (const k of Object.keys(EXPR)) EXPR[k + '_o'] = { ...EXPR[k], mouth: OPEN[EXPR[k].mouth] || 'open', base: k };
EXPR.sleep_o = { ...EXPR.sleep, mouth: 'o', mw: 0.6, base: 'sleep' };
// wide-open twins (`<expr>_O`): the loud syllable and the middle of an expression ramp (reference mouth
// area swings, CV 0.33-0.56). Bigger in width and drawn lower so the dark shape grows.
for (const k of Object.keys(EXPR)) if (!k.endsWith('_o') && !k.endsWith('_O')) EXPR[k + '_O'] = { ...EXPR[k + '_o'], mw: 1.35 * (EXPR[k].mw || 1), my: (EXPR[k].my || 0) - 0.010, base: k };
export const EXPR_NAMES = Object.keys(EXPR).filter(k => !k.endsWith('_o'));
export const baseExpr = e => (e && EXPR[e]?.base) || e;

// ------------------------------------------------------------------ drawing (W units, v up, origin = head centre)
function bez(p0, p1, p2, p3, n = 16) {
  const o = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3;
    o.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]); }
  return o;
}
const INK = css(INK_RGB), WHITE = 'rgb(250,250,247)', TEAR = 'rgba(150,205,240,0.95)';
const LW = 0.021;                                                                          // feature line weight (W)
function path(g, pts, close = false) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); if (close) g.closePath(); }
function line(g, pts, w = LW, col = INK) { g.strokeStyle = col; g.lineWidth = w; path(g, pts); g.stroke(); }
function fill(g, pts, col = INK, ink = 0) { path(g, pts, true); g.fillStyle = col; g.fill(); if (ink) { g.lineWidth = ink; g.strokeStyle = INK; g.stroke(); } }
// a tapered stroke: a centreline with a thickness that goes to a point at both ends (smiles, frowns, shut eyes)
function taper(g, pts, th, col = INK, end = 0.18) {
  const n = pts.length - 1, top = [], bot = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = pts[i], [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(n, i + 1)];
    let nx = -(by - ay), ny = bx - ax; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const w = th * (end + (1 - end) * Math.sin(Math.PI * t) ** 0.55);
    top.push([x + nx * w, y + ny * w]); bot.push([x - nx * w, y - ny * w]);
  }
  fill(g, [...top, ...bot.reverse()], col);
}
// an open mouth: an ink rim round a dark red cavity with a pink tongue low in it, never a
// flat black hole (measured: rim ~sRGB 87/47/53, inside 180/88/106)
const CAVITY = 'rgb(122,38,52)', TONGUE = 'rgb(214,112,128)';
function cav(g, pts, rim = 0.011) {
  path(g, pts, true); g.fillStyle = CAVITY; g.fill();
  let lo = Infinity, hi = -Infinity, lx = Infinity, rx = -Infinity;
  for (const [x, y] of pts) { lo = Math.min(lo, y); hi = Math.max(hi, y); lx = Math.min(lx, x); rx = Math.max(rx, x); }
  g.save(); path(g, pts, true); g.clip();
  g.beginPath(); g.ellipse((lx + rx) / 2, lo + (hi - lo) * 0.05, (rx - lx) * 0.42, (hi - lo) * 0.42, 0, 0, Math.PI * 2); g.fillStyle = TONGUE; g.fill();
  g.restore();
  path(g, pts, true); g.lineWidth = rim; g.strokeStyle = INK; g.stroke();
}
const ellPts = (cx, cy, rx, ry, n = 28) => Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const rrect = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };

// brow: a short crescent, pointed at both ends, thickest a little inside the middle (inner end heavier when angry)
function brow(g, ex, s, by, tilt, arch, bw = 1) {
  const len = 0.072 + 0.006 * (bw - 1), a = tilt * DEG * s, c = Math.cos(a), sn = Math.sin(a), pts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, x = -len + 2 * len * t, y = arch * (1 - (2 * t - 1) ** 2);
    pts.push([ex + s * 0.006 + x * c - y * sn, by + x * sn + y * c]);
  }
  if (s < 0) pts.reverse();                                                                 // t 0 = inner end on both sides
  const n = pts.length - 1, top = [], bot = [], th = 0.025 * bw;   // reference brow ~0.03-0.035 W thick (Kai's reference shots)
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = pts[i], [ax, ay] = pts[Math.max(0, i - 1)], [bx, by2] = pts[Math.min(n, i + 1)];
    let nx = -(by2 - ay), ny = bx - ax; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const heavy = 1 + 0.35 * Math.max(0, bw - 1) * (1 - t);                                 // the inner end carries the weight
    const w = th * heavy * (0.22 + 0.78 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)) ** 0.6);
    top.push([x + nx * w, y + ny * w]); bot.push([x - nx * w, y - ny * w]);
  }
  fill(g, [...top, ...bot.reverse()]);
}

function eye(g, F, ex, s, ey, blink, rim = false) {
  const kind = F.eye, rx = F.rx, ry = F.ry;
  if (kind === 'happy') {                                                                  // ^: a thin arc, the eye smiling shut
    const w = rx * 1.12, h = ry * 0.62;
    taper(g, bez([ex - w, ey - h * 0.45], [ex - w * 0.55, ey + h * 0.95], [ex + w * 0.55, ey + h * 0.95], [ex + w, ey - h * 0.45], 14), 0.0115, INK, 0.45);
    return;
  }
  if (kind === 'content') {                                                                // u: shut softly (sleep, bliss)
    const w = rx * 1.1, h = ry * 0.32;
    taper(g, bez([ex - w, ey + h * 0.2], [ex - w * 0.5, ey - h * 1.4], [ex + w * 0.5, ey - h * 1.4], [ex + w, ey + h * 0.2], 14), 0.011, INK, 0.45);
    return;
  }
  if (kind === 'pinch') {                                                                  // > <: squeezed shut, pointing inward
    const w = rx * 0.95, h = ry * 0.62;
    line(g, [[ex + s * w, ey + h], [ex - s * w * 0.85, ey + 0.004], [ex + s * w, ey - h]], 0.019);
    return;
  }
  // oval / ring. The lid line cuts the top. blink (0 open .. 1 shut; 2 = shut, from older callers) multiplies over the
  // expression's lid (a blink on a half-lidded face closes the rest of the way); a shut eye is a short stroke.
  const bl = Math.max(0, Math.min(1, blink || 0));
  let lid = Math.max(0, (F.lid || 0) + (s > 0 ? F.lidA || 0 : 0));
  if (bl > 0) lid = 1 - (1 - Math.min(1, lid)) * (1 - bl);
  const slope = Math.tan((F.lidTilt || 0) * DEG) * s, L = rx * 1.5;
  if ((bl >= 0.96 || lid >= 0.96) && !FACE_STYLE.name) {
    const y = ey - ry * 0.18;
    taper(g, [[ex - L * 0.95, y + (-L * 0.95) * slope], [ex, y - 0.004], [ex + L * 0.95, y + (L * 0.95) * slope]], 0.0115, INK, 0.5);
    return;
  }
  if (bl >= 0.96 || lid >= 0.96) {
    // a shut eye is a lid line that sags in the middle (the lashes' curve): a straight stroke under a brow read as a second
    // brow, two dashes per eye
    const y = ey - ry * 0.12, w = L * 0.9, sag = ry * 0.28;
    taper(g, bez([ex - w, y - w * slope + sag * 0.15], [ex - w * 0.45, y - sag * 1.25], [ex + w * 0.45, y - sag * 1.25], [ex + w, y + w * slope + sag * 0.15], 14), 0.0125, INK, 0.5);
    return;
  }
  const top = ey + ry * (1 - 2 * lid), lowK = F.low || 0, white = Math.max(0, Math.min(1, F.white || 0));
  const st = 0.022, look = (F.gx || 0) + (F.cross || 0) * s;
  const ox = look * rx * 0.30 * (1 - white), oy = (F.gy || 0) * ry * 0.30 * (1 - white);  // a dot eye slides under its lid
  const cheekY = ey - ry - ry * 0.9 + lowK * ry * 0.75;
  g.save();
  if (lid > 0.001) { g.beginPath(); g.moveTo(ex - 0.3, top - 0.3 * slope); g.lineTo(ex + 0.3, top + 0.3 * slope); g.lineTo(ex + 0.3, ey - 0.3); g.lineTo(ex - 0.3, ey - 0.3); g.closePath(); g.clip(); }
  if (lowK > 0.01) { g.beginPath(); g.rect(ex - 0.3, ey - 0.3, 0.6, 0.6); g.ellipse(ex, cheekY, rx * 1.9, ry * 0.9, 0, 0, Math.PI * 2); g.clip('evenodd'); }
  if (rim) {                                                                              // in glasses the rim is the ring:
    const pr = Math.max(F.pupil ?? 0.02, 0.026), ax = rx + (pr - rx) * white, ay = ry + (pr * 1.08 - ry) * white;   // the oval
    const room = Math.max(0, rx * 1.15 - ax);                                              // shrinks to a pupil, no white
    g.beginPath(); g.ellipse(ex + ox + look * room * 0.8 * white, ey - 0.003 * white, ax, ay, 0, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
  } else { g.beginPath(); g.ellipse(ex + ox, ey + oy, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = INK; g.fill(); }
  if (white > 0.01 && !rim) {
    const ix = Math.max(0.001, (rx - st) * white), iy = Math.max(0.001, (ry - st) * white), p0 = F.pupil ?? 0.02;
    g.beginPath(); g.ellipse(ex + ox, ey, ix, iy, 0, 0, Math.PI * 2); g.fillStyle = WHITE; g.fill();
    const pr = p0 + (Math.min(rx, ry) - st - p0) * (1 - white), room = Math.max(0, rx - st - pr - 0.004);
    g.beginPath(); g.ellipse(ex + ox + look * room * 0.8, ey - 0.003 + (F.gy || 0) * room * 0.8, pr, pr * 1.08, 0, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
  }
  g.restore();
  // the lid: a thick straight stroke, longer than the eye (fades in from nothing so a ramp has no pop)
  const k = Math.min(1, lid / (0.12 + 0.25 * white));                                     // (a ring eye drops its lid faster)
  // (round 3: a light lid is a short line on the eye's top, not a long dash hanging past it: as the lid lifts the stroke
  // shortens with its weight; a long thin stroke over a wide eye read as a brow broken off, Hot Money r5 faces review)
  const Lk = FACE_STYLE.name ? L * (0.62 + 0.38 * k) : L;
  if (k > 0.02) line(g, [[ex - Lk, top - Lk * slope], [ex + Lk, top + Lk * slope]], LW * (0.4 + 0.6 * k));
  if (lowK >= 0.4) taper(g, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.30 + 0.40 * i / 8); return [ex + rx * 1.1 * Math.cos(a), cheekY + ry * 0.9 * Math.sin(a)]; }), 0.007, INK, 0.4);
}

// Mouth shapes, centred at (x0, y0). Shut mouths are small; open ones are a dark lens with no tongue.
function mouth(g, kind, mw = 1, x0 = 0, y0 = -0.15) {
  mw *= 1.22;                                                                              // the reference mouth reads from across the room
  const X = x => x0 + x * mw, y = y0;
  const lens = (w, h, c = 0, top = 0.006) => [...bez([X(-w), y + c], [X(-w * 0.45), y + top], [X(w * 0.45), y + top], [X(w), y + c], 12),
    ...bez([X(w), y + c], [X(w * 0.62), y - h * 1.3], [X(-w * 0.62), y - h * 1.3], [X(-w), y + c], 14)];
  const teethBand = (pts, yTop, h) => { g.save(); path(g, pts, true); g.clip(); g.fillStyle = WHITE; g.fillRect(x0 - 0.3, yTop - h, 0.6, h); g.restore(); };
  switch (kind) {
    case 'flat': {                                                                         // a small dark lens, a little tilted
      const w = 0.040, a = -6 * DEG, rot = ([px, py]) => [x0 + (px - x0) * Math.cos(a) - (py - y) * Math.sin(a), y + (px - x0) * Math.sin(a) + (py - y) * Math.cos(a)];
      fill(g, [...bez([X(-w), y], [X(-w * 0.4), y + 0.006], [X(w * 0.4), y + 0.008], [X(w), y + 0.002], 10),
        ...bez([X(w), y + 0.002], [X(w * 0.5), y - 0.024], [X(-w * 0.5), y - 0.024], [X(-w), y], 10)].map(rot)); break;
    }
    case 'smile': taper(g, bez([X(-0.072), y + 0.020], [X(-0.030), y - 0.026], [X(0.030), y - 0.026], [X(0.072), y + 0.020], 16), 0.0135); break;   // ref closed smile ~0.22 W wide
    case 'smirk': taper(g, bez([X(-0.036), y - 0.002], [X(-0.006), y - 0.012], [X(0.024), y - 0.010], [X(0.044), y + 0.018], 16), 0.0125); break;
    case 'smirk_l': taper(g, bez([X(0.036), y - 0.002], [X(0.006), y - 0.012], [X(-0.024), y - 0.010], [X(-0.044), y + 0.018], 16), 0.0125); break;
    case 'frown': taper(g, bez([X(-0.036), y - 0.012], [X(-0.014), y + 0.012], [X(0.014), y + 0.012], [X(0.036), y - 0.012], 16), 0.0125); break;
    case 'sneer': taper(g, bez([X(-0.038), y - 0.014], [X(-0.012), y + 0.004], [X(0.014), y + 0.014], [X(0.040), y + 0.004], 16), 0.0125); break;
    case 'wobble': taper(g, bez([X(-0.040), y - 0.002], [X(-0.016), y + 0.018], [X(0.010), y - 0.018], [X(0.040), y + 0.004], 18), 0.0115); break;
    case 'skew': taper(g, bez([X(-0.034), y + 0.008], [X(-0.010), y + 0.004], [X(0.014), y - 0.006], [X(0.038), y - 0.014], 14), 0.012); break;
    case 'wavy': { const pts = []; for (let i = 0; i <= 28; i++) { const u = i / 28; pts.push([X(-0.072 + 0.144 * u), y + 0.010 * Math.sin(u * 5 * Math.PI)]); } line(g, pts, 0.013); break; }
    case 'o': cav(g, ellPts(x0, y - 0.010, 0.026 * mw, 0.034)); break;
    case 'o_big': cav(g, ellPts(x0, y - 0.012, 0.030 * mw, 0.040)); break;
    case 'bar': { const w = 0.068 * mw, h = 0.034; rrect(g, x0 - w, y - h, 2 * w, h, 0.012); g.fillStyle = INK; g.fill(); break; }   // rage
    case 'teeth': {                                                                        // gritted: a white grid, ink outline
      const w = 0.092 * mw, h = 0.070, top = y + 0.014;
      rrect(g, x0 - w, top - h, 2 * w, h, 0.012); g.fillStyle = WHITE; g.fill(); g.lineWidth = 0.016; g.strokeStyle = INK; g.stroke();
      line(g, [[x0 - w, top - h / 2], [x0 + w, top - h / 2]], 0.010);
      for (let i = 1; i < 6; i++) { const x = x0 - w + 2 * w * i / 6; line(g, [[x, top], [x, top - h]], 0.010); }
      break;
    }
    case 'teeth_grin': {                                                                   // wide crescent of teeth (manic, nervous)
      const w = 0.130 * mw, pts = [...bez([X(-0.130), y + 0.034], [X(-0.052), y + 0.004], [X(0.052), y + 0.004], [X(0.130), y + 0.034], 14),
        ...bez([X(0.130), y + 0.034], [X(0.088), y - 0.080], [X(-0.088), y - 0.080], [X(-0.130), y + 0.034], 16)];
      fill(g, pts, WHITE, 0.016);
      g.save(); path(g, pts, true); g.clip();
      line(g, bez([X(-0.130), y + 0.016], [X(-0.052), y - 0.020], [X(0.052), y - 0.020], [X(0.130), y + 0.016], 12), 0.009);
      for (let i = 1; i < 6; i++) { const x = x0 - w + 2 * w * i / 6; line(g, [[x, y + 0.03], [x, y - 0.06]], 0.009); }
      g.restore(); break;
    }
    case 'grin': {                                                                         // the reference grin (QlDPM f180): a wide ink
      // crescent ~0.46 W across, its top edge curling up at the corners, a white row of top teeth with ink gaps filling the
      // upper part and a dark band below; the ink rim is the line weight
      const w = 0.165, pts = [...bez([X(-w), y + 0.040], [X(-w * 0.42), y + 0.002], [X(w * 0.42), y + 0.002], [X(w), y + 0.040], 18),
        ...bez([X(w), y + 0.040], [X(w * 0.62), y - 0.080], [X(-w * 0.62), y - 0.080], [X(-w), y + 0.040], 20)];
      fill(g, pts);
      g.save(); path(g, pts, true); g.clip();
      const tb = bez([X(-w), y + 0.018], [X(-w * 0.42), y - 0.022], [X(w * 0.42), y - 0.022], [X(w), y + 0.018], 18);
      fill(g, [...bez([X(-w), y + 0.050], [X(-w * 0.42), y + 0.012], [X(w * 0.42), y + 0.012], [X(w), y + 0.050], 18), ...tb.slice().reverse()], WHITE);
      for (let i = -3; i <= 3; i++) { const x = X(i * 0.034); line(g, [[x, y + 0.04], [x, y - 0.03]], 0.0085); }
      g.restore(); fill(g, pts, 'rgba(0,0,0,0)', 0.014); break;
    }
    case 'big': case 'big_open': case 'open_big': {                                        // laughing: dark crescent, top teeth
      const h = kind === 'big' ? 0.066 : kind === 'open_big' ? 0.072 : 0.092, w = 0.118;   // ref laugh ~0.36 W wide
      const pts = [...bez([X(-w), y + 0.016], [X(-w * 0.45), y + 0.004], [X(w * 0.45), y + 0.004], [X(w), y + 0.016], 14),
        ...bez([X(w), y + 0.016], [X(w * 0.62), y - h * 1.25], [X(-w * 0.62), y - h * 1.25], [X(-w), y + 0.016], 16)];
      cav(g, pts); teethBand(pts, y + 0.016, 0.022); path(g, pts, true); g.lineWidth = 0.011; g.strokeStyle = INK; g.stroke(); break;
    }
    // fear (FACS AU20 + 25): wide, the corners pulled down and out, the top lip arched; never the smile lens above
    case 'stretch': { const w = 0.070, cy = y - 0.016;
      cav(g, [...bez([X(-w), cy - 0.012], [X(-w * 0.5), cy + 0.022], [X(w * 0.5), cy + 0.022], [X(w), cy - 0.012], 14),
        ...bez([X(w), cy - 0.012], [X(w * 0.55), cy - 0.036], [X(-w * 0.55), cy - 0.036], [X(-w), cy - 0.012], 14)]); break; }
    // the eek grimace: clenched teeth in a wide mouth whose corners drop (fear held in, effort)
    case 'grimace': { const w = 0.090 * mw, cy = y - 0.010;
      const pts = [...bez([X(-0.090), cy - 0.016], [X(-0.040), cy + 0.026], [X(0.040), cy + 0.026], [X(0.090), cy - 0.016], 14),
        ...bez([X(0.090), cy - 0.016], [X(0.050), cy - 0.040], [X(-0.050), cy - 0.040], [X(-0.090), cy - 0.016], 14)];
      fill(g, pts, WHITE, 0.015); g.save(); path(g, pts, true); g.clip();
      line(g, bez([X(-0.090), cy - 0.014], [X(-0.040), cy + 0.004], [X(0.040), cy + 0.004], [X(0.090), cy - 0.014], 12), 0.009);
      for (let i = 1; i < 6; i++) { const x = x0 - w + 2 * w * i / 6; line(g, [[x, cy + 0.03], [x, cy - 0.05]], 0.009); }
      g.restore(); break; }
    // lips pressed thin (AU23 + 24): a long flat line, the corners a hair down
    case 'tight': taper(g, bez([X(-0.050), y - 0.006], [X(-0.020), y + 0.004], [X(0.020), y + 0.004], [X(0.050), y - 0.006], 14), 0.0115); break;
    case 'open': cav(g, lens(0.040, 0.032)); break;
    case 'open_skew': cav(g, lens(0.040, 0.030, 0, 0.004).map(([px, py]) => [px, py + (px - x0) * 0.22])); break;
    case 'open_frown': cav(g, lens(0.036, 0.022, -0.010, 0.010)); break;
    case 'sad_open': cav(g, lens(0.034, 0.020, -0.012, 0.012)); break;
    case 'wail': cav(g, lens(0.050, 0.046, -0.014, 0.014)); break;
    case 'teeth_open': { const pts = lens(0.058, 0.048, 0.004); cav(g, pts); teethBand(pts, y + 0.012, 0.018); path(g, pts, true); g.lineWidth = 0.011; g.strokeStyle = INK; g.stroke(); break; }
    case 'scream': case 'scream_small': {                                                  // tall dark oval, top teeth
      const k = kind === 'scream' ? 1 : 0.72, w = 0.044 * k * mw, h = 0.086 * k, cy = y - 0.022 * k;
      const pts = Array.from({ length: 32 }, (_, i) => { const a = 2 * Math.PI * i / 32; return [x0 + w * Math.cos(a), cy + h * 0.5 * Math.sin(a) * (Math.sin(a) > 0 ? 0.8 : 1)]; });
      cav(g, pts); teethBand(pts, cy + h * 0.4, 0.016); path(g, pts, true); g.lineWidth = 0.011; g.strokeStyle = INK; g.stroke(); break;
    }
    default: fill(g, lens(0.030, 0.010));
  }
}

// paint on the skin: only a soft blush and small tears (the reference never paints veins, sockets or gloom lines)
function skin(g, S, ey, dx, t) {
  if (S.blush > 0.03) for (const s of [-1, 1]) {
    const cx = s * (dx + 0.065), cy = ey - 0.080, gr = g.createRadialGradient(cx, cy, 0.004, cx, cy, 0.058);
    gr.addColorStop(0, `rgba(240,140,150,${0.55 * Math.min(1, S.blush)})`); gr.addColorStop(1, 'rgba(240,140,150,0)');
    g.save(); g.translate(cx, cy); g.scale(1, 0.55); g.translate(-cx, -cy);
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 0.058, 0, Math.PI * 2); g.fill(); g.restore();
  }
  if (S.tears > 0.03) for (const s of [-1, 1]) {                                           // one small drop per eye, running down
    g.save(); g.globalAlpha = Math.min(1, S.tears);
    const ph = (((t || 0) + (s > 0 ? 7 : 0)) % 18) / 18, x = s * (dx + 0.040), yy = ey - 0.045 - 0.10 * ph, r = 0.013;
    const drop = [...bez([x, yy + r * 2.2], [x + r * 0.4, yy + r * 1.2], [x + r * 1.1, yy + r * 0.4], [x + r, yy], 8),
      ...bez([x + r, yy], [x + r, yy - r * 1.3], [x - r, yy - r * 1.3], [x - r, yy], 8), ...bez([x - r, yy], [x - r * 1.1, yy + r * 0.4], [x - r * 0.4, yy + r * 1.2], [x, yy + r * 2.2], 8)];
    fill(g, drop, TEAR, 0.006); g.restore();
  }
}

// ------------------------------------------------------------------ continuous faces (micro-animation layer)
// A face is a set of numbers (eye radii, lid, lid tilt, cheek push, white, pupil, gaze, brow tilt / height / arch / lifts,
// brow weight, mouth width / shift, skin alphas) plus two discrete picks (eye kind, mouth kind). Between two expressions
// every number is in-betweened, so each frame of a change is its own drawing (tools/review/microanim.mjs: the reference redraws a
// face 5 times in 12 frames). The ink oval opens into a ring continuously (deadpan -> shock is one morph); a discrete pick
// that differs is hidden inside an in-between: the eyes squeeze shut and the mouth passes through an open gasp at the
// swap. Talking draws a parametric mouth from visemes (acting.js) with a real open / close range.
const CURVE = { smile: 1, grin: 1, big: 1, big_open: 1, open_big: 0.8, teeth_grin: 1, smirk: 0.5, smirk_l: 0.5, frown: -1, wobble: -0.6,
  sad_open: -1, wail: -1, stretch: -2.4, grimace: -1.6, tight: -0.4, wavy: -0.4, open_frown: -0.8, skew: 0.2, sneer: -0.6 };
const REST_OPEN = { o: 0.40, o_big: 0.55, grin: 0.2, big: 0.55, big_open: 0.8, open_big: 0.55, scream: 1, scream_small: 0.7, teeth: 0.2,
  teeth_grin: 0.25, teeth_open: 0.55, stretch: 0.45, grimace: 0.3, sad_open: 0.3, wail: 0.7, open: 0.35, open_skew: 0.35, open_frown: 0.25, bar: 0.15 };
export const CLENCH = new Set(['grimace', 'teeth', 'bar']);
const ROUND = { o: 1, o_big: 1, scream: 0.6, scream_small: 0.6, sleep: 0.5 };
const NUM = ['rx', 'ry', 'lid', 'lidTilt', 'lidA', 'low', 'white', 'pupil', 'gx', 'cross', 'bw', 'mw', 'mx', 'my', 'curve', 'rest', 'round'];
const GAZE = new Set(['gx', 'cross']);
export const GAZE_ARC = { k: 0.45 };   // how far a pupil crossing the eye dips at the middle of its move (share of its room)
export function faceParams(name) {
  const E = EXPR[name] || EXPR.neutral, S = E.skin || {}, [bt, bh0, ba = 0, bl = 0, br = 0] = E.brow, bh = bh0 - BROW_DROP;
  return { eye: E.eye, rx: E.rx, ry: E.ry, lid: E.lid || 0, lidTilt: E.lidTilt || 0, lidA: E.lidA || 0, low: E.low || 0,
    white: E.white || 0, pupil: E.pupil ?? 0.020, gx: E.gx || 0, cross: E.cross || 0, brow: [bt, bh, ba, bl, br], bw: E.bw || 1,
    mouth: E.mouth, mw: E.mw || 1, mx: E.mx || 0, my: E.my || 0, curve: CURVE[E.mouth] || 0, rest: REST_OPEN[E.mouth] || 0,
    round: ROUND[E.mouth] || 0, ...(FACE_STYLE.name ? { style: E.style || null, x: E.x || {} } : {}),
    // veins / socket / gloom stay in the shape for older callers; the reference grammar never paints them
    skin: { blush: S.blush || 0, veins: 0, tears: S.tears || 0, socket: 0, gloom: 0 } };
}
const LIDDED = new Set(['oval']);
// the feature groups that move on their own clocks (acting.js faceStateAt `uf`): the brows lead, the lids and eye size
// follow, the mouth comes last (ASK p. 249); the gaze has its own fast clock
const LIDG = new Set(['rx', 'ry', 'lid', 'lidTilt', 'lidA', 'low', 'white', 'pupil']), MOUTHG = new Set(['mw', 'mx', 'my', 'curve', 'rest', 'round']);
// st = { a (an expression name, or a mixed face F from an earlier mixFace: the face on screen when this change began),
// b (expression name), u (0..1, may overshoot), uf ({gaze, brow, lid, mouth}: per-feature clocks, default u), ug (gaze
// clock), swapEye (true / false: the eye kind has swapped; null = swap at u 0.5 inside a squeeze), squeeze (false = no
// lid squeeze through the change), antic (0..1: a take's anticipation: squint, brows down, mouth shut), blink (0..1),
// pupil (gaze offset: the eyes leading a head turn), life ({brow, tilt, lid, mw}: hold drift), talk ({open, wide, round,
// teeth} or null), gasp (0..1 extra open in a change) }. Returns the drawable face and the blink it forces (0..1).
export function mixFace(st) {
  const aObj = st.a && typeof st.a === 'object', A = aObj ? st.a : faceParams(st.a), B = faceParams(st.b ?? (aObj ? st.a.name : st.a));
  const u = st.u ?? 1, U = st.uf || {}, L = st.life || {};
  const ub = U.brow ?? u, ul = U.lid ?? u, um = U.mouth ?? u, ug = U.gaze ?? st.ug ?? u, uc = clamp(ub), umc = clamp(um), antic = st.antic || 0;
  const F = { ...B };
  // the eyes move on their own clock (a 3-frame saccade) and along an arc, not a straight line: a pupil crossing from
  // one side to the other dips a little at the middle, as an eyeball rolls (asset 2.6)
  for (const k of NUM) { const w = GAZE.has(k) ? ug : LIDG.has(k) ? ul : MOUTHG.has(k) ? um : ub; F[k] = A[k] + (B[k] - A[k]) * w; }
  F.gy = -GAZE_ARC.k * Math.min(1, Math.abs(B.gx - A.gx) + 0.5 * Math.abs(B.cross - A.cross)) * Math.sin(Math.PI * clamp(ug));
  if (st.pupil) F.gx = Math.max(-1.2, Math.min(1.2, F.gx + st.pupil));
  F.white = clamp(F.white); F.bw = Math.max(0.6, F.bw);
  F.brow = A.brow.map((x, i) => x + (B.brow[i] - x) * ub);
  F.skin = Object.fromEntries(Object.keys(B.skin).map(k => [k, clamp((A.skin[k] || 0) + (B.skin[k] - (A.skin[k] || 0)) * uc)]));
  F.eye = st.swapEye == null ? (uc < 0.5 ? A.eye : B.eye) : st.swapEye ? B.eye : A.eye; F.mouth = umc < 0.5 ? A.mouth : B.mouth;
  F.lid = Math.max(0, Math.min(0.9, F.lid + (LIDDED.has(F.eye) ? (L.lid || 0) * (1 - F.white) : 0)));   // a ring eye has no idle lid drift: on a ring it draws a ruler line
  F.ry = Math.max(0.02, F.ry); F.rx = Math.max(0.02, F.rx); F.pupil = Math.max(0.008, F.pupil);
  F.brow[0] += L.tilt || 0; F.brow[1] += L.brow || 0; F.mw *= 1 + (L.mw || 0);
  // a take's anticipation: the eyes squint, the brows drop, the mouth shuts and narrows (ASK p. 284)
  if (antic > 0) {
    if (LIDDED.has(F.eye)) F.lid = Math.min(0.9, F.lid + 0.30 * antic * (1 - F.white));
    F.brow[1] -= 0.02 * antic; F.rest *= 1 - antic; F.mw *= 1 - 0.15 * antic;
  }
  // the hidden swaps (older callers): eyes squeeze through a change of eye kind, the mouth passes through an open gasp
  let blink = 0;
  if (A.eye !== B.eye && st.swapEye == null) blink = Math.sin(Math.PI * uc) ** 2;
  else if (st.squeeze !== false && LIDDED.has(F.eye)) F.lid = Math.min(0.9, F.lid + 0.30 * Math.sin(Math.PI * uc) * (A.lid !== B.lid || A.ry !== B.ry || A.white !== B.white ? 1 : 0.4) * (uc < 1 ? 1 : 0) * (1 - 0.85 * F.white));
  blink = Math.max(blink, st.blink || 0);
  // the gasp: the mouth opens through a change of mouth kind (on the mouth's clock); a gasp that was under way when
  // this change began closes out instead of vanishing
  // between two shut mouths (no rest opening on either side) there is nothing to gasp: the mouth narrows through the swap
  // and the new shape grows out of the small one (a shut-to-shut gasp flashed an open mouth on a closed face)
  // a clenched mouth (teeth shut) counts as shut here: a gasp into a grimace flashed an open mouth for 2 f before the teeth
  const shut = M => !M.rest || CLENCH.has(M.mouth), shutSwap = !!FACE_STYLE.name && A.mouth !== B.mouth && shut(A) && shut(B);
  if (shutSwap && !A.rest && !B.rest) F.mw *= 1 - 0.12 * Math.sin(Math.PI * umc) ** 2;   // (into a grimace the width already grows)
  const gasp = ((st.gasp || 0) + (A.gasp || 0) * (1 - umc) + (A.mouth !== B.mouth && !shutSwap && !st.talk ? 0.5 * Math.sin(Math.PI * umc) : 0)) * (1 - antic);
  F.gasp = gasp;
  // a face style (STYLE_DRAW) draws from its own numbers too (E.x): each blends (0 where a design leaves it out) on the clock its first letter names (g gaze,
  // e eyes and lids, m mouth, anything else the brows), so the style's overlap is the engine's; the style also gets the
  // anticipation, how far into each feature's change the face is (mid: 0 at the ends, 1 half way) and which way the eyes grow
  if (FACE_STYLE.name) {
    const XA = A.x || {}, XB = B.x || {}; F.x = {};
    for (const k of new Set([...Object.keys(XA), ...Object.keys(XB)])) { const a0 = XA[k] ?? 0, b0 = XB[k] ?? 0, w = k[0] === 'g' ? ug : k[0] === 'e' ? ul : k[0] === 'm' ? um : ub; F.x[k] = a0 + (b0 - a0) * w; }
    F.style = B.style; F.antic = antic; F.mid = { b: Math.sin(Math.PI * clamp(ub)), e: Math.sin(Math.PI * clamp(ul)), m: Math.sin(Math.PI * clamp(um)) };
    F.dEye = Math.sign((B.ry + 0.5 * B.rx) - (A.ry + 0.5 * A.rx));
  }
  if (st.talk) {
    const v = st.talk, any = v.open > 0.04 ? 1 : 0;
    F.talk = { open: Math.min(1.1, v.open * (1 + 0.3 * F.rest) + 0.22 * F.rest * any + gasp * 0.3), wide: v.wide ?? 0, round: Math.max(v.round ?? 0, F.round * 0.6), teeth: v.teeth ?? 0, ...(v.env ? { env: v.env } : {}) };
  } else if (gasp > 0.12) F.talk = { open: Math.max(F.rest, gasp), wide: 0.2, round: F.round, teeth: 0 };
  return { F, blink };
}

export const TALK_RELAX = 0.7;
export const restOpen = (F, X) => (X.mOpen || 0) * (1 - TALK_RELAX * (F.talk?.env || 0));
// a parametric open mouth (the reference's talking mouth): a dark lens, flat-ish top, round bottom, width from wide /
// round, depth from open, corners from the expression's curve; a strip of top teeth once it is well open. No tongue.
// Closed (open < 0.06): the expression's own mouth shape.
function vmouth(g, F, x0, y0) {
  const T = F.talk, mw = F.mw;
  if (T.open < 0.06) { mouth(g, F.mouth, mw, x0, y0); return; }
  const y = y0 + 0.008, w = 0.064 * mw * (1 + 0.40 * T.wide - 0.38 * T.round) + 0.018 * T.open, h = 0.012 + 0.085 * T.open, c = 0.012 * F.curve * (1 - 0.5 * T.round);
  // a fear mouth (curve < 0) arches its top lip and flattens the bottom, so an open mouth never reads as a smile
  const neg = FACE_STYLE.name ? Math.min(1, Math.max(0, -F.curve) / 2.4) : 0, lip = 0.004 + 0.25 * h * T.round + 0.030 * neg, dep = 1.3 - 0.55 * neg;
  const top = bez([x0 - w, y + c], [x0 - w * 0.45, y + lip], [x0 + w * 0.45, y + lip], [x0 + w, y + c], 14);
  const bot = bez([x0 + w, y + c], [x0 + w * 0.62, y - h * dep + 0.3 * c], [x0 - w * 0.62, y - h * dep + 0.3 * c], [x0 - w, y + c], 16);
  const pts = [...top, ...bot];
  if (T.open > 0.22) cav(g, pts); else fill(g, pts);                                       // barely open: a dark slit; open: the cavity
  g.save(); path(g, pts, true); g.clip();
  // the top teeth grow in with the opening (a strip that switched on at open 0.30 flickered on a breathing mouth)
  const tk = !FACE_STYLE.name ? +(T.round < 0.6 && T.open > 0.30) : Math.min(1, Math.max(0, (T.open - 0.26) / 0.14)) * Math.min(1, Math.max(0, (0.7 - T.round) / 0.2));
  if (tk > 0.02) { g.fillStyle = WHITE; g.fillRect(x0 - w, y + lip - 0.016 * tk - 0.006 * T.teeth, 2 * w, 0.02 * tk); }
  if (T.teeth > 0.3) { g.fillStyle = WHITE; g.fillRect(x0 - w, y - h * 1.0, 2 * w, 0.014); }
  g.restore();
}

// Feature layout (final W units, head centre): eyes 0.31 W apart at the middle, brows ~0.15 W above them, mouth 0.175 W
// below. K scales every feature drawing (sizes and line weights in the table above are at K = 1): the reference's marks
// are big and bold (an eye is 0.10-0.12 W wide, a lid stroke 0.03 W thick), which is also what still reads on a phone.
// o.glasses: the eyes sit in the rim centres (cast.js glasses(): +-0.15, 0.02, radius 0.112), ring eyes shrink to fit
// inside, the brows clear the rims and the mouth drops a little; the expression still reads through brows and mouth.
const BROW_GAP = 0.045, BROW_MIN = 0.030, TOP_SHIFT = 0.08;
export const LAYOUT = { K: 1.25, ey: 0.0, dx: 0.118, my: -0.175, glasses: { K: 1.12, ey: 0.02, dx: 0.150, my: -0.185, maxR: 0.086, browMin: 0.165 } };
// a face style (engine/facestyles/) registers STYLE_DRAW[name](g, F, blink, t, o): it draws a face whose design names that
// style (EXPR entry `style`), in final W units on the same canvas; DRAW_KIT lends it the drawing helpers
export const STYLE_DRAW = {};
// where a style face on a bare head starts to fade going round it: [z0, ramp] as opt.edge (a cap's is [0.58, 0.12])
export const BARE_EDGE = [0.40, 0.15];
export function drawFaceState(g, F, blink = 0, t = 0, o = {}) {
  if (F.style && STYLE_DRAW[F.style]) { g.save(); g.lineCap = g.lineJoin = 'round'; STYLE_DRAW[F.style](g, F, blink, t, o); g.restore(); return; }
  const Lo = o.glasses ? LAYOUT.glasses : LAYOUT, K = Lo.K, dx = Lo.dx / K;
  let ey = Lo.ey / K;
  g.save(); g.scale(K, K);
  g.lineCap = g.lineJoin = 'round';
  let Fe = F;
  if (Lo.maxR) { const k = Math.min(1, Lo.maxR / K / Math.max(F.rx, F.ry)); if (k < 1) Fe = { ...F, rx: F.rx * k, ry: F.ry * k, pupil: F.pupil * Math.max(0.8, k) }; }
  const [tilt, bh0, arch = 0, liftL = 0, liftR = 0] = F.brow;
  let bh = Lo.browMin ? Math.max(bh0, Lo.browMin / K) + 0.004 : bh0;
  // o.top (W, final units): the face plate a hood or a cap leaves open. A brow that would reach above it comes down toward
  // the eye (never closer than BROW_GAP over the eye's top), then the eyes and brows come down together (at most
  // TOP_SHIFT), so no mark is half under the brim or smeared over the hair band; the mouth stays
  // (round 3: the eyes and brows first come down together, keeping their gap; the gap only closes past TOP_SHIFT. Closing
  // it first drew every face under a hood with its brows on its lids: stern, and two streaks per eye in a blink)
  if (o.top != null) {
    let over = (ey + bh + Math.max(0, arch, liftL, liftR) + 0.03 * (F.bw || 1)) * K - o.top;
    if (over > 0) { const sh = Math.min(over / K, TOP_SHIFT, Math.max(0, ey - F.ry - (Lo.my / K + (F.my || 0) + 0.05))); ey -= sh; over -= sh * K; }   // (never down onto the mouth)
    if (over > 0) { const cut = Math.min(over / K, Math.max(0, bh - (F.ry + BROW_GAP))); bh -= cut; over -= cut * K; }
    // then the gap closes to BROW_MIN before the brows fade: a brow fading under a hood is a grey smudge
    if (over > 0) { const cut = Math.min(over / K, Math.max(0, bh - (F.ry + BROW_MIN))); bh -= cut; over -= cut * K; }
  }
  skin(g, F.skin, ey, dx, t);
  // a mark that still reaches above the plate fades out whole (a brow cut flat or an eye cut in half by the brim reads as a
  // drawing error; a mark that is not there reads as covered)
  const browA = o.top == null ? 1 : clamp(1 - ((ey + bh + Math.max(0, arch, liftL, liftR) + 0.03 * (F.bw || 1)) * K - o.top) / 0.035);
  const eyeA = o.top == null ? 1 : clamp(1 - ((ey + F.ry) * K - o.top) / 0.05);
  for (const s of [-1, 1]) {
    const ex = s * dx;
    if (eyeA > 0.01) { g.globalAlpha = eyeA; eye(g, Fe, ex, s, ey, blink, !!o.glasses); }
    const by = ey + bh - 0.008 * Math.max(0, Math.min(1, blink || 0)) + (s < 0 ? liftL : liftR);   // the brows dip as the lids close
    if (browA > 0.01) { g.globalAlpha = browA; brow(g, ex, s, by, tilt, arch, F.bw || 1); }
    g.globalAlpha = 1;
  }
  const y0 = Lo.my / K + (F.my || 0), x0 = F.mx || 0;
  if (F.talk) vmouth(g, F, x0, y0); else mouth(g, F.mouth, F.mw, x0, y0);
  g.restore();
}
export const DRAW_KIT = { bez, taper, fill, line, path, ellPts, INK, WHITE, LW };
export function drawFace(g, expr, blink = 0, t = 0, o = {}) { drawFaceState(g, faceParams(expr), blink, t, o); }

// ------------------------------------------------------------------ head-attached marks (flat cards, quiet ink style)
// The reference uses few: one sweat drop, white steam puffs on rage, Z's for sleep. The rest stay available for films
// that ask for them by name, drawn in the same ink-and-white as the captions (no red, no yellow, no emoji colours).
const MARK_PX = 256;
const markTex = {};
function cardTex(kind) {
  if (markTex[kind]) return markTex[kind];
  const cv = document.createElement('canvas'); cv.width = cv.height = MARK_PX; const g = cv.getContext('2d');
  g.translate(MARK_PX / 2, MARK_PX / 2); g.scale(MARK_PX / 2, -MARK_PX / 2); g.lineCap = g.lineJoin = 'round';   // -1..1, y up
  const ink = (pts, fillc, w = 0.09) => { path(g, pts, true); g.lineWidth = w; g.strokeStyle = INK; g.stroke(); g.fillStyle = fillc; g.fill(); };
  if (kind === 'sweat') {
    const drop = [...bez([0, 0.9], [0.15, 0.55], [0.55, 0.15], [0.5, -0.25], 12), ...bez([0.5, -0.25], [0.45, -0.85], [-0.45, -0.85], [-0.5, -0.25], 12), ...bez([-0.5, -0.25], [-0.55, 0.15], [-0.15, 0.55], [0, 0.9], 12)];
    ink(drop, 'rgb(170,215,245)', 0.08);
  } else if (kind === 'anger') {                                                         // four ink hooks, no red
    for (let q = 0; q < 4; q++) {
      g.save(); g.rotate(q * Math.PI / 2 + Math.PI / 4);
      g.lineWidth = 0.13; g.strokeStyle = INK; path(g, bez([0.18, 0.18], [0.22, 0.5], [0.55, 0.6], [0.72, 0.32], 10)); g.stroke(); g.restore();
    }
  } else if (kind === 'sparkle' || kind === 'star') {
    const st = [], n = kind === 'star' ? 5 : 4;
    for (let i = 0; i < 2 * n; i++) { const a = Math.PI / n * i + Math.PI / 2, r = i % 2 ? (kind === 'star' ? 0.38 : 0.2) : 0.8; st.push([r * Math.cos(a), r * Math.sin(a)]); }
    ink(st, WHITE, 0.08);
  } else if (kind === 'question' || kind === 'exclaim' || kind === 'zzz') {
    g.save(); g.scale(1, -1);
    g.font = `900 ${kind === 'zzz' ? 0.9 : 1.6}px InterReel, Arial Black, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const txt = kind === 'question' ? '?' : kind === 'exclaim' ? '!' : 'Z';
    g.lineWidth = 0.2; g.strokeStyle = INK; g.strokeText(txt, 0, 0.05); g.fillStyle = WHITE; g.fillText(txt, 0, 0.05); g.restore();
  } else if (kind === 'steam') {                                                         // white puffs, a thin grey edge
    const puffs = [[0, 0, 0.42], [-0.38, -0.18, 0.3], [0.36, -0.2, 0.32], [0.1, 0.4, 0.3]];
    for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r + 0.035, 0, 2 * Math.PI); g.fillStyle = 'rgb(150,150,160)'; g.fill(); }
    for (const [x, y, r] of puffs) { g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fillStyle = 'rgb(250,250,252)'; g.fill(); }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (markTex[kind] = t);
}
const PLANE = new THREE.PlaneGeometry(1, 1);
function card(kind) {
  const m = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: MARK_SET.now.tex(kind), transparent: true, depthWrite: false, alphaTest: 0.02 }));
  m.userData.noPrepass = true; m.userData.sharedMap = true; m.renderOrder = FACE_STYLE.name ? 7 : 3; m.castShadow = false; m.visible = false; return m;
}
const back = x => { x = Math.max(0, Math.min(1, x)); const c = 2.2; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
// Each mark: the cards it uses and where they go (head-local metres for a head of width w; x = the figure's right, z = its
// front) as a function of frame t and age (frames since it began). Returns [[card index, x, y, z, size, spin]].
const MARKS = {
  sweat: { cards: ['sweat'], at: (w, t, a) => { const s = (a % 48) / 48; return [[0, 0.48 * w, 0.30 * w - 0.08 * w * s, 0.18 * w, 0.14 * w, 0.15]]; } },
  anger: { cards: ['anger'], at: w => [[0, 0.40 * w, 0.42 * w, 0.22 * w, 0.18 * w, 0]] },
  sparkle: { cards: ['sparkle', 'sparkle'], at: (w, t) => [0, 1].map(i => { const ph = t * 0.3 + i * 2.1, k = 0.6 + 0.4 * Math.max(0, Math.sin(ph));
    return [i, [0.62, -0.6][i] * w, [0.38, 0.55][i] * w, 0.15 * w, [0.15, 0.11][i] * w * k, 0]; }) },
  question: { cards: ['question'], at: w => [[0, 0.52 * w, 0.76 * w, 0.1 * w, 0.34 * w, 0.12]] },
  exclaim: { cards: ['exclaim'], at: (w, t, a) => [[0, 0.50 * w, 0.78 * w, 0.1 * w, 0.36 * w, -0.1 + (a < 10 ? 0.08 * Math.sin(a * 1.6) : 0)]] },
  steam: { cards: ['steam', 'steam'], at: (w, t, a) => [-1, 1].map((s, i) => { const u = ((a + i * 9) % 18) / 18; return [i, s * (0.55 + 0.2 * u) * w, (0.28 + 0.35 * u) * w, 0, (0.22 + 0.22 * u) * w * (u < 0.85 ? 1 : (1 - u) / 0.15), 0]; }) },
  stars: { cards: ['star', 'star', 'star'], at: (w, t) => [0, 1, 2].map(i => { const ph = t * 0.16 + i * 2.094; return [i, 0.55 * w * Math.cos(ph), 0.62 * w + 0.05 * w * Math.sin(ph * 2), 0.3 * w * Math.sin(ph), 0.13 * w, ph]; }) },
  zzz: { cards: ['zzz', 'zzz'], at: (w, t) => [0, 1].map(i => { const u = ((t + i * 20) % 40) / 40; return [i, (0.45 + 0.25 * u) * w, (0.45 + 0.45 * u) * w, 0.1 * w, (0.14 + 0.12 * u) * w * Math.min(1, (1 - u) * 4), 0.2]; }) },
};
export const MARK_NAMES = Object.keys(MARKS);
// The film's head-mark set (reel.js headMarks, set by engine/headmarks.js before any figure is built): the marks above, drawn
// and timed as they always were ('classic', when left out), or the bold set. tex(card kind) -> texture, pop(mark) = frames
// the mark takes to pop in. A set is opt-in, so a film that names none renders as before
// (test/unit/stick-head-marks.test.mjs holds the classic set to its hash).
export const MARK_SET = { classic: { marks: MARKS, tex: cardTex, pop: () => 7 }, now: null };
MARK_SET.now = MARK_SET.classic;
// the head's colour this frame (linear rgb; null: its own skin): the tint the face changes from (ta) blends into the one
// it changes to (tb) over the change (u), and a face flushing in from no tint takes 6 frames more. A face and its talking
// twin share a tint, so it holds: a cold face keeps its blue between words and a sick-to-cold change does not snap
export function headTint(ta, tb, u, age, skin) {
  if (!ta && !tb) return null;
  const A = ta || skin, B = tb || skin, w = tb && !ta ? Math.min(1, age / 6) * u : u;
  return A.map((a, i) => a + (B[i] - a) * w);
}

const hashKey = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
// One figure's face: its own canvas (redrawn only when what it shows changes) and its mark cards.
// spec.faceAge is drawn only by a face style that has ages (the studio's default style): under another style (the buyer pack's dot-eye 'kit') the
// face stays as it is, and the film is told once
let AGE_WARNED = false;
export function faceRig(headW, opt = {}) {
  if (opt.faceAge && opt.faceAge !== 'adult' && FACE_STYLE.name !== 's2' && !AGE_WARNED) {
    AGE_WARNED = true; console.warn(`[kit] faceAge '${opt.faceAge}' needs a face style that has ages: under face style '${FACE_STYLE.name || 'kit'}' every face stays adult`); }
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d', { willReadFrequently: true });
  const off = document.createElement('canvas'); off.width = off.height = 512; const og = off.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const group = new THREE.Group(), cards = {};
  // measurement for __dbg (the forensic mouth numbers): dark mouth area (W^2, ink pixels below the eyes) and the drawing key;
  // stretch: how much wider than drawn the widest-stretched mark came out on the head this frame (the strips' own scale over
  // every column that has ink or white in it and shows at half alpha or more; 1 = as drawn; tools/gates/facegate.mjs);
  // lag: how far (rad) the drawn face turned less than its turn target (sl[0], faceTurn x the head's yaw) (a face style holding its marks back from a hood's rim)
  const stats = { mouth: 0, key: '', stretch: 1, lag: 0 };
  const darkMouth = () => { const d = g.getImageData(150, 318, 212, 150).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128 && d[i] + d[i + 1] + d[i + 2] < 200) n++; return n / (512 * 512); };
  let key = '';
  const cardsOf = kind => (cards[kind] ||= MARK_SET.now.marks[kind].cards.map(c => { const m = card(c); group.add(m); return m; }));
  const v = new THREE.Vector3();
  return {
    tex, group, stats,
    // marks: [[kind, age]], cam: camera position (three world) or null; F (optional) = a mixed face from mixFace(): drawn
    // instead of the named expression (redrawn whenever one of its numbers moves, i.e. a new drawing per frame of a change)
    // slide = [yaw (rad), dy (W), alpha]: the flat 2D face (cast.js S.face) turned round the ball of the head by yaw,
    // strip by strip, clipped by the head's outline; alpha 0 = the back of the head
    // measure false: stats.mouth and stats.stretch are not measured (null): they read the drawing back, 2-2.5 ms a redraw,
    // for the gates only (the Quầy's stage, quay/stage.js)
    draw(expr, blink, t, marks, cam, F = null, slide = null, measure = true) {
      const E = EXPR[expr] || EXPR.neutral, live = !!(E.skin?.tears || F?.skin?.tears > 0.03);
      const fk = F ? JSON.stringify(F, (n, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v) : expr;
      const sl = slide ? slide.map(v => Math.round(v * 500) / 500) : null;
      const k = `${fk}|${blink}|${live ? Math.floor(t / 2) : 0}|${sl ? sl.join(',') : ''}${measure ? '' : '|u'}`;
      if (k !== key) {
        key = k;
        const paint = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 512, 512); g.setTransform(512, 0, 0, -512, 256, 256);
          // a hood or a cap covers more of the face as the head turns away (opt.topSide, reached 0.3 rad past the turn
          // opt.topKnee) and as the lens looks down on it (opt.topUp at sin(elevation) 1, sl[3])
          const turn = Math.max(0, Math.abs(sl ? sl[0] : 0) - (opt.topKnee || 0)), top = opt.top == null ? null
            : opt.top - (opt.topSide || 0) * Math.min(1, turn / 0.3) - (opt.topUp || 0) * Math.max(0, sl ? sl[3] || 0 : 0);
          const o2 = { ...opt, top: top ?? opt.top, sl };   // (sl: a face style may answer the turn itself)
          if (F) drawFaceState(g, F, blink, t, o2); else drawFace(g, expr, blink, t, o2); };
        paint(); stats.mouth = measure ? darkMouth() : null; stats.key = k.length > 64 ? hashKey(k) : k;   // measured on the face itself, not where it turned
        stats.stretch = measure ? 1 : null; stats.lag = 0;
        if (sl && (sl[0] || sl[1] || sl[2] < 1)) {
          // the face drawn on the ball of the head (asset 2.4): each vertical strip of the flat drawing sits at its own
          // longitude, turned by the face's yaw (sl[0], rad), so features squeeze as they go round, the far eye slides
          // behind the edge and fades, the near one stays: a profile, not a drawing sliding off a disc. A face style that
          // holds its marks back from a hood's rim names the yaw it wraps at (STYLE_DRAW[style].wrap): the whole drawing is
          // wrapped at that yaw, never slid across the flat canvas first (a mark from the drawing's edge came out 4x wide)
          const SW = FACE_STYLE.name && STYLE_DRAW[(F || E).style]?.wrap, yw = SW ? SW({ ...opt, sl }) : sl[0];
          stats.lag = Math.abs(sl[0]) - Math.abs(yw);
          og.clearRect(0, 0, 512, 512); og.drawImage(cv, 0, 0);
          const inked = measure && new Uint8Array(512);
          if (measure) { const od = og.getImageData(0, 0, 512, 512).data; for (let i = 3; i < od.length; i += 4) if (od[i] > 32) inked[((i - 3) >> 2) & 511] = 1; }
          else og.getImageData(0, 0, 1, 1);   // one pixel read back where a measure reads it all: the browser rasters this canvas as it does when measuring (the same pixels)
          g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 512, 512);
          if (sl[2] > 0.01) {
            g.save(); g.beginPath(); g.ellipse(256, 256, 0.462 * 512, 0.432 * 512, 0, 0, Math.PI * 2); g.clip();
            const R = 0.462, N = 120, px = u => 256 + 512 * u, dyp = -512 * sl[1];
            // (round 3: the strips tile on whole pixels, each one's right edge the next one's left: strips that overlapped by
            // 0.6 px doubled the alpha of a fading mark at every seam, and a brow fading under a hood drew as grey stripes)
            const xs = Array.from({ length: N + 1 }, (_, i) => { const u = -R + 2 * R * i / N, a = Math.asin(Math.max(-1, Math.min(1, u / R))) + yw;
              return Math.cos(a) < 0 ? null : Math.round(px(R * Math.sin(a))); });
            for (let i = 0; i < N; i++) {
              const u0 = -R + 2 * R * i / N, u1 = u0 + 2 * R / N, a0 = Math.asin(u0 / R) + yw, a1 = Math.asin(Math.min(1, u1 / R)) + yw;
              // opt.edge = [z0, ramp]: where a strip going round the head starts to fade (0.08 = the head's own edge; a
              // hood's rim is further in, so a mark going round fades out before the rim cuts it in half)
              // (opt.edgeKnee: the earlier fade comes in over 0.12 rad of turn past it, so a near-frontal face keeps both eyes)
              // (a style face on a bare head turns all the way with it: BARE_EDGE fades its far eye out before it thins to a
              // sliver on the head's outline, as a cap's edge does; Kai 23/11, Ep1 v12 teller on the phone)
              const edge = opt.edge || (SW && opt.top == null ? BARE_EDGE : null);
              const ek = edge && opt.edgeKnee != null ? Math.max(0, Math.min(1, (Math.abs(sl[0]) - opt.edgeKnee) / 0.12)) : 1;
              const z = Math.cos((a0 + a1) / 2), [Z0, ZR] = edge ? [0.08 + (edge[0] - 0.08) * ek, 0.25 + (edge[1] - 0.25) * ek] : [0.08, 0.25]; if (z < Z0) continue;
              if (!FACE_STYLE.name) {   // the kit's own faces: strips overlap by 0.6 px, as before styles
                const x0 = px(R * Math.sin(a0)), x1 = px(R * Math.sin(a1)); if (x1 - x0 < 0.05) continue;
                g.globalAlpha = Math.min(1, (z - Z0) / ZR) * sl[2]; g.drawImage(off, px(u0), 0, px(u1) - px(u0), 512, x0, dyp, x1 - x0 + 0.6, 512); continue;
              }
              const x0 = xs[i], x1 = xs[i + 1]; if (x0 == null || x1 == null || x1 - x0 < 1) continue;
              g.globalAlpha = Math.min(1, (z - Z0) / ZR) * sl[2];
              if (measure && g.globalAlpha >= 0.5 && inked.subarray(Math.floor(px(u0)), Math.ceil(px(u1))).some(Boolean)) {
                const um = (u0 + u1) / 2, am = Math.asin(um / R);
                stats.stretch = Math.max(stats.stretch, Math.cos(am + yw) / Math.cos(am));
              }
              g.drawImage(off, px(u0), 0, px(u1) - px(u0), 512, x0, dyp, x1 - x0, 512);
            }
            g.restore();
          }
        }
        tex.needsUpdate = true;
      }
      for (const list of Object.values(cards)) for (const m of list) m.visible = false;
      for (const [kind, age] of marks) {
        const M = MARK_SET.now.marks[kind]; if (!M) continue;
        const list = cardsOf(kind), pop = back(age / MARK_SET.now.pop(kind));
        for (const [i, x, y, z, size, spin] of M.at(headW, t, age)) {
          const m = list[i]; if (size <= 1e-4) continue;
          m.visible = true; m.position.set(x, y, z); m.scale.setScalar(Math.max(1e-3, size * pop));
          if (cam) { m.parent.updateMatrixWorld(true); m.lookAt(v.copy(cam)); }
          m.rotateZ(spin || 0);
        }
      }
    },
  };
}
// a face design's key: the numbers its expression draws with (EXPR entry), so a changed design or a new face reads as a new
// key in the dbg rows (actors[n].exprDesign) and facebeat.mjs can hold it against the face sheet Kai approved
export const designKey = name => hashKey(JSON.stringify(EXPR[name] || EXPR.neutral));
