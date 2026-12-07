import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { cpSync } from 'node:fs';
import { composeIndex, timeline, wavSeconds, writeProject } from '../../studio/film/compose.mjs';
import { startServer } from '../../studio/film/server.mjs';

const dir = mkdtempSync(join(tmpdir(), 'studio-film-'));
const film = { title: 'T', voice: { asset: 'vo/vo.wav' }, acts: [
  { name: 'one', fps: 30, frames: [0, 89] }, { name: 'two', fps: 30, frames: [90, 209] }, { name: 'three', fps: 30, frames: [210, 299] }] };
const wav = seconds => { // 8 kHz, 16-bit mono PCM silence
  const data = Buffer.alloc(seconds * 16000), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(8000, 24); h.writeUInt32LE(16000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
};
mkdirSync(join(dir, 'vo'));
writeFileSync(join(dir, 'film.json'), JSON.stringify(film));
writeFileSync(join(dir, 'vo/vo.wav'), wav(10));
after(() => rmSync(dir, { recursive: true, force: true }));

const attrs = (html, id) => Object.fromEntries([...html.match(new RegExp(`<[^>]*id="${id}"[^>]*>`))[0].matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));

test('the composition has one clip per act with the act spans, the film length and the voice', () => {
  const html = composeIndex(film, { dir, filmRel: 'films/t' });
  assert.equal((html.match(/class="clip"/g) ?? []).length, 3);
  assert.deepEqual([attrs(html, 'act2')['data-start'], attrs(html, 'act2')['data-duration']], ['3', '4']);
  assert.equal(attrs(html, 'act3')['data-start'], '7');
  assert.equal(attrs(html, 'act3')['data-label'], 'Act 3 three');
  assert.equal(attrs(html, 'root')['data-duration'], '10');
  assert.equal(attrs(html, 'root')['data-fps'], '30');
  assert.deepEqual([attrs(html, 'vo').src, attrs(html, 'vo')['data-duration']], ['vo/vo.wav', '10']);
  assert.match(html, /last: 299 /);
  assert.equal(wavSeconds(join(dir, 'vo/vo.wav')), 10);
  assert.equal(timeline(film).last, 299);
});

test('the project is written once, and index.html again only when the act list changes', () => {
  assert.deepEqual(writeProject(dir).sort(), ['hyperframes.json', 'index.html', 'meta.json']);
  const index = join(dir, 'index.html');
  writeFileSync(index, readFileSync(index, 'utf8') + '<!-- edited in HF -->\n');
  utimesSync(index, 1, 1);
  assert.deepEqual(writeProject(dir), [], 'an HF edit is left alone');
  film.acts[2].frames[1] = 329;
  writeFileSync(join(dir, 'film.json'), JSON.stringify(film));
  assert.deepEqual(writeProject(dir), ['index.html']);
  assert.match(readFileSync(index, 'utf8'), /last: 329 /);
});

test('a copied film folder gets its own index.html, not the original one', () => {
  const copy = join(dir, '..', `${dir.split('/').pop()}-copy`);
  cpSync(dir, copy, { recursive: true });
  after(() => rmSync(copy, { recursive: true, force: true }));
  assert.deepEqual(writeProject(copy), ['index.html']);
  const html = readFileSync(join(copy, 'index.html'), 'utf8');
  assert.ok(html.includes(`name: ${JSON.stringify(copy.split('/').pop())}`));
  assert.ok(!html.includes(`name: ${JSON.stringify(dir.split('/').pop())}`));
});

test('the server lists the film, serves Studio, the preview and film.json', async () => {
  const s = await startServer(dir, { port: 0, build: false });
  after(() => s.close());
  const base = s.url.split('#')[0], name = s.url.split('#project/')[1];
  const get = async p => { const r = await fetch(base + p.slice(1)); return { status: r.status, text: await r.text() }; };
  const list = JSON.parse((await get('/api/projects')).text);
  assert.deepEqual(list.projects.map(p => p.id), [name]);
  assert.match((await get('/')).text, /HyperFrames Studio/);
  const preview = await get(`/api/projects/${name}/preview`);
  assert.equal(preview.status, 200);
  assert.match(preview.text, /id="act3"/);
  assert.equal((await get('/styles/stick-man/engine/play.js')).status, 200);
  assert.equal((await get(`/api/projects/${name}/preview/styles/stick-man/engine/play.js`)).status, 200, 'the preview prefix is stripped for the reel folders');
  assert.equal((await get('/studio/film/composition.js')).status, 200);
  assert.match((await get('/film/panels/index.js')).text, /export const panels = \[\]/, 'the panel list is served at runtime');
  assert.equal((await get('/film/panels/../server.mjs')).status, 404);
  assert.equal((await get(`/api/projects/${name}/thumbnail/index.html`)).status, 404, 'thumbnails are off');
  assert.equal((await get('/films/../package.json')).status, 404);
  assert.match((await get(`/api/projects/${name}/files/film.json`)).text, /"title\\":\\"T/);
});

test('film-panels.patch applies to the vendored studio source, and the studio dependencies match what the vendored package pins', () => {
  const studio = join(process.cwd(), 'studio'), tmp = mkdtempSync(join(tmpdir(), 'studio-patch-'));
  after(() => rmSync(tmp, { recursive: true, force: true }));
  cpSync(join(studio, 'vendor/hyperframes/studio/src'), join(tmp, 'src'), { recursive: true });
  const r = spawnSync('patch', ['-p1', '--dry-run', '-i', join(studio, 'vendor/patches/film-panels.patch')], { cwd: tmp, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const pinned = JSON.parse(readFileSync(join(studio, 'vendor/hyperframes/studio/package.json'), 'utf8')).dependencies;
  const ours = JSON.parse(readFileSync(join(studio, 'package.json'), 'utf8')).dependencies;
  for (const [name, range] of Object.entries(pinned)) if (!name.startsWith('@hyperframes/')) assert.equal(ours[name], range, `${name} in studio/package.json`);
});

import { diffFilm, patchInPlace } from '../../studio/film/apply.js';

test('a changed act rebuilds in place; top-level keys, act count and act timing reload; an equal film is left alone', () => {
  const base = { title: 'T', voice: { words: [1] }, acts: [{ name: 'a', fps: 30, frames: [0, 9], light: { power: 1 } }, { name: 'b', fps: 30, frames: [10, 19], light: { power: 2 } }] };
  const edit = f => { const c = structuredClone(base); f(c); return c; };
  assert.deepEqual(diffFilm(base, structuredClone(base)), { kind: 'same' });
  assert.deepEqual(diffFilm(base, { ...structuredClone(base), title: 'T' }), { kind: 'same' });
  assert.deepEqual(diffFilm(base, edit(c => { c.acts[1].light.power = 5; })), { kind: 'acts', rebuild: [1] });
  assert.deepEqual(diffFilm(base, edit(c => { c.acts[0].light.power = 5; c.acts[1].light.power = 6; })), { kind: 'acts', rebuild: [0, 1] });
  assert.equal(diffFilm(base, edit(c => { c.title = 'U'; })).kind, 'reload');
  assert.equal(diffFilm(base, edit(c => { c.voice.words = [2]; })).kind, 'reload');
  assert.equal(diffFilm(base, edit(c => { c.acts.pop(); })).kind, 'reload');
  assert.equal(diffFilm(base, edit(c => { c.acts[0].frames = [0, 12]; })).kind, 'reload');
});

test('patchInPlace keeps the identity of nested objects and arrays', () => {
  const dst = { a: { b: 1, c: [1, 2] }, gone: 1 }, a = dst.a, c = dst.a.c;
  patchInPlace(dst, { a: { b: 2, c: [3] }, added: true });
  assert.deepEqual(dst, { a: { b: 2, c: [3] }, added: true });
  assert.ok(dst.a === a && dst.a.c === c);
});
