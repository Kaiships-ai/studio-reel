// tier: heavy (~112 s)
// The pre-push look check (test/look-check.mjs) on this tree: it passes, and the control (one palette step on coral) fails,
// naming the case that moved and how Kai approves a change.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { ROOT } from '../../kit/env.mjs';

const run = (...args) => new Promise(done => {
  const p = spawn(process.execPath, ['test/look-check.mjs', ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  p.on('close', code => done({ code, out }));
});
const [clean, coral] = await Promise.all([run(), run('--mutate', 'coral')]);

test('the tree as committed passes', () => {
  assert.equal(clean.code, 0, clean.out);
  assert.match(clean.out, /every case matches/);
});

test('control: one colour step on coral fails on look:dress alone and says how to approve', () => {
  assert.equal(coral.code, 1, coral.out);
  assert.deepEqual([...coral.out.matchAll(/^  (\S+): /gm)].map(m => m[1]), ['look:dress']);
  assert.match(coral.out, /hash changed without an approval by Kai \(golden \w+, now \w+\); built via figure, json/);
  assert.match(coral.out, /test\/golden\/approvals\.json/);
});
