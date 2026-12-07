import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { cachedSfx } from '../../styles/stick-man/tools/run/sfxcache.mjs';

test('two tabs asking for the same new sound at once both get the finished wav, made once', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'sfx-')); let made = 0;
  const make = async tmp => { made++; await new Promise(r => setTimeout(r, 30)); writeFileSync(tmp, 'RIFF'); };
  const [a, b] = await Promise.all([cachedSfx(dir, 'ting', make), cachedSfx(dir, 'ting', make)]);
  assert.equal(a, b); assert.equal(readFileSync(a, 'utf8'), 'RIFF'); assert.equal(made, 1);
  assert.deepEqual(readdirSync(dir), ['ting.wav']);
  assert.equal(await cachedSfx(dir, 'ting', make), a); assert.equal(made, 1, 'a kept sound is not made again');
  rmSync(dir, { recursive: true, force: true });
});

test('a failed make leaves no file and the next ask tries again', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'sfx-'));
  await assert.rejects(cachedSfx(dir, 'thud', async tmp => { writeFileSync(tmp, 'x'); throw new Error('no python'); }), /no python/);
  assert.deepEqual(readdirSync(dir), []);
  const f = await cachedSfx(dir, 'thud', async tmp => writeFileSync(tmp, 'ok')); assert.equal(readFileSync(f, 'utf8'), 'ok');
  rmSync(dir, { recursive: true, force: true });
});
