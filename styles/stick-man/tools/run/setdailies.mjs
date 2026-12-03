// A made set's dailies: the set in a three-line film of its own (the recipe's world grammar, the lead in it), rendered as
// stills for station 5: still-1 (EWS, the style frame), still-2 (WS), still-3 (MS), strip.jpg (the three side by side, the
// size question) and close.jpg (the wide, the object questions); requests.json, every request the page made while the set
// alone was built (probeSet), which station 5 reads for the set's licence.
//   node styles/stick-man/tools/run/setdailies.mjs <slug> --out <dir> [--size 720x1280]
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url'; import { createHash } from 'node:crypto';
import { run } from '../../../../kit/env.mjs';
import { buildFilm } from './oneline-plan.mjs';
import { readPlace, setFile, setModule } from '../../stations/places.mjs';
import { serveFiles, launchGpu } from '../render/pageserver.mjs';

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

/** every request the page makes while the set alone is built on the kit's world (setprobe.html), the kit loaded before
 *  -> { origin, module, sha256, requests: [url] } */
export async function probeSet(slug) {
  const file = setFile(slug), P = readPlace(file), module = setModule(slug);
  const server = await serveFiles(ROOT), origin = `http://127.0.0.1:${server.address().port}`, browser = await launchGpu();
  try {
    const page = await browser.newPage(), requests = []; let on = false;
    page.on('request', r => { if (on) requests.push(r.url()); });
    await page.goto(`${origin}/styles/stick-man/tools/run/setprobe.html`);
    await page.waitForFunction(() => window.__booted === true, null, { timeout: 60000 });
    on = true;
    const built = await page.evaluate(([m, p]) => window.__go(m, p), [module, P]);
    await page.waitForTimeout(1500);
    if (built !== 'ok') throw new Error(`${slug} did not build alone: ${built}`);
    return { origin, module, sha256: createHash('sha256').update(fs.readFileSync(file)).digest('hex'), requests };
  } finally { await browser.close(); server.close(); }
}

export async function setDailies(slug, out, { w = 720, h = 1280 } = {}) {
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
    fs.writeFileSync(path.join(out, 'requests.json'), JSON.stringify(await probeSet(slug), null, 1) + '\n');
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
  try { const r = await setDailies(a[0], path.resolve(opt('out')), { w, h }); console.log(`PASS ${r.stills.length} stills, strip, close -> ${path.relative(process.cwd(), path.dirname(r.strip))}`); }
  catch (e) { console.error(`FAIL ${e.message}`); process.exit(1); }
}
