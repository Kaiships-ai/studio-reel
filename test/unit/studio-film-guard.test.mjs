import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../../studio/film/server.mjs';
import { filmWriteProblem, writesFilm } from '../../studio/film/guard.mjs';

const film = { title: 'T', acts: [{ name: 'one', fps: 30, frames: [0, 89] }] };
const text = `${JSON.stringify(film)}\n`;
const dir = mkdtempSync(join(tmpdir(), 'studio-guard-'));
mkdirSync(join(dir, 'vo'));
writeFileSync(join(dir, 'film.json'), text);
after(() => rmSync(dir, { recursive: true, force: true }));

test('a film is JSON with acts; the files-route wrapper, non-JSON and an empty acts list are not', () => {
  assert.equal(filmWriteProblem(text), null);
  assert.match(filmWriteProblem(JSON.stringify({ content: text })), /files-route wrapper/);
  assert.match(filmWriteProblem('{"half'), /must be JSON/);
  assert.match(filmWriteProblem('[1]'), /JSON object/);
  assert.match(filmWriteProblem('{"acts":[]}'), /must have acts/);
  assert.match(filmWriteProblem('{"title":"x"}'), /must have acts/);
});

test('only a PUT or POST to the film.json file of the files route is guarded, however the path is spelled', () => {
  const at = p => `/api/projects/p/files/${p}`;
  assert.equal(writesFilm('PUT', at('film.json')), true);
  assert.equal(writesFilm('POST', at('film.json')), true);
  assert.equal(writesFilm('PUT', at('film%2Ejson')), true);
  assert.equal(writesFilm('PUT', at('a%2F..%2Ffilm.json')), true);
  assert.equal(writesFilm('GET', at('film.json')), false);
  assert.equal(writesFilm('PUT', at('meta.json')), false);
  assert.equal(writesFilm('PUT', at('hand/film.json')), false);
});

test('the server refuses a wrapper write to film.json (file untouched) and still saves a real film through the same route', async () => {
  const s = await startServer(dir, { port: 0, build: false });
  after(() => s.close());
  const base = s.url.split('#')[0], id = s.url.split('#project/')[1], u = `${base}api/projects/${id}/files/film.json`;
  const g = await fetch(u), etag = g.headers.get('etag'), { content } = await g.json();
  const put = (body, path = u, h = {}) => fetch(path, { method: 'PUT', headers: { 'If-Match': etag, 'Content-Type': 'text/plain', ...h }, body });

  const wrapper = await put(JSON.stringify({ content }));
  assert.equal(wrapper.status, 422);
  assert.match((await wrapper.json()).error, /refused.*acts/);
  assert.equal(readFileSync(join(dir, 'film.json'), 'utf8'), text, 'the wrapper never reached the disk');
  assert.equal((await put('not json')).status, 422);
  assert.equal((await put(JSON.stringify({ content }), `${base}api/projects/${id}/files/film%2Ejson`)).status, 422, 'an encoded name does not slip past');
  assert.equal((await fetch(`${base}api/projects/${id}/files/film.json`, { method: 'POST', body: JSON.stringify({ content }) })).status, 422);

  const next = { ...film, title: 'T2' }, ok = await put(`${JSON.stringify(next)}\n`);
  assert.equal(ok.status, 200);
  assert.equal(JSON.parse(readFileSync(join(dir, 'film.json'), 'utf8')).title, 'T2');
  const other = await fetch(`${base}api/projects/${id}/files/notes.txt`, { method: 'PUT', headers: { 'If-None-Match': '*' }, body: 'hello' });
  assert.equal(other.status, 200, 'other files are not the guard\'s business');
});
