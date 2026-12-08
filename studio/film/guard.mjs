import { posix } from 'node:path';

// A film.json write must be a film: JSON with at least one act. HF's files route writes any bytes, so a client that PUTs its own
// GET answer ({"content": "<the film as a string>"}) would replace the film with that wrapper.
export function filmWriteProblem(text) {
  let film;
  try { film = JSON.parse(text); } catch (e) { return `film.json must be JSON (${e.message})`; }
  if (!film || typeof film !== 'object' || Array.isArray(film)) return 'film.json must be a JSON object';
  if (!Array.isArray(film.acts) || !film.acts.length) {
    return `film.json must have acts${typeof film.content === 'string' ? ' (this is the files-route wrapper {"content": "..."}: send the film text itself)' : ''}`;
  }
  return null;
}

// The film file a write to HF's files route names (/api/projects/<id>/files/<path>), or null for any other request.
export function writesFilm(method, pathname) {
  if (method !== 'PUT' && method !== 'POST') return false;
  let path;
  try { path = decodeURIComponent(pathname); } catch { return false; }
  const m = /^\/api\/projects\/[^/]+\/files\/(.+)$/.exec(path);
  return !!m && posix.normalize(m[1]) === 'film.json';
}
