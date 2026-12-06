#!/usr/bin/env node
// Which kit parts go together (kit/compat.json), measured and enforced. Headless: the kit's own measures (test/unit/wardrobe-measure.mjs,
// bodylife.mjs) with the limits frozen in kit/compat-limits.json; no render.
//   node …/fits.mjs films/<slug>                        every pair the film lists has a usable row in the table, else exit 1
//   node …/fits.mjs films/<slug> --measure              first measures the pairs that have none and writes their rows
//                          --measure --all             every clip of the body for every person in the film, listed or not
//   node …/fits.mjs --person '{"body":"elder","outfit":["shirt:office","cardigan"],"girth":1}' [--clips A,B]     measures one person (every clip of
//                                                       the body without --clips) and writes the rows
//   node …/fits.mjs --kinds                             the kinds that are not clips (faces, marks, outfits, hand props; lights stay untested)
//   node …/fits.mjs --hair [side,crop] [--clips A,B]    the toon hair styles through every adult clip (fits_kinds.mjs hairs(): hair|<style>|<clip>, each row stamped `inputs` with test/unit/hair-stamp.mjs hairStamps(): what the measure read for it)
//   node …/fits.mjs --hair --shard k/n                   one of n parts of the adult clips (every n-th from the k-th): run the parts in one checkout one after another, each merging its rows into that kit/compat.json (no merge across machines); prints rows done of 550;
//                                                       a second --hair while one runs in this checkout exits 2 (a pid file in the OS temp dir, hairLock(); a dead pid's file is taken over)
//   node …/fits.mjs --restamp                           only the hair rows' stamps, recomputed from what the measure reads today (~30 s), after each stale
//                                                       style's four deepest rows are measured again (~3 min) and read as stored; refuses (exit 1) when one does not; never a verdict or a number
//   node …/fits.mjs --hands [baby,tin]                  the hand props only (fits_kinds.mjs hands(): each pose a film holds them in)
//   --table <file>  another table   --no-controls  (only with --table) skip the known-bad and known-good pairs a writing run starts with
// What a film lists: each clip key in an act's `anim`, and a `clips` list on a cast entry (['Idle_Stand_Loop', …]): a film that bakes its
// clips into keys with no name has to declare them there. Whose body, girth and costume: the film's own reels, each loaded as its own page.
// A run only adds rows or makes one stricter (merge). `fail` is never written: a red pair is `blocked`, with its number.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { pathToFileURL, fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process'; import os from 'node:os';
import { ROOT, run } from '../../../../kit/env.mjs';
import { personKey, pair, table as tableOf, measured, shapeOf, FACE_BODIES, USABLE, VERDICTS } from '#kit/cast/compat.js';
import { UNSAFE, unsafePair, HANGS, hangs, clipId } from '#kit/cast/clothsafe.js';
import { expand } from '#kit/cast/jobs.js';
import { sortWords } from '#engine/figure/outfit.js';

const SELF = fileURLToPath(import.meta.url), KIT = path.join(ROOT, 'styles/stick-man/kit'), LIMITS_FILE = path.join(KIT, 'compat-limits.json');
export const TABLE = path.join(KIT, 'compat.json'), LIMITS = JSON.parse(fs.readFileSync(LIMITS_FILE, 'utf8'));
// a hand row's limit: handgrip's, frozen in its own file (kit/compat-limits.json stays as measured: editing it makes every row stale)
export const { GAP_CM } = JSON.parse(fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/gates/handgrip.limits.json'), 'utf8'));
// a hair row's limit: the hair-in-body measure's own (test/unit/hair-measure.mjs HAIR_IN_MM, frozen 26/11), read from its source (it loads the rig)
export const HAIR_IN_MM = +(/export const HAIR_IN_MM = ([\d.]+)/.exec(fs.readFileSync(path.join(ROOT, 'test/unit/hair-measure.mjs'), 'utf8'))?.[1] ?? 4);
export const limitsSha = () => crypto.createHash('sha256').update(fs.readFileSync(LIMITS_FILE)).digest('hex').slice(0, 16);
const L = LIMITS.clip, TRIM = 'mm of a trim in an arm', BAKED_F = 15, MARK = '@@fits@@';

// ------------------------------------------------------------------ what a film lists
// the error a render gives for a costume string that reaches the kit's dresser and that no dresser takes (a preset no job
// names among them), or null
export const costumeFault = cat => it => { try { sortWords([it], cat); return null; } catch (e) { return e.message; } };
// a costume string the film's own HOOKS.costume wrapper keeps from the kit's dresser is the film's layer, not a garment the
// table measured: the wrappers run on a stand-in figure with a catalog that only records what reaches the kit (the strings
// it returns: a wrapper may hand the kit another string for its own)
const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any, construct: () => any });
export function reachesKit(HOOKS, it) {
  const kit = HOOKS.catalog, seen = [];
  HOOKS.catalog = { dressers: [{ name: 'probe', takes: x => { seen.push(String(x)); return true; }, put() {} }] };
  try { HOOKS.costume(any, [it], any); } catch { /* (it reached for a real figure: its own layer) */ } finally { HOOKS.catalog = kit; }
  return seen;
}
// one reel as its own page, in this process: { people: [{ who, spec, person, faceAge, clips, baked }] }
async function readReel(dir, reel) {
  const page = path.join(path.relative(ROOT, dir), path.dirname(reel)); globalThis.location = new URL(`http://localhost/?film=${encodeURIComponent(page).replaceAll('%2F', '/')}`);
  const { loadReel } = await import('#tools/render/reel_load.mjs'), { HOOKS, SPECS } = await import('#engine/play.js'), { CATALOG } = await import('#kit/cast/catalog.js'), { castSpec } = await import('#kit/cast/castspecs.js');
  const { EXPRESSIONS, marksOf } = await import('#engine/expressions.js'), { getClip } = await import('#motion-lib/index.js');
  const faultOf = costumeFault(CATALOG);
  const R = await loadReel(dir, reel), acts = R?.acts || [R]; if (!acts.every(a => a && typeof a === 'object' && a.cast)) throw new Error('no cast in this reel');
  const people = [];
  for (const a of acts) for (const [who, c] of Object.entries(a.cast)) {
    const s = castSpec(SPECS, c.spec); if (!s) throw new Error(`${who}: unknown cast spec ${c.spec}`);
    const listed = [].concat(c.costume ?? s.costume ?? []).map(String).flatMap(it => { const kit = reachesKit(HOOKS, it); return kit.length ? kit : [`film:${it}`]; }), faults = listed.map(it => (it.startsWith('film:') ? null : faultOf(it)));
    const outfit = listed.filter((_, i) => !faults[i]), costume = faults.filter(Boolean);
    const keys = a.anim?.[who] || [], clips = [...keys.filter(k => k.clip).map(k => ({ clip: k.clip, body: k.body || 'adult', at: `f${k.f}` })), ...(c.clips || []).map(x => ({ body: s.motionBody || 'adult', ...(typeof x === 'string' ? { clip: x } : x), at: 'clips' }))];
    const bare = keys.filter(k => !k.clip).map(k => k.f).sort((x, y) => x - y); let baked = 0; for (let i = 1, n = 1; i < bare.length; i++) { n = bare[i] - bare[i - 1] <= 2 ? n + 1 : 1; baked = Math.max(baked, n); }
    // what a film that skips film.js asks too: its hand props (pose keys x_hp<L|R|B|H>_<kind>), its marks (a beat's mark:, a feeling's own)
    const props = [...new Set(keys.flatMap(k => Object.keys(k).filter(n => /^x_hp[LRBH]_\w+$/.test(n) && k[n] > 0.5).map(n => n.slice(6))))];
    const feel = e => (e && EXPRESSIONS[e] ? marksOf(EXPRESSIONS[e]) : []), mine = (a.beats || []).filter(b => b.who === who);
    const marks = [...new Set([...mine.flatMap(b => [...(b.mark ? [b.mark] : []), ...feel(b.expr)]), ...keys.flatMap(k => feel(k.expr))].map(m => [].concat(m)[0]))];
    const seated = clips.some(x => { try { const C = getClip(x.clip, x.body); return [C.base, C.end].includes('SIT'); } catch { return false; } });
    people.push({ who, spec: c.spec, act: a.name || a.set || 'act', person: { body: s.motionBody || 'adult', girth: s.girth, scale: s.scale, headScale: s.headScale, legScale: s.legScale, outfit }, faceAge: c.faceAge ?? s.faceAge ?? null, clips, baked: c.clips || baked < BAKED_F ? 0 : baked, keys: keys.length, props, marks, seated, noHair: !!s.noHair, costume, hair: [].concat(s.hair || []).map(h => h?.hairStyle).filter(h => typeof h === 'string') });
  }
  return { people };
}
const reelsIn = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? (/^(review|node_modules|frames|\..*)$/.test(e.name) ? [] : reelsIn(path.join(dir, e.name)).map(f => path.join(e.name, f))) : /^reel2?\.js$/.test(e.name) ? [e.name] : [])).sort();
export function readFilm(dir) {
  const people = [], errors = [], reels = reelsIn(dir); if (!reels.length) errors.push('no reel.js under this folder');
  for (const reel of reels) { const r = run('node', [SELF, '--read', dir, reel], { capture: true }), i = r.stdout.lastIndexOf(MARK); if (r.status || i < 0) { errors.push(`${reel}: cannot load: ${(r.stderr.match(/^\s*\w*Error: .*$/m)?.[0] || r.stderr || 'no data').trim().slice(0, 300)}`); continue; }
    const R = JSON.parse(r.stdout.slice(i + MARK.length)); if (R.error) errors.push(`${reel}: cannot load: ${R.error}`); else for (const p of R.people) people.push({ reel, ...p, key: personKey(p.person) }); }
  return { people, errors, reels };
}

// ------------------------------------------------------------------ the gate
// what is wrong with the table itself, whatever the film
export function tableFaults(T, sha = limitsSha()) {
  const out = [], seen = new Set(); if (T.limits !== sha) out.push(`the table's limits (${T.limits}) are not kit/compat-limits.json (${sha})`);
  for (const r of T.rows) {
    const bad = s => out.push(`${r.pair}: ${s}`); if (seen.has(r.pair)) bad('in the table twice'); seen.add(r.pair); if (!VERDICTS.includes(r.verdict)) { bad(`verdict "${r.verdict}" is not one of the table's (a fail is written as blocked)`); continue; }
    const [kind, who, clip] = r.pair.split('|'), use = USABLE.includes(r.verdict); if (use && typeof r.number !== 'number') bad(`${r.verdict} with no number`);
    if (kind === 'clip') {
      if (r.verdict === 'pass' && (r.bad !== 0 || r.number > L.ARM_MM)) bad(`pass, but it measured ${r.number} ${r.unit}, ${r.bad} bad frames`);
      if (r.verdict === 'accepted') { const a = LIMITS.accepted.clips[clip]; if (!a || a.body !== who.split('/')[0] || r.number > a.cm || r.bad > a.frames) bad(`accepted, and the frozen limits accept no such pair (${r.number} ${r.unit}, ${r.bad} frames)`); }
      if (use && UNSAFE[clip] && who.split('/')[2].split('+').some(g => HANGS.includes(g.split(':')[0]))) bad(`${r.verdict}, but kit/cast/clothsafe.js says: ${UNSAFE[clip].why}`);
      const [b, g, w] = who.split('/'), known = use && unsafePair({ body: b, girth: +g.slice(1).split(',')[0], outfit: w === 'plain' ? [] : w.split('+') }, clip); if (known) bad(`${r.verdict}, but it is in UNSAFE_PAIRS of kit/cast/clothsafe.js: ${known.why}`);
    } else if (r.verdict === 'accepted') bad('accepted, and only a clip can be accepted (limits.accepted)');
    else if (kind === 'mark' && use && r.number > LIMITS.mark.cover) bad(`${r.verdict} with ${r.number} ${r.unit}`);
    else if (kind === 'face' && use && (!LIMITS.face.approved.includes(who) || !(FACE_BODIES[who] || []).includes(clip))) bad(`${r.verdict}, but Kai has not approved the ${who} face on the ${clip} body`);
    else if (kind === 'outfit' && use && (r.bad !== 0 || r.number > LIMITS.outfit.TRIM_MM)) bad(`${r.verdict}, but it measured ${r.number} ${r.unit}, ${r.bad} pieces off`);
    else if (kind === 'hair' && use && (r.bad !== 0 || r.number > HAIR_IN_MM)) bad(`${r.verdict}, but it measured ${r.number} ${r.unit} (HAIR_IN_MM ${HAIR_IN_MM})`);
    else if (kind === 'hand' && use && (r.bad !== 0 || r.number > GAP_CM)) bad(`${r.verdict}, but it measured ${r.number} ${r.unit}, ${r.bad} frames over (handgrip.limits.json GAP_CM ${GAP_CM})`);
  }
  return out;
}
// film: readFilm's; T: a table (compat.js table()) -> { problems, pairs: [{ pair, row, who }] }
export function checkFilm(film, T) {
  const problems = [...film.errors], pairs = new Map(), say = (p, s) => problems.push(`${p.reel} ${p.who} (${p.key}): ${s}`);
  for (const p of film.people) {
    if (!p.clips.length || p.baked) say(p, `names no clip${p.baked ? ` for ${p.baked} baked frames` : ''}: keys with no clip name cannot be looked up, declare them in the entry's clips: [...] (untested)`);
    for (const c of p.clips) {
      if (c.body !== p.person.body) say(p, `blocked: ${clipId(c.clip)} at ${c.at} is the ${c.body} clip on ${/^[aeiou]/.test(p.person.body) ? 'an' : 'a'} ${p.person.body} body`);
      const q = pair('clip', p.key, c.clip); if (!pairs.has(q)) pairs.set(q, { pair: q, clip: clipId(c.clip), person: p.person, row: T.lookup(q), by: p });
    }
    for (const e of p.costume || []) say(p, e);
    if (p.noHair) say(p, 'no hair: person() has an empty hair list and no cap or hat; give hair that fits the age and role, or declare bald: true');
    const ask = q => { if (!pairs.has(q)) pairs.set(q, { pair: q, row: T.lookup(q), by: p }); };
    if (p.faceAge) ask(pair('face', p.faceAge, p.person.body));
    const hats = expand(p.person.outfit.filter(it => !String(it).startsWith('film:'))).map(shapeOf).filter(g => /^(cap|hat):/.test(g));
    for (const h of hats) for (const m of p.marks || []) ask(pair('mark', `bold:${m}`, h));
    if (p.person.body === 'adult') for (const h of p.hair || []) for (const c of p.clips) ask(pair('hair', h, c.clip));
    for (const k of p.props || []) for (const at of ['hand', ...(p.seated ? ['seat'] : [])]) ask(pair('hand', k, p.person.body, at));
  }
  for (const { pair: q, row: r, by } of pairs.values()) if (!USABLE.includes(r.verdict)) say(by, `${r.verdict}: ${q}${r.number != null ? `: ${r.number} ${r.unit}` : ''}${r.why ? ` (${r.why})` : ''}`);
  if (![...pairs.values()].some(p => p.clip)) problems.push('no pair: the film lists no (person, clip) at all');
  return { problems, pairs: [...pairs.values()] };
}

// ------------------------------------------------------------------ measuring
let M_, G_; const measureKit = async () => (M_ ||= await import('../../../../test/unit/wardrobe-measure.mjs'), G_ ||= await import('./motionlib.mjs'), { M: M_, G: G_, lib: await import('#motion-lib/index.js') });
const COPY = new Map();
// why a clip record on this body is the adult's performance, or null
export async function copyOf(C, body) {
  if (body === 'adult') return null; if (C.body !== body) return { why: 'the shared or adult clip played on this body', shape: 0 };
  const { G } = await measureKit(); if (!COPY.has(C)) COPY.set(C, (await G.bodyFails(C)).filter(x => /'s shape/.test(x))); const f = COPY.get(C); return f.length ? { why: f[0], shape: +(/ is (-?[\d.]+) of/.exec(f[0])?.[1] ?? 0) } : null;
}
// { frames, faults: ['f37: …'], arm: [mm a frame], armMm, copy, error }
export async function measure(person, clip) {
  const { M, lib } = await measureKit(), { body = 'adult', outfit = [], ...spec } = person, faults = [], arm = [], id = clipId(clip), mode = M.SIT_CLIPS.includes(id) ? 'sit' : /Run|Sprint|Jump/.test(id) ? 'fast' : 'walk'; let frames = 0;
  try {
    const C = lib.getClip(clip, body), copy = await copyOf(C, body); if (copy) return { frames: C.frames, faults, arm, armMm: null, copy };
    const worn = measured(outfit).length > 0, build = Object.fromEntries(Object.entries(spec).filter(([k, v]) => ['girth', 'scale', 'headScale', 'legScale'].includes(k) && v != null));
    await M.play([].concat(outfit), body, { clip: id, whole: true }, { spec: Object.keys(build).length ? build : null, each: (f, S, P) => { frames++; if (!worn) return; for (const d of S.wardrobe.drapes) if (!d.under) faults.push(...M.clothFaults(S, d, P, f, mode)); if (S.wardrobe.group.children.length) arm.push(M.trimInArm(S).mm); } });
  } catch (e) { return { frames, faults, arm, armMm: null, error: String(e.message).slice(0, 160) }; }
  return { frames, mode, faults, arm, armMm: arm.length ? arm.reduce((a, b) => Math.max(a, b)) : null, summary: M.summary(faults).slice(0, 3) };
}
const FAULT = [[/stretched ([\d.]+) %/, k => 100 * k.stretch, '% stretched (p99)'], [/an edge ([\d.]+) %/, k => 100 * k.edge, '% longer, an edge'], [/jerks ([\d.]+) cm/, k => k.acc, 'cm a frame a frame'], [/cloth ([\d.]+) mm into the hand/, () => L.HAND_IN, 'mm of cloth in a hand'], [/cloth ([\d.]+) mm into/, () => L.ARM_IN, 'mm of cloth in an arm'],
  [/column bends ([\d.]+)/, k => k.kink, 'deg, a column bends'], [/hem turns ([\d.]+)/, k => k.hem, 'deg, the hem turns'], [/torso ([\d.]+) mm/, () => L.TORSO_MM, 'mm of torso past the cloth'], [/([\d.]+) mm inside/, () => L.SOLID_MM, 'mm inside a solid'], [/crumpled\D*([\d.]+) %/, () => 100 * L.FOLD, '% folded over']];
const round = v => +v.toFixed(1);
// a measurement -> { verdict, number, unit, bad, why? }. force: what it measured, whatever clothsafe.js says (the controls)
export function verdictOf(person, clip, x, { force = false } = {}) {
  const id = clipId(clip), out = (verdict, number, unit, bad, why) => ({ verdict, number, unit, bad, ...(why ? { why } : {}) }), list = expand([].concat(person.outfit || [])), other = list.filter(it => !measured([it]).length);
  if (x.error || !x.frames) return out('untested', null, null, null, x.error || 'no frame was played');
  const known = !force && unsafePair(person, clip); if (known) return out('blocked', known.number, known.unit, known.bad, `clothsafe.js UNSAFE_PAIRS: ${known.why}`); if (x.copy) return out('blocked', x.copy.shape, "share of the motion that is not the adult's", 0, `an adult's clip on another body: ${x.copy.why}`);
  if (other.length) return out('untested', null, null, null, `not measured: ${other.join(', ')} is not drawn by kit/cast/wardrobe.js`);
  const worst = [], bad = new Set(x.faults.map(f => f.split(':')[0])).size, K = L.MODES[x.mode || 'walk'], rest = {};
  for (const f of x.faults) { const what = f.replace(/^f\d+: /, ''), k = FAULT.find(([re]) => re.test(what)); if (k) { const v = +k[0].exec(what)[1]; worst.push([v / k[1](K), v, k[2]]); } else rest[what.replace(/[\d.]+/g, '#')] = (rest[what.replace(/[\d.]+/g, '#')] || 0) + 1; }
  const arm = x.armMm ?? null, armBad = arm != null && arm > L.ARM_MM; if (armBad) worst.push([arm / L.ARM_MM, round(arm), TRIM]); worst.sort((a, b) => b[0] - a[0]);
  const top = worst[0] || Object.entries(rest).sort((a, b) => b[1] - a[1]).map(([k, n]) => [0, n, `frames: ${k}`])[0], why = [...(armBad ? [`a trim ${round(arm)} mm in an arm`] : []), ...(x.summary || x.faults.slice(0, 3))].join(' | ');
  const a = LIMITS.accepted.clips[id], jerk = Math.max(0, ...worst.filter(w => w[2] === 'cm a frame a frame').map(w => w[1])), unsafe = !force && hangs(list).length ? UNSAFE[id] : null;
  if (!top) return unsafe ? out('blocked', arm == null ? 0 : round(arm), arm == null ? 'bad frames' : TRIM, 0, `clothsafe.js: ${unsafe.why}`) : out('pass', arm == null ? 0 : round(arm), arm == null ? 'no trim or cloth worn' : TRIM, 0);
  if (!unsafe && !armBad && a && a.body === (person.body || 'adult') && x.faults.every(f => /: jerks /.test(f)) && jerk <= a.cm && bad <= a.frames) return out('accepted', jerk, 'cm a frame a frame', bad, `a known exceedance of the walk limit (${L.MODES.walk.acc}), accepted in kit/cast/clothsafe.js`);
  return out('blocked', top[1], top[2], bad, unsafe ? `clothsafe.js: ${unsafe.why}; ${why}` : why);
}
export async function controls(list = LIMITS.controls) {
  const out = [], { lib } = await measureKit(), put = (name, must, r) => out.push({ name, must, got: r.verdict, why: r.why || `${r.number} ${r.unit}` });
  for (const c of [...list.bad, ...list.good]) put(`${personKey(c.person)} x ${c.clip}`, c.must, verdictOf(c.person, c.clip, await measure(c.person, c.clip), { force: true }));
  for (const c of list.copy) for (const body of c.bodies) { const A = lib.getClip(c.clip, c.of), B = { ...A, body, name: `${body}_${c.clip}_copy` }; put(`the ${c.of}'s ${c.clip} copied onto ${body}`, c.must, verdictOf({ body }, c.clip, { frames: A.frames, faults: [], armMm: null, copy: await copyOf(B, body) })); }
  return out;
}

// ------------------------------------------------------------------ the table
const HARD = { pass: 0, accepted: 1, blocked: 2 };
export function merge(rows, add) {
  const M = new Map(rows.map(r => [r.pair, r]));
  for (const r of add) { const o = M.get(r.pair); if (!o || (o.verdict === 'untested' && r.verdict !== 'untested') || HARD[r.verdict] > HARD[o.verdict]) M.set(r.pair, r); }
  return [...M.values()].sort((a, b) => (a.pair < b.pair ? -1 : a.pair > b.pair ? 1 : 0));
}
export const text = T => `${JSON.stringify({ version: T.version, limits: T.limits }).slice(0, -1)},"rows":[\n${T.rows.map(r => JSON.stringify(r)).join(',\n')}\n]}\n`;
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }).trim();
// the kit as committed; a '+' says the parts that are measured are not
const commitOf = () => git('rev-parse', '--short=8', 'HEAD') + (git('status', '--porcelain', '--', 'styles/stick-man/engine', 'styles/stick-man/motion-lib', 'styles/stick-man/kit/cast', 'test/unit/wardrobe-measure.mjs') ? '+' : '');

/** The pid file of the --hair run in this checkout (its shards write one table one after another, never two at once): in the OS temp dir, named by the checkout. */
export const hairLock = (root = ROOT) => path.join(os.tmpdir(), `fits-hair-${crypto.createHash('sha256').update(path.resolve(root)).digest('hex').slice(0, 12)}.pid`);
/** Take the --hair lock, or the pid of the live run that holds it. A pid file whose process is gone is taken over. */
export function takeHairLock(file = hairLock()) {
  const other = Number(fs.existsSync(file) && fs.readFileSync(file, 'utf8'));
  if (other && other !== process.pid) { try { process.kill(other, 0); return other; } catch {} }
  fs.writeFileSync(file, String(process.pid)); process.on('exit', () => { if (Number(fs.existsSync(file) && fs.readFileSync(file, 'utf8')) === process.pid) fs.rmSync(file, { force: true }); });
  return null;
}

/** The k-th of n parts of a list (k from 1), every n-th item: the parts are disjoint and cover it. */
export function shard(list, spec) {
  const m = /^([1-9]\d*)\/([1-9]\d*)$/.exec(spec || ''), k = m && +m[1], n = m && +m[2];
  if (!m || k > n || n > list.length) throw new Error(`--shard takes k/n with 1 <= k <= n <= ${list.length} and no leading zero, got ${spec}`);
  return list.filter((_, i) => i % n === k - 1);
}

async function main(argv) {
  const opt = n => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; }, has = n => argv.includes(n);
  if (has('--read')) { const [dir, reel] = argv.slice(argv.indexOf('--read') + 1); let r; try { r = await readReel(dir, reel); } catch (e) { r = { error: String(e.message || e).slice(0, 300) }; } process.stdout.write(`\n${MARK}${JSON.stringify(r)}`); return 0; }
  const file = path.resolve(opt('--table') || TABLE), film = argv[0] && !argv[0].startsWith('-') ? path.resolve(ROOT, argv[0]) : null, read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!film && !has('--person') && !has('--kinds') && !has('--hands') && !has('--hair') && !has('--restamp')) { console.error("usage: fits.mjs films/<slug> [--measure] | --person '{…}' [--clips A,B] | --kinds | --hair [styles] | --restamp   [--table file]"); return 2; }
  if (has('--no-controls') && file === TABLE) { console.error('the controls are never skipped on the committed table'); return 2; }
  const started = Date.now(), secs = t => ((Date.now() - t) / 1000).toFixed(1);
  let commit; const commitNow = () => (commit ??= commitOf());
  const ready = async () => { if (has('--no-controls')) return true; const t = Date.now(), bad = (await controls()).filter(c => { console.log(`control ${c.got === c.must ? 'ok' : 'WRONG'}: ${c.name}: ${c.got} (must be ${c.must}): ${c.why}`); return c.got !== c.must; }); console.log(`controls ${secs(t)} s`); return !bad.length; };
  const write = rows => { const T = read(); fs.writeFileSync(file, text({ ...T, rows: merge(T.rows, rows) })); };
  const measureAll = async (person, clips) => { const t = Date.now(), key = personKey(person), n = {}; for (const clip of clips) { const x = await measure(person, clip), v = verdictOf(person, clip, x), r = { pair: pair('clip', key, clip), kind: 'clip', ...v, commit: commitNow() }; n[v.verdict] = (n[v.verdict] || 0) + 1; if (!USABLE.includes(v.verdict)) console.log(`${v.verdict} ${r.pair} ${v.number ?? ''} ${v.unit ?? ''} ${v.why || ''}`); if (!x.error) write([r]); } console.log(`${key}: ${clips.length} clips, ${Object.entries(n).map(([k, c]) => `${c} ${k}`).join(', ')}, ${secs(t)} s`); return n; };

  if (has('--hands')) { if (!await ready()) return 1; const { hands } = await import('./fits_kinds.mjs'), R = await hands(opt('--hands') && !opt('--hands').startsWith('-') ? opt('--hands').split(',') : undefined);
    const ok = c => c.touchCm <= GAP_CM && c.offCm > GAP_CM, wrong = R.controls.filter(c => !ok(c)); for (const c of R.controls) console.log(`control ${ok(c) ? 'ok' : 'WRONG'}: ${c.pair} on ${c.pose} (${c.fist} fist): touching ${c.touchCm} cm (must pass), 3 cm off ${c.offCm} cm (must fail), limit ${GAP_CM}`); if (wrong.length) return 1;
    const rows = R.rows.map(({ frames, ...r }) => ({ ...r, commit: commitNow() })); write(rows); for (const r of rows) console.log(`${r.verdict} ${r.pair} ${r.number} ${r.why || ''}`); console.log(`${rows.length} rows, ${secs(started)} s`); return 0; }
  if (has('--hair')) { const { hairs } = await import('./fits_kinds.mjs'), styles = opt('--hair') && !opt('--hair').startsWith('-') ? opt('--hair').split(',') : undefined;
    if (has('--shard') && has('--clips')) { console.error('--hair: give --shard or --clips, not both'); return 2; }
    const holder = takeHairLock(); if (holder) { console.error(`--hair: another fits --hair (pid ${holder}) is running in this checkout: run the shards one after another (${hairLock()})`); return 2; }
    const { ADULT_CLIPS } = await import('../../../../test/unit/hair-measure.mjs'), { HAIR_STYLES } = await import('#kit/cast/hair.js');
    let part; if (has('--shard')) try { part = shard(ADULT_CLIPS, opt('--shard')); } catch (e) { console.error(e.message); return 2; }
    const clips = opt('--clips') ? opt('--clips').split(',') : part, nS = (styles || HAIR_STYLES).length, all = HAIR_STYLES.length * ADULT_CLIPS.length;
    const list = clips || ADULT_CLIPS, rows0 = [];   // one clip a call: sweepAll measures each clip on its own, so the rows are the same as one call's
    for (const [i, clip] of list.entries()) { rows0.push(...await hairs(styles, [clip])); console.log(`hair ${(i + 1) * nS}/${list.length * nS} rows${list.length * nS < all ? ` (of the ${all})` : ''}: ${clip}, ${secs(started)} s`); }
    commitNow();
    const { hairStamps } = await import('../../../../test/unit/hair-stamp.mjs'), st = await hairStamps({ styles, clips }), rows = rows0.map(r => ({ ...r, commit, inputs: st[r.pair] })), T = read(), now = new Map(rows.map(r => [r.pair, r]));   // a hair row is what the measure says now, either way: it replaces, never merges
    fs.writeFileSync(file, text({ ...T, rows: merge(T.rows.filter(r => !now.has(r.pair)), rows) })); for (const r of rows) if (r.verdict === 'blocked') console.log(`blocked ${r.pair} ${r.number} ${r.unit} ${r.why || ''}`); console.log(`${rows.length} rows, ${secs(started)} s`); return 0; }
  if (has('--restamp')) { const { hairStamps, staleRows, restampCheck } = await import('../../../../test/unit/hair-stamp.mjs'), st = await hairStamps(), T = read(), stale = staleRows(T, st);
    if (stale.some(p => !st[p])) { console.error('--restamp: a hair row the measure has no stamp for (run --hair)'); return 1; }
    if (stale.length) { const { sample, wrong } = await restampCheck(T, stale); console.log(`re-measured ${sample.length} of the ${stale.length} rows (each style's four deepest): ${sample.join(', ')}`);
      if (wrong.length) { for (const w of wrong) console.error(w); console.error('--restamp: refused, these rows no longer measure as stored: run fits.mjs --hair'); return 1; } }
    const rows = T.rows.map(r => (stale.includes(r.pair) ? { ...r, inputs: st[r.pair] } : r));
    fs.writeFileSync(file, text({ ...T, rows })); console.log(`${stale.length} hair stamps rewritten (verdicts and numbers untouched), ${secs(started)} s`); return 0; }
  if (has('--kinds')) { if (!await ready()) return 1; const { kinds } = await import('./fits_kinds.mjs'), rows = (await kinds(opt('--film') ? path.resolve(ROOT, opt('--film')) : null)).map(r => ({ ...r, commit: commitNow() })); write(rows); for (const r of rows) if (r.verdict === 'blocked') console.log(`blocked ${r.pair} ${r.number} ${r.unit} ${r.why || ''}`); console.log(`${rows.length} rows, ${secs(started)} s`); return 0; }
  if (has('--person')) {
    let person, key; try { person = JSON.parse(opt('--person')); key = personKey(person); } catch (e) { console.error(`--person: ${e.message}`); return 2; }
    if (!await ready()) { console.error('a control is wrong: nothing is written'); return 1; }
    const { lib } = await measureKit(), body = person.body || 'adult', clips = opt('--clips') ? opt('--clips').split(',') : lib.ALL.filter(C => (C.body || 'adult') === body).map(C => C.clip); if (!clips.length) { console.error(`${key}: no pair`); return 1; }
    return (await measureAll(person, [...new Set(clips)])).untested ? 1 : 0;
  }
  if (!fs.existsSync(film)) { console.error(`no film at ${film}`); return 2; }
  const F = readFilm(film); let T; const load = () => { const D = read(), faults = tableFaults(D), seen = new Set(); T = tableOf({ rows: D.rows.filter(r => !seen.has(r.pair) && seen.add(r.pair)) }); return faults; };
  let faults = load();
  if (has('--measure') && !faults.length) { const todo = new Map(), listed = checkFilm(F, T).pairs, lib = has('--all') ? (await measureKit()).lib : null;
    if (lib) for (const p of F.people) if (!listed.some(q => q.by.key === p.key && q.all)) for (const c of lib.ALL) if ((c.body || 'adult') === p.person.body && !p.key.includes('film:')) { const q = pair('clip', p.key, c.clip); listed.push({ pair: q, clip: c.clip, person: p.person, row: T.lookup(q), by: p, all: true }); }
    for (const p of listed) if (p.clip && p.row.verdict === 'untested') (todo.get(p.by.key) || todo.set(p.by.key, { person: p.person, clips: [] }).get(p.by.key)).clips.push(p.clip);
    if (todo.size) { if (!await ready()) return 1; for (const { person, clips } of todo.values()) await measureAll(person, clips); faults = load(); } }
  const R = checkFilm(F, T), problems = [...faults.map(f => `table: ${f}`), ...R.problems], n = v => R.pairs.filter(p => p.row.verdict === v).length; for (const p of problems) console.log(p);
  console.log(`fits ${problems.length ? 'FAIL' : 'PASS'}: ${F.reels.length} reel(s), ${F.people.length} cast entries, ${R.pairs.length} pair(s): ${VERDICTS.map(v => `${n(v)} ${v}`).join(', ')}; ${problems.length} problem(s)`); return problems.length ? 1 : 0;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { const code = await main(process.argv.slice(2)); process.stdout.write('', () => process.exit(code)); }
