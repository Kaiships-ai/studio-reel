// Read film.json through HF's files route, never the preview route: a file the preview route served reloads the frame when it changes.
import { applyFilmChange, sameFilm } from './apply.js';

export async function loadFilm(id) {
  const url = `/api/projects/${id}/files/film.json`, r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`loadFilm: GET ${url} answered ${r.status}`);
  return JSON.parse((await r.json()).content);
}

export function watchFilm({ id, reel, film, redraw, log = () => {}, reload = () => location.reload() }) {
  let queue = Promise.resolve();
  const apply = () => (queue = queue.then(async () => {
    const t0 = performance.now(), next = await loadFilm(id);
    if (sameFilm(film, next)) return log({ kind: 'same' });
    const d = await applyFilmChange({ reel: await reel(), film, next, redraw });
    log({ ...d, ms: Math.round(performance.now() - t0) });
    if (d.kind === 'reload') { console.warn(`film.json: reloading the preview (${d.why})`); if (!d.viaIndex) reload(); }
  }).catch(e => { console.error('film.json live apply failed', e); log({ kind: 'error', error: String(e) }); }));
  const es = new EventSource('/api/events');
  es.addEventListener('file-change', m => {
    let d; try { d = JSON.parse(m.data); } catch { return; }
    if (d.path === 'film.json') apply();
  });
  return { close: () => es.close(), apply };
}
