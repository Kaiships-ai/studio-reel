import { project } from '../gates/lib/pictures.mjs';
import { pathAt, liftAt } from '#kit/fx/creature-path.js';
import { poseKeys, POSE_SETS } from './oneline-poses.mjs';
import { heldKind } from '#kit/cast/hold.js';
import { markKind } from '#kit/fx/heldcloth-marks.js';
import { KNOCK } from '#kit/fx/knock-path.js';
import { SWIPE_KEYS } from '#kit/cast/animals.js';

export const VERBS = {
  wave: 'swing a cloth or an arm toward a side or at someone',
  point: 'point at someone or a side',
  charge: 'rush head down at the target',
  run: 'run to the target or a side',
  walk: 'walk to the target or a side, or past it',
  climb: 'climb up and away (a fence, a wall)',
  throw: 'throw something at the target',
  fall: 'fall down',
  flinch: 'flinch, jump back',
  freeze: 'go still and quiet (a laugh stops, a crowd falls silent)',
  laugh: 'laugh, clap',
  sit: 'sit down and stay put (a cat)',
  swipe: 'swipe a paw at the target and push it off its table (a cat knocks the line\'s object off)',
};
export const ACTORS = { lead: 'the main character', other: 'the person beside the lead', crowd: 'the people round the place' };
export const SIDES = ['left', 'right'];
const HERD = ['walk', 'run', 'charge'];
export const ANIMALS = {
  bull: { about: 'a bull', len: 2.25, h: 1.45, speed: { walk: 1.4, run: 4.5, charge: 6.5 }, can: HERD, scares: true },
  cow: { about: 'a cow', len: 2.2, h: 1.4, speed: { walk: 1.2, run: 3.5, charge: 4.5 }, can: HERD, scares: true },
  horse: { about: 'a horse', len: 2.4, h: 1.7, speed: { walk: 1.6, run: 6, charge: 7 }, can: HERD, scares: true },
  dog: { about: 'a dog', len: 0.9, h: 0.6, speed: { walk: 1.3, run: 4.5, charge: 5.5 }, can: HERD, scares: true },
  cat: { about: 'a cat', len: 0.62, h: 0.6, speed: { walk: 0.8, run: 3.5 }, can: ['walk', 'run', 'sit', 'swipe'], perch: true },
};
export const ANIMAL_ONLY = ['sit', 'swipe'];
export const PERCH = { back: 0.34, enter: 1.05, dir: [0.6, -0.8], arrive_f: 36, sit_after_f: 3, jump_f: 9, lead_yaw: 20 };
export const KNOCK_REACT = { verbs: ['flinch', 'freeze', 'fall'], before_f: 6 };
const HUMAN = {
  wave: { clip: 'Gest_Wave_Loop', turn: 35, lead: 8 },
  point: { clip: 'Gest_Point_Once', turn: 30, lead: 8 },
  charge: { clip: 'Move_Run_Fwd_Loop', go: 2.5, lead: 4 },
  run: { clip: 'Move_Run_Fwd_Loop', go: 2.5, lead: 4 },
  walk: { clip: 'Move_Walk_Fwd_Loop', go: 1.5, lead: 4 },
  climb: { clip: 'Act_Jump_Once', lead: 6, expr: 'panic' },
  throw: { clip: 'Gest_Point_Once', turn: 30, lead: 10 },
  fall: { clip: 'React_Defeated_Once', lead: 4, expr: 'pain' },
  flinch: { clip: 'React_Startle_Once', lead: 4, expr: 'shock' },
  freeze: { clip: 'Idle_Stand_Loop', lead: 0, expr: 'shock', snap: true },
  laugh: { clip: 'Gest_Clap_Loop', lead: 6, expr: 'laugh' },
};
export const ANIMAL_GO = { charge: 'charge', run: 'run', walk: 'walk', sit: 'sit', swipe: 'swipe', wave: null, point: null, climb: null, throw: null, fall: null, flinch: null, freeze: null, laugh: null };
export const WEAR = { farmer: { spec: 'FARMER', about: 'straw hat, denim bib, red kerchief' }, police: { spec: 'OFFICER', about: 'police cap and tie' }, scientist: { spec: 'WARREN', about: 'grey hair, glasses, tie' } };
export const HELD_AT = [0.7, 0.1];
export const STAGE_MAX = 5, HERO_NEAR = 1.8, HOLD_MAX = { 1: 0.7, 2: 1.6 };
export const PACE_F = { Move_Walk_Fwd_Loop: 1.4 / 30, Move_Run_Fwd_Loop: 3.5 / 30 };
export const OFF = [1.5, 1.0];
export const SIDE_X = 1.15, SIDE_Y = 0.6, HOME = [2.2, 1.6], SHORT = 0.9, CLOSE = 0.4, PAST = 1.0, MIN_MOVE_F = 10;
export const LANE = { front: 0.8, clear: 0.35, side: 0.35, body: 0.55, beast: 0.8, cloth: 1.0 };
export const STAGE_LENS = [28, 24], STAGE_LEAD_F = 24, STAGE_D = [3.2, 4.4];
export const IN = { u: [0.02, 0.98], v: [0.04, 0.96], share: 0.6, cover: 0.55, crowd: 0.7 };

const norm = s => String(s).toLowerCase().replace(/[^a-z0-9']/g, '');
const r2 = v => +v.toFixed(2);
const who = (x, animals) => ACTORS[x] || animals.includes(x);

export function stageFaults(plan) {
  const E = [], animals = Object.keys(ANIMALS);
  for (const l of plan?.lines || []) {
    if (l.stage == null) continue;
    const at = `${l.id}: stage`;
    if (!Array.isArray(l.stage)) { E.push(`${at} must be a list`); continue; }
    if (l.stage.length > STAGE_MAX) E.push(`${at} has ${l.stage.length} actions; at most ${STAGE_MAX}`);
    const ws = String(l.text || '').split(/\s+/).map(norm);
    l.stage.forEach((s, i) => {
      const k = `${at}[${i}]`;
      if (!who(s?.who, animals)) E.push(`${k}: who "${s?.who}" is not one of ${[...Object.keys(ACTORS), ...animals].join(', ')}`);
      if (!VERBS[s?.verb]) E.push(`${k}: verb "${s?.verb}" is not one of ${Object.keys(VERBS).join(', ')}`);
      if (s?.target != null && !(who(s.target, animals) || SIDES.includes(s.target) || s.target === 'hero')) E.push(`${k}: target "${s.target}" is not an actor, an animal, hero, left or right`);
      if (s?.target != null && s.target === s.who) E.push(`${k}: who and target are the same`);
      if (!ws.includes(norm(s?.word))) E.push(`${k}: word "${s?.word}" is not in the line`);
      if (animals.includes(s?.who) && VERBS[s?.verb] && !ANIMALS[s.who].can.includes(s.verb)) E.push(`${k}: a ${s.who} can ${ANIMALS[s.who].can.join(', ')}, not ${s.verb}`);
      if (ACTORS[s?.who] && ANIMAL_ONLY.includes(s?.verb)) E.push(`${k}: only an animal can ${s.verb}`);
      if (s?.with != null && (typeof s.with !== 'string' || !s.with.trim() || !['lead', 'other'].includes(s.who))) E.push(`${k}: with "${s.with}": only the lead or the other holds, the line's hero or a named object`);
      if (s?.with != null && s.hands != null && s.hands !== 1 && s.hands !== 2) E.push(`${k}: hands ${s.hands} is not 1 or 2`);
      if (s?.with === 'hero' && !l.hero) E.push(`${k}: with hero, but the line names no hero`);
    });
  }
  if (plan?.wear != null && !(plan.wear === 'none' || (typeof plan.wear === 'string' && Object.hasOwn(WEAR, plan.wear)))) E.push(`wear "${plan.wear}" is not one of ${Object.keys(WEAR).join(', ')}, none`);
  return E;
}

export function stagePrompt(plan) {
  const lines = plan.lines.map(l => ({ id: l.id, text: l.text, ...(l.see ? { see: l.see } : {}), ...(l.hero ? { hero: l.hero } : {}), others: l.others ?? 0 }));
  return [`CATALOG: ${JSON.stringify({ verbs: VERBS, actors: ACTORS, animals: Object.fromEntries(Object.entries(ANIMALS).map(([k, v]) => [k, `${v.about}: ${v.can.join(', ')}`])), targets: 'an actor, an animal, hero (the line\'s object), left, right', wear: Object.fromEntries(Object.entries(WEAR).map(([k, v]) => [k, v.about])) })}`, '',
    'Stage each line of this short film: what happens on screen while the line is said. For each line list 0-5 actions, in the order they happen { who, verb, target, word }:',
    '- who: an actor or an animal from the catalog (other only when the line has others >= 1); target: who or what the action goes to, or a side, or leave it out.',
    '- word: the exact word of the line the action lands on (the verb\'s word: "charges", "left").',
    '- Only what the words say happens; an animal the story is about is cast as itself (the bull that charges is who: "bull").',
    '- A line that only talks gets []. An animal does only what its catalog line lists; sit and swipe are for animals only.',
    '- A cat that knocks or pushes the line\'s object off a table: { who: "cat", verb: "swipe", target: "hero" } on the pushing word.',
    '- A person holding something they hold in the line (the farmer\'s red cape) adds "with": the object\'s name ("capote"), or "hero" for the line\'s object, and "hands": 2 for a cloth, a box or anything big, else 1.',
    '- wear: what the other person is, from wear, when the story names it (an old farmer: farmer), else none.', '',
    `LINES: ${JSON.stringify(lines)}`, '',
    'Reply with JSON only: { "wear": "none", "L01": [ { "who": "lead", "verb": "wave", "target": "left", "word": "left" } ], "L02": [] }'].join('\n');
}

export function applyStage(plan, reply) {
  for (const l of plan.lines) l.stage = Array.isArray(reply?.[l.id]) ? reply[l.id] : [];
  plan.wear = reply?.wear ?? 'none';
  return plan;
}

export function actionFrames(l, words, a, fps = 30) {
  const ws = words.filter(w => w.line === l.id);
  let from = -1;
  return (l.stage || []).map(s => {
    const k = ws.findIndex((w, i) => i > from && norm(w.word) === norm(s.word)), j = k < 0 ? ws.findIndex(w => norm(w.word) === norm(s.word)) : k;
    if (j >= 0) from = j;
    return j >= 0 ? Math.round(ws[j].t0 * fps) : a + 10;
  });
}

export function spotOf(t, { at, other, hero, beasts }) {
  if (t === 'lead') return at;
  if (t === 'other') return other;
  if (t === 'hero') return hero && Math.hypot(hero[0] - at[0], hero[1] - at[1]) > HERO_NEAR ? spotOf(hero[0] < at[0] ? 'left' : 'right', { at }) : hero;
  if (t === 'left' || t === 'right') return [r2(at[0] + (t === 'left' ? -SIDE_X : SIDE_X)), r2(at[1] + SIDE_Y)];
  if (ANIMALS[t]) return beasts[t]?.pos ?? [r2(at[0] + HOME[0]), r2(at[1] + HOME[1])];
  return null;
}

const unit = v => { const L = Math.hypot(...v) || 1; return v.map(x => x / L); };
export function perchOf(hero, z, stand, lead) {
  const sx = Math.sign(lead[0] - hero[0]) || 1, dir = unit([sx * PERCH.dir[0], PERCH.dir[1]]);
  const box = [[stand.at[0] - stand.w / 2, stand.at[0] + stand.w / 2], [stand.at[1] - stand.d / 2, stand.at[1] + stand.d / 2]];
  const edge = Math.min(...[0, 1].map(k => dir[k] > 0 ? (box[k][1] - hero[k]) / dir[k] : dir[k] < 0 ? (box[k][0] - hero[k]) / dir[k] : Infinity));
  const spot = [r2(hero[0] - dir[0] * PERCH.back), r2(hero[1] - dir[1] * PERCH.back)];
  return { z: stand.h, spot, enter: [r2(Math.max(box[0][0] + 0.2, Math.min(box[0][1] - 0.2, spot[0] - sx * PERCH.enter))), spot[1]], dir: dir.map(r2), edge: r2(Math.max(0.02, edge)), hero: [hero[0], hero[1], stand.h], yaw: r2(Math.atan2(dir[0], -dir[1])), side: sx };
}
export const landAfter = (edge, z, fps = 30) => Math.round((edge / KNOCK.v + Math.sqrt(2 * z / KNOCK.g)) * fps);
function knockReact(l, frames, perch, fps) {
  const k = (l.stage || []).findIndex(q => ANIMALS[q.who]?.perch && q.verb === 'swipe');
  if (!perch || k < 0) return frames;
  const land = frames[k] + landAfter(perch.edge, perch.z, fps);
  return frames.map((f, i) => ACTORS[l.stage[i].who] && KNOCK_REACT.verbs.includes(l.stage[i].verb) && f >= frames[k] - KNOCK_REACT.before_f ? Math.max(f, land) : f);
}
const perched = me => Object.assign(me, { lifts: me.lifts || [{ f: -1e6, z: 0 }], sit: me.sit || [], swipe: me.swipe || [], face: me.face || [], knocks: me.knocks || [] });
function perchLine(s, f, row, { me, A, perch, a, b, fps, rows, points }) {
  const id = `creature_${s.who}`, at = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05;
  const settle = t => { me.face.push({ f: t + 1, yaw: perch.yaw }); me.sit.push([t + PERCH.sit_after_f, 1e6]); };
  const stand = t => { const o = me.sit.at(-1); if (o && o[1] > t) o[1] = Math.max(o[0], t); };
  const need = to => Math.max(MIN_MOVE_F, Math.round(Math.hypot(to[0] - me.pos[0], to[1] - me.pos[1]) / A.speed.walk * fps));
  const walk = (to, f0, auto, by = Infinity) => {
    const n = Math.max(MIN_MOVE_F, Math.min(need(to), by - f0)), f1 = f0 + n;
    stand(f0);
    if (!me.keys.length || me.keys.at(-1).f < f0 - 1) me.keys.push({ f: f0 - 1, p: me.pos, stop: true });
    me.keys.push({ f: f0, p: me.pos }, { f: f1, p: to, stop: true });
    if (me.lifts.at(-1).z !== perch.z) me.lifts.push({ f: f1 - PERCH.jump_f, z: me.lifts.at(-1).z }, { f: f1, z: perch.z });
    points.push(me.pos, to);
    rows.push({ ...row, ...(auto ? { verb: 'walk', target: 'hero', auto: true, f: f0 } : {}), id, span: [f0, f1], pts: [me.pos, to] });
    me.pos = to; settle(f1);
    return f1;
  };
  if (s.verb === 'walk' || s.verb === 'run') { if (!at(me.pos, perch.spot)) walk(perch.spot, Math.max(a, f - 4)); return; }
  if (!at(me.pos, perch.spot)) walk(perch.spot, Math.max(a, f - PERCH.arrive_f - need(perch.spot)), s.verb === 'swipe', f - PERCH.arrive_f);
  if (s.verb === 'sit') { if (!me.sit.length || me.sit.at(-1)[1] < f) me.sit.push([f, 1e6]); rows.push({ ...row, id, span: [f, Math.min(b, f + 30)], pts: [me.pos] }); return; }
  const K = { f, at: perch.hero, dir: perch.dir, edge: perch.edge, v: KNOCK.v }, land = f + landAfter(perch.edge, perch.z, fps);
  const to = [r2(perch.hero[0] + perch.dir[0] * (perch.edge + KNOCK.v * Math.sqrt(2 * perch.z / KNOCK.g) + KNOCK.roll)), r2(perch.hero[1] + perch.dir[1] * (perch.edge + KNOCK.v * Math.sqrt(2 * perch.z / KNOCK.g) + KNOCK.roll))];
  me.swipe.push({ f, side: perch.side }); me.knocks.push(K);
  points.push(perch.hero, to);
  rows.push({ ...row, id, span: [f + SWIPE_KEYS[0][0], land], pts: [me.pos, perch.hero], knock: K, land, landAt: to });
}

/** the nearest x to `to` at least `need` from every person's x (on along the way from `from` when it goes past), so from the front
 *  the mover neither stands in front of anyone nor behind them */
export function clearX(to, from, people, need, past = false) {
  const mid = people.reduce((s, p) => s + p[0], 0) / (people.length || 1), way = Math.sign(to[0] - from[0]) || Math.sign(to[0] - mid) || 1;
  const push = s => { let x = to[0]; for (const p of [...people].sort((p, q) => s * (p[0] - q[0]))) if (Math.abs(x - p[0]) < need) x = p[0] + s * need; return x; };
  const on = push(way), back = push(-way);
  return [r2(past || Math.abs(on - to[0]) <= Math.abs(back - to[0]) ? on : back), to[1]];
}

/** where an animal that stops at `to` stands: its own column, its body (across its way) LANE.side clear of every person's */
export function restSpot(to, from, people, A, past = false) {
  const d = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1, ux = Math.abs(to[0] - from[0]) / d, uy = Math.abs(to[1] - from[1]) / d;
  return clearX(to, from, people, ux * A.len / 2 + uy * LANE.beast / 2 + LANE.body / 2 + LANE.side, past);
}

export function blockLine(l, frames, [a, b], ctx) {
  const { at, other, hero, beasts, crowd = false, fps = 30, heroName = null, heroSize = null, heroHeld = false, heroCloth = false, propOf = () => null, heroStand = null, heroZ = 0 } = ctx, rows = [], keys = {}, points = [at], near = [], held = [];
  const perch = heroStand && hero && !heroHeld && (l.stage || []).some(q => ANIMALS[q.who]?.perch) ? perchOf(hero, heroZ, heroStand, at) : null;
  frames = knockReact(l, frames, perch, fps);
  let lead = at.slice(), moved = null;
  const put = (id, k) => (keys[id] ||= []).push(k);
  (l.stage || []).forEach((s, i) => {
    const f = Math.max(a + 2, Math.min(b - 6, frames[i])), row = { line: l.id, who: s.who, verb: s.verb, ...(s.target ? { target: s.target } : {}), word: s.word, f };
    const through = s.target === 'hero' && heroHeld;
    let tgt = through ? [r2(lead[0] - HELD_AT[0]), r2(lead[1] + HELD_AT[1])] : s.target ? spotOf(s.target, { at: s.target === 'lead' ? lead : at, other, hero, beasts }) : null;
    if (ANIMALS[s.who] && perch) { perchLine(s, f, row, { me: perched(beasts[s.who] ||= { pos: perch.enter, keys: [], charge: [], lifts: [{ f: -1e6, z: perch.z }] }), A: ANIMALS[s.who], perch, a, b, fps, rows, points }); return; }
    if (ANIMALS[s.who]) {
      const A = ANIMALS[s.who], go = ANIMAL_GO[s.verb], me = beasts[s.who] ||= { pos: [r2(at[0] + HOME[0]), r2(at[1] + HOME[1])], keys: [], charge: [] };
      const crowdX = [lead, other].filter(Boolean).reduce((s, p, _, P) => s + p[0] / P.length, 0), off = go === 'walk' && !tgt && me.keys.length;
      const lane = go === 'run' || go === 'charge' ? Math.min(...[at, other].filter(Boolean).map(p => p[1])) - LANE.front : Infinity;
      const t0 = tgt || (off ? [r2(me.pos[0] + (Math.sign(me.pos[0] - crowdX) || 1) * OFF[0]), r2(me.pos[1] + OFF[1])] : spotOf('right', { at, other, hero, beasts }));
      const from = me.pos, to0 = t0, d = Math.hypot(to0[0] - from[0], to0[1] - from[1]);
      const stop = (go === 'walk' || through) && tgt && !SIDES.includes(s.target) ? -Math.min(PAST, d) : tgt && !SIDES.includes(s.target) ? Math.min((go === 'charge' ? CLOSE : SHORT) + A.len * (go === 'charge' ? 0.25 : 0.5), d * 0.8) : 0, to = d > 1e-3 ? restSpot([r2(to0[0] - (to0[0] - from[0]) * stop / d), r2(Math.min(lane, to0[1] - (to0[1] - from[1]) * stop / d))], from, [lead, other].filter(Boolean), A, stop < 0 || (go === 'charge' && !SIDES.includes(s.target))) : from;
      const next = (l.stage || []).findIndex((q, j) => j > i && q.who === s.who), f0 = Math.max(a, f - 4), len = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const room = next < 0 ? Infinity : Math.max(0, frames[next] - 4 - 2 - f0), n = Math.max(MIN_MOVE_F, Math.min(Math.round(len / A.speed[go] * fps), Math.max(room, Math.ceil(len / A.speed.run * fps)))), f1 = Math.min(b + 30, f0 + n);
      if (!me.keys.length || me.keys.at(-1).f < f0 - 1) me.keys.push({ f: f0 - 1, p: from, stop: true });
      me.keys.push({ f: f0, p: from }, { f: f1, p: to, stop: true });
      if (go === 'charge') me.charge.push([f0, f1]);
      me.pos = to; points.push(from, to); if (tgt) near.push(tgt);
      rows.push({ ...row, id: `creature_${s.who}`, span: [f0, f1], pts: [from, to], ...(tgt ? { goal: tgt } : {}) });
      return;
    }
    const H = HUMAN[s.verb], id = s.who === 'lead' ? 'you' : s.who === 'other' ? 'p1' : 'crowd', me = s.who === 'lead' ? lead : s.who === 'other' ? other : null;
    if (id !== 'crowd' && !me) { rows.push({ ...row, skipped: `no ${s.who} in this place` }); return; }
    if (id === 'crowd' && !crowd) { rows.push({ ...row, skipped: 'no crowd in this place' }); return; }
    let props = null;
    const P = s.with === 'hero' ? (heroName ? { name: heroName, size: heroSize, cloth: heroCloth } : null) : s.with ? propOf(s.with) : null;
    if (s.with && me && !P) row.hold_skipped = `no object "${s.with}" in the catalog`;
    if (P && me) {
      const two = s.hands === 2, big = Math.max(...(P.size || [0])), heroName = P.name;
      if (big > HOLD_MAX[two ? 2 : 1]) row.hold_skipped = `${heroName} is ${big} m, over ${HOLD_MAX[two ? 2 : 1]} m for ${two ? 'two hands' : 'one hand'}`;
      else if (two && P.cloth) { props = { L: markKind(id, 'l'), R: markKind(id, 'r') }; row.hold = heroName; held.push({ name: heroName, who: id, props, cloth: true, f, pos: me.slice(), side: (tgt && me ? Math.sign(tgt[0] - me[0]) : s.target === 'left' ? -1 : 1) || 1 }); }
      else { props = { [two ? 'B' : 'R']: heldKind(heroName) }; row.hold = heroName; held.push({ name: heroName, who: id, props }); }
    }
    const f0 = Math.max(a, f - H.lead), k = { f: f0, clip: H.clip, body: 'adult', takeover: 6, ...(H.expr ? { expr: H.expr } : {}), ...(H.snap ? { ease: 'snap' } : {}) };
    if (me) {
      k.pos = me.slice();
      const side = !s.target || SIDES.includes(s.target);
      if (H.go && !tgt) tgt = spotOf(me[0] > at[0] ? 'left' : 'right', { at, other, hero, beasts });
      if (H.go && tgt) { const d = Math.hypot(tgt[0] - me[0], tgt[1] - me[1]), g = Math.min(H.go, Math.max(0, d - (side ? 0 : SHORT))); if (g > 0.3) k.to = [r2(me[0] + (tgt[0] - me[0]) * g / d), r2(me[1] + (tgt[1] - me[1]) * g / d)]; }
      if (k.to) k.to = clearX(k.to, me, [lead, other].filter(p => p && p !== me), (s.who === 'lead' && heroHeld && heroCloth ? LANE.cloth : LANE.body) / 2 + LANE.body / 2 + LANE.side);
      if (k.to && s.who === 'lead') lead = moved = k.to;
      if (!k.to) k.yaw = H.turn && tgt ? Math.round(Math.max(-H.turn, Math.min(H.turn, Math.atan2(tgt[0] - me[0], Math.max(0.3, tgt[1] - me[1] + 1.2)) * 180 / Math.PI))) : 0;
      if (k.to) points.push(k.to);
      points.push(me);
    }
    if (tgt) (k.to ? points : near).push(tgt);
    const sideOf = tgt && me ? Math.sign(tgt[0] - me[0]) || 1 : s.target === 'left' ? -1 : 1;
    const ks = me && !k.to && POSE_SETS[s.verb] ? poseKeys(s.verb, f, { pos: me, yaw: k.yaw ?? 0, side: sideOf, two: !!props && s.hands === 2, props, expr: H.expr, a, b }) : null;
    if (ks) { for (const q of ks) put(id, q); rows.push({ ...row, id, span: [ks[0].f, ks.at(-1).f] }); return; }
    if (props) k.props = props;
    put(id, k);
    rows.push({ ...row, id, span: [f0, Math.min(b, f0 + 30)], pts: [me, k.to, tgt].filter(Boolean) });
  });
  return { rows, keys, points, near, ...(moved ? { leadTo: moved } : {}), ...(held.length ? { held } : {}) };
}

const tanH = lens => 18 / lens * 9 / 16;
export function stageCam(must, y0, near = []) {
  const all = stageFit([...must, ...near], y0);
  return all.fits ? all.cam : stageFit(must, y0).cam;
}
function stageFit(points, y0) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const half = (Math.max(...xs) - Math.min(...xs)) / 2 + 0.6, lens = half > 1.4 ? STAGE_LENS[1] : STAGE_LENS[0], t = tanH(lens) * 0.85;
  const need = Math.max(...points.map(p => (Math.abs(p[0] - cx) + 0.5) / t - (p[1] - y0)));
  return { fits: need <= STAGE_D[1], cam: { pos: [r2(cx), r2(y0 - Math.max(STAGE_D[0], Math.min(STAGE_D[1], need))), 1.3], aim: [r2(cx), r2(cy), 1.1], lens } };
}

export const posAt = (ks, f) => {
  const s = [...ks].sort((p, q) => p.f - q.f);
  let k = null, n = null;
  for (const q of s) { if (q.f <= f) k = q; else { n ??= q; } }
  if (!k) return s[0]?.pos ?? null;
  if (k.to) { const d = Math.hypot(k.to[0] - k.pos[0], k.to[1] - k.pos[1]), n0 = PACE_F[k.clip] ? d / PACE_F[k.clip] : Math.max(1, (n?.f ?? k.f + 60) - k.f), u = Math.max(0, Math.min(1, (f - k.f) / n0)); return [k.pos[0] + (k.to[0] - k.pos[0]) * u, k.pos[1] + (k.to[1] - k.pos[1]) * u]; }
  return k.pos;
};

export function inShot(c, pts, px = [9, 16]) {
  const cam = { pos: c.pos, target: c.aim, fov: 2 * Math.atan(18 / c.lens) * 180 / Math.PI };
  return pts.every(p => [0.1, 1.6].every(z => { const q = project(cam, px, [p[0], p[1], z]); return q && q[0] >= IN.u[0] && q[0] <= IN.u[1] && q[1] >= IN.v[0] && q[1] <= IN.v[1]; }));
}

export function stageGate(data, rows, px = [9, 16]) {
  const out = [], warnings = [];
  for (const r of rows) {
    if (r.skipped) { warnings.push(`${r.line} ${r.who} ${r.verb}: ${r.skipped}`); out.push(r); continue; }
    if (r.hold_skipped) warnings.push(`${r.line} ${r.who} ${r.verb}: not held, ${r.hold_skipped}`);
    const D = data.find(d => r.f >= d.frames[0] && r.f <= d.frames[1]);
    if (!D) continue;
    const cams = new Map((D.direct || []).map(e => [e.at.f, e.cam])), ids = r.id === 'crowd' ? Object.keys(D.anim || {}).filter(i => /^x\d+[wk]\d+$/.test(i)) : [r.id];
    const pts = f => ids.map(id => {
      if (id.startsWith('creature_')) { const m = D.make?.[id]; const p = m && pathAt(m.keys, f); return p && { p, h: ANIMALS[m.species].h, w: ANIMALS[m.species].len, z: liftAt(m.lift, f) }; }
      const p = D.anim?.[id] && posAt(D.anim[id], f); return p && { p, h: 1.7, w: 0.6 };
    }).filter(Boolean);
    let seen = 0, n = 0, cover = 0, onWord = false, crowdSeen = null;
    for (let f = r.span[0]; f <= r.span[1]; f += 2) {
      const c = cams.get(f); if (!c) continue;
      const cam = { pos: c.pos, target: c.aim, fov: 2 * Math.atan(18 / c.lens) * 180 / Math.PI }, P = pts(f);
      n++;
      const ins = P.map(({ p, h, w, z = 0 }) => { const q = project(cam, px, [p[0], p[1], z + h / 2]); const a = project(cam, px, [p[0] - w / 2, p[1], z]), b = project(cam, px, [p[0] + w / 2, p[1], z + h]);
        if (a && b) cover = Math.max(cover, Math.abs(b[0] - a[0]) * Math.abs(b[1] - a[1]));
        return q && q[0] >= IN.u[0] && q[0] <= IN.u[1] && q[1] >= IN.v[0] && q[1] <= IN.v[1]; });
      const any = ins.some(Boolean); if (any) seen++;
      if (Math.abs(f - r.f) <= 1 || (r.f - r.span[0]) % 2 && Math.abs(f - r.f) <= 2) { onWord ||= any; if (r.id === 'crowd' && ins.length) crowdSeen = Math.max(crowdSeen ?? 0, ins.filter(Boolean).length / ins.length); }
    }
    const row = { ...r, in_frame: n ? r2(seen / n) : 0, on_word: onWord, cover: r2(cover), ...(crowdSeen != null ? { crowd_seen: r2(crowdSeen) } : {}) };
    out.push(row);
    if (!r.auto && (!onWord || row.in_frame < IN.share)) warnings.push(`${r.line} ${r.who} ${r.verb} on "${r.word}" (f${r.f}): out of frame (${Math.round(row.in_frame * 100)} % of its frames in view${onWord ? '' : ', not on its word'})`);
    if (row.crowd_seen != null && row.crowd_seen < IN.crowd) warnings.push(`${r.line} crowd ${r.verb} on "${r.word}": ${Math.round(row.crowd_seen * 100)} % of the crowd in frame, under ${Math.round(IN.crowd * 100)} %`);
    if (row.cover > IN.cover) warnings.push(`${r.line} ${r.who} ${r.verb}: covers ${Math.round(row.cover * 100)} % of the frame`);
  }
  return { rows: out, warnings };
}

