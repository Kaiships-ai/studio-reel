// framecheck (styles/stick-man/tools/gates/framecheck.mjs) on tiny synthetic clips: a fade and a hard cut are clean, a black
// frame and a one/two-frame pop fail. And the smoke puff shader (kit/fx/allout-smoke.js) drops a NaN fragment itself, before
// it writes the colour (02/12: the Mac Pro's GPU turned a NaN puff into black blocks at f1423 and f1789).
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }) }) };
const { frameFaults, W, H } = await import('../../styles/stick-man/tools/gates/framecheck.mjs');
const { puffMaterial } = await import('../../styles/stick-man/kit/fx/allout-smoke.js');

const flat = v => new Uint8Array(W * H).fill(v);
const fade = n => Array.from({ length: n }, (_, i) => flat(100 + i * 2));
const kinds = fr => frameFaults(fr).map(b => `${b.f}:${b.kind}`);

test('a fade and a hard cut are clean', () => {
  assert.deepEqual(kinds(fade(12)), []);
  const cut = [...fade(6), ...Array.from({ length: 6 }, () => flat(30))];
  assert.deepEqual(kinds(cut), []);
});

test('control: a black frame fails', () => {
  const fr = fade(12); fr[5] = flat(10);
  assert.ok(kinds(fr).includes('5:black'), kinds(fr).join());
});

test('control: a one-frame pop and a two-frame pop fail', () => {
  const one = fade(12); one[5] = flat(220);
  assert.ok(kinds(one).includes('5:pop1'), kinds(one).join());
  const two = fade(12); two[5] = flat(220); two[6] = flat(220);
  assert.ok(kinds(two).includes('5:pop2'), kinds(two).join());
});

// the guard: a discard on NaN/Inf, before the line that writes the fragment
const guarded = src => { const g = src.search(/if \(any\(isnan\(c\)\) \|\| isnan\(a\) \|\| any\(isinf\(c\)\)\) discard;/), w = src.indexOf('gl_FragColor = vec4(c, a);'); return g >= 0 && w > g; };

test('the puff shader drops a NaN fragment before it writes it', () => {
  assert.ok(guarded(puffMaterial().fragmentShader));
});

test('control: the shader without its guard fails the check', () => {
  const bare = puffMaterial().fragmentShader.replace(/\n\s*if \(any\(isnan[^\n]*/, '');
  assert.equal(guarded(bare), false);
});
