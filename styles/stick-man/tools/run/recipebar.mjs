// The bar row of a recipe: its fixed bar script built twice (the recipe, and --recipe none), scored blind against rick clips.
//   node styles/stick-man/tools/run/recipebar.mjs render <format> v1|bare <out> [--env <.env>]   a Mac Pro job (tools/run/projob.mjs): one 720p
//        build -> <out>/<kind>.mp4; --env links the key file into a job slot that has none
//   node styles/stick-man/tools/run/recipebar.mjs judge <format> --v1 <mp4> --bare <mp4> --refs <dir of rick mp4s> [--n 5] [--out <dir>]
//        -> recipes/bar/<format>.json, the recipe's status from its verdict, the formats/README.md table, <out>/sbs.mp4 and stills.jpg
//   node styles/stick-man/tools/run/recipebar.mjs check                          exit 1 on a fault barFaults() names
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { sheet } from '../review/abtest.mjs';
import { claudeJson } from '../review/claude_headless.mjs';
import { recipeIds, readRecipe, writeReadme } from './recipe.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
const STYLE = path.resolve(HERE, '../..'), RECIPES = path.join(STYLE, 'recipes'), BAR = path.join(RECIPES, 'bar');
export const CONTROL = [0.4, 0.6];
export const SIZE = '720x1280';
const SYSTEM = 'You are a viewer scrolling short vertical videos on a phone. You are shown contact sheets of two different short videos: row A on top, row B below, 8 frames each, left to right in time. Judge which one is the better-made short that you would keep watching: the picture, light and colour, the characters and their acting, the places and props, how clear each frame reads at phone size. Pick one; there are no ties. Reply with JSON only: {"winner": "A" | "B", "reasons": ["short reason", ...]}';

const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export const barFile = format => path.join(BAR, `${format}.json`);
export const scriptFile = format => path.join(BAR, `${format}.script.json`);

export function recipeSha(id, recipes = RECIPES) {
  const R = JSON.parse(fs.readFileSync(path.join(recipes, `${id}.json`), 'utf8'));
  delete R.status;
  return crypto.createHash('sha256').update(JSON.stringify(R)).update(fs.readFileSync(path.join(STYLE, 'looks', `${R.look}.js`))).digest('hex');
}

const isRick = id => id.startsWith('rick:');
function share(reads, seat, rival) {
  const hit = reads.filter(r => r.shown.includes(seat) && rival(r.shown.find(x => x !== seat)));
  return hit.length ? +(hit.filter(r => r.shown[r.winner === 'A' ? 0 : 1] === seat).length / hit.length).toFixed(3) : null;
}
export function numbers(reads) {
  const ricks = [...new Set(reads.flatMap(r => r.shown).filter(isRick))].sort();
  const control = Object.fromEntries(ricks.map(r => [r, share(reads, r, x => isRick(x) && x !== r)]));
  const c = Object.values(control).filter(v => v != null);
  return {
    v1_vs_rick: share(reads, 'v1', isRick), bare_vs_rick: share(reads, 'bare', isRick), v1_vs_bare: share(reads, 'v1', x => x === 'bare'),
    control: { per_clip: control, min: c.length ? Math.min(...c) : null, max: c.length ? Math.max(...c) : null },
    picks_A: reads.length ? +(reads.filter(r => r.winner === 'A').length / reads.length).toFixed(3) : null, reads: reads.length,
  };
}
export function verdict(N) {
  const trusted = N.control.min != null && N.control.min >= CONTROL[0] && N.control.max <= CONTROL[1];
  if (!trusted) return { status: 'candidate', why: `the rick-vs-rick control is ${N.control.min}-${N.control.max}, outside ${CONTROL.join('-')}: the judge is not trustworthy` };
  if (N.v1_vs_bare > 0.5 && N.v1_vs_rick > N.bare_vs_rick) return { status: 'default', why: `v1 beats the bare build: ${N.v1_vs_bare} head to head, ${N.v1_vs_rick} vs ${N.bare_vs_rick} against rick` };
  return { status: 'candidate', why: `v1 does not beat the bare build: ${N.v1_vs_bare} head to head, ${N.v1_vs_rick} vs ${N.bare_vs_rick} against rick` };
}

export function pairs(refs) {
  const ids = refs.map(r => r.id), out = [];
  for (const r of ids) out.push(['v1', r], ['bare', r]);
  ids.forEach((a, i) => ids.slice(i + 1).forEach(b => out.push([a, b])));
  out.push(['v1', 'bare']);
  return out.flatMap(([a, b]) => [[a, b], [b, a]]);
}

async function pool(jobs, width) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: width }, async () => { while (next < jobs.length) { const k = next++; out[k] = await jobs[k](); } }));
  return out;
}

export async function judge({ files, n, work, review = claudeJson, width = 4 }) {
  fs.mkdirSync(work, { recursive: true });
  const refs = Object.keys(files).filter(isRick).map(id => ({ id }));
  const jobs = pairs(refs).flatMap(shown => {
    const img = sheet(files[shown[0]], files[shown[1]], path.join(work, `${shown.join('__').replace(/[^a-z0-9_-]/gi, '-')}.jpg`));
    const data = fs.readFileSync(img).toString('base64');
    return Array.from({ length: n }, (_, judge) => async () => {
      for (let tries = 0; ; tries++) {
        try {
          const raw = await review([{ type: 'text', text: 'Which short is better made, A (top row) or B (bottom row)?' }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }], SYSTEM);
          const winner = String(raw?.winner || '').toUpperCase();
          if (winner !== 'A' && winner !== 'B') throw new Error(`winner ${JSON.stringify(raw?.winner)}`);
          return { shown, judge, winner, reasons: (Array.isArray(raw.reasons) ? raw.reasons : [raw.reasons]).filter(Boolean).map(String).slice(0, 4) };
        } catch (e) { if (tries >= 2) return { shown, judge, lost: e.message.slice(0, 200) }; }
      }
    });
  });
  const all = await pool(jobs, width);
  return { reads: all.filter(r => !r.lost), lost: all.filter(r => r.lost) };
}

export function barRow({ format, files, reads, lost, n, script }) {
  const N = numbers(reads), V = verdict(N);
  return {
    recipe: format, recipe_sha: recipeSha(format), blind: true, script: { file: path.relative(ROOT, script), sha256: sha256(script) },
    renders: Object.fromEntries(Object.entries(files).map(([id, f]) => [id, { file: path.basename(f), sha256: sha256(f) }])),
    judge: { model: 'sonnet', fresh_per_read: true, per_ordered_pair: n, lost: lost.length, sheet: 'abtest.mjs sheet(): 8 frames a row, row A on top' },
    numbers: N, verdict: V.status, why: V.why, reads,
  };
}

export function barFaults({ recipes = RECIPES, bar = BAR } = {}) {
  const F = [], ids = fs.readdirSync(recipes).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  for (const id of ids) {
    const R = JSON.parse(fs.readFileSync(path.join(recipes, `${id}.json`), 'utf8')), f = path.join(bar, `${id}.json`);
    if (!fs.existsSync(f)) { if (R.status === 'default') F.push(`${id}: status default with no bar row (recipes/bar/${id}.json); run recipebar.mjs`); continue; }
    const B = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (B.blind !== true) F.push(`${id}: the bar row is not blind`);
    if (JSON.stringify(numbers(B.reads || [])) !== JSON.stringify(B.numbers)) F.push(`${id}: the bar row's numbers are not the ones its reads give (a hand edit); run recipebar.mjs judge again`);
    const V = verdict(numbers(B.reads || []));
    if (V.status !== B.verdict) F.push(`${id}: the bar row's verdict ${B.verdict} is not its reads' ${V.status}`);
    if (R.status === 'default' && V.status !== 'default') F.push(`${id}: status default but the bar's verdict is ${V.status}`);
    if (R.status === 'default' && B.recipe_sha !== recipeSha(id, recipes)) F.push(`${id}: status default on a stale bar row (the recipe or its look changed since); run recipebar.mjs again`);
  }
  return F;
}

function stills(files, out) {
  const ids = ['v1', 'bare', Object.keys(files).find(isRick)], dur = id => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', files[id]], { capture: true }).stdout);
  const tiles = ids.flatMap(id => [0.25, 0.5, 0.75].map((at, k) => {
    const f = path.join(out, `.still-${id.replace(/\W/g, '-')}-${k}.jpg`);
    run('ffmpeg', ['-y', '-v', 'error', '-ss', String(dur(id) * at), '-i', files[id], '-frames:v', '1', '-vf', `scale=360:640,drawtext=text='${id.replace(':', ' ')} ${at * 100}%':x=10:y=10:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6`, f], { capture: true });
    return f;
  }));
  run('ffmpeg', ['-y', '-v', 'error', ...tiles.flatMap(t => ['-i', t]), '-filter_complex', `xstack=inputs=9:layout=${[0, 1, 2].flatMap(r => [0, 1, 2].map(c => `${c * 360}_${r * 640}`)).join('|')}`, '-q:v', '3', path.join(out, 'stills.jpg')], { capture: true });
  for (const t of tiles) fs.rmSync(t, { force: true });
  const ins = ids.flatMap(id => ['-i', files[id]]);
  run('ffmpeg', ['-y', '-v', 'error', ...ins, '-filter_complex', `${ids.map((_, i) => `[${i}:v]scale=360:640,setsar=1,fps=30[v${i}]`).join(';')};[v0][v1][v2]hstack=inputs=3[v]`, '-map', '[v]', '-map', '0:a?', '-shortest', '-c:v', 'libx264', '-crf', '26', '-pix_fmt', 'yuv420p', path.join(out, 'sbs.mp4')], { capture: true, timeout: 600000 });
}

function renderOne(format, kind, out, env) {
  if (env && !fs.existsSync(path.join(ROOT, '.env'))) fs.symlinkSync(path.resolve(env), path.join(ROOT, '.env'));
  const S = JSON.parse(fs.readFileSync(scriptFile(format), 'utf8')), slug = `bar-${format}-${kind}-${process.env.JOB_ID || Date.now()}`;
  const args = [path.join(HERE, 'oneline.mjs'), S.topic, '--format', format, '--script', scriptFile(format), '--auto', '--storyreel', 'warn', '--size', SIZE, '--out', `films/${slug}`, ...(kind === 'bare' ? ['--recipe', 'none'] : [])];
  const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit', timeout: 90 * 60000 });
  const film = fs.readdirSync(path.join(ROOT, 'films')).filter(d => d.startsWith(slug)).sort().at(-1), log = path.join(ROOT, 'films', film, 'oneline.json');
  fs.mkdirSync(out, { recursive: true }); fs.copyFileSync(log, path.join(out, `${kind}.oneline.json`));
  const mp4 = JSON.parse(fs.readFileSync(log, 'utf8')).outputs?.mp4;
  if (r.status || !mp4) { console.error(`oneline ${kind} exit ${r.status}: no mp4 (films/${film}/oneline.json)`); process.exit(1); }
  fs.copyFileSync(path.join(ROOT, mp4), path.join(out, `${kind}.mp4`));
  console.log(`${kind}: ${path.join(out, `${kind}.mp4`)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, format, ...rest] = process.argv.slice(2), opt = k => { const i = rest.indexOf(`--${k}`); return i >= 0 ? rest[i + 1] : undefined; };
  if (cmd === 'check') { const F = barFaults(); for (const f of F) console.error(f); console.log(F.length ? `recipebar: ${F.length} fault(s)` : 'recipebar: ok'); process.exit(F.length ? 1 : 0); }
  if (!recipeIds().includes(format || '') || !fs.existsSync(scriptFile(format))) { console.error(`usage: recipebar.mjs render|judge <format with a recipe and recipes/bar/<format>.script.json> ... | check`); process.exit(2); }
  if (cmd === 'render') {
    if (!['v1', 'bare'].includes(rest[0]) || !rest[1]) { console.error('usage: recipebar.mjs render <format> v1|bare <out>'); process.exit(2); }
    renderOne(format, rest[0], path.resolve(rest[1]), opt('env'));
  } else if (cmd === 'judge') {
    const dir = opt('refs'), n = Number(opt('n') || 5), out = path.resolve(opt('out') || path.join(ROOT, 'films', `bar-${format}`));
    if (!opt('v1') || !opt('bare') || !dir || !(n >= 1)) { console.error('usage: recipebar.mjs judge <format> --v1 <mp4> --bare <mp4> --refs <dir> [--n 5] [--out <dir>]'); process.exit(2); }
    const refs = fs.readdirSync(dir).filter(f => f.endsWith('.mp4')).sort();
    if (refs.length < 2) { console.error(`${dir}: the control needs at least 2 rick clips`); process.exit(2); }
    const files = { v1: path.resolve(opt('v1')), bare: path.resolve(opt('bare')), ...Object.fromEntries(refs.map(f => [`rick:${f.replace(/^ref-|\.mp4$/g, '')}`, path.join(dir, f)])) };
    const { reads, lost } = await judge({ files, n, work: path.join(out, 'sheets') });
    const row = barRow({ format, files, reads, lost, n, script: scriptFile(format) });
    fs.mkdirSync(BAR, { recursive: true }); fs.writeFileSync(barFile(format), JSON.stringify(row, null, 1) + '\n');
    const rf = path.join(RECIPES, `${format}.json`);
    fs.writeFileSync(rf, fs.readFileSync(rf, 'utf8').replace(/"status": "[a-z]+"/, `"status": "${row.verdict}"`));
    if (readRecipe(format).error) throw new Error(readRecipe(format).error);
    writeReadme();
    stills(files, out);
    console.log(JSON.stringify({ numbers: { ...row.numbers }, verdict: row.verdict, why: row.why, lost: lost.length, out }, null, 1));
  } else { console.error('usage: recipebar.mjs render|judge|check'); process.exit(2); }
}
