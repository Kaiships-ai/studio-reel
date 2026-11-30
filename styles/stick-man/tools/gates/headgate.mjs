#!/usr/bin/env node
// The lead's face, not the back of the head (advisory, ◇5). Reads the dbg rows (shot.mjs --dbg, review/shot-rows.jsonl):
// a run of frames where the lead is on screen and big enough to read (head box at least MIN_H of the frame height) but
// turned away from the lens (faceVis under VIS) for HOLD frames or more is a finding. A dropout of GAP frames or fewer (a
// flicker of face, a frame off screen) does not end a run; a frame where another face is readable (an over-the-shoulder
// shot) does not count, the viewer has a face; a walk away stops counting once the head is under MIN_H. A figure that walks or turns keeps
// its face to the lens with kit/camera/flight.js faceCam. Source: H2 V2's note "faces, not the back of the hood" and the
// runs it measures on Ep1 v15 (LIMIT below).
//   node styles/stick-man/tools/gates/headgate.mjs films/<slug>          (review/shot-rows.jsonl -> review/headgate.md)
//   node styles/stick-man/tools/gates/headgate.mjs --rows <rows.jsonl> [--json 1]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { defineGate, runGate, cli } from './lib/gate.mjs';

export const VIS = 0.25, MIN_H = 0.05, HOLD = 60, GAP = 8;
export const LIMIT = { id: 'H1', what: `the lead on screen and readable with its back to the lens (faceVis under ${VIS}) for ${HOLD / 30} s or more`,
  source: 'Ep1 v15 (these rows): 4 runs, 14 s (884-1002, 1025-1125, 1268-1346, 1514-1637), the first the shot H2 V2 re-cut to show his face; H2 V2 notes: "faces, not the back of the hood", "the previs flight looked down on the cap for 3.6 s"' };

const readable = (a, H) => Boolean(a.inFrame && a.head && (a.head[3] - a.head[1]) >= MIN_H * H);
const vis = x => Number.isFinite(x) && x >= 0;   // a share of the face seen: a number, 0 or more; anything else measured nothing
// the frame's lead: null when no row names a lead, { unmeasured: true } when its faceVis is missing or not a share, else { seen, back }
export function frameState(r, V = VIS) {
  const A = Object.values(r.actors || {}), a = A.find(x => x.lead); if (!a) return null;
  if (!vis(a.faceVis)) return { unmeasured: true };
  const H = r.px?.[1] || 1280, seen = readable(a, H), otherFace = A.some(x => x !== a && readable(x, H) && (vis(x.faceVis) ? x.faceVis : 0) >= 0.5);
  return { seen, back: seen && a.faceVis < V && !otherFace };
}

// rows -> { ok, runs, measured, unmeasured, leads, faceShare } (the gate's judge reads it; see gate below)
export function headgate(rows, V = VIS) {
  const runs = []; let cur = null, measured = 0, unmeasured = 0, leads = 0, seen = 0, face = 0;
  const close = () => { if (cur && cur.to - cur.from + 1 >= HOLD) runs.push({ id: 'H1', ...cur, what: `the back of the lead's head for ${((cur.to - cur.from + 1) / 30).toFixed(1)} s` }); cur = null; };
  for (const r of [...rows].sort((x, y) => x.f - y.f)) {
    const s0 = frameState(r, V); if (s0) leads++;
    const s = s0?.unmeasured ? (unmeasured++, null) : s0;
    if (s) { measured++; if (s.seen) { seen++; if (!s.back) face++; } }
    if (s?.back) { if (cur && r.f - cur.to - 1 <= GAP) cur.to = r.f; else { close(); cur = { from: r.f, to: r.f }; } }
    else if (cur && r.f - cur.to > GAP) close();
  }
  close();
  return { ok: !runs.length, runs, measured, unmeasured, leads, faceShare: seen ? +(face / seen).toFixed(3) : null };
}

export function report(R, fps = 30) {
  const t = f => (f / fps).toFixed(2);
  const L = ['# Head gate', '', R.measured ? `**${R.ok ? 'PASS' : 'FAIL'}**: ${R.runs.length} run(s); the lead faces the lens on ${Math.round(100 * (R.faceShare ?? 0))} % of the frames it is readable (${R.measured} frames with a lead)` : '**PARTIAL**: no row names a lead',
    '', '| Check | Frames | Time | What |', '| --- | --- | --- | --- |'];
  for (const r of R.runs) L.push(`| ${r.id} | ${r.from}-${r.to} | ${t(r.from)}-${t(r.to + 1)} s | ${r.what} |`);
  L.push('', `- ${LIMIT.id} ${LIMIT.what}. Source: ${LIMIT.source}`);
  return L.join('\n') + '\n';
}

// On the gate contract (lib/gate.mjs): FAIL a run of HOLD frames or more; UNMEASURED no row names a lead, or the lead's
// faceVis is missing or not a number (rows made before the gate: exit 2, it was PARTIAL exit 1 before the contract);
// PASS otherwise. The CLI writes review/headgate.md for a film.
const lead = (f, faceVis, o = {}) => ({ f, px: [720, 1280], actors: { a: { lead: true, inFrame: true, head: [0, 0, 200, 200], faceVis, ...o } } });
const frames = (n, faceVis, o) => Array.from({ length: n }, (_, f) => lead(f, faceVis, o));
export const gate = defineGate({
  id: 'headgate',
  usage: 'usage: headgate.mjs films/<slug> | --rows <rows.jsonl> [--json 1]  (no rows found)',
  limits: { VIS: { value: VIS, resolution: 0.001, worse: 'lower' } },          // cast.js writes faceVis to 0.001
  measures: { faceVis: { in: 'actors', value: 'faceVis', limit: 'VIS', min: 0 } },
  judge: (rows, { VIS: V }) => {
    const R = headgate(rows, V);
    return { faults: R.runs, checked: R.measured, unmeasured: R.unmeasured + (R.leads ? 0 : 1), info: { faceShare: R.faceShare, measured: R.measured } };
  },
  report: v => [report({ ok: !v.faults.length, runs: v.faults, measured: v.info?.measured || 0, faceShare: v.info?.faceShare }).trim()],
  after: (v, film) => { if (film) fs.writeFileSync(path.join(film, 'review', 'headgate.md'), report({ ok: !v.faults.length, runs: v.faults, measured: v.info?.measured || 0, faceShare: v.info?.faceShare })); },
  summary: v => `headgate ${v.state === 'UNMEASURED' ? 'UNMEASURED' : v.state} (${v.info?.measured || 0} frames)`,
  controls: [
    { name: `the lead faces the lens for ${HOLD} frames`, rows: frames(HOLD, 1), must: 'PASS' },
    { name: `the back of the lead's head for ${HOLD} frames`, rows: frames(HOLD, 0.1), must: 'FAIL' },
    { name: `the back of the lead's head for ${HOLD - 1} frames`, rows: frames(HOLD - 1, 0.1), must: 'PASS' },
    { name: 'no row names a lead', rows: frames(HOLD, 0.1).map(r => ({ ...r, actors: { x: { ...r.actors.a, lead: false } } })), must: 'UNMEASURED' },
    { name: 'rows made before faceVis', rows: frames(HOLD, null), must: 'UNMEASURED' },
  ],
});
export default gate;

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));
