// A fingerprint child that never exits fails the check within the timeout, naming the order that hung; it never passes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fingerprintAll, FINGERPRINT_TIMEOUT_MS, CASE_DONE, MARK } from './look-fingerprint.mjs';

test('the default timeout is a named 120 s constant', () => assert.equal(FINGERPRINT_TIMEOUT_MS, 120_000));

test('control: a child that never exits fails within the timeout and names the case order', async () => {
  const hang = join(mkdtempSync(join(tmpdir(), 'lfp-')), 'hang.mjs');
  writeFileSync(hang, 'setInterval(() => {}, 1000);');
  const t0 = performance.now();
  await assert.rejects(fingerprintAll({ orders: ['wh'], processes: 2, timeoutMs: 800, script: hang }), /timed out after 800 ms: --order wh --part \d\/2/);
  assert.ok(performance.now() - t0 < 5000);
});

const child = body => { const f = join(mkdtempSync(join(tmpdir(), 'lfp-')), 'child.mjs'); writeFileSync(f, body); return f; };
const slow = (cases, gapMs, hangAfter = false) => child(`
const cases = ${JSON.stringify(cases)}, out = {};
for (const name of cases) { await new Promise(r => setTimeout(r, ${gapMs})); out[name] = { hash: name }; process.stderr.write(${JSON.stringify(CASE_DONE)} + name + '\\n'); }
${hangAfter ? 'setInterval(() => {}, 1000);' : `process.stdout.write(${JSON.stringify(MARK)} + JSON.stringify({ face: 's2', cases: out, ms: {} }));`}
`);

test('a slow child that builds a case within each timeout passes, though the whole run takes several timeouts', async () => {
  const t0 = performance.now();
  const { cases } = await fingerprintAll({ orders: ['wh'], processes: 1, timeoutMs: 800, script: slow(['a', 'b', 'c', 'd', 'e', 'f'], 400) });
  assert.deepEqual(Object.keys(cases), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.ok(performance.now() - t0 > 2 * 800, 'the run outlasted the timeout twice');
});

test('control: a child that builds cases and then hangs fails, naming the last case it built', async () => {
  await assert.rejects(fingerprintAll({ orders: ['wh'], processes: 1, timeoutMs: 800, script: slow(['a', 'b'], 100, true) }), /timed out after 800 ms: --order wh --part 0\/1 --via figure built no case in that time \(last built: b\)/);
});
