import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { controls, table, verdictOf, GUARDS, c2waiver, cleanup } from '../controls.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WAIVER = path.join(ROOT, 'styles/stick-man/tools/gates/lib/waiver.mjs');

test('the cheap guard controls: each guard fails its real past mistake for its named reason and passes the control (C7, C10, C3: node test/controls.mjs)', async () => {
  const rows = await controls(GUARDS.filter(g => g.cheap).map(g => g.id));
  assert.deepEqual(rows.map(r => r.id), ['C1', 'C2', 'C2h', 'C6']);
  assert.deepEqual(rows.filter(r => !r.ok).map(r => r.id), [], table(rows));
  for (const id of ['C1', 'C2', 'C6']) assert.notEqual(rows.find(r => r.id === id).got, 'SKIP', `${id} needs only this checkout and its history: ${table(rows)}`);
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

test('C2: deleting any one proof check of waiver.mjs turns the row into a mismatch', async () => {
  const src = fs.readFileSync(WAIVER, 'utf8').replace("from './readrecord.mjs'", `from '${pathToFileURL(path.join(path.dirname(WAIVER), 'readrecord.mjs'))}'`);
  const cuts = {
    quote: /^ {2}if \(typeof d\.quote .*\n/m, at: /^ {2}if \(!realDay\(d\.at\)\).*\n/m, file: /^ {2}if \(typeof d\.file .*\n/m,
    'sha256 shape': /^ {2}if \(typeof d\.sha256 .*\n/m, 'sha256 recompute': [/return got === d\.sha256 \? null : /, 'return null; '],
  };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'controls-waiver-'));
  try {
    assert.equal((await c2waiver()).past, 'FAIL');
    for (const [name, cut] of Object.entries(cuts)) {
      const [re, to] = Array.isArray(cut) ? cut : [cut, ''];
      assert.match(src, re, `${name}: waiver.mjs no longer has this check`);
      const f = path.join(dir, `waiver-${name.replace(/\W/g, '_')}.mjs`);
      fs.writeFileSync(f, src.replace(re, to));
      const r = await c2waiver({ waiverFor: (await import(pathToFileURL(f))).waiverFor });
      assert.notEqual(r.past, 'FAIL', `${name} deleted, yet the C2 row still reads FAIL: ${r.why}`);
    }
  } finally { cleanup(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the command: an unknown guard exits 64, and the table says SKIPPED, NOT CHECKED', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'test/controls.mjs'), '--only', 'NOPE'], { encoding: 'utf8' });
  assert.equal(r.status, 64);
  assert.match(r.stderr, /no guard NOPE/);
  const row = { id: 'C2h', guard: 'g', mistake: 'm', expect: { past: 'FAIL', control: 'PASS' }, got: 'SKIP', ok: true, secs: 0, why: 'outside repo' };
  assert.match(table([row]), /C2h: SKIPPED, NOT CHECKED: outside repo/);
  const all = verdictOf([row, { ...row, id: 'C3' }], 0);
  assert.equal(all.code, 1, 'every row skipped proves nothing');
  assert.match(all.out, /0\/0 ran as expected, 2 SKIPPED/);
  assert.match(all.err, /SKIPPED C2h[\s\S]*SKIPPED C3[\s\S]*no guard ran for real/);
  const good = { ...row, id: 'C2', got: { past: 'FAIL', control: 'PASS' } };
  assert.equal(verdictOf([good, row], 0).code, 0);
});
