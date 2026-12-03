// oneline.mjs --stations on|dry: the asset stations between the story reel and the build (dream studio GĐ2, 02/12).
//   breakdown (lookup inside) -> shotcheck (each candidate: its dailies, 3 judges) -> order -> spec -> for each missing
//   prop: make-prop (code path + the make-prop skill) -> assetdoctor -> dailies -> accept --built --judge 3 -> pantry
// Every station writes one row into oneline.json `stations`: { station, item, start, end, s, machine, usd, tokens, state,
// manual_fixes, cmd?, note }. state: PASS, FAIL, UNMEASURED, SKIP (not this station's kind), DRY (--stations dry: the
// station costs money or a render, so it is listed with the command it would run, never run).
// A prop not made within its cap (--prop-cap <min>, default 45: the sp-experiment cap) or failing any station after it
// stops the run with a clear error (exit 2): the bar is never lowered, no prop is waved through.
// The world bible, the first of: --bible <WORLD.md>; the one the place step wrote from the script's places (oneline-places.mjs); for a
// plan with no places, one written here from --era (default modern: the kit's street sets are today's) with one palette row
// per shot, the mean colour of its story reel panel (measured). Each shot's set is its line's place. The needs are each
// line's promised props (plan must_show kind prop). A spec sheet needs a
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
export const machine = (host = os.hostname()) => /pro/i.test(host) ? 'Pro' : 'Air';

/** drop from the plan (in place) every promised prop the draft has no piece for (oneline-plan.mjs PROP_H) -> [{ line, name }] */
export function draftPlan(plan, placeable = PROP_H) {
  const out = [];
  for (const l of plan.lines) l.must_show = (l.must_show || []).filter(m => m.kind !== 'prop' || Object.hasOwn(placeable, m.name) || !out.push({ line: l.id, name: m.name }));
  return out;
}
export const needSlug = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** a station storyboard from the run's plan and shot list: one shot per line, its promised props as the shot's props; a
 *  prop with a reference picture in refs/ (<need>_m.jpg, spec.mjs reads it) has it as the shot's panel */
export function stationBoard(plan, SB, slug, refs = new Set(), { sets = true } = {}) {
  const byLine = new Map(plan.lines.map(l => [l.id, l]));
  return { film: slug, shots: SB.shots.map(s => {
    const props = s.lines.flatMap(id => (byLine.get(id)?.must_show || []).filter(m => m.kind === 'prop' && m.name).map(m => m.name));
    const place = sets && plan.places?.find(p => p.id === byLine.get(s.lines[0])?.world);
    return { id: s.id, kind: 'shot', size: s.size, ...(place ? { set: place.what } : {}), panels: [...(s.panels || []), ...props.filter(p => refs.has(needSlug(p))).map(p => `refs/${needSlug(p)}_m.jpg`)], props }; }) };
}
/** the bible oneline has none of: its era, and per shot the mean colour of its story reel panel */
export function bibleText(plan, era, colours) {
  const rows = colours.map(([id, hex]) => `| ${id} | the story reel panel | ${hex} | its mean colour (measured) |`).join('\n');
  return `# ${plan.title || 'oneline'}: world bible (written by oneline-stations.mjs)\n\n## One era\n${era}\n\n## One place\n${plan.title || ''}\n\n## One palette\n| Where | What | Colours | Reads |\n|---|---|---|---|\n${rows}\n`;
}
const meanHex = file => { const r = run('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=1:1:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { capture: true, encoding: 'buffer', timeout: 30000 });
  const b = Buffer.isBuffer(r.stdout) ? r.stdout : Buffer.from(r.stdout || '', 'latin1'); return r.status === 0 && b.length >= 3 ? '#' + [...b.subarray(0, 3)].map(x => x.toString(16).padStart(2, '0')).join('') : null; };

/** run the stations; rows go into LOG.stations as each ends. Throws an Error (the run stops) on a station that fails.
 *  hold (the heroprop layer): a need a station cannot settle or make is held, its row FAIL, and the run goes on to the next.
 *  sets: false leaves the shots' sets out of the order (the place step already gave each place its set). */
/** the kit catalog resolves the prop, asked in a child process (this one may have imported the catalog before the prop was written) */
export const inKit = name => spawnSync(process.execPath, ['--input-type=module', '-e',
  `const m = await import(${JSON.stringify(path.join(ROOT, 'styles/stick-man/kit/props/catalog.js'))}); m.resolveProp(${JSON.stringify(name)});`],
  { cwd: ROOT, timeout: 60000, stdio: 'ignore' }).status === 0;
/** the pantry counts a kept version, asked in a child process: a run imported the kit catalog before its maker wrote the prop */
export const inPantry = id => spawnSync(process.execPath, ['--input-type=module', '-e',
  `const m = await import(${JSON.stringify(path.join(ROOT, 'styles/stick-man/stations/pantry.mjs'))}); process.exit((await m.loadPantry()).some(p => p.id === ${JSON.stringify(id)}) ? 0 : 1);`],
  { cwd: ROOT, timeout: 300000, stdio: 'ignore' }).status === 0;
/** the doctor before the dailies: its dailies conditions cannot be measured yet, and the dailies step runs it again with them */
export const staticState = V => V.results.some(x => x.state === 'FAIL') ? 'FAIL'
  : V.results.every(x => x.state !== 'UNMEASURED' || /^no dailies\b/.test(x.why)) ? 'PASS' : 'UNMEASURED';
export async function runStations({ FILM, slug, plan, SB, LOG, save, mode, era = 'modern', bible: bibleIn = null, refs: refsIn = null, cap = PROP_CAP_MIN, judges = 3, claude = 'claude', hold = false, sets = true }) {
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
  fs.writeFileSync(board, JSON.stringify(stationBoard(plan, SB, slug, refs, { sets }), null, 1) + '\n');
  if (bibleIn) fs.copyFileSync(bibleIn, bible);
  else if (!(plan.places && fs.existsSync(bible))) fs.writeFileSync(bible, bibleText(plan, era, SB.shots.map(s => [s.id, s.panels?.[0] && meanHex(path.join(FILM, s.panels[0]))]).filter(([, h]) => h)));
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
  const held = fn => hold ? fn().catch(() => null) : fn();
  for (const l of O.missing.filter(l => !make.includes(l))) await held(() => row('order', l.id, async r => {
    if (!MAKE.has(l.cat)) { r.state = 'SKIP'; r.note = `${l.cat} ${l.status}: not a prop; the film builds its own`; return; }
    if (l.status === 'candidate' && dry) { r.state = 'DRY'; r.note = `candidate ${l.check.join(', ')}: settled by its shot check`; return; }
    // a prop the shot check could not settle, or one blocked for the hand, is neither HAVE nor ordered: stop, never wave it through
    throw new Error(`${l.id}: ${l.status} (${l.reason}); the run stops before the build`); }));
  if (!make.length) return rows;

  // 4. spec sheets for the lines to make
  await held(() => row('spec', null, async r => { const s = node([path.join(ST, 'spec.mjs'), rel(FILM), '--only', make.map(l => l.id).join(',')], 120000);
    r.state = state(s.status); r.note = (s.stdout || s.stderr || '').trim().split('\n')[0]; if (r.state !== 'PASS') throw new Error(`spec sheets: ${r.note}`); }));
  const sheets = (() => { try { return JSON.parse(fs.readFileSync(path.join(FILM, 'specs', 'INDEX.json'), 'utf8')); } catch { return []; } })();

  // 5. each missing prop: make it, check it, accept it, find it in the pantry
  for (const l of make.filter(l => !hold || sheets.some(i => i.id === l.id && i.valid))) await held(async () => {
    const place = slug.split('-')[0] || 'film', name = `${place}/${l.id.replace(/^M\d+-/, '')}`, spec = path.join(FILM, 'specs', `${l.id}.json`), D = path.join(FILM, 'stations', 'dailies', l.id);
    await row('make-prop', l.id, async r => {
      if (!dry && inKit(name)) { r.state = 'PASS'; r.note = `${name} is in the kit already: not made again, the checks below still run`; return; }
      const brief = `/make-prop ${name} ${l.name}${l.detail.length ? `: ${l.detail.join('; ')}` : ''}. The order line and spec sheet: ${rel(spec)}. Path: CODE (the craft library, kit/props/craft/), Kai's blind picks 4 of 5 (exp/RESULT.md). Cap ${cap} min. Done when node ${GATES}/assetdoctor.mjs ${name} says PASS (static). Never loosen a limit. Build it in this checkout (${ROOT}): the station chain reads the prop from here next, so no new worktree, no commit, no PR.`;
      const cmd = [claude, '-p', '--model', 'opus', '--effort', 'medium', '--output-format', 'json', '--permission-mode', 'bypassPermissions', brief];
      if (dry) return dryRow(r, cmd.map(a => a === brief ? JSON.stringify(brief) : a));
      const m = spawnSync(cmd[0], cmd.slice(1), { cwd: ROOT, encoding: 'utf8', timeout: cap * 60000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });
      try { const J = JSON.parse(m.stdout), u = J.usage || {}; r.usd = +(J.total_cost_usd || 0).toFixed(4); r.tokens = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); } catch { /* no usage on a kill */ }
      if (m.error?.code === 'ETIMEDOUT' || m.signal) throw new Error(`make-prop ${l.id} (${name}): not made within its ${cap} min cap; the run stops, the bar is not lowered`);
      if (m.status !== 0) throw new Error(`make-prop ${l.id} (${name}): the maker ended with exit ${m.status}: ${(m.stderr || '').trim().slice(-300)}`);
      const g = node([path.join(ROOT, 'styles/stick-man/tools/gates/ledger.mjs')], 120000);   // the maker never loosens a limit
      if (g.status !== 0) throw new Error(`make-prop ${l.id} (${name}): the limit ledger fails after the maker, the run stops: ${(g.stdout + g.stderr).trim().split('\n').slice(-3).join(' | ')}`);
      if (!inKit(name)) throw new Error(`make-prop ${l.id}: ${name} is not in the kit catalog after the maker`);
      r.state = 'PASS';
    });
    await row('assetdoctor', l.id, async r => { const cmd = [path.join(GATES, 'assetdoctor.mjs'), name, '--json', '1'];
      if (dry) return dryRow(r, ['node', ...cmd]);
      const a = node(cmd, 300000); let V = null; try { V = JSON.parse(a.stdout); } catch { /* no verdict: UNMEASURED below */ }
      r.state = V ? staticState(V) : 'UNMEASURED'; r.note = V ? V.results.filter(x => x.state !== 'PASS' && x.state !== 'N/A').map(x => `${x.id} ${x.state}: ${x.why}`).join('; ') || 'static PASS' : `assetdoctor exit ${a.status}`;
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
      r.state = kept && inPantry(kept) ? 'PASS' : 'FAIL'; r.note = kept || 'no kept version'; r.kit = name; r.names = l.names || [l.name];
      if (r.state !== 'PASS') throw new Error(`pantry: ${name} accepted but not counted (${r.note})`); });
  });
  return rows;
}

// an accepted code-built row's kit name (its kept verdict names it), or null
export function builtOf(id) {
  try { const P = JSON.parse(fs.readFileSync(path.join(ROOT, ST, 'pantry.json'), 'utf8')).items.find(i => i.id === id);
    return JSON.parse(fs.readFileSync(path.join(ROOT, P.accepted), 'utf8')).asset?.built || null; } catch { return null; }
}
