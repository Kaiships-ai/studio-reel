// Blind pair judge for script-director: which of two voice-overs reads as the real channel? (A written script that wins
// against a real one passes for real.)
// One fixed prompt, `claude -p` Sonnet, no tools; every pair is judged in both orders and counts only when both agree.
//   node styles/stick-man/tools/run/scriptjudge.mjs calibrate [--pairs test/fixtures/script-director/judge-pairs.json]
//     the real script vs its made-up summary, 7 pairs: the judge counts only at 7/7 in both orders (exit 1 otherwise)
//   node styles/stick-man/tools/run/scriptjudge.mjs pair <a.txt> <b.txt>      one blind pair, both orders, JSON out
// Both sides get the same texture first (normalise: lowercase, no punctuation, 12-word chunks) so captions give nothing away.
//   node styles/stick-man/tools/run/scriptjudge.mjs texture <dir>   real-*.txt vs clean-*.txt (same words, re-punctuated): must be near chance
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { refScripts } from './scriptdirector-check.mjs';
import { ngram } from './scriptcopy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/** the same texture for both sides: lowercase, no punctuation or [tags], cut into 12-word chunks joined by " / ".
 *  Caption punctuation and capitals gave the real side away (a re-punctuated real script lost 4 of 6 to its raw self). */
export const normalise = t => {
  const w = String(t).replace(/\[[^\]]*\]/g, ' ').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean), out = [];
  for (let i = 0; i < w.length; i += 12) out.push(w.slice(i, i + 12).join(' '));
  return out.join(' / ');
};

/** the fixed prompt: a few real scripts as the bar (never one being judged), then A and B */
export function prompt(examples, A, B) {
  return ['You judge short-form video voice-overs (45-65 s vertical shorts) in one channel\'s style. Here are real scripts from the channel:', '',
    ...examples.map((e, i) => `EXAMPLE ${i + 1}: ${normalise(e)}`), '',
    'Two voice-overs follow. One is a real script from this channel; the other is an imitation. Pick the real one: the one that sounds like a person telling a story out loud (specific people, small odd details, a turn, a payoff), not a summary of facts.',
    'Both texts are lowercased and cut into equal chunks, so judge the words, not the punctuation or spelling. Reply with JSON only: {"pick":"A"|"B","why":"one sentence"}', '', `A: ${normalise(A)}`, '', `B: ${normalise(B)}`].join('\n');
}
export function parsePick(text) {
  const m = String(text).match(/"pick"\s*:\s*"([AB])"/);
  if (!m) throw new Error(`no pick in: ${String(text).slice(0, 200)}`);
  return m[1];
}
/** both orders: { winner: 'x'|'y'|'split', picks } */
export function both(ask, examples, x, y) {
  const p1 = parsePick(ask(prompt(examples, x, y))), p2 = parsePick(ask(prompt(examples, y, x)));
  const w1 = p1 === 'A' ? 'x' : 'y', w2 = p2 === 'A' ? 'y' : 'x';
  return { winner: w1 === w2 ? w1 : 'split', picks: [p1, p2] };
}

function claude(text) {
  const r = spawnSync('claude', ['-p', '--model', 'sonnet', '--output-format', 'json', '--tools', '', '--system-prompt', 'You are a strict, blind judge. Reply with one JSON object only.',
    '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', text], { cwd: os.tmpdir(), encoding: 'utf8', timeout: 180000, maxBuffer: 16 << 20 });
  if (r.error || r.status) throw new Error(`claude -p: ${r.error?.message || r.stderr?.slice(-300)} (exit ${r.status})`);
  const J = JSON.parse(r.stdout); cost += J.total_cost_usd || 0; return J.result;
}
let cost = 0;
/** 3 real scripts as examples, never one that is (or shares a 4-gram run with) a side being judged: matched by text */
export function pickExamples(R, sides, n = 3) {
  const near = (r, t) => ngram(normalise(r), normalise(t)) > 0.2 || ngram(normalise(t), normalise(r)) > 0.2;
  return R.filter(r => !sides.some(t => near(r, t))).slice(0, n);
}
const realTexts = () => refScripts(fs.readFileSync(path.join(ROOT, '.claude/skills/script-director/references/ricksclips.md'), 'utf8')).map(r => r.lines.map(l => l.text).join(' '));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), t0 = Date.now();
  if (cmd === 'calibrate') {
    const P = JSON.parse(fs.readFileSync(path.resolve(rest[rest.indexOf('--pairs') + 1] || path.join(ROOT, 'test/fixtures/script-director/judge-pairs.json')), 'utf8'));
    const rows = [];
    for (const p of P) { const r = both(claude, pickExamples(realTexts(), [p.real, p.fake]), p.real, p.fake); rows.push({ name: p.name, ...r }); console.log(`${r.winner === 'x' ? 'REAL' : r.winner === 'y' ? 'FAKE' : 'SPLIT'}  ${r.picks.join('/')}  ${p.name}`); }
    const ok = rows.filter(r => r.winner === 'x').length;
    console.log(`judge: real picked in both orders ${ok}/${rows.length}; ${((Date.now() - t0) / 1000).toFixed(0)} s, $${cost.toFixed(3)}`);
    process.exit(ok === rows.length ? 0 : 1);
  } else if (cmd === 'texture') {
    // the same real script, raw vs re-punctuated, each pair in both orders: of the single-order picks no side may win more than 2/3
    const dir = path.resolve(rest[0]), real = fs.readdirSync(dir).filter(f => /^real-.*\.txt$/.test(f)).sort(), wins = { raw: 0, clean: 0 };
    for (const f of real) {
      const c = path.join(dir, f.replace(/^real-/, 'clean-')); if (!fs.existsSync(c)) continue;
      const x = fs.readFileSync(path.join(dir, f), 'utf8'), y = fs.readFileSync(c, 'utf8'), r = both(claude, pickExamples(realTexts(), [x, y]), x, y);
      wins[r.picks[0] === 'A' ? 'raw' : 'clean']++; wins[r.picks[1] === 'A' ? 'clean' : 'raw']++; console.log(`${r.winner === 'x' ? 'RAW' : r.winner === 'y' ? 'CLEAN' : 'SPLIT'}  ${r.picks.join('/')}  ${f}`);
    }
    const n = wins.raw + wins.clean, worst = Math.max(wins.raw, wins.clean);
    console.log(`texture: of ${n} single-order picks raw won ${wins.raw}, clean ${wins.clean} (pass: neither over 2/3, n >= 6); ${((Date.now() - t0) / 1000).toFixed(0)} s, $${cost.toFixed(3)}`);
    process.exit(n >= 6 && worst <= (2 / 3) * n ? 0 : 1);
  } else if (cmd === 'pair') {
    const [a, b] = rest.map(f => fs.readFileSync(f, 'utf8')), ex = pickExamples(realTexts(), [a, b]);
    console.log(JSON.stringify({ ...both(claude, ex, a, b), x: rest[0], y: rest[1], cost_usd: +cost.toFixed(4) }));
  } else { console.error('usage: scriptjudge.mjs calibrate [--pairs <file>] | pair <a.txt> <b.txt>'); process.exit(2); }
}
