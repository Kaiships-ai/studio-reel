// Stations 4-5 are advisory, never a blocking gate yet (PR #253). Nothing outside stations/, their tests and their docs may
// load them, so no gate, stagegate or GATES.json stops a film on their verdict. One caller is allowed (GĐ2, 02/12):
// tools/run/oneline-stations.mjs, which oneline.mjs loads only behind --stations on|dry (off by default; the second test
// pins that). One more runs by default and blocks: tools/run/oneline-places.mjs, the set lines of a script's places (a
// place with no set the pantry has is made and must pass station 5, or the run stops). Prop lines stay advisory, except
// under the heroprop layer (the ricksclips recipe, S4 step 3): tools/run/oneline-heroprop.mjs, and the stations run unless
// --stations off; a line whose thing they cannot give is held (no hero), never shown a stand-in.
// Its own fast file: it reads the repo through git, so a heavy file's traced guards would never see a new caller.
// Two kinds of file (#269 x #270: reviewtier.test.mjs names stations/lookup.mjs as data, a path it classifies):
//   - code a film or a gate runs (everything outside test/): naming a station path at all is a caller, as before;
//   - a file under test/: a caller only when it really loads one (import, import(), require, or a `node .../stations/x.mjs`
//     command); a path in a string list is data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RECIPES = path.join(ROOT, 'styles/stick-man/recipes');
const readRecipes = () => fs.readdirSync(RECIPES).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(RECIPES, f), 'utf8')).layers]);
const MOD = '(breakdown|accept|spec|pantry|lib|lookup|shotcheck|judge)';
const NAMED = new RegExp(`stations/${MOD}(\\.mjs)?`);
const LOADS = new RegExp(`(\\bimport\\s*\\(?[^;()]*?|\\bfrom\\s*|\\brequire\\s*\\(\\s*)['"\`][^'"\`]*stations/${MOD}(\\.mjs)?['"\`]|\\bnode\\s+[^\\s'"\`]*stations/${MOD}\\.mjs`);
const allowed = (f) => f.startsWith('styles/stick-man/stations/') || /^test\/unit\/stick-stations-/.test(f)
  || f === '.claude/CLAUDE.md' || f.startsWith('.claude/skills/verify/features/') || f.startsWith('.reviews/comments/') || f === STATIONS_RUN || f === PLACES_RUN || f === HEROPROP_RUN;
const STATIONS_RUN = 'styles/stick-man/tools/run/oneline-stations.mjs', PLACES_RUN = 'styles/stick-man/tools/run/oneline-places.mjs', HEROPROP_RUN = 'styles/stick-man/tools/run/oneline-heroprop.mjs';
// the files ({ f: path, text }) that load stations 4-5 against the rule
const callers = files => files.filter(({ f, text }) => !allowed(f) && (f.startsWith('test/') ? LOADS.test(text) : NAMED.test(text))).map(x => x.f);

test('stations 4-5 are advisory: no gate or stagegate loads them; oneline only through oneline-stations and oneline-places', () => {
  // text files only; films/ and assets/ left out (a film's export tools name accept.mjs in a comment; a film is never a gate)
  const r = spawnSync('git', ['grep', '-I', '-l', '-E', `stations/${MOD}(\\.mjs)?`, '--', '.', ':(exclude)films', ':(exclude)assets'], { cwd: ROOT, encoding: 'utf8' });
  assert.ok(r.status === 0 || r.status === 1, r.stderr);
  const found = callers(r.stdout.split('\n').filter(Boolean).map(f => ({ f, text: fs.readFileSync(path.join(ROOT, f), 'utf8') })));
  assert.deepEqual(found, [], `stations 4-5 are advisory (dry run); these files load them: ${found.join(', ')}`);
});

test('oneline loads the stations only behind --stations on|dry or the heroprop layer: one dynamic import, after the flag, nothing at the top', () => {
  const src = fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/run/oneline.mjs'), 'utf8');
  assert.doesNotMatch(src, /^import[^;]*oneline-(stations|heroprop)/m, 'no static import');
  assert.match(src, /const STATIONS = A\.stations === 'on' \|\| A\.stations === 'dry' \|\| \(HEROPROP && A\.stations == null && !A\.heroes\);/);
  assert.match(src, /const HEROPROP = TPL\.includes\('heroprop'\);/);
  assert.match(src, /const HP = HEROPROP \? await import\('\.\/oneline-heroprop\.mjs'\) : null;/);
  assert.deepEqual(readRecipes().filter(([, layers]) => layers.includes('heroprop')).map(([id]) => id), ['ricksclips'], 'only the ricksclips recipe has the heroprop layer');
  // the line of each import, or the line before it, opens `if (STATIONS)`
  const uses = [...src.matchAll(/import\('\.\/oneline-stations\.mjs'\)/g)].map(m => src.slice(0, m.index).split('\n').slice(-2));
  assert.ok(uses.length >= 1 && uses.every(([prev, line]) => /^if \(STATIONS\)/.test(line) || /^if \(STATIONS\) \{$/.test(prev)), `each import under if (STATIONS): ${uses.map(u => u.join(' / ')).join(' | ')}`);
});

test('stations 4-5 advisory scan: controls (a gate naming or importing a station, a test loading one, fail; a test naming one as data passes)', () => {
  const gate = 'styles/stick-man/tools/gates/x.mjs', t = 'test/unit/x.test.mjs';
  assert.deepEqual(callers([{ f: gate, text: "import { breakdown } from '../../stations/breakdown.mjs';" }]), [gate], 'a gate importing a station');
  assert.deepEqual(callers([{ f: gate, text: "spawnSync('node', ['styles/stick-man/stations/accept.mjs'])" }]), [gate], 'a gate naming one at all');
  assert.equal(callers([{ f: 'styles/stick-man/tools/gates/GATES.json', text: '{"cmd": "node styles/stick-man/stations/shotcheck.mjs"}' }]).length, 1, 'GATES.json');
  for (const text of ["import { lookup } from '../../styles/stick-man/stations/lookup.mjs';", "const m = await import('../../styles/stick-man/stations/judge.mjs');",
    "const m = require('../../styles/stick-man/stations/pantry.mjs');", "run('node styles/stick-man/stations/accept.mjs x')"])
    assert.deepEqual(callers([{ f: t, text }]), [t], `a test that loads one: ${text}`);
  assert.deepEqual(callers([{ f: t, text: "assert.equal(t(['styles/stick-man/stations/lookup.mjs']), 'guard');" }]), [], 'a test naming a path as data (reviewtier.test.mjs)');
  assert.deepEqual(callers([{ f: 'test/fixtures/reviewtier/history.json', text: '["styles/stick-man/stations/accept.mjs"]' }]), [], 'fixture data');
});
