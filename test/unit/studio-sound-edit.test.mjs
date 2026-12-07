import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { soundRows, soundT, attachWord, attachFrame, wordUnder, NAMES } from '../../styles/stick-man/studio/sound.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const lineNo = s => Number(String(s).replace(/\D/g, ''));
const WJ = [{ line: 'L01', word: 'He' }, { line: 'L01', word: 'swings' }, { line: 'L01', word: 'and' }, { line: 'L01', word: 'swings,' }];
const WORDS = [['He', 0.1, 0.3, 1], ['swings', 0.4, 0.8, 1], ['and', 0.9, 1, 1], ['swings,', 1.2, 1.6, 1]];

test('a sound beat sits on its word, its frame, or its second occurrence of a repeated word', () => {
  assert.equal(soundT({ line: 'L01', on: 'swings' }, WORDS, 30, lineNo), 0.4);
  assert.equal(soundT({ line: 'L01', on: 'swings', nth: 2, offset: 3 }, WORDS, 30, lineNo), 1.2 + 0.1);
  assert.equal(soundT({ f: 60 }, WORDS, 30, lineNo), 2);
});

test('putting a sound on a word keeps its name and strength and drops its old pin', () => {
  const b = { do: 'sound', name: 'ting', strength: 0.4, f: 12, offset: 2 };
  attachWord(b, WJ, 3);
  assert.deepEqual(b, { do: 'sound', name: 'ting', strength: 0.4, line: 'L01', on: 'swings,', nth: 2 });
  attachFrame(b, 45);
  assert.deepEqual(b, { do: 'sound', name: 'ting', strength: 0.4, f: 45 });
});

test('the word under a time, and the rows of a film with sound beats', () => {
  assert.equal(wordUnder(WORDS, 0.5), 1);
  assert.equal(wordUnder(WORDS, 0.85), -1);
  const FJ = { acts: [{ beats: [{ do: 'set' }, { do: 'sound', name: 'whoosh', line: 'L01', on: 'He' }] }] };
  const rows = soundRows(FJ, WORDS, 30, lineNo);
  assert.deepEqual(rows.map(r => [r.act, r.name, r.t, r.own]), [[0, 'whoosh', 0.1, true]]);
  assert.ok(NAMES.includes('whoosh') && NAMES.includes('thud'));
});

const PORT = 6300 + (process.pid % 500);
let srv;
before(async () => {
  const film = `films/_sfxtest-${process.pid}`; mkdirSync(path.join(ROOT, film), { recursive: true });
  writeFileSync(path.join(ROOT, film, 'film.json'), '{"acts":[{}]}');
  srv = spawn(process.execPath, [path.join(ROOT, 'styles/stick-man/tools/run/studio.mjs'), film, '--port', String(PORT), '--no-open'], { stdio: ['ignore', 'pipe', 'inherit'] });
  srv.film = film; await new Promise(ok => srv.stdout.once('data', ok));
});
after(() => { srv.kill(); rmSync(path.join(ROOT, srv.film), { recursive: true, force: true }); });
const get = u => new Promise((ok, no) => http.get({ host: '127.0.0.1', port: PORT, path: u }, res => { const c = []; res.on('data', d => c.push(d)); res.on('end', () => ok({ status: res.statusCode, type: res.headers['content-type'], body: Buffer.concat(c) })); }).on('error', no));

const hasNumpy = process.env.STUDIO_PYTHON || spawnSync('python3', ['-c', 'import numpy']).status === 0 || ['default', 'full'].some(e => existsSync(path.join(ROOT, '.pixi/envs', e, 'bin/python')));
test('Preview: the bank sound comes back as a wav, a name outside the bank is refused', { skip: !hasNumpy && 'no python with numpy on this machine' }, async () => {
  const r = await get('/api/sfx?name=ting');
  assert.equal(r.status, 200); assert.equal(r.type, 'audio/wav'); assert.equal(r.body.subarray(0, 4).toString(), 'RIFF');
  assert.ok(r.body.length > 10000);
  assert.equal((await get('/api/sfx?name=nope')).status, 400);
  assert.equal((await get('/api/sfx?name=../x')).status, 400);
});
