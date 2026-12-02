// Prop taste judge: predicts Kai's verdict (like / dislike) on a prop or set-piece from one picture, and measures how
// often it agrees with Kai on labels it never saw while it was tuned.
//
// Labels (test/fixtures/tastejudge/labels.jsonl) are only Kai's own words, each with the picture he judged (kept outside
// the repo: rick frames are a private bar, never copied in; `sha256` pins the exact file). `split` is fixed by SEED
// before any tuning: per verdict, a seeded shuffle puts HELD_SHARE of the labels in `held` and the rest in `dev`.
//
// Three approaches, scored the same way:
//   rubric   one vision call per picture with Kai's taste as a rubric (RUBRIC below, written from the kai-taste notes)
//   fewshot  one vision call per picture with FEWSHOT_N labelled dev pictures as examples (never the picture itself)
//   stump    measured picture features (luma, saturation, colourfulness, detail, edges, contrast) and one threshold,
//            the best single feature on dev
//
//   node styles/stick-man/tools/gates/tastejudge.mjs features --img <dir>          measures -> fixtures/features.json
//   node styles/stick-man/tools/gates/tastejudge.mjs ask rubric|fewshot --img <dir> one call per label -> verdicts.json
//   node styles/stick-man/tools/gates/tastejudge.mjs score                         the table, from the stored fixtures
//   node styles/stick-man/tools/gates/tastejudge.mjs judge --img <file> [--approach rubric]   one new picture
// The model call is a fresh headless `claude -p` (review/claude_headless.mjs, sonnet, effort medium), like the other judges.
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
export const FIX = path.join(ROOT, 'test/fixtures/tastejudge');
export const SEED = 20261202;
export const HELD_SHARE = 0.3;
export const FEWSHOT_N = 6;
export const FEATURES = ['luma', 'sat', 'colourful', 'detail', 'edges', 'contrast'];
const FW = 72, FH = 128;

// Written only from the dev labels (dragon-canon-r2, s1-016-bullet, s1-002, s3-037, s3-039, s3-040, s3-044, and what the
// 7 dev rick frames show) and kai-taste/EXAMPLES.md's lines for those same items; no held-out label's words or picture.
// test/unit/tastejudge.test.mjs fails if a held-out label's id or quoted words appear in a prompt.
export const RUBRIC = `You judge one picture from a stylised 3D stick-figure short (9:16) the way its owner, Kai, does.
Judge the props and the set in it: would Kai say this prop or set-piece is good enough to keep ("like") or that it must be redone ("dislike")?
What Kai liked:
- A sculpted, painted hero prop with real surface detail (scales, horns, teeth): he called a sculpted gold dragon head "cực tốt".
- A bright, warm, dressed set that reads at a glance (a storefront with a porch, a gun and holster in close-up, a castle gate with banners): one shot of that kind he called "tuyệt đối điện ảnh".
What Kai rejected:
- A body or face passing through a set piece ("ngã xuyên qua cây cột": a pole through the character).
- A bag that hangs in the air, appears from nowhere or vanishes a second later; props that break physics.
- Shapes that read as nothing ("gì đây nữa?": a hood like a blob, flat white shards over a face), in a dim, murky frame.
Ignore captions and words burned into the picture; never judge by them.
Answer with one JSON object only: {"verdict":"like"|"dislike","p_like":<0..1>,"why":"<one short line>"}`;

export const FEWSHOT_SYS = `You predict how Kai, the owner of a stylised 3D stick-figure short (9:16), judges the props and the set in a picture: "like" (keep) or "dislike" (redo).
You get labelled example pictures with Kai's verdicts, then one new picture. Judge the new picture as Kai would, from what the examples teach.
Ignore captions and words burned into the pictures; never judge by them.
Answer with one JSON object only: {"verdict":"like"|"dislike","p_like":<0..1>,"why":"<one short line>"}`;

export const readJsonl = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
export const loadLabels = () => readJsonl(path.join(FIX, 'labels.jsonl'));
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8'));

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(xs, r) { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** The fixed split: per verdict (ids sorted), a seeded shuffle; the first ceil(HELD_SHARE * n) go to `held`. */
export function split(labels, seed = SEED) {
  const r = rng(seed), out = {};
  for (const v of ['like', 'dislike']) {
    const ids = labels.filter((l) => l.verdict === v).map((l) => l.id).sort();
    const s = shuffle(ids, r), k = Math.ceil(HELD_SHARE * ids.length);
    s.forEach((id, i) => (out[id] = i < k ? 'held' : 'dev'));
  }
  return out;
}

// ---------- measured features ----------
/** Picture features from raw rgb24 pixels (w x h): luma mean, saturation, Hasler-Suesstrunk colourfulness, mean luma
 *  gradient (detail), share of strong edges, p90 - p10 luma (contrast). */
export function featuresOf(px, w = FW, h = FH) {
  const n = w * h, Y = new Float64Array(n); let sSum = 0; const rg = [], yb = [];
  for (let i = 0; i < n; i++) {
    const r = px[3 * i], g = px[3 * i + 1], b = px[3 * i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    Y[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b; sSum += mx ? (mx - mn) / mx : 0; rg.push(r - g); yb.push(0.5 * (r + g) - b);
  }
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length, sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
  let gSum = 0, strong = 0, gn = 0;
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const i = y * w + x, gm = Math.hypot(Y[i + 1] - Y[i], Y[i + w] - Y[i]); gSum += gm; gn++; if (gm > 24) strong++;
  }
  const sorted = [...Y].sort((a, b) => a - b), q = (p) => sorted[Math.floor(p * (n - 1))];
  const r3 = (x) => Math.round(x * 1000) / 1000;
  return { luma: r3(mean(Y)), sat: r3(sSum / n), colourful: r3(Math.hypot(sd(rg), sd(yb)) + 0.3 * Math.hypot(mean(rg), mean(yb))),
    detail: r3(gSum / gn), edges: r3(strong / gn), contrast: r3(q(0.9) - q(0.1)) };
}

/** The best single-feature threshold on `rows` ({x: features, y: 1 like / 0 dislike}): most right; ties keep the
 *  first feature in FEATURES order, the lower threshold, `>` before `<`. */
export function fitStump(rows) {
  let best = null;
  for (const f of FEATURES) {
    const vs = [...new Set(rows.map((r) => r.x[f]))].sort((a, b) => a - b);
    const cuts = vs.slice(1).map((v, i) => (v + vs[i]) / 2);
    for (const t of cuts) for (const dir of ['>', '<']) {
      const ok = rows.filter((r) => ((dir === '>' ? r.x[f] > t : r.x[f] < t) ? 1 : 0) === r.y).length;
      if (!best || ok > best.ok) best = { f, t: Math.round(t * 1000) / 1000, dir, ok };
    }
  }
  return best;
}
export const stumpSays = (s, x) => ((s.dir === '>' ? x[s.f] > s.t : x[s.f] < s.t) ? 'like' : 'dislike');

// ---------- scoring ----------
/** Agreement of `says` (id -> 'like'|'dislike') with Kai on the labels in `part`, with the confusion counts. */
export function agreement(labels, parts, says, part, keep = () => true) {
  const c = { tp: 0, fn: 0, fp: 0, tn: 0, missing: 0 };
  for (const l of labels.filter((x) => (part === 'all' || parts[x.id] === part) && keep(x))) {
    const s = says[l.id];
    if (s !== 'like' && s !== 'dislike') { c.missing++; continue; }
    c[l.verdict === 'like' ? (s === 'like' ? 'tp' : 'fn') : (s === 'like' ? 'fp' : 'tn')]++;
  }
  const n = c.tp + c.fn + c.fp + c.tn + c.missing;
  return { n, right: c.tp + c.tn, pct: n ? Math.round((1000 * (c.tp + c.tn)) / n) / 10 : null, ...c };
}

/** Wilson 95 % interval of right/n, in % (one decimal). */
export function wilson(right, n, z = 1.96) {
  if (!n) return null;
  const p = right / n, d = 1 + (z * z) / n, c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.round(1000 * Math.max(0, c - h)) / 10, Math.round(1000 * Math.min(1, c + h)) / 10];
}

export const KINDS = ['direct', 'relative', 'general', 'motion'];
// 'motion' labels are complaints about what happens between frames (a bag appears, floats, vanishes; a fall through a
// pole): a still cannot show them, so every row is also reported without them.
function detail(labels, parts, says) {
  const still = (l) => l.kind !== 'motion';
  const held = agreement(labels, parts, says, 'held');
  return { heldCi: wilson(held.right, held.n), heldStill: agreement(labels, parts, says, 'held', still), devStill: agreement(labels, parts, says, 'dev', still),
    kind: Object.fromEntries(KINDS.map((k) => [k, agreement(labels, parts, says, 'all', (l) => l.kind === k)])) };
}

/** The whole table from the stored fixtures: no network, no pictures. */
export function scoreAll({ labels = loadLabels(), features = readJson('features.json'), verdicts = readJson('verdicts.json') } = {}) {
  const parts = Object.fromEntries(labels.map((l) => [l.id, l.split]));
  const rows = (part) => labels.filter((l) => parts[l.id] === part).map((l) => ({ id: l.id, x: features[l.id], y: l.verdict === 'like' ? 1 : 0 }));
  const stump = fitStump(rows('dev'));
  const stumpAll = Object.fromEntries(labels.map((l) => [l.id, stumpSays(stump, features[l.id])]));
  // leave-one-out on dev: the stump refitted without the label it judges (the honest dev number)
  const loo = Object.fromEntries(rows('dev').map((r) => [r.id, stumpSays(fitStump(rows('dev').filter((o) => o.id !== r.id)), r.x)]));
  const stumpSaysAll = { ...stumpAll, ...loo };
  const out = [{ approach: 'stump', rule: `${stump.f} ${stump.dir} ${stump.t}`, held: agreement(labels, parts, stumpAll, 'held'),
    dev: agreement(labels, parts, loo, 'dev'), devFit: agreement(labels, parts, stumpAll, 'dev'), usd: 0, s: null, ...detail(labels, parts, stumpSaysAll) }];
  for (const a of Object.keys(verdicts)) {
    const v = verdicts[a], says = Object.fromEntries(Object.entries(v).map(([id, r]) => [id, r.verdict]));
    const calls = Object.values(v).filter((r) => r.verdict);
    const avg = (k) => calls.length ? Math.round((10000 * calls.reduce((s, r) => s + (r[k] || 0), 0)) / calls.length) / 10000 : null;
    out.push({ approach: a, held: agreement(labels, parts, says, 'held'), dev: agreement(labels, parts, says, 'dev'), usd: avg('cost_usd'), s: avg('ms') && Math.round(avg('ms') / 100) / 10, ...detail(labels, parts, says) });
  }
  const base = Object.fromEntries(labels.map((l) => [l.id, 'like']));
  out.push({ approach: 'baseline: always like', held: agreement(labels, parts, base, 'held'), dev: agreement(labels, parts, base, 'dev'), usd: 0, s: 0, ...detail(labels, parts, base) });
  return out;
}

// ---------- pictures and model calls (not used by the tests) ----------
async function pixels(file) {
  const { run } = await import('../../../../kit/env.mjs');
  const r = run('ffmpeg', ['-v', 'error', '-i', file, '-vf', `scale=${FW}:${FH}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.status || r.stdout.length !== FW * FH * 3) throw new Error(`ffmpeg failed on ${file}: ${String(r.stderr).slice(0, 200)}`);
  return r.stdout;
}
async function jpegB64(file, w = 360) {
  const { run } = await import('../../../../kit/env.mjs');
  const r = run('ffmpeg', ['-v', 'error', '-i', file, '-vf', `scale=${w}:-2`, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'mjpeg', '-q:v', '4', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.status) throw new Error(`ffmpeg failed on ${file}`);
  return r.stdout.toString('base64');
}
const img = (b64) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } });

/** FEWSHOT_N dev examples, half like and half dislike, chosen by SEED and the target's id, never the target itself. */
export function fewshotExamples(labels, selfId) {
  const r = rng(SEED + [...String(selfId)].reduce((s, ch) => s + ch.charCodeAt(0), 0));
  const pick = (v) => shuffle(labels.filter((l) => l.split === 'dev' && l.verdict === v && l.id !== selfId), r).slice(0, FEWSHOT_N / 2);
  return shuffle([...pick('like'), ...pick('dislike')], r);
}

async function ask(approach, file, labels, imgDir, selfId) {
  const { claudeJson } = await import('../review/claude_headless.mjs');
  const t0 = Date.now();
  let content, system;
  if (approach.startsWith('rubric')) { system = RUBRIC; content = [img(await jpegB64(file)), { type: 'text', text: 'Judge this picture.' }]; }
  else {
    const ex = fewshotExamples(labels, selfId);
    system = FEWSHOT_SYS; content = [];
    for (const [i, l] of ex.entries()) content.push({ type: 'text', text: `Example ${i + 1}: Kai's verdict "${l.verdict}"` }, img(await jpegB64(path.join(imgDir, l.image), 240)));
    content.push({ type: 'text', text: 'New picture: judge it.' }, img(await jpegB64(file)));
  }
  const out = await claudeJson(content, system);
  return { verdict: out.verdict, p_like: out.p_like, why: out.why, cost_usd: out.cost_usd, ms: Date.now() - t0 };
}

async function main(argv) {
  const [cmd, a2] = argv, arg = (k) => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };
  const labels = loadLabels();
  if (cmd === 'features') {
    const dir = arg('--img'), out = {};
    for (const l of labels) out[l.id] = featuresOf(await pixels(path.join(dir, l.image)));
    fs.writeFileSync(path.join(FIX, 'features.json'), JSON.stringify(out, null, 1) + '\n');
    console.log(`features: ${Object.keys(out).length} pictures`);
  } else if (cmd === 'ask') {
    const dir = arg('--img'), f = path.join(FIX, 'verdicts.json');
    const all = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
    const res = all[a2] || {}; let next = 0;
    const todo = labels.filter((l) => !res[l.id]?.verdict);
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (next < todo.length) {
        const l = todo[next++];
        try { res[l.id] = await ask(a2, path.join(dir, l.image), labels, dir, l.id); } catch (e) { res[l.id] = { error: String(e.message || e).slice(0, 200) }; }
        all[a2] = Object.fromEntries(labels.filter((x) => res[x.id]).map((x) => [x.id, res[x.id]]));
        fs.writeFileSync(f, JSON.stringify(all, null, 1) + '\n');
        console.log(a2, l.id, res[l.id].verdict || res[l.id].error);
      }
    }));
  } else if (cmd === 'judge') {
    const r = await ask(arg('--approach') || 'rubric', arg('--img'), labels, path.dirname(arg('--img')), null);
    console.log(JSON.stringify(r));
  } else if (cmd === 'score') {
    for (const r of scoreAll()) {
      const h = r.held, d = r.dev;
      const f = (a) => `${a.right}/${a.n}`;
      console.log(`${r.approach.padEnd(22)} held ${f(h)} = ${h.pct} % [95 % ${r.heldCi.join('-')}] (tp ${h.tp} fn ${h.fn} fp ${h.fp} tn ${h.tn})  dev ${f(d)} = ${d.pct} %  $${r.usd}/prop  ${r.s ?? '-'} s/prop${r.rule ? '  rule ' + r.rule : ''}`);
      console.log(`${''.padEnd(22)} no motion: held ${f(r.heldStill)} dev ${f(r.devStill)} | by kind (all splits): ${KINDS.map((k) => `${k} ${f(r.kind[k])}`).join(', ')}`);
    }
  } else {
    console.log('usage: tastejudge.mjs features --img <dir> | ask rubric|fewshot --img <dir> | score | judge --img <file> [--approach rubric|fewshot]');
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
