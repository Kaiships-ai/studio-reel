import { human, mmss } from '../../studio/names.js';
const FPS = 30, at = (F, act, f) => mmss((f ?? F.acts[act]?.frames?.[0] ?? 0) / FPS);
const act1 = act => `act ${act + 1}`;

export function cameraLabel(F, act, why, edit) {
  const row = F.acts[act]?.camera?.direct?.find(r => r.why === why), parts = Object.entries(edit || {}).filter(([, v]) => v != null).map(([k, v]) => `${k} ${String(v).replace(/_/g, ' ')}`);
  return `Camera · shot ${why} (${act1(act)}) · ${parts.length ? parts.join(', ') : 'back to the film\'s own camera'} · ${at(F, act, row?.at?.f)}`;
}
export const keyLabel = (F, act, f) => `Camera · key added (${act1(act)}) · ${at(F, act, f)}`;
export function wordsLabel(F, { size, place, text }, wordT) {
  const parts = [size !== undefined && `caption size ${size ?? 'M'}`, place !== undefined && `caption place ${place ?? 'center'}`,
    ...Object.entries(text || {}).map(([k, v]) => `word ${k.replace(/^L(\d+):(\d+)$/, 'line $1 #$2')} ${v == null || v === '' ? 'back to the voice\'s word' : `now "${String(v).slice(0, 40)}"`}`)].filter(Boolean);
  const first = Object.keys(text || {})[0];
  return `Words · ${parts.join(', ')} · ${first && wordT?.[first] != null ? mmss(wordT[first]) : 'whole film'}`;
}
function opWhat(op, F) {
  const P = op.path, v = op.value;
  if (P[0] === 'things') return `${human(P[1])} ${v == null ? 'removed' : P.length > 2 ? 'changed' : v.prop ? `is now ${human(v.prop)}` : 'changed'}`;
  const who = human(F.acts[op.act]?.people?.cast?.[P[2]]?.spec ?? P[2]), what = P.slice(3).join('.');
  if (P[1] === 'anim') return `${who} acting changed`;
  if (what === '') return `${who} moved`;
  if (what === 'spec') return `${P[2]} now plays ${human(v)}`;
  if (what === 'costume') return `${who} outfit ${v == null ? 'removed' : `is now ${human(v[0])}`}`;
  return `${who} ${what} changed`;
}
export function peopleLabel(F, ops) {
  const first = ops[0], tab = first.path[0] === 'things' ? 'Things' : 'People', seen = [...new Set(ops.map(o => opWhat(o, F)))];
  return `${tab} · ${seen.join(', ')} · ${act1(first.act)} · ${at(F, first.act)}`;
}
export function worldLabel(F, e) {
  const n = e.all ? 'whole film' : `${act1(e.act)} · ${at(F, e.act, e.kind.startsWith('fx') ? e.f : undefined)}`;
  if (e.kind === 'light') return `Light · ${e.preset ? human(e.preset) : e.night > 0 ? `night ${Math.round(e.night * 100)}%` : 'back to the film\'s own light'} · ${n}`;
  if (e.kind === 'place') return `Place · ${human(e.place?.id || e.place?.world || '')} · ${n}`;
  const what = { fxAdd: `${human(e.fx)} added at ${at(F, e.act, e.f)}`, fxDel: `${human(e.name)} removed`, fxMove: `${human(e.name)} moved ${e.d > 0 ? 'later' : 'earlier'} by ${Math.abs(e.d)} frames` }[e.kind] || e.kind;
  return `Effects · ${what} · ${n}`;
}
