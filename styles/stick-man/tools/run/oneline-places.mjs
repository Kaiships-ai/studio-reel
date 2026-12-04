// The place step of oneline.mjs: the script's places -> the world bible -> one set line per place in the order sheet ->
// each place's set from the pantry (stations/places.mjs), else made in code (make-prop's set path), checked, rendered,
// accepted (station 5) and found in the pantry again. A place is never built in a set it does not name: a set that
// cannot be made or accepted stops the run (exit 2).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
const ST = 'styles/stick-man/stations';
export const SET_CAP_MIN = 45;

/** each place's era as station 4 reads it: { id: 'modern' | 'period' | null } */
export async function placeEras(plan) {
  const { eraOf } = await import('../../stations/breakdown.mjs');
  return Object.fromEntries(plan.places.map(p => [p.id, eraOf({ era: p.era })]));
}
/** the world bible from the script's places: its era, its places, one palette row per place with the lines there */
export function placesBible(plan) {
  const at = p => plan.lines.filter(l => l.world === p.id).map(l => l.id).join(' ');
  const rows = plan.places.map(p => `| ${p.id} (${at(p)}) | ${p.what} | ${p.palette.join(' ')} | the script's palette |`).join('\n');
  return `# ${plan.title || 'oneline'}: world bible (the script's places)\n\n## One era\n${[...new Set(plan.places.map(p => p.era))].join('; ')}\n\n## One place\n${plan.places.map(p => `${p.id}: ${p.what}`).join('\n')}\n\n## One palette\n| Where | What | Colours | Reads |\n|---|---|---|---|\n${rows}\n`;
}
/** the order sheet's storyboard: one shot a line, its set the line's place, the place's reference photo its panel. The panel
 *  is a photo of any real place of that kind (refKind 'photo'), so its colours are not the order: the place's palette is */
export const placesBoard = (plan, slug) => ({ film: slug, shots: plan.lines.map(l => ({ id: l.id, kind: 'shot', size: l.size || 'WS', set: plan.places.find(p => p.id === l.world).what, props: [], panels: [`refs/${l.world}_m.jpg`], refKind: 'photo' })) });

/** the set maker's argv: no shell, no web, no settings or hooks of this machine; it reads only the repo, none of its .env files, and may write only
 *  its one file, `jailed`, inside its own folder (its cwd), which the place step then copies into the kit */
export const makerArgs = (jailed, brief) => ['-p', '--model', 'opus', '--effort', 'medium', '--output-format', 'json',
  '--tools', 'Read,Glob,Grep,Edit,Write', '--permission-mode', 'dontAsk', '--allowedTools', `Read(/${ROOT}/**),Edit(./${path.basename(jailed)}),Write(./${path.basename(jailed)})`,
  '--disallowedTools', `Read(/${ROOT}/**/.env*)`, '--add-dir', ROOT, '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', brief];

function makerFault(m, bin, cap) {
  if (m.error?.code === 'ENOENT') return `the set maker "${bin}" is not installed or not on PATH (spawn ${bin} ENOENT)`;
  if (m.error?.code === 'ETIMEDOUT' || m.signal) return `the set was not made within its ${cap} min cap`;
  if (m.error) return `the set maker "${bin}" could not start: ${m.error.code || m.error.message}`;
  if (m.status !== 0) return `the set maker ended with exit ${m.status}: ${(m.stderr || '').trim().slice(-300)}`;
  return null;
}

/** each place -> its set: found in the pantry, or made, checked, rendered and accepted. `claude` is the set maker's binary;
 *  `fetcher`, `setsDir`, `rows`, `dailies` and `station` (runs a station script) replace the network, the kit's set folder,
 *  the pantry, the render and the stations in a test */
export async function runPlaces({ FILM, slug, plan, LOG, save, refs = null, cap = SET_CAP_MIN, judges = 3, claude = 'claude', fetcher, setsDir, rows, dailies, station }) {
  const rel = p => path.relative(ROOT, p), out = LOG.places = [];
  const { breakdown } = await import('../../stations/breakdown.mjs');
  const PL = await import('../../stations/places.mjs'), { core } = await import('../../stations/lib.mjs');
  const dir = setsDir || PL.SETS_DIR, pantry = rows || (() => PL.placeRows(undefined, dir));
  const render = dailies || (await import('./setdailies.mjs')).setDailies;
  const run = station || ((script, args, ms) => spawnSync(process.execPath, [path.join(ST, script), ...args], { cwd: ROOT, encoding: 'utf8', timeout: ms, maxBuffer: 64 << 20 }));
  for (const d of ['bible', 'stations', 'refs']) fs.mkdirSync(path.join(FILM, d), { recursive: true });
  const bible = path.join(FILM, 'bible', 'WORLD.md'), board = path.join(FILM, 'stations', 'places-board.json');
  fs.writeFileSync(bible, placesBible(plan));
  fs.writeFileSync(board, JSON.stringify(placesBoard(plan, slug), null, 1) + '\n');
  const O = await breakdown(FILM, { storyboard: board, bible, pantry: [], setsApart: true });
  const lineOf = p => O.missing.find(l => l.cat === 'set' && l.shots.some(s => plan.lines.find(x => x.id === s)?.world === p.id));
  const writeOrder = () => fs.writeFileSync(path.join(FILM, 'order.json'), JSON.stringify(O, null, 1));
  writeOrder();

  for (const p of plan.places) {
    const t = Date.now(), r = { place: p.id, what: p.what, start: new Date(t).toISOString(), machine: /pro/i.test(os.hostname()) ? 'Pro' : 'Air', usd: 0, tokens: 0 }, line = lineOf(p);
    out.push(r);
    const stop = why => { throw new Error(`place ${p.id}: ${why}`); };
    const done = (set, how, why) => { p.set = set; Object.assign(r, { how, set: set.kind === 'kit' ? `world/${set.world}` : set.slug, why, s: +((Date.now() - t) / 1000).toFixed(1) });
      if (line) Object.assign(line, { status: how === 'made' ? 'made' : 'have', via: [set.via || set.slug], reason: why }); writeOrder(); save();
      console.log(`[oneline] place ${p.id}: ${how} ${r.set} (${why})`); };
    const have = pantry();
    let R = PL.resolvePlace(p, have);
    if (R.kind !== 'build') { done(R, 'have', R.why); continue; }
    if (!line) stop('no set line in the order sheet for its lines');
    r.need = R.why;
    const lineSlug = core(line.name).slice(-2).join('-'), acceptedSlugs = new Set(have.filter(x => x.kind === 'built').map(x => x.slug));
    const s = [lineSlug, `${lineSlug}-${p.id}`].find(x => !acceptedSlugs.has(x)) || stop(`the accepted sets ${lineSlug} and ${lineSlug}-${p.id} are made for other places`);
    const file = PL.setFile(s, dir), D = path.join(FILM, 'stations', 'dailies', `set-${s}`);
    const ref = path.join(FILM, 'refs', `${p.id}_m.jpg`), own = refs && path.join(refs, `${p.id}.jpg`);
    if (own && fs.existsSync(own)) fs.copyFileSync(own, ref);
    else { const f = await PL.fetchRef(p.what, ref, fetcher ? { fetcher } : {}); if (f.error) stop(`no reference photo (${f.error}); give one with --refs <dir>/${p.id}.jpg`); r.ref = f.url; }
    for (const w of new Set(line.shots.map(id => plan.lines.find(x => x.id === id)?.world))) { const to = path.join(FILM, 'refs', `${w}_m.jpg`); if (w && !fs.existsSync(to)) fs.copyFileSync(ref, to); }
    const time = plan.lines.filter(l => l.world === p.id).every(l => l.time === 'night') ? 'night' : 'day';
    const leftOnContract = fs.existsSync(file) && !PL.setFaults(file).length ? PL.readPlace(file) : null;
    const kept = !!leftOnContract && PL.placeFits(p, { id: rel(file), phrases: leftOnContract.words, time: leftOnContract.time, era: 'era' in leftOnContract ? PL.placeEra(leftOnContract.era) : null }).ok;
    const jail = path.join(FILM, 'stations', 'maker', s), jailed = path.join(jail, `${s}.js`);
    const brief = `Make a SET for a script's place, not a prop: read ${path.join(ROOT, '.claude/skills/make-prop/SKILL.md')} (its section "A set for a place") and the kit code it names under ${ROOT}. Write only ./${s}.js in your folder (it becomes ${rel(file)}); you have no shell, so the place step checks it with ${ST}/places.mjs setFaults, renders it and runs station 5 after you. Place: ${JSON.stringify({ id: p.id, what: p.what, era: p.era, palette: p.palette, time })}. Its order line is ${line.id} in ${path.join(FILM, 'order.json')}; the reference photo of the real place is ${ref}. Cap ${cap} min. Never loosen a limit.`;
    if (!kept) { fs.rmSync(jail, { recursive: true, force: true }); fs.mkdirSync(jail, { recursive: true }); }
    const m = kept ? { status: 0, stdout: '{}' } : spawnSync(claude, makerArgs(jailed, brief), { cwd: jail, encoding: 'utf8', timeout: cap * 60000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 });
    if (kept) r.reused = rel(file);
    try { const J = JSON.parse(m.stdout), u = J.usage || {}; r.usd = +(J.total_cost_usd || 0).toFixed(4); r.tokens = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); } catch { /* killed: no usage */ }
    r.make_s = +((Date.now() - t) / 1000).toFixed(1); save();
    const mf = makerFault(m, claude, cap); if (mf) stop(mf);
    if (!kept) { if (!fs.existsSync(jailed)) stop(`the set maker wrote no ${rel(jailed)}`); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.copyFileSync(jailed, file); }
    const F = PL.setFaults(file); if (F.length) stop(`${rel(file)} breaks the set contract: ${F.join('; ')}`);
    await render(s, D);
    const sp = run('spec.mjs', [rel(FILM), '--only', line.id], 120000);
    if (sp.status !== 0) stop(`spec sheet ${line.id}: ${(sp.stdout + sp.stderr).trim().split('\n').slice(-2).join(' | ')}`);
    const spec = path.join(FILM, 'specs', `${line.id}.json`), a = run('accept.mjs', [rel(spec), '--set', s, '--frame', rel(path.join(D, 'still-1.jpg')), '--dailies', rel(D), '--judge', String(judges)], 900000);
    r.accept = (a.stdout || '').trim().split('\n').at(-1); r.verdict = rel(spec.replace(/\.json$/, '.verdict.json'));
    try { for (const x of JSON.parse(fs.readFileSync(spec.replace(/\.json$/, '.verdict.json'), 'utf8')).reads || []) { r.usd = +(r.usd + (x.cost_usd || 0)).toFixed(4); r.tokens += x.tokens || 0; } } catch { /* no verdict */ }
    if (a.status !== 0) stop(`station 5 did not accept the set ${s}: ${r.accept}`);
    R = PL.resolvePlace(p, pantry());
    if (R.kind !== 'built' || R.slug !== s) stop(`${s} was accepted but the pantry does not stand it in the place (${R.why})`);
    r.kept = (r.accept.match(/-> (accepted\/\S+)/) || [])[1] || null;
    done(R, 'made', `made and accepted: ${r.kept}`);
  }
  return out;
}
