// film.json, the one file a film plays from (shape: engine/filmjson.js).
//   node styles/stick-man/tools/run/filmjson.mjs from films/<name>    reel.js + reel2.js + storyboard.json -> film.json, then checks
//                                                                      that film.json gives back the same reels
//   node styles/stick-man/tools/run/filmjson.mjs reels films/<name>   film.json -> reel.js + reel2.js + storyboard.json (for tools
//                                                                      that still read the reels)
import fs from 'node:fs'; import path from 'node:path';
import { pathToFileURL } from 'node:url';
import '../render/reel_load.mjs';   // the hook that lets a reel's absolute '/styles/...' and '/films/...' imports load in node
import { fromAct, toReels } from '#engine/filmjson.js';

const [cmd, dir] = process.argv.slice(2);
if (!['from', 'reels'].includes(cmd) || !dir) { console.error('usage: filmjson.mjs from|reels films/<name>'); process.exit(2); }
const at = f => path.join(dir, f), FILM = 'film.json', HAIR = '/styles/stick-man/kit/film.js';

// a reel module -> its imports (in order), its person() calls, its CUTS and its data. The header runs with its imports bound (a reel
// may take its data from another module: `import { HALL } from '/films/x/acts.js'; export default HALL`, or call polishAt from the
// kit), loaded by tools/render/reel_load.mjs's hook; person and toonHair stay the recording ones, so the people are kept as written.
const IMPORT = /^import\s+(?:([\s\S]*?)\s+from\s+)?['"]([^'"]+)['"];?/gm;
async function readReel(f) {
  const s = fs.readFileSync(at(f), 'utf8'), i = s.indexOf('export default'), head = s.slice(0, i);
  const modules = [...head.matchAll(IMPORT)].map(m => m[2]);
  const people = {}, bound = { person: ({ name, ...p }) => { people[name] = p; }, toonHair: (...a) => ({ toonHair: a }) };
  for (const [, spec, mod] of head.matchAll(IMPORT)) {
    if (!spec) continue;
    const names = [], ns = /\*\s*as\s+(\w+)/.exec(spec), brace = /\{([^}]*)\}/.exec(spec), dflt = /^\s*(\w+)\s*(?:,|$)/.exec(spec.replace(/\{[^}]*\}/, '{}'));
    if (dflt && dflt[1] !== 'as') names.push(['default', dflt[1]]);
    for (const x of (brace?.[1] || '').split(',').map(t => t.trim()).filter(Boolean)) { const [n, , l] = x.split(/\s+/); names.push([n, l || n]); }
    const want = names.filter(([, l]) => !(l in bound)); if (!want.length && !ns) continue;
    const M = await import(mod.startsWith('/') ? mod : pathToFileURL(path.resolve(dir, mod)).href);
    if (ns) bound[ns[1]] = M;
    for (const [n, l] of want) bound[l] = M[n];
  }
  const code = head.replace(IMPORT, '').replace(/^export\s+const\s/gm, 'const '), expr = s.slice(i + 'export default'.length).trim().replace(/;\s*$/, '');
  const ids = Object.keys(bound), vals = Object.values(bound);
  const run = new Function(...ids, `${code}\nreturn [typeof CUTS === 'undefined' ? null : CUTS, (${expr})];`);
  const [CUTS, data] = run(...vals);
  return { modules, people, cuts: CUTS, data: JSON.parse(JSON.stringify(data)) };
}

if (cmd === 'from') {
  const r1 = await readReel('reel.js'), r2 = fs.existsSync(at('reel2.js')) ? await readReel('reel2.js') : null;
  const sb = fs.existsSync(at('storyboard.json')) ? JSON.parse(fs.readFileSync(at('storyboard.json'), 'utf8')) : undefined;
  const F = { film: 'film/1', modules: [...new Set([...r1.modules, ...(r2?.modules || [])])], people: { ...r2?.people, ...r1.people },
    ...(r1.cuts ? { cuts: r1.cuts } : {}), ...(sb ? { storyboard: sb } : {}), acts: [r1.data, ...(r2?.data.acts || [])].map(fromAct) };
  if (!Object.keys(F.people).length) delete F.people;
  // the sound lane and the voice come from filmsound.mjs, not from the reels: a rebuild keeps them
  const old = fs.existsSync(at(FILM)) ? JSON.parse(fs.readFileSync(at(FILM), 'utf8')) : {};
  for (const k of ['sound', 'voice']) if (old[k]) F[k] = old[k];
  fs.writeFileSync(at(FILM), JSON.stringify(F) + '\n');
  // the check: film.json gives back each reel's data, key for key (act keys and make ids in any order, everything else in order)
  const byKey = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a < b ? -1 : 1));
  const sortTop = o => o && JSON.stringify(byKey({ ...o, ...(o.make ? { make: byKey(o.make) } : {}) }));
  const { R1, R2 } = toReels(F), bad = [];
  if (sortTop(R1) !== sortTop(r1.data)) bad.push('reel.js');
  if (r2) { if (JSON.stringify(R2.frames) !== JSON.stringify(r2.data.frames) || JSON.stringify(R2.lines) !== JSON.stringify(r2.data.lines)) bad.push('reel2.js frames/lines');
    R2.acts.forEach((d, k) => { if (sortTop(d) !== sortTop(r2.data.acts[k])) bad.push(`reel2.js act ${d.name}`); });
    for (const k of Object.keys(r2.data)) if (!['frames', 'lines', 'acts'].includes(k)) bad.push(`reel2.js key ${k} has no place in film.json`); }
  console.log(`film.json: ${F.acts.length} acts, ${F.modules.length} modules, ${Object.keys(F.people || {}).length} people, ${(fs.statSync(at(FILM)).size / 1024).toFixed(0)} KB; round trip ${bad.length ? 'DIFFERS: ' + bad.join(', ') : 'same'}`);
  process.exit(bad.length ? 1 : 0);
}

// reels: film.json -> the reel modules (the same head on both: reel.js runs it first, reel2.js again, as oneline writes them)
const F = JSON.parse(fs.readFileSync(at(FILM), 'utf8')), { R1, R2 } = toReels(F);
const hair = h => `toonHair(${h.toonHair.map(x => JSON.stringify(x)).join(', ')})`;
const head = `// ${path.basename(dir)}: written by styles/stick-man/tools/run/filmjson.mjs from film.json. Edit film.json, not this file.\n`
  + F.modules.map(m => m === HAIR && F.people ? `import { person, toonHair } from '${m}';\n` : `import '${m}';\n`).join('')
  + Object.entries(F.people || {}).map(([name, { hair: hs, ...p }]) => `person(${JSON.stringify({ name, ...p }).slice(0, -1)}${hs ? `, hair: [${hs.map(hair).join(', ')}]` : ''} });\n`).join('');
fs.writeFileSync(at('reel.js'), `${head}${F.cuts ? `export const CUTS = ${JSON.stringify(F.cuts)};\n` : ''}\nexport default ${JSON.stringify(R1)};\n`);
if (R2) fs.writeFileSync(at('reel2.js'), `${head}\nexport default ${JSON.stringify(R2)};\n`);
if (F.storyboard) fs.writeFileSync(at('storyboard.json'), JSON.stringify(F.storyboard, null, 1) + '\n');
console.log(`reels: reel.js${R2 ? ' + reel2.js' : ''}${F.storyboard ? ' + storyboard.json' : ''} from ${FILM}`);
