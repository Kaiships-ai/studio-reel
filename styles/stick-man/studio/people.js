// The People and Things tabs (the approved prototype's panels): who plays the role, Outfit (whole film), Acting at the selected
// word, Position; and the act's Things. Every choice comes from the kit (catalog specs, wardrobe palettes, motion-lib clips, prop
// catalog). Edits mutate the shared FJ in place (the engine's act definitions share its objects), rebuild the act, and POST
// /api/people (tools/run/studio.mjs). ctx = { FJ, FILM, FPS, t, tx, WORDS, fNow, actAt, reel, sync, snap, rollback, undoable, toast, render, chips }.
let KIT = null;
export async function loadKit() {
  if (KIT) return KIT;
  const [{ CATALOG }, { PALETTE_ORDER }, { CLIPS }, { propNames }] = await Promise.all([import('#kit/cast/catalog.js'), import('#kit/cast/wardrobe.js'), import('#motion-lib/index.js'), import('#kit/props/catalog.js')]);
  const clips = Object.keys(CLIPS).filter(n => /^(Gest|React)_/.test(n) && !/Sit/.test(n) && (CLIPS[n].adult || CLIPS[n]['*']));
  return KIT = { specs: Object.keys(CATALOG.specs).filter(n => !/^PANTRY/.test(n)).slice(0, 12), outfits: [...PALETTE_ORDER.slice(0, 6).map(p => `sweater:${p}`), 'shirt:work', 'job:office'], clips, props: propNames().filter(n => n.startsWith('bulls/')) };
}
const label = s => String(s).replace(/^[a-z]+\//, '').replace(/[:_]/g, ' ').replace(/ (Loop|Once)$/, '').trim();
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
  const names = Object.keys(c).map(k => `<button class="ch ${k === who ? 'on' : ''}" data-a="p-pick" data-v="${k}" data-raw>${c[k].spec}</button>`).join('');
  const tile = (arr, on, act) => `<div class="grid2">${arr.map(o => `<button class="tile ${o === on ? 'on' : ''}" data-a="${act}" data-v="${o}"><div class="nm" data-raw>${o ? label(o) : t('people.outfitNone')}</div><div class="sb">${o === on ? t('people.current') : '&nbsp;'}</div></button>`).join('')}</div>`;
  return `<div class="gh">${t('people.pick')}</div><div class="chips">${names}</div>
  <div class="gh">${t('people.who')} <small>${t('people.whoNote')}</small></div><div class="chips">${K.specs.map(n => `<button class="ch ${n === spec ? 'on' : ''}" data-a="p-spec" data-v="${n}" data-raw>${n}</button>`).join('')}</div>
  <div class="gh">${t('people.outfit')} <small>${t('people.outfitNote')}</small></div>${tile(['', ...K.outfits], cos || '', 'p-outfit')}
  <div class="gh">${t('people.acting', { word: w[0] })} <small>${ctx.fmt(w[1])}</small></div><div class="chips">${K.clips.map(n => `<button class="ch ${cur === n ? 'on' : ''}" data-a="p-act" data-v="${n}" data-raw>${label(n)}</button>`).join('')}<button class="ch" data-a="p-act" data-v="">${t('people.actingDefault')}</button></div>
  <p class="note">${t('people.actingNote')}</p>
  <div class="gh">${t('people.position')} <small>${t('people.positionNote')}</small></div><div class="chips">${[['←', -1, 0], ['→', 1, 0], ['↑', 0, -1], ['↓', 0, 1]].map(([g, x, y]) => `<button class="ch" data-a="p-move" data-v="${x},${y}">${g}</button>`).join('')}<button class="ch" data-a="soon" data-v="${t('people.drag')}">${t('people.drag')}</button></div>`;
}
function things(S, ctx, a) {
  const { t } = ctx, K = KIT, T = ctx.FJ.acts[a].things || {};
  const rows = Object.entries(T).filter(([, v]) => v.prop).map(([id, v]) => `<div class="gh" data-raw>${id} <small>${label(v.prop)}</small></div><div class="chips">${K.props.map(p => `<button class="ch ${p === v.prop ? 'on' : ''}" data-a="t-swap" data-v="${id}|${p}" data-raw>${label(p)}</button>`).join('')}<button class="ch" data-a="t-hide" data-v="${id}">${t('things.hide')}</button></div>`).join('');
  return `<p class="hint">${t('things.hint')}</p>${rows || `<p class="hint">${t('things.none')}</p>`}<p class="note">${t('things.positionSoon')}</p>`;
}
const actingAt = (ctx, a, who, f) => (ctx.FJ.acts[a].people.anim?.[who] || []).find(k => k.f === f && k.clip && k.studio !== undefined)?.clip ?? null;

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
const set = (ctx, act, path, value) => { let o = ctx.FJ.acts[act]; for (const k of path.slice(0, -1)) o = o[k] ??= {}; if (value == null) delete o[path.at(-1)]; else o[path.at(-1)] = value; return { act, path, value }; };

export function handle(a, val, S, ctx) {
  ctx.S = S; const who = whoNow(S, ctx), act = ctx.actAt(ctx.fNow());
  const acts = ctx.FJ.acts.map((_, i) => i).filter(i => cast(ctx, i)[who]);
  if (a === 'p-pick') { S.sel = { k: 'person', p: val }; ctx.render(); return true; }
  const before = ctx.snap(a === 'p-spec' || a === 'p-outfit' ? acts : [act]);
  switch (a) {
    case 'p-spec': commit(ctx, acts.map(i => set(ctx, i, ['people', 'cast', who, 'spec'], val)), acts, ctx.t('people.edit.spec', { v: val }), before); return true;
    case 'p-outfit': commit(ctx, acts.map(i => set(ctx, i, ['people', 'cast', who, 'costume'], val ? [val] : null)), acts, ctx.t('people.edit.outfit', { v: val ? label(val) : ctx.t('people.outfitNone') }), before); return true;
    case 'p-act': {
      const w = wordNow(ctx), f = Math.round(w[1] * ctx.FPS), ks = (ctx.FJ.acts[act].people.anim[who] ||= []), i = ks.findIndex(k => k.f === f && k.clip && k.studio !== undefined);
      const next = ks.filter((_, j) => j !== i); if (val) next.push({ f, clip: val, body: 'adult', takeover: 4, studio: 'acting' }); next.sort((x, y) => x.f - y.f);
      commit(ctx, [set(ctx, act, ['people', 'anim', who], next)], [act], ctx.t('people.edit.acting', { v: val ? label(val) : ctx.t('people.actingDefault'), word: w[0] }), before); return true; }
    case 'p-move': {
      const [x, y] = val.split(',').map(Number), d = [x * 0.3, y * 0.3], sh = p => [+(p[0] + d[0]).toFixed(3), +(p[1] + d[1]).toFixed(3), ...p.slice(2)];
      const c = { ...cast(ctx, act)[who], at: sh(cast(ctx, act)[who].at) }, anim = (ctx.FJ.acts[act].people.anim?.[who] || []).map(k => k.pos ? { ...k, pos: sh(k.pos) } : k);
      commit(ctx, [set(ctx, act, ['people', 'cast', who], c), ...(anim.length ? [set(ctx, act, ['people', 'anim', who], anim)] : [])], [act], ctx.t('people.edit.move', { v: `${x * 0.3 || y * 0.3} m` }), before); return true; }
    case 't-swap': { const [id, p] = val.split('|'), v = { ...ctx.FJ.acts[act].things[id], prop: p }; commit(ctx, [set(ctx, act, ['things', id], v)], [act], ctx.t('things.edit.swap', { v: label(p) }), before); return true; }
    case 't-hide': commit(ctx, [set(ctx, act, ['things', val], null)], [act], ctx.t('things.edit.hide', { v: val }), before); return true;
  }
  return false;
}
