const canon = o => JSON.stringify(o, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
export const sameFilm = (a, b) => canon(a) === canon(b);

const TIMELINE_KEYS = ['name', 'fps', 'frames'];

const indexInputs = f => ({ voice: f.voice?.asset ?? null, acts: (f.acts ?? []).map(a => TIMELINE_KEYS.map(k => a[k])) });

export function diffFilm(prev, next) {
  if (sameFilm(prev, next)) return { kind: 'same' };
  if (!Array.isArray(prev.acts) || !Array.isArray(next.acts)) return { kind: 'reload', why: 'acts missing' };
  if (!sameFilm(indexInputs(prev), indexInputs(next))) return { kind: 'reload', why: 'act count, act timing (name/fps/frames) or voice file changed', viaIndex: true };
  if (!sameFilm({ ...prev, acts: 0 }, { ...next, acts: 0 })) return { kind: 'reload', why: 'top-level key changed' };
  const rebuild = [];
  for (let i = 0; i < next.acts.length; i++) if (!sameFilm(prev.acts[i], next.acts[i])) rebuild.push(i);
  return { kind: 'acts', rebuild };
}

export function patchInPlace(dst, src) {
  for (const k of Object.keys(dst)) if (!(k in src)) delete dst[k];
  for (const [k, v] of Object.entries(src)) {
    const d = dst[k];
    if (Array.isArray(v) && Array.isArray(d)) { d.length = 0; d.push(...v); }
    else if (v && d && typeof v === 'object' && typeof d === 'object' && !Array.isArray(v) && !Array.isArray(d)) patchInPlace(d, v);
    else dst[k] = v;
  }
}

export async function applyFilmChange({ reel, film, next, redraw }) {
  const d = diffFilm(film, next);
  if (d.kind !== 'acts') return d;
  const before = d.rebuild.map(i => structuredClone(film.acts[i]));
  try {
    for (const i of d.rebuild) patchInPlace(film.acts[i], next.acts[i]);
    const t0 = performance.now();
    await reel.rebuild(d.rebuild, null);
    const t1 = performance.now();
    await redraw();
    d.rebuildMs = Math.round(t1 - t0); d.redrawMs = Math.round(performance.now() - t1);
  } catch (e) {
    d.rebuild.forEach((i, n) => patchInPlace(film.acts[i], before[n]));
    throw e;
  }
  return d;
}
