import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { readFormat, buildFilm, validate } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { resolveLook, readRecipe, recipeIds, table, readmeBlock, LOOKS } from '../../styles/stick-man/tools/run/recipe.mjs';
import { voiceRun } from './oneline-voice-run.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const STATUS = readRecipe('ricksclips').recipe.status;
const RECIPE = ['light', 'frame', 'camera', 'set', 'world', 'hero', 'beat', 'surface', 'mood', 'fill', 'acting', 'crowd', 'dress', 'stage', 'cover', 'emanata'];
const BULLS = path.join(ROOT, 'test/fixtures/voice-director/bulls-r2.json');

const heroPlan = () => ({ title: 't', mood: 'eerie', lead: 'BRAM', lines: Array.from({ length: 12 }, (_, i) => ({
  id: `L${String(i + 1).padStart(2, '0')}`, beat: 'hook', text: 'one two three four five six seven eight nine ten eleven twelve', style: 'fast', time: 'day',
  world: i < 3 ? 'city' : i < 6 ? 'home' : i < 9 ? 'hall' : 'nature', hero: 'street/bench', insert: true, others: 0, expr: 'calm', action: 'Gest_Talk_Loop', see: 'x', must_show: [{ kind: 'figure' }] })) });
const words = p => p.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 3.5 + i * 0.3, t1: k * 3.5 + i * 0.3 + 0.25, est: false })));

test('ricksclips with no look flag runs its recipe: the Ricks Clips look and the 16 layers, logged with nothing overridden', () => {
  const R = resolveLook({}, 'ricksclips');
  assert.deepEqual(R.layers, RECIPE);
  assert.deepEqual(R.recipe, { id: 'ricksclips', look: 'Ricks Clips v1', version: 1, status: STATUS, overridden: {} });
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
  assert.deepEqual(resolveLook({ recipe: 'none' }, 'ricksclips'), { layers: [], look: 'ricksclips', world: null, recipe: { id: 'ricksclips', look: 'Ricks Clips v1', version: 1, status: STATUS, overridden: { recipe: 'none' } } });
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
  const files = fs.readdirSync(path.join(ROOT, 'styles/stick-man/looks')).filter(f => f.endsWith('.js'));
  assert.ok(files.length);
  for (const f of files) assert.deepEqual(Object.keys(await import(`../../styles/stick-man/looks/${f}`)).sort(), ['FRAMING', 'LOOK', 'LOOKS', 'MOVE', 'SIDE', 'flight'], `${f}: a look holds tokens only, no set`);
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
  assert.deepEqual(off.log.recipe, { id: 'ricksclips', look: 'Ricks Clips v1', version: 1, status: STATUS, overridden: {} });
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

test('a bare plan under the recipe stops with the same clear message as a script, no TypeError', () => {
  const P = heroPlan(); for (const l of P.lines) { delete l.world; delete l.hero; }
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-plan-')), 'plan.json'); fs.writeFileSync(f, JSON.stringify(P));
  const r = voiceRun({ args: ['--plan', f] });
  assert.equal(r.exit, 2); assert.doesNotMatch(r.stderr, /TypeError/);
  assert.match(r.log.failed.error, /Ricks Clips v1 recipe's .*world and hero layers[\s\S]*the plan has \d+ fault[\s\S]*--recipe none/);
  assert.deepEqual(voiceRun({ args: ['--plan', f, '--recipe', 'none'] }).stages.slice(0, 3), ['film', 'script', 'voice']);
});

test('the stop message names the flag that brought the world and hero layers, not always --layers', () => {
  const recipeWithFlag = voiceRun({ args: ['--script', BULLS, '--auto', '--dof', 'rick'] });
  assert.match(recipeWithFlag.log.failed.error, /^the Ricks Clips v1 recipe's/); assert.doesNotMatch(recipeWithFlag.log.failed.error, /--layers/);
  const layers = voiceRun({ args: ['--script', BULLS, '--auto', '--layers', 'light,frame,camera,set,world,hero'] });
  assert.match(layers.log.failed.error, /^the --layers world and hero layers[\s\S]*drop --layers/); assert.doesNotMatch(layers.log.failed.error, /--recipe none/);
  const tpl = voiceRun({ args: ['--script', BULLS, '--auto', '--template', 'h2'] });
  assert.match(tpl.log.failed.error, /^the --template h2 world and hero layers[\s\S]*drop --template h2/);
});

test('a malformed recipe is one line naming the file and the problem: bad JSON, unknown key, duplicate layer', () => {
  const real = path.join(ROOT, 'styles/stick-man/recipes/ricksclips.json'), good = fs.readFileSync(real, 'utf8');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recipe-bad-')), f = path.join(dir, 'ricksclips.json');
  const probe = text => { fs.writeFileSync(f, text); return readRecipe('ricksclips', dir).error; };
  const bad = probe('{ bad'), key = probe(JSON.stringify({ ...JSON.parse(good), bogus: 1 })), dup = probe(JSON.stringify({ ...JSON.parse(good), layers: ['light', 'light'] }));
  assert.match(bad, /ricksclips\.json: not valid JSON/); assert.match(key, /ricksclips\.json: unknown key "bogus"/); assert.match(dup, /ricksclips\.json: .*layers lists light twice/);
  for (const e of [bad, key, dup]) assert.ok(!e.includes('\n'), e);
  assert.equal(fs.readFileSync(real, 'utf8'), good, 'the real recipe is never written');
  fs.rmSync(dir, { recursive: true, force: true });
});
