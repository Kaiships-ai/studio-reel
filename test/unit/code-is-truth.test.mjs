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
