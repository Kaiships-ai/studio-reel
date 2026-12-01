// The rule registry (styles/stick-man/rules/, tools/gates/lib/rules.mjs): every rule is sound, the skill shows it as
// generated with the numbers its check uses, and a duplicate, an orphan, a drifted value or a hand copy fails.
// The controls use fixture rules, so adding, turning off or deleting a real rule never breaks this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { ROOT, DOC, load, problems, render, block, text, docFiles, isOn } from '../../styles/stick-man/tools/gates/lib/rules.mjs';
import { judge, LIMITS } from '../../styles/stick-man/tools/gates/cutgate.mjs';
import { run } from '../../kit/env.mjs';

const RULES = load();
const CUT = 'styles/stick-man/tools/gates/cutgate.mjs';
const tmpDoc = s => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-')), f = path.join(d, 'PLANT.md'); fs.writeFileSync(f, s); return f; };
// a fixture rule on cutgate's C1, the shape of a real entry
const fx = (o = {}) => ({ id: 'fx-cuts', file: 'fx-cuts.json', kind: 'differentiator', layer: 'gate', on: true, check: CUT,
  rule: 'At most {cuts} hard cuts in any {window} s', values: { cuts: `${CUT}#LIMITS.C1.max`, window: `${CUT}#WINDOW_S` },
  copies: ['\\d+ hard cuts in any \\d+ ?s'], evidence: 'fixture', review: '2027-03-01', ...o });

test('every rule is sound and the skill block is exactly what the registry renders', async () => {
  assert.ok(RULES.length >= 1);
  assert.deepEqual(await problems(RULES), []);
  assert.equal(block(fs.readFileSync(DOC, 'utf8')), await render(RULES));
  const p = run('node', [path.join(ROOT, 'styles/stick-man/tools/gates/lib/rules.mjs')], { capture: true });
  assert.equal(p.status, 0, p.stdout + p.stderr); assert.match(p.stdout, /^PASS: \d+ rules/m);
});

test('the text carries the numbers the check uses', async () => {
  const c1 = LIMITS.find(l => l.id === 'C1').max;
  assert.equal((await text(fx())).text, `At most ${c1} hard cuts in any 15 s`);
  for (const r of RULES) { const t = await text(r); assert.ok(t.text, `${r.id}: ${t.error}`); for (const v of Object.values(t.got)) assert.ok(t.text.includes(String(v)) || t.text.includes(String(Math.round(v * 100))), `${r.id}: ${v} not in its text`); }
});

test('a duplicate rule fails: a second entry stating the same value of the same check, or the same id', async () => {
  assert.match((await problems([fx(), fx({ id: 'fx-cap', file: 'fx-cap.json' })], { docs: [] })).join('\n'), /rule fx-cap: duplicate of rule fx-cuts/);
  assert.match((await problems([fx(), fx({ file: 'fx-cuts-2.json' })], { docs: [] })).join('\n'), /id used twice/);
});

test('a hand copy of a rule in the skills fails, whatever number it states; a pointer to the rule passes', async () => {
  const planted = tmpDoc('# x\n\nKeep it tight: at most 4 hard cuts in any 15 s.\nAnd at most 6 hard cuts in any 20 s.\n');
  const got = (await problems([fx()], { docs: [planted] })).filter(p => /hand copy/.test(p));
  assert.equal(got.length, 2, got.join('\n'));
  assert.deepEqual(await problems([fx()], { docs: [tmpDoc('Cuts: rule `fx-cuts` (SKILL.md).\n')] }), []);
  assert.ok(docFiles().some(f => f.endsWith('make-reel-stick-man/PROCESS.md')), 'the scan reads the skill files');
});

test('an orphan fails: a check that does not exist, a gate tool no gate runs, a prose rule with no reason', async () => {
  assert.match((await problems([fx({ check: 'styles/stick-man/tools/gates/nope.mjs', values: {}, rule: 'x' })], { docs: [] })).join(), /does not exist \(orphan rule\)/);
  assert.match((await problems([fx({ check: 'styles/stick-man/tools/gates/look_measure.mjs', values: {}, rule: 'x' })], { docs: [] })).join(), /no GATES\.json gate runs/);
  assert.match((await problems([fx({ layer: 'prose', values: {}, rule: 'x' })], { docs: [] })).join(), /why_no_check/);
});

test('drift fails: a value the check no longer exports, a gate the registry calls blocking that GATES.json runs as advisory', async () => {
  assert.match((await problems([fx({ values: { cuts: `${CUT}#LIMITS.C9.max`, window: `${CUT}#WINDOW_S` } })], { docs: [] })).join(), /value cuts: .*C9\.max is not a number.*drift/);
  assert.match((await problems([fx({ check: 'styles/stick-man/tools/gates/textgate.mjs', values: {}, rule: 'x' })], { docs: [] })).join(), /says gate, but GATES\.json runs .*textgate\.mjs as advisory/);
});

test('a rule turned off leaves the skill; turning it off needs a reason and who; cutgate skips the limits of an off rule', async () => {
  assert.match((await problems([fx({ on: false })], { docs: [] })).join(), /off: \{ why, by \}/);
  const off = fx({ on: false, off: { why: 'A/B', by: 'Kai' } });
  assert.deepEqual(await problems([off], { docs: [] }), []);
  const doc = await render([off]);
  assert.doesNotMatch(doc, /hard cuts in any/); assert.match(doc, /Off: `fx-cuts` \(A\/B\)/);
  const m = { worstWindow: 9, longestTake: 2, lowShare: 0.9, faceCutRun: 9, angleRepeat: 9, closeCutRun: 9 };
  const want = LIMITS.filter(l => !l.rule || isOn(l.rule)).map(l => l.id);
  assert.deepEqual(judge(m).filter(l => !l.ok).map(l => l.id), want);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-store-'));
  fs.writeFileSync(path.join(dir, 'too-many-cuts.json'), JSON.stringify({ on: false }));
  assert.equal(isOn('too-many-cuts', dir), false); assert.equal(isOn('no-such-rule', dir), true);
});

test('the registry files are named by their id and the store has no stray file', () => {
  assert.deepEqual(fs.readdirSync(path.join(ROOT, 'styles/stick-man/rules')).filter(f => !f.endsWith('.json')), []);
  for (const r of RULES) assert.equal(r.file, `${r.id}.json`);
});
