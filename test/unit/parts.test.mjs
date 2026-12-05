import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';

const { NODE_TEST_CONTEXT, ...alone } = process.env;
const names = file => [...spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(ROOT, file)], { encoding: 'utf8', env: alone }).stdout.matchAll(/^ok \d+ - (.+)$/gm)].map(m => m[1]).sort();

test('each part runs its own tests and nothing else; the file alone runs the rest', () => {
  assert.deepEqual(names('test/fixtures/parts/whole.mjs'), ['rest one', 'rest two']);
  assert.deepEqual(names('test/fixtures/parts/a.mjs'), ['a one', 'loop 1']);
  assert.deepEqual(names('test/fixtures/parts/b.mjs'), ['loop 2']);
});

test('a part name the file does not declare throws, so a misspelt part fails the file instead of running nowhere', () => {
  const r = spawnSync(process.execPath, ['--test', join(ROOT, 'test/fixtures/parts/typo.mjs')], { encoding: 'utf8', env: alone });
  assert.notEqual(r.status, 0);
  assert.match(r.stdout + r.stderr, /no part "b": this file declares rest, a/);
});

test('every part a split file declares has a file that runs it, and every part file runs a declared part', () => {
  const unit = join(ROOT, 'test/unit'), src = f => readFileSync(join(unit, f), 'utf8'), files = readdirSync(unit).filter(f => f.endsWith('.test.mjs'));
  const declared = Object.fromEntries(files.flatMap(f => [...src(f).matchAll(/declareParts\(([^)]*)\)/g)].map(m => [f, [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1])])));
  const runs = files.flatMap(f => [...src(f).matchAll(/runPart\('\.\/([^']+)', '([^']+)'\)/g)].map(m => ({ by: f, file: m[1], part: m[2] })));
  assert.ok(Object.keys(declared).length >= 3, JSON.stringify(declared));
  for (const r of runs) assert.ok(declared[r.file]?.includes(r.part), `${r.by} runs part "${r.part}", which ${r.file} does not declare`);
  for (const [f, parts] of Object.entries(declared)) {
    assert.ok(parts.includes('rest'), `${f}: the file itself runs 'rest'`);
    for (const p of parts.filter(p => p !== 'rest')) assert.ok(runs.some(r => r.file === f && r.part === p), `${f} declares part "${p}" but no test file runs it`);
  }
});
