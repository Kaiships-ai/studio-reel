import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { check } from '../../styles/stick-man/tools/run/studiolive.mjs';

// a throwaway root whose four gates are stubs that print what the real ones would: a void fault (its start is `f`), a text fault, nothing
function fakeRoot() {
  const root = mkdtempSync(path.join(tmpdir(), 'studiolive-')), G = path.join(root, 'styles/stick-man/tools/gates'), D = path.join(root, 'films/x');
  mkdirSync(G, { recursive: true }); mkdirSync(path.join(D, 'review'), { recursive: true });
  const stub = (n, o) => writeFileSync(path.join(G, n + '.mjs'), `console.log(${JSON.stringify(JSON.stringify(o))});`);
  stub('scriptlint', { state: 'PASS', faults: [] }); stub('timing', { state: 'PASS', faults: [] });
  stub('textgate', { state: 'FAIL', faults: [{ id: 'T1', lvl: 'FAIL', msg: 'old picture', frame: 7 }] });
  stub('voidgate', { state: 'FAIL', faults: [{ kind: 'void', f: 42, to: 50, frames: 9, max: 0.4 }] });
  writeFileSync(path.join(D, 'film.json'), '{"acts":[{}]}\n');
  return { root, D };
}

test('a void fault reports its start frame f, so Check can jump to it', async () => {
  const { root, D } = fakeRoot();
  try {
    for (const f of ['review/void.json', 'review/shot-rows.jsonl']) writeFileSync(path.join(D, f), '{}');
    utimesSync(path.join(D, 'film.json'), new Date(Date.now() - 60000), new Date(Date.now() - 60000));
    const r = await check(root, 'films/x');
    assert.equal(r.rows.find(x => x.gate === 'voidgate').frame, 42);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
test('gates that read an older measure than film.json stay unmeasured, never fresh results', async () => {
  const { root, D } = fakeRoot();
  try {
    const old = new Date(Date.now() - 60000);
    for (const f of ['review/void.json', 'review/shot-rows.jsonl']) { writeFileSync(path.join(D, f), '{}'); utimesSync(path.join(D, f), old, old); }
    const r = await check(root, 'films/x');
    for (const g of ['voidgate', 'textgate']) {
      const rows = r.rows.filter(x => x.gate === g);
      assert.equal(rows.length, 1, g);
      assert.equal(rows[0].lvl, 'WARN', g); assert.match(rows[0].msg, /older than film\.json/, g);
    }
    assert.equal(r.green, true, 'an unmeasured gate is amber, not red');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
