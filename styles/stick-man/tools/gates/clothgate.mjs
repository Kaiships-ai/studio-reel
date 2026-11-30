#!/usr/bin/env node
// Cloth where the kit's cloth is not clean (advisory, ◇4). Reads a film's reel data (reel.js, reel2.js: each act's cast, anim keys and
// beats) and reports every figure that wears a hanging garment (a coat, a skirt, a dress, an apron: kit/cast/clothsafe.js HANGS) while
// it plays a motion the kit marks as not safe for cloth (clothsafe.js UNSAFE: runs, jumps, the window leap, and the clips measured with
// faults). A figure with no hanging garment is never looked at, so a film without wardrobe items passes untouched.
// Three ways a figure plays one: a clip key that names it; a beat (walk_to with style 'run', leap, jump_joy); keys with no clip name (a
// film that baked its clips) that travel faster than a walk, or leave the ground (where a key says what holds the figure up), on its feet.
// A figure in any garment of kit/cast/wardrobe.js is also looked up in kit/compat.json (the `table` list): a named clip that is blocked or
// untested for that person there is a finding. A hoodie, a belt, a holster and the old hats are not in that table and are never looked up.
// It does not see the framing: a runner too far off to read is reported too (the director's call), so it is advisory in GATES.json.
//   node styles/stick-man/tools/gates/clothgate.mjs films/<slug>          -> review/clothgate.md, exit 1 on a finding
// On the gate contract (lib/gate.mjs): load reads the reel into one row per cast figure (its hanging garments, the clips and beats it
// plays, its pairs in kit/compat.json and, for a dressed figure, `moves`: each step between two keys with no clip name, its speed v
// in m/s and its height off its support up in m); the judge finds the runs and flights from RUN_MPS and FLIGHT_M. FAIL a finding;
// UNMEASURED a dressed figure's step with no speed or height; NOTHING no dressed figure and no pair to look up.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { UNSAFE, UNSAFE_BEATS, hangs, clipId } from '#kit/cast/clothsafe.js';
import * as COMPAT from '#kit/cast/compat.js';
import { defineGate, cli } from './lib/gate.mjs';

// RUN_MPS: people change from a walk to a run near 2 m/s (the Froude number 0.5); times the figure's scale. An elder's run in the library
// is slower than that (1.2 m/s): baked with no clip name it is not seen. FLIGHT_M: both feet well off the floor. RUN_F: held this long
export const RUN_MPS = 2.0, FLIGHT_M = 0.10, RUN_F = 6, SEATED = -0.35;

// keys with no clip name -> the steps between them: [{ f0, f1, v (m/s), up (m off its support, 0 with none named), seated }]
export function steps(keys) {
  const ks = []; let pos = null, bob = 0, support = null; for (const k of keys.filter(k => !k.clip).sort((a, b) => a.f - b.f)) { const o = { ...(typeof k.pose === 'object' ? k.pose : {}), ...k }; pos = o.pos || pos; bob = o.bob ?? bob; support = o.support ?? support; if (pos) ks.push({ f: k.f, pos, bob, support, cut: k.ease === 'snap' }); }
  const out = [];
  for (let i = 1; i < ks.length; i++) { const a = ks[i - 1], b = ks[i], df = b.f - a.f; if (df <= 0) continue;
    out.push({ f0: a.f, f1: b.f, v: b.cut ? 0 : Math.hypot(b.pos[0] - a.pos[0], b.pos[1] - a.pos[1]) * 30 / df, up: b.support == null ? 0 : (b.pos[2] || 0) - b.support, seated: b.bob < SEATED }); }
  return out;
}
const num = x => typeof x === 'number' && Number.isFinite(x);
// steps, the figure's scale, the limits -> { runs: [{ f0, f1, what }], unmeasured }: a run of steps faster than RUN_MPS x scale or
// higher than FLIGHT_M, held RUN_F frames or more; a step with no speed or height measured ends a run and is counted
function runsOf(S, scale, L) {
  const out = []; let run = null, unmeasured = 0; const close = () => { if (run && run.f1 - run.f0 >= RUN_F) out.push(run); run = null; };
  for (const s of S) {
    if (!num(s.v) || s.v < 0 || !num(s.up)) { unmeasured++; close(); continue; }
    const what = s.seated ? null : s.v > L.RUN_MPS * scale ? 'run' : s.up > L.FLIGHT_M ? 'flight' : null;
    if (!what) { close(); continue; } if (!run) run = { f0: s.f0, f1: s.f1, v: 0, up: 0 }; run.f1 = s.f1; run.v = Math.max(run.v, s.v); run.up = Math.max(run.up, s.up); }
  close();
  return { runs: out.map(r => ({ f0: r.f0, f1: r.f1, what: r.v > L.RUN_MPS * scale ? `keys with no clip name that travel ${r.v.toFixed(1)} m/s` : `keys with no clip name ${(100 * r.up).toFixed(0)} cm off the ground` })), unmeasured };
}
// frames of keys that carry no clip name where the figure runs or flies: [{ f0, f1, what }]
export const bakedRuns = (keys, scale = 1) => runsOf(steps(keys), scale, { RUN_MPS, FLIGHT_M }).runs;

// acts, specs, a pair table -> one row per cast figure (what load hands the judge)
export function clothRows(acts, specs = {}, T = COMPAT) {
  const rows = [];
  for (const act of acts) for (const [who, c] of Object.entries(act.cast || {})) {
    const spec = specs[c.spec] || {}, outfit = c.costume ?? spec.costume ?? [], wears = hangs(outfit), keys = act.anim?.[who] || [], where = act.name || act.set || 'act', worn = COMPAT.measured(outfit), seen = new Set(), pairs = [];
    if (worn.length) for (const k of keys) if (k.clip) { const id = clipId(k.clip); if (seen.has(id) || (wears.length && UNSAFE[id])) continue; seen.add(id);
      const r = T.lookup(COMPAT.pair('clip', COMPAT.personKey({ body: spec.motionBody, girth: spec.girth, scale: spec.scale, headScale: spec.headScale, legScale: spec.legScale, outfit }), id));
      pairs.push({ clip: id, f: k.f, verdict: r.verdict, number: r.number, unit: r.unit, why: r.why }); }
    const row = { f: rows.length, act: where, who, wears, worn, pairs, scale: spec.scale ?? 1, clips: [], beats: [], moves: [] };
    if (wears.length) {
      for (const k of keys) if (k.clip) { const id = clipId(k.clip), u = UNSAFE[id]; if (u) row.clips.push({ clip: id, f: k.f, why: u.why }); }
      row.moves = steps(keys);
      for (const b of act.beats || []) if (b.who === who) { const u = UNSAFE_BEATS.find(x => x.do === b.do && (!x.style || x.style === b.style)); if (u) row.beats.push({ clip: `beat ${b.do}${b.style ? ` (${b.style})` : ''}`, f: b.f ?? b.at ?? '?', why: u.why }); }
    }
    rows.push(row);
  }
  return rows;
}

// rows -> { faults: [{ act, who, wears, clip, f, why }] (the findings, then the pair table's), checked, unmeasured, info: { dressed, findings, table } }
function judge(rows, L) {
  const findings = [], table = []; let dressed = 0, checked = 0, unmeasured = 0;
  for (const r of rows) {
    const wears = r.wears || [];
    for (const p of r.pairs || []) { checked++; if (!COMPAT.USABLE.includes(p.verdict)) table.push({ act: r.act, who: r.who, wears: (r.worn || []).join(' + '), clip: p.clip, f: p.f, why: `${p.verdict} in kit/compat.json${p.number != null ? `: ${p.number} ${p.unit}` : ''}${p.why ? ` (${p.why})` : ''}` }); }
    if (!wears.length) continue;
    dressed++; checked++;
    const add = (clip, f, why) => findings.push({ act: r.act, who: r.who, wears: wears.join(' + '), clip, f, why });
    for (const c of r.clips || []) add(c.clip, c.f, c.why);
    if (!Array.isArray(r.moves)) unmeasured++;
    else { const R = runsOf(r.moves, num(r.scale) ? r.scale : 1, L); unmeasured += R.unmeasured; for (const x of R.runs) add(x.what, `${x.f0}-${x.f1}`, UNSAFE.Move_Run_Fwd_Loop.why); }
    for (const b of r.beats || []) add(b.clip, b.f, b.why);
  }
  return { faults: [...findings, ...table], checked, unmeasured, info: { dressed, findings, table } };
}

// acts: the reel's acts; specs: cast specs by name (engine/play.js SPECS); T: a pair table -> { dressed, findings, table: [{ act, who, wears, clip, f, why }] }
export function clothGate(acts, specs = {}, T = COMPAT) {
  const { dressed, findings, table } = judge(clothRows(acts, specs, T), { RUN_MPS, FLIGHT_M }).info;
  return { dressed, findings, table };
}
export const message = (film, x) => `${film}: ${x.who} (${x.wears}) plays ${x.clip} at f${x.f} in ${x.act}: ${x.why}`;

async function filmActs(dir) {
  const { loadReel } = await import('#tools/render/reel_load.mjs');   // (registers a loader hook: only when a reel is read)
  const acts = []; for (const r of ['reel.js', 'reel2.js']) if (fs.existsSync(path.join(dir, r))) { const R = await loadReel(dir, r); acts.push(...(R.acts ? [R, ...R.acts] : [R])); }
  if (!acts.some(a => a.cast)) return { acts: [], specs: {} };
  // each cast entry's spec as the engine finds it (kit/cast/castspecs.js castSpec)
  let specs = {}; try { const { SPECS } = await import('#engine/play.js'), { castSpec } = await import('#kit/cast/castspecs.js'); specs = Object.fromEntries(acts.flatMap(a => Object.values(a.cast || {})).map(c => [c.spec, castSpec(SPECS, c.spec)])); } catch { /* (a cast entry's own costume is still read) */ }
  return { acts: acts.filter(a => a.cast), specs };
}
export async function filmCloth(dir) { const { acts, specs } = await filmActs(dir); return clothGate(acts, specs); }

const USAGE = 'usage: clothgate.mjs films/<slug>  (a film folder with reel.js)';
const lines = v => v.faults.map(x => message(v.info?.film ?? '', x));
const walk = (v, up = 0) => Array.from({ length: 3 }, (_, i) => ({ f0: 4 * i, f1: 4 * i + 4, v, up, seated: false }));
const fig = (o = {}) => [{ f: 0, act: 'street', who: 'amy', wears: ['skirt:plum'], worn: ['skirt:plum'], pairs: [], scale: 1, clips: [], beats: [], moves: walk(1.2), ...o }];
export const gate = defineGate({
  id: 'clothgate',
  usage: USAGE,
  limits: { RUN_MPS: { value: RUN_MPS, resolution: 0.001, worse: 'higher' }, FLIGHT_M: { value: FLIGHT_M, resolution: 0.001, worse: 'higher' } },
  measures: {
    speed: { in: 'moves', value: 'v', limit: 'RUN_MPS', required: true, min: 0, code: ['tools/gates/clothgate.mjs'] },
    lift: { in: 'moves', value: 'up', limit: 'FLIGHT_M', code: ['tools/gates/clothgate.mjs'] },
  },
  load: async (A, dir) => {
    if (!dir || !fs.existsSync(path.join(dir, 'reel.js'))) return { error: USAGE };
    const { acts, specs } = await filmActs(dir), rows = clothRows(acts, specs);
    return { rows: rows.length ? rows : [{ f: 0, act: null, who: null, wears: [], pairs: [], moves: [] }], ctx: { film: path.basename(dir) } };
  },
  judge: (rows, L, ctx) => { const J = judge(rows, L); return { ...J, info: { ...J.info, film: ctx.film } }; },
  report: lines,
  after: (v, dir) => {
    if (!dir) return;
    const name = path.basename(dir), L = lines(v);
    fs.mkdirSync(path.join(dir, 'review'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'review/clothgate.md'), [`# Cloth gate · ${name}`, '', `**${v.state}**: ${v.info?.dressed ?? 0} figure(s) in a coat, a skirt, a dress or an apron; ${L.length} finding(s): in a motion the kit's cloth is not clean in or the pair table does not pass${v.unmeasured ? `; ${v.unmeasured} unmeasured` : ''}`, '', ...L.map(l => `- ${l}`), '', 'Dress the figure for that shot without the hanging garment, or pick another clip (kit/cast/clothsafe.js).'].join('\n') + '\n');
  },
  summary: v => `clothgate ${v.state} (${v.info?.dressed ?? 0} dressed, ${v.faults.length} finding(s))`,
  controls: [
    { name: 'a figure in a skirt walking at 1.2 m/s on the floor', rows: fig(), must: 'PASS' },
    { name: 'a figure in a skirt running at 3 m/s for 12 frames', rows: fig({ moves: walk(3) }), must: 'FAIL' },
    { name: 'a figure in a skirt 30 cm off the ground for 12 frames', rows: fig({ moves: walk(1.2, 0.3) }), must: 'FAIL' },
    { name: 'a figure in a skirt seated in a car at 9 m/s', rows: fig({ moves: walk(9).map(s => ({ ...s, seated: true })) }), must: 'PASS' },
    { name: 'a run held 4 frames (under RUN_F)', rows: fig({ moves: walk(3).slice(0, 1) }), must: 'PASS' },
    { name: 'a figure in a skirt playing an unsafe clip', rows: fig({ clips: [{ clip: 'Act_Jump_Once', f: 10, why: 'jump' }] }), must: 'FAIL' },
    { name: 'a pair the table blocks', rows: fig({ wears: [], pairs: [{ clip: 'Idle_Sit_Loop', f: 10, verdict: 'blocked' }] }), must: 'FAIL' },
    { name: 'no figure in a garment', rows: fig({ wears: [], worn: [], moves: [] }), must: 'NOTHING' },
    { name: 'a dressed figure with a step that has no speed', rows: fig({ moves: walk(null) }), must: 'UNMEASURED' },
  ],
});
export default gate;

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));
