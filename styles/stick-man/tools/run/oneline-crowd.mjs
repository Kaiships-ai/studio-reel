// The crowd and dress layers of oneline.mjs: each script place's crew (who works or waits there, and what stands about it),
// picked once by the model from closed lists, then the extras and the dressing of that place's acts built from it.
//   place.crew = { jobs: [{ role, does: 'watch'|'work', n }], dress: [<identity-card id>], why }
//   node styles/stick-man/tools/run/oneline-crowd.mjs pick <script.json> --out <script.json>   the crew picked ahead (a machine
//   with no model login runs the film from that file: oneline.mjs keeps a crew that holds)
import { ROLE_NAMES, ROLE_ABOUT, ROLES } from '#kit/templates/pantry.js';
import { propNames } from '#kit/props/catalog.js';
import { belongsTo } from '#kit/templates/dressing.js';
import { project } from '../gates/lib/pictures.mjs';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { placeEras } from './oneline-places.mjs';

export const DOES = ['watch', 'work'];
export const JOB_MAX = { watch: 8, work: 3 };
export const DRESS_N = [3, 8];
export const DENSITY = 0.5;
export const BANDS = { carry: 'fore', furniture: 'mid', large: 'back' };
const ON_WALL = /\b(wall|mounted|hung|hanging|ceiling)\b/i;
const r2 = v => +v.toFixed(2);
const IDENTITY = fileURLToPath(new URL('../../stations/identity.json', import.meta.url));
export const loadCards = () => JSON.parse(fs.readFileSync(IDENTITY, 'utf8')).cards;

/** a null era (eraOf has no answer: Roman, Victorian, the 1990s, cyberpunk) gets no rows, as station 4 holds it */
export function dressRows(era, cards = loadCards()) {
  if (!era) return [];
  const have = new Set(propNames());
  return Object.entries(cards).filter(([id, c]) => BANDS[c.size] && !c.film && have.has(id) && !ON_WALL.test(c.is) && c.era.includes(era))
    .map(([id, c]) => ({ id, is: c.is, band: BANDS[c.size] }));
}

export function crewPrompt(places, rowsOf, actsOf = () => []) {
  const lists = {}, listOf = new Map();
  for (const p of places) { const L = JSON.stringify(Object.fromEntries(rowsOf(p).map(r => [r.id, r.is])));
    const k = Object.keys(lists).find(x => lists[x] === L) ?? String.fromCharCode(65 + Object.keys(lists).length); lists[k] = L; listOf.set(p, k); }
  const shape = { places: [{ id: places[0].id, jobs: [{ role: ROLE_NAMES[0], does: 'watch', n: 4 }], dress: ['<id>', '<id>', '<id>'], why: 'one short line' }] };
  return [
    'Each place below is where a line of a short film happens. Fill it the way the real place is: the people who are there doing its job, and the things that stand about it.',
    `Per place: jobs = 0-3 rows { role, does, n }: role from roles; does "watch" (an audience, onlookers, customers: they face the action) or "work" (staff doing the place's job: they go about it); n how many (watch 1-${JOB_MAX.watch}, work 1-${JOB_MAX.work}). An empty place a story needs empty gets []. dress = ${DRESS_N[0]}-${DRESS_N[1]} different ids from that place's own list, things a viewer expects to see standing about there (on the ground, in the open or by the walls); a place whose list is empty gets dress []. why = one line.`,
    `roles: ${JSON.stringify(ROLE_ABOUT)}`,
    ...Object.entries(lists).map(([k, L]) => `list ${k}: ${L}`),
    ...places.map(p => `place ${p.id}: ${p.what} (era: ${p.era}; palette ${p.palette.join(' ')}). Its list: ${listOf.get(p)}${actsOf(p).length ? `. The crowd here: ${actsOf(p).join(', ')}, so it has watchers` : ''}`),
    `Reply with one JSON object only, this shape: ${JSON.stringify(shape)}`,
  ].join('\n\n');
}

export function crewFaults(p, crew, rows, acts = []) {
  const at = `place ${p.id}`, E = [], ids = new Set(rows.map(r => r.id));
  if (!crew || typeof crew !== 'object') return [`${at}: no crew`];
  if (acts.length && Array.isArray(crew.jobs) && !crew.jobs.some(j => j?.does === 'watch')) E.push(`${at}: the script has the crowd ${acts.join(', ')} here, so it needs a watch row`);
  if (!Array.isArray(crew.jobs) || crew.jobs.length > 3) E.push(`${at}: jobs must be 0-3 rows`);
  else crew.jobs.forEach((j, i) => {
    if (!ROLE_NAMES.includes(j?.role)) E.push(`${at} job ${i + 1}: role "${j?.role}" is not one of ${ROLE_NAMES.join(', ')}`);
    if (!DOES.includes(j?.does)) E.push(`${at} job ${i + 1}: does "${j?.does}" is not watch or work`);
    else if (!Number.isInteger(j.n) || j.n < 1 || j.n > JOB_MAX[j.does]) E.push(`${at} job ${i + 1}: n must be 1-${JOB_MAX[j.does]} for ${j.does}`);
  });
  const [lo, hi] = rows.length ? DRESS_N : [0, 0];
  if (!Array.isArray(crew.dress) || crew.dress.length < lo || crew.dress.length > hi || new Set(crew.dress).size !== crew.dress.length) E.push(`${at}: dress must be ${rows.length ? `${lo}-${hi} different ids` : 'empty (its era has no list)'}`);
  else for (const d of crew.dress) if (!ids.has(d)) E.push(`${at}: dress "${d}" is not in its list (a carded pantry row of its era that stands on the floor)`);
  return E;
}

/** the dressing a place may be given: its set's (stations/places.mjs resolvePlace) when the place has one, else its era's */
export const placeRows = (p, era, cards) => { const rows = dressRows(era, cards); if (!p.set) return rows;
  const ok = belongsTo({ world: p.set.world, words: p.set.place?.words, what: p.what }); return rows.filter(r => ok.has(r.id)); };

export const CREW_MODEL = 'sonnet';
/** never throws: a place with no crew that holds gets no crowd and no dress, and is named in `skipped` */
export function pickCrew(plan, ask, eras, { cards = loadCards(), cache = null } = {}) {
  const actsOf = p => (plan.lines || []).filter(l => l.world === p.id).flatMap(l => (l.stage || []).filter(s => s?.who === 'crowd').map(s => `${s.verb}s on "${s.word}"`));
  const rowsOf = p => placeRows(p, eras[p.id], cards), need = plan.places.filter(p => crewFaults(p, p.crew, rowsOf(p), actsOf(p)).length);
  if (!need.length) return { asked: 0 };
  const P = crewPrompt(need, rowsOf, actsOf), crewIn = (got, p) => got.get(p.id) && { jobs: got.get(p.id).jobs, dress: got.get(p.id).dress };
  const read = reply => {
    let J; try { J = JSON.parse(String(reply).replace(/^```(json)?\s*|```\s*$/g, '')); } catch (e) { return { got: new Map(), faults: [`the reply is not JSON: ${e.message}`] }; }
    const got = new Map((Array.isArray(J?.places) ? J.places : []).map(x => [x?.id, x]));
    return { got, faults: need.flatMap(p => crewFaults(p, crewIn(got, p), rowsOf(p), actsOf(p))) };
  };
  const file = cache && path.join(cache, `${crypto.createHash('sha256').update(`${CREW_MODEL}\n${P}`).digest('hex')}.json`);
  let r = file && fs.existsSync(file) ? read(fs.readFileSync(file, 'utf8')) : null, asked = 0, failed = null;
  if (r?.faults.length) r = null;
  const cached = !!r;
  if (!cached) try {
    let reply = ask(P); asked = 1; r = read(reply);
    if (r.faults.length) { reply = ask(`${P}\n\nYour last reply:\n${reply}\n\nIt has these faults; fix every one and reply with the whole JSON again:\n- ${r.faults.join('\n- ')}`); asked = 2; r = read(reply); }
    if (file && !r.faults.length) { fs.mkdirSync(cache, { recursive: true }); fs.writeFileSync(file, JSON.stringify({ places: need.map(p => ({ id: p.id, ...r.got.get(p.id) })) }) + '\n'); }
  } catch (e) { failed = `the crew call failed: ${String(e.message || e).slice(0, 400)}`; }
  const skipped = [];
  for (const p of need) {
    const g = r?.got.get(p.id);
    if (!g || crewFaults(p, crewIn(r.got, p), rowsOf(p), actsOf(p)).length) { skipped.push(p.id); continue; }
    p.crew = { jobs: g.jobs, dress: g.dress, why: String(g.why || '') };
  }
  return { asked, ...(cached ? { cached } : {}), ...(skipped.length ? { skipped, why: failed || r.faults.join('; ') } : {}) };
}

export function dressList(crew, cards = loadCards()) {
  const L = { fore: [], mid: [], back: [] };
  for (const id of crew.dress) L[BANDS[cards[id].size]].push(id);
  L.mid = L.mid.length ? L.mid : L.back;
  L.back = L.back.length ? L.back : L.mid;
  return L;
}

// the extras' spots, from the lead's line (y -0.6): the watchers in two rows behind (they stay out from straight behind the
// lead's head, nearest first so the close shots hold some), the workers at either end of the act, side on
export const WATCH_ROWS = [2.8, 3.5], WATCH_STEP = 0.9, WATCH_CLEAR = 0.7, WATCH_SPAN = 3.2, WORK_AT = [2.4, 1.6];
/** the act's people from its place's crew: [{ id, role, does, at, yaw }]; span: the lead's x range; keep: [[x, y, r]] spots to leave free */
export function crowdSpots(crew, prefix, { span, keep = [], density = DENSITY }) {
  const n = does => Math.round(density * Math.min(JOB_MAX[does], crew.jobs.filter(j => j.does === does).reduce((s, j) => s + j.n, 0)));
  const roles = does => crew.jobs.filter(j => j.does === does).flatMap(j => Array(j.n).fill(j.role));
  const free = (x, y) => keep.every(([kx, ky, kr]) => Math.hypot(x - kx, y - ky) > kr + 0.5);
  const mid = (span[0] + span[1]) / 2, out = [];
  const spots = [];
  WATCH_ROWS.forEach((y, row) => { for (let x = span[0] - WATCH_SPAN + row * WATCH_STEP / 2; x <= span[1] + WATCH_SPAN; x += WATCH_STEP) {
    const behind = x > span[0] - WATCH_CLEAR && x < span[1] + WATCH_CLEAR;
    if (!behind && free(x, y)) spots.push([r2(x), y]); } });
  spots.sort((a, b) => Math.abs(a[0] - mid) - Math.abs(b[0] - mid) || a[1] - b[1] || a[0] - b[0]);
  const watch = roles('watch');
  spots.slice(0, n('watch')).forEach(([x, y], k) => out.push({ id: `${prefix}w${k + 1}`, role: watch[k % watch.length], does: 'watch', at: [x, y],
    yaw: Math.round(Math.max(-35, Math.min(35, Math.atan2(mid - x, y + 0.6) * 180 / Math.PI))) }));
  const work = roles('work');
  for (let k = 0, tries = 0; k < n('work') && tries < 12; tries++) {
    const side = tries % 2 ? 1 : -1, x = r2((side > 0 ? span[1] : span[0]) + side * (WORK_AT[0] + 0.9 * Math.floor(tries / 2))), y = WORK_AT[1];
    if (!free(x, y)) continue;
    out.push({ id: `${prefix}k${k + 1}`, role: work[k % work.length], does: 'work', at: [x, y], yaw: side * 80 }); k++;
  }
  return out;
}

const WATCH_IDLE = [['Idle_Stand_Loop', 'neutral'], ['Gest_Talk_Loop', 'happy'], ['Idle_LookAround_Loop', 'neutral']];
const WORK_BUSY = ['Idle_LookAround_Loop', 'Gest_Point_Once', 'Gest_Talk_Loop'];
const CALM = new Set(['neutral', 'happy']);
/** a person's keys over the act's lines: lines [{ id, expr }], LF { id: [a, b] }, reactTo (oneline-plan.mjs) */
export function crowdKeys(q, k, lines, LF, reactTo) {
  return lines.map((l, i) => {
    let clip, expr;
    if (q.does === 'work') [clip, expr] = [WORK_BUSY[(i + k) % WORK_BUSY.length], 'neutral'];
    else if (k % 3 === 0) { [clip, expr] = reactTo(l.expr); if (!CALM.has(expr)) expr = 'neutral'; }
    else [clip, expr] = WATCH_IDLE[(k + i) % WATCH_IDLE.length];
    return { f: LF[l.id][0] + (i ? 4 * (k % 4) : 0), clip, body: 'adult', pos: q.at, yaw: q.yaw, expr };
  });
}

/** the crowd's looks: { id: { name, role, look, clips, swap? } }, each the first look of its role (then everyman, neighbour) whose
 *  every clip, or a stand-in, the fits table holds, one no other extra wears when there is one */
export function crowdCast(entries, roleOf, standIns) {
  const out = {}, used = new Set();
  for (const [id, keys] of entries) {
    const need = [...new Set(keys.map(q => q.clip))].sort();
    const fits = [...ROLES[roleOf[id]], ...ROLES.everyman, ...ROLES.neighbour].map(L => [L, standIns(L, need)]).filter(([, m]) => m);
    const [look, swap] = fits.find(([L]) => !used.has(JSON.stringify(L))) || fits[0] || [];
    if (!look) throw new Error(`crowd layer: no look of ${roleOf[id]}, everyman or neighbour fits ${id}'s clips (${need.join(', ')}) in kit/compat.json`);
    used.add(JSON.stringify(look));
    const sw = Object.fromEntries(Object.entries(swap).filter(([c, s]) => c !== s));
    out[id] = { name: `PANTRY_${id.toUpperCase()}`, role: roleOf[id], look, clips: [...new Set(need.map(c => swap[c]))].sort(), ...(Object.keys(sw).length ? { swap: sw } : {}) };
  }
  return out;
}

export const SEEN_F = 15;
export const isExtra = id => /^x\d+[wk]\d+$/.test(id);
const PX = [9, 16];
const inFrame = (cam, P) => { const p = project({ pos: cam.pos, target: cam.aim, fov: 2 * Math.atan(18 / cam.lens) * 180 / Math.PI }, PX, P); return !!p && p[0] > 0.02 && p[0] < 0.98 && p[1] > 0.02 && p[1] < 0.98; };
/** per line of a place: { line, place, extras, seen (frames with an extra in frame), dress, source } and the warnings; LF { id: [a, b] } */
export function crowdReport(plan, data, LF) {
  const rows = [], warnings = [], placeOf = id => plan.places?.find(p => p.id === id);
  for (const A of data.flatMap(d => d.acts || [d])) {
    const p = placeOf(A.name), jobs = p?.crew?.jobs?.length > 0, ex = Object.keys(A.cast).filter(isExtra), list = A.setOpts?.dense?.list;
    const dress = list ? [...new Set([...list.fore, ...list.mid, ...list.back])] : [];
    const own = !!p?.crew && dress.length > 0 && dress.every(d => p.crew.dress.includes(d));
    if (p?.crew?.dress.length && !own) warnings.push(`${A.name}: the dressing is not the place's own list (${dress.length ? dress.join(', ') : "the world class's fixed list"})`);
    for (const id of A.lines) {
      const at = q => [q.pos[0], q.pos[1], 1.0], [a, b] = LF[id];
      let seen = 0;
      for (const e of A.direct) { const f = e.at.f; if (f < a || f >= b) continue;
        if (ex.some(x => { const k = lastKey(A.anim[x], f); return k && inFrame(e.cam, at(k)); })) seen++; }
      rows.push({ line: id, place: A.name, extras: ex.length, seen, dress, source: own ? 'crew' : list ? 'other' : 'none' });
      if (jobs && seen < SEEN_F) warnings.push(`${id} (${A.name}): its place has jobs but ${seen ? `an extra shows only ${seen} frames` : 'no extra is ever in frame'} (wants ${SEEN_F})`);
    }
  }
  return { rows, warnings };
}
const lastKey = (keys = [], f) => keys.filter(q => q.f <= f).at(-1) || keys[0];

function claudeAsk(text, log) {
  const r = spawnSync('claude', ['-p', '--model', 'sonnet', '--effort', 'low', '--output-format', 'json', '--tools', '', '--system-prompt', 'You dress film sets and cast their extras. Reply with one JSON object only.',
    '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', text], { cwd: os.tmpdir(), encoding: 'utf8', timeout: 240000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 << 20 });
  if (r.error || r.status) throw new Error(`claude -p: ${r.error?.message || r.stderr?.slice(-400)} (exit ${r.status})`);
  const J = JSON.parse(r.stdout); if (J.is_error) throw new Error(`claude -p: ${J.result}`);
  log.push({ cost_usd: J.total_cost_usd, model: Object.keys(J.modelUsage || {})[0] }); return J.result;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, src, flag, out] = process.argv.slice(2);
  if (cmd !== 'pick' || !src || flag !== '--out' || !out) { console.error('usage: oneline-crowd.mjs pick <script.json> --out <script.json>'); process.exit(2); }
  const S = JSON.parse(fs.readFileSync(src, 'utf8')), calls = [];
  const r = pickCrew(S, t => claudeAsk(t, calls), await placeEras(S));
  fs.writeFileSync(out, JSON.stringify(S, null, 1) + '\n');
  console.log(JSON.stringify({ ...r, calls, usd: +calls.reduce((s, c) => s + (c.cost_usd || 0), 0).toFixed(4) }));
  if (r.skipped) process.exit(1);
}
