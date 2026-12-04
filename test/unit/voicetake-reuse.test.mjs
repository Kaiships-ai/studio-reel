import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { reuseTake } from '../../styles/stick-man/tools/run/voicetake.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/voice-director/bulls-r2.json'), 'utf8'));
const wav = (mp3, out) => fs.writeFileSync(out, 'WAV ' + fs.readFileSync(mp3, 'utf8'));

function take(edit = T => T) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'take-')), film = path.join(dir, 'film');
  fs.mkdirSync(path.join(film, 'vo'), { recursive: true });
  let t = 0;
  const T = edit({ take: 'elevenlabs:Roger-v4', audio_sec: 66.64, lines: S.lines.map(l => ({ id: l.id, text: l.text,
    words: l.text.split(/\s+/).filter(Boolean).map(w => ({ w, t0: t, t1: (t += 0.3) })) })) });
  fs.writeFileSync(path.join(dir, 'r2fix-b.mp3'), 'MP3');
  fs.writeFileSync(path.join(dir, 'r2fix-b-timeline.json'), JSON.stringify(T));
  return { film, mp3: path.join(dir, 'r2fix-b.mp3') };
}

test('the approved take becomes vo/take.mp3, vo.wav and words.json, one row per script word', () => {
  const { film, mp3 } = take(), r = reuseTake(film, mp3, S.lines, { wav });
  const rows = JSON.parse(fs.readFileSync(path.join(film, 'vo/words.json'), 'utf8'));
  const words = S.lines.flatMap(l => l.text.replace(/"/g, ' ').split(/\s+/).filter(Boolean));
  assert.equal(rows.length, words.length);
  assert.deepEqual(rows.map(w => w.word), words);
  assert.deepEqual(rows[0], { line: 'L01', i: 0, word: 'He', t0: 0, t1: 0.3, est: false });
  assert.equal(fs.readFileSync(path.join(film, 'vo/take.mp3'), 'utf8'), 'MP3');
  assert.equal(fs.readFileSync(path.join(film, 'vo/vo.wav'), 'utf8'), 'WAV MP3');
  assert.equal(r.reused, 'r2fix-b.mp3'); assert.equal(r.seconds, 66.64); assert.equal(r.words, words.length);
});

for (const [what, edit] of [
  ['a changed word', T => { T.lines[2].text = T.lines[2].text.replace('red', 'blue'); return T; }],
  ['a missing line', T => { T.lines.pop(); return T; }],
  ['an extra line', T => { T.lines.push({ id: 'L99', text: 'Extra.', words: [{ w: 'Extra.', t0: 70, t1: 71 }] }); return T; }],
  ['word times off by one', T => { T.lines[0].words.pop(); return T; }],
  ['a word time on another word', T => { T.lines[1].words[0].w = 'A'; return T; }],
]) test(`control: a take with ${what} is refused before any file`, () => {
  const { film, mp3 } = take(edit);
  assert.throws(() => reuseTake(film, mp3, S.lines, { wav }), /--take/);
  assert.deepEqual(fs.readdirSync(path.join(film, 'vo')), []);
});

test('quotes are not part of a word: the rows are the words wordsFromAlignment writes', () => {
  const { film, mp3 } = take();
  reuseTake(film, mp3, S.lines, { wav });
  const rows = JSON.parse(fs.readFileSync(path.join(film, 'vo/words.json'), 'utf8')).filter(r => r.line === 'L03');
  assert.ok(rows.every(r => !r.word.includes('"')));
  assert.ok(rows.some(r => r.word === 'Hey,'));
});

test('control: a take that is not an .mp3 is refused', () => {
  const { film, mp3 } = take(), wavFile = mp3.replace(/\.mp3$/, '.wav'); fs.copyFileSync(mp3, wavFile);
  assert.throws(() => reuseTake(film, wavFile, S.lines, { wav }), /an \.mp3/);
});

test('control: no timeline beside the take is refused', () => {
  const { film, mp3 } = take(); fs.rmSync(mp3.replace(/\.mp3$/, '-timeline.json'));
  assert.throws(() => reuseTake(film, mp3, S.lines, { wav }), /no word times/);
});

test('oneline --take: the voice stage reads the take, no provider runs, the run goes on to the story reel', async () => {
  const { voiceRun } = await import('./oneline-voice-run.mjs');
  const { mp3 } = take();
  const r = voiceRun({ args: ['--take', mp3], gemini: 'down' });
  assert.deepEqual(r.stages.slice(0, 5), ['film', 'script', 'places', 'voice', 'storyreel'], r.stderr);
  assert.equal(r.log.voice_engine, 'take:r2fix-b.mp3');
  assert.match(r.log.voice, /^take length 66\.64 s \(reused [0-9a-f]{12}\)$/);
  assert.equal(r.log.voice_error, undefined);
  assert.equal(r.vo['vo/vo.wav'], 'MP3');
  assert.equal(JSON.parse(r.vo['vo/take.json']).reused, 'r2fix-b.mp3');
});

test('control: oneline --take with no .mp3 stops before the film', async () => {
  const { voiceRun } = await import('./oneline-voice-run.mjs');
  const r = voiceRun({ args: ['--take', '/nonexistent/take.mp3'] });
  assert.equal(r.exit, 2); assert.deepEqual(r.stages, []);
  assert.match(r.stderr, /--take <take\.mp3>: an existing \.mp3/);
});
