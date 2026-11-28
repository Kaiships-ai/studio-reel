// fits.mjs --hair --shard k/n (C2 fault F10: the 550-row hair measure ran 51 min in one serial run with no progress line):
// the n parts of the adult clips are disjoint and cover them all, so n runs merge into the whole table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shard } from '../../styles/stick-man/tools/gates/fits.mjs';
import { ADULT_CLIPS } from './hair-measure.mjs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('control: fits.mjs --hair --shard with a bad value prints why and exits 2, no stack trace', () => {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../../styles/stick-man/tools/gates/fits.mjs', import.meta.url)), '--hair', '--shard', '5/4', '--table', '/nonexistent/fits.json'], { encoding: 'utf8', timeout: 60000 });
  assert.equal(r.status, 2, r.stderr); assert.match(r.stderr, /^--shard takes k\/n/); assert.doesNotMatch(r.stderr, /at main/);
});

test('the parts of every split are disjoint and cover every adult clip', () => {
  for (const n of [1, 2, 3, 4, 7, ADULT_CLIPS.length]) {
    const parts = Array.from({ length: n }, (_, k) => shard(ADULT_CLIPS, `${k + 1}/${n}`)), seen = parts.flat();
    assert.equal(seen.length, ADULT_CLIPS.length, `${n} parts`); assert.deepEqual([...seen].sort(), [...ADULT_CLIPS].sort());
    assert.ok(Math.max(...parts.map(p => p.length)) - Math.min(...parts.map(p => p.length)) <= 1, `${n} parts within one clip of each other`);
  }
});

test('control: a shard outside 1..n is refused, not run as an empty part', () => {
  for (const bad of ['0/4', '5/4', '4', 'a/b', '1/0', '01/3', '1/03', `1/${ADULT_CLIPS.length + 1}`]) assert.throws(() => shard(ADULT_CLIPS, bad), /--shard takes k\/n/, bad);
});

test('control: a second fits --hair while one runs in this checkout exits 2; a dead run\'s pid file is taken over', async () => {
  const { hairLock } = await import('../../styles/stick-man/tools/gates/fits.mjs'), { writeFileSync, rmSync, existsSync, readFileSync } = await import('node:fs');
  const file = hairLock(), had = existsSync(file) ? readFileSync(file, 'utf8') : null, fits = fileURLToPath(new URL('../../styles/stick-man/tools/gates/fits.mjs', import.meta.url));
  try {
    writeFileSync(file, String(process.pid));
    const r = spawnSync(process.execPath, [fits, '--hair', '--shard', '5/4', '--table', '/nonexistent/fits.json'], { encoding: 'utf8', timeout: 60000 });
    assert.equal(r.status, 2); assert.match(r.stderr, new RegExp(`another fits --hair \\(pid ${process.pid}\\)`));
    writeFileSync(file, '999999');
    const d = spawnSync(process.execPath, [fits, '--hair', '--shard', '5/4', '--table', '/nonexistent/fits.json'], { encoding: 'utf8', timeout: 60000 });
    assert.match(d.stderr, /^--shard takes k\/n/, 'the dead pid does not hold it'); assert.equal(existsSync(file), false, 'the run removes its own pid file');
  } finally { if (had) writeFileSync(file, had); else rmSync(file, { force: true }); }
});
