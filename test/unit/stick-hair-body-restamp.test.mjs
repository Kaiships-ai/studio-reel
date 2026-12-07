// tier: heavy (~25 s)
// The restamp check (hair-stamp.mjs restampCheck, run by fits.mjs --restamp before it rewrites stamps), proven: a row as stored
// passes, a row whose number was changed is named. Split out of stick-hair-body.test.mjs so each file fits test/tier.mjs's 480 s.
import test from 'node:test';
import assert from 'node:assert/strict';
import { restampCheck } from './hair-stamp.mjs';

const { default: T } = await import('../../styles/stick-man/kit/compat.json', { with: { type: 'json' } });
const HAIR = T.rows.filter(r => r.kind === 'hair');

// fits.mjs --restamp re-measures a sample of the rows it would rewrite first (restampCheck) and refuses when one reads otherwise
test('control: the restamp check passes a row as stored and names a row whose number was changed', async () => {
  const p = 'hair|side|Gest_NodYes_Once', row = HAIR.find(r => r.pair === p);
  assert.deepEqual((await restampCheck(T, [p], { per: 1 })).wrong, [], 'the row as stored');
  const bent = { rows: T.rows.map(r => (r.pair === p ? { ...r, number: +(r.number + 0.5).toFixed(1) } : r)) }, R = await restampCheck(bent, [p], { per: 1 });
  assert.deepEqual(R.sample, [p]); assert.equal(R.wrong.length, 1); assert.match(R.wrong[0], new RegExp(`^${p.replace(/\|/g, '\\|')}: measures ${row.number} mm`));
});

