// The gate contract (styles/stick-man/tools/gates/lib/gate.mjs): every gate that imports defineGate from it is found by a scan (no list
// to keep), and must pass every known-bad case knownBad() generates from its declaration: its own controls; no rows and
// no rows in --frames are UNMEASURED; each measure's value stripped (and a required measure's array removed) is never a
// pass; a stale measure version is UNMEASURED; at the limit passes and one resolution worse fails. Controls: broken
// copies of a gate (judge forced to pass, `>` turned `>=`, a null read as 0, the unmeasured count dropped) must each
// fail a generated case, and defineGate refuses a gate with no known-bad or no known-good control.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { defineGate, runGate, knownBad, isGate, evaluate, passes, DEFINES_GATE } from '../../styles/stick-man/tools/gates/lib/gate.mjs';
import { MEASURES, measureVersion, closure } from '../../styles/stick-man/tools/gates/lib/measures.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..'), GATES = path.join(ROOT, 'styles/stick-man/tools/gates');
const onContract = fs.readdirSync(GATES).filter(f => f.endsWith('.mjs') && DEFINES_GATE.test(fs.readFileSync(path.join(GATES, f), 'utf8'))).sort();

test('the scan finds the gates on the contract (handgrip first)', () => {
  assert.ok(onContract.includes('handgrip.mjs'), onContract.join(', '));
});

for (const f of onContract) {
  const def = (await import(pathToFileURL(path.join(GATES, f)).href)).default;
  test(`${f}: its default export is a defineGate gate`, () => assert.ok(isGate(def)));
  for (const c of knownBad(def)) test(c.name, () => { const v = c.run(); assert.ok(c.ok(v.state), `want ${c.want}, got ${v.state}: ${JSON.stringify(v).slice(0, 400)}`); });
}

// ---- the contract itself ----
const row = (gapCm, o = {}) => ({ f: 0, held: [{ actor: 'a', side: 'R', onScreen: true, gapCm, ...o }] });
function toy(judge, extra = {}) {
  return defineGate({
    id: 'toy', usage: 'usage: toy', limits: { GAP_CM: { value: 1.5, resolution: 0.01, worse: 'higher' } },
    measures: { held: { value: 'gapCm', limit: 'GAP_CM', required: true, min: 0 } }, judge, summary: v => `toy ${v.state}`,
    controls: [{ name: 'on', rows: [row(0.4)], must: 'PASS' }, { name: 'off', rows: [row(5)], must: 'FAIL' }], ...extra });
}
const honest = cmp => (rows, { GAP_CM }) => {
  const faults = []; let checked = 0, unmeasured = 0;
  for (const r of rows) {
    if (!Array.isArray(r.held)) { unmeasured++; continue; }
    for (const h of r.held) { if (!(typeof h.gapCm === 'number' && h.gapCm >= 0 && h.gapCm < Infinity)) { unmeasured++; continue; } checked++; if (cmp(h.gapCm, GAP_CM)) faults.push({ f: r.f, cm: h.gapCm }); }
  }
  return { faults, checked, unmeasured };
};
const failing = def => knownBad(def).filter(c => !c.ok(c.run().state)).map(c => c.name);

test('an honest toy gate passes every generated case', () => assert.deepEqual(failing(toy(honest((v, L) => v > L))), []));

test('broken judges each fail a generated case (the mutants PR0 found survive no longer)', () => {
  const cases = {
    'forced pass': () => ({ faults: [], checked: 1, unmeasured: 0 }),
    '> turned >=': honest((v, L) => v >= L),
    'limit ignored (2.4)': honest(v => v > 2.4),
    'a null gap read as 0': (rows, L) => honest((v, l) => v > l)(rows.map(r => ({ ...r, held: r.held?.map(h => ({ ...h, gapCm: h.gapCm ?? 0 })) })), L),
    'unmeasured dropped': (rows, L) => ({ ...honest((v, l) => v > l)(rows, L), unmeasured: 0 }),
    'garbage read as a gap': (rows, { GAP_CM }) => honest((v, l) => v > l)(rows.map(r => ({ ...r, held: r.held?.map(h => ({ ...h, gapCm: h.gapCm == null ? null : Number(h.gapCm) || 0 })) })), { GAP_CM }),
  };
  for (const [name, judge] of Object.entries(cases)) {
    let gate; try { gate = toy(judge); } catch (e) { assert.fail(`${name}: ${e.message}`); }
    const bad = failing(gate);
    assert.ok(bad.length, `${name}: passed every generated case`);
  }
});

test('the state is derived: no faults with nothing checked is NOTHING, never PASS; a fault wins over unmeasured', () => {
  const g = toy(honest((v, L) => v > L));
  assert.equal(runGate(g, [{ f: 0, held: [] }]).state, 'NOTHING');
  assert.equal(runGate(g, [row(null), { f: 1, held: [{ gapCm: 9 }] }]).state, 'FAIL');
  assert.equal(runGate(g, [row(null)]).state, 'UNMEASURED');
  assert.equal(runGate(g, []).state, 'UNMEASURED');
  assert.throws(() => runGate(toy(() => ({ faults: [], checked: -1, unmeasured: 0 })), [row(0)]), /checked must be a count/);
});

test('defineGate refuses a gate with no known-bad or no known-good control, an unknown measure, a limit with no resolution', () => {
  const j = honest((v, L) => v > L);
  assert.throws(() => toy(j, { controls: [{ name: 'on', rows: [row(0.4)], must: 'PASS' }] }), /no known-bad control/);
  assert.throws(() => toy(j, { controls: [{ name: 'off', rows: [row(5)], must: 'FAIL' }] }), /no known-good control/);
  assert.throws(() => toy(j, { measures: { hed: { value: 'gapCm', limit: 'GAP_CM' } } }), /no such measure/);
  assert.throws(() => toy(j, { limits: { GAP_CM: { value: 1.5, worse: 'higher' } } }), /resolution/);
  assert.throws(() => toy(j, { measures: { held: { value: 'gapCm', limit: 'GAP' } } }), /no such limit/);
});

test('a gate whose PASS controls never measure a declared measure fails the contract', () => {
  const g = toy(honest((v, L) => v > L), { measures: { held: { value: 'gapCm', limit: 'GAP_CM' }, grips: { value: 'gapCm', limit: 'GAP_CM' } } });
  assert.deepEqual(failing(g), ['toy: a PASS control measures grips.gapCm']);
});

test('measure versions: a hash of the measuring code and its imports; a row stamped by other code is UNMEASURED', () => {
  assert.deepEqual(closure(MEASURES.held).map(f => path.relative(path.join(ROOT, 'styles/stick-man'), f)), ['engine/grip.js', 'kit/props/drawn.js']);
  assert.match(measureVersion('held'), /^[0-9a-f]{12}$/);
  const g = toy(honest((v, L) => v > L));
  assert.equal(runGate(g, [{ ...row(0.4), mv: { held: measureVersion('held') } }]).state, 'PASS');
  const v = runGate(g, [{ ...row(0.4), mv: { held: 'aaaaaaaaaaaa' } }]);
  assert.equal(v.state, 'UNMEASURED'); assert.match(v.gaps[0].why, /held made by aaaaaaaaaaaa, current /);
});

test('evaluate and the CLI: --help prints the usage (exit 0), a missing rows file exits 2, stale rows say so', async () => {
  const g = toy(honest((v, L) => v > L));
  assert.deepEqual(await evaluate(g, ['--help']), { usage: 'usage: toy' });
  assert.match((await evaluate(g, ['--rows', '/nonexistent/rows.jsonl'])).error, /no rows at/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-contract-')), p = path.join(dir, 'rows.jsonl');
  fs.writeFileSync(p, JSON.stringify({ f: 0, held: [{ actor: 'a', prop: 'tin', side: 'R', onScreen: true, gapCm: 0.2, anchor: 'edge' }], mv: { held: 'old', grips: 'old' } }) + '\n');
  const r = spawnSync(process.execPath, [path.join(GATES, 'handgrip.mjs'), '--rows', p], { encoding: 'utf8', timeout: 20000 });
  assert.equal(r.status, 2, r.stdout + r.stderr); assert.match(r.stdout, /f0 stale: held made by old, current [0-9a-f]{12}/);
  const h = spawnSync(process.execPath, [path.join(GATES, 'handgrip.mjs'), '--help'], { encoding: 'utf8', timeout: 20000 });
  assert.equal(h.status, 0); assert.match(h.stdout, /usage: handgrip\.mjs/);
  fs.rmSync(dir, { recursive: true, force: true });
  assert.equal(passes('NOTHING'), true); assert.equal(passes('UNMEASURED'), false);
});

// stagegate runs a gate on the contract in process and reads its state, never its printed line
test('stagegate.mjs reads the verdict of a gate on the contract, not its printed text', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-contract-sg-'));
  fs.mkdirSync(path.join(dir, 'review'), { recursive: true }); fs.writeFileSync(path.join(dir, 'storyboard.json'), '{}');
  // a gate whose summary always prints PASS while its verdict fails: stagegate must report FAIL
  const liar = path.join(dir, 'liar.mjs');
  fs.writeFileSync(liar, `import { defineGate } from ${JSON.stringify(pathToFileURL(path.join(GATES, 'lib/gate.mjs')).href)};
const row = g => ({ f: 0, held: [{ gapCm: g }] });
export default defineGate({ id: 'liar', usage: 'usage: liar', limits: { GAP_CM: { value: 1.5, resolution: 0.01, worse: 'higher' } },
  measures: { held: { value: 'gapCm', limit: 'GAP_CM', required: true } },
  judge: rows => ({ faults: rows.flatMap(r => r.held.filter(h => h.gapCm > 1.5)), checked: 1, unmeasured: 0 }),
  summary: () => 'liar PASS', controls: [{ name: 'on', rows: [row(0)], must: 'PASS' }, { name: 'off', rows: [row(5)], must: 'FAIL' }] });
`);
  fs.writeFileSync(path.join(dir, 'review/shot-rows.jsonl'), JSON.stringify({ f: 0, held: [{ onScreen: true, gapCm: 5 }] }) + '\n');   // no anchor: an older measure
  const tool = path.relative(path.join(ROOT, 'styles/stick-man'), liar);
  fs.writeFileSync(path.join(dir, 'review/gates.local.json'), JSON.stringify({ 1: { run: [{ tool, args: ['{film}'] }, { tool: 'tools/gates/handgrip.mjs', args: ['{film}'] }] } }));
  const r = spawnSync(process.execPath, [path.join(GATES, 'stagegate.mjs'), dir, '1'], { encoding: 'utf8', timeout: 60000 });
  const md = fs.readFileSync(path.join(dir, 'review/gate-1.md'), 'utf8');
  assert.match(md, /^\| measured \| liar\.mjs \| FAIL \| FAIL: liar PASS \|/m, md);
  assert.match(md, /^\| measured \| handgrip\.mjs \| FAIL \| UNMEASURED: handgrip UNMEASURED \(0 held props/m, md);
  assert.match(r.stdout, /measured:liar\.mjs \(FAIL\)/); assert.match(r.stdout, /measured:handgrip\.mjs \(UNMEASURED\)/);
  fs.rmSync(dir, { recursive: true, force: true });
});
