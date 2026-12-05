import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';

const { NODE_TEST_CONTEXT, ...alone } = process.env;
const names = file => [...spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(ROOT, file)], { encoding: 'utf8', env: alone }).stdout.matchAll(/^ok \d+ - (.+)$/gm)].map(m => m[1]).sort();

test('each part runs its own tests and nothing else; the file alone runs the rest', () => {
  assert.deepEqual(names('test/fixtures/parts/whole.mjs'), ['rest one', 'rest two']);
  assert.deepEqual(names('test/fixtures/parts/a.mjs'), ['a one', 'loop 1']);
  assert.deepEqual(names('test/fixtures/parts/b.mjs'), ['loop 2']);
});
