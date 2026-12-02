// Blind pair judge for script-director: which of two voice-overs reads as the real channel? (A written script that wins
// against a real one passes for real.)
// One fixed prompt, `claude -p` Sonnet, no tools; every pair is judged in both orders and counts only when both agree.
//   node styles/stick-man/tools/run/scriptjudge.mjs calibrate [--pairs test/fixtures/script-director/judge-pairs.json]
//     the real script vs its made-up summary, 7 pairs: the judge counts only at 7/7 in both orders (exit 1 otherwise)
//   node styles/stick-man/tools/run/scriptjudge.mjs pair <a.txt> <b.txt>      one blind pair, both orders, JSON out
// Texts are normalised the same way first (quotes, dashes, ellipses, caption tags) so punctuation gives nothing away.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { refScripts } from './scriptdirector-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/** the same plain text for both sides: no quotes, dashes, ellipses, [tags], one space */
export const normalise = t => String(t).replace(/\[[^\]]*\]/g, '').replace(/[“”"]/g, '').replace(/\s*[—–]\s*/g, ', ').replace(/\.{2,}|…/g, '.')
  .replace(/\s+/g, ' ').trim();

/** the fixed prompt: a few real scripts as the bar (never one being judged), then A and B */
export function prompt(examples, A, B) {
  return ['You judge short-form video voice-overs (45-65 s vertical shorts) in one channel\'s style. Here are real scripts from the channel:', '',
    ...examples.map((e, i) => `EXAMPLE ${i + 1}: ${normalise(e)}`), '',
    'Two voice-overs follow. One is a real script from this channel; the other is an imitation. Pick the real one: the one that sounds like a person telling a story out loud (specific people, small odd details, a turn, a payoff), not a summary of facts.',
    'Ignore spelling and punctuation. Reply with JSON only: {"pick":"A"|"B","why":"one sentence"}', '', `A: ${normalise(A)}`, '', `B: ${normalise(B)}`].join('\n');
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
const examplesExcept = names => refScripts(fs.readFileSync(path.join(ROOT, '.claude/skills/script-director/references/ricksclips.md'), 'utf8'))
  .filter(r => !names.some(n => r.name.startsWith(n))).slice(0, 3).map(r => r.lines.map(l => l.text).join(' '));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2), t0 = Date.now();
  if (cmd === 'calibrate') {
    const P = JSON.parse(fs.readFileSync(path.resolve(rest[rest.indexOf('--pairs') + 1] || path.join(ROOT, 'test/fixtures/script-director/judge-pairs.json')), 'utf8'));
    const ex = examplesExcept(P.map(p => p.name)), rows = [];
    for (const p of P) { const r = both(claude, ex, p.real, p.fake); rows.push({ name: p.name, ...r }); console.log(`${r.winner === 'x' ? 'REAL' : r.winner === 'y' ? 'FAKE' : 'SPLIT'}  ${r.picks.join('/')}  ${p.name}`); }
    const ok = rows.filter(r => r.winner === 'x').length;
    console.log(`judge: real picked in both orders ${ok}/${rows.length}; ${((Date.now() - t0) / 1000).toFixed(0)} s, $${cost.toFixed(3)}`);
    process.exit(ok === rows.length ? 0 : 1);
  } else if (cmd === 'pair') {
    const [a, b] = rest.map(f => fs.readFileSync(f, 'utf8')), ex = examplesExcept([]);
    console.log(JSON.stringify({ ...both(claude, ex, a, b), x: rest[0], y: rest[1], cost_usd: +cost.toFixed(4) }));
  } else { console.error('usage: scriptjudge.mjs calibrate [--pairs <file>] | pair <a.txt> <b.txt>'); process.exit(2); }
}
