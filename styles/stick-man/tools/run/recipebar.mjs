import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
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
recipebar.mjs pairs <format> --kept <local copy of the bar's kept dir> --out <dir>
recipebar.mjs kai <format> --pairs <out>/pairs.json --picks <the page's picks: ArtifactData list --out_dir <d>, then <d>/picks> --artifact <page url>
recipebar.mjs check [--kept <local dir holding the bar's mp4s>]
recipebar.mjs readme`;
export const SIZE = '720x1280';
export const SYSTEM = fs.readFileSync(path.join(HERE, 'recipebar.question.txt'), 'utf8').trim(), ASK = 'Which is more like another episode of the R1/R2 studio: A (third row) or B (bottom row)?';

export const KAI = { pairs: 12, share: 0.8, seconds: 7 };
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
export const kaiFile = format => path.join(BARS, `${format}.kai.json`);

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
  return { status: 'advisory-pass', why: `the judge keeps the ladder (weakest step ${N.discrimination}) and every null pair in ${RULE.null.join('-')}; v1 beats bare ${V.share} (low ${V.low}) of ${V.sheets} sheets; against rick v1 wins ${N.v1_vs_rick.share}` };
}

export function rule() {
  const k = Math.ceil(KAI.share * KAI.pairs);
  return [`A recipe turns \`default\` only on Kai's own blind picks (constants \`KAI\` in \`recipebar.mjs\`); an AI read never sets it.`,
    `\`recipebar.mjs pairs\` cuts ${KAI.pairs} pairs of v1 against bare, each at the same script line, ${KAI.seconds} s, silent, 720x1280, each side left or right at random and the pairs in random order, under a rick clip as the reference. On the blind page Kai picks the side that looks more like a Ricks Clips film. The page holds no pair against rick: v1 is still far from rick, so such a pair would measure nothing yet.`,
    `- Default: Kai picks v1 over bare in at least ${KAI.share} of at least ${KAI.pairs} pairs (${k} of ${KAI.pairs}: a viewer flipping a coin does that ${coinChance(k, KAI.pairs)} of the time).`,
    `- \`recipebar.mjs kai\` writes \`recipes/bar/<format>.kai.json\`: who picked and when, each pick with both sides' clip, span and mp4 sha256, and v1's and bare's pipeline (a git sha and a hash of the tracked files under ${PIPELINE.join(', ')}, minus the recipes, the gate and docs). A \`default\` recipe with no Kai row, with picks that no longer give its numbers or verdict, or whose recipe or pipeline is not HEAD's fails \`recipebar.mjs check\`; with \`--kept\`, an mp4 of a \`default\` recipe that is not there is UNMEASURED and exits 2.`,
    `The AI judge is advisory: its row (\`recipes/bar/<format>.json\`, constants \`RULE\`, \`OFFSETS\`, \`DEGRADE\`) is kept and checked for hand edits, never read for the status.`,
    `- Every sheet shows two rick episodes R and S (their first halves) on top as the studio's style and A, B below, in both orders, at ${OFFSETS.length} frame offsets (${OFFSETS.join(', ')} of a step); a sheet read twice still counts once.`,
    `- Ladder, for each R and S: R's own second half > a third rick clip > R's second half degraded (${Object.entries(DEGRADE).map(([k, v]) => `${k}: \`${v}\``).join('; ')}) > the bare build. It passes when each adjacent step (${STEPS.join(', ')}) is kept on at least ${RULE.ladder} of at least ${RULE.minSheets} distinct sheets; the 95 % Wilson lower bound is recorded.`,
    `- Sample size: with r rick clips a step has r(r-1) (R, S) pairs x ${OFFSETS.length} offsets x 2 orders sheets, and the two orders show the same images, so about r(r-1) x ${OFFSETS.length} of them are independent (3 clips: 24 of 48); the Wilson bounds over all sheets read high.`,
    `- Null: the third rick clip against itself shifted ${NULL_GAP} of a step: every such pair picks its earlier row ${RULE.null.join('-')} of the time over at least ${RULE.nullOffsets} offsets.`,
    `- v1 beats bare on at least ${RULE.minSheets} sheets at a share no lower than the ladder's weakest step; v1 against another rick clip is recorded.`].join('\n');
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

function binom(n, k) { let c = 1; for (let i = 1; i <= k; i++) c = c * (n - k + i) / i; return c; }
/** the chance that a viewer flipping a coin picks v1 at least k times in n pairs */
export function coinChance(k, n) {
  let s = 0; for (let i = k; i <= n; i++) s += binom(n, i);
  return +(s / 2 ** n).toFixed(3);
}
export function kaiNumbers(pairs) {
  const P = pairs.filter(p => p.test === 'v1>bare'), v1 = P.filter(p => p[p.picked]?.clip === 'v1').length;
  return { v1_vs_bare: { pairs: P.length, v1, share: P.length ? +(v1 / P.length).toFixed(3) : null, coin: coinChance(v1, P.length) } };
}
export function kaiVerdict(N) {
  const B = N.v1_vs_bare;
  if (B.pairs < KAI.pairs) return { status: 'candidate', why: `only ${B.pairs} v1-vs-bare pairs picked, under ${KAI.pairs}` };
  if (B.share < KAI.share) return { status: 'candidate', why: `Kai picked v1 over bare ${B.v1} of ${B.pairs}, under ${KAI.share}` };
  return { status: 'default', why: `Kai picked v1 over bare ${B.v1} of ${B.pairs} (a coin does that ${B.coin} of the time)` };
}

/** cut points: n script lines spread over the film, each a window of `sec` centred on the line's anchor second */
export function windows(anchors, dur, n, sec = KAI.seconds) {
  return Array.from({ length: n }, (_, i) => Math.round(i * (anchors.length - 1) / Math.max(1, n - 1)))
    .map(line => ({ line, from: +Math.min(Math.max(anchors[line] - sec / 2, 0), dur - sec).toFixed(2) }));
}
/** v1 against bare at the same script line, sides and order random */
export function pairPlan({ v1, bare, n = KAI.pairs, sec = KAI.seconds, coin = () => crypto.randomInt(2), rank = () => crypto.randomInt(1 << 30) }) {
  const V = windows(v1.anchors, v1.dur, n, sec), B = windows(bare.anchors, bare.dur, n, sec), span = (clip, from) => ({ clip, from, to: +(from + sec).toFixed(2) });
  return V.map((w, i) => ({ test: 'v1>bare', line: w.line, a: span('v1', w.from), b: span('bare', B[i].from) }))
    .map(p => ({ p, r: rank() })).sort((x, y) => x.r - y.r)
    .map(({ p }, k) => { const [left, right] = coin() ? [p.b, p.a] : [p.a, p.b]; return { id: `p${String(k + 1).padStart(2, '0')}`, test: p.test, line: p.line, left, right }; });
}
function cut(src, from, sec, out) {
  ff(['-ss', String(from), '-t', String(sec), '-i', src, '-an', '-map_metadata', '-1', '-vf', 'scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30', '-c:v', 'libx264', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  return { file: path.basename(out), sha256: sha256(out) };
}
const fps = f => { const [a, b] = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', f], { capture: true }).stdout.trim().split('/').map(Number); return a / (b || 1); };

export function makePairs(format, kept, out, { plan = pairPlan } = {}) {
  const B = JSON.parse(fs.readFileSync(barFile(format), 'utf8')), file = id => path.join(kept, B.renders[id].file);
  const K = keptFaults(kept, { only: `${format}.json` });
  if (K.faults.length || K.unmeasured.length) throw new Error([...K.faults, ...K.unmeasured].join('\n'));
  const film = id => { const f = file(id), log = JSON.parse(fs.readFileSync(f.replace(/\.mp4$/, '.oneline.json'), 'utf8')), r = fps(f); return { anchors: log.sheet_frames.map(x => x / r), dur: duration(f) }; };
  const [ref] = Object.keys(B.renders).filter(id => id.startsWith('rick:')).sort();
  if (!ref) throw new Error(`${barFile(format)}: no rick clip for the page's reference`);
  fs.mkdirSync(out, { recursive: true });
  const pairs = plan({ v1: film('v1'), bare: film('bare') }).map(p => ({
    ...p, left: { ...p.left, ...cut(file(p.left.clip), p.left.from, KAI.seconds, path.join(out, `${p.id}-L.mp4`)) }, right: { ...p.right, ...cut(file(p.right.clip), p.right.from, KAI.seconds, path.join(out, `${p.id}-R.mp4`)) },
  }));
  const top = +(duration(file(ref)) * 0.3).toFixed(2), sec = 2 * KAI.seconds;
  const M = { format, made: new Date().toISOString(), seconds: KAI.seconds, kept: B.kept, pipeline: B.pipeline, renders: Object.fromEntries(Object.entries(B.renders).map(([id, r]) => [id, r.sha256])), ref: { clip: ref, from: top, to: +(top + sec).toFixed(2), ...cut(file(ref), top, sec, path.join(out, 'ref.mp4')) }, pairs };
  fs.writeFileSync(path.join(out, 'pairs.json'), JSON.stringify(M, null, 1) + '\n');
  const side = s => ({ file: s.file, sha256: s.sha256 });
  fs.writeFileSync(path.join(out, 'page.json'), JSON.stringify({ ref: side(M.ref), pairs: pairs.map(p => ({ id: p.id, left: side(p.left), right: side(p.right) })) }, null, 1) + '\n');
  return M;
}

/** the page's picks -> {pair id: pick}: the folder `ArtifactData list --out_dir` writes (`picks/<pair>.json`), or a json array of `{id, data}` */
export function readPicks(where) {
  if (fs.statSync(where).isDirectory()) return Object.fromEntries(fs.readdirSync(where).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(where, f), 'utf8'))]));
  return Object.fromEntries(JSON.parse(fs.readFileSync(where, 'utf8')).map(d => [d.id, d.data]));
}
export function kaiRow({ format, manifest: M, picks, artifact, bar = BARS }) {
  const B = JSON.parse(fs.readFileSync(path.join(bar, `${format}.json`), 'utf8'));
  const renders = Object.fromEntries(Object.entries(B.renders).map(([id, r]) => [id, r.sha256]));
  if (!M.pipeline || !M.renders) throw new Error('pairs.json records no renders or pipeline: cut the pairs again');
  if (JSON.stringify(M.pipeline) !== JSON.stringify(B.pipeline) || JSON.stringify(M.renders) !== JSON.stringify(renders)) throw new Error(`pairs.json was cut from other renders or another pipeline than the bar row now holds (re-judged since?): cut the pairs again`);
  for (const [id, r] of Object.entries(B.renders)) if (M.pairs.some(p => [p.left, p.right].some(s => s.clip === id)) && !r.sha256) throw new Error(`${id}: no sha256 in the bar row`);
  const missing = M.pairs.filter(p => !['left', 'right'].includes(picks[p.id]?.side));
  if (missing.length) throw new Error(`UNMEASURED: ${missing.length} of ${M.pairs.length} pairs not picked yet (${missing.map(p => p.id).join(', ')})`);
  const F = M.pairs.flatMap(p => { const k = picks[p.id]; return [k.left !== p.left.sha256 || k.right !== p.right.sha256 ? `${p.id}: picked on other mp4s than pairs.json names` : null, k.owner !== true ? `${p.id}: picked by someone who is not the page's owner` : null].filter(Boolean); });
  if (F.length) throw new Error(F.join('\n'));
  const pairs = M.pairs.map(p => ({ ...p, picked: picks[p.id].side, at: picks[p.id].at })), N = kaiNumbers(pairs), V = kaiVerdict(N), at = pairs.map(p => p.at).sort();
  return {
    recipe: format, judge: 'kai', blind: true, recipe_sha: recipeSha(format), pipeline: M.pipeline, kept: M.kept,
    renders: M.renders,
    who: { artifact, by: [...new Set(M.pairs.map(p => picks[p.id].by))], owner: true }, when: { first: at[0], last: at.at(-1) },
    question: 'Trái giống rick hơn / Phải giống rick hơn: which side looks more like a Ricks Clips film', seconds: M.seconds, ref: M.ref, pairs, numbers: N, verdict: V.status, why: V.why,
  };
}

export function barFaults({ recipes = RECIPES, bar = BARS, head = { pipeline: pipelineHash() } } = {}) {
  const F = [], ids = fs.readdirSync(recipes).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)), read = f => fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const id of ids) {
    const R = JSON.parse(fs.readFileSync(path.join(recipes, `${id}.json`), 'utf8')), A = read(path.join(bar, `${id}.json`)), K = read(path.join(bar, `${id}.kai.json`));
    if (A) {
      if (A.blind !== true) F.push(`${id}: the AI bar row is not blind`);
      if (JSON.stringify(numbers(A.reads || [])) !== JSON.stringify(A.numbers)) F.push(`${id}: the AI bar row's numbers are not the ones its reads give (a hand edit); run recipebar.mjs judge again`);
      if (verdict(numbers(A.reads || [])).status !== A.verdict) F.push(`${id}: the AI bar row's verdict ${A.verdict} is not its reads' ${verdict(numbers(A.reads || [])).status}`);
    }
    const N = K && kaiNumbers(K.pairs || []), V = K && kaiVerdict(N);
    if (K) {
      if (K.judge !== 'kai' || K.blind !== true) F.push(`${id}: the Kai row is not Kai's blind picks`);
      if ((K.pairs || []).some(p => !['left', 'right'].includes(p.picked))) F.push(`${id}: a pair in the Kai row has no pick`);
      if (JSON.stringify(N) !== JSON.stringify(K.numbers)) F.push(`${id}: the Kai row's numbers are not the ones its picks give (a hand edit); run recipebar.mjs kai again`);
      if (V.status !== K.verdict) F.push(`${id}: the Kai row's verdict ${K.verdict} is not its picks' ${V.status}`);
    }
    if (R.status !== 'default') continue;
    if (!K) { F.push(`${id}: status default with no Kai row (recipes/bar/${id}.kai.json); an AI read never sets default: run recipebar.mjs pairs, the blind page, then recipebar.mjs kai`); continue; }
    if (V.status !== 'default') F.push(`${id}: status default but Kai's picks give ${V.status}`);
    if (K.recipe_sha !== recipeSha(id, recipes)) F.push(`${id}: status default on a stale Kai row (the recipe or its look changed since); cut new pairs for Kai`);
    const stale = ['v1', 'bare'].filter(k => K.pipeline?.[k]?.hash !== head.pipeline);
    if (stale.length) F.push(`${id}: status default on a stale Kai row (${stale.map(k => `${k} built at ${K.pipeline?.[k]?.sha || 'an unrecorded sha'}`).join(', ')}; the pipeline is not HEAD's); render, cut pairs and ask Kai again`);
    if (A && JSON.stringify(K.renders) !== JSON.stringify(Object.fromEntries(Object.entries(A.renders || {}).map(([k, r]) => [k, r.sha256])))) F.push(`${id}: status default on picks of other renders than the AI bar row holds; cut new pairs for Kai`);
  }
  return F;
}

/** the bar's mp4s against their sha256: a file not in `dir` is UNMEASURED, never a pass; `blocking` holds those of a `default` recipe */
export function keptFaults(dir, { bar = BARS, recipes = RECIPES, only } = {}) {
  const F = [], U = [], X = [];
  for (const f of fs.readdirSync(bar).filter(x => x.endsWith('.json') && !x.endsWith('.script.json') && !x.endsWith('.kai.json') && (!only || x === only))) {
    const B = JSON.parse(fs.readFileSync(path.join(bar, f), 'utf8')), rf = path.join(recipes, f);
    const isDefault = fs.existsSync(rf) && JSON.parse(fs.readFileSync(rf, 'utf8')).status === 'default';
    for (const [id, r] of Object.entries(B.renders || {})) {
      const p = dir && path.join(dir, r.file);
      if (!p || !fs.existsSync(p)) { const u = `UNMEASURED ${f} ${id}: ${r.file} not in ${dir || '(no --kept dir)'}; kept at ${B.kept || 'nowhere recorded'}`; U.push(u); if (dir && isDefault) X.push(u); }
      else if (sha256(p) !== r.sha256) F.push(`${f} ${id}: ${p} is not the mp4 the bar judged (sha256 differs)`);
    }
  }
  return { faults: F, unmeasured: U, blocking: X };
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

let child;
async function renderOne(format, kind, out, env) {
  const key = path.join(ROOT, '.env'), had = fs.lstatSync(key, { throwIfNoEntry: false });
  if (env && had && !had.isSymbolicLink()) throw new Error(`${key} is a real file: --env ${env} would be ignored; move it or drop --env`);
  if (env) { if (had) fs.rmSync(key); fs.symlinkSync(path.resolve(env), key); }
  const drop = () => { if (env) fs.rmSync(key, { force: true }); };
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.once(sig, () => { child?.kill(sig); drop(); process.exit(128 + os.constants.signals[sig]); });
  try { await build(format, kind, out); } finally { drop(); }
}
async function build(format, kind, out) {
  const S = JSON.parse(fs.readFileSync(scriptFile(format), 'utf8')), slug = `bar-${format}-${kind}-${process.env.JOB_ID || Date.now()}`;
  const args = [path.join(HERE, 'oneline.mjs'), S.topic, '--format', format, '--script', scriptFile(format), '--auto', '--storyreel', 'warn', '--size', SIZE, '--out', `films/${slug}`, ...(kind === 'bare' ? ['--recipe', 'none'] : [])];
  child = spawn(process.execPath, args, { cwd: ROOT, stdio: 'inherit', timeout: 90 * 60000 });
  const status = await new Promise(res => child.on('close', res));
  const log = path.join(ROOT, 'films', slug, 'oneline.json'), mp4 = fs.existsSync(log) && JSON.parse(fs.readFileSync(log, 'utf8')).outputs?.mp4;
  if (status || !mp4) throw new Error(`oneline ${kind} exit ${status}: no mp4 in films/${slug}/oneline.json`);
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
    const bad = F.length + K.faults.length;
    console.log(bad ? `recipebar: ${bad} fault(s)` : K.blocking.length ? `recipebar: ${K.blocking.length} mp4 of a default recipe UNMEASURED` : `recipebar: ok${K.unmeasured.length ? `, ${K.unmeasured.length} mp4 UNMEASURED` : ''}`);
    process.exit(bad ? 1 : K.blocking.length ? 2 : 0);
  }
  if (cmd === 'readme') { writeRule(); process.exit(0); }
  if (!recipeIds().includes(format || '') || !fs.existsSync(scriptFile(format))) { console.error(USAGE); process.exit(2); }
  if (cmd === 'render') {
    if (!['v1', 'bare'].includes(rest[0]) || !rest[1]) { console.error(USAGE); process.exit(2); }
    await renderOne(format, rest[0], path.resolve(rest[1]), opt('env'));
  } else if (cmd === 'pairs') {
    if (!opt('kept') || !opt('out')) { console.error(USAGE); process.exit(2); }
    const M = makePairs(format, path.resolve(opt('kept')), path.resolve(opt('out')));
    console.log(`${M.pairs.length} pairs and ref.mp4 in ${opt('out')}; the blind page reads page.json, pairs.json stays here`);
  } else if (cmd === 'kai') {
    if (!opt('pairs') || !opt('picks') || !opt('artifact')) { console.error(USAGE); process.exit(2); }
    let row;
    try { row = kaiRow({ format, manifest: JSON.parse(fs.readFileSync(opt('pairs'), 'utf8')), picks: readPicks(opt('picks')), artifact: opt('artifact') }); }
    catch (e) { console.error(e.message); process.exit(e.message.startsWith('UNMEASURED') ? 2 : 1); }
    fs.writeFileSync(kaiFile(format), JSON.stringify(row, null, 1) + '\n');
    const stale = ['v1', 'bare'].filter(k => row.pipeline?.[k]?.hash !== pipelineHash()), status = row.verdict === 'default' && !stale.length ? 'default' : 'candidate';
    setStatus(format, status); writeReadme(); writeRule();
    console.log(JSON.stringify({ numbers: row.numbers, verdict: row.verdict, why: row.why, status, ...(stale.length && { stale: `${stale.join(' and ')} not built at HEAD's pipeline: render at HEAD, cut pairs and ask Kai again before default` }) }, null, 1));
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
    writeRule();
    console.log(JSON.stringify({ numbers: row.numbers, verdict: row.verdict, why: row.why, lost: lost.length, cost_usd, sbs: sideBySide(files, ricks[0], out) }, null, 1));
  } else { console.error(USAGE); process.exit(2); }
}
