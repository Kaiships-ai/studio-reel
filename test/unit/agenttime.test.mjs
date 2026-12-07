// tools/run/agenttime.mjs groups subagent time by kind, playbook or model: a tagged agent, an agent attributed through its
// parent session's playbook path, and an untagged one that pushes and sleep-polls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const run = by => execFileSync('node', [path.join(ROOT, 'tools/run/agenttime.mjs'), '--root', path.join(ROOT, 'test/fixtures/agenttime'), '--since', '2026-01-01', '--until', '2027-01-01', '--by', by], { encoding: 'utf8' });
const group = (out, key) => {
  const m = new RegExp(`^\\s+${key.replace(/[+()]/g, '\\$&')}\\s+n=\\s*(\\d+)\\s+median (\\d+) min\\s+sum ([\\d.]+) h\\s+pushes (\\d+)\\s+ciwait (\\d+)\\s+loops (\\d+)`, 'm').exec(out);
  assert.ok(m, `no row for ${key} in:\n${out}`);
  return m.slice(1).map(Number);
};

test('--by playbook: tag in the first message, parent path, or (none)', () => {
  const out = run('playbook');
  assert.match(out, /^3 subagents/);
  assert.deepEqual(group(out, 'feature'), [1, 10, 0.2, 0, 0, 0]);
  assert.deepEqual(group(out, 'bug-fix'), [1, 20, 0.3, 0, 0, 0]);
  assert.deepEqual(group(out, '(none)'), [1, 30, 0.5, 1, 1, 1]);
});

test('--by kind (default) splits code only from push+CI', () => {
  const out = run('kind');
  assert.deepEqual(group(out, 'code only'), [2, 20, 0.5, 0, 0, 0]);
  assert.deepEqual(group(out, 'push+CI'), [1, 30, 0.5, 1, 1, 1]);
  assert.deepEqual(group(out, 'sleep-poll'), [0, 0, 0, 0, 0, 0]);
});

test('--by model groups on the most used model', () => {
  const out = run('model');
  assert.deepEqual(group(out, 'sonnet-5-5'), [2, 30, 0.7, 1, 1, 1]);
  assert.deepEqual(group(out, 'opus-4-7'), [1, 20, 0.3, 0, 0, 0]);
});
