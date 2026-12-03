import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { contactRow, stack } from '../review/abtest.mjs';
import { claudeJson } from '../review/claude_headless.mjs';
import { recipeIds, setStatus, writeReadme } from './recipe.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
const STYLE = path.resolve(HERE, '../..'), RECIPES = path.join(STYLE, 'recipes'), BAR = path.join(RECIPES, 'bar');
export const CONTROL = [0.4, 0.6];
const USAGE = `recipebar.mjs render <format> v1|bare <out> [--env <.env>]
recipebar.mjs judge <format> --v1 <mp4> --bare <mp4> --refs <dir of rick mp4s> [--n 5] [--out <dir>]
recipebar.mjs check`;
export const SIZE = '720x1280';
export const SYSTEM = fs.readFileSync(path.join(HERE, 'recipebar.question.txt'), 'utf8').trim(), ASK = 'Which is closer to R: A (middle row) or B (bottom row)?';

const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export const barFile = format => path.join(BAR, `${format}.json`);
export const scriptFile = format => path.join(BAR, `${format}.script.json`);

export function recipeSha(id, recipes = RECIPES) {
  const R = JSON.parse(fs.readFileSync(path.join(recipes, `${id}.json`), 'utf8'));
  delete R.status;
  return crypto.createHash('sha256').update(JSON.stringify(R)).update(fs.readFileSync(path.join(STYLE, 'looks', `${R.look}.js`))).digest('hex');
}

// a read shows [R, A, B] (rows top to bottom) and says which of A, B is closer to R, or SAME. Ids: v1, bare, rick:<clip>, its rows
// rick:<clip>#early and #late (frames a quarter and three quarters of a step after the plain row's) and its halves #h0, #h1.
// The controls: a clip's #early and #late rows are equally close to any R, since two other rick clips, or one clip's two halves,
// are not; a clip's own second half is closer to its first half than another clip's is
const isRick = id => id.startsWith('rick:'), film = id => id.replace(/#(h[01]|early|late)$/, ''), isHalf = id => /#h[01]$/.test(id);
const picked = r => r.shown[r.closer === 'A' ? 1 : 2];
const rate = (hit, win) => hit.length ? +(hit.reduce((s, r) => s + (r.closer === 'SAME' ? 0.5 : win(r) ? 1 : 0), 0) / hit.length).toFixed(3) : null;
const share = (reads, seat, rival) => rate(reads.filter(r => !isHalf(r.shown[0]) && r.shown.slice(1).includes(seat) && rival(r.shown.slice(1).find(x => x !== seat))), r => picked(r) === seat);
export function numbers(reads) {
  const twins = reads.filter(r => r.shown.slice(1).some(x => x.endsWith('#late'))), early = r => picked(r).endsWith('#early');
  const control = Object.fromEntries([...new Set(twins.map(r => r.shown[0]))].sort().map(R => [R, rate(twins.filter(r => r.shown[0] === R), early)]));
  const c = Object.values(control).filter(v => v != null);
  return {
    v1_vs_rick: share(reads, 'v1', isRick), bare_vs_rick: share(reads, 'bare', isRick), v1_vs_bare: share(reads, 'v1', x => x === 'bare'),
    control: { all: rate(twins, early), per_clip: control, min: c.length ? Math.min(...c) : null, max: c.length ? Math.max(...c) : null },
    same_film: rate(reads.filter(r => isHalf(r.shown[0])), r => film(picked(r)) === film(r.shown[0])),
    picks_A: rate(reads.filter(r => r.closer !== 'SAME'), r => r.closer === 'A'), reads: reads.length,
  };
}
export function verdict(N) {
  const inBand = v => v != null && v >= CONTROL[0] && v <= CONTROL[1];
  if (!inBand(N.control.all)) return { status: 'candidate', why: `the judge finds a clip's #early row closer ${N.control.all} of the time, outside ${CONTROL.join('-')}: it is not trustworthy` };
  if (!(N.same_film > CONTROL[1])) return { status: 'candidate', why: `the judge finds a rick clip's own other half closer ${N.same_film} of the time, not over ${CONTROL[1]}: it does not measure likeness` };
  if (!inBand(N.picks_A)) return { status: 'candidate', why: `the judge picks the middle row ${N.picks_A} of the time, outside ${CONTROL.join('-')}: it reads the position, not the films` };
  if (N.v1_vs_bare > 0.5 && N.v1_vs_rick > N.bare_vs_rick) return { status: 'default', why: `v1 beats the bare build: ${N.v1_vs_bare} head to head, ${N.v1_vs_rick} vs ${N.bare_vs_rick} against rick` };
  return { status: 'candidate', why: `v1 does not beat the bare build: ${N.v1_vs_bare} head to head, ${N.v1_vs_rick} vs ${N.bare_vs_rick} against rick` };
}

/** every sheet [R, A, B], A and B in both orders: for each rick clip R, v1 against bare, v1 and bare against each other rick clip,
 *  each other clip's #early row against its #late row (the null control), and R's second half against another clip's (the same-film
 *  control, under R's first half) */
export function triplets(ricks) {
  const out = [];
  for (const R of ricks) {
    const others = ricks.filter(x => x !== R);
    out.push([R, 'v1', 'bare']);
    for (const X of others) out.push([R, 'v1', X], [R, 'bare', X], [R, `${X}#early`, `${X}#late`], [`${R}#h0`, `${R}#h1`, `${X}#h1`]);
  }
  return out.flatMap(([R, A, B]) => [[R, A, B], [R, B, A]]);
}

async function pool(jobs, width) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: width }, async () => { while (next < jobs.length) { const k = next++; out[k] = await jobs[k](); } }));
  return out;
}

/** a rick clip's two halves as mp4s in work: { 'rick:x#h0': file, 'rick:x#h1': file } */
function halves(files, work) {
  const out = {};
  for (const id of Object.keys(files).filter(isRick)) {
    const d = Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', files[id]], { capture: true }).stdout) / 2;
    for (const k of [0, 1]) { const f = path.join(work, `${id.replace(/\W/g, '-')}-h${k}.mp4`); ff(['-ss', String(k * d), '-t', String(d), '-i', files[id], '-an', '-c:v', 'libx264', '-crf', '30', f]); out[`${id}#h${k}`] = f; }
  }
  return out;
}

export async function judge({ files, n, work, review = claudeJson, width = 4 }) {
  fs.mkdirSync(work, { recursive: true });
  const name = ids => path.join(work, `${[ids].flat().join('__').replace(/[^a-z0-9_-]/gi, '-')}.jpg`);
  const rows = Object.fromEntries(Object.entries({ ...files, ...halves(files, work) }).map(([id, f]) => [id, contactRow(f, name(`row-${id}`))]));
  for (const id of Object.keys(files).filter(isRick)) for (const [k, shift] of [['early', 0.25], ['late', 0.75]]) rows[`${id}#${k}`] = contactRow(files[id], name(`row-${id}#${k}`), { shift });
  const jobs = triplets(Object.keys(files).filter(isRick).sort()).flatMap(shown => {
    const img = stack(shown.map(id => rows[id]), name(shown));
    const data = fs.readFileSync(img).toString('base64');
    return Array.from({ length: n }, (_, judge) => async () => {
      for (let tries = 0; ; tries++) {
        try {
          const raw = await review([{ type: 'text', text: ASK }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }], SYSTEM);
          const closer = String(raw?.closer || '').toUpperCase();
          if (!['A', 'B', 'SAME'].includes(closer)) throw new Error(`closer ${JSON.stringify(raw?.closer)}`);
          return { shown, judge, closer, reasons: (Array.isArray(raw.reasons) ? raw.reasons : [raw.reasons]).filter(Boolean).map(String).slice(0, 4) };
        } catch (e) { if (tries >= 2) return { shown, judge, lost: e.message.slice(0, 200) }; }
      }
    });
  });
  const done = await pool(jobs, width);
  return { reads: done.filter(r => !r.lost), lost: done.filter(r => r.lost) };
}

export function barRow({ format, files, reads, lost, n, script }) {
  const N = numbers(reads), V = verdict(N);
  return {
    recipe: format, recipe_sha: recipeSha(format), blind: true, script: { file: path.relative(ROOT, script), sha256: sha256(script) },
    renders: Object.fromEntries(Object.entries(files).map(([id, f]) => [id, { file: path.basename(f), sha256: sha256(f) }])),
    judge: { model: 'sonnet', fresh_per_read: true, per_sheet: n, lost: lost.length, sheet: 'abtest.mjs sheet(): 8 frames a row, R on top, A, then B', question: SYSTEM, ask: ASK },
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

function ff(args) {
  const r = run('ffmpeg', ['-y', '-v', 'error', ...args], { capture: true, timeout: 600000 });
  if (r.status) throw new Error(`ffmpeg: ${String(r.stderr).slice(0, 300)}`);
}
function stills(files, rick, out) {
  const ids = ['v1', 'bare', rick], dur = id => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', files[id]], { capture: true }).stdout);
  const tiles = ids.flatMap(id => [0.25, 0.5, 0.75].map((at, k) => {
    const f = path.join(out, `.still-${id.replace(/\W/g, '-')}-${k}.jpg`);
    ff(['-ss', String(dur(id) * at), '-i', files[id], '-frames:v', '1', '-vf', 'scale=360:640', f]);
    return f;
  }));
  ff([...tiles.flatMap(t => ['-i', t]), '-filter_complex', `xstack=inputs=9:layout=${[0, 1, 2].flatMap(r => [0, 1, 2].map(c => `${c * 360}_${r * 640}`)).join('|')}`, '-q:v', '3', path.join(out, 'stills.jpg')]);
  for (const t of tiles) fs.rmSync(t, { force: true });
  return `${path.join(out, 'stills.jpg')} (rows v1, bare, ${rick}; columns at 25, 50, 75 %)`;
}
function sideBySide(files, rick, out) {
  const ids = ['v1', 'bare', rick], ins = ids.flatMap(id => ['-i', files[id]]);
  ff([...ins, '-filter_complex', `${ids.map((_, i) => `[${i}:v]scale=360:640,setsar=1,fps=30[v${i}]`).join(';')};[v0][v1][v2]hstack=inputs=3[v]`, '-map', '[v]', '-map', '0:a?', '-shortest', '-c:v', 'libx264', '-crf', '26', '-pix_fmt', 'yuv420p', path.join(out, 'sbs.mp4')]);
  return `${path.join(out, 'sbs.mp4')} (v1 | bare | ${rick})`;
}

function renderOne(format, kind, out, env) {
  const key = path.join(ROOT, '.env'), linked = env && !fs.existsSync(key);
  if (linked) fs.symlinkSync(path.resolve(env), key);
  try { build(format, kind, out); } finally { if (linked) fs.rmSync(key, { force: true }); }
}
function build(format, kind, out) {
  const S = JSON.parse(fs.readFileSync(scriptFile(format), 'utf8')), slug = `bar-${format}-${kind}-${process.env.JOB_ID || Date.now()}`;
  const args = [path.join(HERE, 'oneline.mjs'), S.topic, '--format', format, '--script', scriptFile(format), '--auto', '--storyreel', 'warn', '--size', SIZE, '--out', `films/${slug}`, ...(kind === 'bare' ? ['--recipe', 'none'] : [])];
  const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit', timeout: 90 * 60000 });
  const log = path.join(ROOT, 'films', slug, 'oneline.json'), mp4 = fs.existsSync(log) && JSON.parse(fs.readFileSync(log, 'utf8')).outputs?.mp4;
  if (r.status || !mp4) throw new Error(`oneline ${kind} exit ${r.status}: no mp4 in films/${slug}/oneline.json`);
  fs.mkdirSync(out, { recursive: true }); fs.copyFileSync(log, path.join(out, `${kind}.oneline.json`));
  fs.copyFileSync(path.join(ROOT, mp4), path.join(out, `${kind}.mp4`));
  console.log(`${kind}: ${path.join(out, `${kind}.mp4`)}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, format, ...rest] = process.argv.slice(2), opt = k => { const i = rest.indexOf(`--${k}`); return i >= 0 ? rest[i + 1] : undefined; };
  if (cmd === 'check') { const F = barFaults(); for (const f of F) console.error(f); console.log(F.length ? `recipebar: ${F.length} fault(s)` : 'recipebar: ok'); process.exit(F.length ? 1 : 0); }
  if (!recipeIds().includes(format || '') || !fs.existsSync(scriptFile(format))) { console.error(USAGE); process.exit(2); }
  if (cmd === 'render') {
    if (!['v1', 'bare'].includes(rest[0]) || !rest[1]) { console.error(USAGE); process.exit(2); }
    renderOne(format, rest[0], path.resolve(rest[1]), opt('env'));
  } else if (cmd === 'judge') {
    const dir = opt('refs'), n = Number(opt('n') || 5), out = path.resolve(opt('out') || path.join(ROOT, 'films', `bar-${format}`));
    if (!opt('v1') || !opt('bare') || !dir || !(n >= 1)) { console.error(USAGE); process.exit(2); }
    const refs = fs.readdirSync(dir).filter(f => f.endsWith('.mp4')).sort();
    if (refs.length < 2) { console.error(`${dir}: the control needs at least 2 rick clips`); process.exit(2); }
    const files = { v1: path.resolve(opt('v1')), bare: path.resolve(opt('bare')), ...Object.fromEntries(refs.map(f => [`rick:${f.replace(/^ref-|\.mp4$/g, '')}`, path.join(dir, f)])) };
    const { reads, lost } = await judge({ files, n, work: path.join(out, 'sheets') });
    const row = barRow({ format, files, reads, lost, n, script: scriptFile(format) });
    fs.mkdirSync(BAR, { recursive: true }); fs.writeFileSync(barFile(format), JSON.stringify(row, null, 1) + '\n');
    setStatus(format, row.verdict);
    writeReadme();
    const rick = Object.keys(files).find(isRick);
    console.log(JSON.stringify({ numbers: row.numbers, verdict: row.verdict, why: row.why, lost: lost.length, stills: stills(files, rick, out), sbs: sideBySide(files, rick, out) }, null, 1));
  } else { console.error(USAGE); process.exit(2); }
}
