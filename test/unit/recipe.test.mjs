// The recipe is the default: `oneline.mjs "<line>" --format ricksclips` with no look flag runs recipes/ricksclips.json
// (the Ricks Clips look and its 10 layers), a look flag overrides it and is logged, --recipe none is the bare street.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFormat, buildFilm, validate } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { resolveLook, readRecipe, recipeIds, table, readmeBlock, LOOKS } from '../../styles/stick-man/tools/run/recipe.mjs';
import { voiceRun } from './oneline-voice-run.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RECIPE = ['light', 'frame', 'camera', 'set', 'world', 'hero', 'beat', 'surface', 'mood', 'fill'];   // P1 round 5, commit 617ebc49
const BULLS = path.join(ROOT, 'test/fixtures/voice-director/bulls-r2.json');

const heroPlan = () => ({ title: 't', mood: 'eerie', lead: 'BRAM', lines: Array.from({ length: 12 }, (_, i) => ({
  id: `L${String(i + 1).padStart(2, '0')}`, beat: 'hook', text: 'one two three four five six seven eight nine ten eleven twelve', style: 'fast', time: 'day',
  world: i < 3 ? 'city' : i < 6 ? 'home' : i < 9 ? 'hall' : 'nature', hero: 'street/bench', insert: true, others: 0, expr: 'calm', action: 'Gest_Talk_Loop', see: 'x', must_show: [{ kind: 'figure' }] })) });
const words = p => p.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 3.5 + i * 0.3, t1: k * 3.5 + i * 0.3 + 0.25, est: false })));

test('ricksclips with no look flag runs its recipe: the Ricks Clips look and the 10 layers, logged with nothing overridden', () => {
  const R = resolveLook({}, 'ricksclips');
  assert.deepEqual(R.layers, RECIPE);
  assert.deepEqual(R.recipe, { id: 'ricksclips', look: 'Ricks Clips v1', version: 1, status: 'candidate', overridden: {} });
  assert.equal(R.world, null);
});

test('the no-flag build is the recipe build, on world sets, never the plain street', () => {
  const P = heroPlan();
  assert.deepEqual(validate(structuredClone(P), readFormat('ricksclips').format, { worlds: true, hero: true }), []);
  const none = buildFilm(structuredClone(P), words(P), 'b', 30, resolveLook({}, 'ricksclips').layers), recipe = buildFilm(structuredClone(P), words(P), 'b', 30, readRecipe('ricksclips').recipe.layers);
  assert.deepEqual(none.files, recipe.files);
  assert.ok(!none.files['reel.js'].includes('sets/street.js'), 'reel.js imports the plain street');
  assert.match(none.files['reel.js'], /import \{ LOOKS_MOOD as LOOKS \} from '\/styles\/stick-man\/kit\/templates\/worlds\.js'/);
});

test('a look flag overrides the recipe and is logged; --recipe none is the bare street; a format with no recipe stays bare', () => {
  assert.deepEqual(resolveLook({ recipe: 'none' }, 'ricksclips'), { layers: [], look: 'ricksclips', world: null, recipe: { id: 'ricksclips', look: 'Ricks Clips v1', version: 1, status: 'candidate', overridden: { recipe: 'none' } } });
  const L = resolveLook({ layers: 'light,frame', dof: 'rick' }, 'ricksclips');
  assert.deepEqual([L.layers, L.recipe.overridden], [['light', 'frame'], { layers: 'light,frame', dof: 'rick' }]);
  assert.deepEqual(resolveLook({ template: 'h2' }, 'ricksclips').layers, ['light', 'frame', 'camera', 'set', 'world']);
  for (const f of ['what-if', 'listicle', 'explanation', 'myth-vs-fact', 'pov']) assert.deepEqual(resolveLook({}, f), { layers: [], look: 'ricksclips', world: null, recipe: null }, f);
  assert.match(resolveLook({ recipe: 'nope' }, 'ricksclips').error, /no recipe "nope"/);
  assert.match(resolveLook({ layers: 'light,zz' }, 'ricksclips').error, /--layers/);
});

test('every recipe resolves: its format file, its look, known layers and status; only ricksclips has one', async () => {
  assert.deepEqual(recipeIds(), ['ricksclips']);
  for (const id of recipeIds()) { const r = readRecipe(id); assert.ok(r.recipe, r.error); assert.ok(LOOKS[r.recipe.look]); assert.equal(r.recipe.format, id); }
  const look = await import('../../styles/stick-man/looks/ricksclips.js');
  assert.deepEqual(Object.keys(look).sort(), ['FRAMING', 'LOOK', 'LOOKS', 'SIDE', 'flight'], 'a look holds tokens only, no set');
});

test('the format -> recipe table in formats/README.md is the generated one', () => {
  assert.equal(readmeBlock(), table(), 'run: node styles/stick-man/tools/run/recipe.mjs readme');
  assert.match(table(), /\| `ricksclips` \| `recipes\/ricksclips\.json` v1 \| Ricks Clips v1/);
  assert.equal((table().match(/chưa có công thức/g) || []).length, 5);
});

test('the documented hand-off names the recipe', () => {
  const doc = fs.readFileSync(path.join(ROOT, '.claude/skills/script-director/SKILL.md'), 'utf8');
  const hand = doc.slice(doc.indexOf('## HAND-OFF TO THE ONE-LINE TOOL'));
  assert.match(hand.split('\n## ')[0], /recipes\/<style>\.json|recipes\/ricksclips\.json/);
  assert.match(hand.split('\n## ')[0], /--recipe none/);
});

test('oneline.mjs end to end: no flag logs the recipe and its layers, --recipe none and --layers log the override', () => {
  const off = voiceRun(), none = voiceRun({ args: ['--recipe', 'none'] }), some = voiceRun({ args: ['--layers', 'light,frame'] });
  assert.deepEqual(off.log.template, { name: 'ricksclips', layers: RECIPE }, off.stderr);
  assert.deepEqual(off.log.recipe, { id: 'ricksclips', look: 'Ricks Clips v1', version: 1, status: 'candidate', overridden: {} });
  assert.equal(none.log.template, null); assert.deepEqual(none.log.recipe.overridden, { recipe: 'none' });
  assert.deepEqual(some.log.template.layers, ['light', 'frame']); assert.deepEqual(some.log.recipe.overridden, { layers: 'light,frame' });
  assert.deepEqual(off.vo, none.vo, 'the recipe changes the picture, never the voice');
});

test('a script with no world per line stops under the recipe (never a silent bare build) and builds with --recipe none', () => {
  const r = voiceRun({ args: ['--script', BULLS, '--auto'] });
  assert.equal(r.exit, 2); assert.deepEqual(r.stages, ['film', 'script']);
  assert.match(r.log.failed.error, /Ricks Clips v1 recipe's .*world and hero layers[\s\S]*--recipe none/);
  const bare = voiceRun({ args: ['--script', BULLS, '--auto', '--recipe', 'none'] });
  assert.deepEqual(bare.stages.slice(0, 3), ['film', 'script', 'voice'], bare.stderr);
});
