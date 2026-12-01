// Fits and checks the judge designs on Kai's blind picks (the "Chọn mù" page, 30/11: 20 pairs of 5 s windows).
//   node tools/judge/kai-fit.mjs run   --key <key.json> --picks <picks.json> --out <dir> [--designs a,b] [--k 4]
//   node tools/judge/kai-fit.mjs score --key <key.json> --picks <picks.json> --out <dir>
// run: every AI design judges every pair in both orders (A|B and B|A), one JSON line per call into <out>/calls.jsonl
// (appended at once, so a stopped run keeps what it did; calls already there are skipped). Measures go to measures.json.
// score: P(left) per pair and design = mean of the two orders; agreement with Kai on his decisive picks (a judge tie or
// P = 0.5 counts half), a Wilson 95 % interval, the order flips, $ and seconds per pair; the `measures` design is a
// logistic fit on measure differences, scored leave-one-out; `bar-wins` is the no-look baseline (the reference side wins).
import fs from 'node:fs'; import path from 'node:path';
import { DESIGNS } from './designs.mjs';
import { pool } from './ai.mjs';
import { measureWindow, MEASURES } from './measure.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [cmd] = process.argv.slice(2);
const key = JSON.parse(fs.readFileSync(arg('key'), 'utf8'));
const picks = Object.fromEntries(JSON.parse(fs.readFileSync(arg('picks'), 'utf8')).map((p) => [p.pair, p]));
const out = arg('out'); fs.mkdirSync(out, { recursive: true });
const base = path.dirname(path.dirname(path.dirname(path.resolve(arg('key'))))); // key lives in <orch>/p1/blind; refs are <orch>/p1q/refs
const srcFile = (s) => { const f = key.sources[s]; return path.isAbsolute(f) ? f : path.join(base, 'p1q', f); };
const clip = (c) => ({ file: srcFile(key.clips[c].src), start: key.clips[c].start, src: key.clips[c].src });
const PAIRS = Object.entries(key.pairs).sort();

function measures() {
  const f = path.join(out, 'measures.json');
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  const m = {}; for (const c of Object.keys(key.clips)) { const k = clip(c); m[c] = measureWindow(k.file, k.start, 5); }
  fs.writeFileSync(f, JSON.stringify(m, null, 1)); return m;
}

async function runCalls() {
  const designs = (arg('designs') || Object.keys(DESIGNS).join(',')).split(',');
  const log = path.join(out, 'calls.jsonl');
  const done = new Set(fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((l) => { const o = JSON.parse(l); return o.error ? null : `${o.design}|${o.pair}|${o.order}`; }) : []);
  const jobs = [];
  for (const d of designs) for (const [id, kp] of PAIRS) for (const order of ['LR', 'RL']) {
    if (done.has(`${d}|${id}|${order}`)) continue;
    const [a, b] = order === 'LR' ? [clip(kp.left), clip(kp.right)] : [clip(kp.right), clip(kp.left)];
    jobs.push(async () => {
      let rec;
      try { const r = await DESIGNS[d](a, b); rec = { design: d, pair: id, order, p_a: r.p_a, pick: r.pick, why: r.why, a: r.a, b: r.b, cost_usd: r.cost_usd, ms: r.ms }; }
      catch (e) { rec = { design: d, pair: id, order, error: String(e.message || e).slice(0, 300) }; }
      fs.appendFileSync(log, JSON.stringify(rec) + '\n');
      process.stdout.write(`${rec.design} ${id} ${order} ${rec.error ? 'ERR ' + rec.error.slice(0, 80) : rec.p_a?.toFixed?.(2)}\n`);
    });
  }
  console.log(`${jobs.length} calls`);
  await pool(jobs, +arg('k', 4));
}

const wilson = (k, n) => { if (!n) return [0, 0]; const z = 1.96, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d; return [c - h, c + h]; };
const kaiLeft = (id) => ({ left: 1, right: 0, tie: 0.5 })[picks[id]?.pick];

/** ridge logistic regression on rows of x (no intercept: P(left) for a pair difference must be 0.5 at zero difference) */
function fitLogistic(X, y, lambda = 1) {
  const d = X[0].length; let w = new Array(d).fill(0);
  for (let it = 0; it < 500; it++) {
    const g = w.map((wi) => lambda * wi);
    X.forEach((x, i) => { const p = 1 / (1 + Math.exp(-x.reduce((s, v, j) => s + v * w[j], 0))); for (let j = 0; j < d; j++) g[j] += (p - y[i]) * x[j]; });
    w = w.map((wi, j) => wi - 0.1 * g[j]);
  }
  return w;
}

function score() {
  const M = measures();
  const sd = Object.fromEntries(MEASURES.map((k) => { const v = Object.values(M).map((m) => m[k]); const mu = v.reduce((a, b) => a + b, 0) / v.length; return [k, Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length) || 1]; }));
  const diff = (kp) => MEASURES.map((k) => (M[kp.left][k] - M[kp.right][k]) / sd[k]);
  const calls = fs.existsSync(path.join(out, 'calls.jsonl')) ? fs.readFileSync(path.join(out, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((c) => !c.error && Number.isFinite(+c.p_a)) : [];
  const P = {}; const cost = {}; const ms = {}; const flips = {};
  for (const c of calls) {
    const pl = c.order === 'LR' ? +c.p_a : 1 - +c.p_a;
    ((P[c.design] ??= {})[c.pair] ??= []).push(pl);
    cost[c.design] = (cost[c.design] || 0) + (c.cost_usd || 0); ms[c.design] = (ms[c.design] || 0) + (c.ms || 0);
  }
  const designs = {};
  for (const [d, per] of Object.entries(P)) {
    designs[d] = {}; flips[d] = 0;
    for (const [id, v] of Object.entries(per)) { designs[d][id] = v.reduce((a, b) => a + b, 0) / v.length; if (v.length === 2 && (v[0] - 0.5) * (v[1] - 0.5) < 0) flips[d]++; }
  }
  // the 3-model vote = mean P of haiku, sonnet and opus with Kai's posture
  if (P['kai-haiku'] && P['kai-sonnet'] && P['kai-opus']) {
    designs['vote3'] = {}; cost.vote3 = cost['kai-haiku'] + cost['kai-sonnet'] + cost['kai-opus']; ms.vote3 = Math.max(ms['kai-haiku'], ms['kai-sonnet'], ms['kai-opus']);
    for (const [id] of PAIRS) { const v = ['kai-haiku', 'kai-sonnet', 'kai-opus'].map((d) => designs[d][id]).filter((x) => x !== undefined); if (v.length === 3) designs.vote3[id] = v.reduce((a, b) => a + b, 0) / 3; }
  }
  // measures: leave-one-out over Kai's decisive picks; every pair is predicted by a fit that never saw it
  const decisive = PAIRS.filter(([id]) => picks[id] && picks[id].pick !== 'tie');
  designs.measures = {}; cost.measures = 0; ms.measures = 0;
  for (const [id, kp] of PAIRS) {
    const train = decisive.filter(([j]) => j !== id);
    const w = fitLogistic(train.map(([, k]) => diff(k)), train.map(([j]) => kaiLeft(j)));
    designs.measures[id] = 1 / (1 + Math.exp(-diff(kp).reduce((s, v, j) => s + v * w[j], 0)));
  }
  designs['bar-wins'] = Object.fromEntries(PAIRS.map(([id, kp]) => [id, kp.leftSrc.startsWith('bar:') === kp.rightSrc.startsWith('bar:') ? 0.5 : kp.leftSrc.startsWith('bar:') ? 1 : 0]));
  cost['bar-wins'] = 0; ms['bar-wins'] = 0;

  const table = [];
  for (const [d, per] of Object.entries(designs)) {
    let k = 0, n = 0, kOO = 0, nOO = 0, tieGap = [], decGap = [];
    for (const [id, kp] of PAIRS) {
      const p = per[id]; if (p === undefined || !picks[id]) continue;
      if (picks[id].pick === 'tie') { tieGap.push(Math.abs(p - 0.5)); continue; }
      const hit = Math.abs(p - 0.5) < 1e-9 ? 0.5 : (p > 0.5) === (kaiLeft(id) === 1) ? 1 : 0;
      k += hit; n++; decGap.push(Math.abs(p - 0.5));
      if (kp.kind === 'ours-vs-ours') { kOO += hit; nOO++; }
    }
    // 3-way (left / tie / right) over all 20: the tie margin round 0.5 is chosen on the other 19 pairs (leave-one-out)
    const ids = PAIRS.map(([id]) => id).filter((id) => per[id] !== undefined && picks[id]);
    const lab = (p, m) => (Math.abs(p - 0.5) <= m ? 'tie' : p > 0.5 ? 'left' : 'right');
    let three = 0;
    for (const id of ids) {
      let best = -1, bm = 0;
      for (const m of [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3]) { const s = ids.filter((j) => j !== id && lab(per[j], m) === picks[j].pick).length; if (s > best) { best = s; bm = m; } }
      if (lab(per[id], bm) === picks[id].pick) three++;
    }
    const nCalls = Object.values(P[d] || {}).reduce((s, v) => s + v.length, 0) || (d === 'vote3' ? 1 : 0);
    const pairsJudged = Object.keys(per).length;
    table.push({ design: d, agree: k, of: n, pct: n ? (100 * k) / n : 0, ci95: wilson(k, n).map((x) => +(100 * x).toFixed(0)), oursVsOurs: `${kOO}/${nOO}`, threeWayLoo: `${three}/${ids.length}`,
      flips: flips[d] ?? '-', usdPerPair: pairsJudged ? +(cost[d] / pairsJudged).toFixed(4) : 0, secPerCall: nCalls && d !== 'vote3' ? +(ms[d] / nCalls / 1000).toFixed(1) : null,
      meanGapDecisive: +(decGap.reduce((a, b) => a + b, 0) / (decGap.length || 1)).toFixed(3), meanGapTies: +(tieGap.reduce((a, b) => a + b, 0) / (tieGap.length || 1)).toFixed(3) });
  }
  table.sort((a, b) => b.pct - a.pct);
  fs.writeFileSync(path.join(out, 'agreement.json'), JSON.stringify({ table, perPair: designs, kai: Object.fromEntries(PAIRS.map(([id]) => [id, picks[id]?.pick])) }, null, 1));
  console.log('design              agree   %    95% CI     ours-vs-ours  3-way LOO  order flips  $/pair   s/call  gap(dec)  gap(ties)');
  for (const r of table) console.log(`${r.design.padEnd(19)} ${String(r.agree).padStart(4)}/${r.of}  ${r.pct.toFixed(0).padStart(3)}  [${r.ci95.join('-').padEnd(6)}]  ${r.oursVsOurs.padEnd(12)}  ${r.threeWayLoo.padEnd(9)}  ${String(r.flips).padEnd(11)}  ${String(r.usdPerPair).padEnd(7)}  ${String(r.secPerCall).padEnd(6)}  ${r.meanGapDecisive}     ${r.meanGapTies}`);
  console.log('\nper pair P(left) | Kai');
  const ds = Object.keys(designs);
  console.log('pair kind          ' + ds.map((d) => d.replace('kai-', 'k-').replace('sonnet', 'son').replace('-dense', '-dns').slice(0, 9).padEnd(10)).join('') + 'Kai');
  for (const [id, kp] of PAIRS) console.log(`${id}  ${kp.kind.padEnd(13)} ` + ds.map((d) => (designs[d][id] === undefined ? '-' : designs[d][id].toFixed(2)).padEnd(10)).join('') + picks[id]?.pick);
}

if (cmd === 'run') { measures(); await runCalls(); }
else if (cmd === 'score') score();
else { console.error('usage: kai-fit.mjs run|score --key k --picks p --out dir'); process.exit(2); }
