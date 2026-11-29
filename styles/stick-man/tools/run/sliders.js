// The figure view's sliders (lookbench.html ?view=figure) and the drag a perf run plays on them (lookbench.mjs perf-slider):
// one table the page, the perf run and node read, so a drag's plans are checked without a GPU (test/unit/stick-bench-sliders.test.mjs).
// Each slider is a value the Look's field takes (100 % and 0 leave the field out: the figure's own), its cost read from the
// catalog and the plan: a slider of cost live moves the figure on every drag frame, one of cost figure on release.
import * as THREE from 'three';
import { BODY_PARAMS, bodyCost } from '#engine/figure/plan.js';

// the figure the view starts on: a grey shirt and a toon hair
export const benchLook = style => ({ name: 'bench', body: { shirt: [0.62, 0.62, 0.66] }, parts: { hair: { part: 'toonHair', params: { style: style || 'side' } } } });

const rgbOf = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b].map(x => Math.round(x * 1e4) / 1e4); };
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) + (parseInt(b.slice(i, i + 2), 16) - parseInt(a.slice(i, i + 2), 16)) * t).toString(16).padStart(2, '0')).join('');
const RAMP = ['#3b2516', '#6b3f1f', '#a0522d', '#c8a165', '#b9b6b0'], ramp = v => { const t = (v - 1) / 99 * (RAMP.length - 1), i = Math.min(RAMP.length - 2, Math.floor(t)); return mix(RAMP[i], RAMP[i + 1], t - i); };
// a size slider in %, its label and range the body's (plan.js BODY_PARAMS, what the Quầy's Thiết kế draws too)
const size = k => ({ n: BODY_PARAMS[k].label, min: Math.round(BODY_PARAMS[k].min * 100), max: Math.round(BODY_PARAMS[k].max * 100),
  get: L => Math.round((L.body[k] ?? 1) * 100), patch: v => ({ body: { [k]: v === 100 ? null : v / 100 } }), cost: L => bodyCost(k, L) });

export const sliders = cat => [
  { k: 'cao', h: 'Cả người cao lên hay thấp xuống.', ...size('scale') },
  { k: 'rong', h: 'Vai và bụng to ra hay nhỏ lại.', ...size('girth') },
  { k: 'dau', h: 'Đầu to trông trẻ hơn.', ...size('headScale') },
  { k: 'mau', n: 'Màu tóc', min: 0, max: 100, h: '0 = màu của kiểu tóc như hôm nay.', patch: v => ({ parts: { hair: { params: { col: v ? rgbOf(ramp(v)) : null } } } }), cost: L => (L.parts.hair?.part === 'toonHair' ? cat.parts.toonHair.params.col.cost : null) },
  { k: 'da', n: 'Màu da', min: 0, max: 100, h: '0 = màu da như hôm nay.', patch: v => ({ body: { skin: v ? rgbOf(mix('#f3dcc4', '#8a5a3b', v / 100)) : null } }), cost: L => bodyCost('skin', L) },
];

// where a slider stands on a Look: a size reads it; a colour shows where it was dragged to (at), 0 when the Look has no colour of its own there
export const valueOf = (s, L, at) => (s.get ? s.get(L) : (s.k === 'mau' ? L.parts.hair?.params?.col : L.body.skin) == null ? 0 : at[s.k] ?? 0);

// the sliders perf-slider drags
export const PERF_SLIDERS = ['mau', 'da', 'dau'];

// n drag frames from the value a slider stands at: one step a frame, back at either end, as a range input's events come (each
// a new value: the browser sends none while the thumb stays put, and the same value again would plan no work)
export function drag(s, from, n) {
  const span = s.max - s.min, P = 2 * span;
  return Array.from({ length: n }, (_, i) => { const q = (((from - s.min + i + 1) % P) + P) % P; return s.min + (q <= span ? q : P - q); });
}
