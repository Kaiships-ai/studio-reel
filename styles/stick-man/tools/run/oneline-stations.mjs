// oneline.mjs --stations on|dry: the asset stations between the story reel and the build (dream studio GĐ2, 02/12).
//   breakdown (lookup inside) -> shotcheck (each candidate: its dailies, 3 judges) -> order -> spec -> for each missing
//   prop: make-prop (code path + the make-prop skill) -> assetdoctor -> dailies -> accept --built --judge 3 -> pantry
// Every station writes one row into oneline.json `stations`: { station, item, start, end, s, machine, usd, tokens, state,
// manual_fixes, cmd?, note }. state: PASS, FAIL, UNMEASURED, SKIP (not this station's kind), DRY (--stations dry: the
// station costs money or a render, so it is listed with the command it would run, never run).
// A prop not made within its cap (--prop-cap <min>, default 45: the sp-experiment cap) or failing any station after it
// stops the run with a clear error (exit 2): the bar is never lowered, no prop is waved through.
// The film has no world bible (oneline writes none): --bible <WORLD.md> gives one, else bible/WORLD.md is written here
// from --era (default modern: the kit's street sets are today's) with one palette row per shot, the mean colour of its
// story reel panel (measured). The needs are each line's promised props (plan must_show kind prop). A spec sheet needs a
// reference picture of the real thing: --refs <dir> holds <need>.jpg (e.g. pigeon.jpg, CC0 or own); without one the
// sheet is incomplete and the run stops before any prop is made.
// manual_fixes: the film's manual-fixes.jsonl rows naming the station (tools/review/scoreboard.mjs counts hand edits).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { PROP_H } from './oneline-plan.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
const ST = 'styles/stick-man/stations', GATES = 'styles/stick-man/tools/gates', RUN = 'styles/stick-man/tools/run';
export const MODES = ['off', 'on', 'dry'];
export const PROP_CAP_MIN = 45;   // sp-experiment 02/12: every one of the 15 makers had 45 min; all finished under 25
const MAKE = new Set(['prop', 'handprop']);   // make-prop makes props; a set, look or light line is the film's own build

// $ and tokens of the judge reads in some records (`reads[]`, each with cost_usd and tokens; a read without counts 0)
export function judgeUse(files) {
  let usd = 0, tokens = 0;
  for (const f of files) { let reads = []; try { reads = JSON.parse(fs.readFileSync(f, 'utf8')).reads || []; } catch { /* no record */ }
    for (const r of reads) { usd += r.cost_usd || 0; tokens += r.tokens || 0; } }
  return { usd: +usd.toFixed(4), tokens };
}
export const machine = (host = os.hostname(), env = process.env) => env.JOB_ID || /pro/i.test(host) ? 'Pro' : 'Air';   // a projob job (JOB_ID) runs only on the Mac Pro, whose host name need not say so

/** drop from the plan (in place) every promised prop the draft has no piece for (oneline-plan.mjs PROP_H) -> [{ line, name }] */
export function draftPlan(plan, placeable = PROP_H) {
  const out = [];
  for (const l of plan.lines) l.must_show = (l.must_show || []).filter(m => m.kind !== 'prop' || Object.hasOwn(placeable, m.name) || !out.push({ line: l.id, name: m.name }));
  return out;
}
/** a script's visual needs (per line `props: [name]`, Kai B 03/12: what each beat's picture needs, apart from its spoken
 *  words) join the line's promised props, so the stations order them; returns the plan */
export function visualNeeds(plan) {
  for (const l of plan.lines) for (const n of l.props || []) { l.must_show ??= []; if (!l.must_show.some(m => m.kind === 'prop' && m.name === n)) l.must_show.push({ kind: 'prop', name: n }); }
  return plan;
}
/** the build's plan (in place): each line that promised a need the stations made promises its kit prop (made: [{ need, kit }]) */
export function madePlan(plan, needs, made) {
  const kitOf = n => made.filter(m => `-${needSlug(n)}-`.includes(`-${needSlug(m.need)}-`)).sort((a, b) => needSlug(b.need).length - needSlug(a.need).length)[0]?.kit;   // the order names a need by its core words ('cape' for 'red cape'); the longest that fits ('bull horn' before 'bull')
  for (const [i, l] of needs.lines.entries()) for (const m of l.must_show || []) { const k = m.kind === 'prop' && kitOf(m.name);
    if (k && !plan.lines[i].must_show.some(q => q.name === k)) plan.lines[i].must_show.push({ kind: 'prop', name: k }); }
  return plan;
}
/** the static assetdoctor (before the prop has dailies): PASS when every condition passes or does not apply, the dailies ones
 *  left out (handgrip, value: UNMEASURED with "no dailies"); the dailies station runs the doctor again with them, and there
 *  they must pass (GĐ3 03/12: gd3-bullsb-0103 stopped a made bull here, on the two conditions only dailies can measure) */
export function staticDoctor(V) {
  const rest = (V.results || []).filter(x => !(x.state === 'UNMEASURED' && /no dailies/.test(x.why || '')));
  const bad = rest.filter(x => x.state !== 'PASS' && x.state !== 'N/A'), wait = (V.results || []).length - rest.length;
  if (!rest.length) return { state: 'UNMEASURED', note: 'no condition measured' };
  if (bad.length) return { state: bad.some(x => x.state === 'FAIL') ? 'FAIL' : 'UNMEASURED', note: bad.map(x => `${x.id} ${x.state}: ${x.why}`).join('; ').slice(0, 300) };
  return { state: 'PASS', note: `static: ${rest.length} conditions pass or N/A${wait ? `; ${wait} wait for the dailies` : ''}` };
}
export const needSlug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** a station storyboard from the run's plan and shot list: one shot per line, its promised props as the shot's props; a
 *  prop with a reference picture in refs/ (<need>_m.jpg, spec.mjs reads it) has it as the shot's panel */
export function stationBoard(plan, SB, slug, refs = new Set()) {
  const byLine = new Map(plan.lines.map(l => [l.id, l]));
  return { film: slug, shots: SB.shots.map(s => {
    const props = s.lines.flatMap(id => (byLine.get(id)?.must_show || []).filter(m => m.kind === 'prop' && m.name).map(m => m.name));
    return { id: s.id, kind: 'shot', size: s.size, panels: [...(s.panels || []), ...props.filter(p => refs.has(needSlug(p))).map(p => `refs/${needSlug(p)}_m.jpg`)], props }; }) };
}
/** the bible oneline has none of: its era, and per shot the mean colour of its story reel panel */
export function bibleText(plan, era, colours) {
  const rows = colours.map(([id, hex]) => `| ${id} | the story reel panel | ${hex} | its mean colour (measured) |`).join('\n');
  return `# ${plan.title || 'oneline'}: world bible (written by oneline-stations.mjs)\n\n## One era\n${era}\n\n## One place\n${plan.title || ''}\n\n## One palette\n| Where | What | Colours | Reads |\n|---|---|---|---|\n${rows}\n`;
}
const meanHex = file => { const r = run('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=1:1:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { capture: true, encoding: 'buffer', timeout: 30000 });
  const b = Buffer.isBuffer(r.stdout) ? r.stdout : Buffer.from(r.stdout || '', 'latin1'); return r.status === 0 && b.length >= 3 ? '#' + [...b.subarray(0, 3)].map(x => x.toString(16).padStart(2, '0')).join('') : null; };

/** run the stations; rows go into LOG.stations as each ends. Throws an Error (the run stops) on a station that fails. */
export async function runStations({ FILM, slug, plan, SB, LOG, save, mode, era = 'modern', bible: bibleIn = null, refs: refsIn = null, cap = PROP_CAP_MIN, judges = 3, claude = 'claude' }) {
  const dry = mode === 'dry', rows = LOG.stations = [], rel = p => path.relative(ROOT, p);
  const fixes = (() => { try { return fs.readFileSync(path.join(FILM, 'manual-fixes.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } })();
  const row = (station, item, fn) => {
    const t = Date.now(), r = { station, ...(item ? { item } : {}), start: new Date(t).toISOString(), machine: machine(), usd: 0, tokens: 0, state: 'UNMEASURED',
      manual_fixes: fixes.filter(f => f.station === station && (!item || f.item === item)).length };
    rows.push(r);
    const end = () => { r.end = new Date().toISOString(); r.s = +((Date.now() - t) / 1000).toFixed(1); save(); console.log(`[oneline] station ${station}${item ? ` ${item}` : ''}: ${r.state}${r.note ? ` (${r.note})` : ''}`); };
    return Promise.resolve().then(() => fn(r)).then(v => { end(); return v; }, e => { r.state = 'FAIL'; r.note = String(e.message || e).slice(0, 400); end(); throw e; });
  };
  const node = (args, ms) => spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: ms, maxBuffer: 64 << 20 });
  const state = code => code === 0 ? 'PASS' : code === 1 ? 'FAIL' : 'UNMEASURED';
  const use = (r, files) => Object.assign(r, judgeUse(files));
  const records = () => { const d = path.join(FILM, 'shotcheck'); return fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith('.json')).map(f => path.join(d, f)) : []; };
  const dryRow = (r, cmd) => { r.state = 'DRY'; r.cmd = cmd.join(' '); r.note = 'not run: --stations dry'; };

  fs.mkdirSync(path.join(FILM, 'bible'), { recursive: true }); fs.mkdirSync(path.join(FILM, 'stations'), { recursive: true });
  const board = path.join(FILM, 'stations', 'storyboard.json'), bible = path.join(FILM, 'bible', 'WORLD.md'), refs = new Set();
  if (refsIn) { fs.mkdirSync(path.join(FILM, 'refs'), { recursive: true });
    for (const f of fs.readdirSync(refsIn).filter(f => /\.jpe?g$/i.test(f))) { const n = needSlug(f.replace(/\.jpe?g$/i, '')); fs.copyFileSync(path.join(refsIn, f), path.join(FILM, 'refs', `${n}_m.jpg`)); refs.add(n); } }
  fs.writeFileSync(board, JSON.stringify(stationBoard(plan, SB, slug, refs), null, 1) + '\n');
  if (bibleIn) fs.copyFileSync(bibleIn, bible);
  else fs.writeFileSync(bible, bibleText(plan, era, SB.shots.map(s => [s.id, s.panels?.[0] && meanHex(path.join(FILM, s.panels[0]))]).filter(([, h]) => h)));
  const { breakdown } = await import('../../stations/breakdown.mjs');
  const order = async () => { const O = await breakdown(FILM, { storyboard: board, bible }); fs.writeFileSync(path.join(FILM, 'order.json'), JSON.stringify(O, null, 1)); return O; };

  // 1. breakdown + lookup: every shot's needs against the pantry
  let O = await row('breakdown', null, async r => {
    const O = await order(); if (!O.era) throw new Error(`the bible's era does not say period or modern ("${era}"): --era`);
    r.state = 'PASS'; r.note = `${O.counts.needs} needs, have ${O.counts.have || 0}, candidate ${O.counts.candidate || 0}, missing ${O.counts.missing || 0} -> ${O.missing.length} lines`; return O; });

  // 2. shot check: each candidate line's first open candidate, in the film's look, judged against the line's panel
  for (const l of O.missing.filter(l => l.status === 'candidate')) await row('shotcheck', l.id, async r => {
    const code = l.check[0], ref = SB.shots.find(s => l.shots.includes(s.id))?.panels?.[0], D = path.join(FILM, 'stations', 'dailies', code.replace(/[^a-zA-Z0-9]+/g, '-'));
    const name = code.startsWith('accepted/') ? builtOf(code) : code;
    const dcmd = [path.join(RUN, 'dailies.mjs'), name || code, '--out', rel(D)];
    const scmd = [path.join(ST, 'shotcheck.mjs'), rel(FILM), '--need', `${l.cat}|${l.name}`, '--code', code, '--dailies', rel(D), '--ref', ref ? path.join(rel(FILM), ref) : '(no panel)', '--judge', String(judges)];
    if (dry) return dryRow(r, ['node', ...dcmd, '&&', 'node', ...scmd]);
    if (!name || !ref) { r.state = 'UNMEASURED'; r.note = !ref ? 'no story reel panel for its shots' : `${code}: no kit prop to render`; return; }
    const d = node(dcmd, 600000); if (d.status !== 0 && d.status !== 1) { r.state = 'UNMEASURED'; r.note = `dailies exit ${d.status}`; return; }
    const before = new Map(records().map(f => [f, fs.statSync(f).mtimeMs]));   // only the record this check wrote counts
    const s = node(scmd, 600000); r.state = state(s.status);
    use(r, records().filter(f => before.get(f) !== fs.statSync(f).mtimeMs));
  });

  // 3. the order: the needs again with the shot checks' records (a pass is HAVE now)
  O = await row('order', null, async r => { const O = await order(); r.state = 'PASS'; r.note = `${O.missing.length} lines: ${O.missing.map(l => `${l.id} ${l.status}`).join(', ') || 'none'}`; return O; });
  const make = O.missing.filter(l => MAKE.has(l.cat) && l.status === 'missing');
  for (const l of O.missing.filter(l => !make.includes(l))) await row('order', l.id, async r => {
    if (!MAKE.has(l.cat)) { r.state = 'SKIP'; r.note = `${l.cat} ${l.status}: not a prop; the film builds its own`; return; }
    if (l.status === 'candidate' && dry) { r.state = 'DRY'; r.note = `candidate ${l.check.join(', ')}: settled by its shot check`; return; }
    // a prop the shot check could not settle, or one blocked for the hand, is neither HAVE nor ordered: stop, never wave it through
    throw new Error(`${l.id}: ${l.status} (${l.reason}); the run stops before the build`); });
  if (!make.length) return rows;

  // 4. spec sheets for the lines to make
  await row('spec', null, async r => { const s = node([path.join(ST, 'spec.mjs'), rel(FILM), '--only', make.map(l => l.id).join(',')], 120000);
    r.state = state(s.status); r.note = (s.stdout || s.stderr || '').trim().split('\n')[0]; if (r.state !== 'PASS') throw new Error(`spec sheets: ${r.note}`); });

  // 5. each missing prop: make it, check it, accept it, find it in the pantry
  for (const l of make) {
    const place = slug.split('-')[0] || 'film', name = `${place}/${l.id.replace(/^M\d+-/, '')}`, spec = path.join(FILM, 'specs', `${l.id}.json`), D = path.join(FILM, 'stations', 'dailies', l.id);
    await row('make-prop', l.id, async r => {
      const brief = `/make-prop ${name} ${l.name}${l.detail.length ? `: ${l.detail.join('; ')}` : ''}. The order line and spec sheet: ${rel(spec)}. Path: CODE (the craft library, kit/props/craft/), Kai's blind picks 4 of 5 (exp/RESULT.md). Cap ${cap} min. Done when node ${GATES}/assetdoctor.mjs ${name} says PASS (static) and its colour reads as the reference under the dailies light: render node ${RUN}/dailies.mjs ${name} --out ${rel(path.join(FILM, 'stations', 'selfcheck', l.id))}, compare close.jpg with ${refOf(spec) ? path.join(rel(FILM), refOf(spec)) : 'the spec sheet reference'} (hue and lightness of the main body); if they differ, change the base colours, never the light (GĐ3 03/12: a dark brown bull read pale lilac there and failed acceptance). Never loosen a limit.`;
      const cmd = [claude, '-p', '--model', 'opus', '--effort', 'medium', '--output-format', 'json', '--permission-mode', 'bypassPermissions', brief];
      if (dry) return dryRow(r, cmd.map(a => a === brief ? JSON.stringify(brief) : a));
      const m = spawnSync(cmd[0], cmd.slice(1), { cwd: ROOT, encoding: 'utf8', timeout: cap * 60000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });
      r.claude = { cli: null, asked: { model: 'opus', effort: 'medium' }, models: null };   // what ran, read from the run (Kai 03/12: the Pro's maker must match the Air's)
      try { const J = JSON.parse(m.stdout), u = J.usage || {}; r.claude.models = Object.keys(J.modelUsage || {}); r.usd = +(J.total_cost_usd || 0).toFixed(4); r.tokens = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); } catch { /* no usage on a kill */ }
      if (m.error?.code === 'ETIMEDOUT' || m.signal) throw new Error(`make-prop ${l.id} (${name}): not made within its ${cap} min cap; the run stops, the bar is not lowered`);
      r.claude.cli = (spawnSync(claude, ['--version'], { encoding: 'utf8', timeout: 10000 }).stdout || '').trim().split('\n')[0] || null;   // only once the maker ran in its cap
      if (m.status !== 0) throw new Error(`make-prop ${l.id} (${name}): the maker ended with exit ${m.status}: ${(m.stderr || '').trim().slice(-300)}`);
      const g = node([path.join(ROOT, 'styles/stick-man/tools/gates/ledger.mjs')], 120000);   // the maker never loosens a limit
      if (g.status !== 0) throw new Error(`make-prop ${l.id} (${name}): the limit ledger fails after the maker, the run stops: ${(g.stdout + g.stderr).trim().split('\n').slice(-3).join(' | ')}`);
      const k = node(['--input-type=module', '-e', `const m = await import(${JSON.stringify(path.join(ROOT, 'styles/stick-man/kit/props/catalog.js'))}); m.resolveProp(${JSON.stringify(name)});`], 60000);
      if (k.status !== 0) throw new Error(`make-prop ${l.id}: ${name} is not in the kit catalog after the maker: ${(k.stderr || '').trim().split('\n').at(-1)}`);
      r.state = 'PASS';
    });
    await row('assetdoctor', l.id, async r => { const cmd = [path.join(GATES, 'assetdoctor.mjs'), name, '--json', '1'];
      if (dry) return dryRow(r, ['node', ...cmd]);
      const a = node(cmd, 300000); let V = null; try { V = JSON.parse(a.stdout); } catch { /* no verdict */ }
      Object.assign(r, V ? staticDoctor(V) : { state: state(a.status), note: (a.stderr || a.stdout || '').trim().split('\n').at(-1) });
      if (r.state !== 'PASS') throw new Error(`assetdoctor ${name}: ${r.state}, the run stops (${r.note})`); });
    await row('dailies', l.id, async r => { const cmd = [path.join(RUN, 'dailies.mjs'), name, '--out', rel(D)];
      if (dry) return dryRow(r, ['node', ...cmd]);
      const d = node(cmd, 900000); r.state = state(d.status); r.note = (d.stdout || '').trim().split('\n').at(-1);
      if (r.state !== 'PASS') throw new Error(`dailies ${name}: ${r.state} (assetdoctor on its dailies), the run stops`); });
    let kept = null;
    await row('accept', l.id, async r => { const cmd = [path.join(ST, 'accept.mjs'), rel(spec), '--built', name, '--frame', path.join(rel(D), 'still-60.jpg'), '--dailies', rel(D), '--judge', String(judges)];
      if (dry) return dryRow(r, ['node', ...cmd]);
      const a = node(cmd, 900000); r.state = state(a.status); r.note = (a.stdout || '').trim().split('\n').at(-1); use(r, [spec.replace(/\.json$/, '.verdict.json')]);
      kept = (r.note.match(/-> (accepted\/\S+)/) || [])[1] || null;
      if (r.state !== 'PASS') throw new Error(`accept ${l.id}: ${r.state}, the run stops (${r.note})`); });
    await row('pantry', l.id, async r => {
      if (dry) return dryRow(r, ['(read)', `${ST}/pantry.json`, 'row for', name]);
      const { loadPantry } = await import('../../stations/pantry.mjs'), P = await loadPantry();
      r.state = kept && P.some(p => p.id === kept) ? 'PASS' : 'FAIL'; r.note = kept || 'no kept version';
      if (r.state === 'PASS') (LOG.stations_made ??= []).push({ id: l.id, need: l.name, kit: name, kept });
      if (r.state !== 'PASS') throw new Error(`pantry: ${name} accepted but not counted (${r.note})`); });
  }
  return rows;
}

const refOf = spec => { try { return JSON.parse(fs.readFileSync(spec, 'utf8')).refs?.[0] || null; } catch { return null; } };   // the spec sheet's first reference picture (film-relative)
// an accepted code-built row's kit name (its kept verdict names it), or null
function builtOf(id) {
  try { const P = JSON.parse(fs.readFileSync(path.join(ROOT, ST, 'pantry.json'), 'utf8')).items.find(i => i.id === id);
    return JSON.parse(fs.readFileSync(path.join(ROOT, P.accepted), 'utf8')).asset?.built || null; } catch { return null; }
}
