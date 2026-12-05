import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { main, uncommitted } from '../tier.mjs';

test('end to end in a temp repo: a broken source fails its picked test, docs run nothing, a new read rewrites the guards', async () => {
  const hookEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('GIT_')));
  for (const k of Object.keys(hookEnv)) delete process.env[k];
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'tier-pick-')));
  const CHILD_ENV = { ...process.env, CI: '' };
  delete CHILD_ENV.NODE_TEST_CONTEXT;   // with it, a nested node --test skips its files
  const put = (f, s) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), s); };
  const git = (...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: dir, encoding: 'utf8' });
  const tier = (...a) => { try { return { code: 0, out: execFileSync(process.execPath, ['--input-type=module', '-e', `const { main } = await import(${JSON.stringify(join(ROOT, 'test/tier.mjs'))}); process.exitCode = await main(${JSON.stringify(a)}, ${JSON.stringify(dir)});`], { cwd: dir, encoding: 'utf8', env: CHILD_ENV }) }; } catch (e) { return { code: e.status, out: `${e.stdout}${e.stderr}` }; } };
  try {
    put('srca/a.mjs', 'export const x = 1;\n');
    put('srcb/b.json', '{"y": 2}\n');
    put('README.md', 'hi\n');
    put('test/unit/a.test.mjs', "import test from 'node:test'; import assert from 'node:assert'; import { x } from '../../srca/a.mjs';\ntest('a', () => assert.equal(x, 1));\n");
    put('test/unit/b.test.mjs', "import test from 'node:test'; import assert from 'node:assert'; import { readFileSync } from 'node:fs';\ntest('b', () => assert.equal(JSON.parse(readFileSync('srcb/b.json', 'utf8')).y, 2));\n");
    put('test/fast.json', JSON.stringify({ 'test/unit/a.test.mjs': { guards: ['srca', 'test/unit/a.test.mjs'] }, 'test/unit/b.test.mjs': { guards: ['srcb', 'test/unit/b.test.mjs'] } }));
    git('init', '-q', '-b', 'main'); git('add', '.'); git('commit', '-qm', 'base'); git('checkout', '-qb', 'pr');

    put('README.md', 'docs\n'); git('commit', '-qam', 'docs');
    let r = tier('fast', '--base', 'main');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /fast: 0 of 2 files .*no fast file reads them/);

    put('srca/a.mjs', 'export const x = 2;\n');
    r = tier('fast', '--base', 'main');
    assert.equal(r.code, 1, `an uncommitted break counts: ${r.out}`);
    assert.match(r.out, /fast: 1 of 2 files .*srca\/a\.mjs changed/);
    assert.match(r.out, /✗ test\/unit\/a\.test\.mjs \(exit 1/);
    assert.equal(uncommitted(dir).join(), 'srca/a.mjs');

    put('srca/a.mjs', "import { readFileSync } from 'node:fs'; export const x = JSON.parse(readFileSync('srcb/b.json', 'utf8')).y - 1;\n");
    git('commit', '-qam', 'a reads srcb');
    r = tier('fast', '--base', 'main');
    assert.equal(r.code, 1, `a new read fails until the guards are committed: ${r.out}`);
    assert.match(r.out, /✗ test\/unit\/a\.test\.mjs read outside its guards in test\/fast\.json.*Its line: "test\/unit\/a\.test\.mjs": \{"guards":\["srca","srcb\/b\.json","test\/unit\/a\.test\.mjs"\]\}/);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, 'test/fast.json'), 'utf8'))['test/unit/a.test.mjs'].guards, ['srca', 'srcb/b.json', 'test/unit/a.test.mjs']);
    git('commit', '-qam', 'guards');
    r = tier('fast', '--base', 'main');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /fast: 2 of 2 files .*test\/fast\.json changed/);
    put('srcb/b.json', '{"y": 3}\n');
    const saved = { ctx: process.env.NODE_TEST_CONTEXT, log: console.log }, said = [];
    delete process.env.NODE_TEST_CONTEXT;
    console.log = (...a) => said.push(a.join(' '));
    try {
      assert.equal(await main(['fastguards'], dir), 1, said.join('\n'));
      assert.match(said.join('\n'), /test\/fast\.json: 2 fast files; 2 failed \(an old entry is kept\): test\/unit\/[ab]\.test\.mjs, test\/unit\/[ab]\.test\.mjs/);
      put('test/unit/b.test.mjs', "import test from 'node:test'; import assert from 'node:assert'; import { readFileSync } from 'node:fs';\ntest('b', () => assert.equal(JSON.parse(readFileSync('srcb/b.json', 'utf8')).y, 3));\n");
      assert.equal(await main(['fastguards', join(dir, 'test/unit/b.test.mjs')], dir), 0, said.join('\n'));
      assert.match(said.at(-1), /^test\/fast\.json: 2 fast files$/);
      await assert.rejects(main(['fastguards', join(dir, 'test/unit/zz.test.mjs')], dir), /is not a fast test file/);
    } finally { console.log = saved.log; if (saved.ctx !== undefined) process.env.NODE_TEST_CONTEXT = saved.ctx; }
  } finally { rmSync(dir, { recursive: true, force: true }); Object.assign(process.env, hookEnv); }
});
