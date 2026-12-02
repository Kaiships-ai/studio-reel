// framecheck (styles/stick-man/tools/gates/framecheck.mjs) on tiny synthetic clips (review 1 of #254: the probe's cases) and
// on the Mac Pro's real frames 1416-1428 of rick-remix SH200 (f1423 the black block): every frame is judged, the first and
// the last too; a run of black frames is caught; a block of a tenth of the frame is caught as black, a twentieth as a pop;
// a fade, a hard cut and a cut to a dark shot are clean; the real f1423 is caught and nothing else in its neighbours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }) }) };
const { frameFaults, W, H } = await import('../../styles/stick-man/tools/gates/framecheck.mjs');
const { puffMaterial } = await import('../../styles/stick-man/kit/fx/allout-smoke.js');

const flat = v => new Uint8Array(W * H).fill(v);
const fade = n => Array.from({ length: n }, (_, i) => flat(100 + i * 2));
const kinds = fr => frameFaults(fr).map(b => `${b.f}:${b.kind}`);
const at = fr => [...new Set(frameFaults(fr).map(b => b.f))];
const noisy = n => Array.from({ length: n }, (_, i) => { const a = new Uint8Array(W * H); for (let p = 0; p < a.length; p++) a[p] = 120 + ((p * 7919 + i * 104729) % 13 - 6) + i; return a; });

test('clean: a fade, a hard cut, a cut to a dark shot that stays', () => {
  assert.deepEqual(kinds(fade(12)), []);
  assert.deepEqual(kinds([...fade(6), ...Array.from({ length: 6 }, () => flat(30))]), []);
  assert.deepEqual(kinds([...fade(6), ...Array.from({ length: 8 }, () => flat(5))]), [], 'dark for longer than a run: a shot, not a fault');
});

test('control: a black frame anywhere, the first and the last included, and a run of three', () => {
  for (const f of [0, 5, 10, 11]) { const fr = fade(12); fr[f] = flat(5); assert.ok(kinds(fr).includes(`${f}:black`), `f${f}: ${kinds(fr)}`); }
  const run = fade(12); for (const f of [5, 6, 7]) run[f] = flat(5);
  assert.deepEqual(at(run), [5, 6, 7]);
});

test('control: a black block of a tenth of the frame (a stripe or a square) and a twentieth (a square) are caught', () => {
  for (const pct of [10, 20]) { const fr = noisy(14); for (let p = 0; p < Math.floor(W * H * pct / 100); p++) fr[6][p] = 0; assert.deepEqual(at(fr), [6], `stripe ${pct} %`); }
  { const fr = noisy(14), s = Math.round(Math.sqrt(W * H * 0.05)); for (let y = 60; y < 60 + s; y++) for (let x = 30; x < 30 + s; x++) fr[12][y * W + x] = 0; assert.deepEqual(at(fr), [12], 'a twentieth on the frame before the last (a pop only)'); }
  for (const pct of [5, 10]) { const fr = noisy(14), s = Math.round(Math.sqrt(W * H * pct / 100)); for (let y = 60; y < 60 + s; y++) for (let x = 30; x < 30 + s; x++) fr[6][y * W + x] = 0; assert.deepEqual(at(fr), [6], `square ${pct} %`); }
});

test('the Mac Pro\'s real f1423 (SH200, the puff NaN) is caught, its neighbours are clean; without it the run is clean', () => {
  const b = fs.readFileSync(new URL('../fixtures/framecheck/pro-f1416-1428.gray', import.meta.url)), fr = [];
  for (let i = 0; i < b.length / (W * H); i++) fr.push(b.subarray(i * W * H, (i + 1) * W * H));
  assert.deepEqual(at(fr).map(f => f + 1416), [1423]);
  const fixed = fr.slice(); fixed[7] = fr[6]; assert.deepEqual(at(fixed), [], 'f1423 replaced by f1422');
});

// the guard: a discard on NaN/Inf, before the line that writes the fragment (the GPU behaviour: stick-fx-nan.test.mjs)
const guarded = src => { const g = src.search(/if \(any\(isnan\(c\)\) \|\| isnan\(a\) \|\| any\(isinf\(c\)\)\) discard;/), w = src.indexOf('gl_FragColor = vec4(c, a);'); return g >= 0 && w > g; };
test('the puff shader drops a NaN fragment before it writes it; control: without its guard it fails the check', () => {
  assert.ok(guarded(puffMaterial().fragmentShader));
  assert.equal(guarded(puffMaterial().fragmentShader.replace(/\n\s*if \(any\(isnan[^\n]*/, '')), false);
});
