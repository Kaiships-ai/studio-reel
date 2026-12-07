import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { cacheDir, syncArgs, stageCommand, stepSeconds } from '../../styles/stick-man/tools/run/studiomake.mjs';

test('cacheDir: one cache folder per film name, and a name that could escape or inject is refused', () => {
  assert.equal(cacheDir('bulls-allout'), 'films/_cache/bulls-allout');
  for (const bad of ['', '..', '.x', 'a b', 'a/b', "a'; rm -rf ~", 'a$(x)']) assert.throws(() => cacheDir(bad), /bad film name/, bad);
});

test('syncArgs: compressed, by checksum, into the film cache, creating the folder in the same ssh', () => {
  const a = syncArgs('/snap', 'bulls');
  assert.ok(a[0].includes('z') && a[0].includes('c') && a.includes('--delete'));
  assert.match(a.find(x => x.startsWith('mkdir -p ')), /films\/_cache\/bulls && rsync$/);
  assert.match(a.at(-1), /^pro:.*films\/_cache\/bulls\/$/);
  assert.equal(a.at(-2), '/snap/');
});

test('stageCommand: films/<id> is a copy of the cache with the film paths pointing at <id>, and the cache is left as it was', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'stage-')), c = path.join(home, 'films', '_cache', 'a.b');
  fs.mkdirSync(path.join(c, 'hand'), { recursive: true }); fs.mkdirSync(path.join(c, 'vo'));
  fs.writeFileSync(path.join(c, 'film.json'), '{"m":"/films/a.b/hand/x.js","k":"/films/aXb/keep"}');
  fs.writeFileSync(path.join(c, 'hand', 'x.js'), "import '/films/a.b/hand/y.js'");
  fs.writeFileSync(path.join(c, 'vo', 'vo.wav'), 'wav');
  for (const id of ['make-1', 'make-2']) assert.equal(spawnSync('sh', ['-c', stageCommand('a.b', id)], { cwd: home }).status, 0);
  const d = path.join(home, 'films', 'make-2');
  assert.equal(fs.readFileSync(path.join(d, 'film.json'), 'utf8'), '{"m":"/films/make-2/hand/x.js","k":"/films/aXb/keep"}');
  assert.equal(fs.readFileSync(path.join(d, 'hand', 'x.js'), 'utf8'), "import '/films/make-2/hand/y.js'");
  assert.equal(fs.readFileSync(path.join(d, 'vo', 'vo.wav'), 'utf8'), 'wav');
  assert.match(fs.readFileSync(path.join(c, 'film.json'), 'utf8'), /films\/a\.b\/hand/);
  assert.ok(fs.existsSync(path.join(home, 'films', 'make-1', 'film.json')));
  fs.rmSync(home, { recursive: true, force: true });
});

test('stepSeconds never goes negative when a Pro mark lands before the one before it', () => {
  const s = stepSeconds(0, { checkout: 5000, browser: 4400, build: 9000 });
  assert.deepEqual(s, { checkout: 5, browser: 0, build: 4 });
});
