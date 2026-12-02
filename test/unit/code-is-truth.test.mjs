// Code is the source of truth for what the app does (Kai 02/12): every rule file points at code symbols (path#symbol)
// that exist, and a doc, skill or rule line that names a limit's code symbol next to a number states the code's value.
// Controls: a rule pointing at a missing symbol fails; a doc stating a number that differs from the code fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { load, pointerProblems, numberDrift, problems, text } from '../../styles/stick-man/tools/gates/lib/rules.mjs';
import { MIN_SHOT_F } from '../../styles/stick-man/tools/gates/prepro.mjs';

const RULES = load();
const doc = s => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'truth-')), f = path.join(d, 'DOC.md'); fs.writeFileSync(f, s); return f; };
const rule = RULES.find(r => r.id === 'min-shot-length');

test('every rule file points at code symbols that exist: its check is path#symbol, each value resolves in the code', async () => {
  assert.deepEqual(pointerProblems(RULES.map(r => r.check).filter(Boolean)), []);
  for (const r of RULES) { const t = await text(r); assert.ok(!t.error, `${r.id}: ${t.error}`); }
});

test('control: a rule pointing at a missing symbol fails', async () => {
  const bad = { ...rule, check: 'styles/stick-man/tools/gates/prepro.mjs#NO_SUCH_SYMBOL' };
  assert.match((await problems([bad], { docs: [] })).join('\n'), /has no NO_SUCH_SYMBOL/);
});

test('no doc states a number for a registry limit that differs from the code', async () => {
  assert.deepEqual(await numberDrift(RULES), []);
});

test('control: a doc stating a number that differs from code fails; the code value or a bare pointer passes', async () => {
  assert.match((await numberDrift([rule], [doc(`Shots last at least ${MIN_SHOT_F + 3} f (MIN_SHOT_F).\n`)])).join(), /states \d+ for MIN_SHOT_F, the code holds/);
  assert.deepEqual(await numberDrift([rule], [doc(`Shots last at least ${MIN_SHOT_F} f (MIN_SHOT_F).\n`)]), []);
  assert.deepEqual(await numberDrift([rule], [doc('Shot length: `prepro.mjs#MIN_SHOT_F`.\n')]), []);
});

test('review 1: every registry value is covered by its full key; dotted and short symbols drift too', async () => {
  const tiers = RULES.find(r => Object.values(r.values || {}).some(v => v.endsWith('#TIERS.final.w')));
  const cap = RULES.find(r => Object.values(r.values || {}).some(v => /#CAP$/.test(v)));
  assert.ok(tiers && cap, 'the registry holds TIERS.final.w and CAP');
  assert.match((await numberDrift([tiers], [doc('Final width: TIERS.final.w 999 px.\n')])).join(), /for TIERS\.final\.w/);
  assert.match((await numberDrift([cap], [doc('At most CAP = 987654 of them.\n')])).join(), /for CAP/);
  assert.deepEqual(await numberDrift([tiers], [doc('`TIERS` exits 1 on a fault.\n')]), [], 'the table name alone never counts');
});

test('review 1: a pointer must land on a declaration, never on a comment or an import', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'truth-'));
  fs.writeFileSync(path.join(d, 'g.mjs'), "import { ONLY_IMPORTED } from './x.mjs';\n// ONLY_IN_COMMENT is the check\nexport const REAL = 3;\nexport const judge = n => n < REAL;\n");
  assert.match(pointerProblems(['g.mjs#ONLY_IN_COMMENT'], d).join(), /has no ONLY_IN_COMMENT/);
  assert.match(pointerProblems(['g.mjs#ONLY_IMPORTED'], d).join(), /has no ONLY_IMPORTED/);
  assert.deepEqual(pointerProblems(['g.mjs#REAL'], d), []);
});

// review 2 of #251: each probe the reviewer ran is a control that must fail
test('review 2 (1): a generated-block marker hides nothing outside the file that owns it', async () => {
  const hidden = doc(`<!-- whochecks:begin -->\nShots: MIN_SHOT_F is ${MIN_SHOT_F + 84} frames.\n<!-- whochecks:end -->\n<!-- rules:begin -->\nMIN_SHOT_F ${MIN_SHOT_F + 1}\n<!-- rules:end -->\n`);
  assert.equal((await numberDrift([rule], [hidden])).length, 2);
});

test('review 2 (2): a dotted key, an unused const and a test file must hold what the pointer names', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'truth-'));
  fs.writeFileSync(path.join(d, 'g.mjs'), "export const LIMITS = { C9: { max: 3 } };\nexport const UNUSED = 15;\nexport const USED = 15;\nexport const judge = n => n >= USED && LIMITS.C9.max;\n");
  fs.mkdirSync(path.join(d, 'test/unit'), { recursive: true });
  fs.writeFileSync(path.join(d, 'test/unit/empty.test.mjs'), '// emptied\n');
  fs.writeFileSync(path.join(d, 'test/unit/other.test.mjs'), "import test from 'node:test';\ntest('something else', () => {});\n");
  assert.match(pointerProblems(['g.mjs#LIMITS.C9.zzz'], d).join(), /has no LIMITS\.C9\.zzz/);
  assert.match(pointerProblems(['g.mjs#UNUSED'], d).join(), /has no UNUSED/, 'M1: a limit no code reads');
  assert.match(pointerProblems(['test/unit/empty.test.mjs'], d, 'fx-rule').join(), /has no test/, 'M2: an emptied test file');
  assert.match(pointerProblems(['test/unit/other.test.mjs'], d, 'fx-rule').join(), /naming fx-rule/);
  assert.deepEqual(pointerProblems(['g.mjs#LIMITS.C9.max', 'g.mjs#USED'], d), []);
});

test('review 2 (3): a rule file\'s own reason, rule or measure stating a wrong number fails', async () => {
  const bad = { ...rule, reason: `MIN_SHOT_F is ${MIN_SHOT_F + 5} frames` };
  assert.match((await numberDrift([bad], [])).join(), /rules\/min-shot-length\.json#reason states/);
});

test('review 2 (4): the number nearest the symbol in its sentence is the one judged; other spellings of a key; no x100 for a count', async () => {
  const tiers = RULES.find(r => Object.values(r.values || {}).some(v => v.endsWith('#TIERS.final.w')));
  for (const l of [`MIN_SHOT_F is 99 frames (was ${MIN_SHOT_F}).`, `MIN_SHOT_F ${MIN_SHOT_F * 100}`])
    assert.ok((await numberDrift([rule], [doc(l + '\n')])).length, l);
  for (const l of ['TIERS.final .w 999', 'TIERS["final"].w 999', "TIERS['final'].w = 999"])
    assert.ok((await numberDrift([tiers], [doc(l + '\n')])).length, l);
  assert.deepEqual(await numberDrift([rule], [doc(`| MIN_SHOT_F | ${MIN_SHOT_F} f | see 99 other rows |\n`)]), [], 'another cell is another claim');
});
