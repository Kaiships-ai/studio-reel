// A real run of oneline.mjs up to its voice stage, in a copy of the repo's tools outside the repo, with every outside voice
// faked: the pixi python is a node shim that plays voice.py (Gemini), align.py, tts.py (Kokoro) and bed.py, and ffmpeg is one
// too. bed.py (the music stage) stops the run, so the voice stage's files are what is left to compare. No network, no key.
//   voiceRun({ source, args, gemini: 'ok' | 'down', breakDirection }) -> { exit, vo: { file: text }, log, stages }
// source: the text of the oneline.mjs to run (the tree's, or main's before #255 for the flag-off control).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RUN = 'styles/stick-man/tools/run';

// one shim for python (default and full env) and ffmpeg: deterministic files from its inputs, nothing heard
const SHIM = `#!/usr/bin/env node
const fs = require('fs'), path = require('path');
const tool = path.basename(process.argv[1]), [script, ...a] = process.argv.slice(2), name = path.basename(script || '');
const J = f => JSON.parse(fs.readFileSync(f, 'utf8'));
if (tool === 'ffmpeg') {   // kokoro concat: the inputs' bytes in order into the last argument
  const ins = []; process.argv.slice(2).forEach((x, i, v) => { if (x === '-i') ins.push(v[i + 1]); });
  fs.writeFileSync(process.argv.at(-1), Buffer.concat(ins.map(f => fs.readFileSync(f)))); process.exit(0);
}
if (name === 'voice.py') {
  if (process.env.FAKE_GEMINI === 'down') { console.error('gemini tts: 503 unavailable'); process.exit(1); }
  const S = J(path.join(a[0], 'vo/script.json'));
  fs.writeFileSync(path.join(a[0], 'vo/vo.wav'), 'GEMINI ' + S.cast.nar + '\\n' + S.lines.map(l => l.id + ' ' + l.style + ' ' + l.text).join('\\n'));
  console.log('gemini take written'); process.exit(0);
}
if (name === 'tts.py') {
  for (const l of J(a[0])) fs.writeFileSync(path.join(a[1], l.id + '.wav'), 'KOKORO ' + l.voice + ' ' + l.speed + ' ' + l.text + '\\n');
  process.exit(0);
}
if (name === 'align.py') {
  const S = J(path.join(a[0], 'vo/script.json')), wav = fs.readFileSync(path.join(a[0], 'vo/vo.wav'), 'utf8');
  let t = 0; const rows = S.lines.flatMap(l => l.text.split(/\\s+/).filter(Boolean).map((w, i) => ({ line: l.id, i, word: w, t0: +(t += 0.3).toFixed(2), t1: +(t + 0.25).toFixed(2), est: false })));
  fs.writeFileSync(path.join(a[0], 'vo/words.json'), JSON.stringify(rows));
  console.log('take length ' + (rows.length * 0.3).toFixed(2) + ' s (' + wav.split('\\n')[0].split(' ')[0] + ')'); process.exit(0);
}
console.error('fake python: stop at ' + name); process.exit(9);
`;

export const KIT_PLACES = [['street', 'a neon city street at night'], ['flat', 'a living room in a flat'], ['bank', 'a bank hall'], ['woods', 'a forest meadow']]
  .map(([id, what]) => ({ id, what, era: 'today', palette: ['#334455', '#ddccbb'] }));

function sandbox({ source, breakDirection, dotenv = true, kokoroModel = true }) {
  const box = fs.mkdtempSync(path.join(os.tmpdir(), 'oneline-voice-'));
  for (const d of ['styles/stick-man/tools', 'styles/stick-man/formats']) fs.cpSync(path.join(ROOT, d), path.join(box, d), { recursive: true });
  fs.mkdirSync(path.join(box, 'kit')); fs.copyFileSync(path.join(ROOT, 'kit/env.mjs'), path.join(box, 'kit/env.mjs'));
  // oneline-plan.mjs reads the kit through the style's `#kit/*` imports (#254): its package.json, and the kit, engine, looks
  // and recipes linked read-only (the run writes only under films/)
  fs.copyFileSync(path.join(ROOT, 'styles/stick-man/package.json'), path.join(box, 'styles/stick-man/package.json'));
  for (const d of ['kit', 'engine', 'motion-lib', 'looks', 'recipes', 'stations', 'assets']) fs.symlinkSync(path.join(ROOT, 'styles/stick-man', d), path.join(box, 'styles/stick-man', d));
  const tpl = '.claude/skills/make-reel-stick-man/templates/status.json';   // new_film.mjs reads it
  fs.mkdirSync(path.dirname(path.join(box, tpl)), { recursive: true }); fs.copyFileSync(path.join(ROOT, tpl), path.join(box, tpl));
  fs.writeFileSync(path.join(box, RUN, 'oneline.mjs'), source);
  if (breakDirection) {   // the film starts with vo/direction.json as a folder: the format voice's first write throws
    const nf = path.join(box, RUN, 'new_film.mjs');
    fs.writeFileSync(nf, fs.readFileSync(nf, 'utf8') + `\nfs.mkdirSync(path.join(film, 'vo', 'direction.json'));\n`);
  }
  if (dotenv) fs.writeFileSync(path.join(box, '.env'), 'GOOGLE_API_KEY=fake\n');
  fs.mkdirSync(path.join(box, 'core/tts'), { recursive: true });
  if (kokoroModel) for (const f of ['kokoro-v1.0.onnx', 'voices-v1.0.bin']) fs.writeFileSync(path.join(box, 'core/tts', f), 'model');
  for (const env of ['default', 'full']) {
    const bin = path.join(box, '.pixi/envs', env, 'bin'); fs.mkdirSync(bin, { recursive: true });
    for (const t of ['python', 'ffmpeg', 'ffprobe']) { fs.writeFileSync(path.join(bin, t), SHIM); fs.chmodSync(path.join(bin, t), 0o755); }
  }
  fs.mkdirSync(path.join(box, 'node_modules/p5.brush'), { recursive: true });
  fs.writeFileSync(path.join(box, 'node_modules/p5.brush/package.json'), '{}');
  fs.mkdirSync(path.join(box, 'scripts'));
  const placedBulls = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/fixtures/voice-director/bulls-r2.json'), 'utf8'));
  placedBulls.places = KIT_PLACES;
  placedBulls.lines.forEach((l, i) => Object.assign(l, { world: KIT_PLACES[Math.floor(i / 3) % 4].id, hero: 'street/bench', insert: true, others: 0, expr: 'calm', action: 'Gest_Talk_Loop', see: 'x', must_show: [{ kind: 'figure' }] }));
  fs.writeFileSync(path.join(box, 'scripts/bulls.json'), JSON.stringify(placedBulls));
  return box;
}

/** the run, and what its voice stage left: every file under vo/ and oneline.json without its clock */
export function voiceRun({ source = fs.readFileSync(path.join(ROOT, RUN, 'oneline.mjs'), 'utf8'), args = [], gemini = 'ok', breakDirection = false, dotenv = true, kokoroModel = true, formatArgs = ['--format', 'ricksclips'] } = {}) {
  const box = sandbox({ source, breakDirection, dotenv, kokoroModel });
  try {
    const env = { ...process.env, FAKE_GEMINI: gemini, ELEVENLABS_API_KEY: '' };
    for (const k of Object.keys(env)) if (k.startsWith('GIT_')) delete env[k];
    const r = spawnSync(process.execPath, [path.join(box, RUN, 'oneline.mjs'), 'why bulls charge', ...formatArgs, '--out', 'films/bulls',
      '--plan', path.join(box, 'scripts/bulls.json'), ...args], { cwd: box, encoding: 'utf8', timeout: 60000, env });
    const film = path.join(box, 'films/bulls'), vo = {};
    const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else vo[path.relative(film, p)] = fs.readFileSync(p, 'utf8'); } };
    if (fs.existsSync(path.join(film, 'vo'))) walk(path.join(film, 'vo'));
    const L = fs.existsSync(path.join(film, 'oneline.json')) ? JSON.parse(fs.readFileSync(path.join(film, 'oneline.json'), 'utf8')) : {};
    const { started, total_s, stages = {}, ...log } = L;   // all of oneline.json but the clock
    return { exit: r.status, vo, log, stages: Object.keys(stages), stdout: r.stdout, stderr: r.stderr };
  } finally { fs.rmSync(box, { recursive: true, force: true }); }
}
