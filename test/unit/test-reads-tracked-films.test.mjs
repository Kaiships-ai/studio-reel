import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = new URL('../..', import.meta.url).pathname;
const tracked = new Set(execFileSync('git', ['ls-files', 'films'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean).map(p => p.split('/')[1]));

// A film that exists only on this machine (untracked) passes locally and fails in CI; temp films a test makes for itself do not exist here and are ignored.
test('no unit test reads a film folder that git does not track (CI has only tracked files)', () => {
  const bad = [];
  for (const f of readdirSync(ROOT + 'test/unit').filter(n => /\.(m?js)$/.test(n))) {
    const src = readFileSync(ROOT + 'test/unit/' + f, 'utf8');
    if (!/\b(readFileSync|readdirSync|existsSync|statSync|readFile|film:)\b/.test(src)) continue;
    for (const m of src.matchAll(/films\/([A-Za-z0-9][A-Za-z0-9_-]*)\//g)) if (!tracked.has(m[1]) && existsSync(ROOT + 'films/' + m[1])) bad.push(`${f}: films/${m[1]}`);
  }
  assert.deepEqual([...new Set(bad)], [], 'these tests read an untracked film folder, so CI fails with ENOENT. Use a committed fixture: test/fixtures/film-bulls/ (film.json + hand/) or test/fixtures/film-two-acts.json');
});
