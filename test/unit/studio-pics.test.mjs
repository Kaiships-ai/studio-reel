import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 5800 + (process.pid % 500), name = `_pictest-${process.pid}`, film = `films/${name}`, JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
let srv;
const req = (method, url, { headers = {}, body } = {}) => new Promise((ok, no) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, method, path: url, headers }, res => { const c = []; res.on('data', d => c.push(d)); res.on('end', () => ok({ status: res.statusCode, body: Buffer.concat(c) })); });
  r.on('error', no); r.end(body);
});
const pic = key => `/api/pic?film=${film}&key=${key}`;
before(async () => {
  mkdirSync(path.join(ROOT, film), { recursive: true });
  writeFileSync(path.join(ROOT, film, 'film.json'), '{"acts":[{}]}\n');
  srv = spawn(process.execPath, [path.join(ROOT, 'styles/stick-man/tools/run/studio.mjs'), film, '--port', String(PORT), '--no-open'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(ok => srv.stdout.once('data', ok));
});
after(() => { srv.kill(); rmSync(path.join(ROOT, film), { recursive: true, force: true }); });

test('a picture is 404 until it is put, then the same bytes come back from beside the film', async () => {
  assert.equal((await req('GET', pic('abc1-0'))).status, 404);
  assert.equal((await req('PUT', pic('abc1-0'), { headers: { 'content-type': 'image/jpeg' }, body: JPG })).status, 200);
  const g = await req('GET', pic('abc1-0'));
  assert.equal(g.status, 200); assert.deepEqual(g.body, JPG);
  assert.ok(existsSync(path.join(ROOT, film, '.studio/pics/abc1-0.jpg')));
});

test('a bad key, a non-jpeg body, another page or another content type is refused', async () => {
  const j = { 'content-type': 'image/jpeg' };
  assert.equal((await req('GET', pic('../x'))).status, 400);
  assert.equal((await req('PUT', pic('abc1-1'), { headers: j, body: Buffer.from('not a jpeg') })).status, 400);
  assert.equal((await req('PUT', pic('abc1-1'), { headers: { ...j, origin: 'http://evil.example' }, body: JPG })).status, 403);
  assert.equal((await req('PUT', pic('abc1-1'), { headers: { 'content-type': 'text/plain' }, body: JPG })).status, 403);
  assert.equal((await req('GET', pic('abc1-1'))).status, 404);
});
