// A made set's dailies: the set in a three-line film of its own (the recipe's world grammar, the lead in it), rendered as
// stills for station 5: still-1 (EWS, the style frame), still-2 (WS), still-3 (MS), strip.jpg (the three side by side, the
// size question) and close.jpg (the wide, the object questions).
//   node styles/stick-man/tools/run/setdailies.mjs <slug> --out <dir> [--size 720x1280]
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { buildFilm } from './oneline-plan.mjs';
import { readPlace, setFile, setModule } from '../../stations/places.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
export const DAILY_LAYERS = ['light', 'frame', 'camera', 'world', 'surface', 'mood'];
const LINES = [['EWS', 'Idle_Stand_Loop'], ['WS', 'Idle_LookAround_Loop'], ['MS', 'Gest_Point_Once']];

/** the dailies film of one set: { plan, words } (each line 2 s) */
export function dailiesPlan(slug, P) {
  const plan = { title: `${slug} dailies`, mood: 'upbeat', lead: 'OTIS', places: [{ id: slug, what: P.about, era: 'any', palette: ['#808080', '#ffffff'], set: { kind: 'built', slug, module: setModule(slug), place: P } }],
    lines: LINES.map(([size, action], i) => ({ id: `L0${i + 1}`, beat: 'hook', text: 'one two three', world: slug, time: P.time, action, expr: 'neutral', size, see: P.about, must_show: [{ kind: 'figure' }] })) };
  const words = plan.lines.flatMap((l, i) => ['one', 'two', 'three'].map((w, k) => ({ line: l.id, word: w, t0: i * 2 + k * 0.5, t1: i * 2 + k * 0.5 + 0.4 })));
  return { plan, words };
}

export function setDailies(slug, out, { w = 720, h = 1280 } = {}) {
  const P = readPlace(setFile(slug)); if (!P) throw new Error(`${slug}: no set module with a PLACE line`);
  const name = `setdailies-${slug}-${Date.now().toString(36)}`, film = path.join(ROOT, 'films', name);
  const must = (r, what) => { if (r.status !== 0) throw new Error(`${what}: ${(r.stderr || r.error?.message || '').toString().trim().split('\n').slice(-4).join(' | ')}`); return r; };
  must(run('node', [path.join(ROOT, 'styles/stick-man/tools/run/new_film.mjs'), name], { capture: true, timeout: 60000 }), 'new_film');
  try {
    const { plan, words } = dailiesPlan(slug, P), B = buildFilm(plan, words, name, 30, DAILY_LAYERS);
    for (const [f, t] of Object.entries(B.files)) fs.writeFileSync(path.join(film, f), t);
    fs.writeFileSync(path.join(film, 'storyboard.json'), JSON.stringify(B.storyboard, null, 1) + '\n');
    fs.writeFileSync(path.join(film, 'vo/words.json'), JSON.stringify(words));
    const mids = B.acts[0].lines.map((id, i) => 30 + i * 60);
    fs.mkdirSync(out, { recursive: true });
    must(run('node', [path.join(ROOT, 'styles/stick-man/tools/render/shot.mjs'), '--film', `films/${name}`, '--frames', mids.join(','), '--out', path.join(film, 'review/d_%d.jpg'), '--w', String(w), '--h', String(h)], { capture: true, timeout: 600000 }), 'shot.mjs');
    const stills = mids.map((f, i) => { const to = path.join(out, `still-${i + 1}.jpg`); fs.copyFileSync(path.join(film, `review/d_${f}.jpg`), to); return to; });
    fs.copyFileSync(stills[0], path.join(out, 'close.jpg'));
    must(run('ffmpeg', ['-y', '-v', 'error', ...stills.flatMap(s => ['-i', s]), '-filter_complex', `hstack=inputs=${stills.length}`, path.join(out, 'strip.jpg')], { capture: true, timeout: 60000 }), 'strip');
    return { stills, strip: path.join(out, 'strip.jpg'), close: path.join(out, 'close.jpg'), frame: stills[0] };
  } finally { fs.rmSync(film, { recursive: true, force: true }); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(`--${k}`); return i > 0 ? a[i + 1] : undefined; };
  if (!a[0] || !opt('out')) { console.error('usage: setdailies.mjs <slug> --out <dir> [--size 720x1280]'); process.exit(2); }
  const [w, h] = (opt('size') || '720x1280').split('x').map(Number);
  try { const r = setDailies(a[0], path.resolve(opt('out')), { w, h }); console.log(`PASS ${r.stills.length} stills, strip, close -> ${path.relative(process.cwd(), path.dirname(r.strip))}`); }
  catch (e) { console.error(`FAIL ${e.message}`); process.exit(1); }
}
