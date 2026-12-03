// tier: heavy
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { inKit, inPantry, runStations } from '../../styles/stick-man/tools/run/oneline-stations.mjs';
import { png } from './stick-stations-fixture.mjs';
import { film } from './oneline-stations-film.mjs';

test('the pantry count runs in a fresh process: a kept row the repo holds counts, an id it lacks does not', () => {
  assert.equal(inPantry('accepted/bulls-props-air6/M04-capote/capote.built.json/v1'), true);
  assert.equal(inPantry('accepted/no-film/M01-nothing/nothing.built.json/v1'), false);
});

test('a prop the kit already has is not made again: the catalog is asked in a fresh process (the air6 run skipped all four makers)', () => {
  assert.equal(inKit('bulls/tablecloth'), true); assert.equal(inKit('bulls/capote'), true);
  assert.equal(inKit('freeze/pigeon'), false);
});

test('hold (heroprop): a prop the maker cannot make holds its need and the run goes on to the next (control: without hold it stops)', async () => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'fake-claude-')), quick = path.join(bin, 'quick');
  fs.writeFileSync(quick, '#!/bin/sh\necho \'{"total_cost_usd":0.5}\'\n'); fs.chmodSync(quick, 0o755);
  const two = [['L01', 'pigeon'], ['L02', 'goblet']], F = film(two), G = film(two);
  png(path.join(F.refs, 'goblet.jpg'), 72, 128, 90); png(path.join(G.refs, 'goblet.jpg'), 72, 128, 90);
  try {
    const rows = await runStations({ ...F, mode: 'on', claude: quick, jail: argv => argv, cap: 1, hold: true });
    const made = rows.filter(r => r.station === 'make-prop');
    assert.deepEqual(made.map(r => [r.item.replace(/^M\d+-/, ''), r.state]).sort(), [['goblet', 'FAIL'], ['pigeon', 'FAIL']], 'both tried, both held');
    assert.ok(!rows.some(r => r.station === 'pantry'), 'nothing counted');
    await assert.rejects(runStations({ ...G, mode: 'on', claude: quick, jail: argv => argv, cap: 1 }), /not in the kit catalog after the maker/);
    assert.equal(G.LOG.stations.filter(r => r.station === 'make-prop').length, 1, 'without hold the first stops the run');
  } finally { for (const d of [F.FILM, G.FILM, bin]) fs.rmSync(d, { recursive: true, force: true }); }
});
