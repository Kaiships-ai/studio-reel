// tier: heavy (~23 s)
// The stick-man appearance path's codebase scorecard (styles/stick-man/tools/run/codescore.mjs) is no worse at this head than
// the card recorded in test/golden/codescore.json, and meets the C7 targets: 1 garment list, no HOOKS.costume writer, no file
// outside engine/ that imports or calls makeStick (or its engine name bareStick), no engine module that exports makeStick, 17
// of 17 specs JSON safe, import order changes nothing, under 14 engine to kit imports. The controls: a fifth hand-kept garment
// list in a copy of the kit, a kit file importing makeStick or bareStick, an engine module exporting makeStick again, and a
// spec rebuilt from its Look without its first hair item, must read as worse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { CARD, ROOT, SCORES, garmentLists, makeStickExported, makeStickFiles, measure, specsJsonSafe, worse } from '../../styles/stick-man/tools/run/codescore.mjs';

const recorded = JSON.parse(readFileSync(CARD, 'utf8'));

test('no score is worse than the recorded card', async () => {
  const { card } = await measure(ROOT);
  for (const k of Object.keys(SCORES)) assert.equal(typeof card[k], 'number', `${k} is measured`);
  assert.deepEqual(worse(recorded.card, card), []);
  const { garmentLists: g, costumeHookWriters: h, makeStickFiles: m, makeStickExported: x, specsJsonSafe: j, importOrderMatters: o, engineKitImports: e } = card;
  assert.deepEqual({ g, h, m, x, j, o, under14: e < 14 }, { g: 1, h: 0, m: 0, x: 0, j: 17, o: 0, under14: true }, 'the C7 targets');
  assert.deepEqual(recorded.drillC7.hand, ['styles/stick-man/kit/cast/hats.js'], 'the C7 drill: one file edited by hand, the rest written by a tool');
});

test('control: a kit file that imports makeStick or bareStick is counted, and one that only names it in a comment is not', t => {
  const tmp = mkdtempSync(join(tmpdir(), 'codescore-')); t.after(() => rmSync(tmp, { recursive: true, force: true }));
  mkdirSync(join(tmp, 'styles/stick-man/kit'), { recursive: true });
  writeFileSync(join(tmp, 'styles/stick-man/kit/a.js'), "import { makeStick } from '#engine/cast.js';\nexport const S = 1;\n");
  writeFileSync(join(tmp, 'styles/stick-man/kit/b.js'), '// built once with makeStick\nexport const T = 2;\n');
  writeFileSync(join(tmp, 'styles/stick-man/kit/c.js'), "import { bareStick } from '#engine/cast.js';\nexport const U = 3;\n");
  execFileSync('git', ['init', '-q'], { cwd: tmp }); execFileSync('git', ['add', '.'], { cwd: tmp });
  assert.deepEqual(makeStickFiles(tmp), ['styles/stick-man/kit/a.js', 'styles/stick-man/kit/c.js']);
});

test('control: an engine module that exports makeStick again reads as worse, in each export form', t => {
  const tmp = mkdtempSync(join(tmpdir(), 'codescore-')); t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const E = join(tmp, 'styles/stick-man/engine'); mkdirSync(E, { recursive: true });
  writeFileSync(join(E, 'a.js'), 'export function makeStick() {}\n');
  writeFileSync(join(E, 'b.js'), 'function makeStick() {}\nexport { makeStick };\n');
  writeFileSync(join(E, 'c.js'), 'export const makeStick = () => {};\n');
  writeFileSync(join(E, 'd.js'), 'function makeStick() {}\nexport { makeStick as bareStick };\n');
  writeFileSync(join(E, 'e.js'), "export { makeStick } from './cast.js';\n");
  writeFileSync(join(E, 'f.js'), 'function build() {}\nexport { build as makeStick };\n');
  writeFileSync(join(E, 'g.js'), 'function makeStick() {}\nexport default makeStick;\n');
  writeFileSync(join(E, 'h.js'), 'export default function makeStick() {}\n');
  writeFileSync(join(E, 'i.js'), 'function makeStick() {}\nexport { makeStick as default };\n');
  writeFileSync(join(E, 'j.js'), 'function build() {}\nexport default build;\n');
  const x = makeStickExported(tmp);
  assert.deepEqual(x, 'abcefghi'.split('').map(c => `styles/stick-man/engine/${c}.js`), 'd (an alias bareStick) and j (another name as default) are not counted');
  assert.equal(worse(recorded.card, { makeStickExported: x.length }).length, 1);
});

test('control: a fifth hand-kept garment list reads as worse', t => {
  const tmp = mkdtempSync(join(tmpdir(), 'codescore-')); t.after(() => rmSync(tmp, { recursive: true, force: true }));
  cpSync(join(ROOT, 'styles/stick-man/kit'), join(tmp, 'styles/stick-man/kit'), { recursive: true });
  writeFileSync(join(tmp, 'styles/stick-man/kit/cast/worn.js'), "export const PAIRS = [{ wears: ['nametag', 'pens', 'scrubs'] }];\n");
  assert.equal(garmentLists(tmp).length, recorded.card.garmentLists, 'what a measured pair wears is an outfit, not a list');
  writeFileSync(join(tmp, 'styles/stick-man/kit/cast/pockets.js'), "export const POCKETS = ['coat', 'jacket', 'apron'];\n");
  const n = garmentLists(tmp).length;
  assert.equal(n, recorded.card.garmentLists + 1);
  assert.deepEqual(worse(recorded.card, { garmentLists: n }).length, 1);
});

test('a better score passes and a worse one in either direction fails', () => {
  assert.deepEqual(worse({ specsJsonSafe: 0, longestCastFn: 573 }, { specsJsonSafe: 17, longestCastFn: 120 }), []);
  assert.equal(worse({ specsJsonSafe: 3 }, { specsJsonSafe: 2 }).length, 1);
});

test('control: a spec rebuilt from its Look without its first hair item is not JSON safe', async () => {
  const r = await specsJsonSafe(ROOT, { control: true });
  assert.deepEqual([r.safe, r.unsafe.length], [0, r.of]);
});
