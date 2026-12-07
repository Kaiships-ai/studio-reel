// Place, Light and Effects tabs of the studio (prototype panels): pure edits of one act of film.json (applyWorld, also run by
// tools/run/studio.mjs POST /api/world) and the three panels (render). Nothing here touches the DOM but the html it returns.
// acts[i].place = the set (kit/sets/worlds.js: a world of kit/templates/worlds.js, or a place module of kit/sets/places/.
// acts[i].light = look / light / grade / haze, written from acts[i].lightBase + acts[i].lightEdit { preset, night }.
// acts[i].effects = the kit effects of the moment (kit/fx kinds).
import { applyEdits } from '../engine/camedit.js';
import { projUV } from '../engine/camproj.js';
import { human } from './names.js';
export const LIGHTS = [   // [id, tint of the sun, lit, shade, background, haze colour, power k, exp k, sat k]
  ['sun',    [1, 0.95, 0.8],  [1.15, 1.02, 0.85], [0.6, 0.55, 0.78], null, null,           1.3, 1.05, 1.1],
  ['warm',   [1, 0.8, 0.5],   [1.14, 0.96, 0.76], [0.55, 0.5, 0.74], [0.9, 0.72, 0.55], [1, 0.8, 0.58], 1, 1, 1.1],
  ['sunset', [1, 0.5, 0.28],  [1.18, 0.84, 0.58], [0.5, 0.4, 0.7],   [0.95, 0.5, 0.4], [1, 0.58, 0.4], 0.9, 0.97, 1.3],
  ['cool',   [0.8, 0.9, 1],   [0.88, 1, 1.12],    [0.5, 0.6, 0.85], [0.6, 0.75, 0.95], [0.75, 0.85, 1], 0.9, 1, 0.85],
  ['night',  [0.5, 0.6, 1],   [0.45, 0.52, 0.9],  [0.25, 0.3, 0.6], [0.1, 0.13, 0.3], [0.15, 0.2, 0.4], 0.3, 0.85, 0.75],
  ['storm',  [0.7, 0.72, 0.8],[0.7, 0.72, 0.8],   [0.4, 0.42, 0.55], [0.4, 0.42, 0.5], [0.5, 0.52, 0.6], 0.5, 0.95, 0.6],
  ['dream',  [1, 0.85, 0.95], [1.1, 1, 1.1],      [0.7, 0.62, 0.85], [0.85, 0.75, 0.95], [0.95, 0.85, 1], 1, 1.08, 1.25],
  ['old',    [1, 0.88, 0.65], [1.05, 0.95, 0.78], [0.5, 0.45, 0.4], [0.6, 0.52, 0.42], [0.8, 0.7, 0.55], 0.95, 1, 0.55],
];
export const TIMES = [['morning', 'cool'], ['noon', 'sun'], ['sunset', 'sunset'], ['night', 'night']];   // time of day = a light preset
const NIGHT = LIGHTS.find(l => l[0] === 'night');
export const FX_KINDS = ['dust', 'smoke'];   // kit/fx kinds an effect can be added as; speedlines / cones / vision are kept, timed and removed
const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), mul = (a, b) => a.map((v, i) => v * b[i]);
function tint(L, k, up) {   // base light + one preset (row of LIGHTS) at strength k (0..1)
  const [, sunC, lit, shade, bg, haze, pw, ex, sat] = up, l = L.light.light, g = L.light.grade, h = L.light.haze;
  l.sun = lerp(l.sun, mul(l.sun, sunC), k); l.lit = lerp(l.lit, mul(l.lit, lit).map(v => Math.min(1.4, v)), k); l.shade = lerp(l.shade, mul(l.shade, shade), k);
  l.power *= 1 + (pw - 1) * k; l.hemi *= 1 + (pw - 1) * k * 0.5; if (bg) l.background = lerp(l.background, bg, k);
  g.exp *= 1 + (ex - 1) * k; g.sat *= 1 + (sat - 1) * k; if (haze && h) h.color = lerp(h.color, haze, k);
}
const r3 = o => JSON.parse(JSON.stringify(o), (k, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
// write the light of act A from its base: lightBase (the light as the film first had it) + lightEdit
export function setLight(A, { preset, night }) {
  A.lightBase ||= structuredClone({ light: A.light });
  const L = structuredClone(A.lightBase), p = LIGHTS.find(l => l[0] === preset);
  if (preset && !p) throw new Error(`no light "${preset}"`);
  if (p) tint(L, 1, p); if (night > 0) tint(L, Math.min(1, night), NIGHT);
  A.light = r3(L.light); A.lightEdit = { ...(preset ? { preset } : {}), ...(night > 0 ? { night } : {}) };
  if (!preset && !(night > 0)) { A.light = A.lightBase.light; delete A.lightBase; delete A.lightEdit; }
}
// where a new effect starts at frame f: at the selected person's feet when the shot has them in frame, else under the
// shot's focus (the subject the camera holds); on the floor, or at the person's chest or the focus height when the floor is below the frame; with no hand camera, the middle of the people on the stage (cast.at = [x, y] metres, effects.at = [x, y, z])
const inFrame = (cam, p) => { const uv = cam && projUV(cam, p, 9 / 16); return !!uv && uv[0] > 0.08 && uv[0] < 0.92 && uv[1] > 0.08 && uv[1] < 0.92; };
function fxAt(A, who, f) {
  const cast = A.people?.cast || {}, p = cast[who]?.at, all = Object.values(cast).map(c => c.at).filter(Boolean), rows = A.camera?.direct?.length ? applyEdits(A.camera.direct, A.camera.edit) : null;
  const row = rows && rows.reduce((b, r) => Math.abs(r.at.f - f) < Math.abs(b.at.f - f) ? r : b), cam = row?.cam;
  const low = (x, y, z) => !cam || inFrame(cam, [x, y, 0.05]) ? [x, y, 0.05] : [x, y, z];
  if (p && (!cam || inFrame(cam, [p[0], p[1], 1]))) return low(p[0], p[1], 1);
  if (cam?.focus) return low(+cam.focus[0].toFixed(2), +cam.focus[1].toFixed(2), +cam.focus[2].toFixed(2));
  if (!all.length) return [0, 0, 0.05];
  return [+(all.reduce((s, a) => s + a[0], 0) / all.length).toFixed(2), +(all.reduce((s, a) => s + a[1], 0) / all.length).toFixed(2), 0.05];
}
export function applyWorld(F, e) {
  const A = F.acts[e.act]; if (!A) throw new Error(`no act ${e.act}`);
  const acts = e.all ? F.acts : [A];
  if (e.kind === 'light') { if (!Number.isFinite(e.night ?? 0)) throw new Error('night'); for (const B of acts) setLight(B, { preset: e.preset ?? null, night: e.night ?? 0 }); }
  else if (e.kind === 'place') {
    const p = e.place, w = A.place.setOpts?.world;
    A.place.setModule = '/styles/stick-man/kit/sets/worlds.js';
    if (p.place) A.place.setOpts = { world: w, place: { ...p.place, id: p.id, module: `/styles/stick-man/kit/sets/places/${p.id}.js` } }, A.place.set = `world-${p.id}`;
    else A.place.setOpts = { world: p.world }, A.place.set = `world-${p.world}`;
  } else if (e.kind === 'fxAdd') {
    if (!FX_KINDS.includes(e.fx)) throw new Error(`effect kind ${e.fx}`);
    const n = `${e.fx}_${e.f}`, [f0, f1] = A.frames, at = fxAt(A, e.who, e.f);
    if (e.f < f0 || e.f > f1) throw new Error('frame outside act');
    (A.effects ||= {})[n] = e.fx === 'dust' ? { kind: 'dust', at, f: e.f, R: 1.2, r0: 0.1, r1: 0.4, n: 12, life: 30, seed: e.f % 97 } : { kind: 'smoke', at, size: 0.5, count: 10, color: [0.82, 0.74, 0.62], life: 1.5, rise: 0.25, spread: 1.4 };
    // smoke (kit/fx/physfx.js MAKE.smoke) is drawn from its keyed t0 (engine/verbs_fx.js `fire` -> keyTracks 't0'): without this beat t0 is null and it never shows. dust reads its own f.
    if (e.fx === 'smoke' && !(A.beats ||= []).some(b => b.who === n && b.do === 'fire' && b.f === e.f)) A.beats.push({ who: n, do: 'fire', f: e.f });
  } else if (e.kind === 'fxDel') { if (!A.effects?.[e.name]) throw new Error(`no effect ${e.name}`); delete A.effects[e.name]; if (!Object.keys(A.effects).length) delete A.effects; if (A.beats) A.beats = A.beats.filter(b => !(b.who === e.name && b.do === 'fire')); }
  else if (e.kind === 'fxMove') {   // the effect starts d frames later (earlier if d < 0): its f, or from / to and the keys that hold them
    const o = A.effects?.[e.name]; if (!o) throw new Error(`no effect ${e.name}`); const d = Math.round(e.d);
    for (const k of ['f', 'from', 'to', 'strike']) if (typeof o[k] === 'number') o[k] += d;
    if (o.spans) o.spans = o.spans.map(s => s.map(v => v + d));
    for (const b of A.beats || []) if (b.who === e.name && b.do === 'fire') { if (typeof b.f === 'number') b.f += d; else b.offset = (b.offset ?? -2) + d; }
  } else throw new Error(`unknown edit ${e.kind}`);
  return e.all ? 'all' : e.act;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chip = (on, a, v, label, extra = '') => `<button class="ch ${on ? 'on' : ''}" data-a="${a}" data-v="${esc(v)}" ${extra}>${esc(label)}</button>`;
// ctx: { t, FJ, act, moms (moment numbers of the act), PL: { worlds: [], places: [{ id, name }] }, fmt, FPS, f }
export function render(tab, ctx) {
  const { t, FJ, act, f } = ctx, A = FJ.acts[act];
  if (tab === 'Light') { const E = A.lightEdit || {}, night = Math.round((E.night || 0) * 100);
    return `<div class="chips" style="margin-top:12px">${chip(!ctx.all, 'lscope', '0', t('light.scope.moment'))}${chip(ctx.all, 'lscope', '1', t('light.scope.film'))}</div>
    <div class="grid2" style="margin-top:12px">${LIGHTS.map(l => `<button class="tile ${E.preset === l[0] ? 'on' : ''}" data-a="light" data-v="${l[0]}"><div class="im" style="background:linear-gradient(135deg,rgb(${l[3].map(v => Math.round(Math.min(1, v) * 255))}),rgb(${l[2].map(v => Math.round(Math.min(1, v) * 200))}))"></div><div class="nm">${t('light.' + l[0])}</div><div class="sb">${t('light.' + l[0] + '.sub')}</div></button>`).join('')}</div>
    <div class="gh">${t('light.daynight')}</div><input class="rng" id="nightRng" type="range" min="0" max="100" value="${night}" data-a="night">
    <div class="chips" style="margin-top:8px">${chip(!E.preset && !E.night, 'light', '', t('light.reset'))}</div>
    <div class="keep">${t('light.keep')}</div>`; }
  if (tab === 'Place') { const cur = A.place.set, name = A.place.setOpts?.place?.name || human(A.place.setOpts?.world);
    return `<p class="hint">${t('place.hint', { act: esc(name), moments: ctx.moms.join(', ') })}</p>
    <div class="gh">${t('place.place')}</div><div class="grid2">${ctx.PL.worlds.map(w => chip(cur === `world-${w}`, 'place', 'w:' + w, t('place.' + w))).join('')}${ctx.PL.places.map(p => chip(cur === `world-${p.id}`, 'place', 'p:' + p.id, p.name)).join('')}</div>
    <div class="gh">${t('place.time')}</div><div class="chips">${TIMES.map(([n, pr]) => chip(A.lightEdit?.preset === pr, 'light', pr, t('place.time.' + n))).join('')}</div>
    <div class="keep">${t('place.keep')}</div>`; }
  const fx = Object.entries(A.effects || {}), at = o => typeof o.f === 'number' ? o.f : typeof o.from === 'number' ? o.from : null;
  return `<p class="hint">${t('fx.hint')}</p>
  <div class="gh">${t('fx.add', { time: ctx.fmt(f / ctx.FPS) })}</div><div class="grid2">${FX_KINDS.map(k => chip(false, 'fxadd', k, '＋ ' + t('fx.' + k))).join('')}</div>
  <div class="gh">${t('fx.here', { n: fx.length })}</div><div class="chips" style="flex-direction:column;align-items:stretch">${fx.map(([n, o]) => `<div class="prow" style="margin:4px 0;display:flex;gap:6px;align-items:center"><span style="flex:1" data-raw>${esc(human(o.kind))} · ${at(o) != null ? ctx.fmt(at(o) / ctx.FPS) : t('fx.auto')}</span>${at(o) != null ? `<button class="ch" data-a="fxmove" data-v="${esc(n)}|-6" title="${t('fx.earlier')}">‹</button><button class="ch" data-a="fxmove" data-v="${esc(n)}|6" title="${t('fx.later')}">›</button>` : ''}<button class="ch" data-a="fxdel" data-v="${esc(n)}">✕</button></div>`).join('') || `<span class="hint">${t('fx.none')}</span>`}</div>
  <div class="keep">${t('fx.keep')}</div>`;
}
