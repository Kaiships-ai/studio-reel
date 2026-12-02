// assetdoctor (styles/stick-man/tools/gates/assetdoctor.mjs): one command runs every machine condition a kit set prop is
// held to. Each condition has a control, a real prop broken in the one way it must catch: the prop itself must not fail
// it and the broken copy must. A prop not in the catalog fails 'catalog' and leaves the rest UNMEASURED, never PASS; no
// dailies leave handgrip and value UNMEASURED.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { CONDITIONS, CONTROLS, controls, doctor, exitOf } = await import('../../styles/stick-man/tools/gates/assetdoctor.mjs');

test('assetdoctor: every condition has a control, and every control fails, for its own reason, while its prop does not', async () => {
  assert.deepEqual(Object.keys(CONTROLS).sort(), CONDITIONS.map(c => c.id).sort());
  const R = await controls();
  assert.deepEqual(R.filter(x => x.state !== x.want).map(x => `${x.id}: control ${x.state}, want ${x.want} (${x.why})`), []);
  assert.deepEqual(R.filter(x => x.baseState === 'FAIL').map(x => `${x.id}: ${x.base} fails without the break`), []);
  assert.deepEqual(R.filter(x => !x.reason).map(x => `${x.id}: "${x.why}" failed for another reason: ${x.measured}`), [], 'each control fails for the reason it names');
});

test('assetdoctor: a glb and a built prop pass every static condition; no dailies is UNMEASURED, never PASS', async () => {
  for (const n of ['street/bench', 'hospital/iv-stand']) {
    const V = await doctor(n), by = Object.fromEntries(V.results.map(x => [x.id, x.state]));
    assert.deepEqual(V.results.filter(x => x.state === 'FAIL').map(x => `${x.id}: ${x.why}`), [], n);
    assert.equal(by.handgrip, 'UNMEASURED'); assert.equal(by.value, 'UNMEASURED'); assert.equal(V.state, 'UNMEASURED'); assert.equal(exitOf(V), 2);
  }
});

test('assetdoctor: a prop not in the catalog fails catalog and measures nothing else', async () => {
  const V = await doctor('street/benchh');
  assert.equal(V.state, 'FAIL'); assert.equal(exitOf(V), 1); assert.equal(exitOf({ state: 'PASS' }), 0); assert.equal(V.results[0].state, 'FAIL'); assert.match(V.results[0].why, /street\/bench/);
  assert.deepEqual([...new Set(V.results.slice(1).map(x => x.state))], ['UNMEASURED']);
});
