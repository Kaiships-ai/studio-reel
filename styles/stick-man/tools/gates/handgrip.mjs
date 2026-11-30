// Hand grip gate (whatif1 v5, 26/11: a tin with the hands as dots on its label, a baby bundle floating beside the arms, a
// photo in front of the chest with no hand on it, and every gate passed them). Each frame's rows carry held[]: every prop
// a hand holds that frame (a set prop in mode 'hand', a cast.js hand prop fully in the hand), with gapCm, the air
// from the hand's drawn edge (its world radius with its ink outline, scale and gloves included) to the nearest point of the prop's meshes
// (engine/grip.js, anchor 'edge': both sides to their drawn edge, ink outlines included), never the grip socket the engine snaps onto the hand; each hand of a prop held in
// both is measured on its own. Any frame
// on screen over GAP_CM (handgrip.limits.json, frozen before anything was measured) fails.
//   node styles/stick-man/tools/gates/handgrip.mjs films/<slug> [--frames 120-300]      rows from review/shot-rows.jsonl
//   node styles/stick-man/tools/gates/handgrip.mjs --rows <rows.jsonl> [--frames a-b] [--json 1]   -> exit 1 on a fault
//     (rows made before this gate carry gapPx only: exit 2, make them again with shot.mjs --dbg)
// On the gate contract (lib/gate.mjs): the verdict, its exit code and the known-bad cases (test/unit/gate-contract.test.mjs)
// come from the declaration below; a row stamped with an older grip.js measure version is unmeasured.
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { STANDIN_CM } from '#engine/grip.js';
import { defineGate, runGate, cli } from './lib/gate.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export { STANDIN_CM };
const LIMITS = JSON.parse(fs.readFileSync(path.join(HERE, 'handgrip.limits.json'), 'utf8'));
export const { GAP_CM } = LIMITS;

// rows -> { faults: [{ f, actor, prop, side, cm, anchor }], checked, unmeasured, nothing } (lib/gate.mjs derives the
// state; rows out of --frames, no rows and rows with a stale measure version never reach the judge). Per frame:
// - held[]: each held prop on screen, its air (anchor 'edge'); one under STANDIN_CM in every drawn dimension (the rows'
//   track size) is a 'stand-in' fault and measures nothing; a prop with nothing drawn ('empty') is a fault;
// - every gripping hand (actors.<a>.limbs.<side>.grip) of an actor in frame is measured: its grips[] entry (play.js, the
//   nearest shown prop by engine/grip.js nearestGap) over GAP_CM fails, on no prop ('none') fails; with no grips[] entry,
//   a held prop on that hand measures it; a gripping hand nothing measures is an 'unmeasured grip' fault.
// A row with no held array, a gapCm missing or not a number >= 0, or an anchor other than 'edge' is unmeasured (never a pass). nothing: no
// held prop and no gripping hand in range (a pass that says so).
// a gap is a finite number of cm, 0 or more; anything else (missing, NaN, a string, negative) measured nothing
const gap = x => Number.isFinite(x) && x >= 0;
function judge(rows, { GAP_CM }) {
  const faults = []; let checked = 0, unmeasured = 0, any = 0;
  const fault = (r, h, side, cm, anchor) => faults.push({ f: r.f, actor: h.actor, prop: h.prop ?? null, side, cm, anchor });
  for (const r of rows) {
    if (!Array.isArray(r.held)) { unmeasured++; continue; }
    const cover = new Set(), size = id => r.track?.[id]?.size;
    for (const h of r.held) {
      any++;
      if (!h.onScreen) { cover.add(`${h.actor}.${h.side}`); continue; }
      const sz = [`${h.actor}:${h.side}${h.prop}`, `${h.actor}:B${h.prop}`, h.prop].map(size).find(x => x != null);
      if (sz != null && sz * 100 < STANDIN_CM) { checked++; fault(r, h, h.side, +(sz * 100).toFixed(2), 'stand-in'); continue; }
      if (h.anchor === 'empty') { checked++; fault(r, h, h.side, null, 'empty'); continue; }
      if (!gap(h.gapCm) || h.anchor !== 'edge') { unmeasured++; continue; }   // any other anchor is an older measure
      checked++; cover.add(`${h.actor}.${h.side}`);
      if (h.gapCm > GAP_CM) fault(r, h, h.side, h.gapCm, h.anchor);
    }
    const G = new Map((Array.isArray(r.grips) ? r.grips : []).map(g => [`${g.actor}.${g.side}`, g]));
    for (const [actor, A] of Object.entries(r.actors || {})) {
      if (A.inFrame === false) continue;
      for (const side of ['L', 'R']) {
        if (!A.limbs?.[side]?.grip) continue;
        any++; const g = G.get(`${actor}.${side}`);
        if (g) {
          if (!g.onScreen) continue;
          if (g.anchor === 'none') { checked++; fault(r, { actor }, side, null, 'none'); continue; }
          if (!gap(g.gapCm) || g.anchor !== 'edge') { unmeasured++; continue; }
          checked++; if (g.gapCm > GAP_CM) fault(r, { actor, prop: g.prop }, side, g.gapCm, 'edge');
          continue;
        }
        if (cover.has(`${actor}.${side}`)) continue;
        checked++; fault(r, { actor }, side, null, 'unmeasured grip');
      }
    }
  }
  return { faults, checked, unmeasured, nothing: !any };
}

const tin = (gapCm, o = {}) => ({ actor: 'a', prop: 'tin', side: 'R', onScreen: true, gapCm, anchor: 'edge', ...o });
const gripping = { a: { inFrame: true, limbs: { R: { grip: true } } } };
const SAY = { empty: () => 'held, but it has nothing drawn to measure to', 'stand-in': x => `held, but it is a stand-in ${x.cm} cm across (under ${STANDIN_CM} cm): the visible prop is not in this hand`,
  none: () => 'grips, but no shown prop is near it', 'unmeasured grip': () => 'grips, but nothing measures this hand (no grips[] row, no held prop)',
  edge: x => `${x.cm.toFixed(2)} cm of air between the hand and the prop (limit ${GAP_CM} cm)` };

export const gate = defineGate({
  id: 'handgrip',
  usage: 'usage: handgrip.mjs films/<slug> | --rows <rows.jsonl> [--frames a-b] [--json 1]',
  limits: { GAP_CM: { value: GAP_CM, resolution: 0.01, worse: 'higher' } },          // play.js writes gapCm to 0.01 cm
  measures: { held: { value: 'gapCm', limit: 'GAP_CM', required: true, min: 0 }, grips: { value: 'gapCm', limit: 'GAP_CM', min: 0 } },
  judge,
  report: v => [...v.faults.map(x => `FAIL ${x.actor} ${x.prop ?? '-'} ${x.side} f${x.f} ${SAY[x.anchor](x)}`),
    ...(v.unmeasured ? [`${v.unmeasured} unmeasured (no rows in range, rows with no held array, or held props with no gapCm: rows made before this gate; make them again with shot.mjs --dbg)`] : [])],
  summary: v => v.state === 'NOTHING' ? `handgrip NOTHING: ${v.nothing ? 'nothing held (no held prop, no gripping hand)' : 'nothing on screen (every held prop and gripping hand is off screen)'}`
    : `handgrip ${v.state} (${v.checked} held props and gripping hands on screen measured, limit ${GAP_CM} cm)`,
  controls: [
    { name: 'a tin in the gripping hand, 0.4 cm', rows: [{ f: 0, held: [tin(0.4)], actors: gripping, grips: [tin(0.4)] }], must: 'PASS' },
    { name: 'rows that carry held: [] and no gripping hand', rows: [{ f: 0, held: [] }], must: 'NOTHING' },
    { name: 'a held prop with no track entry (no size to judge a stand-in by) is measured', rows: [{ f: 0, held: [tin(0.4)], track: {} }], must: 'PASS' },
    { name: `a prop exactly STANDIN_CM (${STANDIN_CM} cm) across is measured, not a stand-in`, rows: [{ f: 0, held: [tin(0.4)], track: { 'a:Rtin': { size: STANDIN_CM / 100 } } }], must: 'PASS' },
    { name: `the tin moved ${LIMITS.control.move_cm} cm off the hand`, rows: [{ f: 0, held: [tin(LIMITS.control.move_cm)] }], must: 'FAIL' },
    { name: 'a gripping hand on no shown prop', rows: [{ f: 0, held: [], actors: gripping, grips: [tin(null, { prop: null, anchor: 'none' })] }], must: 'FAIL' },
    { name: 'a gripping hand nothing measures', rows: [{ f: 0, held: [], actors: gripping }], must: 'FAIL' },
    { name: 'a 4 mm stand-in held', rows: [{ f: 0, held: [tin(0)], track: { 'a:Rtin': { size: 0.004 } } }], must: 'FAIL' },
    { name: 'rows made before the gate (gapPx only)', rows: [{ f: 0, held: [{ actor: 'a', prop: 'tin', side: 'R', onScreen: true, gapPx: 0 }] }], must: 'UNMEASURED' },
  ],
});
export default gate;

// rows -> the Verdict (lib/gate.mjs): { state, ok, nothing, faults, checked, unmeasured, gaps, limits, versions }
export const handgrip = (rows, opts) => runGate(gate, rows, opts);

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));
