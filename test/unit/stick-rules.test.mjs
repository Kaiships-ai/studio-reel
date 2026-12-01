// The rule registry (styles/stick-man/rules/, tools/gates/lib/rules.mjs): every rule is sound, the skill shows it as
// generated with the numbers its check uses, and a duplicate, an orphan, a drifted value or a hand copy fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { ROOT, DOC, load, problems, render, block, text, docFiles } from '../../styles/stick-man/tools/gates/lib/rules.mjs';
import { judge } from '../../styles/stick-man/tools/gates/cutgate.mjs';
import { run } from '../../kit/env.mjs';

const RULES = load();
const tmpDoc = s => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-')), f = path.join(d, 'PLANT.md'); fs.writeFileSync(f, s); return f; };
const one = id => structuredClone(RULES.find(r => r.id === id));

test('every rule is sound and the skill block is exactly what the registry renders', async () => {
  assert.ok(RULES.length >= 5);
  assert.deepEqual(await problems(RULES), []);
  assert.equal(block(fs.readFileSync(DOC, 'utf8')), await render(RULES));
  const p = run('node', [path.join(ROOT, 'styles/stick-man/tools/gates/lib/rules.mjs')], { capture: true });
  assert.equal(p.status, 0, p.stdout + p.stderr); assert.match(p.stdout, /^PASS: \d+ rules/m);
});

test('the text carries the numbers the check uses', async () => {
  assert.match((await text(one('too-many-cuts'))).text, /^At most 4 hard cuts in any 15 s of the film, and one take of 6\.5 s or more$/);
  assert.match((await text(one('text-safe-box'))).text, /x 6-87 %, y 14-65 %/);
});

test('a duplicate rule fails: a second entry stating the same value of the same check', async () => {
  const dup = { ...one('too-many-cuts'), id: 'cuts-cap', file: 'cuts-cap.json' };
  assert.match((await problems([...RULES, dup], { docs: [] })).join('\n'), /rule cuts-cap: duplicate of rule too-many-cuts/);
  const twice = { ...one('low-camera'), file: 'low-camera-2.json' };
  assert.match((await problems([...RULES, twice], { docs: [] })).join('\n'), /id used twice/);
});

test('a hand copy of a rule in the skills fails, whatever number it states; a pointer to the rule passes', async () => {
  const planted = tmpDoc('# x\n\nKeep it tight: at most 4 hard cuts in any 15 s.\nAnd at most 6 hard cuts in any 20 s.\n');
  const got = (await problems(RULES, { docs: [planted] })).filter(p => /hand copy/.test(p));
  assert.equal(got.length, 2, got.join('\n'));
  assert.deepEqual(await problems(RULES, { docs: [tmpDoc('Cuts: rule `too-many-cuts` (SKILL.md).\n')] }), []);
  assert.ok(docFiles().some(f => f.endsWith('make-reel-stick-man/PROCESS.md')), 'the scan reads the skill files');
});

test('an orphan fails: a check that does not exist, a gate tool no gate runs, a prose rule with no reason', async () => {
  const gone = { ...one('min-shot-length'), check: 'styles/stick-man/tools/gates/nope.mjs' };
  assert.match((await problems([gone], { docs: [] })).join(), /does not exist \(orphan rule\)/);
  const unrun = { ...one('low-camera'), check: 'styles/stick-man/tools/gates/look_measure.mjs', values: {}, rule: 'x' };
  assert.match((await problems([unrun], { docs: [] })).join(), /no GATES\.json gate runs/);
  const prose = { ...one('low-camera'), layer: 'prose', values: {}, rule: 'x' };
  assert.match((await problems([prose], { docs: [] })).join(), /why_no_check/);
});

test('drift fails: a value the check no longer exports, a gate the registry calls blocking that GATES.json runs as advisory', async () => {
  const moved = one('too-many-cuts'); moved.values.cuts = 'styles/stick-man/tools/gates/cutgate.mjs#LIMITS.C9.max';
  assert.match((await problems([moved], { docs: [] })).join(), /value cuts: .*C9\.max is not a number.*drift/);
  const adv = { ...one('low-camera'), check: 'styles/stick-man/tools/gates/textgate.mjs', values: {}, rule: 'x' };
  assert.match((await problems([adv], { docs: [] })).join(), /says gate, but GATES\.json runs .*textgate\.mjs as advisory/);
});

test('a rule turned off leaves the skill and its cutgate check; turning it off needs a reason and who', async () => {
  const off = RULES.map(r => r.id === 'too-many-cuts' ? { ...r, on: false } : r);
  assert.match((await problems(off, { docs: [] })).join(), /off: \{ why, by \}/);
  off.find(r => r.id === 'too-many-cuts').off = { why: 'A/B', by: 'Kai' };
  assert.deepEqual(await problems(off, { docs: [] }), []);
  const doc = await render(off);
  assert.doesNotMatch(doc, /hard cuts in any/); assert.match(doc, /Off: `too-many-cuts` \(A\/B\)/);
  const m = { worstWindow: 9, longestTake: 2, lowShare: 0.9, faceCutRun: 0, angleRepeat: 1, closeCutRun: 0 };
  assert.deepEqual(judge(m).filter(l => !l.ok).map(l => l.id), ['C1', 'C2', 'C3']);   // the registry has both on
});

test('the registry files are named by their id and the store has no stray file', () => {
  const dir = path.join(ROOT, 'styles/stick-man/rules');
  assert.deepEqual(fs.readdirSync(dir).filter(f => !f.endsWith('.json')), []);
  for (const r of RULES) assert.equal(r.file, `${r.id}.json`);
});
