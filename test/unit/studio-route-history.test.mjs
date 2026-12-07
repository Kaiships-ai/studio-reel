import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 5800 + (process.pid % 150), film = `films/_hist-${process.pid}`, file = path.join(ROOT, film, 'film.json');
let srv;
const call = (method, url, o) => new Promise((ok, no) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, method, path: url, headers: o ? { 'content-type': 'application/json' } : {} }, res => { let s = ''; res.on('data', d => s += d); res.on('end', () => ok(JSON.parse(s))); });
  r.on('error', no); r.end(o && JSON.stringify(o));
});
const rows = n => Array.from({ length: n }, (_, f) => ({ at: { f }, why: 'shot 1', cam: { pos: [3, 0, 1], aim: [0, 0, 1], focus: [0, 0, 1], lens: 30 } }));
const FILM = { acts: [{ frames: [0, 5], place: { set: 'world-home', setOpts: { world: 'home' } }, light: { light: { sun: [1, 1, 1], lit: [1, 1, 1], shade: [0.5, 0.5, 0.5], power: 1, hemi: 1, background: [0.5, 0.5, 0.5] }, grade: { exp: 1, sat: 1 }, haze: { color: [1, 1, 1] } }, people: { cast: { you: { spec: 'ENGINEER', at: [0, 0] } } }, camera: { direct: rows(6) } }] };

before(async () => {
  mkdirSync(path.join(ROOT, film), { recursive: true });
  writeFileSync(file, JSON.stringify(FILM, null, 1) + '\n');
  srv = spawn(process.execPath, [path.join(ROOT, 'styles/stick-man/tools/run/studio.mjs'), film, '--port', String(PORT), '--no-open'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(ok => srv.stdout.once('data', ok));
});
after(() => { srv.kill(); rmSync(path.join(ROOT, film), { recursive: true, force: true }); });

test('every kind of edit lands in History with a plain label, and Go back here returns that edit', async () => {
  assert.ok((await call('POST', '/api/edit', { film, act: 0, why: 'shot 1', edit: { size: 'close' } })).edit);
  assert.ok((await call('POST', '/api/camkey', { film, act: 0, f: 3 })).why);
  assert.ok((await call('POST', '/api/words', { film, size: 'L' })).captions);
  assert.ok((await call('POST', '/api/people', { film, ops: [{ act: 0, path: ['people', 'cast', 'you', 'costume'], value: ['sweater:sand'] }] })).ops);
  assert.ok((await call('POST', '/api/world', { film, act: 0, kind: 'light', preset: 'sunset' })).act === 0);
  assert.ok((await call('POST', '/api/world', { film, act: 0, kind: 'fxAdd', fx: 'dust', f: 2 })).act === 0);
  const h = await call('GET', `/api/history?film=${film}`);
  assert.deepEqual(h.map(x => x.what.split(' · ')[0]).reverse(), ['Camera', 'Camera', 'Words', 'People', 'Light', 'Effects']);
  assert.equal(new Set(h.map(x => x.what)).size, h.length);
  const oldest = h.at(-1);
  await call('POST', '/api/restore', { film, id: oldest.id });
  const camEdit = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual(camEdit.acts[0].camera.edit, { 'shot 1': { size: 'close' } });
  assert.ok(!('words' in camEdit.acts[0]));
});
