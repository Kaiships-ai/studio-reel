import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fitSpan, reread } from '../../styles/stick-man/tools/run/studioreread.mjs';

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const al = (text, t0s) => ({ characters: [...text], character_start_times_seconds: t0s, character_end_times_seconds: t0s.map(t => t + 0.05) });

test('the new reading is squeezed into the old line span, every word in proportion', () => {
  const f = fitSpan([{ word: 'a', t0: 0.5, t1: 1.0 }, { word: 'b', t0: 1.5, t1: 2.5 }], [10, 12]);
  assert.equal(f.r, 1);
  assert.deepEqual(f.rows.map(w => [w.t0, w.t1]), [[10, 10.5], [11, 12]]);
  const g = fitSpan([{ word: 'a', t0: 0, t1: 1 }, { word: 'b', t0: 3, t1: 4 }], [10, 12]);
  assert.equal(g.r, 2);
  assert.deepEqual(g.rows.map(w => w.t0), [10, 11.5]);
  assert.throws(() => fitSpan([{ word: 'a', t0: 0, t1: 5 }], [10, 11]), /too far apart/);
});

test('read again: only that line changes, its words sit inside the old span, the voice file keeps its length', { skip: !hasFfmpeg && 'no ffmpeg' }, async () => {
  const root = path.join(tmpdir(), `reread-${process.pid}`), film = 'films/t', vo = path.join(root, film, 'vo');
  rmSync(root, { recursive: true, force: true }); mkdirSync(vo, { recursive: true });
  spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=6', '-ar', '48000', '-ac', '1', path.join(vo, 'vo.wav')]);
  const mp3 = path.join(root, 'new.mp3'); spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=500:duration=1.5', mp3]);
  const row = (line, i, word, t0, t1) => ({ line, i, word, t0, t1, est: false }), W = [row('L01', 0, 'one', 0.2, 0.8), row('L02', 0, 'two', 2, 2.6), row('L02', 1, 'three', 2.8, 3.6), row('L03', 0, 'four', 4.5, 5)];
  writeFileSync(path.join(vo, 'words.json'), JSON.stringify(W));
  mkdirSync(path.join(root, film, 'audio'), { recursive: true }); writeFileSync(path.join(root, film, 'audio/mix.wav'), 'old mix');
  writeFileSync(path.join(vo, 'script.json'), JSON.stringify({ lines: [{ id: 'L02', text: 'two three' }] }));
  writeFileSync(path.join(root, film, 'oneline.json'), JSON.stringify({ format: 'ricksclips' }));
  writeFileSync(path.join(root, film, 'film.json'), JSON.stringify({ acts: [], voice: { words: W } }));
  const reply = { audio_base64: readFileSync(mp3).toString('base64'), alignment: al('two three', [0.1, 0.15, 0.2, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95]) };
  const r = await reread({ root, film, line: 'L02', key: 'k', fetch: async () => ({ ok: true, json: async () => reply, headers: { get: () => '9' } }) });
  const N = JSON.parse(readFileSync(path.join(vo, 'words.json'), 'utf8'));
  assert.deepEqual(N.filter(w => w.line !== 'L02'), W.filter(w => w.line !== 'L02'));
  const l2 = N.filter(w => w.line === 'L02');
  assert.equal(l2.length, 2); assert.equal(l2[0].t0, 2); assert.equal(l2[1].t1, 3.6);
  assert.deepEqual(JSON.parse(readFileSync(path.join(root, film, 'film.json'), 'utf8')).voice.words, N);
  assert.ok(existsSync(path.join(vo, 'vo.prev.wav')));
  assert.ok(existsSync(path.join(root, film, 'audio/mix.stale.json')), 'the saved mix is marked out of date, so Make mixes the new reading');
  const dur = f => +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout;
  assert.ok(Math.abs(dur(path.join(vo, 'vo.wav')) - 6) < 0.05, 'the file keeps its length');
  assert.equal(r.line, 'L02');
  assert.deepEqual(r.wordRows, N); assert.deepEqual(r.voiceWords, N);
  assert.match(r.url, /^\/films\/t\/vo\/vo\.wav\?v=\d+$/);
  rmSync(root, { recursive: true, force: true });
});
