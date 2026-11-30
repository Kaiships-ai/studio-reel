// The pre-push look check runs only when a push touches a path the golden look test reads, and skips at once otherwise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { needed } from '../look-check.mjs';

test('the check runs for a path in the golden test guards or RUN_ALL, never for one outside them', async () => {
  assert.equal(await needed(['README.md', 'films/x/act.js']), null);
  assert.match(await needed(['README.md', 'styles/stick-man/kit/cast/palette.js']), /palette\.js changed/);
  assert.match(await needed(['test/golden/approvals.json']), /approvals\.json changed/);
  assert.match(await needed(['test/tier.mjs']), /tier\.mjs changed/);
});

test('a push touching no look path skips in under 1 s', () => {
  const t = Date.now(), r = spawnSync(process.execPath, ['test/look-check.mjs', '--changed', '-'], { cwd: ROOT, input: 'README.md\n', encoding: 'utf8' });
  const secs = (Date.now() - t) / 1000;
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /skipped/);
  assert.ok(secs < 1, `took ${secs} s`);
});

test('the pre-push hook runs the look check right after preflight, on the push diff', () => {
  const hook = readFileSync(join(ROOT, '.githooks/pre-push'), 'utf8');
  assert.match(hook, /\['preflight', [^\n]+\],\n  \['look golden', `node test\/look-check\.mjs\$\{changed \? ' --changed -' : ''\}`, changed\?\.join\('\\n'\)\],/);
});
