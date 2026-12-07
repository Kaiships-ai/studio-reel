import { BANK } from '../engine/play.js';
const norm = w => String(w).toLowerCase().replace(/[^a-z0-9']/g, '');
export const NAMES = [...BANK].filter(n => n !== 'step_l' && n !== 'step_r').concat(['step_l', 'step_r']);
export const nameOf = b => b.name ?? b.sound;

export function soundRows(FJ, WORDS, FPS, lineNo) {
  return FJ.acts.flatMap((A, act) => (A.sound?.length ? A.sound : (A.beats || []).filter(b => b.do === 'sound')).map(b => ({ act, own: !A.sound?.length, beat: b, name: nameOf(b), on: b.on, strength: b.strength, t: soundT(b, WORDS, FPS, lineNo) })));
}
export function soundT(b, WORDS, FPS, lineNo) {
  if (typeof b.f === 'number') return b.f / FPS;
  if (typeof b.t === 'number') return b.t;
  const ws = b.on ? WORDS.filter(x => x[3] === lineNo(b.line) && norm(x[0]) === norm(b.on)) : [], w = ws[(b.nth || 1) - 1] || ws[0];
  return (w ? w[1] : 0) + (b.offset || 0) / FPS;
}
export function attachWord(b, WJ, wi) {
  const w = WJ[wi], nth = WJ.slice(0, wi + 1).filter(x => x.line === w.line && norm(x.word) === norm(w.word)).length;
  delete b.f; delete b.t; b.line = w.line; b.on = w.word; if (nth > 1) b.nth = nth; else delete b.nth; delete b.offset;
}
export function attachFrame(b, f) { b.f = f; delete b.t; delete b.line; delete b.on; delete b.nth; delete b.offset; }
export const wordUnder = (WORDS, tt) => WORDS.findIndex(w => tt >= w[1] && tt <= w[2]);

const clips = new Map();
const clip = name => { if (!clips.has(name)) clips.set(name, fetch(`/api/sfx?name=${encodeURIComponent(name)}`).then(r => { if (!r.ok) throw new Error(`no sound ${name}`); return r.blob(); }).then(b => URL.createObjectURL(b))); return clips.get(name); };
export const preview = name => clip(name).then(u => new Audio(u).play());
export const warm = name => { clip(name).catch(() => clips.delete(name)); };   // fetched and kept, never played: selecting a sound stays silent

async function save(ctx, act, label, before) {
  const tA = performance.now(), A = ctx.FJ.acts[act];
  ctx.S.saving = true; ctx.S.toast = { label, path: `acts[${act}].beats`, ms: ctx.t('toast.ms', { ms: ctx.fmtMs(Math.round(performance.now() - tA)) }) }; ctx.paint();
  const r = await fetch('/api/people', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ film: ctx.FILM, ops: [{ act, path: ['beats'], value: A.beats }] }) }).then(r => r.json()).catch(e => ({ error: e.message }));
  if (r.error) ctx.S.toast = { label: ctx.t('toast.error', { msg: r.error }), path: '', ms: '' }; else ctx.undoable(before, ctx.snap([act]), r.tag);
  ctx.S.saving = false; ctx.renderStage(); clearTimeout(save.tt); save.tt = setTimeout(() => { ctx.S.toast = null; ctx.renderStage(); }, 3200);
}

export function handle(a, val, S, ctx) {
  const i = S.sel?.k === 'sound' ? S.sel.i : null, x = ctx.SOUNDS[i]; if (!x) return false;
  const b = x.beat, nm = n => ctx.tx('sound', n), before = ctx.snap([x.act]);
  if (a !== 's-play' && !x.own) { ctx.S.toast = { soon: true, label: ctx.t('snd.title') }; ctx.renderStage(); return true; }
  switch (a) {
    case 's-name': { b[b.name !== undefined || b.sound === undefined ? 'name' : 'sound'] = val; x.name = val; warm(val); save(ctx, x.act, ctx.t('snd.edit.name', { v: nm(val) }), before); break; }
    case 's-at': {
      if (val === 'word') return true;
      { const wi = wordUnder(ctx.WORDS, S.t); if (wi >= 0) attachWord(b, ctx.WJ, wi); else attachFrame(b, ctx.fNow()); }
      x.on = b.on; x.t = soundT(b, ctx.WORDS, ctx.FPS, ctx.lineNo); save(ctx, x.act, ctx.t('snd.edit.at', { v: b.on ? `“${b.on}”` : ctx.t('snd.atFrame') }), before); break; }
    case 's-vol': { b.strength = val === 'under' ? 0.35 : 0.8; x.strength = b.strength; save(ctx, x.act, ctx.t('snd.edit.vol', { v: ctx.t('snd.vol.' + val) }), before); break; }
    case 's-play': preview(nameOf(b)).catch(e => { S.toast = { label: ctx.t('toast.error', { msg: e.message }), path: '', ms: '' }; ctx.renderStage(); }); return true;
    default: return false;
  }
  ctx.paint(); return true;
}
