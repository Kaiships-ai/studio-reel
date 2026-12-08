import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, utimesSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureDeps } from '../../studio/film/deps.mjs';

const made = [];
const studioDir = files => {
  const d = mkdtempSync(join(tmpdir(), 'studio-deps-')); made.push(d);
  for (const f of files) { mkdirSync(join(d, f, '..'), { recursive: true }); writeFileSync(join(d, f), '{}'); }
  return d;
};
const lockOf = studio => join(tmpdir(), `kaiships-studio-deps-${createHash('sha1').update(studio).digest('hex').slice(0, 10)}.lock`);
after(() => { for (const d of made) { rmSync(d, { recursive: true, force: true }); rmSync(lockOf(d), { recursive: true, force: true }); } });

test('deps with the server packages but no hono (an npm ci still running) are installed, not taken as ready', () => {
  const d = studioDir(['node_modules/@hyperframes/studio-server/package.json']);
  let calls = 0;
  ensureDeps({ studio: d, install: s => { calls++; mkdirSync(join(s, 'node_modules/hono'), { recursive: true }); writeFileSync(join(s, 'node_modules/hono/package.json'), '{}'); return 0; } });
  assert.equal(calls, 1);
  assert.equal(existsSync(lockOf(d)), false, 'the lock is released');
});

test('complete deps are left alone', () => {
  const d = studioDir(['node_modules/hono/package.json', 'node_modules/@hyperframes/studio-server/package.json']);
  ensureDeps({ studio: d, install: () => assert.fail('installed again') });
});

test('a lock left behind by a dead run is reclaimed once it is old', () => {
  const d = studioDir([]);
  const lock = lockOf(d); mkdirSync(lock);
  const old = new Date(Date.now() - 11 * 60 * 1000); utimesSync(lock, old, old);
  let calls = 0;
  ensureDeps({ studio: d, install: s => { calls++; mkdirSync(join(s, 'node_modules/hono'), { recursive: true }); writeFileSync(join(s, 'node_modules/hono/package.json'), '{}'); mkdirSync(join(s, 'node_modules/@hyperframes/studio-server'), { recursive: true }); writeFileSync(join(s, 'node_modules/@hyperframes/studio-server/package.json'), '{}'); return 0; } });
  assert.equal(calls, 1);
});
