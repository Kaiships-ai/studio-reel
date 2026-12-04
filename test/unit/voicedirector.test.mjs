// voice-director (styles/stick-man/tools/run/voicedirect.mjs, voicetake.mjs, voiceqa.mjs): the script Kai approved on 02/12
// (bulls-r2, read by Roger on eleven_v4) is the fixture that must pass and reproduce, character for character, the tagged
// text he approved and the text that was sent; each rule has a control that must fail or warn. No real API call: the
// ElevenLabs layer is a mocked fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { readFormat } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { check, warnings } from '../../styles/stick-man/tools/run/scriptdirector-check.mjs';
import { tagged, clean, taggedScript, cleanScript, forModel, directionFaults, directionWarnings, wordsFromAlignment, narrationSpans, moodDrops, warningPitch, lengthWarnings } from '../../styles/stick-man/tools/run/voicedirect.mjs';
import { voiceTake, elevenKey } from '../../styles/stick-man/tools/run/voicetake.mjs';
import { judge } from '../../styles/stick-man/tools/run/voiceqa.mjs';
import { voiceRun } from './oneline-voice-run.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FX = path.join(ROOT, 'test/fixtures/voice-director');
const F = readFormat('ricksclips').format;
const read = f => JSON.parse(fs.readFileSync(path.join(FX, f), 'utf8'));
const bulls = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/s3-world/bulls-r2-places.json'), 'utf8')), APPROVED = read('bulls-r2.approved.json'), DROP = read('drop-L02-L03.json');

test('the approved bulls-r2 passes every check, and the code derives exactly what Kai approved and what was sent', () => {
  const S = bulls();
  assert.deepEqual(check(S, F), []);
  assert.equal(taggedScript(S), APPROVED.tagged_script);
  assert.equal(cleanScript(S), APPROVED.clean_script);
  assert.equal(forModel(taggedScript(S), 'eleven_v4'), APPROVED.sent_to_v4);
  assert.deepEqual(warnings(S, F).filter(w => /mood drop|warning L/.test(w)), [], 'no voice warning on the approved script');
});

test('captions never carry a tag or **: the clean text of every line, and a tag written into text is a fault', () => {
  const S = bulls();
  for (const l of S.lines) { assert.doesNotMatch(clean(l), /[[\]*]/, l.id); assert.match(tagged(l), /^\[/, l.id); }
  S.lines[0].text = S.lines[0].text.replace('tablecloth', '**tablecloth**');
  assert.match(check(S, F).join('\n'), /voice: line 1 \(L01\): a tag or \*\* in the text/);
  const T = bulls(); T.lines[2].parts[1].text = '[laughing] ' + T.lines[2].parts[1].text;
  assert.match(check(T, F).join('\n'), /L03\) part 2: a tag or \*\* in the text/);
});

const faults = mut => { const S = bulls(); mut(S); return check(S, F).join('\n'); };
test('controls: each contract rule fails on a clear violation', () => {
  assert.match(faults(S => { delete S.lines[3].delivery; }), /L04\): delivery "" is 0 words/);
  assert.match(faults(S => { S.lines[3].delivery = 'slow, warm, dry, amused'; }), /L04\): delivery "slow, warm, dry, amused" is 4 words/);
  assert.match(faults(S => { S.lines[3].delivery = 'operatic'; }), /delivery word "operatic" is not in the format's voice.direction.words/);
  assert.match(faults(S => { S.lines[0].emphasis = ['banana']; }), /L01\): emphasis "banana" is not a word of the line/);
  assert.match(faults(S => { S.lines[5].emphasis = ['left', 'right', 'laughing']; }), /L06\): 3 emphasis words \(at most 2 a line\)/);
  assert.match(faults(S => { S.lines[1].emphasis = ['gate', 'laughs']; }), /L02\): 2 emphasis words in sentence 1 \(at most 1\)/);
  assert.match(faults(S => { S.lines[2].who = 'matador'; }), /L03\): who "matador" voices no part of the line/);
  assert.match(faults(S => { S.lines[2].parts[0].text = 'An old farmer holds out a red cape.'; }), /L03\): the parts joined are not the line's text/);
  assert.match(faults(S => { S.lines[8].pause_before = 3; }), /L09\): pause_before 3 s \(0-2\)/);
  assert.match(faults(S => { for (const k of [2, 7]) { S.lines[k].parts.forEach(p => delete p.who); delete S.lines[k].who; } }), /character lines: 0; the format wants 1-2/);
  assert.match(faults(S => { S.lines[3].parts = [{ text: S.lines[3].text, who: 'grandma', delivery: 'teasing' }]; }), /character lines: 3; the format wants 1-2/);
  assert.equal(faults(S => { S.lines[0].emphasis = []; }), '', 'emphasis is a most, never a must');
});

test('[plain] right after a laugh or high-energy line warns (the L02 -> L03 drop Kai heard), the fix does not; a lower warning line warns', () => {
  assert.match(directionWarnings(DROP).join('\n'), /mood drop: L03 \[plain\] right after L02 \[brisk, amused\]/);
  assert.deepEqual(directionWarnings({ lines: bulls().lines.slice(1, 3) }), []);
  const S = bulls(); S.lines[6].delivery = 'lower, slow';
  assert.match(directionWarnings(S).join('\n'), /warning L07: \[lower, slow\] asks for a lower pitch/);
  assert.match(warnings({ lines: [{ text: 'A line.' }] }, F).join('\n'), /no delivery tags/, 'an undirected script warns');
});

test('measured mood drop on the real takes: the [plain] take warns at L03 (11.8 st under L02), the approved take does not', () => {
  const lim = F.voice.direction.mood_drop, cls = Object.fromEntries(bulls().lines.map(l => [l.id, l.class]));
  const rows = t => DROP.measured[t].rows.map(r => ({ ...r, class: cls[r.id] }));
  assert.match(moodDrops(rows('before'), lim).join('\n'), /mood drop: L03 is 11.83 semitones under L02/);
  assert.doesNotMatch(moodDrops(rows('after'), lim).join('\n'), /L03 is/);
  assert.doesNotMatch(moodDrops(rows('after'), lim).join('\n'), /L07/, 'a warning line is judged by warningPitch, not twice');
});

test('the approved take\'s warning L07 is flagged against both neighbours (Rick: quieter and slower, never lower); voiceqa reports it', () => {
  const cls = Object.fromEntries(bulls().lines.map(l => [l.id, l.class])), rows = DROP.measured.after.rows.map(r => ({ ...r, class: cls[r.id] }));
  assert.deepEqual(warningPitch(rows, 2).map(w => w.split(' (')[0]), ['warning pitch: L07 is 7.84 semitones under L06', 'warning pitch: L07 is 7.04 semitones under L08']);
  assert.match(judge({ seconds: 63, asr_pct: 99, rows }, F).warnings.join('\n'), /warning pitch: L07 is 7.84 semitones under L06 \(limit 2\).*warning recipe/);
});

// boundaries: each limit passes at the limit and warns one step past it (kills a limit scaled up, or < turned <=)
const row = (id, f0, loud, cls = 'narrate') => ({ id, class: cls, f0, loud });
test('moodDrops: 2 st and 2 dB pass, 2.01 warns, under the format\'s limits and the default; 6 st and 6 dB always warn', () => {
  assert.deepEqual(F.voice.direction.mood_drop, { st: 2, db: 2 });
  for (const lim of [F.voice.direction.mood_drop, undefined]) {
    const md = rs => moodDrops(rs, lim);
    assert.deepEqual(md([row('A', 5, -20), row('B', 3, -22)]), [], 'exactly 2 st and 2 dB down');
    assert.deepEqual(md([row('A', 5, -20), row('B', 2.99, -20)]), ['mood drop: B is 2.01 semitones under A (limit 2)']);
    assert.deepEqual(md([row('A', 5, -20), row('B', 5, -22.01)]), ['mood drop: B is 2.01 dB quieter than A (limit 2)']);
    assert.equal(md([row('A', 9, -20), row('B', 3, -20)]).length, 1, '6 st');
    assert.equal(md([row('A', 5, -20), row('B', 5, -26)]).length, 1, '6 dB');
    assert.deepEqual(md([row('A', 5, -20), row('B', 9, -20), row('C', 12, -19)]), [], 'rising is never a drop');
  }
});
test('warningPitch: 2 st under a neighbour passes, 2.01 warns, on either side; louder or quieter is not its business', () => {
  assert.deepEqual(warningPitch([row('A', 5, -20), row('W', 3, -30, 'warning'), row('C', 5, -20)]), []);
  assert.deepEqual(warningPitch([row('A', 5, -20), row('W', 2.99, -21, 'warning')]).map(w => w.split(' (')[0]), ['warning pitch: W is 2.01 semitones under A']);
  assert.deepEqual(warningPitch([row('W', 2.99, -21, 'warning'), row('C', 5, -20)]).map(w => w.split(' (')[0]), ['warning pitch: W is 2.01 semitones under C']);
  assert.deepEqual(warningPitch([row('A', 5, -20), row('N', 2.99, -21)]), [], 'only a warning line');
  assert.equal(warningPitch([row('A', 9, -20), row('W', 3, -20, 'warning')], 2).length, 1, '6 st');
});
test('lengthWarnings: 60 and 66 s pass; 59.9 s (too short) and 66.1 s (too long) warn', () => {
  assert.deepEqual(lengthWarnings(60, F), []); assert.deepEqual(lengthWarnings(66, F), []);
  assert.deepEqual(lengthWarnings(59.9, F), ['length: the take is 59.9 s; the format wants 60-66 s (cut a story beat, never speed up)']);
  assert.match(lengthWarnings(66.1, F).join(''), /the take is 66.1 s/);
  assert.deepEqual(lengthWarnings(10, {}), [], 'no target, no warning');
});
test('directionFaults: pause_before is over 0 and at most 2 s', () => {
  const at = v => { const S = bulls(); S.lines[8].pause_before = v; return directionFaults(S, F).filter(e => /pause_before/.test(e)); };
  for (const v of [0.01, 0.5, 2]) assert.deepEqual(at(v), [], `${v} s`);
  for (const v of [0, -0.5, 2.01]) assert.deepEqual(at(v), [`line 9 (L09): pause_before ${v} s (0-2)`], `${v} s`);
});

test('the length is measured in seconds on the take: 60-66 s; the word range is only the estimate at the voice\'s measured rate', () => {
  assert.deepEqual(F.target.seconds, [60, 66]);
  assert.deepEqual(F.target.words, F.target.seconds.map(s => Math.round(s * F.voice.rate_wps)));
  assert.equal(F.voice.rate_wps, +(192 / 66.64).toFixed(2), 'the approved take: 192 words in 66.64 s');
  const ok = judge({ seconds: 63.2, asr_pct: 100, rows: [] }, F), long = judge({ seconds: 66.64, asr_pct: 100, rows: [] }, F);
  assert.deepEqual(ok.warnings, []);
  assert.match(long.warnings.join('\n'), /length: the take is 66.6 s; the format wants 60-66 s/);
  assert.match(judge({ seconds: 63, asr_pct: 91.2, rows: [] }, F).warnings.join('\n'), /words heard: 91.2 %; the format wants 95 %/);
});

test('the format voice is the one Kai approved: Roger on eleven_v4, stability 0, with timestamps; Gemini Achird the fallback', () => {
  const V = F.voice;
  assert.deepEqual([V.provider, V.model, V.voice_name, V.voice_id, V.settings, V.output_format, V.endpoint, V.fallback],
    ['elevenlabs', 'eleven_v4', 'Roger', 'CwhRBWXzGAHq8TQ4Fs17', { stability: 0 }, 'mp3_44100_128', '/v1/text-to-speech/{voice_id}/with-timestamps', { provider: 'gemini', speaker: 'Achird' }]);
  assert.equal(V.speaker, 'Achird', 'the flag-off voice is untouched');
});

// a fake ElevenLabs alignment: every character of the sent text, 50 ms each
const fakeAlign = text => ({ characters: [...text], character_start_times_seconds: [...text].map((_, k) => k * 0.05), character_end_times_seconds: [...text].map((_, k) => k * 0.05 + 0.05) });

test('word times from the provider\'s alignment are the rows align.py writes; a word read wrong is refused', () => {
  const S = bulls(), rows = wordsFromAlignment(fakeAlign(APPROVED.sent_to_v4), S.lines);
  assert.equal(rows.length, 192);
  assert.deepEqual(Object.keys(rows[0]), ['line', 'i', 'word', 't0', 't1', 'est']);
  assert.deepEqual(rows.filter(r => r.line === 'L03').slice(14, 16).map(r => r.word), ['Hey,', 'picnic']);
  assert.equal(narrationSpans(S.lines, rows).find(s => s.id === 'L03').spans.length, 1, 'the farmer\'s part is left out of the mood measure');
  assert.throws(() => wordsFromAlignment(fakeAlign(APPROVED.sent_to_v4.replace('PICNIC', 'PIZZA')), S.lines), /L03 word 15 "picnic" was read as "PIZZA"/);
  assert.throws(() => wordsFromAlignment(fakeAlign(APPROVED.sent_to_v4 + ' Encore.'), S.lines), /1 word\(s\) read that are not in the script/);
});

function film() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vd-')), S = bulls();
  fs.mkdirSync(path.join(dir, 'vo'));
  fs.writeFileSync(path.join(dir, 'vo/direction.json'), JSON.stringify({ lines: S.lines }));
  return dir;
}
const KEY = 'sk_test_never_print_me_0123456789';

test('voice take with a mocked HTTP layer: one request in the format\'s settings, the files the next stages read, no key anywhere', async () => {
  const dir = film(), calls = [];
  try {
    const fetch = async (url, init) => {
      calls.push({ url, init });
      const body = JSON.parse(init.body);
      return { ok: true, status: 200, headers: new Map([['character-cost', '1034']]), json: async () => ({ audio_base64: Buffer.from('ID3fake').toString('base64'), alignment: fakeAlign(body.text) }) };
    };
    const rec = await voiceTake(dir, F, { key: KEY, fetch, wav: (mp3, wav) => fs.copyFileSync(mp3, wav) });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.elevenlabs.io/v1/text-to-speech/CwhRBWXzGAHq8TQ4Fs17/with-timestamps?output_format=mp3_44100_128');
    assert.equal(calls[0].init.headers['xi-api-key'], KEY);
    assert.deepEqual(JSON.parse(calls[0].init.body), { text: APPROVED.sent_to_v4, model_id: 'eleven_v4', voice_settings: { stability: 0 } });
    for (const f of ['take.txt', 'take.mp3', 'vo.wav', 'words.json', 'take.json']) assert.ok(fs.existsSync(path.join(dir, 'vo', f)), f);
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'vo/words.json'), 'utf8')).length, 192);
    assert.equal(rec.billed, '1034');
    for (const f of fs.readdirSync(path.join(dir, 'vo'))) assert.ok(!fs.readFileSync(path.join(dir, 'vo', f), 'utf8').includes(KEY), `${f} holds the key`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a provider error throws without the key (oneline then falls back) and writes no take', async () => {
  const dir = film();
  try {
    const fetch = async () => ({ ok: false, status: 401, text: async () => `{"detail":"invalid api key ${KEY}"}` });
    await assert.rejects(voiceTake(dir, F, { key: KEY, fetch, wav: () => {} }), e => /elevenlabs HTTP 401/.test(e.message) && !e.message.includes(KEY));
    await assert.rejects(voiceTake(dir, F, { key: KEY, fetch: async () => { throw new Error(`socket hang up ${KEY}`); }, wav: () => {} }), e => /elevenlabs: socket hang up <key>/.test(e.message));
    await assert.rejects(voiceTake(dir, F, { key: null, fetch, wav: () => {} }), /no ELEVENLABS_API_KEY/);
    await assert.rejects(voiceTake(dir, readFormat('what-if').format, { key: KEY, fetch, wav: () => {} }), /has no voice provider/);
    assert.ok(!fs.existsSync(path.join(dir, 'vo/words.json')) && !fs.existsSync(path.join(dir, 'vo/take.mp3')));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vd-env-'));
  try {
    fs.writeFileSync(path.join(root, '.env'), `GOOGLE_API_KEY=x\nELEVENLABS_API_KEY="${KEY}"\n`);
    assert.equal(elevenKey(root, {}), KEY);
    assert.equal(elevenKey(path.join(root, 'none'), { ELEVENLABS_API_KEY: 'e' }), 'e');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// oneline's voice stage, run for real (oneline-voice-run.mjs: the repo's tools in a temp copy, python and ffmpeg faked)
const MAIN = fs.readFileSync(path.join(FX, 'oneline.main-6772e662.mjs.txt'), 'utf8');   // origin/main before #255
const WRITTEN_BEFORE_THE_CALL = ['vo/direction.json', 'vo/take.txt'];
const without = (vo, ks) => Object.fromEntries(Object.entries(vo).filter(([k]) => !ks.includes(k)));
test('no ElevenLabs key: the format voice falls back to Gemini (logged), and the voice stage is main\'s Gemini / Kokoro one beside its own records', () => {
  for (const gemini of ['ok', 'down']) {
    const now = voiceRun({ gemini }), main = voiceRun({ gemini, source: MAIN });
    assert.deepEqual(now.stages.slice(0, 5), ['film', 'script', 'places', 'voice', 'storyreel'], now.stderr);
    assert.deepEqual(main.stages, ['film', 'script', 'voice', 'build', 'music'], main.stderr);
    assert.deepEqual(without(now.vo, WRITTEN_BEFORE_THE_CALL), main.vo, `vo/ files, Gemini ${gemini}`);
    assert.equal(JSON.parse(now.vo['vo/direction.json']).lines.length, 12); assert.equal(now.vo['vo/take.txt'], APPROVED.sent_to_v4);
    assert.match(now.log.voice_format_error, /no ELEVENLABS_API_KEY/);
    const LATER = ['acts', 'promises', 'failed', 'recipe', 'template', 'size', 'defaults', 'storyreel', 'stopped', 'retake', 'places', 'voice_format_error', 'voice_error'];
    const unset = P => P && { ...P, places: P.places?.map(({ set, ...p }) => p) };
    const upToVoice = L => Object.fromEntries(Object.entries(L).filter(([k]) => !LATER.includes(k)).map(([k, v]) => [k, k === 'plan' ? unset(v) : v]));
    assert.deepEqual(upToVoice(now.log), upToVoice(main.log), `oneline.json, Gemini ${gemini}`);
    assert.equal(now.log.voice_engine, gemini === 'ok' ? 'gemini' : 'kokoro');
    if (gemini === 'down') assert.match(now.log.voice_error, /503 unavailable/);
  }
});
test('no key at all (no .env, no environment key): ElevenLabs and Gemini are skipped with their reasons and Kokoro reads', () => {
  const r = voiceRun({ dotenv: false });
  assert.ok(r.stages.includes('voice'), r.stderr);
  assert.equal(r.log.voice_engine, 'kokoro');
  assert.match(r.log.voice_format_error, /no ELEVENLABS_API_KEY/);
  assert.equal(r.log.voice_error, 'no GOOGLE_API_KEY in .env or the environment');
  assert.match(r.vo['vo/vo.wav'], /^KOKORO /);
});
test('control: no Kokoro model at the end of the chain stops the voice stage naming the missing files and how to fetch them', () => {
  const r = voiceRun({ dotenv: false, kokoroModel: false });
  assert.equal(r.exit, 2); assert.equal(r.log.failed.stage, 'voice');
  assert.match(r.log.failed.error, /the Kokoro offline voice has no model: core\/tts\/kokoro-v1\.0\.onnx, core\/tts\/voices-v1\.0\.bin missing; fetch it from the library root with pixi run fetch voice/);
  assert.match(r.log.failed.error, /the format voice: .*ELEVENLABS_API_KEY.*; Gemini: no GOOGLE_API_KEY/);
});
test('--voice kokoro skips both keyed voices; --voice-format is still taken and is the default', () => {
  const k = voiceRun({ args: ['--voice', 'kokoro'] });
  assert.equal(k.log.voice_engine, 'kokoro'); assert.equal(k.log.voice_format_error, undefined); assert.equal(k.log.voice_error, undefined);
  const flag = voiceRun({ args: ['--voice-format'] }), off = voiceRun();
  assert.deepEqual(flag.vo, off.vo); assert.equal(flag.log.voice_engine, 'gemini');
  const broken = voiceRun({ breakDirection: true });
  assert.deepEqual(broken.stages, off.stages, broken.stderr);
  assert.match(broken.log.voice_format_error, /EISDIR|illegal operation on a directory/);
  assert.deepEqual(broken.vo, without(off.vo, WRITTEN_BEFORE_THE_CALL)); assert.equal(broken.log.voice_engine, 'gemini');
});

test('the voice-director skill keeps Kai\'s lessons and stays under 200 lines; it is dev only', () => {
  const text = fs.readFileSync(path.join(ROOT, '.claude/skills/voice-director/SKILL.md'), 'utf8');
  assert.ok(text.split('\n').length <= 200, `SKILL.md is ${text.split('\n').length} lines`);
  for (const k of [/never (drops|lower)/i, /\[plain\]/, /energy/i, /1-2 /]) assert.match(text, k);
  assert.match(fs.readFileSync(path.join(ROOT, 'kit.manifest'), 'utf8'), /^\.claude\/skills\/voice-director\/$/m);
});
