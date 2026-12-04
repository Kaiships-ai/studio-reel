// Coverage camera (cover layer): one continuous flight per act whose keys follow the staged action, and the checks on it.
import { flyCam } from '#kit/camera/flight.js';
import { pathAt } from '#kit/fx/creature-path.js';
import { project } from '../gates/lib/pictures.mjs';
import { sceneScores, CUT_SCORE, CUT_MERGE_S, duration } from '../gates/cutgate.mjs';
import { ANIMALS, IN, LANE, SIDES, SIDE_X, posAt } from './oneline-staging.mjs';
import { bodiesAt, coverOf, sightFaults, boxOf, SIGHT, PRINCIPAL } from './oneline-sight.mjs';
import { GATE as PICTURES } from '../gates/pictures.mjs';

export const RICK_CUTS_PER_MIN = [0.92, 1.07];
export const COVER = {
  walk: { z: 1.0, lens: 26, aimZ: 1.0, back: 3.4, lead: 10 },
  charge: { z: 0.32, lens: 24, aimZ: 0.8, back: 2.4, head: 1.0, settle: 0.15, lead: 6 },
  run: { z: 0.9, lens: 24, aimZ: 0.8, back: 2.6, side: 0.8, lead: 6 },
  prop: { z: 1.2, lens: 28, aimZ: 0.8, back: 2.8, reach: 0.9, lead: 8 },
  act: { z: 1.3, lens: 28, aimZ: 1.0, back: 3.4, lead: 8 },
  knock: { d: 1.6, z: 1.0, aimZ: 0.8, lens: 32, dx: -0.03, lead: 13, hold: 4, after: 18 },
  pull: { back: 1.2, up: 0.5, after: 18, lens: -2 },
  crowd: { craneLens: 30, lens: 32, hatTop: 1.95, clear: 1.45, eye: 2.1, face: 1.55, back: 2.9, inset: 1.3, over: 0.2, past: 0.3, aimIn: 1.1, aimBack: 1.7, aimZ: 1.6, perFace: 13, lead: 18, down: 8, passed: 0.9, craneBack: 2.4 },
};
export const STRENGTH = { knock: 2, sit: 0.5, charge: 5, run: 4, prop: 3, wave: 2, walk: 2, throw: 2, fall: 2, climb: 2, flinch: 1, point: 1, freeze: 1, laugh: 1 };
export const FLY = { vmax: 0.4, gap: 8, step: 12, margin: 0.5 };
export const FRONT = { min: 0.8 };
export const FIT = { back: 4.0, lens: 20 };
export const CLEAR = { dx: [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2], mark: 24, edge: 0.12, rounds: 3 };
export const KEEP = { every: 6, r: 0.8, sight: 0.5, sightR: 0.45, near: 2.5 };
export const GATE = { halfW: 0.25, jump: 0.6, turn: 30, body: 0.45, head: 1.6, headR: 1.0, top: 1.95, lr: 0.5 };

const r3 = v => +v.toFixed(3);
const tanH = lens => 18 / lens * 9 / 16;
const crowdIds = D => Object.keys(D.anim || {}).filter(i => /^x\d+[wk]\d+$/.test(i));
const watchers = D => { const w = crowdIds(D).filter(i => /^x\d+w\d+$/.test(i)); return w.length ? w : crowdIds(D); };

export function actorAt(D, id, f) {
  if (id.startsWith('creature_')) { const m = D.make?.[id]; return m ? pathAt(m.keys, f) : null; }
  return D.anim?.[id] ? posAt(D.anim[id], f) : null;
}

/** a camera in front (the -y side) that holds every point: centred on them, back far enough for the widest one */
export function fit(points, { z, lens, aimZ, back }, dx = 0) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const needAt = L => Math.max(back, ...points.map(p => (Math.abs(p[0] - cx - dx) + FLY.margin) / tanH(L) - (p[1] - cy)), cy - Math.min(...ys) + FRONT.min);
  let L = lens; while (L > FIT.lens && needAt(L) > FIT.back) L -= 1;
  return { pos: [r3(cx + dx), r3(cy - Math.min(needAt(L), Math.max(back, FIT.back))), z], aim: [r3(cx), r3(cy), aimZ], lens: L };
}

/** how hidden the worst body of a camera is at frame f: each of `ids` with its middle out of frame or within CLEAR.edge of a side counts 1, else the share a nearer body covers; any
 *  other lead, other or animal counts only while in frame */
export function hidden(cam, B, ids = []) {
  return Math.max(0, ...ids.map(id => { const v = coverOf(cam, B, id); return v.at && v.at[0] >= CLEAR.edge && v.at[0] <= 1 - CLEAR.edge && v.inside ? v.share : 1; }), ...B.filter(b => PRINCIPAL.test(b.id) && !ids.includes(b.id)).map(b => coverOf(cam, B, b.id).share ?? 0));
}

/** the first of `cams(o)` over CLEAR.dx whose worst body is at most SIGHT.max hidden, else the least hidden */
function clearest(D, f, ids, cams) {
  const B = bodiesAt(D, f), seen = ids.filter(id => B.some(b => b.id === id));
  let best = null;
  for (const o of CLEAR.dx) { const c = cams(o), w = hidden(c, B, seen); if (w <= SIGHT.aim) return c; if (!best || w < best.w) best = { w, c }; }
  return best.c;
}

/** a base key trucked sideways so no lead, other or animal in its frame is hidden behind another body */
export const clearKey = (D, key) => clearest(D, key.f, [], o => ({ ...key, pos: [r3(key.pos[0] + o), ...key.pos.slice(1)], aim: [r3(key.aim[0] + o), ...key.aim.slice(1)] }));

/** fit (above) moved sideways so every one of `ids` is in frame and no body in it is hidden behind another */
export const clearFit = (D, f, ids, points, K, dx = 0) => clearest(D, f, ids, o => fit(points, K, dx + o));

const marked = (D, f0, f1) => [...new Set((D.beats || []).filter(b => b.mark && typeof b.f === 'number' && b.f >= f0 - CLEAR.mark && b.f <= f1 + CLEAR.mark && /^(you|p\d+)$/.test(b.who)).map(b => b.who))];
const idOf = t => t === 'lead' ? 'you' : t === 'other' ? 'p1' : ANIMALS[t] ? `creature_${t}` : null;

const kindOf = r => (r.knock ? 'knock' : r.hold && r.verb === 'wave' ? 'prop' : COVER[r.verb] ? r.verb : r.verb === 'sit' ? 'sit' : 'act');

function targetAt(D, r, me, f) {
  if (SIDES.includes(r.target)) return me && [me[0] + (r.target === 'left' ? -SIDE_X : SIDE_X), me[1]];
  const named = r.target === 'lead' ? actorAt(D, 'you', f) : r.target === 'other' ? actorAt(D, 'p1', f) : ANIMALS[r.target] ? actorAt(D, `creature_${r.target}`, f) : null;
  return named || r.goal || (r.pts?.length > 1 ? r.pts.at(-1) : null);
}

/** the coverage keys of one staged action ({ f, pos, aim, lens }), [] when its actor is not in this act */
export function coverKeys(D, r) {
  if (r.skipped) return [];
  if (r.id === 'crowd') {
    const C = COVER.crowd, ps = watchers(D).map(id => D.cast?.[id]?.at).filter(Boolean), lead = actorAt(D, 'you', r.f), front = Math.max(...['you', 'p1'].map(id => actorAt(D, id, r.f)?.[1] ?? -Infinity));
    if (!ps.length || !lead) return [];
    const xs = ps.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), y = Math.min(...ps.map(p => p[1])), f1 = r.f - C.down, room = y - front - C.passed >= C.back;
    const crane = { pos: [r3(room ? lead[0] : x0), r3(lead[1] - (room ? FRONT.min : C.craneBack)), r3(C.hatTop + C.clear)], aim: [r3(x0 + C.aimIn), r3(y - C.aimBack), C.aimZ], lens: C.craneLens }, f2 = f1 + C.perFace * ps.length;
    if (!room) {
      const high = { ...crane, aim: [r3(x0), r3(y), C.face] };
      return [{ f: r.f - C.lead, ...high }, { f: f2, ...high, pos: [r3(x1), ...high.pos.slice(1)], aim: [r3(x1), r3(y), C.face] }];
    }
    return [
      { f: r.f - C.lead, ...crane },
      { f: f1, pos: [r3(x0 + C.inset), r3(y - C.back), C.eye], aim: [r3(x0 - C.over), r3(y - C.over), C.face], lens: C.lens },
      { f: f2, pos: [r3(x1 - C.inset + C.over + C.past), r3(y - C.back), C.eye], aim: [r3(x1 + C.past), r3(y - C.over), C.face], lens: C.lens },
      { f: f2 + C.lead, ...crane },
    ];
  }
  const k = kindOf(r), K = COVER[k] || COVER.act, f0 = Math.max(r.span[0], r.f - K.lead), f1 = Math.max(r.f, r.span[1]);
  const me0 = actorAt(D, r.id, f0), me1 = actorAt(D, r.id, f1);
  if (!me0 || !me1) return [];
  const lead = actorAt(D, 'you', r.f), tg = targetAt(D, r, me0, r.f), heads = marked(D, f0, f1).filter(id => id !== r.id);
  const subjects = (more = []) => [...new Set([r.id, idOf(r.target), ...more, ...heads].filter(Boolean))];
  const withHeads = (f, pts) => [...pts, ...heads.map(id => actorAt(D, id, f)).filter(Boolean)];
  if (k === 'charge') {
    const t = tg || lead, dx = -(Math.sign(me0[0] - t[0]) || 1) * K.head, ids = subjects(tg ? [] : ['you']), fm = Math.round((f0 + f1) / 2), mm = actorAt(D, r.id, fm);
    const a = clearFit(D, f0, ids, withHeads(f0, [t, me0]), K, dx), m = clearFit(D, fm, ids, withHeads(fm, [t, mm]), K, dx), b = clearFit(D, f1, ids, withHeads(f1, [t, me1]), { ...K, back: K.back + K.settle }, dx);
    return [{ f: f0, ...a }, ...(f1 - f0 >= 2 * FLY.gap ? [{ f: fm, ...m }] : []), { f: f1, ...b }];
  }
  if (k === 'knock') {
    const H = r.knock.at, aim = [r3((me0[0] + H[0]) / 2), r3(H[1] - 0.05), K.aimZ], ins = { pos: [r3(aim[0] + K.dx), r3(aim[1] - K.d), K.z], aim, lens: K.lens };
    const out = fit([me0, r.landAt, ...(lead ? [lead] : [])], COVER.act);
    return [{ f: r.f - K.lead, ...ins }, { f: r.land - K.hold, ...ins }, { f: r.land + K.after, ...out }];
  }
  if (k === 'prop') {
    const side = r.target === 'left' ? -1 : r.target === 'right' ? 1 : 0, p = [me0[0] + side * K.reach, me0[1]], c = clearFit(D, r.f, subjects(), [me0, p], K);
    const view = [c.aim[0] - c.pos[0], c.aim[1] - c.pos[1]], L = Math.hypot(...view) || 1, P = COVER.pull;
    return [{ f: r.f, ...c }, { f: r.f + P.after, pos: [r3(c.pos[0] - view[0] / L * P.back), r3(c.pos[1] - view[1] / L * P.back), r3(c.pos[2] + P.up)], aim: c.aim, lens: c.lens + P.lens }];
  }
  if (k === 'run' && r.id.startsWith('creature_')) {
    const dx = (Math.sign(me0[0] - (lead?.[0] ?? 0)) || 1) * K.side, key = f => ({ f, ...clearFit(D, f, subjects(), withHeads(f, [actorAt(D, r.id, f), ...(tg ? [tg] : [])]), K, dx) });
    return [key(f0), ...(f1 - f0 >= 2 * FLY.gap ? [key(Math.round((f0 + f1) / 2))] : []), key(f1)];
  }
  const ids = subjects(lead && r.id !== 'you' ? ['you'] : []);
  const with0 = withHeads(f0, [me0, ...(tg ? [tg] : []), ...(lead && r.id !== 'you' ? [lead] : [])]), with1 = withHeads(f1, [me1, ...(tg ? [tg] : []), ...(lead && r.id !== 'you' ? [lead] : [])]);
  return [{ f: f0, ...clearFit(D, f0, ids, with0, K) }, { f: f1, ...clearFit(D, f1, ids, with1, K) }];
}

/** keys with one in between every FLY.step frames where two are further apart (a straight line between them, trucked clear of
 *  any body hiding another), so the curve through them never swings round a held pose into a covered view */
export function filled(D, keys) {
  const K = [...keys].sort((p, q) => p.f - q.f), out = [];
  K.forEach((k, i) => {
    out.push(k); const n = K[i + 1]; if (!n) return;
    for (let f = k.f + FLY.step; f <= n.f - FLY.step; f += FLY.step) {
      const u = (f - k.f) / (n.f - k.f), mix = (a, b) => a.map((v, j) => r3(v + (b[j] - v) * u));
      out.push(clearKey(D, { f, pos: mix(k.pos, n.pos), aim: mix(k.aim, n.aim), lens: r3(k.lens + (n.lens - k.lens) * u) }));
    }
  });
  return out;
}

/** keys in frame order, no two closer than FLY.gap, none reached faster than FLY.vmax (a later key waits, or is dropped) */
export function paced(keys, F1) {
  const out = [];
  for (const k of [...keys].sort((p, q) => p.f - q.f)) {
    const p = out.at(-1);
    if (!p) { out.push({ ...k }); continue; }
    const f = Math.max(k.f, p.f + FLY.gap, p.f + Math.ceil(Math.hypot(...k.pos.map((v, i) => v - p.pos[i])) / FLY.vmax));
    if (f <= F1) out.push({ ...k, f });
  }
  return out;
}

/** the act's flight: the base flight's poses every FLY.step frames outside the actions, a coverage key on each action; hook: the
 *  act opens on the strongest action of its first line (its key refit on the act's first frame); then, CLEAR.rounds times, a
 *  key trucked clear in the middle of each stretch where sightFaults finds a body hidden */
export function coverFlight(D, rows, { base, hook = null }) {
  const [F0, F1] = D.frames, mine = rows.filter(r => r.f >= F0 && r.f <= F1 && !r.skipped);
  const all = mine.map(r => ({ r, ks: coverKeys(D, r).filter(k => k.f >= F0 && k.f <= F1) })).filter(a => a.ks.length);
  const power = a => STRENGTH[kindOf(a.r)] ?? 1, span = a => [a.ks[0].f - FLY.gap, a.ks.at(-1).f + FLY.gap], acts = [];
  for (const a of [...all].sort((p, q) => power(q) - power(p))) {
    const kept = a.ks.filter(k => !acts.some(o => { const [x, y] = span(o); return k.f >= x && k.f <= y; }));
    if (kept.length) acts.push({ r: a.r, ks: kept });
  }
  let keys = acts.flatMap(a => a.ks), from = F0;
  if (hook) {
    const first = acts.filter(a => a.r.line === hook).sort((p, q) => (STRENGTH[kindOf(q.r)] ?? 1) - (STRENGTH[kindOf(p.r)] ?? 1))[0];
    if (first) { keys.push({ ...(coverKeys(D, { ...first.r, f: F0, span: [F0, F0] })[0] ?? first.ks[0]), f: F0 }); from = first.ks[0].f; }
  }
  const busy = acts.map(a => [a.ks[0].f - FLY.step, a.ks.at(-1).f + FLY.step]), cam = new Map(base.map(e => [e.at.f, e.cam]));
  for (let f = F0; f <= F1; f += FLY.step) if (f >= from && !busy.some(([a, b]) => f >= a && f <= b) && cam.get(f)) keys.push(clearKey(D, { f, ...cam.get(f) }));
  if (!busy.some(([a, b]) => F1 >= a && F1 <= b) && cam.get(F1)) keys.push(clearKey(D, { f: F1, ...cam.get(F1) }));
  const fly = K => { const P = paced(filled(D, K), F1); return P.length ? flyCam(P, F0, F1, { intent: 'cover', why: 'coverage flight: the camera follows the staged action' }) : null; };
  let out = fly(keys);
  if (!out) return base;
  for (let i = 0; i < CLEAR.rounds; i++) {
    const bad = sightFaults([{ ...D, direct: out }]);
    if (!bad.length) break;
    for (const b of bad) { const f = b.f + Math.floor(b.frames / 2), c = out[f - F0].cam; keys = keys.filter(k => Math.abs(k.f - f) >= FLY.gap); keys.push(clearKey(D, { f, pos: c.pos, aim: c.aim, lens: c.lens })); }
    out = fly(keys) || out;
  }
  return out;
}

/** [x, y, r] spots the set dressing keeps clear of: the flight's path and the near part of its sight line */
export function coverKeep(direct) {
  const out = [];
  for (const e of direct.filter(q => q.at.f % KEEP.every === 0)) {
    const { pos: p, aim: q } = e.cam; out.push([r3(p[0]), r3(p[1]), KEEP.r]);
    { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let u = KEEP.sight; u < Math.min(L, KEEP.near); u += KEEP.sight) out.push([r3(p[0] + (q[0] - p[0]) * u / L), r3(p[1] + (q[1] - p[1]) * u / L), KEEP.sightR]); }
  }
  return out;
}

const view = c => { const d = [c.aim[0] - c.pos[0], c.aim[1] - c.pos[1], c.aim[2] - c.pos[2]], L = Math.hypot(...d) || 1; return d.map(v => v / L); };
const inFrame = (c, P) => { const q = project({ pos: c.pos, target: c.aim, fov: 2 * Math.atan(18 / c.lens) * 180 / Math.PI }, [9, 16], P); return !!q && q[0] >= IN.u[0] && q[0] <= IN.u[1] && q[1] >= IN.v[0] && q[1] <= IN.v[1]; };

const between = (c, m, p) => { const d = [m[0] - c[0], m[1] - c[1]], L2 = d[0] ** 2 + d[1] ** 2 || 1, u = ((p[0] - c[0]) * d[0] + (p[1] - c[1]) * d[1]) / L2;
  return u <= 0 || u >= 1 ? Infinity : Math.hypot(c[0] + d[0] * u - p[0], c[1] + d[1] * u - p[1]); };

export function cameraFaults(data, rows) {
  const faults = [];
  for (const D of data) {
    const E = (D.direct || []).filter(e => e.cam).sort((p, q) => p.at.f - q.at.f), at = new Map(E.map(e => [e.at.f, e.cam])), add = (f, kind, what) => faults.push({ act: D.name, f, kind, what });
    for (let i = 1; i < E.length; i++) {
      const p = E[i - 1].cam, q = E[i].cam, d = Math.hypot(...q.pos.map((v, k) => v - p.pos[k])), a = Math.acos(Math.min(1, view(p).reduce((s, v, k) => s + v * view(q)[k], 0))) * 180 / Math.PI;
      if (E[i].at.f === E[i - 1].at.f + 1 && (d > GATE.jump || a > GATE.turn)) add(E[i].at.f, 'jump', `the camera jumps ${d.toFixed(2)} m, ${a.toFixed(0)} deg in one frame inside the act`);
    }
    const people = Object.keys(D.anim || {}), beasts = Object.keys(D.make || {}).filter(k => k.startsWith('creature_'));
    for (const e of E) {
      const c = e.cam, f = e.at.f;
      for (const id of people) { const p = actorAt(D, id, f); if (!p) continue; const h = Math.hypot(c.pos[0] - p[0], c.pos[1] - p[1]);
        if ((h < GATE.body && c.pos[2] < GATE.top) || Math.hypot(h, c.pos[2] - GATE.head) < GATE.headR) { add(f, 'inside', `the camera is inside or at the head of ${id}`); break; } }
      for (const id of beasts) { const p = actorAt(D, id, f), A = ANIMALS[D.make[id].species]; if (p && Math.hypot(c.pos[0] - p[0], c.pos[1] - p[1]) < A.len / 2 && c.pos[2] < A.h) add(f, 'inside', `the camera is inside ${id}`); }
    }
    for (const r of rows.filter(q => !q.skipped && q.f >= D.frames[0] && q.f <= D.frames[1])) {
      const c = at.get(r.f); if (!c) continue;
      if (SIDES.includes(r.target)) { const v = view(c), right = v[1] / (Math.hypot(v[0], v[1]) || 1); if (right < GATE.lr) add(r.f, 'flipped', `${r.line} ${r.who} ${r.verb} ${r.target}: screen right is not the script's right (camera off the front side)`); }
      const ids = r.id === 'crowd' ? watchers(D) : [r.id], me = ids.map(id => actorAt(D, id, r.f)).filter(Boolean);
      const seen = me.filter(p => inFrame(c, [p[0], p[1], r.id === 'crowd' ? COVER.crowd.face : 0.8])).length;
      if (me.length && !seen) add(r.f, 'actor', `${r.line} ${r.who} ${r.verb} on "${r.word}": the actor is out of frame`);
      if (r.id === 'crowd') { const C = COVER.crowd, w = [r.f - C.down, Math.min(D.frames[1], r.f - C.down + C.perFace * ids.length)];
        const missed = ids.filter(id => { for (let f = w[0]; f <= w[1]; f++) { const q = at.get(f), p = q && actorAt(D, id, f); if (p && inFrame(q, [p[0], p[1], C.face])) return false; } return true; });
        if (missed.length) add(r.f, 'crowd', `${r.line} crowd ${r.verb}: ${missed.join(', ')} never in frame round "${r.word}"`); }
      if ((r.verb === 'run' || r.verb === 'charge') && r.id.startsWith('creature_')) for (let f = Math.round((r.span[0] + r.span[1]) / 2); f <= r.span[1]; f++) {
        const q = at.get(f), m = actorAt(D, r.id, f); if (!q || !m) continue;
        const by = [...people, ...watchers(D)].filter(id => id !== r.id).find(id => { const p = actorAt(D, id, f) || D.cast?.[id]?.at; return p && between(q.pos, m, p) < LANE.clear; });
        if (by) { add(f, 'lane', `${r.line} ${r.who} ${r.verb}: ${by} stands between the lens and the ${r.who}`); break; }
      }
      if (r.knock) for (let f = r.f; f <= r.land - COVER.knock.hold; f++) {
        const q = at.get(f), L = actorAt(D, 'you', f); if (!q || !L) continue;
        const C = [-1, 1].flatMap(sx => [0, GATE.top].map(z => inFrame(q, [L[0] + sx * GATE.halfW, L[1], z])));
        if (C.some(Boolean) && !C.every(Boolean)) { add(f, 'cropped', `${r.line} ${r.who} ${r.verb} on "${r.word}": the lead is cut by the frame edge in the knock's shot`); break; }
      }
      const tg = r.id === 'crowd' ? null : targetAt(D, r, me[0], r.f);
      if (tg && !r.auto && !SIDES.includes(r.target) && !inFrame(c, [tg[0], tg[1], 0.8])) add(r.f, 'target', `${r.line} ${r.who} ${r.verb} on "${r.word}": the target (${r.target}) is out of frame`);
    }
  }
  for (const v of sightFaults(data)) faults.push(v);
  const D0 = data[0], c0 = D0 && (D0.direct || []).find(e => e.at.f === D0.frames[0])?.cam;
  if (c0 && rows.some(r => !r.skipped && r.line === D0.lines?.[0])) {
    const B = bodiesAt(D0, D0.frames[0]), v = coverOf(c0, B, 'you'), box = B.find(b => b.id === 'you') && boxOf(c0, B.find(b => b.id === 'you'));
    if (!v.at || v.at[0] < CLEAR.edge || v.at[0] > 1 - CLEAR.edge || !box || box[3] - box[1] < PICTURES.limits.FIG_MIN.value || v.share > SIGHT.max)
      faults.push({ act: D0.name, f: D0.frames[0], kind: 'hook', what: `the first frame does not show the lead whole: middle at ${v.at ? v.at[0].toFixed(2) : 'none'} of the width, ${box ? (box[3] - box[1]).toFixed(2) : 0} of the height (wants ${CLEAR.edge}-${1 - CLEAR.edge}, >= ${PICTURES.limits.FIG_MIN.value}), ${Math.round((v.share ?? 0) * 100)} % covered` });
  }
  return { faults };
}

export function hookEnd(words, id, max) {
  const w1 = words.filter(w => w.line === id), e = w1.find(w => /[.!?]["”']?$/.test(w.word)) || w1.at(-1);
  return { end_s: e ? +e.t1.toFixed(2) : null, max_s: max ?? null, ok: !e || max == null || e.t1 <= max };
}

/** hard cuts a minute on a render: { cuts, minutes, perMin, max, ok } (the cut gate's own scene score; max = RICK_CUTS_PER_MIN's
 *  upper bound over the film's minutes, rounded up so a film under a minute may hold one cut) */
export function cutRate(mp4, places = []) {
  const S = sceneScores(mp4).filter(s => s.score >= CUT_SCORE), cuts = [];
  for (const s of S) if (!cuts.length || s.t - cuts.at(-1).t >= CUT_MERGE_S) cuts.push(s);
  const minutes = duration(mp4) / 60, max = Math.ceil(RICK_CUTS_PER_MIN[1] * minutes), t = cuts.map(c => +c.t.toFixed(2));
  const unplanned = t.filter(x => !places.some(p => Math.abs(p - x) <= CUT_MERGE_S));
  return { cuts: t, minutes: +minutes.toFixed(2), perMin: +(t.length / minutes).toFixed(2), max, rick: t.length <= max, unplanned, ok: !unplanned.length };
}
