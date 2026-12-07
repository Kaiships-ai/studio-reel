// The People and Things tabs (the approved prototype's panels): who plays the role, Outfit (whole film), Acting at the selected
// word, Position; and the act's Things. Every choice comes from the kit (catalog specs, wardrobe palettes, motion-lib clips, prop
// catalog). Edits mutate the shared FJ in place (the engine's act definitions share its objects), rebuild the act, and POST
// /api/people (tools/run/studio.mjs). ctx = { FJ, FILM, FPS, t, tx, WORDS, fNow, actAt, reel, sync, snap, rollback, undoable, toast, render, chips }.
import { human } from './names.js';
let KIT = null;
export async function loadKit() {
  if (KIT) return KIT;
  const [{ CATALOG }, { PALETTE_ORDER }, { CLIPS }, { propNames }] = await Promise.all([import('#kit/cast/catalog.js'), import('#kit/cast/wardrobe.js'), import('#motion-lib/index.js'), import('#kit/props/catalog.js')]);
  const clips = Object.keys(CLIPS).filter(n => /^(Gest|React)_/.test(n) && !/Sit/.test(n) && (CLIPS[n].adult || CLIPS[n]['*']));
  return KIT = { specs: Object.keys(CATALOG.specs).filter(n => !/^PANTRY/.test(n)).slice(0, 12), outfits: [...PALETTE_ORDER.slice(0, 6).map(p => `sweater:${p}`), 'shirt:work', 'job:office'], clips, props: propNames().filter(n => n.startsWith('bulls/')) };
}
const cast = (ctx, a) => ctx.FJ.acts[a].people?.cast || {};
export const whoNow = (S, ctx) => { const a = ctx.actAt(ctx.fNow()), c = cast(ctx, a); return S.sel?.k === 'person' && c[S.sel.p] ? S.sel.p : (c.you ? 'you' : Object.keys(c)[0]); };
const wordNow = ctx => { const T = ctx.S.t; let i = ctx.WORDS.findLastIndex(w => w[1] <= T + 1e-6); return ctx.WORDS[Math.max(0, i)]; };

export function render(S, ctx) {
  ctx.S = S; const { t } = ctx, K = KIT, a = ctx.actAt(ctx.fNow());
  if (!K) return `<p class="hint">${t('people.loading')}</p>`;
  if (S.tab === 'Things') return things(S, ctx, a);
  const c = cast(ctx, a), who = whoNow(S, ctx);
  if (!who) return `<p class="hint">${t('people.none')}</p>`;
  const spec = c[who].spec, cos = c[who].costume ? c[who].costume[0] : null, w = wordNow(ctx), f = Math.round(w[1] * ctx.FPS), cur = actingAt(ctx, a, who, f);
  const names = Object.keys(c).map(k => `<button class="ch ${k === who ? 'on' : ''}" data-a="p-pick" data-v="${k}" data-raw>${human(c[k].spec)}</button>`).join('');
  const tile = (arr, on, act) => `<div class="grid2">${arr.map(o => `<button class="tile ${o === on ? 'on' : ''}" data-a="${act}" data-v="${o}"><div class="nm" data-raw>${o ? human(o) : t('people.outfitNone')}</div><div class="sb">${o === on ? t('people.current') : '&nbsp;'}</div></button>`).join('')}</div>`;
  const inActs = ctx.FJ.acts.filter((_, i) => cast(ctx, i)[who]).length;
  return `<div class="gh">${t('people.pick')}</div><div class="chips">${names}</div>
  <div class="pcard"><span class="av" data-raw>${human(spec)[0]}</span><div><b data-raw>${human(spec)}</b><p>${t('people.cardInfo', { n: inActs, total: ctx.FJ.acts.length })}</p></div></div>
  <div class="gh">${t('people.who')} <small>${t('people.whoNote')}</small></div><div class="chips">${K.specs.map(n => `<button class="ch ${n === spec ? 'on' : ''}" data-a="p-spec" data-v="${n}" data-raw>${human(n)}</button>`).join('')}</div>
  <div class="gh">${t('people.outfit')} <small>${t('people.outfitNote')}</small></div>${tile(['', ...K.outfits], cos || '', 'p-outfit')}
  <div class="gh">${t('people.acting', { word: w[0] })} <small>${ctx.fmt(w[1])}</small></div><div class="chips">${K.clips.map(n => `<button class="ch ${cur === n ? 'on' : ''}" data-a="p-act" data-v="${n}" data-raw>${human(n)}</button>`).join('')}<button class="ch" data-a="p-act" data-v="">${t('people.actingDefault')}</button></div>
  <p class="note">${t('people.actingNote')}</p>
  <div class="gh">${t('people.position')} <small>${t('people.positionNote')}</small></div><div class="chips"><button class="ch ${S.drag ? 'on' : ''}" data-a="p-drag">✥ ${t('people.drag')}</button>${[['bull', 'people.faceBull'], ['camera', 'people.faceCamera']].map(([k, key]) => `<button class="ch ${c[who].facing === k ? 'on' : ''}" data-a="p-face" data-v="${k}">${t(key)}</button>`).join('')}</div>
  <div class="chips">${[['←', -1, 0], ['→', 1, 0], ['↑', 0, -1], ['↓', 0, 1]].map(([g, x, y]) => `<button class="ch" data-a="p-move" data-v="${x},${y}">${g}</button>`).join('')}</div>
  <div class="gh">${t('people.hide')}</div><div class="chips">${[['moment', 'people.hideMoment'], ['film', 'people.hideFilm']].map(([k, key]) => `<button class="ch ${hidden(ctx, who) === k ? 'on' : ''}" data-a="p-hide" data-v="${k}">${t(key)}</button>`).join('')}</div>`;
}
function things(S, ctx, a) {
  const { t } = ctx, K = KIT, T = ctx.FJ.acts[a].things || {};
  const rows = Object.entries(T).filter(([, v]) => v.prop).map(([id, v]) => `<div class="gh" data-raw>${human(id)} <small>${human(v.prop)}</small></div><div class="chips">${K.props.map(p => `<button class="ch ${p === v.prop ? 'on' : ''}" data-a="t-swap" data-v="${id}|${p}" data-raw>${human(p)}</button>`).join('')}<button class="ch" data-a="t-hide" data-v="${id}">${t('things.hide')}</button></div>`).join('');
  return `<p class="hint">${t('things.hint')}</p>${rows || `<p class="hint">${t('things.none')}</p>`}<p class="note">${t('things.positionSoon')}</p>`;
}
const actingAt = (ctx, a, who, f) => (ctx.FJ.acts[a].people.anim?.[who] || []).find(k => k.f === f && k.clip && k.studio !== undefined)?.clip ?? null;

const DEG = 180 / Math.PI, wrap = a => ((a + 540) % 360) - 180;
const hideBeats = (ctx, act) => (ctx.FJ.acts[act].beats || []).filter(b => b.studio === 'hide-moment' || b.studio === 'hide-film');
export function hidden(ctx, who) {
  const m = ctx.moment(), bs = [...ctx.FJ.acts.keys()].flatMap(a => hideBeats(ctx, a).filter(b => b.who === who));
  return bs.some(b => b.studio === 'hide-film') ? 'film' : bs.some(b => b.to === 0 && b.f >= m.f0 && b.f < m.f1) ? 'moment' : null;
}
export const hideOps = (ctx, who, scope) => {
  const m = ctx.moment(), ops = [];
  ctx.FJ.acts.forEach((A, a) => {
    if (!cast(ctx, a)[who]) return;
    const keep = (A.beats || []).filter(b => !(b.who === who && (b.studio === 'hide-film' || (scope !== 'film' && b.studio === 'hide-moment' && b.f >= m.f0 && b.f <= m.f1 && (b.f < m.f1 || b.to === 1))))), [a0, a1] = A.frames, add = [];
    if (scope === 'film') add.push({ do: 'set', who, key: 'show', f: a0, to: 0, dur: 0, studio: 'hide-film' });
    else if (scope === 'moment' && m.f0 <= a1 && m.f1 > a0) {
      add.push({ do: 'set', who, key: 'show', f: Math.max(m.f0, a0), to: 0, dur: 0, studio: 'hide-moment' });
      if (m.f1 <= a1) add.push({ do: 'set', who, key: 'show', f: m.f1, to: 1, dur: 0, studio: 'hide-moment' });
    }
    if (add.length || keep.length !== (A.beats || []).length) ops.push({ a, beats: [...keep, ...add] });
  });
  return ops;
};
const moveOps = (ctx, act, who, d) => {
  const sh = p => [+(p[0] + d[0]).toFixed(3), +(p[1] + d[1]).toFixed(3), ...p.slice(2)];
  const c = { ...cast(ctx, act)[who], at: sh(cast(ctx, act)[who].at) }, anim = (ctx.FJ.acts[act].people.anim?.[who] || []).map(k => k.pos ? { ...k, pos: sh(k.pos) } : k);
  return [set(ctx, act, ['people', 'cast', who], c), ...(anim.length ? [set(ctx, act, ['people', 'anim', who], anim)] : [])];
};
export const yawTo = (from, to) => +(Math.atan2(to[0] - from[0], -(to[1] - from[1])) * DEG).toFixed(2);
export const bullAt = (A, f) => { const ks = Object.values(A.people?.make || {}).find(m => m.kind === 'herobull')?.keys; if (!ks?.length) return [4, 4.94]; return (ks.findLast(k => k.f <= f) || ks[0]).p; };
const faceOps = (ctx, act, who, delta, facing) => {
  const c = { ...cast(ctx, act)[who], yaw: wrap((cast(ctx, act)[who].yaw || 0) + delta), facing }, anim = (ctx.FJ.acts[act].people.anim?.[who] || []).map(k => k.yaw != null ? { ...k, yaw: wrap(k.yaw + delta) } : k);
  return [set(ctx, act, ['people', 'cast', who], c), ...(anim.length ? [set(ctx, act, ['people', 'anim', who], anim)] : [])];
};
const probe = (ctx, who) => { const d = JSON.parse(window.__dbg(ctx.fNow())); return { a: d.actors[who], cam: d.camera }; };
const seen = (ctx, who) => { const k = `${who}|${ctx.fNow()}`; if (ctx.S.pk?.k !== k) ctx.S.pk = { k, ...probe(ctx, who) }; return ctx.S.pk; };

const hitAt = (o, d, h) => { const k = (h - o[1]) / d[1]; return [o[0] + d[0] * k, -(o[2] + d[2] * k)]; };
export const grabHeight = (o, d, feet) => {
  const nx = o[0] - feet[0], nz = o[2] + feet[1], nl = Math.hypot(nx, nz) || 1, den = (d[0] * nx + d[2] * nz) / nl;
  if (Math.abs(den) < 1e-9) return 0;
  return Math.max(0, o[1] + d[1] * (((feet[0] - o[0]) * nx + (-feet[1] - o[2]) * nz) / nl / den));
};
export const dragDelta = (o, d0, d1, feet) => {
  const h = grabHeight(o, d0, feet), g0 = hitAt(o, d0, h), g1 = hitAt(o, d1, h);
  return [+(g1[0] - g0[0]).toFixed(3), +(g1[1] - g0[1]).toFixed(3)];
};
const rayAt = (cam, size, px, py) => {
  const V = cam.position.constructor, o = cam.position, p = new V((px / size[0]) * 2 - 1, 1 - (py / size[1]) * 2, 0.5).unproject(cam);
  return [[o.x, o.y, o.z], [p.x - o.x, p.y - o.y, p.z - o.z]];
};
export const dragTrack = (live, size, feet, p0) => {
  const cam = live.clone(); cam.updateMatrixWorld(true);
  const [o, d0] = rayAt(cam, size, p0[0], p0[1]);
  return p => dragDelta(o, d0, rayAt(cam, size, p[0], p[1])[1], feet);
};
export function overlay(S, ctx) {
  if (!S.drag || S.tab !== 'People' || !KIT) return '';
  const who = whoNow(S, ctx); if (!who) return '';
  const { a } = seen(ctx, who); if (!a?.inFrame) return '';
  const [w, h] = ctx.size, cx = (a.head[0] + a.head[2]) / 2, hw = (a.head[2] - a.head[0]) * 0.9, y0 = a.head[1], y1 = y0 + a.figH * h;
  const dx = S.dragD?.[0] || 0, dy = S.dragD?.[1] || 0, box = (l, tp) => `left:${(l - hw) / w * 100}%;top:${tp / h * 100}%;width:${hw * 2 / w * 100}%;height:${(y1 - y0) / h * 100}%`;
  return `<div class="pbox on drag" data-drag="${who}" style="${box(cx, y0)}"><span class="tag" data-raw>${who}</span></div>${S.dragD ? `<div class="ghost" style="${box(cx + dx, y0 + dy)}"></div>` : ''}`;
}
export function dragStart(ev, S, ctx) {
  const el = ev.target.closest('[data-drag]'); if (!el || !S.drag) return false;
  ev.preventDefault(); const who = el.dataset.drag, fr = document.getElementById('frame').getBoundingClientRect(); ctx.S.pk = null;
  const { a } = seen(ctx, who), live = ctx.reel.stage.camera; live.updateMatrixWorld(true);
  const px = e => [(e.clientX - fr.left) / fr.width * ctx.size[0], (e.clientY - fr.top) / fr.height * ctx.size[1]], p0 = px(ev), track = dragTrack(live, ctx.size, [a.pos[0], a.pos[1]], p0);
  const delta = e => { const p = px(e), g = track(p); return [g[0], g[1], p[0] - p0[0], p[1] - p0[1]]; };
  const mv = e => { const d = delta(e); S.dragD = [d[2], d[3]]; ctx.renderStage(); }, up = e => {
    removeEventListener('pointermove', mv); removeEventListener('pointerup', up); const d = delta(e); S.dragD = null; S.drag = false;
    if (Math.abs(d[0]) + Math.abs(d[1]) < 0.02) { ctx.render(); return; }
    const act = ctx.actAt(ctx.fNow()), acts = [act];
    const before = ctx.snap(acts);
    commit(ctx, moveOps(ctx, act, who, [d[0], d[1]]), acts, ctx.t('people.edit.drag', { v: `${Math.hypot(d[0], d[1]).toFixed(2)} m` }), before);
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); return true;
}

async function commit(ctx, ops, acts, label, before) {
  const tA = performance.now(); ctx.S.toast = { label, path: ops[0].path.join('.'), ms: '' }; ctx.S.saving = true; ctx.renderStage();
  const post = fetch('/api/people', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ film: ctx.FILM, ops: ops.map(o => ({ act: o.act, path: o.path, value: o.value ?? null })) }) }).then(r => r.json()).catch(e => ({ error: e.message }));
  let sy = {}, err = null;
  try { sy = await ctx.sync(acts); } catch (e) { err = e.message; }
  const r = await post; err ||= r.error;
  if (err) {
    try { await ctx.rollback(before, !r.error); } catch (e) { console.warn('rollback failed', e); }
    ctx.S.toast = { label: ctx.t('toast.error', { msg: err }), path: '', ms: '' };
  } else {
    const ms = Math.round(performance.now() - tA); ctx.S.toast = { label, path: ops[0].path.join('.'), ms: ctx.t('toast.ms', { ms: ctx.fmtMs(ms) }) };
    window.__studio.edits.push({ ms, label, at: ctx.fNow(), kind: sy.kind, built: sy.built, nodes: sy.nodes, info: sy.info, buildMs: sy.ms });
    ctx.undoable(before, ctx.snap(acts), r.tag);
  }
  ctx.S.saving = false; ctx.render(); clearTimeout(commit.tt); commit.tt = setTimeout(() => { ctx.S.toast = null; ctx.renderStage(); }, 3200);
}
const set = (ctx, act, path, value) => { let o = ctx.FJ.acts[act]; for (const k of path.slice(0, -1)) o = o[k] ??= {}; const k = path.at(-1); if (value == null) delete o[k]; else if (Array.isArray(o[k]) && Array.isArray(value)) o[k].splice(0, o[k].length, ...value); else o[k] = value; return { act, path, value }; };

export function handle(a, val, S, ctx) {
  ctx.S = S; const who = whoNow(S, ctx), act = ctx.actAt(ctx.fNow());
  const acts = ctx.FJ.acts.map((_, i) => i).filter(i => cast(ctx, i)[who]);
  if (a === 'p-pick') { S.sel = { k: 'person', p: val }; ctx.render(); return true; }
  const before = ctx.snap(a === 'p-spec' || a === 'p-outfit' ? acts : [act]);
  switch (a) {
    case 'p-spec': commit(ctx, acts.map(i => set(ctx, i, ['people', 'cast', who, 'spec'], val)), acts, ctx.t('people.edit.spec', { v: human(val) }), before); return true;
    case 'p-outfit': commit(ctx, acts.map(i => set(ctx, i, ['people', 'cast', who, 'costume'], val ? [val] : null)), acts, ctx.t('people.edit.outfit', { v: val ? human(val) : ctx.t('people.outfitNone') }), before); return true;
    case 'p-act': {
      const w = wordNow(ctx), f = Math.round(w[1] * ctx.FPS), ks = (ctx.FJ.acts[act].people.anim[who] ||= []), i = ks.findIndex(k => k.f === f && k.clip && k.studio !== undefined);
      const next = ks.filter((_, j) => j !== i); if (val) next.push({ f, clip: val, body: 'adult', takeover: 4, studio: 'acting' }); next.sort((x, y) => x.f - y.f);
      commit(ctx, [set(ctx, act, ['people', 'anim', who], next)], [act], ctx.t('people.edit.acting', { v: val ? human(val) : ctx.t('people.actingDefault'), word: w[0] }), before); return true; }
    case 'p-move': { const [x, y] = val.split(',').map(Number); commit(ctx, moveOps(ctx, act, who, [x * 0.3, y * 0.3]), [act], ctx.t('people.edit.move', { v: `${x * 0.3 || y * 0.3} m` }), before); return true; }
    case 'p-drag': S.drag = !S.drag; S.dragD = null; S.pk = null; ctx.render(); ctx.renderStage(); return true;
    case 'p-face': {
      const { a, cam } = probe(ctx, who), to = val === 'bull' ? bullAt(ctx.FJ.acts[act], ctx.fNow()) : [cam.pos[0], cam.pos[1]], delta = wrap(yawTo(a.pos, to) - a.yaw);
      commit(ctx, faceOps(ctx, act, who, delta, val), [act], ctx.t('people.edit.face', { v: ctx.t(val === 'bull' ? 'people.faceBull' : 'people.faceCamera') }), before); return true; }
    case 'p-hide': {
      const scope = hidden(ctx, who) === val ? null : val, ops = hideOps(ctx, who, scope), hacts = ops.map(o => o.a), hbefore = ctx.snap(hacts);
      commit(ctx, ops.map(o => set(ctx, o.a, ['beats'], o.beats)), hacts, ctx.t(scope ? 'people.edit.hide' : 'people.edit.show', { v: ctx.t(val === 'film' ? 'people.hideFilm' : 'people.hideMoment') }), hbefore); return true; }
    case 't-swap': { const [id, p] = val.split('|'), v = { ...ctx.FJ.acts[act].things[id], prop: p }; commit(ctx, [set(ctx, act, ['things', id], v)], [act], ctx.t('things.edit.swap', { v: human(p) }), before); return true; }
    case 't-hide': commit(ctx, [set(ctx, act, ['things', val], null)], [act], ctx.t('things.edit.hide', { v: human(val) }), before); return true;
  }
  return false;
}
