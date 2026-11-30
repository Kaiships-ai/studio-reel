// Creepy-eyes gate (wide eyes look creepy): every open-eyed face
// design of the face style s2 (and the kit's ring-eyed faces) is measured as it is drawn (engine/eyegeom.js) and held to
// LIMITS: a calm face's pupil fills >= 55 % of the eye's width and the upper lid leaves <= 10 % of the eye's height of white
// above it; a fear or shock face (white >= 0.6) keeps a pupil >= 42 % wide and <= 30 % white above it. A small pupil
// floating in white is the stare.
//   node styles/stick-man/tools/gates/eyegate.mjs [--json 1]     -> a table, exit 1 when a design fails
// On the gate contract (lib/gate.mjs): load measures the designs (one row per design, its open eye in `eye`), the judge
// holds each to its limits; PASS, FAIL, UNMEASURED (an eye with a measure that is not a number), NOTHING (no open eye).
import { pathToFileURL } from 'node:url';
import { eyeGeom, squeezes, LIMITS, EYE } from '#engine/eyegeom.js';
import { EXPR } from '#engine/faces.js';
import { defineGate, runGate, cli } from './lib/gate.mjs';

const ST = 0.022;   // faces.js eye(): the ring's ink width
// the kit's ring eyes (faces.js eye(), white > 0): a pupil in a white disc; its share of the disc's width is what reads
export function ringPupil(D) {
  const white = D.white || 0, inner = Math.max(0.001, (Math.min(D.rx, D.ry) - ST) * white), p0 = D.pupil ?? 0.02;
  const pr = p0 + (Math.min(D.rx, D.ry) - ST - p0) * (1 - white);
  return pr / inner;
}

// the designs -> rows: { f, name, kind, eye: [{ pupilW, whiteAbove, shock, ring }] } (eye: [] for a design that squeezes)
async function measure() {
  const S2 = await import('#engine/facestyles/s2.js'), rows = [];
  for (const [name, D] of Object.entries(S2.DESIGNS)) if (D.rx && D.ry) {
    if (squeezes(D)) { rows.push({ f: rows.length, name, kind: 's2', squeeze: true, geom: { pupilW: null, whiteAbove: null, whiteBelow: null, lid: null, wP: D.white || 0 }, eye: [] }); continue; }
    const g = eyeGeom(D);
    rows.push({ f: rows.length, name, kind: 's2', geom: g, eye: [{ pupilW: g.pupilW, whiteAbove: g.whiteAbove, shock: g.wP >= EYE.shockWhite, ring: false }] });
  }
  for (const [name, D] of Object.entries(EXPR)) if (!name.endsWith('_o') && !name.endsWith('_O') && (D.white || 0) > 0.01 && D.eye === 'oval')
    rows.push({ f: rows.length, name, kind: 'kit ring', geom: {}, eye: [{ pupilW: ringPupil(D), whiteAbove: null, shock: true, ring: true }] });
  return rows;
}

const share = x => typeof x === 'number' && Number.isFinite(x) && x >= 0;   // a share of the eye: a number, 0 or more
const pc = x => (x * 100).toFixed(0);
// rows -> { faults: [{ name, kind, bad }], checked, unmeasured, info: { designs } }
function judge(rows, L) {
  const faults = [], designs = []; let checked = 0, unmeasured = 0;
  for (const r of rows) {
    if (!Array.isArray(r.eye)) { unmeasured++; continue; }
    for (const e of r.eye) {
      if (!share(e.pupilW) || (!e.ring && !share(e.whiteAbove))) { unmeasured++; designs.push({ ...r.geom, name: r.name, kind: r.kind, pupilW: e.pupilW, whiteAbove: e.whiteAbove, ok: false, bad: ['not measured'], unmeasured: true }); continue; }
      checked++;
      const bad = [];
      if (e.ring) { if (e.pupilW < L.SHOCK_PUPIL_W) bad.push(`pupil ${pc(e.pupilW)}% of the ring (< ${L.SHOCK_PUPIL_W * 100}%)`); }
      else {
        const P = e.shock ? L.SHOCK_PUPIL_W : L.PUPIL_W, W = e.shock ? L.SHOCK_WHITE_ABOVE : L.WHITE_ABOVE;
        if (e.pupilW < P) bad.push(`pupil ${pc(e.pupilW)}% of the eye's width (< ${P * 100}%)`);
        if (e.whiteAbove > W) bad.push(`white above the pupil ${pc(e.whiteAbove)}% of the eye (> ${W * 100}%)`);
      }
      if (bad.length) faults.push({ name: r.name, kind: r.kind, bad });
      designs.push({ ...r.geom, name: r.name, kind: r.kind, pupilW: e.pupilW, whiteAbove: e.ring ? null : e.whiteAbove, ok: !bad.length, bad });
    }
    if (!r.eye.length) designs.push({ ...r.geom, name: r.name, kind: r.kind, ok: true, bad: [], squeeze: true });
  }
  return { faults, checked, unmeasured, info: { designs } };
}

const line = r => r.squeeze ? `--   ${r.kind.padEnd(8)} ${r.name.padEnd(14)} squeezes (no open eye to judge)`
  : `${r.ok ? 'ok  ' : 'FAIL'} ${r.kind.padEnd(8)} ${r.name.padEnd(14)} pupil ${r.unmeasured ? ' ? ' : pc(r.pupilW).padStart(3)}%${r.whiteAbove == null ? '' : `  white above ${share(r.whiteAbove) ? pc(r.whiteAbove).padStart(2) : '?'}%`}${r.bad.length ? '  ' + r.bad.join('; ') : ''}`;
const s2 = (name, pupilW, whiteAbove, shock = false) => ({ f: 0, name, kind: 's2', geom: {}, eye: [{ pupilW, whiteAbove, shock, ring: false }] });
const ring = (name, pupilW) => ({ f: 1, name, kind: 'kit ring', geom: {}, eye: [{ pupilW, whiteAbove: null, shock: true, ring: true }] });
export const gate = defineGate({
  id: 'eyegate',
  usage: 'usage: eyegate.mjs [--json 1]   (measures the kit\'s face designs; no film)',
  limits: {
    PUPIL_W: { value: LIMITS.calm.pupilW, resolution: 0.001, worse: 'lower' }, WHITE_ABOVE: { value: LIMITS.calm.whiteAbove, resolution: 0.001, worse: 'higher' },
    SHOCK_PUPIL_W: { value: LIMITS.shock.pupilW, resolution: 0.001, worse: 'lower' }, SHOCK_WHITE_ABOVE: { value: LIMITS.shock.whiteAbove, resolution: 0.001, worse: 'higher' },
  },
  measures: {
    pupilW: { in: 'eye', value: 'pupilW', limit: 'PUPIL_W', required: true, min: 0, code: ['engine/eyegeom.js', 'engine/facestyles/s2.js', 'engine/faces.js', 'tools/gates/eyegate.mjs'] },
    whiteAbove: { in: 'eye', value: 'whiteAbove', limit: 'WHITE_ABOVE', min: 0, code: ['engine/eyegeom.js', 'engine/facestyles/s2.js', 'tools/gates/eyegate.mjs'] },
  },
  load: async () => ({ rows: await measure() }),
  judge,
  report: v => (v.info?.designs || []).map(line),
  summary: v => `eyegate ${v.state}`,
  controls: [
    { name: 'a calm eye: pupil 62 %, 6 % white above', rows: [s2('calm', 0.62, 0.06)], must: 'PASS' },
    { name: 'a shock eye 48 % / 28 % and a kit ring 60 %', rows: [s2('shock', 0.48, 0.28, true), ring('scream', 0.6)], must: 'PASS' },
    { name: "v9's calm eye: a 40 % pupil", rows: [s2('y_lens', 0.40, 0.06)], must: 'FAIL' },
    { name: 'a calm eye with 20 % white above', rows: [s2('y_worried', 0.62, 0.20)], must: 'FAIL' },
    { name: 'a kit ring with a 30 % pupil', rows: [ring('pin', 0.30)], must: 'FAIL' },
    { name: 'only designs that squeeze', rows: [{ f: 0, name: 'laugh', kind: 's2', squeeze: true, geom: {}, eye: [] }], must: 'NOTHING' },
    { name: 'an eye with no pupil measure', rows: [s2('calm', undefined, 0.06)], must: 'UNMEASURED' },
  ],
});
export default gate;

// the kit's designs -> { ok, rows: [{ name, kind, pupilW, whiteAbove, whiteBelow, lid, wP, ok, bad, squeeze? }], verdict }
// (fits_kinds.mjs and test/unit/stick-eyes.test.mjs read ok and rows)
export async function eyegate() {
  const v = runGate(gate, await measure());
  return { ok: v.ok, rows: v.info?.designs || [], verdict: v };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));
