// Scoreboard: one before / after comparison of a reel change against the bar (the rick clip), in numbers a page can show.
//   node styles/stick-man/tools/review/scoreboard.mjs --rick <rick.mp4> --before <a.mp4> --after <b.mp4> --out <dir>
//        [--before-film films/<a>] [--after-film films/<b>] [--judges 6] [--frames 10] [--seed 7] [--control 1] [--label x]
//        -> <dir>/scoreboard.json, <dir>/scoreboard.md, <dir>/sheets/*.jpg (what the judges saw)
// Rows:
//   AI blind vs rick  JUDGES (>= 6) fresh headless reviewers (claude_headless.mjs: Sonnet, no tools, no notes). Judge j
//                     sees two frame strips side by side, "Video 1" and "Video 2", one ours and one a rick window of the
//                     same length, the sides shuffled (seeded); it scores each 0-100 as a finished short and picks one.
//                     Judge j sees the same rick window and side for before and after, so the pair is matched. A side's
//                     gap = rick mean - ours mean; a before -> after change under NOISE_PTS (measured, see there)
//                     reads "noise"; fewer than JUDGES answered judges on a side, or paired across before and after, is
//                     UNMEASURED (exit 2), never a verdict. --control 1 adds rick against another
//                     rick window, the gap a perfect reel would get.
//   void (AI read)    the same judges count frames that show the edge of the world (a void, a floating set, empty space)
//   voidgate          tools/gates/voidgate.mjs on the film when that gate is on the branch (it renders an id pass of the
//                     film's own page); else UNMEASURED with the reason
//   machine minutes   the film's oneline.json wall time (every stage)
//   $ / tokens        the film's model calls (oneline.json ai), and apart from it what the judging cost
//   manual fixes      generated files changed after the run (oneline.json `generated` hashes) + lines of manual-fixes.jsonl
//   first-pass gates  the run's own gates as the run left them: the story reel check (station 3) and words-have-pictures
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { claudeJson } from './claude_headless.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
// NOISE_PTS, measured 02/12 (p1q/lanes/L4/score/calib-*, p1, p2): the largest change seen when nothing changed, rounded up.
//   same draft scored as before and after, 4 runs (seeds 7, 11, 23, 37): paired deltas -0.7, -1.0, -3.7, -0.7; per judge
//     sd 3.3 (n 24) -> 95 % half-width for 6 judges 2.6
//   rick against another rick window, 6 runs: gaps 4.7, 0.3, 3.3, 2.3, -4.7, 0.0; per judge sd 4.8 (n 36) -> half-width 3.9
//   max of all of these = 4.7 -> 5. Re-measure with more runs before trusting a call near it.
export const JUDGES = 6, NOISE_PTS = 5, TILE = [162, 288], POOL = 4;
export const PROMPT = ['You are a viewer scrolling vertical short videos on a phone. Below are two short videos, Video 1 and Video 2, each shown as',
  'a strip of frames in time order (left to right, top row then bottom row). Judge each as a finished short you might watch:',
  'how good it looks and how much you would keep watching (picture, characters, place, camera, story you can follow from the frames).',
  'Score each 0-100 (100 = as good as the best shorts you have seen). Be strict and use the whole range. Then pick the one you would rather watch.',
  'Also count, for each video, the frames that show the edge of the world: an empty void, a set floating in nothing, a cut-away wall, blank space where a place should be.'].join(' ');
export const FORMAT = 'Reply with JSON only: {"v1": n, "v2": n, "pick": 1 | 2, "void1": n, "void2": n, "why": "one line"}';

const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const sd = a => { const m = mean(a); return a.length > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)) : 0; };
const r1 = v => v == null ? null : Math.round(v * 10) / 10;
export function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const dur = mp4 => Number(String(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], { capture: true }).stdout).trim());

/** n frames evenly over [t0, t0 + len) of an mp4, tiled 5 x 2 at TILE, as one jpg */
export function strip(mp4, t0, len, n, out) {
  const cols = Math.ceil(n / 2), r = run('ffmpeg', ['-y', '-v', 'error', '-ss', t0.toFixed(2), '-t', len.toFixed(2), '-i', mp4, '-vf',
    `fps=${n / len},scale=${TILE[0]}:${TILE[1]}:force_original_aspect_ratio=decrease,pad=${TILE[0]}:${TILE[1]}:(ow-iw)/2:(oh-ih)/2,tile=${cols}x2`, '-frames:v', '1', '-q:v', '3', out], { capture: true, timeout: 120000 });
  if (r.status || !fs.existsSync(out)) throw new Error(`strip of ${mp4} at ${t0}: ${r.stderr}`);
  return out;
}

/** judge j's plan, the same for every side: the rick window start and whether ours shows as Video 1 */
export function judgePlan(n, seed, rickDur, len) {
  const R = rng(seed);
  return Array.from({ length: n }, (_, j) => ({ j, rickT0: +(Math.max(0, rickDur - len) * R()).toFixed(2), oursFirst: R() < 0.5 }));
}

/** the judges' replies for one side -> its row. replies: [{ oursFirst, v1, v2, pick, void1, void2, cost_usd, tokens }] */
export function sideRow(replies, need = JUDGES) {
  const ok = replies.filter(r => !r.error && Number.isFinite(Number(r.v1)) && Number.isFinite(Number(r.v2)) && r.v1 !== '' && r.v2 !== '' && r.v1 != null && r.v2 != null);
  const ours = ok.map(r => Number(r.oursFirst ? r.v1 : r.v2)), rick = ok.map(r => Number(r.oursFirst ? r.v2 : r.v1));
  const wins = ok.filter(r => Number(r.pick) === (r.oursFirst ? 1 : 2)).length;
  const gaps = ok.map((_, i) => rick[i] - ours[i]);
  // fewer than `need` answered judges: no number is a measure (one surviving judge is not six), so the side is UNMEASURED
  if (ok.length < need) return { state: 'UNMEASURED', judges: ok.length, need, ours: null, rick: null, gap: null, gap_sd: null, win_rate: null, per_judge: [],
    cost_usd: +replies.reduce((s, r) => s + (r.cost_usd || 0), 0).toFixed(4), tokens: replies.reduce((s, r) => s + (r.tokens || 0), 0) };
  return { state: 'MEASURED', judges: ok.length, need, ours: r1(mean(ours)), rick: r1(mean(rick)), gap: r1(mean(gaps)), gap_sd: r1(sd(gaps)), win_rate: ok.length ? +(wins / ok.length).toFixed(2) : null,
    void_frames_ours: r1(mean(ok.map(r => Number(r.oursFirst ? r.void1 : r.void2) || 0))), void_frames_rick: r1(mean(ok.map(r => Number(r.oursFirst ? r.void2 : r.void1) || 0))),
    per_judge: ok.map((r, i) => ({ j: r.j, ours: ours[i], rick: rick[i], why: r.why })), cost_usd: +replies.reduce((s, r) => s + (r.cost_usd || 0), 0).toFixed(4), tokens: replies.reduce((s, r) => s + (r.tokens || 0), 0) };
}

/** before -> after on the gap, judge by judge (judge j saw the same rick window on both sides): { delta (gap closed, pts;
 *  > 0 = after nearer rick), paired, verdict: better | worse | noise | UNMEASURED }. UNMEASURED when either side is, or when
 *  fewer than `need` judges answered on both sides (the pairing is the measure). */
export function compare(before, after, need = JUDGES) {
  if (before?.state !== 'MEASURED' || after?.state !== 'MEASURED') return { delta: null, paired: 0, verdict: 'UNMEASURED' };
  const A = new Map(after.per_judge.map(x => [x.j, x])), pairs = before.per_judge.filter(x => A.has(x.j)).map(x => [x, A.get(x.j)]);
  if (pairs.length < need) return { delta: null, paired: pairs.length, verdict: 'UNMEASURED' };
  const delta = r1(mean(pairs.map(([b, a]) => (b.rick - b.ours) - (a.rick - a.ours))));
  return { delta, paired: pairs.length, verdict: Math.abs(delta) < NOISE_PTS ? 'noise' : delta > 0 ? 'better' : 'worse' };
}

/** exit code: 2 when any side scored is UNMEASURED, else 0 */
export const exitCode = S => Object.values(S.ai_blind).some(x => x.state !== 'MEASURED') ? 2 : 0;

const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 16);
/** what the film's own run log says: machine minutes, model cost, hand edits since, first-pass gates */
export function filmRows(film) {
  const dir = film && path.resolve(ROOT, film), log = dir && path.join(dir, 'oneline.json');
  if (!log || !fs.existsSync(log)) return { film: film || null, note: 'no oneline.json: machine, cost, fixes and gates not measured' };
  const L = JSON.parse(fs.readFileSync(log, 'utf8'));
  const changed = L.generated ? Object.entries(L.generated).filter(([f, h]) => !fs.existsSync(path.join(dir, f)) || sha(path.join(dir, f)) !== h).map(([f]) => f) : null;
  const mf = path.join(dir, 'manual-fixes.jsonl'), logged = fs.existsSync(mf) ? fs.readFileSync(mf, 'utf8').split('\n').filter(Boolean).length : 0;
  const story = L.storyreel?.state ?? null, pictures = L.check?.state ?? null;
  return { film, machine_min: L.total_s != null ? +(L.total_s / 60).toFixed(2) : null, stages_s: L.stages,
    model: { calls: L.ai?.calls?.length ?? 0, tokens: L.ai?.tokens ?? 0, cost_usd: L.ai?.cost_usd ?? 0, repair: !!L.repair },
    manual_fixes: changed == null ? { count: logged || null, note: 'the run did not record its files (oneline.mjs before station 3)', logged } : { count: changed.length + logged, changed, logged },
    gates: { storyreel: story ?? 'not in this flow', reel_is_final: L.storyreel?.final ?? null, pictures, stopped: L.stopped || null,
      first_pass: pictures === 'PASS' && (story == null || (story === 'PASS' && L.storyreel?.final?.ok !== false)) } };
}

async function voidgate(film) {
  const g = path.join(ROOT, 'styles/stick-man/tools/gates/voidgate.mjs');
  if (!film) return { state: 'UNMEASURED', why: 'no --*-film given' };
  if (!fs.existsSync(g)) return { state: 'UNMEASURED', why: 'tools/gates/voidgate.mjs is not on this branch (it lives on KineBeo/p1-world)' };
  try {
    const { evaluate } = await import('../gates/lib/gate.mjs'), { GATE } = await import(pathToFileURL(g).href);
    const R = await evaluate(GATE, [film]);
    return R.verdict ? { state: R.verdict.state, faults: R.verdict.faults.length } : { state: 'UNMEASURED', why: R.error };
  } catch (e) { return { state: 'UNMEASURED', why: String(e.message || e).slice(0, 300) }; }
}

async function pool(jobs, n) {
  const out = new Array(jobs.length); let k = 0;
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { while (k < jobs.length) { const i = k++; out[i] = await jobs[i](); } }));
  return out;
}

export async function scoreboard(A) {
  const t0 = Date.now(), out = path.resolve(A.out), sheets = path.join(out, 'sheets'), N = Number(A.judges || JUDGES), nF = Number(A.frames || 10);
  if (N < JUDGES) throw new Error(`--judges ${N}: at least ${JUDGES}`);
  fs.mkdirSync(sheets, { recursive: true });
  const rick = path.resolve(A.rick), rickDur = dur(rick);
  const sides = [['before', A.before], ['after', A.after]].filter(([, f]) => f).map(([k, f]) => [k, path.resolve(f)]);
  if (A.control === '1') sides.push(['control', rick]);
  const lens = Object.fromEntries(sides.map(([k, f]) => [k, Math.min(dur(f), rickDur / 2)]));
  const len = Math.min(...Object.values(lens)), plan = judgePlan(N, Number(A.seed || 7), rickDur, len);
  const img = p => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: fs.readFileSync(p).toString('base64') } });
  const jobs = [];
  for (const [side, mp4] of sides) for (const J of plan) {
    // ours: the whole cut (control: a rick window away from the judge's rick window); rick: the judge's window
    const oT0 = side === 'control' ? +((J.rickT0 + rickDur / 2) % Math.max(1, rickDur - len)).toFixed(2) : 0, oLen = side === 'control' ? len : dur(mp4);
    const o = strip(mp4, oT0, oLen, nF, path.join(sheets, `${side}-j${J.j + 1}-ours.jpg`)), r = strip(rick, J.rickT0, len, nF, path.join(sheets, `j${J.j + 1}-rick.jpg`));
    const [a, b] = J.oursFirst ? [o, r] : [r, o];
    jobs.push(async () => {
      try { return { side, ...J, ...(await claudeJson([{ type: 'text', text: 'Video 1:' }, img(a), { type: 'text', text: 'Video 2:' }, img(b), { type: 'text', text: `${PROMPT}\n\n${FORMAT}` }], 'You judge short videos. Reply with JSON only.')) }; }
      catch (e) { return { side, ...J, error: String(e.message || e).slice(0, 300) }; }
    });
  }
  const replies = await pool(jobs, POOL);
  fs.writeFileSync(path.join(out, 'replies.jsonl'), replies.map(r => JSON.stringify(r)).join('\n') + '\n');
  const ai = Object.fromEntries(sides.map(([k]) => [k, sideRow(replies.filter(r => r.side === k), N)]));
  const films = { before: filmRows(A['before-film']), after: filmRows(A['after-film']) };
  const vg = { before: await voidgate(A['before-film']), after: await voidgate(A['after-film']) };
  const S = { label: A.label || path.basename(out), when: new Date().toISOString().slice(0, 16), rick: rick.startsWith(ROOT + path.sep) ? path.relative(ROOT, rick) : rick,
    inputs: Object.fromEntries(sides.map(([k, f]) => [k, f])), rule: `${N} blind judges; gap = rick - ours (0-100); a change under ${NOISE_PTS} pts is noise`,
    ai_blind: ai, change: A.before && A.after ? compare(ai.before, ai.after, N) : { delta: null, paired: 0, verdict: 'UNMEASURED' }, errors: replies.filter(r => r.error).map(r => `${r.side} j${r.j + 1}: ${r.error}`),
    voidgate: vg, films, judging: { cost_usd: +Object.values(ai).reduce((s, x) => s + x.cost_usd, 0).toFixed(4), tokens: Object.values(ai).reduce((s, x) => s + x.tokens, 0), wall_s: +((Date.now() - t0) / 1000).toFixed(1) } };
  fs.writeFileSync(path.join(out, 'scoreboard.json'), JSON.stringify(S, null, 1) + '\n');
  fs.writeFileSync(path.join(out, 'scoreboard.md'), markdown(S));
  return S;
}

export function markdown(S) {
  const sides = Object.keys(S.ai_blind), f = (x, d = '') => x == null ? 'n/a' : `${x}${d}`;
  const fr = k => S.films[k] || {};
  return [`# Scoreboard: ${S.label} (${S.when})`, '', `Bar: ${S.rick}. ${S.rule}.`, '',
    `| row | ${sides.join(' | ')} |`, `|---|${sides.map(() => '---|').join('')}`,
    `| judges answered | ${sides.map(k => `${S.ai_blind[k].judges}/${S.ai_blind[k].need}${S.ai_blind[k].state === 'MEASURED' ? '' : ' UNMEASURED'}`).join(' | ')} |`,
    `| AI blind: ours / 100 | ${sides.map(k => f(S.ai_blind[k].ours)).join(' | ')} |`,
    `| AI blind: rick / 100 | ${sides.map(k => f(S.ai_blind[k].rick)).join(' | ')} |`,
    `| gap to rick (pts, sd) | ${sides.map(k => `${f(S.ai_blind[k].gap)} (${f(S.ai_blind[k].gap_sd)})`).join(' | ')} |`,
    `| picked over rick | ${sides.map(k => `${S.ai_blind[k].win_rate == null ? 'n/a' : Math.round(S.ai_blind[k].win_rate * S.ai_blind[k].judges)}/${S.ai_blind[k].judges}`).join(' | ')} |`,
    `| void frames (AI read, of 10) | ${sides.map(k => f(S.ai_blind[k].void_frames_ours)).join(' | ')} |`,
    `| voidgate | ${sides.map(k => S.voidgate[k] ? `${S.voidgate[k].state}${S.voidgate[k].why ? ' (' + S.voidgate[k].why.split('(')[0].trim() + ')' : ''}` : '-').join(' | ')} |`,
    `| machine minutes | ${sides.map(k => f(fr(k).machine_min)).join(' | ')} |`,
    `| model $ (tokens) | ${sides.map(k => fr(k).model ? `$${fr(k).model.cost_usd} (${fr(k).model.tokens})` : 'n/a').join(' | ')} |`,
    `| manual fixes | ${sides.map(k => f(fr(k).manual_fixes?.count)).join(' | ')} |`,
    `| first-pass gates | ${sides.map(k => fr(k).gates ? `${fr(k).gates.first_pass ? 'PASS' : 'FAIL'} (story reel ${fr(k).gates.storyreel}, pictures ${fr(k).gates.pictures})` : 'n/a').join(' | ')} |`,
    '', `**Before -> after:** ${S.change.delta == null ? `UNMEASURED (${S.change.paired} judges answered on both sides)` : `gap closed by ${S.change.delta} pts over ${S.change.paired} paired judges: ${S.change.verdict}`}. Judging cost $${S.judging.cost_usd}, ${S.judging.wall_s} s.`,
    ...(S.errors.length ? ['', 'Judge errors:', ...S.errors.map(e => `- ${e}`)] : []), ''].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const argv = process.argv.slice(2), A = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) A[argv[i].slice(2)] = argv[++i];
  if (!A.rick || !A.out || !(A.before || A.after)) { console.error('usage: scoreboard.mjs --rick <mp4> --before <mp4> --after <mp4> --out <dir> [--before-film films/x] [--after-film films/y] [--judges 6] [--control 1]'); process.exit(2); }
  try { const S = await scoreboard(A); console.log(markdown(S)); process.exit(exitCode(S)); }
  catch (e) { console.error(`scoreboard: ${e.message}`); process.exit(2); }
}
