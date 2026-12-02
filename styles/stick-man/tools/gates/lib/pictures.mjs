// The measures of the words-have-pictures gate (tools/gates/pictures.mjs), taken from what a viewer gets: the rendered mp4's
// pixels and the dbg rows' camera. Pure functions, no fs.
//   project(cam, px, P)          a world point (Blender metres, z up) -> [u, v] in the frame (0..1, v down), null behind the lens
//   figureBox(row, actor)        the screen box [u0, v0, u1, v1] of a figure: feet to the top of the head, 0.45 m each side
//   litShare(rgb, w, h, boxes, discs)  % of the frame's pixels that are lit (luma over LIT_LUMA and warm), boxes (figures,
//                                captions) left out; with discs ([cx, cy, r] in pixels) only lit pixels inside them count,
//                                still as % of the whole frame
//   srcDiscs(row, src, srcR, w, h)  the promised light sources (world points, radius srcR m) as pixel discs through the row's
//                                camera (project()); a source behind the lens or with its centre off screen gives none; null with no camera
//   propSize(row, at, h)         the share of the frame height a thing of height h standing at `at` covers, 0 when its middle
//                                is out of the frame (what the camera shows of it; it does not see a thing hiding it)
// Honest limits: a lit pixel is any bright warm pixel (a lit window, a lamp, a sunlit cream wall); the measure is meant for
// night shots, where the windows and lamps are what is bright and warm. The figure box is a box, so a bright thing right beside a
// figure is left out with it.
export const LIT_LUMA = 0.55, WARM = 8;   // a lit pixel: bright, and red at least WARM/255 over blue (lamp and window light is warm; moonlit walls and sky are cool)
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const n = Math.hypot(...a) || 1; return a.map(x => x / n); };

function basis(cam) { const f = unit(sub(cam.target, cam.pos)), r = unit(cross(f, [0, 0, 1])), u = cross(r, f); return { f, r, u }; }

export function project(cam, px, P) {
  const { f, r, u } = basis(cam), d = sub(P, cam.pos), z = dot(d, f);
  if (!(z > 1e-3)) return null;
  const t = Math.tan(cam.fov * Math.PI / 360), asp = px[0] / px[1];
  return [(dot(d, r) / (z * t * asp) + 1) / 2, (1 - dot(d, u) / (z * t)) / 2];
}

export function figureBox(row, actor) {
  const A = row.actors?.[actor], cam = row.camera;
  if (!A?.pos || !cam || !row.px) return null;   // an actor off stage in this act (an extra of another world) has no box
  const top = A.headW ? [A.headW[0], A.headW[1], A.headW[2] + 0.3] : [A.pos[0], A.pos[1], 1.8];
  const { r } = basis(cam), pts = [];
  for (const P of [[A.pos[0], A.pos[1], 0], top]) for (const s of [-0.45, 0.45]) pts.push(project(cam, row.px, P.map((x, i) => x + s * r[i])));
  if (pts.some(p => !p)) return null;
  const us = pts.map(p => p[0]), vs = pts.map(p => p[1]);
  return [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)];
}

/** the share of the frame height a figure box covers inside the frame (0 when it is off screen) */
export function boxShare(b) {
  if (!b) return 0;
  const u0 = Math.max(0, b[0]), u1 = Math.min(1, b[2]), v0 = Math.max(0, b[1]), v1 = Math.min(1, b[3]);
  return u1 > u0 && v1 > v0 ? +(v1 - v0).toFixed(4) : 0;
}

export function litShare(rgb, w, h, boxes = [], discs = null) {
  const B = boxes.filter(Boolean).map(b => [Math.floor(b[0] * w), Math.floor(b[1] * h), Math.ceil(b[2] * w), Math.ceil(b[3] * h)]);
  let lit = 0, n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (B.some(b => x >= b[0] && x < b[2] && y >= b[1] && y < b[3])) continue;
    const i = 3 * (y * w + x); n++;
    if (discs && !discs.some(([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r)) continue;
    if ((0.2126 * rgb[i] + 0.7152 * rgb[i + 1] + 0.0722 * rgb[i + 2]) / 255 > LIT_LUMA && rgb[i] >= rgb[i + 2] + WARM) lit++;
  }
  return n ? +(100 * lit / w / h).toFixed(3) : null;
}

export function srcDiscs(row, src, srcR, w, h) {
  if (!row.camera || !row.px) return null;
  const { r } = basis(row.camera), out = [];
  for (const P of src || []) {
    const c = project(row.camera, row.px, P), e = project(row.camera, row.px, P.map((x, i) => x + srcR * r[i]));
    if (!c || !e || c[0] < 0 || c[0] > 1 || c[1] < 0 || c[1] > 1) continue;
    out.push([c[0] * w, c[1] * h, Math.max(2, Math.hypot((e[0] - c[0]) * w, (e[1] - c[1]) * h))]);
  }
  return out;
}

export function propSize(row, at, h) {
  if (!row.camera || !row.px || !at) return 0;
  const a = project(row.camera, row.px, at), b = project(row.camera, row.px, [at[0], at[1], at[2] + h]);
  if (!a || !b) return 0;
  const mu = (a[0] + b[0]) / 2, mv = (a[1] + b[1]) / 2;
  if (mu < 0 || mu > 1 || mv < 0 || mv > 1) return 0;
  return +Math.abs(a[1] - b[1]).toFixed(4);
}

/** the caption and text boxes of a row ([x0, y0, x1, y1], 0..1), grown a little for the outline */
export const textBoxes = row => (row.text || []).map(t => t.box).filter(Array.isArray).map(([a, b, c, d]) => [a - 0.02, b - 0.01, c + 0.02, d + 0.01]);
