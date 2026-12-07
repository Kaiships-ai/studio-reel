import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { inRoot } from '../../styles/stick-man/tools/run/studiolive.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 5300 + (process.pid % 500), name = `_srvtest-${process.pid}`, film = `films/${name}`;
let srv;
const req = (method, url, { headers = {}, body } = {}) => new Promise((ok, no) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, method, path: url, headers }, res => { let s = ''; res.on('data', d => s += d); res.on('end', () => ok({ status: res.statusCode, body: s })); });
  r.on('error', no); r.end(body);
});
const post = (url, o, headers) => req('POST', url, { body: JSON.stringify(o), headers: { 'content-type': 'application/json', ...headers } });

before(async () => {
  mkdirSync(path.join(ROOT, film), { recursive: true });
  writeFileSync(path.join(ROOT, film, 'film.json'), '{"acts":[{}]}\n');
  srv = spawn(process.execPath, [path.join(ROOT, 'styles/stick-man/tools/run/studio.mjs'), film, '--port', String(PORT), '--no-open'], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(ok => srv.stdout.once('data', ok));
});
after(() => { srv.kill(); rmSync(path.join(ROOT, film), { recursive: true, force: true }); });

test('POST from another web page or without JSON is refused', async () => {
  const fb = { film, stage: 1, text: 'x' };
  assert.equal((await post('/api/feedback', fb, { origin: 'http://evil.example' })).status, 403);
  assert.equal((await req('POST', '/api/feedback', { body: JSON.stringify(fb), headers: { 'content-type': 'text/plain' } })).status, 403);
  assert.equal((await req('POST', '/api/feedback', { body: JSON.stringify(fb) })).status, 403);
  assert.ok(!existsSync(path.join(ROOT, film, 'lanes')), 'nothing was written');
  assert.equal((await post('/api/feedback', fb, { origin: `http://127.0.0.1:${PORT}` })).status, 200);
  assert.equal((await post('/api/feedback', fb)).status, 200, 'no Origin (curl, agents) is fine');
});

test('a film name that climbs out of films/ is refused', async () => {
  assert.equal((await post('/api/feedback', { film: 'films/..', stage: 1, text: 'x' })).status, 400);
  assert.ok(!existsSync(path.join(ROOT, 'lanes')));
  assert.equal((await req('GET', '/api/lanes?film=films/..')).status, 400);
});

test('a sibling of the checkout is not inside it, and /api/make?id= is checked', async () => {
  assert.equal(inRoot('/a/studio', '/a/studio/x.js'), true);
  assert.equal(inRoot('/a/studio', '/a/studio'), true);
  assert.equal(inRoot('/a/studio', '/a/studio-old/x.js'), false);
  assert.equal((await req('GET', '/api/make?id=../../x')).status, 400);
});

test('a malformed URL gets 400 and the server keeps answering', async () => {
  assert.equal((await req('GET', '/%')).status, 400);
  assert.equal((await req('GET', '/api/lanes?film=' + film)).status, 200, 'still alive');
});

test('a request whose Host is not 127.0.0.1 / localhost:<port> is refused (DNS rebinding), files and GET APIs included', async () => {
  for (const host of ['evil.example', `evil.example:${PORT}`, '127.0.0.1', `127.0.0.1:${PORT + 1}`]) {
    for (const url of ['/.env', '/package.json', '/api/history?film=' + film, '/api/lanes?film=' + film, '/api/check?film=' + film, '/api/places']) {
      const r = await req('GET', url, { headers: { host } });
      assert.equal(r.status, 403, `${host} ${url}`);
    }
    assert.equal((await post('/api/feedback', { film, stage: 1, text: 'x' }, { host })).status, 403, `${host} POST`);
  }
  assert.equal((await req('GET', '/package.json', { headers: { host: `localhost:${PORT}` } })).status, 200);
  assert.equal((await req('GET', '/package.json')).status, 200);
});

test('saving an edit or feedback does not change the build tag (the frame cache survives)', async () => {
  const tag = async () => JSON.parse((await req('GET', '/api/tag?film=' + film)).body).tag;
  const t0 = await tag();
  mkdirSync(path.join(ROOT, film, 'history'), { recursive: true });
  writeFileSync(path.join(ROOT, film, 'history', '1.json'), '{}');
  writeFileSync(path.join(ROOT, film, 'history.jsonl'), '{}\n');
  assert.equal((await post('/api/feedback', { film, stage: 2, text: 'y' })).status, 200);
  assert.equal(await tag(), t0, 'history and lanes are not part of what a frame is drawn from');
  writeFileSync(path.join(ROOT, film, 'scene.js'), 'x');
  assert.notEqual(await tag(), t0, 'a file the film draws from still changes it');
});
