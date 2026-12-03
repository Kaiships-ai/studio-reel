import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { contactRow, stack } from '../review/abtest.mjs';
import { claudeJson } from '../review/claude_headless.mjs';
import { recipeIds, setStatus, writeReadme } from './recipe.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
const STYLE = path.resolve(HERE, '../..'), RECIPES = path.join(STYLE, 'recipes'), BARS = path.join(RECIPES, 'bar');
const README = path.join(STYLE, 'formats', 'README.md');
const USAGE = `recipebar.mjs render <format> v1|bare <out> [--env <.env>]
recipebar.mjs judge <format> --v1 <mp4> --bare <mp4> --refs <dir of rick mp4s> --kept <where the mp4s are kept> [--offsets 0,0.15,0.3,0.45] [--out <dir>]
recipebar.mjs check [--kept <local dir holding the bar's mp4s>]
recipebar.mjs readme`;
export const SIZE = '720x1280';
export const SYSTEM = fs.readFileSync(path.join(HERE, 'recipebar.question.txt'), 'utf8').trim(), ASK = 'Which is more like another episode of the R1/R2 studio: A (third row) or B (bottom row)?';

export const RULE = { ladder: 0.8, null: [0.3, 0.7], nullOffsets: 4, minSheets: 8 };
export const OFFSETS = [0, 0.15, 0.3, 0.45], NULL_GAP = 0.5;
export const DEGRADE = { hue: 'hue=h=150', flip: 'hflip,crop=iw*0.55:ih*0.55', sat: 'hue=s=0.15' };
const LEVEL = { own: 0, other: 1, ...Object.fromEntries(Object.keys(DEGRADE).map(d => [d, 2])), bare: 3 };
export const STEPS = ['own>other', ...Object.keys(DEGRADE).map(d => `other>${d}`), ...Object.keys(DEGRADE).map(d => `${d}>bare`)];
const PIPELINE = ['styles/stick-man', 'kit', 'core'];
const GATE = ['styles/stick-man/tools/run/recipebar.mjs', 'styles/stick-man/tools/run/recipebar.question.txt', 'styles/stick-man/tools/review/abtest.mjs', 'styles/stick-man/tools/review/claude_headless.mjs'];
const NOT_PIPELINE = p => GATE.includes(p) || p.startsWith('styles/stick-man/recipes/') || p.endsWith('.md');

const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export const barFile = format => path.join(BARS, `${format}.json`);
export const scriptFile = format => path.join(BARS, `${format}.script.json`);

export function recipeSha(id, recipes = RECIPES) {
  const R = JSON.parse(fs.readFileSync(path.join(recipes, `${id}.json`), 'utf8'));
  delete R.status;
  return crypto.createHash('sha256').update(JSON.stringify(R)).update(fs.readFileSync(path.join(STYLE, 'looks', `${R.look}.js`))).digest('hex');
}

function tree(rev, paths, keep, cwd = ROOT) {
  const r = spawnSync('git', ['ls-tree', '-r', rev, '--', ...paths], { cwd, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status) throw new Error(`git ls-tree ${rev}: ${String(r.stderr).slice(0, 200)}`);
  return crypto.createHash('sha256').update(r.stdout.split('\n').filter(l => l && keep(l.slice(l.indexOf('\t') + 1))).join('\n')).digest('hex');
}
export const pipelineHash = (rev = 'HEAD', cwd = ROOT) => tree(rev, PIPELINE, p => !NOT_PIPELINE(p), cwd);
export const gateHash = (rev = 'HEAD', cwd = ROOT) => tree(rev, GATE, () => true, cwd);

// A sheet is [R, S, A, B]: R and S the first halves (#h0) of two rick episodes, A and B the rows to rank. A row is `<clip>@<shift>`;
// clips: rick:<id>#h0, rick:<id>#h1, rick:<id>#h1~<degrade> (R's second half degraded), v1#h1, bare#h1.
const clipOf = row => row.slice(0, row.lastIndexOf('@')), shiftOf = row => Number(row.slice(row.lastIndexOf('@') + 1));
function rung(clip, [R, S]) {
  if (clip === 'bare#h1') return 'bare';
  const m = clip.match(/^(rick:[^#]+)#h1(?:~(\w+))?$/), own = R.replace(/#h0$/, '');
  if (!m || m[1] === S.replace(/#h0$/, '')) return null;
  if (m[2]) return m[1] === own ? m[2] : null;
  return m[1] === own ? 'own' : 'other';
}
function classify(shown) {
  const refs = shown.slice(0, -2).map(clipOf), [A, B] = shown.slice(-2), a = clipOf(A), b = clipOf(B);
  if (refs.length !== 2) return null;
  if (a === b) return { test: 'null', group: `${refs.join('+')}|${a}`, want: shiftOf(A) < shiftOf(B) ? A : B };
  if (a === 'v1#h1' || b === 'v1#h1') {
    const other = rung(a === 'v1#h1' ? b : a, refs);
    return other === 'bare' || other === 'other' ? { test: `v1>${other}`, group: `v1>${other}`, want: a === 'v1#h1' ? A : B } : null;
  }
  const ra = rung(a, refs), rb = rung(b, refs);
  if (ra == null || rb == null || Math.abs(LEVEL[ra] - LEVEL[rb]) !== 1) return null;
  const [hi, lo] = LEVEL[ra] < LEVEL[rb] ? [ra, rb] : [rb, ra];
  return { test: 'ladder', group: `${hi}>${lo}`, want: hi === ra ? A : B };
}

export function wilsonLow(p, n, z = 1.96) {
  if (!n) return null;
  return +((p + z * z / (2 * n) - z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n)).toFixed(3);
}
const tally = sheets => {
  const n = sheets.length, share = n ? sheets.reduce((s, x) => s + x.score, 0) / n : null;
  return { sheets: n, share: share == null ? null : +share.toFixed(3), low: share == null ? null : wilsonLow(share, n) };
};

/** each distinct sheet counts once: repeated reads of one sheet average into its score (the expected row picked 1, SAME 0.5) */
export function numbers(reads) {
  const bySheet = new Map();
  for (const r of reads) {
    const key = r.shown.join('|'), c = classify(r.shown);
    if (!c) continue;
    const pick = r.closer === 'SAME' ? 0.5 : r.shown.at(r.closer === 'A' ? -2 : -1) === c.want ? 1 : 0;
    const s = bySheet.get(key) || { ...c, ref: r.shown[0], scores: [] };
    s.scores.push(pick); bySheet.set(key, s);
  }
  const sheets = [...bySheet.values()].map(s => ({ ...s, score: s.scores.reduce((a, b) => a + b, 0) / s.scores.length }));
  const group = test => Object.fromEntries([...new Set(sheets.filter(s => s.test === test).map(s => s.group))].sort()
    .map(g => { const S = sheets.filter(s => s.test === test && s.group === g); return [g, { ...tally(S), offsets: new Set(S.map(s => shiftOf(s.ref))).size }]; }));
  const ladder = group('ladder'), shares = STEPS.map(s => ladder[s]?.share ?? 0);
  const decided = reads.filter(r => r.closer !== 'SAME');
  return {
    ladder, discrimination: Math.min(...shares), null: group('null'),
    v1_vs_bare: tally(sheets.filter(s => s.test === 'v1>bare')), v1_vs_rick: tally(sheets.filter(s => s.test === 'v1>other')),
    picks_A: decided.length ? +(decided.filter(r => r.closer === 'A').length / decided.length).toFixed(3) : null,
    sheets: sheets.length, reads: reads.length,
  };
}

export function verdict(N) {
  const weak = STEPS.find(s => !(N.ladder[s]?.sheets >= RULE.minSheets && N.ladder[s].share >= RULE.ladder));
  if (weak) return { status: 'candidate', why: `the judge does not keep the likeness ladder: ${weak} held on ${N.ladder[weak]?.share ?? 'no'} of ${N.ladder[weak]?.sheets ?? 0} distinct sheets, under ${RULE.ladder} on at least ${RULE.minSheets}: it cannot measure likeness to rick` };
  const pairs = Object.entries(N.null);
  if (!pairs.length) return { status: 'candidate', why: 'no null pair was read' };
  const lean = pairs.find(([, p]) => p.offsets < RULE.nullOffsets || p.share < RULE.null[0] || p.share > RULE.null[1]);
  if (lean) return { status: 'candidate', why: `null pair ${lean[0]} picked its earlier row ${lean[1].share} over ${lean[1].offsets} offsets, outside ${RULE.null.join('-')} on ${RULE.nullOffsets}: the judge decides on frame content, not likeness` };
  const V = N.v1_vs_bare;
  if (!(V.sheets >= RULE.minSheets && V.share >= N.discrimination)) return { status: 'candidate', why: `v1 beats bare on ${V.share} of ${V.sheets} sheets, under the ladder's discrimination ${N.discrimination}; against rick v1 wins ${N.v1_vs_rick.share}` };
  return { status: 'default', why: `the judge keeps the ladder (weakest step ${N.discrimination}) and every null pair in ${RULE.null.join('-')}; v1 beats bare ${V.share} (low ${V.low}) of ${V.sheets} sheets; against rick v1 wins ${N.v1_vs_rick.share}` };
}

export function rule() {
  return [`A recipe turns \`default\` only when the judge first proves it ranks likeness to rick (constants \`RULE\`, \`OFFSETS\`, \`DEGRADE\` in \`recipebar.mjs\`).`,
    `Every sheet shows two rick episodes R and S (their first halves) on top as the studio's style and A, B below, in both orders, at ${OFFSETS.length} frame offsets (${OFFSETS.join(', ')} of a step); a sheet read twice still counts once.`,
    `- Ladder, for each R and S: R's own second half > a third rick clip > R's second half degraded (${Object.entries(DEGRADE).map(([k, v]) => `${k}: \`${v}\``).join('; ')}) > the bare build. Each adjacent step (${STEPS.join(', ')}) must be kept on at least ${RULE.ladder} of at least ${RULE.minSheets} distinct sheets; the 95 % Wilson lower bound is recorded.`,
    `- Null: the third rick clip against itself shifted ${NULL_GAP} of a step: every such pair picks its earlier row ${RULE.null.join('-')} of the time over at least ${RULE.nullOffsets} offsets.`,
    `- Bar: v1 beats bare on at least ${RULE.minSheets} sheets at a share no lower than the ladder's weakest step (its discrimination). v1 against another rick clip is recorded.`,
    `- The row records each render's pipeline (its git sha and a hash of the tracked files under ${PIPELINE.join(', ')}, minus the recipes, the gate and docs) and the gate (a hash of ${GATE.map(f => path.basename(f)).join(', ')}); a \`default\` recipe on a row where v1's or bare's pipeline is not HEAD's, or whose gate or recipe changed, fails \`recipebar.mjs check\`.`].join('\n');
}
const START = '<!-- recipebar:start (recipebar.mjs readme) -->', END = '<!-- recipebar:end -->';
export function ruleBlock(text = fs.readFileSync(README, 'utf8')) {
  const a = text.indexOf(START), b = text.indexOf(END);
  return a < 0 || b < a ? null : text.slice(a + START.length, b).trim();
}
function writeRule() {
  const text = fs.readFileSync(README, 'utf8');
  if (ruleBlock(text) == null) throw new Error(`${README}: no ${START} ... ${END} markers`);
  fs.writeFileSync(README, text.slice(0, text.indexOf(START) + START.length) + `\n${rule()}\n` + text.slice(text.indexOf(END)));
}

export function sheets(ricks, offsets = OFFSETS) {
  const out = [];
  if (ricks.length < 3) throw new Error('the ladder needs at least 3 rick clips: R, S and a third');
  for (const R of ricks) for (const S of ricks.filter(x => x !== R)) {
    const thirds = ricks.filter(x => x !== R && x !== S), own = `${R}#h1`;
    offsets.forEach((o, k) => {
      const X = `${thirds[k % thirds.length]}#h1`, at = c => `${c}@${o}`, refs = [at(`${R}#h0`), at(`${S}#h0`)];
      const pairs = [[own, X], ...Object.keys(DEGRADE).flatMap(d => [[X, `${own}~${d}`], [`${own}~${d}`, 'bare#h1']]), ['v1#h1', 'bare#h1'], ['v1#h1', X]];
      out.push(...pairs.map(([a, b]) => [...refs, at(a), at(b)]), [...refs, at(X), `${X}@${+(o + NULL_GAP).toFixed(2)}`]);
    });
  }
  return out.flatMap(s => [s, [...s.slice(0, -2), s.at(-1), s.at(-2)]]);
}

async function pool(jobs, width) {
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: width }, async () => { while (next < jobs.length) { const k = next++; out[k] = await jobs[k](); } }));
  return out;
}
const duration = f => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { capture: true }).stdout);

export function clipMaker(files, work) {
  const made = {}, out = id => path.join(work, `${id.replace(/[^a-z0-9_-]/gi, '-')}.mp4`);
  const make = id => {
    if (made[id]) return made[id];
    const deg = id.match(/^(.+#h1)~(\w+)$/), half = id.match(/^(.+)#h([01])$/);
    if (deg) ff(['-i', make(deg[1]), '-an', '-vf', DEGRADE[deg[2]], '-c:v', 'libx264', '-crf', '30', out(id)]);
    else if (half) { const d = duration(files[half[1]]) / 2; ff(['-ss', String(half[2] * d), '-t', String(d), '-i', files[half[1]], '-an', '-c:v', 'libx264', '-crf', '30', out(id)]); }
    else throw new Error(`no clip ${id}`);
    return (made[id] = out(id));
  };
  return make;
}

export async function judge({ files, sheets: list, work, review = claudeJson, system = SYSTEM, width = 4, n = 1 }) {
  fs.mkdirSync(work, { recursive: true });
  const clip = clipMaker(files, work), rows = {}, name = s => path.join(work, `${s.replace(/[^a-z0-9_.@-]/gi, '-')}.jpg`);
  const row = id => (rows[id] ||= contactRow(clip(clipOf(id)), name(`row-${id}`), { shift: shiftOf(id) }));
  const unique = [...new Map(list.map(s => [s.join('|'), s])).values()];
  let cost = 0;
  const jobs = unique.flatMap(shown => {
    const data = fs.readFileSync(stack(shown.map(row), name(shown.join('__')))).toString('base64');
    return Array.from({ length: n }, (_, judgeNo) => async () => {
      for (let tries = 0; ; tries++) {
        try {
          const raw = await review([{ type: 'text', text: ASK }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }], system);
          cost += raw?.cost_usd || 0;
          const closer = String(raw?.closer || '').toUpperCase();
          if (!['A', 'B', 'SAME'].includes(closer)) throw new Error(`closer ${JSON.stringify(raw?.closer)}`);
          return { shown, judge: judgeNo, closer, reasons: (Array.isArray(raw.reasons) ? raw.reasons : [raw.reasons]).filter(Boolean).map(String).slice(0, 4) };
        } catch (e) { if (tries >= 2) return { shown, judge: judgeNo, lost: e.message.slice(0, 200) }; }
      }
    });
  });
  const done = await pool(jobs, width);
  return { reads: done.filter(r => !r.lost), lost: done.filter(r => r.lost), cost_usd: +cost.toFixed(2) };
}

export function barRow({ format, files, kept, pipeline, reads, lost, cost_usd, script }) {
  const N = numbers(reads), V = verdict(N);
  return {
    recipe: format, recipe_sha: recipeSha(format), pipeline, gate: gateHash(), blind: true, script: { file: path.relative(ROOT, script), sha256: sha256(script) },
    kept, renders: Object.fromEntries(Object.entries(files).map(([id, f]) => [id, { file: path.basename(f), sha256: sha256(f) }])),
    judge: { model: 'sonnet', fresh_per_read: true, lost: lost.length, cost_usd, sheet: 'abtest.mjs contactRow rows: 8 frames a row, R and S on top, A, then B', question: SYSTEM, ask: ASK },
    numbers: N, verdict: V.status, why: V.why, reads,
  };
}

export function barFaults({ recipes = RECIPES, bar = BARS, head = { pipeline: pipelineHash(), gate: gateHash() } } = {}) {
  const F = [], ids = fs.readdirSync(recipes).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5));
  for (const id of ids) {
    const R = JSON.parse(fs.readFileSync(path.join(recipes, `${id}.json`), 'utf8')), f = path.join(bar, `${id}.json`);
    if (!fs.existsSync(f)) { if (R.status === 'default') F.push(`${id}: status default with no bar row (recipes/bar/${id}.json); run recipebar.mjs`); continue; }
    const B = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (B.blind !== true) F.push(`${id}: the bar row is not blind`);
    if (JSON.stringify(numbers(B.reads || [])) !== JSON.stringify(B.numbers)) F.push(`${id}: the bar row's numbers are not the ones its reads give (a hand edit); run recipebar.mjs judge again`);
    const V = verdict(numbers(B.reads || []));
    if (V.status !== B.verdict) F.push(`${id}: the bar row's verdict ${B.verdict} is not its reads' ${V.status}`);
    if (R.status !== 'default') continue;
    if (V.status !== 'default') F.push(`${id}: status default but the bar's verdict is ${V.status}`);
    if (B.recipe_sha !== recipeSha(id, recipes)) F.push(`${id}: status default on a stale bar row (the recipe or its look changed since); run recipebar.mjs again`);
    const stale = ['v1', 'bare'].filter(k => B.pipeline?.[k]?.hash !== head.pipeline);
    if (stale.length) F.push(`${id}: status default on a stale bar row (${stale.map(k => `${k} built at ${B.pipeline?.[k]?.sha || 'an unrecorded sha'}`).join(', ')}; the pipeline is not HEAD's); render and judge again`);
    if (B.gate !== head.gate) F.push(`${id}: status default on a stale bar row (the gate changed since); judge again`);
  }
  return F;
}

/** the bar's mp4s against their sha256: a file not in `dir` is UNMEASURED, never a pass */
export function keptFaults(dir, { bar = BARS } = {}) {
  const F = [], U = [];
  for (const f of fs.readdirSync(bar).filter(x => x.endsWith('.json') && !x.endsWith('.script.json'))) {
    const B = JSON.parse(fs.readFileSync(path.join(bar, f), 'utf8'));
    for (const [id, r] of Object.entries(B.renders || {})) {
      const p = dir && path.join(dir, r.file);
      if (!p || !fs.existsSync(p)) U.push(`UNMEASURED ${f} ${id}: ${r.file} not in ${dir || '(no --kept dir)'}; kept at ${B.kept || 'nowhere recorded'}`);
      else if (sha256(p) !== r.sha256) F.push(`${f} ${id}: ${p} is not the mp4 the bar judged (sha256 differs)`);
    }
  }
  return { faults: F, unmeasured: U };
}

function ff(args) {
  const r = run('ffmpeg', ['-y', '-v', 'error', ...args], { capture: true, timeout: 600000 });
  if (r.status) throw new Error(`ffmpeg: ${String(r.stderr).slice(0, 300)}`);
}
function sideBySide(files, rick, out) {
  const ids = ['v1', 'bare', rick], ins = ids.flatMap(id => ['-i', files[id]]);
  ff([...ins, '-filter_complex', `${ids.map((_, i) => `[${i}:v]scale=360:640,setsar=1,fps=30[v${i}]`).join(';')};[v0][v1][v2]hstack=inputs=3[v]`, '-map', '[v]', '-map', '0:a?', '-shortest', '-c:v', 'libx264', '-crf', '26', '-pix_fmt', 'yuv420p', path.join(out, 'sbs.mp4')]);
  return `${path.join(out, 'sbs.mp4')} (v1 | bare | ${rick})`;
}

function renderOne(format, kind, out, env) {
  const key = path.join(ROOT, '.env');
  if (env && !fs.existsSync(key) && fs.lstatSync(key, { throwIfNoEntry: false })) fs.rmSync(key);
  const linked = env && !fs.existsSync(key);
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
  const sha = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  fs.writeFileSync(path.join(out, `${kind}.pipeline.json`), JSON.stringify({ sha, hash: pipelineHash() }) + '\n');
  console.log(`${kind}: ${path.join(out, `${kind}.mp4`)}`);
}
const pipelineOf = files => Object.fromEntries(['v1', 'bare'].map(k => [k, JSON.parse(fs.readFileSync(files[k].replace(/\.mp4$/, '.pipeline.json'), 'utf8'))]));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, format, ...rest] = process.argv.slice(2), args = [format, ...rest], opt = k => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
  if (cmd === 'check') {
    const F = barFaults(), K = keptFaults(opt('kept'));
    for (const f of [...F, ...K.faults]) console.error(f);
    for (const u of K.unmeasured) console.log(u);
    console.log(F.length + K.faults.length ? `recipebar: ${F.length + K.faults.length} fault(s)` : `recipebar: ok${K.unmeasured.length ? `, ${K.unmeasured.length} mp4 UNMEASURED` : ''}`);
    process.exit(F.length + K.faults.length ? 1 : 0);
  }
  if (cmd === 'readme') { writeRule(); process.exit(0); }
  if (!recipeIds().includes(format || '') || !fs.existsSync(scriptFile(format))) { console.error(USAGE); process.exit(2); }
  if (cmd === 'render') {
    if (!['v1', 'bare'].includes(rest[0]) || !rest[1]) { console.error(USAGE); process.exit(2); }
    renderOne(format, rest[0], path.resolve(rest[1]), opt('env'));
  } else if (cmd === 'judge') {
    const dir = opt('refs'), out = path.resolve(opt('out') || path.join(ROOT, 'films', `bar-${format}`));
    const offsets = opt('offsets') ? opt('offsets').split(',').map(Number) : OFFSETS;
    if (!opt('v1') || !opt('bare') || !dir || !opt('kept') || offsets.some(o => !(o >= 0 && o < 0.5))) { console.error(USAGE); process.exit(2); }
    const refs = fs.readdirSync(dir).filter(f => f.endsWith('.mp4')).sort();
    if (refs.length < 3) { console.error(`${dir}: the ladder needs at least 3 rick clips`); process.exit(2); }
    const files = { v1: path.resolve(opt('v1')), bare: path.resolve(opt('bare')), ...Object.fromEntries(refs.map(f => [`rick:${f.replace(/^ref-|\.mp4$/g, '')}`, path.join(dir, f)])) };
    const ricks = Object.keys(files).filter(id => id.startsWith('rick:'));
    const { reads, lost, cost_usd } = await judge({ files, sheets: sheets(ricks, offsets), work: path.join(out, 'sheets') });
    const row = barRow({ format, files, kept: opt('kept'), pipeline: pipelineOf(files), reads, lost, cost_usd, script: scriptFile(format) });
    fs.mkdirSync(BARS, { recursive: true }); fs.writeFileSync(barFile(format), JSON.stringify(row, null, 1) + '\n');
    setStatus(format, row.verdict);
    writeReadme(); writeRule();
    console.log(JSON.stringify({ numbers: row.numbers, verdict: row.verdict, why: row.why, lost: lost.length, cost_usd, sbs: sideBySide(files, ricks[0], out) }, null, 1));
  } else { console.error(USAGE); process.exit(2); }
}
