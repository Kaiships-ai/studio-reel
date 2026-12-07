// tier: heavy (~76 s)
// assetdoctor on the whole catalog: what the catalog and props-kit tests pass, the doctor passes (it reads the same
// functions); a condition no prop reaches would be a check that holds nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { doctor, CONDITIONS } = await import('../../styles/stick-man/tools/gates/assetdoctor.mjs');
const { propNames } = await import('../../styles/stick-man/kit/props/catalog.js');

test('assetdoctor: no catalog prop fails a condition, and every static condition passes on some prop', async () => {
  const fails = [], passed = new Set();
  for (const n of propNames()) for (const x of (await doctor(n)).results) { if (x.state === 'FAIL') fails.push(`${n} ${x.id}: ${x.why}`); if (x.state === 'PASS') passed.add(x.id); }
  assert.deepEqual(fails, []);
  assert.deepEqual(CONDITIONS.map(c => c.id).filter(id => !passed.has(id)), ['handgrip', 'value'], 'only the dailies conditions need a render');
});
