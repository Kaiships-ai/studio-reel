// A fingerprint child that never exits fails the check within the timeout, naming the order that hung; it never passes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fingerprintAll, FINGERPRINT_TIMEOUT_MS } from './look-fingerprint.mjs';

test('the default timeout is a named 120 s constant', () => assert.equal(FINGERPRINT_TIMEOUT_MS, 120_000));

test('control: a child that never exits fails within the timeout and names the case order', async () => {
  const hang = join(mkdtempSync(join(tmpdir(), 'lfp-')), 'hang.mjs');
  writeFileSync(hang, 'setInterval(() => {}, 1000);');
  const t0 = performance.now();
  await assert.rejects(fingerprintAll({ orders: ['wh'], processes: 2, timeoutMs: 800, script: hang }), /timed out after 800 ms: --order wh --part \d\/2/);
  assert.ok(performance.now() - t0 < 5000);
});
