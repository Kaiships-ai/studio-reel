// How many independent review rounds a change gets, from what it touches (replayed on PRs #240-#265 without a miss:
// test/unit/reviewtier.test.mjs, test/fixtures/reviewtier/history.json).
//   node tools/run/reviewtier.mjs [--base <ref> (origin/main)] [--body <PR body text>]
// Prints `review tier <docs|small|guard>: <rounds>` and why. Exits 1 when the body declares `Review tier: <t>` lower
// than the computed one (CI runs this on every PR; an undeclared tier only prints).
//   docs   CI only: notes nobody executes (docs/, READMEs, the verify feature map, AGENT_LEARNING.md)
//   small  one round; a blocker or major in it makes the PR guard (rounds 2-3 on the fix)
//   guard  up to three rounds, then split or rethink, never a fourth: code that decides a pass (gates, stations,
//          judges, limits, CI, hooks, the merge path), what ships (kit, core, release, the manifest, an engine), what
//          agents execute (skills, playbooks, CLAUDE.md, AGENTS.md), or a change over 1000 lines or 10 files
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const ROUNDS = { docs: 0, small: 1, guard: 3 };
export const BIG = { lines: 1000, files: 10 };
const ORDER = ['docs', 'small', 'guard'];
const glob = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '\u0001').replace(/\*/g, '[^/]*')
  .replaceAll('\u0000', '(?:.*/)?').replaceAll('\u0001', '.*') + '$');
export const DOCS = ['docs/**', '**/README.md', '.claude/skills/verify/features/**', 'AGENT_LEARNING.md', '**/*.png', '**/*.jpg', '**/*.webp'].map(glob);
export const GUARD = [
  ['decides a pass', ['**/tools/gates/**', '**/stations/**', '**/tools/review/**', '**/*limits*.json', '**/*.lock.json', 'test/golden/**']],
  ['CI, hooks, merge path', ['.github/**', '.githooks/**', 'test/tier.mjs', 'test/heavy.json', 'tools/run/**', 'tools/lint/**', 'tools/typecheck/**']],
  ['ships', ['release/**', 'kit.manifest', 'kit/**', 'core/**', 'packs/**', 'styles/*/engine/**', 'styles/*/kit/**']],
  ['agents execute it', ['.claude/skills/**', '.claude/CLAUDE.md', 'AGENTS.md', '.agents/**', '**/SKILL.md', '**/STANDARD.md', '**/WORKFLOW.md']],
].map(([why, gs]) => [why, gs.map(glob)]);

export function tierOf(files, lines = 0) {
  const why = [];
  for (const [w, res] of GUARD) {
    const hit = files.filter(f => !DOCS.some(d => d.test(f)) && res.some(r => r.test(f)));
    if (hit.length) why.push(`${w}: ${hit.slice(0, 3).join(', ')}${hit.length > 3 ? ` +${hit.length - 3}` : ''}`);
  }
  if (lines > BIG.lines || files.length > BIG.files) why.push(`big: ${lines} lines, ${files.length} files (over ${BIG.lines} or ${BIG.files})`);
  if (why.length) return { tier: 'guard', why };
  if (files.length && files.every(f => DOCS.some(d => d.test(f)))) return { tier: 'docs', why: ['only notes nobody executes'] };
  return { tier: 'small', why: [`${files.length} files, ${lines} lines, nothing guarded`] };
}

// The rounds a PR got under this rule: small escalates to guard when round 1 found a blocker or major.
export const allowed = (tier, r1Severe) => tier === 'small' && r1Severe ? ROUNDS.guard : ROUNDS[tier];

export const declared = body => (String(body || '').match(/^\s*Review tier:\s*(docs|small|guard)\b/im) || [])[1] || null;
export const below = (said, tier) => said !== null && ORDER.indexOf(said) < ORDER.indexOf(tier);

function main() {
  const { values: o } = parseArgs({ options: { base: { type: 'string', default: 'origin/main' }, body: { type: 'string', default: process.env.PR_BODY || '' } } });
  const git = a => execFileSync('git', a, { encoding: 'utf8' });
  const files = git(['diff', '--name-only', `${o.base}...HEAD`]).split('\n').filter(Boolean);
  const lines = git(['diff', '--numstat', `${o.base}...HEAD`]).split('\n').filter(Boolean).reduce((s, l) => s + (+l.split('\t')[0] || 0) + (+l.split('\t')[1] || 0), 0);
  const { tier, why } = tierOf(files, lines), said = declared(o.body);
  console.log(`review tier ${tier}: ${tier === 'docs' ? 'CI only' : tier === 'small' ? 'one independent round (a blocker or major makes it guard)' : 'up to three independent rounds, then split or rethink'}\n  ${why.join('\n  ')}`);
  if (below(said, tier)) { console.log(`✗ the PR body says "Review tier: ${said}", lower than ${tier}: fix the body (and get the rounds ${tier} needs)`); process.exit(1); }
  if (said === null) console.log('  (the PR body declares no `Review tier:` line)');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
