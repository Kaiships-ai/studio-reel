// Controls for the judge designs, on pairs whose answer is known without Kai:
//   rick-vs-rick: rick 0-30 s against rick 30-60 s, window by window: must come out a tie (mean P near 0.5)
//   h21-vs-oneline: Hot Money Ep1 H2 V2.1 against the one-line draft (oneline-draft_270), window by window: H2.1 must win
//   float-vs-portal: the 0:10 floating room (ow3-whatif 8-13 s) against the same plan with dark-doorway portals
//     (world-r1 w1-portal 8-13 s): the portal must win, and on the rubric the floating room loses on place
//   node tools/judge/controls.mjs --out <dir> [--designs a,b] [--k 4]   (calls appended to <dir>/controls.jsonl; done ones skipped)
import fs from 'node:fs'; import path from 'node:path';
import { DESIGNS } from './designs.mjs';
import { pool } from './ai.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const H = process.env.HOME, O = path.join(H, '.claude/orchestrate/dream-studio');
const RICK = path.join(O, 'p1q/refs/ref-VS1Z_Q-Klt8.mp4');
const H21 = path.join(H, 'Movies/HotMoney/Ep1-H2-V2.1/HotMoney_Ep1_H2_V2.1_720.mp4');
const ONE = path.join(O, 'p1/oneline-draft_270.mp4');
const OW3 = path.join(H, 'orca/workspaces/studio-reel/p1-world/films/ow3-whatif/renders/ow3-whatif_draft_360.mp4');
const PORTAL = path.join(O, 'p1q/world-r1/w1-portal_360.mp4');

const CASES = [
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ set: 'rick-vs-rick', id: `rr${i}`, a: { file: RICK, start: 5 * i }, b: { file: RICK, start: 30 + 5 * i }, expect: 'tie' })),
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ set: 'h21-vs-oneline', id: `ho${i}`, a: { file: H21, start: 5 * i }, b: { file: ONE, start: 5 * i }, expect: 'a' })),
  { set: 'float-vs-portal', id: 'fp0', a: { file: OW3, start: 8 }, b: { file: PORTAL, start: 8 }, expect: 'b' },
];

const out = arg('out'); fs.mkdirSync(out, { recursive: true });
const log = path.join(out, 'controls.jsonl');
const done = new Set(fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((o) => !o.error).map((o) => `${o.design}|${o.id}|${o.order}`) : []);
const jobs = [];
for (const d of (arg('designs') || Object.keys(DESIGNS).join(',')).split(',')) for (const c of CASES) for (const order of ['AB', 'BA']) {
  if (done.has(`${d}|${c.id}|${order}`)) continue;
  jobs.push(async () => {
    const [x, y] = order === 'AB' ? [c.a, c.b] : [c.b, c.a];
    let rec;
    try { const r = await DESIGNS[d](x, y); const flip = order === 'BA'; rec = { design: d, set: c.set, id: c.id, order, expect: c.expect, pA: flip ? 1 - r.p_a : r.p_a, scoresA: flip ? r.b : r.a, scoresB: flip ? r.a : r.b, why: r.why, cost_usd: r.cost_usd }; }
    catch (e) { rec = { design: d, set: c.set, id: c.id, order, error: String(e.message || e).slice(0, 300) }; }
    fs.appendFileSync(log, JSON.stringify(rec) + '\n');
  });
}
console.log(`${jobs.length} calls`);
await pool(jobs, +arg('k', 4));

// summary: per design and set, mean P(A) and the share of pairs judged the expected way
const rows = fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => !r.error && Number.isFinite(r.pA));
const by = {};
for (const r of rows) ((by[r.design] ??= {})[r.set] ??= []).push(r);
const summary = {};
for (const [d, sets] of Object.entries(by)) {
  summary[d] = {};
  for (const [s, rs] of Object.entries(sets)) {
    const pairs = {}; for (const r of rs) (pairs[r.id] ??= []).push(r.pA);
    const P = Object.values(pairs).map((v) => v.reduce((a, b) => a + b, 0) / v.length), m = P.reduce((a, b) => a + b, 0) / P.length;
    const exp = rs[0].expect, ok = P.filter((p) => (exp === 'a' ? p > 0.5 : exp === 'b' ? p < 0.5 : Math.abs(p - 0.5) <= 0.15)).length;
    const place = rs.filter((r) => r.scoresA?.place !== undefined).map((r) => [+r.scoresA.place, +r.scoresB.place]);
    summary[d][s] = { meanPA: +m.toFixed(3), asExpected: `${ok}/${P.length}`, expect: exp, ...(place.length ? { placeA: +(place.reduce((t, x) => t + x[0], 0) / place.length).toFixed(1), placeB: +(place.reduce((t, x) => t + x[1], 0) / place.length).toFixed(1) } : {}) };
  }
}
fs.writeFileSync(path.join(out, 'controls.json'), JSON.stringify(summary, null, 1));
for (const [d, s] of Object.entries(summary)) console.log(d.padEnd(18), Object.entries(s).map(([k, v]) => `${k}: P(A) ${v.meanPA} ok ${v.asExpected}${v.placeA !== undefined ? ` place ${v.placeA}|${v.placeB}` : ''}`).join('   '));
