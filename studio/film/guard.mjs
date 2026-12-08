import { posix } from 'node:path';

export function filmWriteProblem(text) {
  let film;
  try { film = JSON.parse(text); } catch (e) { return `film.json must be JSON (${e.message})`; }
  if (!film || typeof film !== 'object' || Array.isArray(film)) return 'film.json must be a JSON object';
  if (!Array.isArray(film.acts) || !film.acts.length) {
    return `film.json must have acts${typeof film.content === 'string' ? ' (this is the files-route wrapper {"content": "..."}: send the film text itself)' : ''}`;
  }
  return null;
}

export function writesFilm(method, pathname) {
  if (method !== 'PUT' && method !== 'POST') return false;
  let path;
  try { path = decodeURIComponent(pathname); } catch { return false; }
  const m = /^\/api\/projects\/[^/]+\/files\/(.+)$/.exec(path);
  return !!m && posix.normalize(m[1]) === 'film.json';
}
