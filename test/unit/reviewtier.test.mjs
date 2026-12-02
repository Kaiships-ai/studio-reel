// The review tier rule replayed on the 26 PRs #240-#265: a PR whose reviews found a real defect in round N must get
// at least N rounds under the rule. A miss fails (02/12: #261, a 101-line skill, still had real defects in round 3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allowed, below, declared, tierOf } from '../../tools/run/reviewtier.mjs';

const { prs } = JSON.parse(readFileSync(new URL('../fixtures/reviewtier/history.json', import.meta.url), 'utf8'));

// Simpler rules on the same history. The first two lose real defects; the path list alone loses none here, so the
// size bound (the playbook's small: under 1000 lines and 10 files) and the round-1 escalation are priors, not yet proven needed.
const RIVALS = {
  'one round for every PR': () => 1,
  'one round under 400 lines (SmartBear), else three': p => p.lines <= 400 ? 1 : 3,
  'by path only, no escalation, no size bound': p => tierOf(p.files, 0).tier === 'small' ? 1 : 3,
};
test('replay: what simpler rules would lose', () => {
  const lost = Object.fromEntries(Object.entries(RIVALS).map(([k, f]) => [k, prs.filter(p => f(p) < p.lastRealRound).map(p => p.pr)]));
  assert.deepEqual(lost, {
    'one round for every PR': [249, 251, 253, 254, 256, 261, 262, 263, 264, 265],
    'one round under 400 lines (SmartBear), else three': [261],
    'by path only, no escalation, no size bound': [],
  });
});

test('replay: no PR #240-#265 loses a real defect under the tier rule', () => {
  assert.equal(prs.length, 26);
  const missed = prs.map(p => ({ ...p, ...tierOf(p.files, p.lines) })).filter(p => allowed(p.tier, p.r1Severe) < p.lastRealRound)
    .map(p => `#${p.pr} ${p.tier} allows ${allowed(p.tier, p.r1Severe)}, round ${p.lastRealRound} found a real defect`);
  assert.deepEqual(missed, []);
});

test('replay: the tiers it gives (a change here is a reviewed change to the rule)', () => {
  const by = Object.groupBy(prs, p => tierOf(p.files, p.lines).tier);
  assert.deepEqual(Object.fromEntries(Object.entries(by).map(([t, ps]) => [t, ps.map(p => p.pr)])), {
    guard: [240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250, 251, 252, 253, 254, 255, 256, 257, 258, 259, 261, 262, 263, 264, 265],
    small: [260],
  });
});

test('controls: each guard reason, docs, small, the size bound', () => {
  const t = f => tierOf(f, 50).tier;
  assert.equal(t(['.claude/skills/make-prop/SKILL.md']), 'guard', '#261: a skill is executed by agents');
  assert.equal(t(['styles/stick-man/stations/lookup.mjs']), 'guard');
  assert.equal(t(['styles/stick-man/tools/gates/handgrip.limits.json']), 'guard');
  assert.equal(t(['.github/workflows/checks.yml']), 'guard');
  assert.equal(t(['styles/stick-man/engine/cast.js']), 'guard');
  assert.equal(t(['docs/pro-queue.md', '.claude/skills/verify/features/stick-man-stations.md', 'AGENT_LEARNING.md']), 'docs');
  assert.equal(t(['styles/stick-man/tools/run/dailies.mjs', 'test/unit/dailies.test.mjs']), 'small');
  assert.equal(tierOf(['styles/stick-man/tools/run/dailies.mjs'], 1001).tier, 'guard');
  assert.equal(tierOf(Array.from({ length: 11 }, (_, i) => `styles/stick-man/tools/run/f${i}.mjs`), 10).tier, 'guard');
  assert.equal(allowed('small', false), 1); assert.equal(allowed('small', true), 3, 'a severe round 1 escalates'); assert.equal(allowed('docs', true), 0);
});

test('checks.yml runs the tier on every PR, and a lower declared tier fails the step (pipefail, not hidden by tee)', () => {
  const y = readFileSync(new URL('../../.github/workflows/checks.yml', import.meta.url), 'utf8');
  const step = y.slice(y.indexOf("- name: 'Review tier"), y.indexOf('\n      - ', y.indexOf("- name: 'Review tier") + 1) >>> 0);
  assert.match(step, /node tools\/run\/reviewtier\.mjs --base/);
  assert.match(step, /\n        shell: bash /, 'shell: bash is bash -eo pipefail; the default shell lets `| tee` swallow the exit');
  assert.match(step, /PR_BODY: \$\{\{ github\.event\.pull_request\.body \}\}/);
});

test('the PR body may not declare a lower tier', () => {
  assert.equal(declared('x\nReview tier: small\n'), 'small');
  assert.equal(declared('nothing'), null);
  assert.equal(below('small', 'guard'), true);
  assert.equal(below('guard', 'small'), false);
  assert.equal(below(null, 'guard'), false, 'undeclared only prints');
});
