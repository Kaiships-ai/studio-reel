// Camera edits a studio makes on a hand camera (film.json act.camera.direct, one row per frame, rows grouped into shots by
// `why`): film.json keeps the rows as they were made and an `edit` per shot; the engine plays the rows with the edits applied
// (filmjson.js toAct). An edit is a value, not a change of the rows, so picking twice never stacks and removing it gives the
// film's own camera back (camtry applyPick works the same way: base + pick).
//
// act.camera.edit = { '<why>': { size?, move?, between? } }
//   size     shot size, the frame height at the focus point: 'wide' (full body and room) | 'medium' (waist up) | 'close' (head
//            and shoulders) | 'face' (the face); the whole shot moves along its own lines of sight, its motion kept
//   move     one move over the whole shot: 'push_in' (push in) | 'pull_out' (pull out) | 'orbit_left' / 'orbit_right' (orbit
//            round the focus) | 'lower' (the camera sinks, the aim stays: a low angle) | 'hold' (still: the first frame held)
//   between  how the shot comes in from the shot before it in the same act: 'cut' (a cut, the film's own) | 'fly' (one
//            continuous flight over the shot's first FLY frames)

export const SIZE_H = { wide: 3.2, medium: 1.5, close: 0.8, face: 0.45 };   // m of frame height at the focus
export const MOVES = ['push_in', 'pull_out', 'orbit_left', 'orbit_right', 'lower', 'hold'];
export const BETWEEN = ['cut', 'fly'];
export const LENS_MIN = 14, LENS_MAX = 85;
// read alias: films edited before the ids went ASCII stored these names; the reader maps them to the ids
const OLD = { 'To\u00e0n': 'wide', 'Trung': 'medium', 'C\u1eadn': 'close', 'C\u1eadn m\u1eb7t': 'face', '\u0110\u1ea9y v\u00e0o': 'push_in', 'K\u00e9o ra': 'pull_out', 'V\u00f2ng tr\u00e1i': 'orbit_left', 'V\u00f2ng ph\u1ea3i': 'orbit_right', 'H\u1ea1 th\u1ea5p': 'lower', 'Gi\u1eef y\u00ean': 'hold', 'C\u1eaft': 'cut', 'Bay li\u1ec1n': 'fly' };
export const migrateEdit = e => e && Object.fromEntries(Object.entries(e).map(([k, v]) => [k, OLD[v] || v]));
const FLY = 14, ORBIT = 22 * Math.PI / 180, SINK = 0.55, FLOOR = 0.12;

const ease = u => u * u * (3 - 2 * u);
const lerp3 = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
const r4 = v => v.map(x => +x.toFixed(4));
// frame height (m) a row sees at its focus: 36 mm tall sensor (look.js setCamera)
export const frameH = c => 36 * Math.hypot(...c.pos.map((x, i) => x - c.focus[i])) / c.lens;

// the shots of a direct list: [{ why, i0, i1 (row indices, inclusive), f0, f1 }] in frame order
export function shotsOf(direct) {
  const out = [];
  direct.forEach((r, i) => { const L = out.at(-1); if (L && L.why === r.why) { L.i1 = i; L.f1 = r.at.f; } else out.push({ why: r.why, i0: i, i1: i, f0: r.at.f, f1: r.at.f }); });
  return out;
}

// the rows with every shot's edit applied (a new list; rows of unedited shots are the same objects)
export function applyEdits(direct, edit) {
  if (!edit || !Object.keys(edit).length) return direct;
  const rows = direct.slice(), shots = shotsOf(direct);
  shots.forEach((s, k) => {
    const e = migrateEdit(edit[s.why]); if (!e) return;
    const n = s.i1 - s.i0, cam0 = direct[s.i0].cam, lens = e.lens ?? null, kSize = e.size && SIZE_H[e.size] ? SIZE_H[e.size] / frameH(lens ? { ...cam0, lens } : cam0) : 1;
    for (let i = s.i0; i <= s.i1; i++) {
      const r = direct[e.move === 'hold' ? s.i0 : i], u = ease(n ? (i - s.i0) / n : 1), c = r.cam, F = c.focus;
      let off = c.pos.map((x, j) => (x - F[j]) * kSize);
      if (e.move === 'push_in') off = off.map(x => x * (1 - 0.3 * u));
      if (e.move === 'pull_out') off = off.map(x => x * (1 + 0.35 * u));
      if (e.move === 'orbit_left' || e.move === 'orbit_right') { const a = (e.move === 'orbit_left' ? 1 : -1) * ORBIT * u, C = Math.cos(a), S = Math.sin(a); off = [off[0] * C - off[1] * S, off[0] * S + off[1] * C, off[2]]; }
      const pos = off.map((x, j) => x + F[j]);
      if (e.move === 'lower') pos[2] = Math.max(FLOOR, pos[2] - SINK * u);
      rows[i] = { ...direct[i], cam: { ...c, pos: r4(pos), ...(lens ? { lens } : {}) } };
    }
    // a flight in from the shot before (same act only: the first shot of an act comes from another place)
    const prev = shots[k - 1];
    if (e.between === 'fly' && prev) {
      const N = Math.min(FLY, Math.floor((n + 1) / 2)), a = rows[prev.i1].cam, b = rows[s.i0 + N].cam;
      for (let j = 0; j < N; j++) { const u = ease(j / N), c = rows[s.i0 + j].cam;
        rows[s.i0 + j] = { ...rows[s.i0 + j], cam: { ...c, pos: r4(lerp3(a.pos, b.pos, u)), aim: r4(lerp3(a.aim, b.aim, u)), focus: r4(lerp3(a.focus, b.focus, u)), lens: +(a.lens + (b.lens - a.lens) * u).toFixed(3) } }; }
    }
  });
  return rows;
}

// A new key splits the shot in two. What an edit does depends on the shot's own first row and length (size reads the first row, a move
// measures its progress over the whole shot), so a copied edit would play another picture in both halves. The shot is therefore cut as
// it plays: the edited rows are kept as the rows of both halves and the shot's edit is spent (picking again edits the halves).
export function splitShot(A, f) {
  const direct = A.camera?.direct, s = direct && shotsOf(direct).find(x => f > x.f0 && f <= x.f1);
  if (!s) return null;
  const why = `${s.why} @${f}`;
  if (A.camera.edit?.[s.why]) {
    const played = applyEdits(direct, A.camera.edit);
    for (let i = s.i0; i <= s.i1; i++) direct[i] = played[i];
    delete A.camera.edit[s.why];
  }
  for (let i = s.i0; i <= s.i1; i++) if (direct[i].at.f >= f) direct[i] = { ...direct[i], why };
  return { from: s.why, why };
}
