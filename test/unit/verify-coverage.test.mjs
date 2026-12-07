// A change to what a reel does has to update the verify feature map, or the map rots.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { uncovered } from '../../.claude/skills/verify/check-coverage.mjs';

test('core or kit changed with no feature file: named', () => {
  const paths = ['core/render/mux.mjs', 'core/job.mjs', 'kit/env.mjs', 'styles/stick-man/tools/run/previs.mjs', '.claude/skills/verify/features/README.md'];
  assert.deepEqual(uncovered(paths), paths.slice(0, 3));
});

test('a feature file changed, or nothing covered changed: passes', () => {
  assert.deepEqual(uncovered(['core/job.mjs', '.claude/skills/verify/features/job-json.md']), []);
  assert.deepEqual(uncovered(['README.md', 'styles/ukiyoe/STYLE.md', 'core/README.md']), []);
});

test('the studio page or its engine changed with no studio-* feature folder file: named', () => {
  const s = ['styles/stick-man/studio.html', 'styles/stick-man/engine/look.js'];
  assert.deepEqual(uncovered(s), s);
  assert.deepEqual(uncovered([...s, '.claude/skills/verify/features/studio-scrub/budget.json']), []);
  assert.deepEqual(uncovered([...s, '.claude/skills/verify/features/job-json.md']), s);
});

test('a studio tab module changed with no studio-* feature folder file: named', () => {
  const s = ['styles/stick-man/studio/people.js', 'styles/stick-man/studio/words.js', 'styles/stick-man/studio/world.js', 'styles/stick-man/studio/live.js'];
  assert.deepEqual(uncovered(s), s);
  assert.deepEqual(uncovered([...s, '.claude/skills/verify/features/studio-make/run.mjs']), []);
  assert.deepEqual(uncovered([...s, '.claude/skills/verify/features/job-json.md']), s);
});

test('the feature index lists every feature file once, each with a node --test command whose files exist', () => {
  const root = fileURLToPath(new URL('../..', import.meta.url)), dir = join(root, '.claude/skills/verify/features'), readme = readFileSync(join(dir, 'README.md'), 'utf8');
  const files = readdirSync(dir).filter(f => f.endsWith('.md') && f !== 'README.md').sort();
  const entries = readme.split('## Features')[1].split('\n').filter(l => l.startsWith('- ['));
  const linked = entries.map(l => /\]\(\.\/([^)]+)\)/.exec(l)?.[1]).sort();
  assert.deepEqual(linked, files, 'one README entry per feature file');
  for (const l of entries) {
    const cmd = /Fails on a break: `node --test ([^`]+)`\.$/.exec(l)?.[1];
    assert.ok(cmd, `no "Fails on a break: \`node --test …\`" at the end of: ${l.slice(0, 80)}`);
    for (const t of cmd.split(' ').filter(a => a.startsWith('test/'))) assert.ok(existsSync(join(root, t)), `${t} does not exist (${l.slice(0, 60)})`);
  }
});
