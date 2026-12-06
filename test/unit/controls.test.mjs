import test from 'node:test';
import assert from 'node:assert/strict';
import { controls, table, GUARDS } from '../controls.mjs';

test('the cheap guard controls: each guard fails its real past mistake and passes the control (C7, C10, C3: node test/controls.mjs)', async () => {
  const rows = await controls(GUARDS.filter(g => g.cheap).map(g => g.id));
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.filter(r => !r.ok).map(r => r.id), [], table(rows));
  assert.notEqual(rows.find(r => r.id === 'C2').got, 'SKIP', 'the waiver row needs nothing outside the repo');
});

test('a guard that stops catching its past mistake is a mismatch, and the table names it', async () => {
  const g = GUARDS.find(x => x.id === 'C2'), run = g.run;
  g.run = async () => ({ past: 'PASS', control: 'PASS', why: 'the waiver counted' });
  try {
    const [r] = await controls(['C2']);
    assert.equal(r.ok, false);
    assert.match(table([r]), /✗ PASS · PASS[\s\S]*C2: MISMATCH: the waiver counted/);
  } finally { g.run = run; }
});
