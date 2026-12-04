// The format's own voice for a film: one take of the voice-directed script, read with its tags, plus word times.
//   node styles/stick-man/tools/run/voicetake.mjs films/<slug> --format <name>
// Reads films/<slug>/vo/direction.json ({ lines }: the script's lines with delivery, emphasis, parts, pause_before) and the
// format's `voice` (formats/<name>.json: provider, model, voice_id, settings, output_format). Today one provider:
// ElevenLabs POST /v1/text-to-speech/<voice_id>/with-timestamps with the tagged text in the model's form (voicedirect.mjs).
// Writes vo/take.txt (what was sent), vo/take.mp3, vo/vo.wav (48 kHz mono), vo/words.json (the rows align.py writes, from
// the provider's own character times), vo/take.json (the request without the key, the bill, the seconds).
// Exit 1 on any provider error, with the reason: oneline.mjs then falls back to its Gemini / Kokoro voice and logs it.
// The key is ELEVENLABS_API_KEY from the library root's .env (or the environment); it is never printed or written.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { run } from '../../../../kit/env.mjs';
import { readFormat } from './oneline-plan.mjs';
import { taggedScript, forModel, wordsFromAlignment, spokenWords } from './voicedirect.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/** a key from <root>/.env, else the environment; null when neither has it */
export function envKey(name, root = ROOT, env = process.env) {
  const f = path.join(root, '.env');
  if (fs.existsSync(f)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = l.match(new RegExp(`^\\s*${name}\\s*=\\s*(.*)$`));
    if (m && m[1].trim()) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  return env[name] || null;
}
export const elevenKey = (root = ROOT, env = process.env) => envKey('ELEVENLABS_API_KEY', root, env);

/** one ElevenLabs take: { audio: Buffer, alignment, billed } or throws an Error whose message never holds the key */
export async function elevenTake({ text, voice, key, fetch = globalThis.fetch, timeoutMs = 300000 }) {
  if (voice.provider !== 'elevenlabs') throw new Error(`voice provider "${voice.provider}" is not elevenlabs`);
  if (!key) throw new Error('no ELEVENLABS_API_KEY in .env');
  const url = `https://api.elevenlabs.io${voice.endpoint.replace('{voice_id}', voice.voice_id)}?output_format=${voice.output_format}`;
  let r;
  try {
    r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'xi-api-key': key },
      body: JSON.stringify({ text, model_id: voice.model, voice_settings: voice.settings }), signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) { throw new Error(`elevenlabs: ${String(e.message || e).split(key).join('<key>')}`); }
  if (!r.ok) throw new Error(`elevenlabs HTTP ${r.status}: ${(await r.text()).slice(0, 300).split(key).join('<key>')}`);
  const J = await r.json();
  if (!J.audio_base64 || !J.alignment) throw new Error('elevenlabs: no audio_base64 or alignment in the reply');
  return { audio: Buffer.from(J.audio_base64, 'base64'), alignment: J.alignment, billed: r.headers.get('character-cost') };
}

const toWav = (mp3, wav) => {
  const r = run('ffmpeg', ['-y', '-v', 'error', '-i', mp3, '-ac', '1', '-ar', '48000', wav], { capture: true, timeout: 120000 });
  if (r.error || r.status) throw new Error(`ffmpeg: ${r.stderr || r.error?.message}`);
};

/** the take for a film folder: writes the files above and returns the take record. fetch and the wav step are injectable (tests) */
export async function voiceTake(film, F, { key = elevenKey(), fetch, wav = toWav } = {}) {
  const V = F.voice || {}, vo = path.join(film, 'vo');
  if (!V.provider) throw new Error(`format ${F.format} has no voice provider`);
  const D = JSON.parse(fs.readFileSync(path.join(vo, 'direction.json'), 'utf8'));
  const text = forModel(taggedScript(D), V.model), t = Date.now();
  fs.writeFileSync(path.join(vo, 'take.txt'), text);
  const T = await elevenTake({ text, voice: V, key, fetch });
  const words = wordsFromAlignment(T.alignment, D.lines);   // before any file: a take whose words are not the script's is no take
  fs.writeFileSync(path.join(vo, 'take.mp3'), T.audio);
  wav(path.join(vo, 'take.mp3'), path.join(vo, 'vo.wav'));
  fs.writeFileSync(path.join(vo, 'words.json'), JSON.stringify(words, null, 0));
  const ends = T.alignment.character_end_times_seconds;
  const rec = { provider: V.provider, model: V.model, voice: V.voice_name, voice_id: V.voice_id, settings: V.settings, output_format: V.output_format,
    chars_sent: text.length, billed: T.billed, seconds: +ends.at(-1).toFixed(2), words: words.length, wall_s: +((Date.now() - t) / 1000).toFixed(1) };
  fs.writeFileSync(path.join(vo, 'take.json'), JSON.stringify(rec, null, 1) + '\n');
  return rec;
}

/** a take made before (an approved voice-director take): <take>.mp3 and its <take>-timeline.json ({ lines: [{ id,
 *  text, words: [{ w, t0, t1 }] }] }) checked against the script's lines: { T, rows } (the vo/words.json rows). Throws when the
 *  take's lines are not the script's, word for word: a take of another script is no take. Writes nothing. */
export function takeRows(mp3, lines) {
  const tl = mp3.replace(/\.mp3$/i, '') + '-timeline.json';
  if (!/\.mp3$/i.test(mp3) || !fs.existsSync(mp3)) throw new Error(`--take: no take ${mp3} (an .mp3)`);
  if (!fs.existsSync(tl)) throw new Error(`--take: no word times ${tl} beside the take`);
  const T = JSON.parse(fs.readFileSync(tl, 'utf8')), byId = new Map((T.lines || []).map(l => [l.id, l])), rows = [];
  if ((T.lines || []).length !== lines.length) throw new Error(`--take: the take has ${(T.lines || []).length} lines, the script ${lines.length}`);
  for (const l of lines) {
    const t = byId.get(l.id), want = spokenWords(l.text);
    if (!t || t.text !== l.text) throw new Error(`--take: ${l.id} reads "${t?.text ?? '(no line)'}", the script says "${l.text}"`);
    const got = (t.words || []).flatMap(w => spokenWords(w.w).map(x => ({ ...w, w: x })));
    if (got.length !== want.length || got.some((w, i) => w.w !== want[i])) throw new Error(`--take: ${l.id} word times do not match its words`);
    got.forEach((w, i) => { if (/[a-z0-9]/i.test(want[i])) rows.push({ line: l.id, i, word: want[i], t0: +(+w.t0).toFixed(3), t1: +(+w.t1).toFixed(3), est: false }); });
  }
  if (!rows.length) throw new Error('--take: the take has no spoken word');
  return { T, rows };
}

/** the checked take becomes the film's vo/ files, the same ones voiceTake writes. No provider is called. */
export function reuseTake(film, mp3, lines, { wav = toWav } = {}) {
  const { T, rows } = takeRows(mp3, lines);
  const vo = path.join(film, 'vo'), sha = crypto.createHash('sha256').update(fs.readFileSync(mp3)).digest('hex');
  if (path.resolve(mp3) !== path.resolve(vo, 'take.mp3')) fs.copyFileSync(mp3, path.join(vo, 'take.mp3'));
  wav(path.join(vo, 'take.mp3'), path.join(vo, 'vo.wav'));
  fs.writeFileSync(path.join(vo, 'words.json'), JSON.stringify(rows, null, 0));
  const rec = { reused: path.basename(mp3), sha256: sha, take: T.take || null, seconds: T.audio_sec ?? +rows.at(-1).t1.toFixed(2), words: rows.length };
  fs.writeFileSync(path.join(vo, 'take.json'), JSON.stringify(rec, null, 1) + '\n');
  return rec;
}

/** the take file an approval names (script-approved.json `take` or `voice.take`, e.g. "r2fix-b.mp3 (Roger, eleven_v4)"), or null */
export const approvedTake = A => (String(A?.take ?? A?.voice?.take ?? '').match(/[^\s/]+\.mp3\b/i) || [null])[0];

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [film, flag, name] = process.argv.slice(2);
  if (!film || flag !== '--format' || !name) { console.error('usage: voicetake.mjs films/<slug> --format <name>'); process.exit(2); }
  const { format: F, error } = readFormat(name);
  if (error) { console.error(error); process.exit(2); }
  try { console.log(`take ${JSON.stringify(await voiceTake(path.resolve(film), F))}`); }
  catch (e) { console.error(String(e.message || e)); process.exit(1); }
}
