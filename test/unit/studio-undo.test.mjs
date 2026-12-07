import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 5800 + (process.pid % 500), name = `_undotest-${process.pid}`, film = `films/${name}`, file = path.join(ROOT, film, 'film.json');
const F0 = { acts: [{ frames: [0, 90], fps: 30, people: { cast: { a: { spec: 'X', at: [0, 0] } } }, things: { cup: { prop: 'mug' } }, effects: {} }, { frames: [91, 180], fps: 30, things: {} }] };
const text0 = JSON.stringify(F0, null, 2) + '\n';
let srv;
const post = (url, o) => new Promise((ok, no) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, method: 'POST', path: url, headers: { 'content-type': 'application/json' } }, res => { let s = ''; res.on('data', d => s += d); res.on('end', () => ok({ status: res.statusCode, body: JSON.parse(s) })); });
  r.on('error', no); r.end(JSON.stringify(o));
});

before(async () => {
  mkdirSync(path.join(ROOT, film), { recursive: true });
  writeFileSync(file, text0);
  srv = spawn(process.execPath, [path.join(ROOT, 'styles/stick-man/tools/run/studio.mjs'), film, '--port', String(PORT), '--no-open'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(ok => srv.stdout.once('data', ok));
});
after(() => { srv.kill(); rmSync(path.join(ROOT, film), { recursive: true, force: true }); });

test('a people edit answers the act as it was, and putting it back leaves film.json byte for byte', async () => {
  const r = await post('/api/people', { film, ops: [{ act: 0, path: ['things', 'cup'], value: { prop: 'glass' } }] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.prev, { 0: F0.acts[0] });
  assert.notEqual(readFileSync(file, 'utf8'), text0);
  const b = await post('/api/acts', { film, acts: r.body.prev });
  assert.equal(b.status, 200);
  assert.equal(readFileSync(file, 'utf8'), text0);
});

test('a world edit answers the act as it was; an effect added is gone after putting it back', async () => {
  const r = await post('/api/world', { film, kind: 'fxAdd', act: 0, fx: 'dust', f: 10 });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.prev, { 0: F0.acts[0] });
  assert.ok(JSON.parse(readFileSync(file, 'utf8')).acts[0].effects.dust_10);
  assert.equal((await post('/api/acts', { film, acts: r.body.prev })).status, 200);
  assert.equal(readFileSync(file, 'utf8'), text0);
});

test('putting acts back refuses an act that is not there or has no frames', async () => {
  assert.equal((await post('/api/acts', { film, acts: { 7: F0.acts[0] } })).status, 400);
  assert.equal((await post('/api/acts', { film, acts: { 0: { people: {} } } })).status, 400);
  assert.equal((await post('/api/acts', { film, acts: {} })).status, 400);
  assert.equal(readFileSync(file, 'utf8'), text0);
});
