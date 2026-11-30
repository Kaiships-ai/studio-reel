// Shot-stage checks (◇4): timing that follows the beat instead of one default, and an acting brief for every acting shot.
//   node styles/stick-man/tools/gates/timing.mjs films/<slug> [--reel reel.js]     -> review/timing.md, exit 1 on a FAIL
// Reads reel.js (motion v2 `anim`, after polish) and, when they exist, storyboard.json `shots` and review/acting.json
// (acting briefs).
// T1: share of moves with the same length per actor (polish's default T = 7 everywhere reads as a metronome); a WARN
// A5: shots of kind action / reaction need `acting: { think, do, change }` (non-empty text) before blocking (STAGE 3
//     [3.3a]), on the shot or in review/acting.json
// On the gate contract (lib/gate.mjs): load reads the film into one row: `shots` (each action / reaction shot with the
// number of brief parts written, `parts`, of PARTS), `actors` (move lengths per actor, for T1) and the notes the reading
// left (no reel.js, an unreadable acting.json). FAIL a shot with fewer than PARTS parts or an unreadable acting.json;
// UNMEASURED a shot whose parts is not a count; NOTHING no action or reaction shot to check.
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineGate, cli } from './lib/gate.mjs';

export const PARTS = 3, T1_MOVES = 6, T1_SHARE = 0.5;
const BRIEF = ['think', 'do', 'change'];

// the film -> { rows: [{ f: 0, film, shots, actors, notes }] }
async function load(A, DIR) {
  if (!DIR) return { error: 'usage: timing.mjs films/<slug> [--reel reel.js]' };
  const F = p => path.join(DIR, p), notes = [], actors = [], shots = [];
  if (fs.existsSync(F(A.reel || 'reel.js'))) {
    const { loadReel } = await import('#tools/render/reel_load.mjs');   // (registers a loader hook: only when a reel is read)
    const reel = await loadReel(DIR, A.reel || 'reel.js');
    const mod = await import(new URL(`file://${F(A.reel || 'reel.js')}?c=${Date.now()}`).href).catch(() => ({}));
    const CUTS = mod.CUTS || reel.CUTS || [];
    for (const [who, keys] of Object.entries(reel.anim || {})) {
      const moves = [];
      keys.forEach((k, i) => { const nx = keys[i + 1]; if (!nx || CUTS.includes(nx.f)) return;
        const len = nx.f - (k.f + (k.hold || 0)); if (len > 0) moves.push({ f: k.f, len }); });
      if (!moves.length) continue;
      const hist = {}; for (const m of moves) hist[m.len] = (hist[m.len] || 0) + 1;
      const [top, cnt] = Object.entries(hist).sort((a, b) => b[1] - a[1])[0];
      actors.push({ who, n: moves.length, top: Number(top), share: cnt / moves.length, hist });
    }
  } else notes.push({ lvl: 'WARN', id: 'T0', where: 'reel.js', msg: 'no reel.js yet: timing is checked once blocking exists' });
  const SB = fs.existsSync(F('storyboard.json')) ? JSON.parse(fs.readFileSync(F('storyboard.json'), 'utf8')) : {};
  // [3.3a] writes the briefs to review/acting.json (shot id -> { think, do, change }) so storyboard.json, which earlier
  // gates hash, stays as locked; a brief on the shot itself still counts.
  let BRIEFS = {};
  if (fs.existsSync(F('review/acting.json'))) {
    try { BRIEFS = JSON.parse(fs.readFileSync(F('review/acting.json'), 'utf8')); } catch { BRIEFS = null; }
    if (!BRIEFS || typeof BRIEFS !== 'object' || Array.isArray(BRIEFS)) { notes.push({ lvl: 'FAIL', id: 'A5', where: 'review/acting.json', msg: 'unreadable: it must be a JSON object, shot id -> { think, do, change }' }); BRIEFS = {}; }
  }
  for (const s of SB.shots || []) if (['action', 'reaction'].includes(s.kind)) {
    const a = { ...BRIEFS[s.id], ...s.acting };   // a field on the shot wins over the same field in review/acting.json
    const miss = BRIEF.filter(k => typeof a[k] !== 'string' || !a[k].trim());
    shots.push({ id: s.id, kind: s.kind, parts: BRIEF.length - miss.length, miss });
  }
  return { rows: [{ f: 0, film: path.basename(DIR), shots, actors, notes }] };
}

const count = x => Number.isInteger(x) && x >= 0;
// rows -> { faults, checked, unmeasured, info: { out, actors, film } } (out: every FAIL and WARN in the order they read)
function judge(rows, L) {
  const out = [], actors = []; let checked = 0, unmeasured = 0, film = null;
  for (const r of rows) {
    film ??= r.film;
    for (const n of r.notes || []) out.push(n);
    for (const a of r.actors || []) {
      actors.push(a);
      if (a.n >= T1_MOVES && a.share > T1_SHARE) out.push({ lvl: 'WARN', id: 'T1', where: a.who, msg: `${Math.round(a.share * 100)} % of ${a.n} moves last exactly ${a.top} f: give each move the time its beat needs (t on the next key)` });
    }
    if (!Array.isArray(r.shots)) { unmeasured++; continue; }
    for (const s of r.shots) {
      if (!count(s.parts)) { unmeasured++; continue; }
      checked++;
      if (s.parts < L.PARTS) out.push({ lvl: 'FAIL', id: 'A5', where: s.id, msg: `${s.kind} shot without an acting brief (${(s.miss?.length ? s.miss : BRIEF).join(', ')}): what the character thinks, does, and how it changes` });
    }
  }
  return { faults: out.filter(o => o.lvl === 'FAIL'), checked, unmeasured, info: { out, actors, film } };
}

const nWarn = v => (v.info?.out || []).length - v.faults.length;
const moves = v => (v.info?.actors || []).map(r => `${r.who} ${r.n} moves, ${Math.round(r.share * 100)} % at ${r.top} f`).join('; ');
function md(v) {
  const out = v.info?.out || [], actors = v.info?.actors || [];
  return [`# Timing + acting check · ${v.info?.film ?? ''}`, '', `**${v.state}**: ${v.faults.length} FAIL, ${nWarn(v)} WARN${v.unmeasured ? `, ${v.unmeasured} unmeasured` : ''}`, '',
    '| Level | Check | Where | What |', '| --- | --- | --- | --- |', ...out.map(o => `| ${o.lvl} | ${o.id} | ${o.where} | ${o.msg} |`), '',
    '## Move lengths per actor', '', '| Actor | Moves | Most common | Share | All lengths (frames: count) |', '| --- | --- | --- | --- | --- |',
    ...actors.map(r => `| ${r.who} | ${r.n} | ${r.top} f | ${Math.round(r.share * 100)} % | ${Object.entries(r.hist).map(([k, n]) => `${k}:${n}`).join(' ')} |`)].join('\n') + '\n';
}

const shot = (parts, o = {}) => ({ id: 'SH010', kind: 'action', parts, miss: BRIEF.slice(parts), ...o });
const film = (shots, o = {}) => [{ f: 0, film: 'toy', shots, actors: [], notes: [], ...o }];
export const gate = defineGate({
  id: 'timing',
  usage: 'usage: timing.mjs films/<slug> [--reel reel.js]',
  limits: { PARTS: { value: PARTS, resolution: 1, worse: 'lower' } },
  measures: { parts: { in: 'shots', value: 'parts', limit: 'PARTS', required: true, min: 0, code: ['tools/gates/timing.mjs'] } },
  load,
  judge,
  after: (v, DIR) => { if (DIR) { fs.mkdirSync(path.join(DIR, 'review'), { recursive: true }); fs.writeFileSync(path.join(DIR, 'review/timing.md'), md(v)); } },
  summary: v => `review/timing.md: ${v.state} · ${v.faults.length} FAIL, ${nWarn(v)} WARN · ${moves(v)}`,
  controls: [
    { name: 'an action shot with think, do and change written', rows: film([shot(3)]), must: 'PASS' },
    { name: 'an action shot with no brief', rows: film([shot(0)]), must: 'FAIL' },
    { name: 'an action shot missing change', rows: film([shot(2)]), must: 'FAIL' },
    { name: 'an unreadable review/acting.json', rows: film([shot(3)], { notes: [{ lvl: 'FAIL', id: 'A5', where: 'review/acting.json', msg: 'unreadable' }] }), must: 'FAIL' },
    { name: 'a metronome actor (8 moves at 7 f) is a WARN, not a FAIL', rows: film([shot(3)], { actors: [{ who: 'you', n: 8, top: 7, share: 1, hist: { 7: 8 } }] }), must: 'PASS' },
    { name: 'no action or reaction shot', rows: film([]), must: 'NOTHING' },
    { name: 'a shot whose parts were not counted', rows: film([shot(undefined)]), must: 'UNMEASURED' },
  ],
});
export default gate;

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exit(await cli(gate, process.argv.slice(2)));
