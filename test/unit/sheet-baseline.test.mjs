// sheetbase.mjs baseline identity (C1 faults F7 an unseeded page made 199 of 202 sheet images differ and the first compare was
// the baseline itself, F11 three baseline dirs on the Pro picked by name): a baseline is written only from two byte-identical
// captures, into test/golden/sheets.json, and compare / check refuse any other --base.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), TOOL = 'styles/stick-man/tools/run/sheetbase.mjs';
const sb = (...a) => spawnSync(process.execPath, [TOOL, ...a], { cwd: ROOT, encoding: 'utf8', timeout: 20000 });
const box = mkdtempSync(join(tmpdir(), 'sheetbase-'));
test.after(() => rmSync(box, { recursive: true, force: true }));
const sha = b => createHash('sha256').update(b).digest('hex');
function capture(name, cells, head = 'a'.repeat(40)) {
  const d = join(box, name);
  const m = {}; for (const [f, bytes] of Object.entries(cells)) { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), bytes); m[f] = sha(bytes); }
  writeFileSync(join(d, 'manifest.json'), JSON.stringify(m)); writeFileSync(join(d, 'SHA'), `head ${head}\nbrowser chromium 153\ncaptured now\n`);
  return d;
}
const cells = Object.fromEntries([...Array.from({ length: 90 }, (_, i) => `wardrobe/c_${i}.png`), ...Array.from({ length: 110 }, (_, i) => `hair/h_${i}.png`), 'faces/faces.png', 'rig/rig-sheet.jpg'].map(f => [f, `pixels ${f}`]));

test('two byte-identical captures write the baseline', () => {
  const golden = join(box, 'ok.json'), r = sb('baseline', '--out', capture('a1', cells), '--repeat', capture('a2', cells), '--golden', golden);
  assert.equal(r.status, 0, r.stderr);
  const G = JSON.parse(readFileSync(golden, 'utf8'));
  assert.deepEqual(Object.keys(G.files), Object.keys(cells)); assert.equal(G.repeat.same, true);
});

test('control: a capture missing one hair frame (both alike) writes no baseline', () => {
  const golden = join(box, 'short.json'), short = Object.fromEntries(Object.entries(cells).filter(([f]) => f !== 'hair/h_109.png'));
  const r = sb('baseline', '--out', capture('short1', short), '--repeat', capture('short2', short), '--golden', golden);
  assert.equal(r.status, 1); assert.match(r.stderr, /not a full capture, no baseline written\nhair: 109 images, a full sheet is 110/); assert.equal(existsSync(golden), false);
});

test('control: a repeat with one image changed (the unseeded Math.random of F7) writes no baseline', () => {
  const golden = join(box, 'refused.json');
  const r = sb('baseline', '--out', capture('b1', cells), '--repeat', capture('b2', { ...cells, 'hair/h_1.png': 'pixels 1, another random' }), '--golden', golden);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /repeat differs: 1 of 202 images, no baseline written\nhair\/h_1.png:/);
  assert.equal(existsSync(golden), false);
});

test('the committed baseline is two identical Pro captures, one hash per sheet image', () => {
  const G = JSON.parse(readFileSync(join(ROOT, 'test/golden/sheets.json'), 'utf8')), n = f => Object.keys(G.files).filter(k => k.startsWith(f)).length;
  assert.match(G.head, /^[0-9a-f]{40}$/); assert.equal(G.repeat.same, true);
  assert.deepEqual([n('wardrobe/'), n('hair/'), n('faces/'), n('rig/')], [90, 110, 1, 1]);
});

test('control: compare and check refuse a baseline dir that is not test/golden/sheets.json\'s (F11)', async () => {
  const { baselineFaults } = await import('../../styles/stick-man/tools/run/sheetbase.mjs');
  const G = { head: 'a'.repeat(40), files: Object.fromEntries(Object.entries(cells).map(([f, b]) => [f, sha(b)])) };
  assert.deepEqual(baselineFaults(capture('c1', cells), G), []);
  assert.deepEqual(baselineFaults(capture('c2', { ...cells, 'hair/h_0.png': 'drifted' }), G), ['hair/h_0.png: changed since the baseline']);
  assert.deepEqual(baselineFaults(capture('c3', cells, 'b'.repeat(40)), G), [`SHA head ${'b'.repeat(40)}, the baseline is ${'a'.repeat(40)}`]);
  const wrong = capture('c4', cells);
  const c = sb('check', '--base', wrong); assert.equal(c.status, 1); assert.match(c.stdout, /is not the baseline/);
  const k = sb('compare', '--base', wrong, '--head', wrong, '--out', join(box, 'page')); assert.equal(k.status, 2); assert.match(k.stderr, /is not the baseline in test\/golden\/sheets.json/);
});

test('control: --repeat the same folder as --out (one capture read twice) writes no baseline', () => {
  const golden = join(box, 'same.json'), d = capture('s1', cells);
  const r = sb('baseline', '--out', d, '--repeat', d, '--golden', golden);
  assert.equal(r.status, 1); assert.match(r.stderr, /--repeat is --out/); assert.equal(existsSync(golden), false);
});

test('control: --repeat the same folder as --out is refused before any capture, even when the folder is not there yet', () => {
  const golden = join(box, 'absent.json'), d = join(box, 'not-yet');
  const r = sb('baseline', '--out', d, '--repeat', `${d}/`, '--golden', golden);
  assert.equal(r.status, 1); assert.match(r.stderr, /--repeat is --out/); assert.equal(existsSync(d), false); assert.equal(existsSync(golden), false);
});

test('control: a manifest older than its images is re-hashed and refused, not trusted', () => {
  const golden = join(box, 'stale.json'), a = capture('m1', cells), b = capture('m2', cells);
  writeFileSync(join(a, 'hair/h_1.png'), 'repainted after the manifest');
  const r = sb('baseline', '--out', a, '--repeat', b, '--golden', golden);
  assert.equal(r.status, 1); assert.match(r.stderr, /manifest.json does not match its images \(1\)/); assert.equal(existsSync(golden), false);
});

test('control: lookbench doctor --base with no dir is an error, not a skipped check', () => {
  const r = spawnSync(process.execPath, ['styles/stick-man/tools/run/lookbench.mjs', 'doctor', '--base'], { cwd: ROOT, encoding: 'utf8', timeout: 20000 });
  assert.equal(r.status, 2); assert.match(r.stderr, /doctor --base needs the baseline dir/);
});

test('control: a capture whose SHA names no head or no browser writes no baseline', () => {
  for (const [name, sha] of [['nohead', 'browser chromium 153\n'], ['nobrowser', `head ${'a'.repeat(40)}\n`]]) {
    const golden = join(box, `${name}.json`), d = capture(`${name}1`, cells); writeFileSync(join(d, 'SHA'), sha);
    const r = sb('baseline', '--out', d, '--repeat', capture(`${name}2`, cells), '--golden', golden);
    assert.equal(r.status, 1, name); assert.match(r.stderr, /SHA names no (head|browser), no baseline written/); assert.equal(existsSync(golden), false);
  }
});

test('control: the default --repeat sits beside --out even with a trailing slash; a --repeat inside --out is refused', () => {
  const golden = join(box, 'inside.json'), d = capture('in1', cells), inner = join(d, 'again');
  const r = sb('baseline', '--out', d, '--repeat', inner, '--golden', golden);
  assert.equal(r.status, 1); assert.match(r.stderr, /is inside --out/); assert.equal(existsSync(inner), false); assert.equal(existsSync(golden), false);
  capture('in2', cells); capture('in2.repeat', cells);
  const k = sb('baseline', '--out', `${join(box, 'in2')}/`, '--golden', join(box, 'in2.json'));
  assert.equal(k.status, 0, k.stderr); assert.equal(existsSync(join(box, 'in2/.repeat')), false);
});

test('control: compare refuses a head captured on another Chromium build; --any-base compares any two and says so', () => {
  const G = { head: 'a'.repeat(40), browser: 'chromium 153', files: Object.fromEntries(Object.entries(cells).map(([f, b]) => [f, sha(b)])) }, golden = join(box, 'g-browser.json');
  writeFileSync(golden, JSON.stringify(G));
  const base = capture('cb1', cells), head = capture('cb2', cells); writeFileSync(join(head, 'SHA'), `head ${'a'.repeat(40)}\nbrowser chromium 160\n`);
  const r = sb('compare', '--base', base, '--head', head, '--out', join(box, 'cbp'), '--golden', golden);
  assert.equal(r.status, 2); assert.match(r.stderr, /captured on chromium 160, the baseline on chromium 153/);
  assert.equal(sb('compare', '--base', base, '--head', capture('cb3', cells), '--out', join(box, 'cbp3'), '--golden', golden).status, 0, 'same build');
  const other = capture('cb4', cells, 'b'.repeat(40)), a = sb('compare', '--base', other, '--head', head, '--out', join(box, 'cbp4'), '--any-base', '--golden', golden);
  assert.equal(a.status, 0, a.stderr); assert.match(readFileSync(join(box, 'cbp4/index.html'), 'utf8'), /not the baseline/);
});
