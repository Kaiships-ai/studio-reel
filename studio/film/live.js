// Live edit inside the preview frame: film.json changed on disk (a panel, HF's undo, an agent) -> the picture, no reload.
// Reads film.json through HF's files route (never the preview route: that would reload the frame on every save) and
// follows HF's /api/events stream.
import { applyFilmChange, sameFilm } from './apply.js';

export async function loadFilm(id) {
  const url = `/api/projects/${id}/files/film.json`, r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`loadFilm: GET ${url} answered ${r.status}`);
  return JSON.parse((await r.json()).content);
}

/** `film`: the object the reel booted with (patched in place). `redraw`: repaint the current frame exactly. `log`: sink for the event record. */
export function watchFilm({ id, reel, film, redraw, log = () => {}, reload = () => location.reload() }) {
  let queue = Promise.resolve();
  const apply = () => (queue = queue.then(async () => {
    const t0 = performance.now(), next = await loadFilm(id);
    if (sameFilm(film, next)) return log({ kind: 'same' });
    const d = await applyFilmChange({ reel: await reel(), film, next, redraw });
    log({ ...d, ms: Math.round(performance.now() - t0) });
    if (d.kind === 'reload') { console.warn(`film.json: reloading the preview (${d.why})`); reload(); }
  }).catch(e => { console.error('film.json live apply failed', e); log({ kind: 'error', error: String(e) }); }));
  const es = new EventSource('/api/events');
  es.addEventListener('file-change', m => {
    let d; try { d = JSON.parse(m.data); } catch { return; }
    if (d.path === 'film.json') apply();
  });
  return { close: () => es.close(), apply };
}
