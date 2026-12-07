// What a changed film.json means for the running preview: which acts rebuild in place, or whether the preview must
// reload. `diffFilm` is pure (unit-tested); `applyFilmChange` runs it against the live reel.
const canon = o => JSON.stringify(o, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
export const sameFilm = (a, b) => canon(a) === canon(b);

// act keys that shape the timeline (the clips in index.html): a change there is not an in-place rebuild
const TIMELINE_KEYS = ['name', 'fps', 'frames'];

/** { kind: 'same' } | { kind: 'acts', rebuild: [i...] } | { kind: 'reload', why }. Top-level keys and the act list's
 * shape reload; any other change inside acts[i] rebuilds act i. */
export function diffFilm(prev, next) {
  if (sameFilm(prev, next)) return { kind: 'same' };
  if (!Array.isArray(prev.acts) || !Array.isArray(next.acts)) return { kind: 'reload', why: 'acts missing' };
  if (prev.acts.length !== next.acts.length) return { kind: 'reload', why: 'act count changed' };
  if (!sameFilm({ ...prev, acts: 0 }, { ...next, acts: 0 })) return { kind: 'reload', why: 'top-level key changed' };
  const rebuild = [];
  for (let i = 0; i < next.acts.length; i++) {
    if (sameFilm(prev.acts[i], next.acts[i])) continue;
    if (TIMELINE_KEYS.some(k => !sameFilm(prev.acts[i][k], next.acts[i][k]))) return { kind: 'reload', why: `act ${i} timeline (${TIMELINE_KEYS.join('/')}) changed` };
    rebuild.push(i);
  }
  return { kind: 'acts', rebuild };
}

/** Make `dst` equal `src`, keeping the identity of every object and array already in dst (the engine's act defs share them). */
export function patchInPlace(dst, src) {
  for (const k of Object.keys(dst)) if (!(k in src)) delete dst[k];
  for (const [k, v] of Object.entries(src)) {
    const d = dst[k];
    if (Array.isArray(v) && Array.isArray(d)) { d.length = 0; d.push(...v); }
    else if (v && d && typeof v === 'object' && typeof d === 'object' && !Array.isArray(v) && !Array.isArray(d)) patchInPlace(d, v);
    else dst[k] = v;
  }
}

/** Apply `next` to the live film `film` (the object the reel was booted with). Returns the diff. `redraw()` repaints the
 * current frame exactly; the playhead is never touched. A reload verdict is returned, not acted on. */
export async function applyFilmChange({ reel, film, next, redraw }) {
  const d = diffFilm(film, next);
  if (d.kind !== 'acts') return d;
  for (const i of d.rebuild) patchInPlace(film.acts[i], next.acts[i]);
  await reel.rebuild(d.rebuild, null);
  await redraw();
  return d;
}
