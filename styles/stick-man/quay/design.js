// The Quầy's Thiết kế: every control is read from inspect(look, CATALOG) (engine/figure/inspect.js), none is written here.
//   controls(I)            one control per number and colour param the Look can change: the body's (plan.js BODY_PARAMS) and
//                          each worn part's (an enum is a tile of the Tủ, not a control); [{ id, group, label, kind, min, max,
//                          def, value, cost, live }] in the units the page shows (a body size in %, a ramp from 0 to 100)
//   patchOf(c, ui)         the Look patch that sets control c to the shown value ui
//   clampTyped(c, raw)     a typed value in range: { ui, note } (note: the one line that says it was clamped, or null)
//   presets(cat, start)    the catalog's cast Looks to start a design from, the start first: [{ id, label, look }]
//   replacePatch(cur, L)   the patch that turns Look cur into L (every field cur has and L does not, taken out)
// A control's kind: 'size' a number, 'ramp' a colour between its param's two swatches (0 is the param's own colour, the
// default), 'well' a colour with no swatches (a colour picker).
const ROUND = 1e4, r4 = x => Math.round(x * ROUND) / ROUND;
const hexOf = rgb => '#' + rgb.map(c => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0')).join('');
const rgbOfHex = h => [1, 3, 5].map(i => parseInt(h.replace(/^#?/, '#').slice(i, i + 2), 16) / 255);
// a colour value as three numbers (a hex form's channels, an rgb form's as stored) and back in the param's form
const toRgb = (form, v) => (form === 'rgb' ? v : rgbOfHex(v));
const fromRgb = (form, c) => (form === 'rgb' ? c.map(r4) : form === 'hex' ? hexOf(c) : hexOf(c).slice(1));
const lerp = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
// a colour well's '#rrggbb' and a value: an rgb param is linear (engine/look.js lin), so it goes through the sRGB curve; a
// hex param is sRGB already
const srgb = x => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055), linear = x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const cssHex = (form, v) => hexOf(form === 'rgb' ? v.map(srgb) : toRgb(form, v));
const ofCss = (form, h) => fromRgb(form, form === 'rgb' ? rgbOfHex(h).map(linear) : rgbOfHex(h));

const SIZE = 100;   // a body size shown in %
const label = (q, part) => (part ? `${q.label} ${part.toLowerCase()}` : q.label);

function control(at, q, part) {
  const id = `${at}.${q.name}`, base = { id, at, name: q.name, form: q.form, label: label(q, part), cost: q.cost, live: q.cost === 'live' };
  if (q.kind === 'number') {
    const k = at === 'body' ? SIZE : 1;
    return { ...base, kind: 'size', k, min: Math.round(q.min * k), max: Math.round(q.max * k), def: Math.round(q.default * k), value: Math.round((q.value ?? q.default) * k), group: at === 'body' ? 'Thân' : part };
  }
  if (q.swatches?.length === 2) {
    const [a, b] = q.swatches.map(s => toRgb(q.form, s)), v = q.value;
    // where the ramp stands: 0 on the param's own colour, else the ramp's nearest point (a Look saved from this page lands
    // on the value it was dragged to)
    let ui = 0;
    if (v != null && JSON.stringify(v) !== JSON.stringify(q.default)) {
      const c = toRgb(q.form, v), d = b.map((x, i) => x - a[i]), t = d.reduce((s, x, i) => s + x * (c[i] - a[i]), 0) / d.reduce((s, x) => s + x * x, 0);
      ui = Math.max(1, Math.min(100, 1 + Math.round(Math.max(0, Math.min(1, t)) * 99)));
    }
    return { ...base, kind: 'ramp', min: 0, max: 100, def: 0, value: ui, ramp: [a, b], own: q.default, group: 'Màu' };
  }
  return { ...base, kind: 'well', value: q.value == null ? null : cssHex(q.form, q.value), own: q.default, group: 'Màu' };
}

const GROUP_ORDER = g => (g === 'Thân' ? 0 : g === 'Màu' ? 2 : 1);
export function controls(I) {
  const body = I.body.map(q => control('body', q)), parts = I.slots.flatMap(s => s.params.filter(q => q.kind === 'number' || q.kind === 'colour').map(q => control(s.slot, q, s.label)));
  const all = [...body.filter(c => c.kind === 'size'), ...parts, ...body.filter(c => c.kind !== 'size')];
  return all.map((c, i) => [c, i]).sort(([a, i], [b, j]) => GROUP_ORDER(a.group) - GROUP_ORDER(b.group) || i - j).map(([c]) => ({ ...c, readOnly: I.readOnly }));
}

// the value a control's patch writes: a size at its default and a ramp at 0 take the field out (the figure's own)
function valueAt(c, ui) {
  if (c.kind === 'size') return c.at !== 'body' ? ui : ui === c.def ? null : ui / c.k;
  if (c.kind === 'ramp') return ui === 0 ? c.own : fromRgb(c.form, lerp(c.ramp[0], c.ramp[1], (ui - 1) / 99));
  return ofCss(c.form, ui);
}
export function patchOf(c, ui) {
  const v = valueAt(c, ui);
  return c.at === 'body' ? { body: { [c.name]: v } } : { parts: { [c.at]: { params: { [c.name]: v } } } };
}

export function clampTyped(c, raw) {
  const s = String(raw ?? '').trim(), n = s === '' ? NaN : Number(s);
  if (!Number.isFinite(n)) return { ui: c.value, note: `Đã giữ ${c.value}: «${s || '(trống)'}» không phải số, ${c.label} nhận ${c.min} đến ${c.max}.` };
  const ui = Math.min(c.max, Math.max(c.min, Math.round(n)));
  return { ui, note: n >= c.min && n <= c.max ? null : `Đã kẹp: gõ ${s}, ${c.label} chỉ nhận ${c.min} đến ${c.max}, nên lấy ${ui}.` };
}

export const presets = (cat, start) => [{ id: 'start', label: 'Mặc định', look: start }, ...Object.entries(cat.cast).filter(([, L]) => !L.opaque).map(([id, look]) => ({ id, label: id, look }))];

const nulls = o => Object.fromEntries(Object.keys(o ?? {}).map(k => [k, null]));
export const replacePatch = (cur, L) => ({ name: L.name ?? null, body: { ...nulls(cur.body), ...L.body }, parts: { ...nulls(cur.parts), ...L.parts }, layers: L.layers ?? [] });

// ---------------------------------------------------------------- the panel (quay/closet.js draws it in the Quầy's right pane)
const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const cssOf = c => { const v = lerp(c.ramp[0], c.ramp[1], (c.value - 1) / 99); return hexOf(c.form === 'rgb' ? v.map(srgb) : v); };
const swatch = c => (c.kind === 'ramp' && c.value ? `<span class="swd" style="background:${cssOf(c)}"></span>` : '');
const costTag = c => (c.live ? '<span class="cost">đổi ngay</span>' : '<span class="cost rel">áp khi thả</span>');
const hint = c => (c.kind === 'ramp' ? '0 = màu riêng của món, như hôm nay.' : c.kind === 'well' ? (c.value == null ? 'Chưa đặt: món giữ màu riêng.' : 'Bấm ô màu để chọn.') : c.live ? 'Kéo là nhân vật đổi từng khung.' : 'Kéo rồi thả chuột: nhân vật và đồ mặc lại cho vừa.');

//   S: { off (no figure or read-only), note: { id, text }, busy }
export function designHtml(ctrls, S, presetList) {
  const off = S.off || !!S.busy, rows = [];
  let g0 = null;
  for (const c of ctrls) {
    if (c.group !== g0) { g0 = c.group; rows.push(`<div class="gh2">${esc(c.group)}</div>`); }
    const dis = off || c.readOnly ? 'disabled' : '', note = S.note?.id === c.id ? S.note.text : null;
    const input = c.kind === 'well' ? `<input type="color" data-well="${esc(c.id)}" value="${esc(c.value ?? '#000000')}" ${dis} aria-label="${esc(c.label)}"><span></span>`
      : `<input type="range" min="${c.min}" max="${c.max}" step="1" value="${c.value}" data-sl="${esc(c.id)}" ${dis} aria-label="${esc(c.label)}"><input class="num${note ? ' bad' : ''}" inputmode="numeric" data-num="${esc(c.id)}" value="${c.value}" ${dis} aria-label="${esc(c.label)}, gõ số">`;
    rows.push(`<label class="sl" data-ctl="${esc(c.id)}"><span>${esc(c.label)}${costTag(c)}${swatch(c)}</span>${input}</label>${note ? `<div class="hl clampnote" role="status">${esc(note)}</div>` : `<div class="hl">${esc(hint(c))}</div>`}`);
  }
  const lock = S.readOnly ? '<div class="why"><b>Chỉ xem.</b> Look này có món chưa gắn thẻ, nên các thanh chỉ hiện số, không kéo được.</div>' : S.empty ? '<div class="why">Chưa có nhân vật. Chọn một dáng ở bên trái, các thanh sẽ mở.</div>' : '';
  const pre = presetList.map(p => `<button class="btn" data-pre="${esc(p.id)}" ${off || S.readOnly ? 'disabled' : ''}>${esc(p.label)}</button>`).join('');
  return `<div class="pnote">Thanh <b>đổi ngay</b> đổi nhân vật từng khung khi kéo; thanh <b>áp khi thả</b> áp khi thả chuột.</div>${lock}
    <div class="gh2" style="margin-top:12px">Mẫu có sẵn · ${presetList.length}</div><div class="pres">${pre}</div>${rows.join('')}
    <div class="gh2">Look</div><div class="pres"><button class="btn" data-save ${S.empty ? 'disabled' : ''}>Lưu Look JSON</button><label class="btn file${off ? ' dis' : ''}">Mở Look JSON<input type="file" accept=".json,application/json" data-open hidden ${off ? 'disabled' : ''}></label></div>`;
}
