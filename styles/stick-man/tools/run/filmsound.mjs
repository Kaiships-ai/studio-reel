// film.json's sound lane and voice: one-time import from a film's hand/layer.py CUES + vo/words.json.
//   node styles/stick-man/tools/run/filmsound.mjs films/<name>    writes film.json.sound and film.json.voice (frames, dB, asset ids)
// After this the film's mix is built from film.json alone (tools/run/filmmix.mjs); layer.py is no longer the source.
import fs from 'node:fs'; import path from 'node:path';
const dir = process.argv[2]; if (!dir) { console.error('usage: filmsound.mjs films/<name>'); process.exit(2); }
const at = f => path.join(dir, f), FJ = at('film.json'), F = JSON.parse(fs.readFileSync(FJ, 'utf8'));
const fps = F.acts[0].fps || 30, py = fs.readFileSync(at('hand/layer.py'), 'utf8');
const block = py.slice(py.indexOf('CUES = ['), py.indexOf('def load'));
const cues = [...block.matchAll(/\(([\d.]+),\s*'(\w+)',\s*(-?\d+),\s*(None|[\d.]+),\s*(True|False)\)/g)].map(([, t, n, db, end, dk], i) => ({
  id: `c${String(i + 1).padStart(2, '0')}`, asset: `audio/gen/${n}.mp3`, f: Math.round(Number(t) * fps), vol: Number(db), pan: 0, lane: 'sfx',
  ...(end === 'None' ? {} : { fadeAt: Math.round(Number(end) * fps) }), duck: dk === 'True' }));
if (cues.length !== 24) throw new Error(`expected 24 cues in layer.py, found ${cues.length}`);
F.sound = { fps, master: { lufs: -14, tp: -1.6 }, duck: { db: -7, padBefore: 0.04, padAfter: 0.06 },
  stems: ['vo_m', 'sfx', 'music', 'amb'].map(k => ({ id: k, asset: `audio/hand/stems/${k}.wav`, lane: k === 'vo_m' ? 'voice' : k })), cues };
F.voice = { asset: 'vo/vo.wav', words: JSON.parse(fs.readFileSync(at('vo/words.json'), 'utf8')) };
fs.writeFileSync(FJ, JSON.stringify(F) + '\n');
console.log(`film.json: sound ${cues.length} cues + ${F.sound.stems.length} stems, voice ${F.voice.words.length} words`);
