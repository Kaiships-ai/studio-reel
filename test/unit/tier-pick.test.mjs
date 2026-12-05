import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { parse } from 'acorn';
import { ROOT } from '../../kit/env.mjs';
import { FAST_GUARDS, FAST_RUN_ALL, covers, drifted, guardsOf, pickFast, programGuards, tiers, uncommitted } from '../tier.mjs';

const GUARDS = JSON.parse(readFileSync(join(ROOT, FAST_GUARDS), 'utf8'));
const { fast: FAST } = tiers(ROOT);

test('test/fast.json has one entry for each fast file and no other', () => {
  assert.deepEqual(Object.keys(GUARDS).sort(), FAST, 'run `node test/tier.mjs fastguards <file>` for a new or moved fast file and commit test/fast.json');
});

const staticImportClosure = (file, seen = new Set()) => {
  if (seen.has(file) || !/\.(m?js)$/.test(file)) return seen;
  seen.add(file);
  let body;
  try { body = parse(readFileSync(join(ROOT, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true }).body; } catch { return seen; }
  for (const n of body) {
    const spec = /^(Import|ExportNamed|ExportAll)Declaration$/.test(n.type) && n.source?.value;
    if (typeof spec === 'string' && spec.startsWith('.')) staticImportClosure(relative(ROOT, resolve(ROOT, dirname(file), spec)), seen);
  }
  return seen;
};

test('every file a fast test statically imports is inside its traced guards (two independent ways to see what a test reads)', () => {
  const misses = [];
  for (const t of FAST.filter(t => GUARDS[t] && GUARDS[t].guards !== 'always'))
    for (const f of staticImportClosure(t)) if (!GUARDS[t].guards.some(x => covers(x, f))) misses.push(`${t} imports ${f}`);
  assert.deepEqual(misses, [], 'run `node test/tier.mjs fastguards` and commit test/fast.json');
});

test('replays: every fast file that failed on a real red CI run is picked for that run\'s diff', () => {
  const replays = JSON.parse(readFileSync(join(ROOT, 'test/fixtures/tier-pick-replays.json'), 'utf8'));
  assert.ok(replays.length >= 5, 'at least five red runs are replayed');
  for (const { run, changed, failed } of replays) {
    const picked = new Set(pickFast({ fast: FAST, guards: GUARDS, changed }).map(p => p.file));
    for (const f of failed.filter(f => FAST.includes(f))) assert.ok(picked.has(f), `run ${run}: ${f} failed on CI but the picker skips it`);
  }
});

test('the picker: a guarded path runs its files, docs nobody reads run none, the tier machinery or no base runs all', () => {
  const fast = ['test/unit/a.test.mjs', 'test/unit/b.test.mjs', 'test/unit/new.test.mjs', 'test/unit/git.test.mjs'];
  const guards = { 'test/unit/a.test.mjs': { guards: ['core/a', 'test/unit/a.test.mjs'] }, 'test/unit/b.test.mjs': { guards: ['docs/b.md'] }, 'test/unit/git.test.mjs': { guards: 'always' } };
  const run = changed => pickFast({ fast, guards, changed }).map(p => p.file);
  assert.deepEqual(run(['core/a/x.mjs']), ['test/unit/a.test.mjs', 'test/unit/new.test.mjs', 'test/unit/git.test.mjs']);
  assert.deepEqual(run(['docs/b.md']), ['test/unit/b.test.mjs', 'test/unit/new.test.mjs', 'test/unit/git.test.mjs'], 'a doc a test reads runs it');
  assert.deepEqual(run(['docs/other.md']), ['test/unit/new.test.mjs', 'test/unit/git.test.mjs']);
  for (const all of ['test/tier.mjs', 'test/fast.json', 'tools/run/git-env.mjs', '.github/required-checks.json', 'package-lock.json']) assert.deepEqual(run([all]), fast, `${all} runs every fast file`);
  assert.deepEqual(run(null), fast);
  assert.ok(FAST_RUN_ALL.includes(FAST_GUARDS));
});

test('drift: a picked file that read outside its guards, or has none, is named with the merged guards; a failed run is not', () => {
  const R = '/repo', tracked = { files: new Set(['core/a/x.mjs', 'kit/y.mjs']), dirs: new Set(['.', 'core', 'core/a', 'kit']) };
  const results = [{ file: 'a', code: 0 }, { file: 'b', code: 0 }, { file: 'c', code: 1 }, { file: 'd', code: 0 }, { file: 'e', code: 0 }];
  const lines = { a: [`r ${R}/core/a/x.mjs`], b: [`r ${R}/core/a/x.mjs`, `r ${R}/kit/y.mjs`], c: [`r ${R}/kit/y.mjs`], d: [`r ${R}/kit/y.mjs`], e: [`r ${R}/kit/y.mjs`, 'o git status'] };
  const guards = { a: { guards: ['core/a'] }, b: { guards: ['core/a'] }, c: { guards: ['core/a'] }, e: { guards: ['kit/y.mjs'] } };
  assert.deepEqual(drifted(results, lines, guards, R, tracked), [{ file: 'b', guards: ['core/a', 'kit/y.mjs'] }, { file: 'd', guards: ['kit/y.mjs'] }, { file: 'e', guards: 'always' }]);
});

test('a spawned program guards the repo paths its argv names; anything that could read more is "always"', () => {
  const R = '/repo', T = ['/tmp'], tracked = { files: new Set(['test/fixtures/a.png', 'kit/x.py']), dirs: new Set(['.', 'test', 'test/fixtures', 'kit']) };
  const o = (cmd, args, cwd = R, shell = false) => `o ${cmd} ${args.join(' ')}\t${JSON.stringify({ cmd, args, cwd, shell })}`;
  const g = (...a) => programGuards(o(...a), R, tracked, T);
  assert.deepEqual(g('ffmpeg', ['-v', 'error', '-i', `${R}/test/fixtures/a.png`, '-f', 'rawvideo', '-']), ['test/fixtures/a.png'], 'ffmpeg reads the file it is given');
  assert.deepEqual(g(`${R}/.pixi/envs/default/bin/ffmpeg`, ['-i', '/tmp/x/a.mp4', '/tmp/x/b.mp4']), [], 'temp files only; the .pixi binary is pixi.lock\'s');
  assert.deepEqual(g('ffprobe', ['test/fixtures/a.png']), ['test/fixtures/a.png'], 'a relative path is read from the cwd');
  assert.deepEqual(g('sleep', ['5']), []);
  assert.deepEqual(g('git', ['init', '-q'], '/tmp/repo'), [], 'git in a temp repo');
  assert.equal(g('git', ['-C', R, 'status']), 'always', 'git -C the repo');
  assert.deepEqual(g('git', ['show', `${'c'.repeat(40)}:kit/x.py`]), ['kit/x.py'], 'a file at a commit (the merge base) differs from the tree only when the diff has it');
  assert.equal(g('git', ['show', 'origin/main:kit/x.py']), 'always', 'a moving ref: main may have changed the file after the fork');
  assert.deepEqual(g('git', ['merge-base', 'origin/main', 'HEAD']), []);
  assert.deepEqual(g('git', ['hash-object', 'kit/x.py']), ['kit/x.py'], 'git hashes a script, it does not run it');
  assert.deepEqual(g('git', ['ls-tree', '-r', 'HEAD', '--', 'kit']), ['kit']);
  assert.equal(g('git', ['show', 'HEAD']), 'always', 'a whole commit');
  assert.equal(g('git', ['log', '--', 'kit']), 'always', 'git in the repo reads its history');
  assert.equal(g('git', ['ls-files']), 'always');
  assert.equal(g('git', ['rev-parse', '--short', 'HEAD']), 'always');
  assert.equal(g('git', ['show', 'abc:kit/x.py'], `${R}/kit`), 'always', 'git from a subfolder: pathspecs are relative to it');
  assert.equal(g('git', ['--git-dir', `${R}/.git`, 'log'], '/tmp/x'), 'always', 'a repo path named from a temp cwd');
  assert.equal(g('python3', ['-c', 'print(1)'], '/tmp/x'), 'always', 'an interpreter can read anything');
  assert.equal(g('/usr/bin/env', ['node', 'x.mjs'], '/tmp/x'), 'always');
  assert.equal(g(`${R}/kit/x.py`, []), 'always', 'a repo script');
  assert.equal(g('claude', ['-p', 'hi']), 'always', 'an unknown program run in the repo');
  assert.deepEqual(g('/tmp/fake/claude', ['-p', 'hi']), [], 'a stand-in the test wrote reads what its argv names');
  assert.equal(g('/tmp/fake/python', [`${R}/kit/x.py`]), 'always', 'a stand-in handed a repo script');
  assert.equal(g('ffmpeg', ['-i', 'x;', 'cat', '/etc/x'], R, true), 'always', 'a shell string with shell syntax');
  assert.deepEqual(g('ffprobe', ['test/fixtures/a.png'], R, true), ['test/fixtures/a.png'], 'plain words through a shell are argv');
  assert.deepEqual(programGuards(`o ldd --version\t${JSON.stringify({ line: 'ldd --version', cwd: R, shell: true })}`, R, tracked, T), [], 'exec of plain words (a native module asking which libc)');
  assert.equal(programGuards(`o cat x | sh\t${JSON.stringify({ line: 'cat x | sh', cwd: R, shell: true })}`, R, tracked, T), 'always');
  assert.equal(programGuards('o ls -la', R, tracked, T), 'always', 'exec, fork and workers carry no argv');
  assert.deepEqual(guardsOf([`c ${R}/kit`, `r ${R}/test/fixtures/a.png`, o('sleep', ['1'])], R, tracked, { grain: 'file' }), ['kit', 'test/fixtures/a.png'], 'a copied folder guards itself; a file guards itself');
  assert.deepEqual(guardsOf([`c ${R}/kit`, `r ${R}/test/fixtures/a.png`], R, tracked), ['test/fixtures/a.png'], 'the heavy guards skip copies');
  assert.equal(guardsOf([o('sleep', ['1'])], R, tracked), 'always', 'the heavy guards keep every program opaque');
});

test('end to end in a temp repo: a broken source fails its picked test, docs run nothing, a new read rewrites the guards', () => {
  const hookEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('GIT_')));
  for (const k of Object.keys(hookEnv)) delete process.env[k];
  const dir = mkdtempSync(join(tmpdir(), 'tier-pick-'));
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
    assert.equal(tier('fast').out.match(/fast: 2 of 2 files \(every fast file\)/)?.length, 1, 'no base runs every file');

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
    r = tier('fastguards');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /test\/fast\.json: 2 fast files/);
    assert.throws(() => execFileSync(process.execPath, ['--input-type=module', '-e', `const { main } = await import(${JSON.stringify(join(ROOT, 'test/tier.mjs'))}); await main(['fastguards', 'test/unit/zz.test.mjs'], ${JSON.stringify(dir)});`], { cwd: dir, stdio: 'pipe' }), /is not a fast test file/);
  } finally { rmSync(dir, { recursive: true, force: true }); Object.assign(process.env, hookEnv); }
});
