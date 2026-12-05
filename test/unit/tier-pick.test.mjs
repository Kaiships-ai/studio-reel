import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parse } from 'acorn';
import { ROOT } from '../../kit/env.mjs';
import { FAST_GUARDS, FAST_RUN_ALL, GUARDS as HEAVY_GUARDS, covers, drifted, guardsOf, pickFast, programGuards, select, tiers } from '../tier.mjs';

const GUARDS = JSON.parse(readFileSync(join(ROOT, FAST_GUARDS), 'utf8'));
const { fast: FAST, heavy: HEAVY } = tiers(ROOT);
const HG = JSON.parse(readFileSync(join(ROOT, HEAVY_GUARDS), 'utf8'));

test('test/fast.json has one entry for each fast file and no other', () => {
  assert.deepEqual(Object.keys(GUARDS).sort(), FAST, 'run `node test/tier.mjs fastguards <file>` for a new or moved fast file and commit test/fast.json');
});

const direct = new Map();
const depsOf = file => {
  if (!direct.has(file)) {
    let body = [];
    try { body = parse(readFileSync(join(ROOT, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true }).body; } catch { }
    direct.set(file, body.map(n => /^(Import|ExportNamed|ExportAll)Declaration$/.test(n.type) && n.source?.value)
      .filter(spec => typeof spec === 'string' && spec.startsWith('.')).map(spec => relative(ROOT, resolve(ROOT, dirname(file), spec))));
  }
  return direct.get(file);
};
const staticImportClosure = file => {
  const seen = new Set(), stack = [file];
  while (stack.length) { const f = stack.pop(); if (!seen.has(f) && /\.m?js$/.test(f)) { seen.add(f); stack.push(...depsOf(f)); } }
  return seen;
};

test('every file a fast test statically imports is inside its traced guards (two independent ways to see what a test reads)', () => {
  const misses = [];
  for (const t of FAST.filter(t => GUARDS[t] && GUARDS[t].guards !== 'always'))
    for (const f of staticImportClosure(t)) if (!GUARDS[t].guards.some(x => covers(x, f))) misses.push(`${t} imports ${f}`);
  assert.deepEqual(misses, [], 'run `node test/tier.mjs fastguards` and commit test/fast.json');
});

test('every file a heavy test statically imports is inside its traced guards', () => {
  const misses = [];
  for (const t of HEAVY.filter(t => HG[t] && HG[t].guards !== 'always'))
    for (const f of staticImportClosure(t)) if (!HG[t].guards.some(x => covers(x, f))) misses.push(`${t} imports ${f}`);
  assert.deepEqual(misses, [], 'run `node test/tier.mjs guards <file>` and commit test/heavy.json');
});

// a file split since the run: the test that failed is in one of its parts, so every part must be picked
const SPLIT = {
  'test/unit/stick-fits.test.mjs': ['stick-fits', 'stick-fits-cli-a', 'stick-fits-cli-b', 'stick-fits-cli-c'],
  'test/unit/stick-motionlib.test.mjs': ['stick-motionlib', 'stick-motionlib-library', 'stick-motionlib-bodies'],
  'test/unit/stick-wardrobe.test.mjs': ['stick-wardrobe', 'stick-wardrobe-sit-a', 'stick-wardrobe-sit-b'],
};
// `failed`: a test or a time budget failed; `drift`: only the old folder guards' read check failed (kept as data, not asserted)
test('replays: every heavy file that failed on a real red CI run is picked for that run\'s diff (a split file: every part)', () => {
  const replays = JSON.parse(readFileSync(join(ROOT, 'test/fixtures/tier-pick-heavy-replays.json'), 'utf8'));
  assert.ok(replays.length >= 15, 'at least fifteen red runs are replayed');
  let byGuards = 0;
  for (const { run, changed, failed } of replays) {
    const picks = select({ heavy: HEAVY, guards: HG, changed }), picked = new Set(picks.map(p => p.file));
    for (const f of failed.flatMap(f => SPLIT[f]?.map(x => `test/unit/${x}.test.mjs`) ?? [f]).filter(f => HEAVY.includes(f))) {
      assert.ok(picked.has(f), `run ${run}: ${f} failed on CI but the picker skips it`);
      if (!/(tier\.mjs|trace\.mjs|heavy\.json|checks\.yml|package(-lock)?\.json|pixi\.lock) changed/.test(picks.find(p => p.file === f).why)) byGuards++;
    }
  }
  assert.ok(byGuards >= 8, `at least eight failed files are picked by their guards, not by a run-all path (${byGuards})`);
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
  for (const all of ['test/tier.mjs', 'test/fast.json', 'tools/run/git-env.mjs', '.github/required-checks.json', 'package-lock.json', 'pixi.toml', 'styles/stick-man/package.json', 'tools/lint/package.json']) assert.deepEqual(run([all]), fast, `${all} runs every fast file`);
  assert.deepEqual(run(null), fast);
  assert.ok(FAST_RUN_ALL.includes(FAST_GUARDS));
});

test('drift: a picked file that read outside its guards, or has none, is named with the merged guards; a failed run is not', () => {
  const R = '/repo', tracked = { files: new Set(['core/a/x.mjs', 'kit/y.mjs']), dirs: new Set(['.', 'core', 'core/a', 'kit']) };
  const results = [{ file: 'a', code: 0 }, { file: 'b', code: 0 }, { file: 'c', code: 1 }, { file: 'd', code: 0 }, { file: 'e', code: 0 }];
  const lines = { a: [`r ${R}/core/a/x.mjs`], b: [`r ${R}/core/a/x.mjs`, `r ${R}/kit/y.mjs`], c: [`r ${R}/kit/y.mjs`], d: [`r ${R}/kit/y.mjs`], e: [`r ${R}/kit/y.mjs`, 'o git status'] };
  const guards = { a: { guards: ['core/a'] }, b: { guards: ['core/a'] }, c: { guards: ['core/a'] }, e: { guards: ['kit/y.mjs'] } };
  assert.deepEqual(drifted(results, lines, guards, R, tracked), [{ file: 'b', guards: ['core/a', 'kit/y.mjs'] }, { file: 'd', guards: ['kit/y.mjs'] }, { file: 'e', guards: 'always', opaque: 'git status' }]);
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
  assert.deepEqual(g('git', ['-C', '/tmp/y', 'init']), [], 'git -C a temp repo, run from the repo');
  assert.deepEqual(g('git', ['status', '--', 'kit']), ['kit'], 'a pathspec right after the subcommand');
  assert.deepEqual(g('git', ['rev-parse', '--show-toplevel']), [], 'where the repo is, not what is in it');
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
  assert.deepEqual(guardsOf([`c ${R}/kit`, `r ${R}/test/fixtures/a.png`, o('sleep', ['1'])], R, tracked), ['kit', 'test/fixtures/a.png'], 'a copied folder guards itself; a file guards itself');
  assert.deepEqual(g('tar', ['-czf', '/tmp/x/job.tgz', '-C', '/tmp/x/in', '.']), [], 'tar of a temp folder: its paths are read from -C');
  assert.deepEqual(g('tar', ['-czf', '/tmp/x/job.tgz', '-C', R, 'kit']), ['kit'], 'tar of a repo folder guards it');
  assert.deepEqual(g('tar', ['-czf', '/tmp/x/job.tgz', 'kit']), ['kit'], 'tar without -C reads from its cwd');
  assert.equal(g('tar', ['-czf', '/tmp/x/a.tgz', '-T', '/tmp/x/list']), 'always', 'a list of paths in a file names more than the argv');
  assert.equal(g('tar', ['-czf', '/tmp/x/a.tgz', '-C', '/tmp/a', 'x', '-C', R, 'y']), 'always', 'two -C folders');
  assert.deepEqual(g('git', ['init', '-q', '/tmp/x/repo']), [], 'git init makes a repo, it reads none');
  assert.deepEqual(g('git', ['ls-files', '--', '*.js', '*.mjs', 'kit']), ['*.js', '*.mjs', 'kit'], 'tracked files by an ending (anywhere) or under a path');
  assert.equal(g('git', ['ls-files', '--', 'kit/*.js']), 'always', 'a glob with a folder is not an ending');
  assert.equal(g('git', ['ls-files', '--with-tree=HEAD', '--', '*.js']), 'always', 'an option that reads history');
  assert.equal(g('git', ['ls-files', '--', '.']), 'always');
  assert.ok(covers('*.js', 'docs/a/b.js') && covers('*.js', 'x.js') && !covers('*.js', 'x.json') && !covers('*.js', 'docs/x.md'), '`*.js` is every path ending in .js, at any depth');
  assert.deepEqual(guardsOf([`r ${R}/kit/node_modules/x/package.json`, `r ${R}/kit/y.json`], R, tracked), ['kit/y.json'], 'a nested node_modules is its lockfile\'s');
});
