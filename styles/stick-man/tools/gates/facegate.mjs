// Face gate (Kai 22/11, Hot Money ep01 A v10a: the hero's face crammed onto the edge of his hood, a teller's eye drawn as a
// wide black band, while eyegate PASSED). eyegate measures each face DESIGN flat, as drawn once; this gate measures every
// rendered frame: the face texture the engine laid on the head that frame, after it was wrapped round the turning head.
//   engine/faces.js measures, on each frame's face texture, how much wider than drawn the most-stretched mark came out
//   (stats.stretch: the strips' scale over every column of the drawing with ink or white in it, shown at half alpha or
//   more), and the render's rows carry it as actors[n].faceStretch. On a ball a mark only narrows as it turns away from the
//   lens; the widest it can legally come out is ~1.2x (a mouth corner at the drawing's side, wrapped to the front). Wider
//   than LIMIT on a readable face (head >= MIN_FACE of the frame's height, the face >= half seen) for HOLD frames is a
//   stretched face. faces.js also reports faceLag (how much less than its turn target, faceTurn x the head's yaw, the drawn face turned) and cast.js faceRoll
//   (how far the face's up is from the head's up, along the lens): a bare head's face more than LAG behind, or any face
//   more than ROLL off its head's tilt, for HOLD frames, slides on the head. (faceRoll reads the frame the shell was laid with:
//   0 while cast.js layFace lays it with the head's up, as it must; a face laid level with the world reads the head's tilt.)
//   node styles/stick-man/tools/gates/facegate.mjs films/<slug>                          rows from review/shot-rows.jsonl
//   node styles/stick-man/tools/gates/facegate.mjs --rows <rows.jsonl> [--rows-size 720x1280] [--json 1]   -> exit 1 on a fault
//     (--rows-size: the --w x --h the rows were made at, 1080x1920 by default; rows made before this gate have no
//      faceStretch / faceLag / faceRoll: exit 2, make them again with shot.mjs --dbg)
// On the gate contract (lib/gate.mjs): the verdict (PASS, FAIL, UNMEASURED, NOTHING: no readable face), its exit code and
// the known-bad cases test/unit/gate-contract.test.mjs runs come from the declaration below.
// Run at ◇5 (GATES.json, beside valuegate).
import { pathToFileURL } from 'node:url';
import { MIN_FACE } from '#tools/gates/facebeat.mjs';
import { defineGate, runGate, cli, readRows } from './lib/gate.mjs';

export const LIMIT = 1.3, HOLD = 3, MIN_VIS = 0.5;
// slide (Kai 23/11, Ep1 v12 1:12: the blond teller on the phone, her face stayed put while her head turned and tilted, under
// her hair): LAG rad, how much less than its head a face on a bare head (no hood or cap rim to keep its marks inside) may
// turn; ROLL deg, how far a face's up may turn from its head's up as the lens sees them (the face stayed level while the
// head tilted 13 deg)
export const LAG = 0.12, ROLL = 6;
const CHECKS = [
  { kind: 'stretched', val: a => a.faceStretch, bad: (a, L) => a.faceStretch > L.LIMIT, why: (p, L) => `a face mark came out ${p.toFixed(2)}x as wide as drawn (limit ${L.LIMIT}x): the face is stretched round the head` },
  { kind: 'slides (turn)', val: a => a.faceLag, bad: (a, L) => !a.facePlate && a.faceLag > L.LAG, why: (p, L) => `the face turned ${p.toFixed(2)} rad less than its turn target (faceTurn x the head's yaw; limit ${L.LAG} on a head with no hood or cap): it slides across the head` },
  { kind: 'slides (tilt)', val: a => a.faceRoll, bad: (a, L) => a.faceRoll > L.ROLL, why: (p, L) => `the face stayed ${p.toFixed(0)} deg off the head's tilt (limit ${L.ROLL}): it slides round the head` },
];
const MEASURED = ['faceStretch', 'faceLag', 'faceRoll'];

// rows -> { faults: [{ who, kind, from, to, peak, why }], checked, unmeasured } (lib/gate.mjs derives the state). A readable
// face (in frame, head >= MIN_FACE of H, faceVis >= MIN_VIS) with a measure missing or not a finite number is unmeasured.
// nothing: no readable face (a pass that says so).
function judge(rows, L, { H = 1920 } = {}) {
  const by = {}; let checked = 0, unmeasured = 0;
  for (const row of rows) for (const [who, a] of Object.entries(row.actors || {})) {
    if (a.inFrame === false || !a.head || (a.faceVis ?? 1) < MIN_VIS || (a.head[3] - a.head[1]) / H < MIN_FACE) continue;
    if (MEASURED.some(k => !Number.isFinite(a[k])) || a.faceStretch < 0) { unmeasured++; continue; }   // a width is never negative
    checked++; (by[who] ||= []).push({ f: row.f, a });
  }
  const faults = [];
  for (const [who, F] of Object.entries(by)) for (const C of CHECKS) {
    let s = -1;
    for (let i = 0; i <= F.length; i++) {
      const bad = i < F.length && C.bad(F[i].a, L), joined = bad && s >= 0 && F[i].f - F[i - 1].f === 1;
      if (s >= 0 && !joined) { if (i - s >= HOLD) { const peak = Math.max(...F.slice(s, i).map(x => C.val(x.a))); faults.push({ who, kind: C.kind, from: F[s].f, to: F[i - 1].f, peak, why: C.why(peak, L) }); } s = -1; }
      if (bad && s < 0) s = i;
    }
  }
  faults.sort((x, y) => x.from - y.from);
  return { faults, checked, unmeasured };
}

const face = o => ({ inFrame: true, head: [0, 0, 400, 400], faceVis: 1, faceStretch: 1.05, faceLag: 0, faceRoll: 0, ...o });
const run = (o, n = HOLD) => Array.from({ length: n }, (_, f) => ({ f, actors: { a: face(o) } }));
export const gate = defineGate({
  id: 'facegate',
  usage: 'usage: facegate.mjs films/<slug> | --rows <rows.jsonl> [--rows-size 720x1280] [--json 1]',
  limits: { LIMIT: { value: LIMIT, resolution: 0.001, worse: 'higher' }, LAG: { value: LAG, resolution: 0.001, worse: 'higher' },   // play.js writes both to 0.001
    ROLL: { value: ROLL, resolution: 0.01, worse: 'higher' } },
  measures: { faceStretch: { in: 'actors', value: 'faceStretch', limit: 'LIMIT', min: 0 }, faceLag: { in: 'actors', value: 'faceLag', limit: 'LAG' },
    faceRoll: { in: 'actors', value: 'faceRoll', limit: 'ROLL' } },
  load: (A, film) => { const R = readRows(A, film, gate.usage); return R.error ? R : { rows: R.rows, ctx: { H: +(A['rows-size'] || '1080x1920').split('x')[1] } }; },
  judge,
  controlCtx: { H: 1280 },
  report: v => [...v.faults.map(f => `FAIL ${f.who} f${f.from}-${f.to} ${f.kind}: ${f.why}`),
    ...(v.unmeasured ? [`${v.unmeasured} readable faces have no faceStretch / faceLag / faceRoll: the rows were made before this gate; make them again (shot.mjs --dbg)`] : [])],
  summary: v => `facegate ${v.state} (${v.checked} readable faces measured)`,
  controls: [
    { name: `a calm readable face for ${HOLD} frames`, rows: run({}), must: 'PASS' },
    { name: `a face stretched 1.5x for ${HOLD} frames`, rows: run({ faceStretch: 1.5 }), must: 'FAIL' },
    { name: `a face 10 deg off its head's tilt for ${HOLD} frames`, rows: run({ faceRoll: 10 }), must: 'FAIL' },
    { name: 'a stretched blip shorter than HOLD', rows: run({ faceStretch: 1.5 }, HOLD - 1), must: 'PASS' },
    { name: 'a hooded face behind its turn (facePlate)', rows: run({ faceLag: 0.5, facePlate: 'hood' }), must: 'PASS' },
    { name: 'only a far, small head', rows: run({ head: [0, 0, 10, 10] }), must: 'NOTHING' },
    { name: 'rows made before this gate (no face measures)', rows: run({ faceStretch: undefined, faceLag: undefined, faceRoll: undefined }), must: 'UNMEASURED' },
  ],
});
export default gate;

// rows, H (the rows' frame height) -> the Verdict (lib/gate.mjs): { state, ok, faults, checked, unmeasured, ... }
export const facegate = (rows, H = 1920) => runGate(gate, rows, { ctx: { H } });

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));
