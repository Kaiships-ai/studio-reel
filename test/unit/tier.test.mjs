// The two unit tiers: which heavy file a change runs, the fast tier's time budget, and the tracer that writes the guards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { FAST, GUARDS, jobsFor, HEAVY, SPEED, budget, traceable, FIX, notTraced, fastLimit, speedFactor, changedSince, covers, guardOf, guardsOf, legTimes, pack, skipped, select, tierOf, tiers, trackedSets, uncovered, weights } from '../tier.mjs';

const tracked = { files: new Set(['kit.manifest', 'kit/env.mjs', 'styles/stick-man/kit/compat.json', 'test/unit/a.test.mjs']), dirs: new Set(['.', 'kit', 'styles', 'styles/stick-man', 'styles/stick-man/kit', 'test', 'test/unit']) };
const R = '/repo';

test('a file is heavy only by its own `// tier: heavy` line, near the top', () => {
  assert.equal(tierOf('// tier: heavy\nimport test from "node:test";'), 'heavy');
  assert.equal(tierOf('// what it checks\n// tier: heavy\n'), 'heavy');
  assert.equal(tierOf('import x;\n\n\n\n\n\n// tier: heavy'), 'fast', 'a marker deep in the file does not count');
  assert.equal(tierOf('// tier: heavyish'), 'fast');
});

test('the tiers split test/unit exactly, and test/heavy.json has one entry for each heavy file and no other', () => {
  const { fast, heavy } = tiers(ROOT);
  assert.ok(fast.length > 0 && heavy.length > 0);
  assert.equal(fast.filter(f => heavy.includes(f)).length, 0);
  const all = execFileSync('git', ['ls-files', '--others', '--cached', '--exclude-standard', 'test/unit/*.test.mjs'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean).sort();
  assert.deepEqual([...fast, ...heavy].sort(), all);
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(ROOT, GUARDS), 'utf8'))).sort(), heavy, `run \`node test/tier.mjs guards\` for a new heavy file`);
});

test('a read guards itself, a listing its folder; node_modules, .pixi and untracked paths guard nothing', () => {
  assert.equal(guardOf(`r ${R}/styles/stick-man/kit/compat.json`, R, tracked), 'styles/stick-man/kit/compat.json', 'a file, not its folder: a change beside it runs nothing');
  assert.equal(guardOf(`r ${R}/test/unit/a.test.mjs`, R, tracked), 'test/unit/a.test.mjs');
  assert.equal(guardOf(`r ${R}/kit.manifest`, R, tracked), 'kit.manifest');
  assert.equal(guardOf(`l ${R}/styles/stick-man/kit`, R, tracked), 'styles/stick-man/kit', 'a listed folder: a file added to it runs the test');
  assert.equal(guardOf(`r ${R}/styles/stick-man/kit/new.json`, R, tracked), 'styles/stick-man/kit/new.json', 'a probe for a missing file guards that path: adding it runs the test');
  assert.equal(guardOf(`r ${R}/node_modules/three/build/three.module.js`, R, tracked), null, 'package-lock.json runs every heavy file');
  assert.equal(guardOf(`r ${R}/films/x/out.json`, R, tracked), 'films/x/out.json', 'a missing path in no tracked folder guards itself: a PR that adds it runs the test');
  assert.equal(guardOf(`r ${R}/films/x/out.json`, R, { ...tracked, ignored: p => p === 'films' }), null, 'under an ignored root folder it guards nothing');
  assert.equal(guardOf('r /tmp/x.json', R, tracked), null);
  assert.equal(guardOf(`r ${R}${tmpdir()}/retake-1/reel.js`, R, tracked), null, 'the repo joined to a temp path is a new name each run, not a repo path');
  assert.equal(guardOf(`r ${R}/styles`, R, tracked), null, 'a stat of a tracked folder is not a read of it');
  assert.equal(guardOf('o python x.py', R, tracked), 'always');
  assert.equal(guardOf(`r ${R}/new-root.json`, R, tracked), 'new-root.json', 'a probe for a missing root file guards that file');
  assert.equal(guardOf(`r ${R}/films`, R, { ...tracked, ignored: p => p === 'films' }), null, 'an ignored root path (films/) guards nothing: no PR changes it (ci-queue 28/11, stick-bible)');
  assert.deepEqual(guardsOf([`r ${R}/kit/env.mjs`, `l ${R}/kit`, `r ${R}/styles/stick-man/kit/compat.json`], R, tracked), ['kit', 'styles/stick-man/kit/compat.json'], 'a listed folder covers the files read in it');
  assert.equal(guardsOf([`r ${R}/kit/env.mjs`, 'o ffmpeg -i x'], R, tracked), 'always');
  assert.ok(covers('kit', 'kit/cast/hair.js') && !covers('kit', 'kitchen/x') && covers('.', 'anything'));
});

test('a heavy file runs when the change touches its guards, the tier machinery or no base is known; docs alone run none', () => {
  const heavy = ['test/unit/fits.test.mjs', 'test/unit/sound.test.mjs', 'test/unit/new.test.mjs', 'test/unit/py.test.mjs'];
  const guards = { 'test/unit/fits.test.mjs': { guards: ['styles/stick-man/kit', 'test/unit/fits.test.mjs'] }, 'test/unit/sound.test.mjs': { guards: ['core/sfx'] }, 'test/unit/py.test.mjs': { guards: 'always' } };
  const run = changed => select({ heavy, guards, changed }).map(p => p.file);
  assert.deepEqual(run(['styles/stick-man/kit/compat.json']), ['test/unit/fits.test.mjs', 'test/unit/new.test.mjs', 'test/unit/py.test.mjs']);
  assert.deepEqual(run(['styles/stick-man/kit/clips/new.glb']), ['test/unit/fits.test.mjs', 'test/unit/new.test.mjs', 'test/unit/py.test.mjs'], 'a clip added to a guarded folder');
  assert.deepEqual(run(['docs/x.md']), ['test/unit/new.test.mjs', 'test/unit/py.test.mjs'], 'docs only: just the file with no guards yet and the opaque one');
  assert.deepEqual(run(['test/tier.mjs']), heavy);
  assert.deepEqual(run(['package-lock.json']), heavy);
  assert.deepEqual(run(null), heavy);
  assert.match(select({ heavy, guards, changed: ['styles/stick-man/kit/compat.json'] })[0].why, /compat\.json changed/);
});

test('legs: longest first onto the lightest, every file once, the same on every machine', () => {
  const secs = { a: 280, b: 150, c: 78, d: 76, e: 75, f: 10 }, legs = pack(['f', 'e', 'd', 'c', 'b', 'a', 'g'], secs, 3);
  assert.deepEqual(legs, [['a'], ['b', 'e'], ['c', 'd', 'g', 'f']]);
  assert.deepEqual(pack(['a', 'b'], secs, 4), [['a'], ['b'], [], []]);
});

test('legs with three runners each: the first files go to separate machines, a leg is as long as its busiest runner', () => {
  const secs = { a: 300, b: 100, c: 100, d: 100, e: 90, f: 80, g: 60 };
  assert.deepEqual(pack(['a', 'b', 'c', 'd'], secs, 4, 3), [['a'], ['b'], ['c'], ['d']], 'one long file a machine, not three on one');
  const legs = pack(Object.keys(secs), secs, 2, 3);
  assert.deepEqual(legs, [['a', 'e', 'f', 'g'], ['b', 'c', 'd']]);
  const wall = files => { const r = [0, 0, 0]; for (const f of files) r[r.indexOf(Math.min(...r))] += secs[f]; return Math.max(...r); };
  assert.deepEqual(legs.map(wall), [300, 100], 'the long file sets its leg; the short ones fill its other runners');
});

test('legs pack by CI seconds; a file with only a local time is scaled by the median CI/local ratio', () => {
  const w = weights({ a: { secs: 10, ci: 40 }, b: { secs: 20, ci: 60 }, c: { secs: 30, ci: 150 }, n: { secs: 5 }, x: {} });
  assert.deepEqual(w, { a: 40, b: 60, c: 150, n: 20, x: undefined });
  assert.deepEqual(weights({ n: { secs: 5 } }), { n: 5 }, 'no CI times yet: the local ones');
  const log = 'heavy (1/4)\tHeavy\t2026-12-05T18:04:20Z ✓ 82.1 s test/unit/stick-fits.test.mjs\n2026-12-05T18:05:20Z ✗ 12.5 s test/unit/a.test.mjs\n✓ 90.4 s test/unit/stick-fits.test.mjs\n✗ test/unit/b.test.mjs read outside its guards\n';
  assert.deepEqual(legTimes(log), { 'test/unit/stick-fits.test.mjs': 90.4, 'test/unit/a.test.mjs': 12.5 }, 'each file at its slowest, a failed one too');
});

test('the fast budget fails a file over its seconds or a tier over its wall time, and names them', () => {
  const rs = [{ file: 'test/unit/slow.test.mjs', secs: FAST.fileSecs + 0.1 }, { file: 'test/unit/ok.test.mjs', secs: 1 }];
  const out = budget(rs, FAST, 30, 'fast');
  assert.equal(out.length, 1);
  assert.match(out[0], /test\/unit\/slow\.test\.mjs took 15\.1 s.*tier: heavy/);
  assert.deepEqual(budget([rs[1]], FAST, FAST.wallSecs - 1, 'fast'), []);
  assert.match(budget([rs[1]], FAST, FAST.wallSecs + 1, 'fast')[0], /121 s of wall time/);
});

test('the speed factor is clamped: a fast machine keeps the base budget, a broken one gets at most 1.6x', () => {
  assert.equal(speedFactor(SPEED.refMs / 3), 1);
  assert.equal(speedFactor(SPEED.refMs * 5), 1.6);
  assert.deepEqual(fastLimit(SPEED.refMs / 3), FAST);
  assert.deepEqual(fastLimit(SPEED.refMs * 5), { fileSecs: 24, wallSecs: 192 });
});

test('a run 1.5x slower passes on a 1.5x slower machine and fails on a normal one', () => {
  const rs = [{ file: 'test/unit/a.test.mjs', secs: 12 * 1.5 }], wall = 85 * 1.5;
  assert.deepEqual(budget(rs, fastLimit(SPEED.refMs * 1.5), wall, 'fast'), []);
  const out = budget(rs, fastLimit(SPEED.refMs), wall, 'fast');
  assert.equal(out.length, 2);
  assert.match(out[1], /128 s of wall time, over its 120 s/);
});

test('a single file over its scaled seconds still fails, with the scaled number', () => {
  const out = budget([{ file: 'test/unit/slow.test.mjs', secs: 22.6 }], fastLimit(SPEED.refMs * 1.5), 60, 'fast');
  assert.equal(out.length, 1);
  assert.match(out[0], /took 22\.6 s, over the fast tier's 22\.5 s a file/);
});

test('a traced read outside the committed guards is reported; an opaque read needs "always"', () => {
  assert.deepEqual(uncovered(['kit', 'styles/stick-man/kit'], ['kit']), ['styles/stick-man/kit']);
  assert.deepEqual(uncovered(['styles/stick-man/kit/cast'], ['styles/stick-man']), []);
  assert.deepEqual(uncovered('always', ['kit']), ['always']);
  assert.deepEqual(uncovered('always', 'always'), []);
});

test('the tracer sees named and promise fs reads, a listing, a missing probe, a computed import, a node child and other programs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'trace-')), out = join(dir, 't.txt'), fx = join(dir, 'fx.mjs');
  try {
    writeFileSync(fx, `import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { spawnSync, execFileSync } from 'node:child_process';
import { join } from 'node:path';
const R = ${JSON.stringify(ROOT)};
readFileSync(join(R, 'kit.manifest')); readdirSync(join(R, 'kit')); existsSync(join(R, 'kit/nope.json'));
await readFile(join(R, 'pixi.toml'));
const m = 'env.mjs'; await import(join(R, 'kit', m));
spawnSync(process.execPath, ['-e', 'require("fs").readFileSync(' + JSON.stringify(join(R, 'package.json')) + ')']);
execFileSync('git', ['--version']);
`);
    execFileSync(process.execPath, [fx], { env: { ...process.env, TIER_TRACE: out, NODE_OPTIONS: `--import=${join(ROOT, 'test', 'trace.mjs')}` } });
    const lines = new Set(readFileSync(out, 'utf8').split('\n').map(l => l.split('\t')[0].replace(ROOT, '.')));
    for (const l of ['r ./kit.manifest', 'l ./kit', 'r ./kit/nope.json', 'r ./pixi.toml', 'r ./kit/env.mjs', 'r ./package.json', 'o git --version'])
      assert.ok(lines.has(l), `the trace has "${l}"`);
    rmSync(out);
    execFileSync(process.execPath, [fx], { env: { ...process.env, TIER_TRACE: '', NODE_OPTIONS: `--import=${join(ROOT, 'test', 'trace.mjs')}` } });
    assert.throws(() => readFileSync(out), /ENOENT/, 'without TIER_TRACE the tracer writes nothing');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a heavy leg over its wall time fails, naming the fix', () => {
  assert.deepEqual(budget([{ file: 'x', secs: 100 }], { fileSecs: HEAVY.fileSecs, wallSecs: HEAVY.legSecs }, HEAVY.legSecs - 1, 'heavy'), []);
  assert.match(budget([{ file: 'x', secs: 100 }], { fileSecs: HEAVY.fileSecs, wallSecs: HEAVY.legSecs }, HEAVY.legSecs + 1, 'heavy')[0], /heavy leg took 481 s.*HEAVY\.shards/);
});

test('a file moved out of a guarded folder counts at its old path (git diff --no-renames)', () => {
  // a git hook exports GIT_DIR and friends, which would point these calls at the real repository
  const hookEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('GIT_')));
  for (const k of Object.keys(hookEnv)) delete process.env[k];
  const dir = mkdtempSync(join(tmpdir(), 'tier-git-')), git = (...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: dir, encoding: 'utf8' });
  try {
    git('init', '-q', '-b', 'main');
    writeFileSync(join(dir, 'guarded.json'), 'x'.repeat(200)); git('add', '.'); git('commit', '-qm', 'a');
    git('checkout', '-qb', 'pr'); git('mv', 'guarded.json', 'moved.json'); git('commit', '-qm', 'b');
    assert.deepEqual(changedSince('main', dir).sort(), ['guarded.json', 'moved.json']);
    assert.equal(changedSince('nope', dir), null, 'no usable base');
  } finally { rmSync(dir, { recursive: true, force: true }); Object.assign(process.env, hookEnv); }
});

test('a slash-only ignore (/films/) matches a root path whose folder does not exist (CI has no films/)', () => {
  const hookEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('GIT_')));
  for (const k of Object.keys(hookEnv)) delete process.env[k];
  const dir = mkdtempSync(join(tmpdir(), 'tier-ign-'));
  try {
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: dir });
    writeFileSync(join(dir, '.gitignore'), '/films/\n');
    const tracked = trackedSets(dir);
    assert.equal(guardOf(`r ${dir}/films`, dir, tracked), null, 'films missing on disk still guards nothing');
  } finally { rmSync(dir, { recursive: true, force: true }); Object.assign(process.env, hookEnv); }
});

test('the opt-in pre-check traces every picked heavy file with an entry; "always" and new files are left to the heavy legs', () => {
  const guards = { a: { secs: 3, guards: ['kit'] }, b: { secs: 69, guards: ['kit'] }, c: { secs: 20, guards: 'always' } };
  assert.deepEqual(traceable(['a', 'b', 'c', 'new'].map(file => ({ file })), guards), ['a', 'b']);
});

test('a read outside the guards names the one-line fix and the opt-in pre-check', () => {
  assert.match(FIX('test/unit/x.test.mjs'), /node test\/tier\.mjs guards test\/unit\/x\.test\.mjs` and commit test\/heavy\.json.*node test\/tier\.mjs stale --base origin\/main/);
});

test('the opt-in pre-check names the files it could not trace fully: a failed run, or a read through another program', () => {
  const results = [{ file: 'a', code: 0 }, { file: 'b', code: 1 }, { file: 'c', code: 0 }];
  const lines = { a: ['r /repo/kit/x.js'], b: [], c: ['r /repo/kit/x.js', 'o ffmpeg -i x'] };
  assert.equal(notTraced(results, lines), '2 file(s) not traced locally: b (exit 1), c (runs another program); CI still checks them');
  assert.equal(notTraced([results[0]], lines), '');
});

test('off CI the unit tiers run 4 jobs, capped at the machine cores; on CI one core is left free', () => {
  assert.equal(jobsFor({}), Math.min(4, availableParallelism()));
  assert.equal(jobsFor({ CI: '1' }), Math.max(1, availableParallelism() - 1));
  if (availableParallelism() >= 4) assert.equal(jobsFor({}), 4);
});

test('skipped: the skip count of a node --test run, spec or tap; 0 when none ran or none skipped', () => {
  assert.equal(skipped('ℹ tests 3\nℹ pass 2\nℹ skipped 1\nℹ todo 0\n'), 1);
  assert.equal(skipped('# tests 2\n# skipped 2\n'), 2);
  assert.equal(skipped('ℹ skipped 0\n'), 0);
  assert.equal(skipped(''), 0);
});
