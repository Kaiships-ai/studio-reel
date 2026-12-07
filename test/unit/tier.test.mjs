// The two unit tiers: the split by marker, the heavy legs packed by the seconds in the markers, the fast tier's time budget
// and the JSON report the gate job turns into the PR comment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { ROOT } from '../../kit/env.mjs';
import { FAST, UNKNOWN_SECS, jobsFor, HEAVY, SPEED, budget, fastLimit, firstFailing, legTimes, pack, reportOf, secsOf, skipped, slowestOf, speedFactor, tierOf, tiers, withSecs } from '../tier.mjs';

test('a file is heavy only by its own `// tier: heavy` line, near the top, and its seconds come from that line', () => {
  assert.equal(tierOf('// tier: heavy\nimport test from "node:test";'), 'heavy');
  assert.equal(tierOf('// tier: heavy (~390 s)\nimport x;'), 'heavy');
  assert.equal(tierOf('// what it checks\n// tier: heavy\n'), 'heavy');
  assert.equal(tierOf('import x;\n\n\n\n\n\n// tier: heavy'), 'fast', 'a marker deep in the file does not count');
  assert.equal(tierOf('// tier: heavyish'), 'fast');
  assert.equal(secsOf('// tier: heavy (~390 s)\nx'), 390);
  assert.equal(secsOf('// tier: heavy (~12.5 s)\nx'), 12.5);
  assert.equal(secsOf('// tier: heavy\nx'), UNKNOWN_SECS, 'no seconds in the marker: 30 s');
});

test('the tiers split test/unit exactly, and every heavy file has its seconds', () => {
  const { fast, heavy, secs } = tiers(ROOT);
  assert.ok(fast.length > 0 && heavy.length > 0);
  assert.equal(fast.filter(f => heavy.includes(f)).length, 0);
  const all = execFileSync('git', ['ls-files', '--others', '--cached', '--exclude-standard', 'test/unit/*.test.mjs'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean).sort();
  assert.deepEqual([...fast, ...heavy].sort(), all);
  assert.deepEqual(Object.keys(secs).sort(), heavy);
  assert.ok(Object.values(secs).every(s => s > 0));
});

test('withSecs rewrites the marker line and nothing else', () => {
  assert.equal(withSecs('// tier: heavy\n// x\n', 81.6), '// tier: heavy (~82 s)\n// x\n');
  assert.equal(withSecs('// tier: heavy (~390 s)\n// x\n', 12), '// tier: heavy (~12 s)\n// x\n');
  assert.equal(withSecs('// x\n', 5), '// x\n', 'a fast file is left alone');
});

test('a heavy file with no seconds packs as 30 s; one with its seconds packs by them', () => {
  const secs = { a: 300, b: UNKNOWN_SECS, c: UNKNOWN_SECS };
  assert.deepEqual(pack(['a', 'b', 'c'], secs, 2), [['a'], ['b', 'c']]);
});

test('firstFailing names the first failed test of a node --test output, spec or tap', () => {
  assert.equal(firstFailing('✔ fine (1ms)\n✖ the wardrobe keeps its hem (3.2ms)\n✖ second (1ms)\n'), 'the wardrobe keeps its hem');
  assert.equal(firstFailing('ok 1 - fine\nnot ok 2 - the hem is kept\n  ---\nnot ok 3 - other\n'), 'the hem is kept');
  assert.equal(firstFailing('✖ test/unit/x.test.mjs (4ms)\n✖ inner (1ms)\n'), 'inner', 'a file-level failure is not the test name');
  assert.equal(firstFailing('Error: Cannot find module\n'), null);
});

test('the report of a run: failed files with their first failing test, the slowest five, the wall', () => {
  const rs = ['a', 'b', 'c', 'd', 'e', 'f'].map((f, i) => ({ file: `test/unit/${f}.test.mjs`, code: f === 'b' ? 1 : 0, secs: i + 0.04, out: f === 'b' ? '✖ b breaks (1ms)\n' : '' }));
  const r = reportOf('fast', rs, 12.34);
  assert.deepEqual(r.failed, [{ file: 'test/unit/b.test.mjs', test: 'b breaks', code: 1 }]);
  assert.deepEqual(r.slowest.map(x => x.file.slice(10, 11)), ['f', 'e', 'd', 'c', 'b']);
  assert.equal(r.wall, 12.3); assert.equal(r.tier, 'fast'); assert.equal(r.files, 6);
  assert.equal(slowestOf(rs, 2).length, 2);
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

test('a CI log gives each heavy file its seconds at its slowest, a failed one too', () => {
  const log = 'heavy (1/4)\tHeavy\t2026-12-05T18:04:20Z ✓ 82.1 s test/unit/stick-fits.test.mjs\n2026-12-05T18:05:20Z ✗ 12.5 s test/unit/a.test.mjs\n✓ 90.4 s test/unit/stick-fits.test.mjs\n✗ test/unit/b.test.mjs read outside its guards\n';
  assert.deepEqual(legTimes(log), { 'test/unit/stick-fits.test.mjs': 90.4, 'test/unit/a.test.mjs': 12.5 });
});

test('the fast budget names a file over its seconds and a tier over its wall time', () => {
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

test('a run 1.5x slower is inside the budget of a 1.5x slower machine and over that of a normal one', () => {
  const rs = [{ file: 'test/unit/a.test.mjs', secs: 12 * 1.5 }], wall = 85 * 1.5;
  assert.deepEqual(budget(rs, fastLimit(SPEED.refMs * 1.5), wall, 'fast'), []);
  const out = budget(rs, fastLimit(SPEED.refMs), wall, 'fast');
  assert.equal(out.length, 2);
  assert.match(out[1], /128 s of wall time, over its 120 s/);
});

test('a single file over its scaled seconds is still named, with the scaled number', () => {
  const out = budget([{ file: 'test/unit/slow.test.mjs', secs: 22.6 }], fastLimit(SPEED.refMs * 1.5), 60, 'fast');
  assert.equal(out.length, 1);
  assert.match(out[0], /took 22\.6 s, over the fast tier's 22\.5 s a file/);
});

test('a heavy leg over its wall time is named, with the fix', () => {
  assert.deepEqual(budget([{ file: 'x', secs: 100 }], { fileSecs: HEAVY.fileSecs, wallSecs: HEAVY.legSecs }, HEAVY.legSecs - 1, 'heavy'), []);
  assert.match(budget([{ file: 'x', secs: 100 }], { fileSecs: HEAVY.fileSecs, wallSecs: HEAVY.legSecs }, HEAVY.legSecs + 1, 'heavy')[0], /heavy leg took 481 s.*HEAVY\.shards/);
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
