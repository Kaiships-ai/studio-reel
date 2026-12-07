// tier: heavy (~15 s)
// perf-slider (tools/run/lookbench.mjs) plays drag frames on the figure view's sliders and stops on any frame that is not a
// live apply. The frames come from tools/run/sliders.js drag, the table the page reads too, so here, without a GPU, every frame
// it plays on the bench's figure (afro, and girl: the most map pixels) plans live work and the figure ends as a fresh build of
// its Look. At 69cf4769 the sweep rounded 300 even steps over 1..100, sent 2 twice, and the second planned nothing ("mau: none").
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, hashFigure, recordingDocument, stickBuilder } from './look-fingerprint.mjs';
import { POSE } from './hair-swap.mjs';

globalThis.document = recordingDocument();
const S_ = p => import(pathToFileURL(join(ROOT, 'styles/stick-man', p)).href);
(await S_('tools/gates/cordjump.mjs')).serveRoot();   // the hoodie's .glb
await S_('kit/cast/wardrobe.js');
const { CATALOG } = await S_('kit/cast/catalog.js'), { createFigure } = await S_('engine/figure.js'), { specOf } = await S_('kit/cast/legacy.js');
const { benchLook, sliders, valueOf, drag, PERF_SLIDERS } = await S_('tools/run/sliders.js');
const stick = await stickBuilder(), SLIDERS = sliders(CATALOG), slider = k => SLIDERS.find(s => s.k === k);

test('a drag steps one value a frame from where the slider stands, never the same value twice in a row, and turns at either end', () => {
  for (const s of SLIDERS) for (const from of [s.min, s.max, Math.round((s.min + s.max) / 2)]) {
    const vs = drag(s, from, 4 * (s.max - s.min));
    assert.ok(vs.every((v, i) => Math.abs(v - (i ? vs[i - 1] : from)) === 1), `${s.k} from ${from}: one step a frame`);
    assert.ok(vs.every(v => v >= s.min && v <= s.max), `${s.k} from ${from}: inside its range`);
    assert.ok(vs.includes(s.min) && vs.includes(s.max), `${s.k} from ${from}: reaches both ends`);
  }
});

// perf-slider's 300 frames a slider, but the hair colour's first 12 (each paints the hair maps again: seconds in node; its way
// back to the style's own colour at 0 is a live step in stick-parts-contract)
const FRAMES = k => (k === 'mau' ? 12 : 300);
test('the drag frames perf-slider plays on the bench figure each plan live work, and the figure ends as a fresh build', () => {
  for (const hair of ['afro', 'girl']) {
    const fig = createFigure(benchLook(hair), CATALOG), at = { mau: 0, da: 0 };
    for (const k of PERF_SLIDERS) {
      const s = slider(k), vs = drag(s, valueOf(s, fig.look, at), FRAMES(k));
      for (const v of vs) {
        at[k] = v; const r = fig.apply(s.patch(v));
        assert.ok(r.ok && r.plan.cost === 'live', `${hair} ${k} at ${v}: ${r.error || r.plan.cost}`);
      }
    }
    fig.S.pose2(POSE); const S = stick(specOf(fig.look, CATALOG)); S.pose2(POSE);
    assert.equal(hashFigure(fig.S).hash, hashFigure(S).hash, `${hair}: the dragged figure equals a fresh build of its Look`);
    fig.dispose();
  }
});

test('control: the same value twice plans nothing, so a drag that repeats one stops perf-slider (69cf4769\'s sweep)', () => {
  const fig = createFigure(benchLook('afro'), CATALOG), s = slider('mau');
  const sweep = i => Math.round(1 + 99 * 2 * i / 300);
  assert.equal(sweep(1), sweep(2), '69cf4769\'s sweep sent 2 twice');
  assert.equal(fig.apply(s.patch(sweep(1))).plan.cost, 'live');
  assert.equal(fig.apply(s.patch(sweep(2))).plan.cost, 'none');
  fig.dispose();
});
