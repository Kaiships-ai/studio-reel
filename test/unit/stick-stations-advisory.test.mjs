// Stations 4-5 are a dry run (PR #253): advisory, never a blocking gate yet. Nothing outside stations/, their tests and
// their docs may load them, so no gate, stagegate, GATES.json or oneline stops a film on their verdict. Wiring them in is
// the change that drops this test and its .claude/CLAUDE.md row, after the open review findings are closed.
// Its own fast file: it reads the repo through git, so a heavy file's traced guards would never see a new caller.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('stations 4-5 are advisory: no gate, stagegate or oneline loads them yet', () => {
  // text files only; films/ and assets/ left out (a film's export tools name accept.mjs in a comment; a film is never a gate)
  const r = spawnSync('git', ['grep', '-I', '-l', '-E', 'stations/(breakdown|accept|spec|pantry|lib|lookup)(\\.mjs)?', '--', '.', ':(exclude)films', ':(exclude)assets'], { cwd: ROOT, encoding: 'utf8' });
  assert.ok(r.status === 0 || r.status === 1, r.stderr);
  const allowed = (f) => f.startsWith('styles/stick-man/stations/') || /^test\/unit\/stick-stations-/.test(f)
    || f === '.claude/CLAUDE.md' || f.startsWith('.claude/skills/verify/features/')
    || f === 'test/fixtures/reviewtier/history.json'; // past PRs' file lists, data that loads nothing
  const callers = r.stdout.split('\n').filter(Boolean).filter((f) => !allowed(f));
  assert.deepEqual(callers, [], `stations 4-5 are advisory (dry run); these files load them: ${callers.join(', ')}`);
});
