// voice-director (styles/stick-man/tools/run/voicedirect.mjs, voicetake.mjs, voiceqa.mjs): the script Kai approved on 02/12
// (bulls-r2, read by Roger on eleven_v4) is the fixture that must pass and reproduce, character for character, the tagged
// text he approved and the text that was sent; each rule has a control that must fail or warn. No real API call: the
// ElevenLabs layer is a mocked fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readFormat } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { check, warnings } from '../../styles/stick-man/tools/run/scriptdirector-check.mjs';
import { tagged, clean, taggedScript, cleanScript, forModel, directionWarnings, wordsFromAlignment, narrationSpans, moodDrops } from '../../styles/stick-man/tools/run/voicedirect.mjs';
import { voiceTake, elevenKey } from '../../styles/stick-man/tools/run/voicetake.mjs';
import { judge } from '../../styles/stick-man/tools/run/voiceqa.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FX = path.join(ROOT, 'test/fixtures/voice-director');
const F = readFormat('ricksclips').format;
const read = f => JSON.parse(fs.readFileSync(path.join(FX, f), 'utf8'));
const bulls = () => read('bulls-r2.json'), APPROVED = read('bulls-r2.approved.json'), DROP = read('drop-L02-L03.json');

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
  assert.match(moodDrops(rows('after'), lim).join('\n'), /L07 is 7.84 semitones under L06 .*a warning is quieter and slower, never lower/, 'Rick never drops the warning\'s pitch');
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

test('flag off: oneline\'s voice stage is main\'s, byte for byte, but for the one guarded line (hash pinned on origin/main 02/12)', () => {
  const code = fs.readFileSync(path.join(ROOT, 'styles/stick-man/tools/run/oneline.mjs'), 'utf8');
  // The story reel (#252) runs the voice stage as takeVoice('voice') (and 'voice2' for one retake): the same body under
  // `stage(name, ...)`; the header is read back as main's before the hash, so the body still has to match byte for byte.
  const head = code.includes("const takeVoice = name => stage(name, () => {") ? 'stage(name, () => {' : "stage('voice', () => {";
  if (head === 'stage(name, () => {') assert.match(code, /^takeVoice\('voice'\);/m, 'the first take is the voice stage');
  const stage = code.slice(code.indexOf(head), code.indexOf('\n});', code.indexOf(head)) + 4).replace(head, "stage('voice', () => {") + '\n';
  const added = stage.split('\n').filter(l => l.includes('voice-format'));
  assert.deepEqual(added, ["  if (A['voice-format'] && formatVoice()) return;"]);
  const off = stage.split('\n').filter(l => !l.includes('voice-format')).join('\n');
  assert.equal(crypto.createHash('sha256').update(off).digest('hex'), '8c5020128e2b84844c0118e4279764cdce4f3c3c52677bc7a15f3444031c428a');
  assert.match(code, /argv\[i\] === '--voice-format' \? \(A\[argv\[i\]\.slice\(2\)\] = true\)/, '--voice-format takes no value');
});

test('the voice-director skill keeps Kai\'s lessons and stays under 200 lines; it is dev only', () => {
  const text = fs.readFileSync(path.join(ROOT, '.claude/skills/voice-director/SKILL.md'), 'utf8');
  assert.ok(text.split('\n').length <= 200, `SKILL.md is ${text.split('\n').length} lines`);
  for (const k of [/never (drops|lower)/i, /\[plain\]/, /energy/i, /1-2 /]) assert.match(text, k);
  assert.match(fs.readFileSync(path.join(ROOT, 'kit.manifest'), 'utf8'), /^\.claude\/skills\/voice-director\/$/m);
});
