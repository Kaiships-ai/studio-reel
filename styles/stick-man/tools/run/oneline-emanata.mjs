import { pathAt } from '#kit/fx/creature-path.js';
import { project } from '../gates/lib/pictures.mjs';
import { posAt, PACE_F, ANIMALS, HELD_AT } from './oneline-staging.mjs';
import { headSeen, SIGHT } from './oneline-sight.mjs';
import { MARK_CLEAR } from '#engine/acting.js';
export const RULES = {
  dust_paw: { verbs: ['charge'], from: 'F2', what: 'a puff where a charge starts, before it goes (the paw)' },
  dust_launch: { verbs: ['charge', 'run'], from: 'F2', what: 'a puff where a run or charge starts' },
  dust_pass: { verbs: ['charge', 'run'], from: 'F2', what: 'a puff where a run or charge passes a person' },
  dust_skid: { verbs: ['charge', 'run'], from: 'F2', what: 'a puff where a run or charge stops' },
  speed_lines: { verbs: ['charge', 'run'], from: 'F3', what: 'streaks behind a mover over SPEED_LINES.from m/s' },
  scare: { verbs: ['charge', 'run'], from: 'F4 E2', what: '"!" and a gape on a person near the path, as it starts' },
  scare_pass: { verbs: ['charge', 'run'], from: 'F5 E2', what: 'sweat as it passes the person, a scream when close' },
  relief: { verbs: ['charge', 'run'], from: 'E3', what: 'the scared face back to what it was once the run stops' },
  passed_by: { verbs: ['walk'], from: 'b log: the farmer gets confused', what: '"?" and a puzzled face on a person an animal walks past' },
  startle: { verbs: ['flinch', 'climb', 'fall'], from: 'F4 F5', what: '"!" and a gape on the word, sweat after' },
  freeze_crowd: { verbs: ['freeze'], from: 'E5', what: 'the crowd gapes, one face after the other' },
  freeze_other: { verbs: ['freeze'], from: 'F4 F5 E3', what: '"!", a gape and sweat on the other person when the room goes still' },
  freeze_self: { verbs: ['freeze'], from: 'E2', what: 'a person who freezes gapes and sweats' },
  master: { verbs: ['wave'], from: 'E4 F6', what: 'the lead who leads the animal with the hero grins on the swing word, and shows no fear in that act' },
  master_smug: { verbs: ['charge', 'run'], from: 'E4', what: 'the lead smirks once the animal has gone past' },
  gaze: { verbs: ['walk', 'run', 'charge', 'swipe'], from: 'E6, cat D10 D13', what: 'the animal\'s pupils on its target; a knocker looks the lead in the eye, follows the falling object, then looks back at him' },
  crash: { verbs: ['swipe'], from: 'cat D14', what: 'a puff where the knocked object lands' },
};

export const DUST = { kind: 'smoke', count: 7, color: [0.80, 0.62, 0.40], life: 1.1, rise: 0.25, spread: 1.3 };
export const DUST_SIZE = { dust_paw: 0.18, dust_launch: 0.3, dust_pass: 0.28, dust_skid: 0.35, crash: 0.18 };
export const KNOCK_GAZE = { look_f: 47, back_f: 12 };
export const SPEED_LINES = { from: 3, full: 5 };
export const PAW_LEAD_F = 10, SCARE_LEAD_F = 10, PASS_EDGE_F = 4, PASS_NEAR = 1.6, SCARE_NEAR = 2.2, SCREAM_NEAR = 1.4, DUST_GAP_F = 8;
export const FACE_LEAD_F = 4, SWEAT_AFTER_F = 10, CROWD_STAGGER_F = 2, SMUG_AFTER_F = 12, RELIEF_GAP_F = 20, RELIEF_AFTER_F = 14;
export const MARK_HOLD = { exclaim: 18, sweat: 40, question: 30 };
export const MARK_FACE = { exclaim: 4, sweat: 10, question: 5 };
export const FEAR_FACES = new Set(['shock', 'e_shock', 'panic', 'scream', 'e_scream', 'worried', 'nervous', 'fear', 'pain']);
export const FEAR_MARKS = new Set(['exclaim', 'sweat']);
export const HEAD_Z = 1.55, EYE_Z = 1.0, HUMAN_BACK = 0.3;
export const COVER_STEP_F = 2, MARK_SHIFT_F = 12;

const MOVES = new Set(['charge', 'run']);
const scares = (D, r) => !!ANIMALS[D.make?.[r.id]?.species]?.scares;
const CROWD = /^(x\d+[wk]\d+|c\d+)$/;
const r2 = v => +v.toFixed(2);
const people = D => Object.keys(D.anim || {}).filter(id => id === 'you' || /^p\d+$/.test(id));
const crowdOf = D => Object.keys(D.anim || {}).filter(id => CROWD.test(id));
const where = (D, id, f) => (D.anim?.[id] && posAt(D.anim[id], f)) || D.cast?.[id]?.at || null;
const faceAt = (D, id, f) => {
  let e = D.cast?.[id]?.expr ?? 'neutral';
  for (const k of [...(D.anim?.[id] || [])].sort((p, q) => p.f - q.f)) if (k.f <= f && k.expr) e = k.expr;
  for (const b of D.beats || []) if (b.who === id && b.expr && typeof b.f === 'number' && b.f <= f) e = b.expr;
  return e;
};
function pathOf(D, r) {
  if (r.id?.startsWith('creature_')) { const m = D.make?.[r.id]; return m?.keys?.length ? { keys: m.keys, f0: r.span[0], f1: r.span[1], back: (ANIMALS[m.species]?.len ?? 2) / 2 } : null; }
  const k = (D.anim?.[r.id] || []).find(q => q.to && q.f >= r.span[0] - 1 && q.f <= r.span[1]);
  if (!k) return null;
  const n = Math.max(2, Math.round(Math.hypot(k.to[0] - k.pos[0], k.to[1] - k.pos[1]) / (PACE_F[k.clip] || PACE_F.Move_Run_Fwd_Loop)));
  return { keys: [{ f: k.f, p: k.pos }, { f: k.f + n, p: k.to, stop: true }], f0: k.f, f1: k.f + n, back: HUMAN_BACK };
}

const closest = (P, D, id) => {
  let best = null;
  for (let f = P.f0; f <= P.f1; f++) { const a = pathAt(P.keys, f), b = where(D, id, f); if (!a || !b) continue;
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (!best || d < best.d) best = { d, f, at: a }; }
  return best;
};
export function actEmanata(D, rows) {
  const out = { beats: [], make: {}, gaze: {}, drop: new Set(), rows: [], master: null };
  const live = rows.filter(r => !r.skipped && r.span);
  const animalMoves = live.filter(r => r.id?.startsWith('creature_'));
  const master = live.some(r => r.who === 'lead' && r.verb === 'wave') && animalMoves.some(r => MOVES.has(r.verb) && (!r.target || ['hero', 'left', 'right', 'lead'].includes(r.target))) ? 'you' : null;
  out.master = master;
  const row = (rule, r, extra) => out.rows.push({ rule, line: r.line, verb: r.verb, source: r.who, ...extra });
  const inAct = f => Math.max(D.frames[0], Math.min(D.frames[1], f));
  const face = (rule, r, who, f0, expr) => { const f = inAct(f0); out.beats.push({ f, who, expr, exprSpeed: 'fast' }); row(rule, r, { who, f, expr }); };
  const mark = (rule, r, who, f0, kind) => { const f = inAct(f0); out.beats.push({ f, who, mark: [kind, MARK_HOLD[kind]], markFace: MARK_FACE[kind] }); row(rule, r, { who, f, mark: kind }); };
  const puffs = [];
  const dust = (rule, r, f0, at) => { const f = inAct(f0);
    if (puffs.some(q => Math.abs(q.f - f) < DUST_GAP_F && Math.hypot(q.at[0] - at[0], q.at[1] - at[1]) < 0.6)) return;
    const id = `dust_${r.line}_${puffs.length + 1}`;
    puffs.push({ f, at });
    out.make[id] = { ...DUST, at: [r2(at[0]), r2(at[1]), 0.05], size: DUST_SIZE[rule], seed: 11 + puffs.length };
    out.beats.push({ f, who: id, do: 'fire' }); row(rule, r, { who: id, f, at: [r2(at[0]), r2(at[1])], size: DUST_SIZE[rule] });
  };
  const scared = {};
  for (const r of live) {
    const f = r.f;
    if (MOVES.has(r.verb)) {
      const P = pathOf(D, r); if (!P) continue;
      const start = pathAt(P.keys, P.f0), end = pathAt(P.keys, P.f1);
      if (r.verb === 'charge') dust('dust_paw', r, Math.max(D.frames[0], P.f0 - PAW_LEAD_F), start);
      dust('dust_launch', r, P.f0, start);
      out.make[`speed_${r.id}_${P.f0}`] = { kind: 'speedlines', keys: P.keys, from: P.f0, to: P.f1, min: SPEED_LINES.from, full: SPEED_LINES.full, back: P.back };
      row('speed_lines', r, { who: r.id, f: P.f0, to: P.f1 });
      let passed = false;
      for (const id of people(D).filter(id => id !== r.id)) {
        const c = closest(P, D, id); if (!c) continue;
        if (c.d < PASS_NEAR && c.f > P.f0 + PASS_EDGE_F && c.f < P.f1 - PASS_EDGE_F && !passed) { dust('dust_pass', r, c.f, c.at); passed = true; }
        if (!r.id.startsWith('creature_') || !scares(D, r)) continue;
        if (id === master) { if (c.d < SCARE_NEAR) face('master_smug', r, id, c.f + SMUG_AFTER_F, 'e_smug'); continue; }
        if (c.d >= SCARE_NEAR && !(r.target === 'other' && id === 'p1')) continue;
        scared[id] ||= faceAt(D, id, P.f0 - 1);
        face('scare', r, id, P.f0 - SCARE_LEAD_F, 'e_shock'); mark('scare', r, id, P.f0 - SCARE_LEAD_F + FACE_LEAD_F, 'exclaim');
        const fp = Math.max(c.f, P.f0 + SWEAT_AFTER_F); mark('scare_pass', r, id, fp, 'sweat'); if (c.d < SCREAM_NEAR) face('scare_pass', r, id, fp, 'e_scream');
        const next = animalMoves.find(q => q !== r && MOVES.has(q.verb) && q.span[0] > P.f1);
        if (!next || next.span[0] - P.f1 > RELIEF_GAP_F) face('relief', r, id, Math.max(P.f1, fp + RELIEF_AFTER_F), FEAR_FACES.has(scared[id]) ? 'happy' : scared[id]);
      }
      if (Math.hypot(end[0] - start[0], end[1] - start[1]) > 0.3) dust('dust_skid', r, P.f1, end);
    } else if (r.verb === 'swipe' && r.knock) {
      dust('crash', r, r.land, r.landAt);
    } else if (r.verb === 'walk' && r.id?.startsWith('creature_') && scares(D, r)) {
      const P = pathOf(D, r); if (!P) continue;
      for (const id of people(D).filter(id => id !== master)) { const c = closest(P, D, id);
        if (c && c.d < SCARE_NEAR && c.f > P.f0 + PASS_EDGE_F) { face('passed_by', r, id, c.f - FACE_LEAD_F, 'e_confused'); mark('passed_by', r, id, c.f, 'question'); } }
    } else if (RULES.startle.verbs.includes(r.verb) && r.id !== 'crowd' && r.id !== master) {
      face('startle', r, r.id, f - FACE_LEAD_F, 'e_shock'); mark('startle', r, r.id, f, 'exclaim'); mark('startle', r, r.id, f + SWEAT_AFTER_F, 'sweat');
    } else if (r.verb === 'freeze' && r.id === 'crowd') {
      crowdOf(D).forEach((id, k) => face('freeze_crowd', r, id, f - FACE_LEAD_F + k * CROWD_STAGGER_F, 'e_shock'));
      for (const id of people(D).filter(id => id !== 'you')) { face('freeze_other', r, id, f - FACE_LEAD_F, 'e_shock'); mark('freeze_other', r, id, f, 'exclaim'); mark('freeze_other', r, id, f + SWEAT_AFTER_F, 'sweat'); }
    } else if (r.verb === 'freeze' && r.id !== master) {
      face('freeze_self', r, r.id, f - FACE_LEAD_F, 'e_shock'); mark('freeze_self', r, r.id, f + SWEAT_AFTER_F, 'sweat');
    } else if (r.verb === 'wave' && r.id === master) face('master', r, master, f - FACE_LEAD_F, 'e_proud');
  }
  for (const b of out.beats.filter(q => q.mark)) for (const q of out.beats) if (q.who === b.who && q.expr && q.f <= b.f && q.f > b.f - b.markFace) b.markFace = b.f - q.f;
  if (master) (D.beats || []).forEach((b, i) => { if (b.who === master && ((b.mark && FEAR_MARKS.has(b.mark[0])) || (b.expr && FEAR_FACES.has(b.expr)))) out.drop.add(i); });
  const heldBy = new Set(live.filter(q => q.hold).map(q => q.id));
  for (const r of animalMoves.filter(q => q.knock)) {
    const eyes = f => { const p = where(D, 'you', f); return p && [r2(p[0]), r2(p[1]), HEAD_Z]; }, f0 = Math.max(D.frames[0], r.f - KNOCK_GAZE.look_f);
    (out.gaze[r.id] ||= []).push(...[{ f: f0, at: eyes(f0) }, { f: r.f + 1, knock: r.knock }, { f: r.land + KNOCK_GAZE.back_f, at: eyes(r.land + KNOCK_GAZE.back_f) }].filter(k => k.at || k.knock));
    row('gaze', r, { who: r.id, f: f0 });
  }
  for (const r of animalMoves.filter(q => D.make?.[q.id]?.keys?.length && !q.knock && q.verb !== 'sit')) {
    const tgt = r.target === 'lead' ? 'you' : r.target === 'other' ? 'p1' : null, end = pathAt(D.make[r.id].keys, r.span[1]);
    const held = r.target === 'hero' && heldBy.has('you') && where(D, 'you', r.span[0]);
    const p = held ? [held[0] - HELD_AT[0], held[1] + HELD_AT[1]] : tgt && where(D, tgt, r.span[0]);
    (out.gaze[r.id] ||= []).push({ f: r.span[0] - FACE_LEAD_F, at: p ? [r2(p[0]), r2(p[1]), held ? EYE_Z : HEAD_Z] : [r2(end[0]), r2(end[1]), EYE_Z] });
    row('gaze', r, { who: r.id, f: r.span[0] - FACE_LEAD_F });
  }
  return out;
}
export function addEmanata(D, rows, px = [9, 16]) {
  const E = actEmanata(D, rows), beats = (D.beats || []).filter((_, i) => !E.drop.has(i)), make = { ...D.make }, anim = { ...D.anim };
  if (E.master && anim[E.master]) anim[E.master] = anim[E.master].map(k => k.expr && FEAR_FACES.has(k.expr) ? { ...k, expr: 'happy' } : k);
  const cover = coverFaults({ ...D, make: { ...D.make, ...E.make }, beats: [...beats, ...E.beats] }, px), hidden = new Set(cover.map(c => c.who));
  for (const [id, m] of Object.entries(E.make)) if (!hidden.has(id)) make[id] = m;
  for (const [id, keys] of Object.entries(E.gaze)) if (make[id]) make[id] = { ...make[id], gaze: [...keys].sort((p, q) => p.f - q.f) };
  const rowsOut = E.rows.map(r => hidden.has(r.who) ? { ...r, dropped: 'covers a face' } : r);
  return { data: { ...D, anim, beats: [...beats, ...E.beats.filter(b => !hidden.has(b.who))], make }, rows: rowsOut, dropped: [...E.drop].map(i => D.beats[i]) };
}
export function coverFaults(D, px = [9, 16]) {
  const faults = [], cams = new Map((D.direct || []).map(e => [e.at.f, e.cam])), heads = [...people(D), ...crowdOf(D)];
  for (const b of D.beats || []) {
    const m = b.do === 'fire' && D.make?.[b.who]; if (!m || m.kind !== 'smoke') continue;
    const r = m.size * 1.2;
    for (let f = b.f; f <= b.f + Math.round((m.life ?? 1) * (D.fps || 30)); f += COVER_STEP_F) {
      const c = cams.get(f); if (!c) continue;
      const cam = { pos: c.pos, target: c.aim, fov: 2 * Math.atan(18 / c.lens) * 180 / Math.PI }, t = (f - b.f) / (D.fps || 30);
      const P = [m.at[0], m.at[1], m.size * 0.5 + (m.rise ?? 0) * t], q = project(cam, px, P), qt = project(cam, px, [P[0], P[1], P[2] + r]);
      if (!q || !qt) continue;
      const pr = Math.abs(q[1] - qt[1]), dP = Math.hypot(...P.map((x, i) => x - (i < 2 ? c.pos[i] : c.pos[2])));
      for (const id of heads) {
        const h = where(D, id, f); if (!h) continue;
        const H = [h[0], h[1], HEAD_Z], qh = project(cam, px, H); if (!qh) continue;
        if (Math.hypot(...H.map((x, i) => x - c.pos[i])) <= dP) continue;
        const asp = px[1] / px[0], du = (qh[0] - q[0]) * (1 / asp), dv = qh[1] - q[1];
        if (Math.hypot(du, dv) < pr) { faults.push({ who: b.who, face: id, f, fault: `dust ${b.who} covers ${id}'s face at f${f}` }); break; }
      }
      if (faults.at(-1)?.who === b.who) break;
    }
  }
  return faults;
}
const PERSON = /^(you|p\d+)$/;
/** the frames [from, to) play.js draws a head mark beat: its hold from its frame, cut MARK_CLEAR frames before the first face of
 *  its owner after (its frame - markFace) (a face on a line's word, not a frame, is not counted) */
export function markSpan(D, b) {
  const faces = [...(D.anim?.[b.who] || []), ...(D.beats || []).filter(q => q.who === b.who)].filter(q => q.expr && typeof q.f === 'number').map(q => q.f);
  const cut = b.markFace == null ? Infinity : Math.min(...faces.filter(f => f > b.f - b.markFace)) - MARK_CLEAR;
  return [b.f, Math.min(b.f + b.mark[1], cut)];
}
const seenFor = (D, b) => { const [a, z] = markSpan(D, b); return z > a ? headSeen(D, b.who, a, z - a) : 0; };

/** after the camera: a person's head mark drawn where its head is out of frame or behind a body for all but SIGHT.markSeen frames
 *  moves up to MARK_SHIFT_F frames later to where it is seen, else it is left out; { data, moved: [{ who, f, to }], dropped: [{ who, f }] } */
export function seenMarks(D) {
  const moved = [], dropped = [], beats = [];
  for (const b of D.beats || []) {
    if (!b.mark || !PERSON.test(b.who) || typeof b.f !== 'number' || seenFor(D, b) >= SIGHT.markSeen) { beats.push(b); continue; }
    let to = null;
    for (let s = 1; s <= MARK_SHIFT_F && to == null; s++) if (b.f + s <= D.frames[1] && seenFor(D, { ...b, f: b.f + s }) >= SIGHT.markSeen) to = b.f + s;
    if (to == null) dropped.push({ who: b.who, f: b.f, mark: b.mark[0] });
    else { moved.push({ who: b.who, f: b.f, mark: b.mark[0], to }); beats.push({ ...b, f: to }); }
  }
  return { data: { ...D, beats }, moved, dropped };
}

export function emanataFaults(data, rows, staged) {
  const faults = [];
  for (const r of rows.filter(q => !q.dropped)) {
    if (!RULES[r.rule]) { faults.push({ ...r, fault: `no rule ${r.rule}` }); continue; }
    if (!RULES[r.rule].verbs.includes(r.verb) || !staged.some(s => s.line === r.line && s.verb === r.verb && s.who === r.source && !s.skipped)) faults.push({ ...r, fault: `${r.rule} on ${r.line} with no staged ${RULES[r.rule].verbs.join('/')}` });
  }
  for (const D of data) {
    for (const c of coverFaults(D)) faults.push(c);
    for (const b of (D.beats || []).filter(q => q.mark && PERSON.test(q.who) && typeof q.f === 'number')) { const n = seenFor(D, b);
      if (n < SIGHT.markSeen) faults.push({ who: b.who, f: b.f, mark: b.mark[0], fault: `${b.who}'s "${b.mark[0]}" at f${b.f} is seen ${n} frames (head in frame, not behind a body), under ${SIGHT.markSeen}` }); }
    if (!rows.some(r => r.rule === 'master' && D.lines?.includes(r.line))) continue;
    const fear = q => (q.mark && FEAR_MARKS.has(q.mark[0])) || (q.expr && FEAR_FACES.has(q.expr));
    for (const q of [...(D.beats || []).filter(b => b.who === 'you'), ...(D.anim?.you || [])]) if (fear(q))
      faults.push({ who: 'you', line: q.line, f: q.f, fault: `the lead leads the animal in ${D.name} but shows ${q.mark?.[0] ?? q.expr}` });
  }
  return faults;
}
