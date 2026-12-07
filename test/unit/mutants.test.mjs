// tier: heavy (~8 s)
// tools/run/mutants.mjs on a toy repository: a test that never checks the boundary or the limit lets those mutants
// survive, a line no test runs is no-coverage, a test that fails or skips clean is not used, and a run killed midway leaves the gate as it was and no copy behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { audit, mutantsOf, score, testsOf } from '../../tools/run/mutants.mjs';
import { spawnSync } from 'node:child_process';

const TOOL = fileURLToPath(new URL('../../tools/run/mutants.mjs', import.meta.url));
const GATE = `export const LIMIT = 3;
export function check(v) {
  const faults = [];
  if (v == null) return { ok: false, faults };
  if (v > LIMIT) faults.push({ kind: 'over', v });
  return { ok: !faults.length, faults };
}
export const spare = v => v < 1;
`;
const TEST = (extra = '') => `import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../gates/toy.mjs';
test('toy', async () => {
  assert.equal(check(10).faults.length, 1);
  assert.equal(check(10).ok, false);
  assert.equal(check(0).ok, true);
  assert.equal(check(null).ok, false);${extra}
});
`;

function toy(files) {
  const root = mkdtempSync(join(tmpdir(), 'mutants-toy-'));
  for (const [f, src] of Object.entries(files)) { mkdirSync(join(root, f, '..'), { recursive: true }); writeFileSync(join(root, f), src); }
  return root;
}

test('every operator finds its site in the toy gate', () => {
  assert.deepEqual(mutantsOf(GATE).map(m => `${m.line} ${m.op} ${m.from} -> ${m.to}`), [
    '1 limit +50% 3 -> 4.5',
    '4 null guard removed if (v == null) return { ok: false, faults }; -> ;',
    '4 ok forced true false -> true',
    '5 compare > -> >=',
    '5 fault removed faults.push({ kind: \'over\', v }) -> void 0',
    '6 ok forced true !faults.length -> true',
    '8 compare < -> <=',
  ]);
});

test('a test that misses the boundary and the limit shows them as survivors', async () => {
  const root = toy({ 'gates/toy.mjs': GATE, 'gates/lonely.mjs': GATE, 'gates/broken.mjs': GATE, 'gates/skippy.mjs': GATE,
    'tests/skippy.test.mjs': "import test from 'node:test';\nimport '../gates/skippy.mjs';\ntest('t', { skip: 'needs ffmpeg' }, () => {});\n",
    'tests/toy.test.mjs': TEST(), 'tests/broken.test.mjs': TEST().replace('toy.mjs', 'broken.mjs').replace("check(0).ok, true", "check(0).ok, false") });
  const out = mkdtempSync(join(tmpdir(), 'mutants-out-'));
  try {
    const R = Object.fromEntries((await audit({ root, gatesDir: 'gates', testsDir: 'tests', jobs: 1, out })).map(r => [r.gate, r]));
    const t = R['gates/toy.mjs'];
    assert.equal(t.state, 'ran');
    assert.deepEqual(t.mutants.filter(m => m.outcome === 'survived').map(m => `${m.at} ${m.op}`), ['gates/toy.mjs:1 limit +50%', 'gates/toy.mjs:5 compare']);
    assert.deepEqual([t.killed, t.survived, t['no-coverage'], t.timeout, t.error], [4, 2, 1, 0, 0]);
    assert.deepEqual(t.mutants.find(m => m.at === 'gates/toy.mjs:8').tests, [], 'no test runs the line: nothing is run for it');
    assert.equal(R['gates/lonely.mjs'].state, 'no tests');
    assert.equal(R['gates/broken.mjs'].state, 'no passing tests');
    assert.equal(R['gates/broken.mjs'].killed + R['gates/broken.mjs'].survived, 0);
    assert.deepEqual([R['gates/skippy.mjs'].state, R['gates/skippy.mjs'].tests[0].baseline], ['no passing tests', 'skipped']);
    assert.equal(readFileSync(join(root, 'gates/toy.mjs'), 'utf8'), GATE);
    assert.ok(existsSync(join(out, 'gates', 'toy.json')));
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('a test that checks the boundary and the limit kills them (the control)', async () => {
  const root = toy({ 'gates/toy.mjs': GATE, 'tests/toy.test.mjs': TEST('\n  assert.equal(check(3).ok, true);\n  assert.equal(check(4).ok, false);') });
  const out = mkdtempSync(join(tmpdir(), 'mutants-out-'));
  try {
    const [r] = await audit({ root, gatesDir: 'gates', testsDir: 'tests', jobs: 1, out });
    assert.deepEqual([r.killed, r.survived, r['no-coverage']], [6, 0, 1]);
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

const LIMIT_ONLY = body => `import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { check, LIMIT } from '../gates/toy.mjs';
test('toy', async () => {
  assert.equal(check(10).faults.length, 1);${body}
});
`;

test('a test that outlasts the timeout is reported timeout, never killed', async () => {
  const root = toy({ 'gates/toy.mjs': GATE, 'tests/toy.test.mjs': LIMIT_ONLY("\n  if (LIMIT !== 3) await new Promise(r => setTimeout(r, 4000));") });
  const out = mkdtempSync(join(tmpdir(), 'mutants-out-'));
  try {
    const [r] = await audit({ root, gatesDir: 'gates', testsDir: 'tests', jobs: 1, out, timeoutFloor: 1, timeoutMult: 1 });
    assert.deepEqual(r.mutants.filter(m => m.outcome === 'timeout').map(m => m.op), ['limit +50%']);
    assert.equal(r.timeout, 1);
    assert.equal(score([r]).timeouts, 1);
    assert.equal(score([r]).killed, r.killed, 'a timeout adds nothing to killed');
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('a test that fails once and passes on the re-run is flaky, left out of the score', async () => {
  const mark = join(mkdtempSync(join(tmpdir(), 'mutants-mark-')), 'seen');
  const root = toy({ 'gates/toy.mjs': GATE, 'tests/toy.test.mjs': LIMIT_ONLY(`\n  if (LIMIT !== 3) { if (!existsSync(${JSON.stringify(mark)})) { writeFileSync(${JSON.stringify(mark)}, '1'); assert.fail('first run'); } }`) });
  const out = mkdtempSync(join(tmpdir(), 'mutants-out-'));
  try {
    const [r] = await audit({ root, gatesDir: 'gates', testsDir: 'tests', jobs: 1, out });
    assert.deepEqual(r.mutants.filter(m => m.outcome === 'flaky').map(m => m.op), ['limit +50%']);
    assert.equal(r.flaky, 1);
    assert.equal(score([r]).flaky, 1);
    assert.equal(score([r]).killed + score([r]).survived, r.killed + r.survived, 'flaky is not in the score');
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); rmSync(join(mark, '..'), { recursive: true, force: true }); }
});

test('a run stopped by SIGINT midway leaves the gate unchanged and removes its copy', async () => {
  const root = toy({ 'gates/toy.mjs': GATE, 'tests/toy.test.mjs': TEST('\n  await new Promise(r => setTimeout(r, 2000));') });
  const out = mkdtempSync(join(tmpdir(), 'mutants-out-'));
  try {
    const p = spawn(process.execPath, [TOOL, '--root', root, '--gates-dir', 'gates', '--tests-dir', 'tests', '--out', out, '--jobs', '1'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    p.stdout.on('data', d => log += d);
    const copy = await new Promise((done, fail) => {
      const give = setTimeout(() => { clearInterval(t); fail(new Error(`no copy line: ${log}`)); }, 20000);
      const t = setInterval(() => { const m = log.match(/^copy (.+)$/m); if (m) { clearInterval(t); clearTimeout(give); done(m[1]); } }, 50);
    });
    const mutated = () => { try { return readFileSync(join(copy, 'gates/toy.mjs'), 'utf8') !== GATE; } catch { return false; } };
    for (let i = 0; i < 200 && !mutated(); i++) await new Promise(r => setTimeout(r, 50));
    assert.ok(mutated(), 'a mutant is in place in the copy');
    p.kill('SIGINT');
    const code = await new Promise(r => p.on('close', r));
    assert.equal(code, 130);
    assert.equal(readFileSync(join(root, 'gates/toy.mjs'), 'utf8'), GATE);
    assert.equal(existsSync(copy), false, 'the copy is removed');
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});

test('--help prints the usage and exits 0 without starting a run (it used to start a full audit)', () => {
  const root = toy({ 'gates/toy.mjs': GATE, 'tests/toy.test.mjs': TEST() });
  try {
    const r = spawnSync(process.execPath, [TOOL, '--help', '--root', root, '--gates-dir', 'gates', '--tests-dir', 'tests'], { encoding: 'utf8', timeout: 20000 });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /node tools\/run\/mutants\.mjs \[--gates a,b\]/);
    assert.doesNotMatch(r.stdout, /^out |^copy /m, 'no audit started');
    assert.equal(spawnSync(process.execPath, [TOOL, '-h'], { encoding: 'utf8', timeout: 20000 }).status, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a gate on the gate contract is also run by the test that imports lib/gate.mjs (it never names the gate)', () => {
  const root = toy({ 'gates/named.mjs': GATE, 'gates/oncontract.mjs': `import { defineGate } from './lib/gate.mjs';\n${GATE}`,
    'tests/named.test.mjs': "import '../gates/named.mjs';\n", 'tests/contract.test.mjs': "import '../styles/stick-man/tools/gates/lib/gate.mjs';\n" });
  try {
    const all = ['gates/named.mjs', 'gates/oncontract.mjs'];
    assert.deepEqual(testsOf(root, 'tests', 'gates/oncontract.mjs', all), ['tests/contract.test.mjs']);
    assert.deepEqual(testsOf(root, 'tests', 'gates/named.mjs', all), ['tests/named.test.mjs'], 'a gate off the contract is not');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('with an explicit file list, a file that does not parse is unparsed and onCover gets each file the clean tests ran', async () => {
  const root = toy({ 'gates/toy.mjs': GATE, 'gates/bad.mjs': 'export const x = ;\n', 'tests/toy.test.mjs': TEST() });
  const out = mkdtempSync(join(tmpdir(), 'mutants-out-')), seen = {}, log = [];
  try {
    const R = await audit({ root, files: ['gates/toy.mjs', 'gates/bad.mjs'], testsDir: 'tests', jobs: 1, out, log: s => log.push(s), onCover: (f, covers) => { seen[f] = covers.length; } });
    assert.deepEqual(R.map(r => [r.gate, r.state]), [['gates/bad.mjs', 'unparsed'], ['gates/toy.mjs', 'ran']]);
    assert.ok(log.some(l => /gates\/bad\.mjs: does not parse/.test(l)));
    assert.deepEqual(seen, { 'gates/bad.mjs': 0, 'gates/toy.mjs': 1 });
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(out, { recursive: true, force: true }); }
});
