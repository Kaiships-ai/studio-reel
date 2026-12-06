// Camera edits a studio makes on a hand camera (film.json act.camera.direct, one row per frame, rows grouped into shots by
// `why`): film.json keeps the rows as they were made and an `edit` per shot; the engine plays the rows with the edits applied
// (filmjson.js toAct). An edit is a value, not a change of the rows, so picking twice never stacks and removing it gives the
// film's own camera back (camtry applyPick works the same way: base + pick).
//
// act.camera.edit = { '<why>': { size?, move?, between? } }
//   size     shot size, the frame height at the focus point: 'Toàn' (full body and room) | 'Trung' (waist up) | 'Cận' (head
//            and shoulders) | 'Cận mặt' (the face); the whole shot moves along its own lines of sight, its motion kept
//   move     one move over the whole shot: 'Đẩy vào' (push in) | 'Kéo ra' (pull out) | 'Vòng trái' / 'Vòng phải' (orbit
//            round the focus) | 'Hạ thấp' (the camera sinks, the aim stays: a low angle) | 'Giữ yên' (still: the first frame held)
//   between  how the shot comes in from the shot before it in the same act: 'Cắt' (a cut, the film's own) | 'Bay liền' (one
//            continuous flight over the shot's first FLY frames)

export const SIZE_H = { 'Toàn': 3.2, 'Trung': 1.5, 'Cận': 0.8, 'Cận mặt': 0.45 };   // m of frame height at the focus
export const MOVES = ['Đẩy vào', 'Kéo ra', 'Vòng trái', 'Vòng phải', 'Hạ thấp', 'Giữ yên'];
export const BETWEEN = ['Cắt', 'Bay liền'];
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
    const e = edit[s.why]; if (!e) return;
    const n = s.i1 - s.i0, cam0 = direct[s.i0].cam, kSize = e.size && SIZE_H[e.size] ? SIZE_H[e.size] / frameH(cam0) : 1;
    for (let i = s.i0; i <= s.i1; i++) {
      const r = direct[e.move === 'Giữ yên' ? s.i0 : i], u = ease(n ? (i - s.i0) / n : 1), c = r.cam, F = c.focus;
      let off = c.pos.map((x, j) => (x - F[j]) * kSize);
      if (e.move === 'Đẩy vào') off = off.map(x => x * (1 - 0.3 * u));
      if (e.move === 'Kéo ra') off = off.map(x => x * (1 + 0.35 * u));
      if (e.move === 'Vòng trái' || e.move === 'Vòng phải') { const a = (e.move === 'Vòng trái' ? 1 : -1) * ORBIT * u, C = Math.cos(a), S = Math.sin(a); off = [off[0] * C - off[1] * S, off[0] * S + off[1] * C, off[2]]; }
      const pos = off.map((x, j) => x + F[j]);
      if (e.move === 'Hạ thấp') pos[2] = Math.max(FLOOR, pos[2] - SINK * u);
      rows[i] = { ...direct[i], cam: { ...c, pos: r4(pos) } };
    }
    // a flight in from the shot before (same act only: the first shot of an act comes from another place)
    const prev = shots[k - 1];
    if (e.between === 'Bay liền' && prev) {
      const N = Math.min(FLY, Math.floor((n + 1) / 2)), a = rows[prev.i1].cam, b = rows[s.i0 + N].cam;
      for (let j = 0; j < N; j++) { const u = ease(j / N), c = rows[s.i0 + j].cam;
        rows[s.i0 + j] = { ...rows[s.i0 + j], cam: { ...c, pos: r4(lerp3(a.pos, b.pos, u)), aim: r4(lerp3(a.aim, b.aim, u)), focus: r4(lerp3(a.focus, b.focus, u)), lens: +(a.lens + (b.lens - a.lens) * u).toFixed(3) } }; }
    }
  });
  return rows;
}
